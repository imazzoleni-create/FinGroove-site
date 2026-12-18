/**
 * Accounts of the sandbox: FinGroove administrators and the client's people, each with a role on one or more
 * environments (tenants). Passwords with scrypt, sessions as random tokens stored only as hashes, cookies
 * HttpOnly + SameSite=Lax (+ Secure behind HTTPS), a CSRF token per session, slow-down on wrong passwords,
 * invitations by link that expire in 72 hours. Nothing personal beyond name and work email.
 */
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import type { DocStore } from './store.ts';

export type Role = 'admin' | 'owner' | 'marketing' | 'viewer';
export const ROLE_LABEL: Record<Role, string> = { admin: 'Amministratore FinGroove', owner: 'Responsabile del cliente', marketing: 'Marketing', viewer: 'Sola lettura' };
const RANK: Record<Role, number> = { viewer: 0, marketing: 1, owner: 2, admin: 3 };
export const can = (r: Role, need: Role) => RANK[r] >= RANK[need];

export interface User { id: string; email: string; name: string; role: Role; tenants: string[]; hash: string; salt: string; active: boolean; createdAt: string; sso?: boolean; /** Where to land after signing in, set by an access request: the API reference or the sandbox. */ start?: 'api' | 'demo'; /** FinGroove staff: sees every environment with the rights of its role. */ staff?: boolean }
export interface Session { userId: string; expires: number; csrf: string }
export interface Invite { email: string; name: string; role: Role; tenant: string; expires: number; by: string; start?: 'api' | 'demo' }

const SYS = '_system';
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export function hashPassword(pw: string, salt = randomBytes(16).toString('hex')) { return { salt, hash: scryptSync(pw, salt, 64).toString('hex') }; }
export function checkPassword(pw: string, u: Pick<User, 'hash' | 'salt'>) { const h = scryptSync(pw, u.salt, 64); return timingSafeEqual(h, Buffer.from(u.hash, 'hex')); }
export function passwordProblem(pw: string): string | null {
  if (pw.length < 12) return 'Almeno 12 caratteri.';
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return 'Usa lettere e numeri.';
  return null;
}

export class Auth {
  private readonly s: DocStore;
  private readonly failures = new Map<string, { n: number; until: number }>();
  readonly sessionHours: number;
  constructor(store: DocStore, sessionHours = 12) { this.s = store; this.sessionHours = sessionHours; }

  async users(): Promise<User[]> { return this.s.list<User>(SYS, 'user'); }
  async user(id: string) { return this.s.get<User>(SYS, 'user', id); }
  async byEmail(email: string) { return (await this.users()).find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) ?? null; }

  async createUser(input: { email: string; name: string; role: Role; tenants: string[]; password: string }): Promise<User> {
    const p = passwordProblem(input.password); if (p) throw new Error(p);
    if (await this.byEmail(input.email)) throw new Error('Esiste già un utente con questa email.');
    const { salt, hash } = hashPassword(input.password);
    const u: User = { id: `u_${randomBytes(8).toString('hex')}`, email: input.email.trim().toLowerCase(), name: input.name.trim(), role: input.role, tenants: input.tenants, hash, salt, active: true, createdAt: new Date().toISOString() };
    await this.s.put(SYS, 'user', u.id, u); return u;
  }

  /** Creates the first administrator from the environment, once. */
  async bootstrap(email?: string, password?: string, name = 'Amministratore', reset = false) {
    if (!email || !password) return null;
    // Recovery: with ADMIN_RESET=1 the administrator named in the environment gets the environment password again (and is reactivated).
    const existing = reset ? await this.byEmail(email) : null;
    if (existing) {
      const p = passwordProblem(password); if (p) throw new Error(`ADMIN_PASSWORD: ${p}`);
      const { salt, hash } = hashPassword(password);
      await this.s.put(SYS, 'user', existing.id, { ...existing, salt, hash, active: true, role: 'admin' }); return existing;
    }
    if ((await this.users()).length) return null;
    return this.createUser({ email, name, role: 'admin', tenants: [], password });
  }

  async login(email: string, password: string, ip: string): Promise<{ token: string; session: Session } | { error: string }> {
    const key = `${ip}|${email.toLowerCase()}`, f = this.failures.get(key);
    if (f && f.until > Date.now()) return { error: 'Troppi tentativi. Riprova tra qualche minuto.' };
    const u = await this.byEmail(email);
    if (!u || !u.active || !checkPassword(password, u)) {
      const n = (f?.n ?? 0) + 1; this.failures.set(key, { n, until: n >= 5 ? Date.now() + 5 * 60_000 : 0 });
      return { error: 'Email o password non corrette.' };
    }
    this.failures.delete(key);
    return this.startSession(u);
  }

  async startSession(u: User): Promise<{ token: string; session: Session }> {
    const token = newToken(), session: Session = { userId: u.id, expires: Date.now() + this.sessionHours * 3_600_000, csrf: newToken() };
    await this.s.put(SYS, 'session', sha(token), session);
    return { token, session };
  }

  /**
   * A person who signed in with the company account. The first time an account is created with the environment's
   * default role and no usable password; afterwards the role is whatever an owner set. A deactivated person stays out.
   */
  async ssoSignIn(input: { email: string; name: string; tenant: string; role: Role }): Promise<User> {
    const found = await this.byEmail(input.email);
    if (found) {
      if (!found.active) throw new Error('Il tuo accesso è stato disattivato: chiedi al responsabile.');
      if (input.tenant === STAFF) { if (found.staff || found.role === 'admin') return found; const u = { ...found, staff: true }; await this.s.put(SYS, 'user', u.id, u); return u; }
      if (found.role !== 'admin' && !found.tenants.includes(input.tenant)) { const u = { ...found, tenants: [...found.tenants, input.tenant] }; await this.s.put(SYS, 'user', u.id, u); return u; }
      return found;
    }
    const { salt, hash } = hashPassword(randomBytes(32).toString('hex'));
    const u: User = { id: `u_${randomBytes(8).toString('hex')}`, email: input.email, name: input.name.slice(0, 80), role: input.role, tenants: input.tenant === STAFF ? [] : [input.tenant], hash, salt, active: true, createdAt: new Date().toISOString(), sso: true, ...(input.tenant === STAFF ? { staff: true } : {}) };
    await this.s.put(SYS, 'user', u.id, u); return u;
  }
  async session(token: string | undefined): Promise<{ session: Session; user: User } | null> {
    if (!token) return null;
    const s = await this.s.get<Session>(SYS, 'session', sha(token));
    if (!s || s.expires < Date.now()) return null;
    const u = await this.user(s.userId); if (!u || !u.active) return null;
    return { session: s, user: u };
  }
  async logout(token: string | undefined) { if (token) await this.s.del(SYS, 'session', sha(token)); }

  async invite(by: User, input: { email: string; name: string; role: Role; tenant: string; start?: 'api' | 'demo' }): Promise<string> {
    if (!can(by.role, 'owner') || (by.role !== 'admin' && (!by.tenants.includes(input.tenant) || input.role === 'admin'))) throw new Error('Non puoi invitare con questo ruolo.');
    const token = newToken();
    await this.s.put<Invite>(SYS, 'invite', sha(token), { ...input, email: input.email.trim().toLowerCase(), expires: Date.now() + 72 * 3_600_000, by: by.id });
    return token;
  }
  async inviteFor(token: string) { const i = await this.s.get<Invite>(SYS, 'invite', sha(token)); return i && i.expires > Date.now() ? i : null; }
  async acceptInvite(token: string, password: string): Promise<User> {
    const i = await this.inviteFor(token); if (!i) throw new Error('Invito scaduto o non valido.');
    const existing = await this.byEmail(i.email);
    let u: User;
    if (existing) {
      const p = passwordProblem(password); if (p) throw new Error(p);
      const { salt, hash } = hashPassword(password);
      u = { ...existing, salt, hash, tenants: [...new Set([...existing.tenants, i.tenant])] }; await this.s.put(SYS, 'user', u.id, u);
    } else u = await this.createUser({ email: i.email, name: i.name, role: i.role, tenants: [i.tenant], password });
    if (i.start && u.start !== i.start) { u = { ...u, start: i.start }; await this.s.put(SYS, 'user', u.id, u); }
    await this.s.del(SYS, 'invite', sha(token)); return u;
  }
  async setActive(id: string, active: boolean) { const u = await this.user(id); if (u) await this.s.put(SYS, 'user', id, { ...u, active }); }
}

export function canSeeTenant(u: User, tenant: string) { return u.role === 'admin' || !!u.staff || u.tenants.includes(tenant); }
/** Company sign-in for FinGroove staff covers the whole platform, not one environment. */
export const STAFF = '*';
