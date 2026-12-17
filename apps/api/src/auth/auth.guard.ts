import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectModel } from '@nestjs/sequelize';
import { hashSecret, safeEqual } from '../common/crypto';
import { ACCESS, type AccessRule, type AuthedRequest, IS_PUBLIC, type Principal } from '../common/principal';
import { ApiKey, User } from '../database/models';
import { TokenService } from './token.service';

export const API_KEY_PREFIX = 'fvk';
/** fvk_<12 hex chars that identify the key>_<secret>. The secret is base64url, so it may itself contain underscores. */
const API_KEY_PATTERN = /^fvk_([a-f0-9]{12})_([A-Za-z0-9_-]{32,128})$/;

/**
 * Global guard. Authenticates by bearer token (user session or OAuth2 client) or by API key,
 * then applies the route's access rule. Deny by default: a route with no rule accepts users only.
 */
/** How long an account's status and role are remembered, so the several calls of one page load cost one lookup. */
const ACCOUNT_TTL_MS = 5_000;
const ACCOUNT_CACHE_MAX = 50_000;

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly accounts = new Map<string, { at: number; role: User['role']; active: boolean }>();

  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    @InjectModel(ApiKey) private readonly apiKeys: typeof ApiKey,
    @InjectModel(User) private readonly users: typeof User,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const principal = await this.authenticate(req);
    req.principal = principal;

    const rule = this.reflector.getAllAndOverride<AccessRule | undefined>(ACCESS, targets);
    if (principal.kind === 'user') {
      if (rule?.roles && !(principal.role && rule.roles.includes(principal.role))) throw new ForbiddenException('Your role cannot do this.');
      return true;
    }
    if (!rule?.scopes) throw new ForbiddenException('This endpoint is not available to API keys or OAuth clients.');
    const missing = rule.scopes.filter((s) => !principal.scopes.includes(s));
    if (missing.length) throw new ForbiddenException(`Missing scope: ${missing.join(', ')}`);
    return true;
  }

  private async authenticate(req: AuthedRequest): Promise<Principal> {
    const header = req.headers.authorization;
    if (header?.startsWith('Bearer ')) return this.current(await this.tokens.verifyAccess(header.slice(7).trim()));
    const key = req.headers['x-api-key'];
    if (typeof key === 'string' && key) return this.fromApiKey(key);
    throw new UnauthorizedException('Send a bearer token or an X-API-Key header.');
  }

  /**
   * A token stays valid for minutes after it was signed. The account is checked on every request (remembered for five seconds),
   * so a person who was disabled loses access within seconds, and a changed role replaces the role written in the token.
   */
  private async current(p: Principal): Promise<Principal> {
    if (p.kind !== 'user') return p;
    const key = `${p.tenantId}:${p.id}`;
    let hit = this.accounts.get(key);
    if (!hit || Date.now() - hit.at > ACCOUNT_TTL_MS) {
      const user = await this.users.findOne({ where: { id: p.id, tenantId: p.tenantId }, attributes: ['id', 'role', 'status'] });
      if (!user) throw new UnauthorizedException('Invalid or expired access token');
      hit = { at: Date.now(), role: user.role, active: user.status === 'active' };
      if (this.accounts.size >= ACCOUNT_CACHE_MAX) this.accounts.clear(); // bounded: it can never grow without limit
      this.accounts.set(key, hit);
    }
    if (!hit.active) throw new UnauthorizedException('Invalid or expired access token');
    return { ...p, role: hit.role };
  }

  /** Key format: fvk_<prefix>_<secret>. The prefix finds the row; the secret is compared by keyed hash. */
  private async fromApiKey(raw: string): Promise<Principal> {
    const match = API_KEY_PATTERN.exec(raw);
    if (!match) throw new UnauthorizedException('Invalid API key');
    const row = await this.apiKeys.findOne({ where: { prefix: match[1] } });
    const ok = !!row && safeEqual(row.keyHash, hashSecret(raw));
    if (!row || !ok || row.revokedAt || (row.expiresAt && row.expiresAt.getTime() < Date.now())) throw new UnauthorizedException('Invalid API key');
    // Best effort, at most once a minute per key, so a busy integration does not write on every call.
    if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) void row.update({ lastUsedAt: new Date() }).catch(() => undefined);
    return { kind: 'api_key', tenantId: row.tenantId, id: row.id, scopes: row.scopes };
  }
}
