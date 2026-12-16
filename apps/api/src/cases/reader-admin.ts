import { BadRequestException, Body, Controller, ForbiddenException, Get, HttpCode, Injectable, Post, Put } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, Min, ValidateIf } from 'class-validator';
import { Op } from 'sequelize';
import { AuditService } from '../common/audit.service';
import { Allow, Caller, type Principal } from '../common/principal';
import { decrypt, encrypt } from '../common/crypto';
import { ReaderSetting, ReaderUsage } from '../database/models';
import { ReaderService, type ReaderConfig } from './reader.service';

const clean = ({ value }: { value: unknown }): unknown => (typeof value === 'string' ? value.trim().replace(/^['"]|['"]$/g, '').trim() : value);

export class ReaderSettingsDto {
  @IsIn(['off', 'openai', 'anthropic']) provider: 'off' | 'openai' | 'anthropic';
  /** Leave out to keep the saved key. */
  @IsOptional() @Transform(clean) @IsString() @Matches(/^sk-[A-Za-z0-9_-]{20,300}$/, { message: 'That does not look like an OpenAI key. It starts with sk- and has no spaces.' }) openaiKey?: string;
  @IsOptional() @Transform(clean) @IsString() @Matches(/^sk-ant-[A-Za-z0-9_-]{20,300}$/, { message: 'That does not look like an Anthropic key. It starts with sk-ant- and has no spaces.' }) anthropicKey?: string;
  @IsOptional() @Transform(clean) @IsString() @Matches(/^[a-z0-9.-]{3,64}$/, { message: 'A model name has letters, digits, dots and dashes only.' }) model?: string;
  /** Tokens the team plans to use each month. Used only to show how many are left. Null removes it. */
  @IsOptional() @ValidateIf((_o, v) => v !== null) @IsInt() @Min(1) @Max(2_000_000_000) tokenBudget?: number | null;
}

const hint = (key: string | undefined): string | null => (key ? `…${key.slice(-4)}` : null);
const monthStart = (): Date => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); };

/** Settings and usage of the document reader. For the super admin only. */
@Injectable()
export class ReaderAdminService {
  constructor(
    private readonly reader: ReaderService,
    private readonly audit: AuditService,
    @InjectModel(ReaderSetting) private readonly settings: typeof ReaderSetting,
    @InjectModel(ReaderUsage) private readonly usage: typeof ReaderUsage,
  ) {}

  async view() {
    const cfg = this.reader.config;
    const rows = await this.usage.findAll({ where: { createdAt: { [Op.gte]: monthStart() } }, order: [['createdAt', 'DESC']], limit: 20000 });
    const ok = rows.filter((r) => r.ok);
    const failed = rows.filter((r) => !r.ok);
    const inputTokens = ok.reduce((n, r) => n + (r.inputTokens ?? 0), 0);
    const outputTokens = ok.reduce((n, r) => n + (r.outputTokens ?? 0), 0);
    const used = inputTokens + outputTokens;
    const kinds: Record<string, number> = {};
    for (const r of failed) kinds[r.errorKind ?? 'error'] = (kinds[r.errorKind ?? 'error'] ?? 0) + 1;
    return {
      provider: cfg.provider, model: cfg.model,
      keys: { openai: { set: !!cfg.openaiKey, hint: hint(cfg.openaiKey) }, anthropic: { set: !!cfg.anthropicKey, hint: hint(cfg.anthropicKey) } },
      month: { since: monthStart(), reads: ok.length, failed: failed.length, failures: kinds, inputTokens, outputTokens, tokens: used },
      budget: cfg.tokenBudget ? { tokens: cfg.tokenBudget, used, left: Math.max(0, cfg.tokenBudget - used), percent: Math.min(100, Math.round((used / cfg.tokenBudget) * 100)) } : null,
      recent: rows.slice(0, 8).map((r) => ({ at: r.createdAt, doc: r.docKey, ok: r.ok, kind: r.errorKind, tokens: (r.inputTokens ?? 0) + (r.outputTokens ?? 0) })),
      // The providers do not tell an API key how much money is left on the account, so this app can show only what it has used itself.
      balanceKnown: false,
    };
  }

  async update(p: Principal, dto: ReaderSettingsDto) {
    const row = (await this.settings.findOne({ order: [['createdAt', 'ASC']] })) ?? this.settings.build({ provider: 'off' });
    const openai = dto.openaiKey ?? (row.openaiKeyEnc ? decrypt(row.openaiKeyEnc) : this.reader.config.openaiKey);
    const anthropic = dto.anthropicKey ?? (row.anthropicKeyEnc ? decrypt(row.anthropicKeyEnc) : this.reader.config.anthropicKey);
    if (dto.provider === 'openai' && !openai) throw new BadRequestException('Add an OpenAI key to use OpenAI.');
    if (dto.provider === 'anthropic' && !anthropic) throw new BadRequestException('Add an Anthropic key to use Anthropic.');
    row.provider = dto.provider;
    if (dto.openaiKey) row.openaiKeyEnc = encrypt(dto.openaiKey);
    if (dto.anthropicKey) row.anthropicKeyEnc = encrypt(dto.anthropicKey);
    if (dto.model !== undefined) row.model = dto.model || null;
    if (dto.tokenBudget !== undefined) row.tokenBudget = dto.tokenBudget;
    row.updatedBy = p.id;
    await row.save();
    await this.reader.reload();
    // The audit entry says what changed, never the key.
    await this.audit.record({ action: 'reader.settings.update', principal: p, entity: 'reader_settings', entityId: row.id, meta: { provider: dto.provider, keyChanged: dto.openaiKey ? 'openai' : dto.anthropicKey ? 'anthropic' : null, model: dto.model ?? null } });
    return this.view();
  }

  /** Sends one tiny request with the saved key, to say whether it is accepted and has credit. Reads no document. */
  async test(): Promise<{ status: 'ok' | 'off' | 'invalid_key' | 'no_credit' | 'rate_limited' | 'error'; message: string }> {
    const cfg: ReaderConfig = this.reader.config;
    if (cfg.provider !== 'openai' && cfg.provider !== 'anthropic') return { status: 'off', message: 'Reading documents is switched off.' };
    const key = cfg.provider === 'openai' ? cfg.openaiKey : cfg.anthropicKey;
    if (!key) return { status: 'invalid_key', message: 'No key is set for this provider.' };
    try {
      const res = cfg.provider === 'openai'
        ? await fetch('https://api.openai.com/v1/responses', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20_000), body: JSON.stringify({ model: cfg.model, input: 'Reply with OK.', max_output_tokens: 16, store: false }) })
        : await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(20_000), body: JSON.stringify({ model: cfg.model, max_tokens: 8, messages: [{ role: 'user', content: 'Reply with OK.' }] }) });
      if (res.ok) return { status: 'ok', message: 'The key is accepted and the account can be used.' };
      const text = await res.text().catch(() => '');
      if (res.status === 401) return { status: 'invalid_key', message: 'The provider did not accept this key.' };
      if (/insufficient_quota|exceeded your current quota|credit balance is too low|billing/i.test(text)) return { status: 'no_credit', message: 'The key is accepted but the account has no credit left. Add credit with the provider.' };
      if (res.status === 429) return { status: 'rate_limited', message: 'The provider is limiting requests right now. Try again in a minute.' };
      return { status: 'error', message: `The provider answered ${res.status}. Check the model name.` };
    } catch {
      return { status: 'error', message: 'The provider could not be reached.' };
    }
  }
}

@ApiTags('Admin') @ApiBearerAuth()
@Controller({ path: 'admin/reader', version: '1' })
export class ReaderAdminController {
  constructor(private readonly admin: ReaderAdminService) {}

  private only(p: Principal): void {
    if (p.kind !== 'user' || p.role !== 'superadmin') throw new ForbiddenException('Only the super admin manages the document reader.');
  }

  @Get() @Allow({ roles: ['superadmin'] })
  @ApiOperation({ summary: 'Document reader: provider, keys (last four characters only), this month’s use and what is left of the budget' })
  get(@Caller() p: Principal) { this.only(p); return this.admin.view(); }

  @Put() @Allow({ roles: ['superadmin'] })
  @ApiOperation({ summary: 'Change the provider, the key, the model or the monthly budget', description: 'Keys are stored encrypted and never returned.' })
  put(@Caller() p: Principal, @Body() dto: ReaderSettingsDto) { this.only(p); return this.admin.update(p, dto); }

  @Post('test') @HttpCode(200) @Throttle({ default: { limit: 6, ttl: 60_000 } }) @Allow({ roles: ['superadmin'] })
  @ApiOperation({ summary: 'Check that the saved key is accepted and has credit' })
  test(@Caller() p: Principal) { this.only(p); return this.admin.test(); }
}
