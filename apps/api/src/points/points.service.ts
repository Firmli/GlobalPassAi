import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { calculatePoints, cleanPointsAnswers, pointsSystem, pointsSystems, type PointsSystemId } from '@firmli/visa-core';
import { Op } from 'sequelize';
import { AuditService } from '../common/audit.service';
import { isAdmin, type Principal } from '../common/principal';
import { PointsRound, PointsScore, PointsUpdate, User } from '../database/models';
import type { RoundDto, UpdateDto } from './dto';

const SYSTEM_IDS = ['AU', 'CA', 'GB', 'DE'] as const;

/** Points calculators, the scores students saved, and the invitation rounds shown beside them. Every query is scoped to the caller's agency. */
@Injectable()
export class PointsService {
  constructor(
    private readonly audit: AuditService,
    @InjectModel(PointsScore) private readonly scores: typeof PointsScore,
    @InjectModel(PointsRound) private readonly rounds: typeof PointsRound,
    @InjectModel(PointsUpdate) private readonly updates: typeof PointsUpdate,
    @InjectModel(User) private readonly users: typeof User,
  ) {}

  systems() {
    return pointsSystems();
  }

  private system(id: string): PointsSystemId {
    if (!pointsSystem(id)) throw new NotFoundException('There is no points calculator for this country.');
    return id as PointsSystemId;
  }

  calculate(id: string, answers: unknown) {
    return calculatePoints(this.system(id), answers);
  }

  /** Students the caller may see: a student sees themself, an agent their own students, staff everyone in the agency. */
  private async visibleStudents(p: Principal): Promise<User[]> {
    if (p.role === 'client') return this.users.findAll({ where: { id: p.id, tenantId: p.tenantId } });
    const where = p.role === 'agent' ? { tenantId: p.tenantId, role: 'client', agentId: p.id } : { tenantId: p.tenantId, role: 'client' };
    return this.users.findAll({ where, order: [['name', 'ASC']], limit: 1000 });
  }

  /** The student a request is about. A student can only ask about themself. */
  private async target(p: Principal, studentId?: string): Promise<string | null> {
    if (p.role === 'client') return p.id;
    if (!studentId) return null;
    const ok = (await this.visibleStudents(p)).some((s) => s.id === studentId);
    if (!ok) throw new ForbiddenException('This student is not yours to see.');
    return studentId;
  }

  async saved(p: Principal, id: string, studentId?: string) {
    const system = this.system(id);
    const clientId = await this.target(p, studentId);
    if (!clientId) return { answers: cleanPointsAnswers(system, {}), result: calculatePoints(system, {}), savedAt: null as Date | null, saved: false };
    const row = await this.scores.findOne({ where: { tenantId: p.tenantId, clientId, system } });
    const answers = cleanPointsAnswers(system, row?.answers ?? {});
    return { answers, result: calculatePoints(system, answers), savedAt: row?.updatedAt ?? null, saved: !!row };
  }

  async save(p: Principal, id: string, answers: unknown, studentId?: string) {
    const system = this.system(id);
    const clientId = await this.target(p, studentId);
    if (!clientId) throw new BadRequestException('Choose the student this score is for.');
    const clean = cleanPointsAnswers(system, answers);
    const result = calculatePoints(system, clean);
    await this.scores.upsert({ tenantId: p.tenantId, clientId, system, score: result.total, answers: clean, savedBy: p.id });
    await this.audit.record({ action: 'points.save', principal: p, entity: 'user', entityId: clientId, meta: { system, score: result.total } });
    return result;
  }

  private roundView = (r: PointsRound) => ({ id: r.id, system: r.system, visa: r.visa, date: r.roundDate, minScore: r.minScore, maxScore: r.maxScore, invited: r.invited, note: r.note, demo: r.isDemo });

  /** Pass marks, recent rounds and saved scores of every country. Staff and agents also get a table of their students. */
  async overview(p: Principal, studentId?: string) {
    const clientId = await this.target(p, studentId);
    const rounds = await this.rounds.findAll({ order: [['roundDate', 'DESC']], limit: 400 });
    const students = p.role === 'client' ? [] : await this.visibleStudents(p);
    const rows = students.length || clientId
      ? await this.scores.findAll({ where: { tenantId: p.tenantId, clientId: { [Op.in]: p.role === 'client' ? [p.id] : students.map((s) => s.id) } } })
      : [];
    const own = clientId ? rows.filter((r) => r.clientId === clientId) : [];
    const systems = SYSTEM_IDS.map((id) => {
      const info = pointsSystem(id)!;
      const mine = rounds.filter((r) => r.system === id).map(this.roundView);
      const score = own.find((r) => r.system === id);
      const all = rows.filter((r) => r.system === id).map((r) => r.score);
      return {
        id, countryId: info.countryId, name: info.name, max: info.max, passMark: info.passMark, passNote: info.passNote,
        latest: mine[0] ?? null, rounds: mine.slice(0, 12),
        score: score ? { score: score.score, passes: info.passMark === null ? null : score.score >= info.passMark, updatedAt: score.updatedAt } : null,
        stats: p.role === 'client' ? null : {
          count: all.length,
          average: all.length ? Math.round(all.reduce((n, x) => n + x, 0) / all.length) : null,
          highest: all.length ? Math.max(...all) : null,
          aboveMark: info.passMark === null ? null : all.filter((x) => x >= info.passMark!).length,
        },
      };
    });
    const table = students.map((s) => ({ id: s.id, name: s.name, email: s.email, scores: Object.fromEntries(rows.filter((r) => r.clientId === s.id).map((r) => [r.system, r.score])) }));
    const news = await this.updates.findAll({ order: [['happenedOn', 'DESC'], ['createdAt', 'DESC']], limit: 200 });
    return { systems, students: p.role === 'client' ? [] : table, hasDemo: rounds.some((r) => r.isDemo), updates: news.map(this.updateView) };
  }

  private updateView = (u: PointsUpdate) => ({ id: u.id, countryId: u.countryId, date: u.happenedOn, period: u.period, title: u.title, detail: u.detail, sourceUrl: u.sourceUrl });

  async addUpdate(p: Principal, dto: UpdateDto) {
    if (!isAdmin(p)) throw new ForbiddenException();
    const row = await this.updates.create({ countryId: dto.countryId, happenedOn: dto.happenedOn ?? null, period: null, title: dto.title.trim(), detail: dto.detail?.trim() || null, sourceUrl: dto.sourceUrl ?? null });
    await this.audit.record({ action: 'points.update.add', principal: p, entity: 'points_update', entityId: row.id, meta: { countryId: dto.countryId } });
    return this.updateView(row);
  }

  async removeUpdate(p: Principal, id: string) {
    if (!isAdmin(p)) throw new ForbiddenException();
    const row = await this.updates.findByPk(id);
    if (!row) throw new NotFoundException('This update does not exist.');
    await row.destroy();
    await this.audit.record({ action: 'points.update.remove', principal: p, entity: 'points_update', entityId: id });
    return { removed: true };
  }

  async addRound(p: Principal, dto: RoundDto) {
    if (!isAdmin(p)) throw new ForbiddenException();
    const row = await this.rounds.create({ system: dto.system, visa: dto.visa ?? null, roundDate: dto.roundDate, minScore: dto.minScore, maxScore: dto.maxScore ?? null, invited: dto.invited ?? null, note: dto.note ?? null, isDemo: false });
    await this.audit.record({ action: 'points.round.add', principal: p, entity: 'points_round', entityId: row.id, meta: { system: dto.system, minScore: dto.minScore } });
    return this.roundView(row);
  }

  async removeRound(p: Principal, id: string) {
    if (!isAdmin(p)) throw new ForbiddenException();
    const row = await this.rounds.findByPk(id);
    if (!row) throw new NotFoundException('This round does not exist.');
    await row.destroy();
    await this.audit.record({ action: 'points.round.remove', principal: p, entity: 'points_round', entityId: id });
    return { removed: true };
  }
}
