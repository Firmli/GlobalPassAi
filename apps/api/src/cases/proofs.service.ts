import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, PayloadTooLargeException, UnsupportedMediaTypeException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { createHash } from 'node:crypto';
import type { Principal } from '../common/principal';
import { env } from '../config/env';
import { CaseProof, User } from '../database/models';
import { CasesService } from './cases.service';
import { cleanName, sniff } from './documents.service';
import { StorageService } from './storage.service';

const MAX_PER_CASE = 20;

/** Proof that an application was submitted: uploaded by the lawyer or the team, readable by everyone on the case. */
@Injectable()
export class ProofsService {
  constructor(
    private readonly cases: CasesService,
    private readonly storage: StorageService,
    @InjectModel(CaseProof) private readonly proofs: typeof CaseProof,
    @InjectModel(User) private readonly users: typeof User,
  ) {}

  private assertUploader(p: Principal): void {
    if (p.kind !== 'user' || !p.role || !['lawyer', 'admin', 'superadmin'].includes(p.role)) throw new ForbiddenException('Only the lawyer or the team upload proof of submission.');
  }

  async upload(p: Principal, caseId: string, file: Express.Multer.File | undefined, note: string | undefined) {
    this.assertUploader(p);
    const c = await this.cases.load(p, caseId);
    if (c.row.status !== 'in_review' && c.row.status !== 'filed') throw new ConflictException('Proof of submission can be added once the student has submitted the application.');
    if (!file?.buffer?.length) throw new BadRequestException('Attach one file in the "file" field.');
    if (file.size > env().MAX_UPLOAD_MB * 1024 * 1024) throw new PayloadTooLargeException(`Files can be at most ${env().MAX_UPLOAD_MB} MB.`);
    const mime = sniff(file.buffer);
    if (!mime) throw new UnsupportedMediaTypeException('Upload a PDF, JPEG, PNG or WebP file.');
    if ((await this.proofs.count({ where: { tenantId: c.row.tenantId, caseId: c.row.id } })) >= MAX_PER_CASE) throw new ConflictException(`At most ${MAX_PER_CASE} proof files per application.`);
    const me = await this.users.findOne({ where: { id: p.id, tenantId: p.tenantId } });
    const row = await this.proofs.create({
      tenantId: c.row.tenantId, caseId: c.row.id, fileName: cleanName(file.originalname), mime, size: file.size, sha256: createHash('sha256').update(file.buffer).digest('hex'),
      storageKey: await this.storage.put(c.row.tenantId, file.buffer), note: note?.trim().slice(0, 300) || null, uploadedBy: p.id, uploadedByName: me?.name ?? 'Reviewer',
    });
    await this.cases.log(c.row, p, 'proof', `Proof of submission added: ${row.fileName}`);
    return this.cases.view(p, caseId);
  }

  /** Anyone who can see the case can open its proof. */
  async open(p: Principal, caseId: string, proofId: string) {
    const c = await this.cases.load(p, caseId);
    const row = await this.proofs.findOne({ where: { id: proofId, tenantId: c.row.tenantId, caseId: c.row.id } });
    if (!row) throw new NotFoundException('Proof not found.');
    return { row, stream: await this.storage.get(row.storageKey) };
  }

  async remove(p: Principal, caseId: string, proofId: string) {
    this.assertUploader(p);
    const c = await this.cases.load(p, caseId);
    const row = await this.proofs.findOne({ where: { id: proofId, tenantId: c.row.tenantId, caseId: c.row.id } });
    if (row) {
      await row.destroy();
      await this.storage.remove(row.storageKey).catch(() => undefined);
      await this.cases.log(c.row, p, 'proof', `Proof of submission removed: ${row.fileName}`);
    }
    return this.cases.view(p, caseId);
  }
}
