/**
 * FinGroove Engagement sandbox: HTTP server (ADR-053). `npm run sandbox` → http://localhost:8090
 * Environment: see services/sandbox/.env.example. Without DATABASE_URL it keeps data in memory (or in DATA_DIR).
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Auth, can, canSeeTenant, type Role, type User } from './auth.ts';
import { storeFromEnv, type DocStore } from './store.ts';
import { Channels, checkDomain, configFromEnv, twilioSignature, type ChannelConfig } from './channels.ts';
import { SandboxApp, type Tenant } from './app.ts';
import * as UI from './ui.ts';
import * as UP from './ui-platform.ts';
import { CHANNELS, type ChannelId, type ContentItem, type ContactPolicy, type JourneyDef, type LeverId, type Purpose, type Reward, type Step } from '../../orchestrator/src/model.ts';
import { CHANNEL_LABEL } from './world.ts';
import { LEVERS } from '../../orchestrator/src/levers.ts';
import { EngineError } from '../../orchestrator/src/engine.ts';
import { ContentError } from '../../orchestrator/src/content.ts';
import type { Platform } from './platform.ts';
import { blankJourney, journeyFromEditor, slugId } from './journey-input.ts';
import { Sso, SsoError, defaultIssuer, type Provider } from './sso.ts';
import { VERTICAL_LABEL, type Vertical } from '../../orchestrator/src/catalogue.ts';
import { validateJourney } from '../../orchestrator/src/journeys.ts';
import { createHash } from 'node:crypto';
import { xlsx } from './xlsx.ts';
import { regulationText } from './contest.ts';
import { modelCards, modelCardsText } from './modelcards.ts';
import { cleanOrigins, embedConfig, readToken, saveEmbed, signToken, walletWidget, SIGN_SNIPPET_NODE } from './embed.ts';
import { authenticate, createKey, keysOf, revokeKey, toEvents, touchKey, type Scope } from './connectors.ts';
import * as SC from './showcase.ts';
import * as XP from './experience.ts';
import { qrSvg } from './qr.ts';
import * as DP from './devportal.ts';
import { reportSubscribers, sendDueReports, setReportSubscription } from './report-mail.ts';
import { alertsFor, applyEdits, forecastOf, newJob, opsFor, optionsFor, prepareAll, type Job, type Proposal } from './agent-run.ts';
import { readGoal, readerConfigFromEnv, transcribe, transcribeConfigFromEnv, writeDrafts, type Reading } from './llm-reader.ts';
import { INTENT_LABEL, ruleReader, describeTarget, questionsFor, memoryFor, type ForecastRec } from '../../orchestrator/src/agent.ts';

const here = dirname(fileURLToPath(import.meta.url));
/** Precomputed by tools/simulatore/build-grid.mts from real model runs; embedded in the simulator page as data. */
const SIM_GRID = readFileSync(join(here, '../public/simulatore-grid.json'), 'utf8');
const STATIC: Record<string, [string, Buffer]> = {
  '/static/app.css': ['text/css; charset=utf-8', readFileSync(join(here, '../public/app.css'))],
  '/static/fingroove.png': ['image/png', readFileSync(join(here, '../public/fingroove.png'))],
  '/static/editor.js': ['text/javascript; charset=utf-8', readFileSync(join(here, '../public/editor.js'))],
  ...Object.fromEntries(['onegroove-symbol-neg.png', 'onegroove-symbol-pos.png', 'onegroove-platform-neg.png', 'onegroove-platform-pos.png', 'favicon.png'].map((f) => [`/static/brand/${f}`, ['image/png', readFileSync(join(here, `../public/brand/${f}`))] as [string, Buffer]])),
  '/static/fonts/inter.woff2': ['font/woff2', readFileSync(join(here, '../public/fonts/inter.woff2'))],
  '/static/fonts/space-grotesk.woff2': ['font/woff2', readFileSync(join(here, '../public/fonts/space-grotesk.woff2'))],
  '/static/agent.js': ['text/javascript; charset=utf-8', readFileSync(join(here, '../public/agent.js'))],
  '/static/copy.js': ['text/javascript; charset=utf-8', readFileSync(join(here, '../public/copy.js'))],
  '/static/embed.css': ['text/css; charset=utf-8', readFileSync(join(here, '../public/embed.css'))],
  '/static/simulatore.js': ['text/javascript; charset=utf-8', readFileSync(join(here, '../public/simulatore.js'))],
  '/static/simulatore.css': ['text/css; charset=utf-8', readFileSync(join(here, '../public/simulatore.css'))],
};
/** API reference for the developer portal (ADR-057), generated from the OpenAPI contract by tools/devportal. */
let apiRefCache: DP.ApiReference | undefined;
const apiRef = (): DP.ApiReference => (apiRefCache ??= JSON.parse(readFileSync(join(here, '../public/api-reference.json'), 'utf8')) as DP.ApiReference);
const ASSET_VERSION = createHash('sha256').update(Object.values(STATIC).map(([, b]) => b.toString('base64')).join('')).digest('hex').slice(0, 10);
const versioned = (html: string) => html.replace(/(\/static\/[\w/.-]+\.(?:css|js|png|woff2))(?=["'])/g, `$1?v=${ASSET_VERSION}`);

type Res = ServerResponse;
const parseCookies = (h?: string) => Object.fromEntries((h ?? '').split(';').map((p) => p.trim().split('=')).filter((p) => p.length === 2).map(([k, v]) => [k!, decodeURIComponent(v!)]));
async function body(req: IncomingMessage, max = 64 * 1024): Promise<string> {
  let size = 0; const chunks: Buffer[] = [];
  for await (const c of req) { size += (c as Buffer).length; if (size > max) throw new Error('richiesta troppo grande'); chunks.push(c as Buffer); }
  return Buffer.concat(chunks).toString('utf8');
}
const form = (s: string) => Object.fromEntries(new URLSearchParams(s));
async function bodyBuffer(req: IncomingMessage, max: number): Promise<Buffer> {
  let size = 0; const chunks: Buffer[] = [];
  for await (const c of req) { size += (c as Buffer).length; if (size > max) throw Object.assign(new Error('File troppo grande: al massimo 60 MB.'), { status: 413 }); chunks.push(c as Buffer); }
  return Buffer.concat(chunks);
}
/** multipart/form-data: text fields and files, kept as buffers. */
export function multipart(buf: Buffer, contentType: string): { fields: Record<string, string>; files: Record<string, { filename: string; data: Buffer }> } {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  const out = { fields: {} as Record<string, string>, files: {} as Record<string, { filename: string; data: Buffer }> };
  if (!m) return out;
  const sep = Buffer.from(`--${m[1] ?? m[2]}`);
  let pos = buf.indexOf(sep);
  while (pos >= 0) {
    const start = pos + sep.length;
    if (buf.slice(start, start + 2).toString() === '--') break;
    const next = buf.indexOf(sep, start);
    if (next < 0) break;
    const part = buf.slice(start + 2, next - 2);
    const hEnd = part.indexOf('\r\n\r\n');
    if (hEnd > 0) {
      const head = part.slice(0, hEnd).toString('utf8'), data = part.slice(hEnd + 4);
      const name = /name="([^"]*)"/i.exec(head)?.[1], filename = /filename="([^"]*)"/i.exec(head)?.[1];
      if (name && filename !== undefined) out.files[name] = { filename, data };
      else if (name) out.fields[name] = data.toString('utf8');
    }
    pos = next;
  }
  return out;
}

export interface ServerDeps { store: DocStore; cfg: ChannelConfig; channels?: Channels; secureCookies?: boolean; autoBuild?: boolean; sso?: Sso; reader?: import('./llm-reader.ts').ReaderConfig; transcriber?: import('./llm-reader.ts').TranscribeConfig }

export async function createSandbox(deps: ServerDeps) {
  const auth = new Auth(deps.store);
  const channels = deps.channels ?? new Channels(deps.cfg);
  const app = new SandboxApp(deps.store, channels, { autoBuild: deps.autoBuild ?? true });
  const secure = deps.secureCookies ?? deps.cfg.baseUrl.startsWith('https://');
  const sso = deps.sso ?? new Sso(deps.cfg.baseUrl);
  const sessionCookie = (token: string) => `sb=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${auth.sessionHours * 3600}${secure ? '; Secure' : ''}`;
  const flashes = new Map<string, { kind: 'ok' | 'err'; text: string; extra?: string }>();
  /** Campaign proposals waiting for approval, by id: kept on the server so the form cannot change what was tested. */
  const proposals = new Map<string, Proposal>();
  /** Proposals and jobs live in memory for speed and in the store for restarts and several instances. */
  const keepProposal = (p: Proposal) => { proposals.set(p.id, p); if (proposals.size > 300) proposals.delete(proposals.keys().next().value!); void deps.store.put(p.tenant, 'proposal', p.id, p).catch(() => undefined); };
  const getProposal = async (id: string, tenant: string): Promise<Proposal | undefined> => {
    const m = proposals.get(id) ?? (await deps.store.get<Proposal>(tenant, 'proposal', id)) ?? undefined;
    if (!m || m.tenant !== tenant) return undefined;
    proposals.set(id, m); return m;
  };
  const saveJob = (j: Job) => { void deps.store.put(j.tenant, 'agentjob', j.id, j).catch(() => undefined); };
  const getJob = async (id: string, tenant: string): Promise<Job | undefined> => {
    const m = jobs.get(id);
    if (m) return m.tenant === tenant ? m : undefined;
    const d = await deps.store.get<Job>(tenant, 'agentjob', id);
    if (!d || d.tenant !== tenant) return undefined;
    // A job found only in the store was interrupted by a restart while it ran.
    if (d.status === 'in corso') { d.status = 'errore'; d.error = 'La preparazione è stata interrotta da un riavvio del server: riprova.'; }
    return d;
  };
  /** Requests per person in a sliding window, for the agent's heavy pages and the voice notes. */
  const hits = new Map<string, number[]>();
  const limited = (key: string, max: number, windowMs: number) => {
    const now = Date.now(), list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    list.push(now); hits.set(key, list);
    if (hits.size > 5000) hits.delete(hits.keys().next().value!);
    return list.length > max;
  };
  const jobs = new Map<string, Job>();
  const readerCfg = deps.reader ?? readerConfigFromEnv(), transcribeCfg = deps.transcriber ?? transcribeConfigFromEnv();
  /** The goal of a proposal as form fields, so that a fix changes only what it says. */
  const goalFields = (pr: Proposal): Record<string, string> => {
    const g = pr.goal, f: Record<string, string> = { goal: pr.text, option: pr.option.id, intent: g.intent, budgetEur: String(g.budgetEur), days: String(g.days), ch_set: '1' };
    if (g.target.relative !== undefined) f.relativePct = String(Math.round(g.target.relative * 100));
    if (g.rewardEur !== undefined) f.rewardEur = String(g.rewardEur);
    if (g.share !== undefined) f.sharePct = String(Math.round(g.share * 100));
    if (g.inactiveDays !== undefined) f.inactiveDays = String(g.inactiveDays);
    for (const ch of g.channels) if (ch !== 'inapp') f[`ch_${ch}`] = 'on';
    return f;
  };

  /** Pages run no script, except the editor, which loads only our own file (no inline code, no other origin). */
  const headers = (res: Res, type = 'text/html; charset=utf-8', scripts = false) => {
    res.setHeader('content-type', type);
    res.setHeader('content-security-policy', `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src ${scripts ? "'self'" : "'none'"}; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`);
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'same-origin'); res.setHeader('x-frame-options', 'DENY');
    if (secure) res.setHeader('strict-transport-security', 'max-age=31536000; includeSubDomains');
  };
  // Static files carry a version from their content, so a browser never keeps an old stylesheet or script after a deploy.
  const send = (res: Res, status: number, html: string, scripts = false) => { headers(res, undefined, scripts); res.statusCode = status; res.end(versioned(html)); };
  const sendJson = (res: Res, status: number, data: unknown) => { headers(res, 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.statusCode = status; res.end(JSON.stringify(data)); };
  const redirect = (res: Res, to: string) => { res.statusCode = 303; res.setHeader('location', to); res.end(); };
  const setFlash = (token: string | undefined, kind: 'ok' | 'err', text: string, extra?: string) => { if (token) flashes.set(token, { kind, text, extra }); };

  async function handle(req: IncomingMessage, res: Res) {
    const url = new URL(req.url ?? '/', 'http://x');
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const method = req.method ?? 'GET';
    if (STATIC[path]) { const [t, b] = STATIC[path]!; res.setHeader('content-type', t); res.setHeader('cache-control', url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'no-cache'); res.end(b); return; }
    // Theme of the console (dark or light): a cosmetic cookie, then back to the page.
    if (path === '/tema') {
      const to = url.searchParams.get('to') === 'light' ? 'light' : 'dark', back = url.searchParams.get('back') ?? '/';
      res.setHeader('set-cookie', `ogtheme=${to}; Path=/; SameSite=Lax; Max-Age=31536000${secure ? '; Secure' : ''}`);
      redirect(res, back.startsWith('/') && !back.startsWith('//') ? back : '/'); return;
    }
    if (path === '/health') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ok: true })); return; }

    // The wallet component inside the client's app (no session; a short token signed by the client's backend).
    if (path === '/embed/wallet' && method === 'GET') {
      const who = await readToken((tid) => embedConfig(deps.store, tid), url.searchParams.get('token') ?? '', Math.floor(Date.now() / 1000));
      const fail = (status: number, text: string) => { headers(res); res.setHeader('cache-control', 'no-store'); res.statusCode = status; res.end(`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/static/embed.css"><main><section><p class="muted">${text}</p></section></main>`); };
      if ('error' in who) { fail(401, 'Il wallet non è disponibile in questo momento.'); return; }
      const tenant = await app.tenant(who.tenant), pl = tenant ? app.ready(tenant) : undefined, cfg = await embedConfig(deps.store, who.tenant);
      if (!tenant || !pl || !cfg || !pl.engine.profile(who.card)) { fail(404, 'Il wallet non è disponibile in questo momento.'); return; }
      const views = pl.engine.games.view(who.card);
      const missions: { name: string; pct: number; done: boolean }[] = [];
      let level: string | undefined;
      for (const [gid, v] of Object.entries(views)) { const g = pl.engine.games.def(gid); if (!g) continue; if (g.kind === 'levels') level = String(v.levelLabel ?? ''); else missions.push({ name: g.name, pct: Number(v.progress ?? 0), done: v.done === true }); }
      const html = walletWidget({ name: tenant.name, color: tenant.color, card: who.card, wallet: await app.wallet(tenant.id, who.card), inbox: await app.inbox(tenant.id, who.card), level, missions: missions.slice(0, 4) });
      res.setHeader('content-type', 'text/html; charset=utf-8');
      res.setHeader('content-security-policy', `default-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; frame-ancestors 'self' ${cfg.origins.join(' ')}; base-uri 'none'; form-action 'none'`);
      res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer'); res.setHeader('cache-control', 'no-store');
      res.end(versioned(html)); return;
    }

    // Data connectors (no session; authenticated by an environment key, see connectors.ts).
    if (path.startsWith('/api/v1/')) {
      const api = (status: number, data: unknown) => { res.statusCode = status; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(data)); };
      const scope = path === '/api/v1/file' ? 'file' : 'eventi';
      const key = await authenticate(deps.store, req.headers.authorization, scope);
      if ('error' in key) { api(key.status, { ok: false, errore: key.error }); return; }
      if (limited(`api:${key.hash}`, scope === 'file' ? 10 : 120, 60_000)) { res.setHeader('retry-after', '60'); api(429, { ok: false, errore: 'Troppe richieste: al massimo 120 al minuto per gli eventi, 10 per i file.' }); return; }
      const tenant = await app.tenant(key.tenant);
      if (!tenant) { api(404, { ok: false, errore: 'Ambiente non più esistente.' }); return; }
      const pseudoKey = (await app.dataImport(tenant.id)) && process.env.SANDBOX_DATA_KEY ? process.env.SANDBOX_DATA_KEY : undefined;
      try {
        if (path === '/api/v1/stato' && method === 'GET') { api(200, { ok: true, ambiente: tenant.name, pronto: !!app.ready(tenant), permessi: key.scopes, datiDelCliente: !!pseudoKey }); return; }
        if (path === '/api/v1/eventi' && method === 'POST') {
          let parsed: unknown; try { parsed = JSON.parse(await body(req, 2 * 1024 * 1024)); } catch { api(400, { ok: false, errore: 'JSON non leggibile (al massimo 2 MB).' }); return; }
          const pl = app.ready(tenant); if (!pl) { api(503, { ok: false, errore: 'Ambiente in preparazione: riprova tra un minuto.' }); return; }
          const { events, refused } = toEvents(parsed, { tenant: tenant.id, nowIso: new Date(pl.engine.now).toISOString(), pseudoKey });
          if (refused.some((r) => r.index < 0)) { api(400, { ok: false, errore: refused[0]!.reason }); return; }
          const r = await app.ingestApi(tenant, key.name, events);
          await touchKey(deps.store, key);
          api(200, { ok: true, accettati: r.accepted, rifiutati: [...refused.map((x) => ({ indice: x.index, motivo: x.reason })), ...r.refused.map((x) => ({ id: x.id, motivo: x.reason }))] }); return;
        }
        if (path === '/api/v1/file' && method === 'POST') {
          const ct = req.headers['content-type'] ?? '';
          let tx = '', cons: string | undefined;
          if (ct.startsWith('multipart/form-data')) { const mp = multipart(await bodyBuffer(req, 60 * 1024 * 1024), ct); tx = mp.files.transazioni?.data.toString('utf8') ?? ''; cons = mp.files.consensi?.data.length ? mp.files.consensi.data.toString('utf8') : undefined; }
          else tx = (await bodyBuffer(req, 60 * 1024 * 1024)).toString('utf8');
          const r = await app.loadData(tenant, { email: `connettore:${key.name}` } as never, tx, cons, process.env.SANDBOX_DATA_KEY);
          await touchKey(deps.store, key);
          api(r.ok ? 200 : 422, r.ok ? { ok: true, carte: r.cards, scontrini: r.accepted, nota: 'L\'ambiente si ricostruisce sui dati ricevuti.' } : { ok: false, errore: r.refused }); return;
        }
        api(404, { ok: false, errore: 'Indirizzo non previsto: /api/v1/stato (GET), /api/v1/eventi (POST), /api/v1/file (POST).' });
      } catch (err) { api((err as { status?: number }).status ?? 500, { ok: false, errore: (err as Error).message }); }
      return;
    }

    // Experiences (experience.ts): the page saves the person's journey and reads the shared totals, through the
    // personal link's cookie (its path is /p/<slug>, so these addresses live under it).
    const xm = path.match(/^\/p\/([a-z0-9-]{1,48})\/_api\/(stato|contatori|qr\.svg)$/);
    if (xm) {
      const slug = xm[1]!, ck = parseCookies(req.headers.cookie)[`sv_${slug}`] ?? '';
      const l = ck ? await SC.link(deps.store, ck) : null;
      res.setHeader('cache-control', 'no-store'); res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('x-content-type-options', 'nosniff');
      const out = (st: number, o: unknown) => { res.statusCode = st; res.end(JSON.stringify(o)); };
      if (!l || l.slug !== slug) { out(401, { ok: false }); return; }
      if (limited(`xp:${l.token}`, 120, 60_000)) { out(429, { ok: false }); return; }
      try {
        const own = `${deps.cfg.baseUrl}/p/${slug}/?k=${l.token}`;
        if (xm[2] === 'stato' && method === 'GET') { const j = await XP.journey(deps.store, l.token); out(200, { ok: true, nome: l.label, link: own, stato: j?.state ?? null, contatori: await XP.counters(deps.store, slug) }); return; }
        // The person's own link as a QR, to open it on the phone from a computer.
        if (xm[2] === 'qr.svg' && method === 'GET') { res.setHeader('content-type', 'image/svg+xml'); res.statusCode = 200; res.end(qrSvg(own)); return; }
        if (xm[2] === 'stato' && method === 'PUT') {
          if (!(req.headers['content-type'] ?? '').startsWith('application/json')) { out(415, { ok: false }); return; }
          const j = await XP.saveJourney(deps.store, l, JSON.parse(await body(req, XP.MAX_STATE + 1024))); out(200, { ok: true, complete: j.complete }); return;
        }
        if (xm[2] === 'contatori' && method === 'GET') { out(200, { ok: true, ...(await XP.counters(deps.store, slug)) }); return; }
        out(405, { ok: false });
      } catch (err) { out((err as { status?: number }).status ?? 400, { ok: false, errore: (err as Error).message }); }
      return;
    }

    // Showcases: a proposal site opened through a personal link (no account), with the visit recorded (showcase.ts).
    const sm = path.match(/^\/p\/([a-z0-9-]{1,48})(?:\/(.*))?$/);
    if (sm && method === 'GET') {
      const slug = sm[1]!, k = url.searchParams.get('k') ?? '', ck = parseCookies(req.headers.cookie)[`sv_${slug}`] ?? '';
      const l = (k && await SC.link(deps.store, k)) || (ck && await SC.link(deps.store, ck)) || null;
      const deny = () => { headers(res); res.setHeader('cache-control', 'no-store'); res.statusCode = 404; res.end(versioned(UI.messagePage('Link non valido', 'Il link è scaduto o non è corretto. Chiedi a chi te l\'ha mandato un nuovo link.'))); };
      if (!l || l.slug !== slug) { deny(); return; }
      if (k && k !== ck) res.setHeader('set-cookie', `sv_${slug}=${k}; Path=/p/${slug}; HttpOnly; SameSite=Lax; Max-Age=2592000${secure ? '; Secure' : ''}`);
      if (sm[2] === undefined && !req.url!.split('?')[0]!.endsWith('/')) { redirect(res, `/p/${slug}/${url.search}`); return; }
      const rel = decodeURIComponent(sm[2] || 'index.html');
      const type = SC.typeOf(rel), file = type ? await SC.siteFile(deps.store, slug, rel) : null;
      if (!file) {
        // Long videos and audio of an experience are stored in chunks and served a piece at a time (at most 4 MB a response).
        const mm = XP.mediaPath(rel) ? await XP.mediaMeta(deps.store, slug, rel) : null;
        if (mm) {
          res.setHeader('content-type', mm.type); res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('cache-control', 'private, max-age=86400'); res.setHeader('accept-ranges', 'bytes');
          const r = SC.range(req.headers.range, mm.size) ?? [0, mm.size - 1];
          const end = Math.min(r[1], r[0] + 4 * 1024 * 1024 - 1);
          if (req.headers.range || end < mm.size - 1) { res.statusCode = 206; res.setHeader('content-range', `bytes ${r[0]}-${end}/${mm.size}`); }
          res.setHeader('content-length', String(end - r[0] + 1)); res.end(await XP.mediaRange(deps.store, mm, r[0], end)); return;
        }
      }
      if (!file || !type) { res.statusCode = 404; res.end(); return; }
      res.setHeader('content-type', type); res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer'); res.setHeader('x-robots-tag', 'noindex, nofollow');
      if (type.startsWith('text/html')) { res.setHeader('content-security-policy', SC.SITE_CSP); res.setHeader('cache-control', 'no-store'); }
      else res.setHeader('cache-control', 'private, max-age=3600');
      res.setHeader('accept-ranges', 'bytes');
      const r = SC.range(req.headers.range, file.length);
      if (req.headers.range && r) { res.statusCode = 206; res.setHeader('content-range', `bytes ${r[0]}-${r[1]}/${file.length}`); res.setHeader('content-length', String(r[1] - r[0] + 1)); res.end(file.subarray(r[0], r[1] + 1)); return; }
      res.setHeader('content-length', String(file.length)); res.end(file); return;
    }
    if (path === '/api/visita' && method === 'POST') {
      res.statusCode = 204;
      if (limited(`visita:${req.socket.remoteAddress ?? ''}`, 240, 60_000)) { res.end(); return; }
      try {
        const ev = JSON.parse(await body(req, 8 * 1024)) as { k?: string };
        const l = typeof ev.k === 'string' ? await SC.link(deps.store, ev.k) : null;
        if (l) await SC.recordVisit(deps.store, l.token, ev);
      } catch { /* an unreadable beacon is ignored */ }
      res.end(); return;
    }

    // Webhooks from the providers (no session; authenticated by secret or signature).
    if (path === '/hooks/brevo' && method === 'POST') {
      if (!deps.cfg.webhookSecret || url.searchParams.get('k') !== deps.cfg.webhookSecret) { res.statusCode = 403; res.end(); return; }
      const ev = JSON.parse(await body(req)) as { event?: string; 'message-id'?: string };
      if (ev['message-id']) await app.deliveryEvent(ev['message-id'], ev.event ?? 'evento');
      res.end('ok'); return;
    }
    if (path === '/hooks/twilio' && method === 'POST') {
      const raw = await body(req), params = form(raw);
      const sig = req.headers['x-twilio-signature'];
      if (!deps.cfg.twilioToken || sig !== twilioSignature(deps.cfg.twilioToken, `${deps.cfg.baseUrl}/hooks/twilio`, params)) { res.statusCode = 403; res.end(); return; }
      if (params.MessageSid) await app.deliveryEvent(params.MessageSid, params.MessageStatus ?? 'evento');
      res.end('ok'); return;
    }
    // One-click unsubscribe (RFC 8058): GET shows a confirmation, POST unsubscribes.
    const unsub = path.match(/^\/u\/([\w-]+)$/);
    if (unsub) {
      if (method === 'POST') { await app.unsubscribe(unsub[1]!); send(res, 200, UI.messagePage('Fatto', 'Non riceverai più messaggi di prova da questa sandbox.')); return; }
      send(res, 200, UI.page('Disiscrizione', `<div class="login"><div class="card"><h1 style="font-size:22px">Non ricevere più messaggi</h1><form method="post"><button class="btn pri">Conferma</button></form></div></div>`)); return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const token = cookies.sb;
    if (path === '/login') {
      if (method === 'POST') {
        const f = form(await body(req));
        const r = await auth.login(f.email ?? '', f.password ?? '', req.socket.remoteAddress ?? '');
        if ('error' in r) { send(res, 401, UI.loginPage(r.error)); return; }
        res.setHeader('set-cookie', sessionCookie(r.token));
        redirect(res, '/?entrata=1'); return;
      }
      send(res, 200, UI.loginPage()); return;
    }
    // Company sign-in. The state is also bound to this browser with a short cookie, so a sign-in started
    // elsewhere cannot be completed here (login CSRF).
    if (path === '/sso/start' && method === 'POST') {
      const email = (form(await body(req)).email ?? '').trim().toLowerCase();
      const cfg = await app.ssoForEmail(email);
      if (!cfg) { send(res, 400, UI.loginPage('Per questo dominio l\'accesso aziendale non è attivo: entra con email e password.')); return; }
      try {
        const to = await sso.start(cfg, email);
        const state = new URL(to).searchParams.get('state')!;
        res.setHeader('set-cookie', `sbsso=${state}; Path=/sso; HttpOnly; SameSite=Lax; Max-Age=600${secure ? '; Secure' : ''}`);
        redirect(res, to);
      } catch (err) { send(res, 502, UI.loginPage(err instanceof SsoError ? err.message : 'Il provider aziendale non risponde: riprova tra poco.')); }
      return;
    }
    if (path === '/sso/callback') {
      const state = url.searchParams.get('state') ?? '', code = url.searchParams.get('code') ?? '';
      const bound = /(?:^|;\s*)sbsso=([^;]+)/.exec(req.headers.cookie ?? '')?.[1];
      if (url.searchParams.get('error')) { send(res, 401, UI.loginPage(`Accesso aziendale non completato: ${(url.searchParams.get('error_description') ?? url.searchParams.get('error') ?? '').slice(0, 160)}`)); return; }
      if (!state || !code || bound !== state) { send(res, 400, UI.loginPage('Accesso aziendale non valido: ricomincia dalla pagina di accesso.')); return; }
      try {
        const who = await sso.finish(state, code, (t) => app.ssoConfig(t));
        const u = await auth.ssoSignIn({ email: who.email, name: who.name, tenant: who.tenant, role: who.role });
        const r = await auth.startSession(u);
        res.setHeader('set-cookie', [sessionCookie(r.token), `sbsso=; Path=/sso; Max-Age=0`]);
        if (who.tenant === '*') console.log(JSON.stringify({ event: 'staff-sign-in', domain: who.email.split('@')[1] })); else await app.audit(who.tenant, who.email, 'accesso aziendale', 'entrato con l\'account aziendale');
        redirect(res, who.tenant === '*' ? '/' : `/t/${who.tenant}`);
      } catch (err) { send(res, 401, UI.loginPage(err instanceof SsoError || err instanceof Error ? err.message : 'Accesso aziendale non riuscito.')); }
      return;
    }
    const inv = path.match(/^\/invito\/([\w-]+)$/);
    if (inv) {
      const i = await auth.inviteFor(inv[1]!);
      if (!i) { send(res, 410, UI.messagePage('Invito non valido', 'L\'invito è scaduto o è già stato usato. Chiedi un nuovo invito.')); return; }
      if (method === 'POST') {
        try { await auth.acceptInvite(inv[1]!, form(await body(req)).password ?? ''); send(res, 200, UI.loginPage(undefined, 'Accesso attivato: entra con la tua email e la nuova password.')); }
        catch (err) { send(res, 400, UI.invitePage(inv[1]!, i.email, (err as Error).message)); }
        return;
      }
      send(res, 200, UI.invitePage(inv[1]!, i.email)); return;
    }

    // FinGroove Developers: the public page to ask for access (devportal.ts). Five requests an hour per connection;
    // the address is kept only in memory for that count, never stored.
    if (path === '/accesso') {
      if (method === 'POST') {
        if (limited(`accesso:${req.socket.remoteAddress ?? ''}`, 5, 3_600_000)) { send(res, 429, DP.requestPage({}, ['Troppe richieste da questa connessione: riprova più tardi.'])); return; }
        const f = form(await body(req, 16 * 1024)), r = DP.readRequest(f);
        if ('bot' in r) { send(res, 200, DP.thanksPage('')); return; }
        if ('problems' in r) { send(res, 400, DP.requestPage(f, r.problems)); return; }
        const saved = await DP.saveRequest(deps.store, r.input);
        console.log(JSON.stringify({ event: 'access-request', interest: saved.interest, source: saved.source }));
        send(res, 200, DP.thanksPage(saved.name)); return;
      }
      send(res, 200, DP.requestPage({ source: (url.searchParams.get('da') ?? '').slice(0, 40), interest: DP.interestFrom(url.searchParams.get('uso')) })); return;
    }

    const who = await auth.session(token);
    if (!who) { redirect(res, '/login'); return; }
    const user = who.user;
    let posted: Record<string, string> = {};
    let json: unknown;
    let files: Record<string, { filename: string; data: Buffer }> = {};
    if (method === 'POST' && (req.headers['content-type'] ?? '').startsWith('multipart/form-data')) {
      const mp = multipart(await bodyBuffer(req, 60 * 1024 * 1024), req.headers['content-type']!);
      posted = mp.fields; files = mp.files;
      if (posted._csrf !== who.session.csrf) { send(res, 403, UI.messagePage('Richiesta non valida', 'La pagina era scaduta. Torna indietro e riprova.')); return; }
    } else if (method === 'POST' && (req.headers['content-type'] ?? '').startsWith('application/json')) {
      if (req.headers['x-csrf-token'] !== who.session.csrf) { sendJson(res, 403, { ok: false, problems: ['La pagina era scaduta: ricaricala.'] }); return; }
      try { json = JSON.parse(await body(req)); } catch { sendJson(res, 400, { ok: false, problems: ['Dati non leggibili.'] }); return; }
    } else if (method === 'POST') {
      posted = form(await body(req));
      if (posted._csrf !== who.session.csrf) { send(res, 403, UI.messagePage('Richiesta non valida', 'La pagina era scaduta. Torna indietro e riprova.')); return; }
    }
    const fl = token ? flashes.get(token) : undefined; if (token) flashes.delete(token);
    const theme: UI.Theme = cookies.ogtheme === 'light' ? 'light' : 'dark';
    const ctx = (tenant?: Tenant): UI.Ctx => ({ user, csrf: who.session.csrf, tenant, flash: fl ? { kind: fl.kind, text: fl.text } : undefined, theme, path: url.pathname + url.search });
    const need = (r: Role) => { if (!can(user.role, r)) throw Object.assign(new Error('Il tuo ruolo non lo consente.'), { status: 403 }); };

    if (path === '/logout' && method === 'POST') { await auth.logout(token); res.setHeader('set-cookie', 'sb=; Path=/; Max-Age=0'); redirect(res, '/login'); return; }
    if (path === '/') {
      // Right after signing in, a person who asked for the API lands on the reference (the two doors of the site, ADR-057).
      if (url.searchParams.get('entrata') === '1' && user.start === 'api' && user.role !== 'admin') { redirect(res, '/sviluppatori'); return; }
      const ts = await app.tenants(user);
      if (ts.length === 1 && user.role !== 'admin') { redirect(res, `/t/${ts[0]!.id}`); return; }
      send(res, 200, UI.tenantsPage(ctx(), ts, (id) => app.runtimes.isBuilding(id))); return;
    }
    if (path === '/ambienti' && method === 'POST') {
      need('admin');
      const vertical = (Object.keys(VERTICAL_LABEL) as Vertical[]).find((v) => v === posted.vertical) ?? 'gdo';
      const t = await app.createTenant(user, { name: posted.name ?? 'Ambiente', cards: Number(posted.cards ?? 8000), vertical, color: /^#[0-9a-f]{6}$/i.test(posted.color ?? '') ? posted.color : undefined });
      setFlash(token, 'ok', `Ambiente «${t.name}» creato: i dati sono in preparazione.`); redirect(res, `/t/${t.id}`); return;
    }

    // FinGroove Developers behind the sign-in: where to start, the API reference, the contract as JSON (ADR-057).
    if (path === '/sviluppatori' || path.startsWith('/sviluppatori/')) {
      if (path === '/sviluppatori') { send(res, 200, DP.portalHome(ctx(), await app.tenants(user), apiRef(), deps.cfg.baseUrl)); return; }
      if (path === '/sviluppatori/api') { send(res, 200, DP.apiPage(ctx(), apiRef(), (url.searchParams.get('q') ?? '').slice(0, 80))); return; }
      if (path === '/sviluppatori/openapi.json') { headers(res, 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.setHeader('content-disposition', 'attachment; filename="fingroove-api-reference.json"'); res.end(JSON.stringify(apiRef())); return; }
    }
    // Access requests (administrators): approve with an invitation on an environment, refuse, erase.
    if (path === '/richieste' || path.startsWith('/richieste/')) {
      need('admin');
      const rm = path.match(/^\/richieste\/(ar_[0-9a-f]{16})\/(approva|rifiuta|cancella)$/);
      if (rm && method === 'POST') {
        try {
          if (rm[2] === 'approva') {
            const r = await DP.request(deps.store, rm[1]!);
            if (!r || r.status !== 'in attesa') throw new Error('La richiesta non è più in attesa.');
            const t = await app.tenant(posted.tenant ?? '');
            if (!t) throw new Error('Scegli un ambiente.');
            const role: Role = posted.role === 'marketing' ? 'marketing' : 'viewer';
            const tok = await auth.invite(user, { email: r.email, name: r.name, role, tenant: t.id, start: DP.startFor(r.interest) });
            const done = await DP.decide(deps.store, r.id, 'approvata', user, `${t.name} · ${role}`);
            await app.audit(t.id, user.email, 'accesso approvato', `${r.email} · ${role}`);
            send(res, 200, DP.approvedPage(ctx(), done, `${deps.cfg.baseUrl}/invito/${tok}`, t.name), true); return;
          }
          if (rm[2] === 'rifiuta') { await DP.decide(deps.store, rm[1]!, 'rifiutata', user, posted.note ?? ''); setFlash(token, 'ok', 'Richiesta rifiutata.'); }
          else { await DP.eraseRequest(deps.store, rm[1]!); setFlash(token, 'ok', 'Dati della richiesta cancellati.'); }
        } catch (err) { setFlash(token, 'err', (err as Error).message); }
        redirect(res, '/richieste'); return;
      }
      if (path === '/richieste') { send(res, 200, DP.requestsPage(ctx(), await DP.requests(deps.store), await app.tenants(user), deps.cfg.baseUrl)); return; }
    }

    // Showcases (administrators): upload a site, create personal links, read the visits.
    if (path === '/presentazioni' || path.startsWith('/presentazioni/')) {
      need('admin');
      if (path === '/presentazioni' && method === 'POST') {
        try {
          const zip = files.zip?.data; if (!zip?.length) throw new Error('Scegli lo zip del sito.');
          const slug = SC.cleanSlug(posted.slug || posted.title || ''); if (!slug) throw new Error('Scrivi un nome breve per l\'indirizzo.');
          const s2 = await SC.saveSite(deps.store, slug, posted.title ?? slug, SC.readZip(zip), user.email);
          setFlash(token, 'ok', `Presentazione «${s2.title}» caricata: ${s2.files.length} file.`);
        } catch (err) { setFlash(token, 'err', (err as Error).message); }
        redirect(res, '/presentazioni'); return;
      }
      const mdm = path.match(/^\/presentazioni\/([a-z0-9-]+)\/media$/);
      if (mdm && method === 'POST') {
        try {
          const f = files.media; if (!f?.data.length) throw new Error('Scegli un file o uno zip di file multimediali.');
          const entries = f.filename.toLowerCase().endsWith('.zip') ? SC.readZip(f.data) : new Map([[f.filename, f.data]]);
          let n = 0; for (const [p2, d] of entries) { await XP.putMedia(deps.store, mdm[1]!, p2.startsWith('media/') ? p2 : `media/${p2.split('/').pop()}`, d); n++; }
          setFlash(token, 'ok', `${n} ${n === 1 ? 'file multimediale caricato' : 'file multimediali caricati'}.`);
        } catch (err) { setFlash(token, 'err', (err as Error).message); }
        redirect(res, '/presentazioni'); return;
      }
      const dm = path.match(/^\/presentazioni\/([a-z0-9-]+)\/elimina$/);
      if (dm && method === 'POST') {
        if (posted.conferma !== 'on') { setFlash(token, 'err', 'Spunta la conferma per eliminare la presentazione.'); redirect(res, '/presentazioni'); return; }
        await XP.deleteMedia(deps.store, dm[1]!); if (posted.visite === 'on') await XP.deleteJourneys(deps.store, dm[1]!);
        const ok = await SC.deleteSite(deps.store, dm[1]!, { visits: posted.visite === 'on' });
        setFlash(token, ok ? 'ok' : 'err', ok ? (posted.visite === 'on' ? 'Presentazione, link e visite eliminati.' : 'Presentazione eliminata e link revocati. Le visite restano consultabili.') : 'Presentazione non trovata.');
        redirect(res, '/presentazioni'); return;
      }
      const lm = path.match(/^\/presentazioni\/([a-z0-9-]+)\/link$/);
      if (lm && method === 'POST' && (await SC.site(deps.store, lm[1]!))?.deletedAt) { setFlash(token, 'err', 'La presentazione è stata eliminata: ricaricala per creare nuovi link.'); redirect(res, '/presentazioni'); return; }
      if (lm && method === 'POST') {
        // One name per line creates one personal link each (at most 200 at a time).
        const names = (posted.label ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 200);
        for (const nm of names.length ? names : ['']) await SC.createLink(deps.store, lm[1]!, nm, user.email);
        setFlash(token, 'ok', names.length > 1 ? `${names.length} link personali creati.` : `Link per «${names[0] ?? 'Link'}» creato.`); redirect(res, '/presentazioni'); return;
      }
      const cm = path.match(/^\/presentazioni\/([a-z0-9-]+)\/link\.csv$/);
      if (cm && method === 'GET') {
        const q = (x: string) => `"${x.replace(/"/g, '""')}"`;
        const rows2 = (await SC.links(deps.store, cm[1]!)).filter((l) => !l.revoked).map((l) => [q(l.label), q(`${deps.cfg.baseUrl}/p/${l.slug}/?k=${l.token}`)].join(';'));
        res.setHeader('content-type', 'text/csv; charset=utf-8'); res.setHeader('content-disposition', `attachment; filename="link-${cm[1]}.csv"`); res.setHeader('cache-control', 'no-store');
        res.end('\ufeffnome;link\n' + rows2.join('\n') + '\n'); return;
      }
      const em = path.match(/^\/presentazioni\/link\/([\w-]+)\/email$/);
      if (em && method === 'GET') {
        const l = await SC.link(deps.store, em[1]!); const s2 = l ? await SC.site(deps.store, l.slug) : null;
        if (!l || !s2) { send(res, 404, UI.messagePage('Link non trovato', 'Il link non esiste o è stato revocato.')); return; }
        const draft = SC.followUpDraft({ name: l.label, title: s2.title, url: `${deps.cfg.baseUrl}/p/${l.slug}/?k=${l.token}`, sum: SC.summary(await SC.visits(deps.store, l.token)), sender: user.name });
        send(res, 200, UI.followUpPage(ctx(), l.label, draft)); return;
      }
      const rm = path.match(/^\/presentazioni\/link\/([\w-]+)\/revoca$/);
      if (rm && method === 'POST') { await SC.revokeLink(deps.store, rm[1]!); setFlash(token, 'ok', 'Link revocato: non apre più la presentazione.'); redirect(res, '/presentazioni'); return; }
      const list = await SC.sites(deps.store);
      const rows = await Promise.all(list.map(async (s2) => ({ site: s2, media: await XP.mediaList(deps.store, s2.slug), counters: await XP.counters(deps.store, s2.slug), links: await Promise.all((await SC.links(deps.store, s2.slug)).map(async (l) => ({ link: l, sum: SC.summary(await SC.visits(deps.store, l.token)), xp: XP.journeyLine(await XP.journey(deps.store, l.token)) }))) })));
      send(res, 200, UI.showcasePage(ctx(), rows, deps.cfg.baseUrl), true); return;
    }

    const tm = path.match(/^\/t\/([\w-]+)(?:\/(.*))?$/);
    if (!tm) { send(res, 404, UI.messagePage('Pagina non trovata', 'Controlla l\'indirizzo.')); return; }
    const tenant = await app.tenant(tm[1]!);
    if (!tenant || !canSeeTenant(user, tenant.id)) { send(res, 404, UI.messagePage('Ambiente non trovato', 'Non esiste o non hai accesso.')); return; }
    const rest = tm[2] ?? '';
    const base = `/t/${tenant.id}`;
    // Environment settings: available while the platform is (re)building.
    if (rest === 'dati') {
      need('owner');
      if (method === 'POST' && posted.action === 'sintetici') { await app.backToSynthetic(tenant, user); setFlash(token, 'ok', 'L\'ambiente torna ai dati sintetici: si sta ricostruendo.'); redirect(res, `${base}/dati`); return; }
      if (method === 'POST') {
        const tx = files.transazioni?.data.toString('utf8') ?? '', cons = files.consensi?.data.length ? files.consensi.data.toString('utf8') : undefined;
        try {
          const r = await app.loadData(tenant, user, tx, cons, process.env.SANDBOX_DATA_KEY);
          if (r.ok) setFlash(token, 'ok', `Dati caricati: ${r.cards.toLocaleString('it-IT', { useGrouping: 'always' })} carte e ${r.accepted.toLocaleString('it-IT', { useGrouping: 'always' })} scontrini. L'ambiente si sta ricostruendo sui tuoi dati.`);
          else setFlash(token, 'err', `File rifiutato: ${r.refused}`);
        } catch (err) { setFlash(token, 'err', (err as Error).message); }
        redirect(res, `${base}/dati`); return;
      }
      send(res, 200, UP.dataPage(ctx(tenant), tenant, await app.dataImport(tenant.id), !!process.env.SANDBOX_DATA_KEY)); return;
    }
    if (rest === 'privacy' || rest === 'privacy/consensi.csv') {
      need('owner');
      if (rest === 'privacy/consensi.csv' && method === 'POST') {
        try { const csv = await app.consentsCsv(tenant, user); res.setHeader('content-type', 'text/csv; charset=utf-8'); res.setHeader('content-disposition', `attachment; filename="consensi-${tenant.id}.csv"`); res.setHeader('cache-control', 'no-store'); res.end('\ufeff' + csv); }
        catch (err) { setFlash(token, 'err', (err as Error).message); redirect(res, `${base}/privacy`); }
        return;
      }
      if (method === 'POST') {
        const card = (posted.card ?? '').trim(), note = posted.note ?? '';
        try {
          if (posted.action === 'accesso') {
            const data = await app.accessExport(tenant, user, card, note);
            res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('content-disposition', `attachment; filename="accesso-${card.replace(/[^\w-]/g, '')}.json"`); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(data, null, 2)); return;
          }
          if (posted.action === 'cancellazione') {
            if (posted.conferma !== 'on') throw new Error('Spunta «confermo la cancellazione definitiva»: non si può annullare.');
            await app.eraseCard(tenant, user, card, note); setFlash(token, 'ok', `Carta ${card} cancellata: restano solo i totali anonimi. La richiesta è nel registro.`);
          }
        } catch (err) { setFlash(token, 'err', (err as Error).message); }
        redirect(res, `${base}/privacy`); return;
      }
      send(res, 200, UP.privacyPage(ctx(tenant), tenant, await app.privacyRequests(tenant.id))); return;
    }
    if (rest === 'wallet') {
      const pl = app.ready(tenant);
      if (method === 'POST') {
        need('owner');
        const origins = cleanOrigins(posted.origins ?? '');
        const r = await saveEmbed(deps.store, tenant.id, user.email, origins, posted.action === 'rotate');
        await app.audit(tenant.id, user.email, r.newSecret ? 'segreto del componente wallet creato' : 'siti del componente wallet', origins.join(', ') || 'nessun sito');
        const cards = pl ? pl.engine.profileList().slice(0, 30).map((x) => x.id) : [];
        send(res, 200, UP.walletEmbedPage(ctx(tenant), tenant, r.cfg, deps.cfg.baseUrl, cards, cards[0] ? { card: cards[0], token: signToken(r.cfg.secret, tenant.id, cards[0], Math.floor(Date.now() / 1000)) } : undefined, r.newSecret, SIGN_SNIPPET_NODE)); return;
      }
      const cfg = await embedConfig(deps.store, tenant.id);
      const cards = pl ? pl.engine.profileList().slice(0, 30).map((x) => x.id) : [];
      const card = cards.includes(url.searchParams.get('card') ?? '') ? url.searchParams.get('card')! : cards[0];
      send(res, 200, UP.walletEmbedPage(ctx(tenant), tenant, cfg, deps.cfg.baseUrl, cards, cfg && card ? { card, token: signToken(cfg.secret, tenant.id, card, Math.floor(Date.now() / 1000)) } : undefined, undefined, SIGN_SNIPPET_NODE)); return;
    }
    if (rest === 'connettori' || rest.startsWith('connettori/')) {
      need('owner');
      if (rest === 'connettori/nuova' && method === 'POST') {
        const scopes = (['eventi', 'file'] as Scope[]).filter((x) => posted[`scope_${x}`] === 'on');
        try { const { key, rec } = await createKey(deps.store, tenant.id, user.email, posted.name ?? '', scopes); await app.audit(tenant.id, user.email, 'chiave del connettore creata', `${rec.name} (${rec.prefix}…)`); send(res, 200, UP.connectorsPage(ctx(tenant), tenant, await keysOf(deps.store, tenant.id), deps.cfg.baseUrl, key)); }
        catch (err) { setFlash(token, 'err', (err as Error).message); redirect(res, `${base}/connettori`); }
        return;
      }
      if (rest === 'connettori/revoca' && method === 'POST') {
        const r = await revokeKey(deps.store, tenant.id, posted.prefix ?? '');
        if (r) await app.audit(tenant.id, user.email, 'chiave del connettore revocata', `${r.name} (${r.prefix}…)`);
        setFlash(token, r ? 'ok' : 'err', r ? `Chiave «${r.name}» revocata: da ora viene rifiutata.` : 'Chiave non trovata.'); redirect(res, `${base}/connettori`); return;
      }
      send(res, 200, UP.connectorsPage(ctx(tenant), tenant, await keysOf(deps.store, tenant.id), deps.cfg.baseUrl)); return;
    }
    if (rest === 'accesso-aziendale') {
      need('owner');
      if (method === 'POST') {
        const provider = (['entra', 'google', 'oidc'].includes(posted.provider ?? '') ? posted.provider : 'entra') as Provider;
        try {
          await app.saveSso(tenant, user, {
            provider, issuer: (posted.issuer || defaultIssuer(provider)).trim(), clientId: (posted.clientId ?? '').trim().slice(0, 200), secretEnv: (posted.secretEnv ?? '').trim().toUpperCase().slice(0, 60),
            domains: (posted.domains ?? '').split(/[\s,;]+/).map((d) => d.trim().toLowerCase().replace(/^@/, '')).filter(Boolean).slice(0, 10),
            defaultRole: posted.defaultRole === 'marketing' ? 'marketing' : 'viewer', enabled: posted.enabled === 'on',
          });
          setFlash(token, 'ok', posted.enabled === 'on' ? 'Accesso aziendale attivo: le persone dei domini indicati entrano con il loro account.' : 'Configurazione salvata, accesso aziendale non ancora attivo.');
        } catch (err) { setFlash(token, 'err', (err as Error).message); }
        redirect(res, `${base}/accesso-aziendale`); return;
      }
      const cfg = await app.ssoConfig(tenant.id);
      send(res, 200, UP.ssoPage(ctx(tenant), cfg, sso.redirectUri, cfg ? !!process.env[cfg.secretEnv] : false)); return;
    }
    // The simulator reads only the precomputed grid: it works while the environment is still being built.
    if (rest === 'simulatore') { send(res, 200, UP.simulatorPage(ctx(tenant), SIM_GRID), true); return; }
    const pl = app.ready(tenant);
    if (!pl) { void app.platform(tenant); send(res, 200, UI.buildingPage(ctx(tenant))); return; }
    const w = pl.world;
    const c = ctx(tenant);
    /** Runs a change; the engine's problems come back to the person as one readable message. */
    const change = async (op: Parameters<SandboxApp['change']>[2], what: string, ok: string, to: string) => {
      need('marketing');
      try { await app.change(tenant, user, op, what); setFlash(token, 'ok', ok); }
      catch (err) { setFlash(token, 'err', problemsOf(err)); }
      redirect(res, to);
    };

    const forecasts = async () => (await deps.store.list<ForecastRec>(tenant.id, 'forecast'));
    if (rest === '') { send(res, 200, UP.overviewPage(c, pl, await app.auditLog(tenant.id), alertsFor(pl, await forecasts()))); return; }
    if (rest === 'avanza' && method === 'POST') {
      need('marketing');
      const days = [1, 7, 30].includes(Number(posted.days)) ? Number(posted.days) : 7;
      const r = await app.advance(tenant, user, days);
      setFlash(token, 'ok', `${days === 1 ? 'Un giorno simulato' : `${days} giorni simulati`}: ${r.sent.toLocaleString('it-IT', { useGrouping: 'always' })} messaggi e ${r.rewards.toLocaleString('it-IT', { useGrouping: 'always' })} premi${r.realSends.length ? `, ${r.realSends.length} messaggi reali ai destinatari di prova` : ''}.`);
      redirect(res, safeBack(req, base)); return;
    }
    // Campaign agent (ADR-055): goal → understood, with questions and options → every option configured and tried in
    // parallel on the twin (live progress) → ranked proposals with fixes → approval, then forecast against reality.
    const goalView = (r: Reading) => {
      const g = r.goal;
      return {
        intent: g.intent, intents: Object.entries(INTENT_LABEL), relativePct: g.target.relative !== undefined ? Math.round(g.target.relative * 100) : undefined, people: g.target.people,
        sharePct: g.share !== undefined ? Math.round(g.share * 100) : undefined, budgetEur: g.budgetEur, rewardEur: g.rewardEur, days: g.days, channels: g.channels, inactiveDays: g.inactiveDays,
        assumed: g.assumed, heard: g.heard, also: (g.also ?? []).map((x) => INTENT_LABEL[x]), source: r.source, note: r.note, questions: questionsFor(g),
      };
    };
    if (rest === 'agente') {
      if (method !== 'POST') { send(res, 200, UP.agentPage(c, '', { voice: !!(transcribeCfg.key && transcribeCfg.url), model: !!readerCfg.key }), true); return; }
      need('marketing');
      const text = (posted.goal ?? '').replace(/\s+/g, ' ').trim().slice(0, 1200);
      if (!text) { setFlash(token, 'err', 'Scrivi, detta o registra l\'obiettivo.'); redirect(res, `${base}/agente`); return; }
      if (limited(`leggi:${user.email}`, 30, 10 * 60_000)) { setFlash(token, 'err', 'Troppe richieste all\'agente in pochi minuti: attendi e riprova.'); redirect(res, `${base}/agente`); return; }
      const r = await readGoal(text, pl.nowMs, readerCfg);
      const past = (await forecasts()).map((f) => { const x = pl.engine.results(f.journey); return { ...f, actualUplift: x?.verdict.upliftPer1000, actualVerdict: x?.verdict.verdict }; });
      const mem = memoryFor(r.goal.intent, past);
      send(res, 200, UP.agentUnderstandPage(c, text, goalView(r), optionsFor(pl, r.goal).map((o) => ({ ...o, history: mem[o.id] ? `Già usata ${mem[o.id]!.times} ${mem[o.id]!.times === 1 ? 'volta' : 'volte'}, obiettivo raggiunto ${mem[o.id]!.reached} ${mem[o.id]!.reached === 1 ? 'volta' : 'volte'}.` : undefined }))), true); return;
    }
    if (rest === 'agente/vocale' && method === 'POST') {
      need('marketing');
      const f = files.audio;
      if (limited(`vocale:${user.email}`, 10, 60 * 60_000)) { setFlash(token, 'err', 'Hai caricato molti vocali nell\'ultima ora: attendi e riprova.'); redirect(res, `${base}/agente`); return; }
      try {
        if (!f || !f.data.length) throw new Error('Nessun vocale ricevuto.');
        const text = await transcribe(f, transcribeCfg);
        send(res, 200, UP.agentPage({ ...c, flash: { kind: 'ok', text: 'Vocale trascritto: controlla il testo e premi «Capisci l\'obiettivo».' } }, text, { voice: true, model: !!readerCfg.key }), true);
      } catch (err) { setFlash(token, 'err', (err as Error).message); redirect(res, `${base}/agente`); }
      return;
    }
    if (rest === 'agente/prova' && method === 'POST') {
      need('marketing');
      const text = (posted.goal ?? '').replace(/\s+/g, ' ').trim().slice(0, 1200);
      if (!text) { redirect(res, `${base}/agente`); return; }
      // Answers to the questions are the same fields as the form.
      for (const [k, v] of Object.entries(posted)) if (k.startsWith('q_') && v) posted[k.slice(2)] = v;
      const goal = applyEdits(ruleReader.read(text, pl.nowMs), posted), option = posted.option ?? '';
      // Same goal, same choices, same environment day: same id, so the same journeys and the same trials.
      const jid = createHash('sha256').update(JSON.stringify([tenant.id, pl.day, text, goal, option])).digest('hex').slice(0, 18);
      const cached = await getJob(jid, tenant.id);
      if (cached && cached.status !== 'errore') { redirect(res, `${base}/agente/lavoro/${jid}`); return; }
      if (limited(`prova:${user.email}`, 12, 10 * 60_000)) { setFlash(token, 'err', 'Troppe prove in pochi minuti: attendi qualche minuto e riprova.'); redirect(res, `${base}/agente`); return; }
      const job = newJob(jid, tenant.id, Date.now());
      jobs.set(jid, job); if (jobs.size > 100) jobs.delete(jobs.keys().next().value!); saveJob(job);
      metrics.agentJobs++;
      void prepareAll(pl, tenant.id, text, goal, option, user.email, jid, job, keepProposal).catch((err) => { job.status = 'errore'; job.error = (err as Error).message; }).finally(() => saveJob(job));
      redirect(res, `${base}/agente/lavoro/${jid}`); return;
    }
    const agj = rest.match(/^agente\/lavoro\/([a-f0-9]{18})(\.json)?$/);
    if (agj) {
      const job = await getJob(agj[1]!, tenant.id);
      if (!job) { if (agj[2]) { sendJson(res, 404, { status: 'errore' }); return; } setFlash(token, 'err', 'Preparazione non più disponibile: riparti dall\'obiettivo.'); redirect(res, `${base}/agente`); return; }
      const next = job.status === 'pronto' && job.best ? `${base}/agente/proposta/${job.best}` : undefined;
      if (agj[2]) { sendJson(res, 200, { status: job.status, steps: job.steps, next }); return; }
      if (next) { redirect(res, next); return; }
      send(res, 200, UP.agentJobPage(c, job), true); return;
    }
    const msg = rest.match(/^agente\/proposta\/([a-f0-9]{18})\/messaggi(\/salva)?$/);
    if (msg && method === 'POST') {
      need('marketing');
      const pr = await getProposal(msg[1]!, tenant.id);
      if (!pr) { redirect(res, `${base}/agente`); return; }
      if (!msg[2]) {
        if (limited(`scrivi:${user.email}`, 20, 10 * 60_000)) { setFlash(token, 'err', 'Troppe richieste di testi in pochi minuti: attendi e riprova.'); redirect(res, `${base}/agente/proposta/${pr.id}`); return; }
        const w = await writeDrafts(pr.goal, `agente-${pr.id.slice(0, 6)}`, pr.goal.channels, readerCfg);
        pr.drafts = w.drafts; pr.draftSource = w.source; keepProposal(pr);
        redirect(res, `${base}/agente/proposta/${pr.id}#messaggi`); return;
      }
      const d = pr.drafts?.[Number(posted.i)];
      if (!d) { redirect(res, `${base}/agente/proposta/${pr.id}`); return; }
      await change({ kind: 'content.save', item: { ...d.item, author: user.email } }, 'contenuto scritto dall\'agente', 'Messaggio salvato come bozza: inviala in revisione, la approva un\'altra persona.', `${base}/contenuti/${d.item.id}`); return;
    }
    const prop = rest.match(/^agente\/proposta\/([a-f0-9]{18})(\/pubblica)?$/);
    if (prop) {
      const pr = await getProposal(prop[1]!, tenant.id);
      if (!pr) { setFlash(token, 'err', 'Proposta non più disponibile: riparti dall\'obiettivo.'); redirect(res, `${base}/agente`); return; }
      const blocked = pr.checks.some((x) => x.level === 'blocca');
      if (prop[2] && method === 'POST') {
        need('marketing');
        const live = posted.mode === 'avvia';
        if (live && blocked) { setFlash(token, 'err', 'Ci sono controlli bloccanti: applica una correzione o salva come bozza.'); redirect(res, `${base}/agente/proposta/${pr.id}`); return; }
        try {
          const ops = opsFor(pr.plan, live), need4 = app.needsApproval(tenant, ops);
          if (need4) {
            await app.requestApproval(tenant, user, ops, `campagna dall'agente: ${pr.plan.def.name}`, need4);
            if (live) await app.saveForecast(tenant.id, { ...forecastOf(pr, user.email, new Date(pl.nowMs).toISOString()) });
            setFlash(token, 'ok', 'Budget sopra la soglia della doppia approvazione: la campagna parte quando una seconda persona la approva in Percorsi.');
            redirect(res, `${base}/percorsi`); return;
          }
          for (const op of ops) await app.change(tenant, user, op, op.kind === 'journey.publish' ? `campagna dall'agente: ${pr.plan.def.name}` : op.kind === 'journey.launch' ? 'campagna avviata dall\'agente' : 'percorso in pausa per la campagna dall\'agente');
          if (live) await app.saveForecast(tenant.id, { ...forecastOf(pr, user.email, new Date(pl.nowMs).toISOString()) });
          for (const id of pr.siblings) { proposals.delete(id); void deps.store.del(tenant.id, 'proposal', id).catch(() => undefined); }
          setFlash(token, 'ok', live ? 'Campagna approvata e avviata. Il gruppo di controllo misura l\'effetto vero; qui sotto lo confronto con la previsione.' : 'Campagna salvata come bozza: la trovi tra i percorsi.');
          redirect(res, `${base}/percorsi/${pr.plan.def.id}`);
        } catch (err) { setFlash(token, 'err', problemsOf(err)); redirect(res, `${base}/agente/proposta/${pr.id}`); }
        return;
      }
      const v = pr.dry.verdict, fin = (x: number) => (Number.isFinite(x) ? x : 0);
      const fields = goalFields(pr);
      send(res, 200, UP.agentProposalPage(c, {
        id: pr.id, text: pr.text, goalLine: `${INTENT_LABEL[pr.goal.intent]}: ${describeTarget(pr.goal)}, ${pr.goal.days} giorni, budget ${pr.goal.budgetEur.toLocaleString('it-IT', { useGrouping: 'always' })} €.`,
        option: pr.option, rank: pr.rank, rankWhy: pr.rankWhy, def: pr.plan.def, audience: pr.plan.audience, holdoutPct: pr.plan.power.holdoutPct, notes: pr.plan.notes, checks: pr.checks,
        dry: { days: pr.dry.days, entered: pr.dry.entered, sent: pr.dry.sent, rewards: pr.dry.rewards, spentCents: pr.dry.spentCents, upliftPer1000: v.upliftPer1000, marginPer1000: fin(v.marginPer1000), targetPer1000: pr.dry.targetPer1000, reached: pr.dry.reached, valueReading: pr.dry.value.reading, arrivals: pr.dry.arrivals, ms: pr.dry.ms },
        canPublish: can(user.role, 'marketing'), blocked, contentNames: Object.fromEntries(pl.engine.content.list().map((x) => [x.draft.id, x.draft.name])),
        compare: (await Promise.all(pr.siblings.map((id) => getProposal(id, tenant.id)))).filter((x): x is Proposal => !!x).sort((a, b) => a.rank - b.rank).map((o) => ({ id: o.id, label: o.option.label, rank: o.rank, uplift: o.dry.verdict.upliftPer1000, margin: fin(o.dry.verdict.marginPer1000), target: o.dry.targetPer1000, spentCents: o.dry.spentCents, reached: o.dry.reached, blocked: o.checks.some((x) => x.level === 'blocca'), on: o.id === pr.id })),
        fixes: pr.fixes.map((f) => ({ label: f.label, why: f.why, fields: { ...fields, ...f.edits } })),
        drafts: (pr.drafts ?? []).map((d) => ({ name: d.item.name, lever: d.item.lever, variant: d.item.variants.find((v) => v.channel === 'inapp') ?? d.item.variants[0]!, errors: d.findings.filter((f) => f.level === 'errore').map((f) => f.text), warnings: d.findings.filter((f) => f.level === 'avviso').map((f) => f.text) })), draftSource: pr.draftSource,
      })); return;
    }
    if (rest === 'percorsi') { send(res, 200, UP.journeysPage(c, pl, await app.approvals(tenant.id))); return; }
    const apm = rest.match(/^percorsi\/approvazioni\/(ap_[a-f0-9]+)\/(approva|respingi)$/);
    if (apm && method === 'POST') {
      need('marketing');
      try { const a = await app.decideApproval(tenant, user, apm[1]!, apm[2] === 'approva', (posted.note ?? '').slice(0, 200)); setFlash(token, 'ok', apm[2] === 'approva' ? `«${a.name}» approvato: è partito.` : `«${a.name}» respinto: chi l'ha chiesto lo vede nel registro.`); }
      catch (err) { setFlash(token, 'err', (err as Error).message); }
      redirect(res, `${base}/percorsi`); return;
    }
    if (rest === 'calendario') { send(res, 200, UP.calendarPage(c, pl)); return; }
    // Visual editor: the page, and the JSON endpoints it calls to check and publish.
    if (rest === 'percorsi/nuovo' || /^percorsi\/[a-z0-9-]+\/(editor|duplica)$/.test(rest)) {
      need('marketing');
      const [, jid, mode] = rest.split('/');
      const first = pl.engine.content.list().find((x) => x.live?.status === 'approvato')?.draft.id;
      if (rest === 'percorsi/nuovo') { send(res, 200, UP.editorPage(c, pl, blankJourney('nuovo', first), { isNew: true, problems: [], key: 'nuovo' }), true); return; }
      const j = pl.engine.journey(jid!); if (!j) { send(res, 404, UI.messagePage('Percorso non trovato', '')); return; }
      if (mode === 'duplica') { send(res, 200, UP.editorPage(c, pl, { ...structuredClone(j), id: 'nuovo', name: `${j.name} (copia)`, version: 0 }, { isNew: true, problems: [], key: 'nuovo' }), true); return; }
      send(res, 200, UP.editorPage(c, pl, j, { isNew: false, problems: validateJourney(j, pl.engine.content, pl.engine.games), key: j.id }), true); return;
    }
    const em = rest.match(/^percorsi\/editor\/([a-z0-9-]+)\/(controlla|pubblica)$/);
    if (em && method === 'POST') {
      if (!can(user.role, 'marketing')) { sendJson(res, 403, { ok: false, problems: ['Il tuo ruolo non consente di cambiare i percorsi.'] }); return; }
      const isNew = em[1] === 'nuovo';
      const cur = isNew ? undefined : pl.engine.journey(em[1]!);
      if (!isNew && !cur) { sendJson(res, 404, { ok: false, problems: ['Percorso non trovato.'] }); return; }
      let newId = cur?.id ?? slugId(String((json as { name?: unknown })?.name ?? 'percorso'));
      if (isNew) { const taken = new Set(pl.engine.journeyList().map((x) => x.id)); for (let i = 2; taken.has(newId); i++) newId = `${slugId(String((json as { name?: unknown })?.name ?? 'percorso'))}-${i}`; }
      const def = journeyFromEditor(json, { id: newId, status: cur?.status ?? 'attivo', version: cur?.version ?? 0 });
      const problems = validateJourney(def, pl.engine.content, pl.engine.games);
      if (em[2] === 'controlla' || problems.length) { sendJson(res, em[2] === 'controlla' ? 200 : 422, { ok: !problems.length, problems }); return; }
      const pub = [{ kind: 'journey.publish' as const, def }], need4 = app.needsApproval(tenant, pub);
      if (need4) {
        await app.requestApproval(tenant, user, pub, isNew ? 'percorso creato' : 'nuova versione del percorso', need4);
        setFlash(token, 'ok', `Budget sopra la soglia: «${def.name}» parte quando una seconda persona lo approva in Percorsi.`);
        sendJson(res, 200, { ok: true, url: `${base}/percorsi` }); return;
      }
      try { await app.change(tenant, user, { kind: 'journey.publish', def }, isNew ? 'percorso creato' : 'nuova versione del percorso'); }
      catch (err) { sendJson(res, 422, { ok: false, problems: [problemsOf(err)] }); return; }
      setFlash(token, 'ok', isNew ? `Percorso «${def.name}» creato e attivo.` : `Versione ${def.version + 1} pubblicata: vale per chi entra da ora.`);
      sendJson(res, 200, { ok: true, url: `${base}/percorsi/${def.id}` }); return;
    }
    const jm = rest.match(/^percorsi\/([a-z0-9-]+)(?:\/(stato|lancia))?$/);
    if (jm) {
      const j = pl.engine.journey(jm[1]!); if (!j) { send(res, 404, UI.messagePage('Percorso non trovato', '')); return; }
      const to = `${base}/percorsi/${j.id}`;
      if (jm[2] === 'stato' && method === 'POST' && posted.status === 'attivo') {
        const ops = [{ kind: 'journey.status' as const, id: j.id, status: 'attivo' as const }], need4 = app.needsApproval(tenant, ops);
        if (need4) { need('marketing'); await app.requestApproval(tenant, user, ops, 'percorso attivato', need4); setFlash(token, 'ok', 'Budget sopra la soglia: il percorso riparte quando una seconda persona lo approva.'); redirect(res, `${base}/percorsi`); return; }
      }
      if (jm[2] === 'stato' && method === 'POST') { const st = posted.status === 'attivo' ? 'attivo' : 'in-pausa'; await change({ kind: 'journey.status', id: j.id, status: st }, st === 'attivo' ? 'percorso attivato' : 'percorso in pausa', st === 'attivo' ? 'Percorso attivo.' : 'Percorso in pausa: nessuno entra più finché non lo riattivi.', to); return; }
      if (jm[2] === 'lancia' && method === 'POST') { await change({ kind: 'journey.launch', id: j.id }, 'percorso lanciato', 'Percorso lanciato sul pubblico.', to); return; }
      { const f = await app.forecast<ForecastRec & { by: string; goalLine: string }>(tenant.id, j.id); send(res, 200, UP.journeyPage(c, pl, j.id, f, f ? alertsFor(pl, [f]) : [])); return; }
    }
    if (rest === 'contenuti') { send(res, 200, UP.contentsPage(c, pl)); return; }
    const km = rest.match(/^contenuti\/([a-z0-9-]+)(?:\/(revisione|approva|rimanda|ritira))?$/);
    if (km) {
      const id = km[1]!, slot = id === 'nuovo' ? undefined : pl.engine.content.get(id);
      if (id !== 'nuovo' && !slot) { send(res, 404, UI.messagePage('Contenuto non trovato', '')); return; }
      if (method === 'POST' && !km[2]) {
        const item = contentFromForm(posted, slot?.draft);
        await change({ kind: 'content.save', item }, 'contenuto salvato', 'Bozza salvata: guarda i controlli prima di inviarla in revisione.', `${base}/contenuti/${item.id}`); return;
      }
      const to = `${base}/contenuti/${id}`;
      if (method === 'POST' && km[2] === 'revisione') { await change({ kind: 'content.submit', id }, 'contenuto in revisione', 'Inviato in revisione: lo approva una persona diversa da te.', to); return; }
      if (method === 'POST' && km[2] === 'approva') { await change({ kind: 'content.approve', id }, 'contenuto approvato', 'Approvato: è la versione in uso da ora.', to); return; }
      if (method === 'POST' && km[2] === 'rimanda') { await change({ kind: 'content.reject', id, note: (posted.note ?? '').slice(0, 200) }, 'contenuto rimandato in bozza', 'Rimandato in bozza con la nota.', to); return; }
      if (method === 'POST' && km[2] === 'ritira') { await change({ kind: 'content.retire', id }, 'contenuto ritirato', 'Ritirato: i percorsi che lo usano non lo inviano più.', to); return; }
      send(res, 200, UP.contentPage(c, pl, slot ? id : undefined)); return;
    }
    if (rest === 'giochi') { send(res, 200, UP.gamesPage(c, pl)); return; }
    if (rest === 'giochi/concorsi' && method === 'POST') {
      need('marketing');
      const prizes = [1, 2, 3].map((i) => ({ label: (posted[`p${i}_label`] ?? '').trim().slice(0, 60), cents: Math.round(Number(posted[`p${i}_eur`] || 0) * 100), qty: Math.floor(Number(posted[`p${i}_qty`] || 0)) })).filter((x) => x.label && x.qty > 0);
      const fromMs = Date.parse(`${posted.from ?? ''}T00:00:00Z`), toMs = Date.parse(`${posted.to ?? ''}T23:59:59Z`);
      try {
        await app.defineContest(tenant, user, { name: (posted.name ?? '').slice(0, 80), promoter: (posted.promoter ?? '').slice(0, 80), fromIso: Number.isFinite(fromMs) ? new Date(fromMs).toISOString() : '', toIso: Number.isFinite(toMs) ? new Date(toMs).toISOString() : '', prizes, charity: (posted.charity ?? '').slice(0, 120) });
        setFlash(token, 'ok', 'Concorso creato: i momenti vincenti sono fissati e se ne vede solo l\'impronta fino alla chiusura.');
      } catch (err) { setFlash(token, 'err', problemsOf(err)); }
      redirect(res, `${base}/giochi`); return;
    }
    const cm = rest.match(/^giochi\/concorsi\/(iw-[a-f0-9]+)\/(giocate|regolamento\.txt|registro\.csv)$/);
    if (cm) {
      const k = pl.contest(cm[1]!); if (!k) { send(res, 404, UI.messagePage('Concorso non trovato', 'Non esiste in questo ambiente.')); return; }
      if (cm[2] === 'giocate' && method === 'POST') { need('marketing'); try { await app.simulatePlays(tenant, user, k.def.id, 200); setFlash(token, 'ok', '200 giocate simulate: i risultati sono nel registro.'); } catch (err) { setFlash(token, 'err', problemsOf(err)); } redirect(res, `${base}/giochi`); return; }
      if (cm[2] === 'regolamento.txt') { res.setHeader('content-type', 'text/plain; charset=utf-8'); res.setHeader('content-disposition', `attachment; filename="regolamento-${k.def.id}.txt"`); res.end(regulationText(k.def)); return; }
      if (cm[2] === 'registro.csv') { res.setHeader('content-type', 'text/csv; charset=utf-8'); res.setHeader('content-disposition', `attachment; filename="registro-${k.def.id}.csv"`); res.end('\ufeff' + k.registerCsv()); return; }
    }
    if (rest === 'giochi/porta-un-amico' && method === 'POST') {
      need('marketing');
      const num = (k: string, lo: number, hi: number, d: number) => { const x = Number(posted[k]); return Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; };
      const referral = { enabled: posted.enabled === 'on', referrerReward: { type: 'voucher' as const, cents: Math.round(num('referrerEur', 0, 50, 5) * 100), validDays: 30 }, friendReward: { type: 'voucher' as const, cents: Math.round(num('friendEur', 0, 50, 5) * 100), validDays: 30 }, minSpendCents: Math.round(num('minEur', 0, 500, 20) * 100), withinDays: Math.round(num('days', 1, 90, 14)), maxPerMonth: Math.round(num('max', 1, 20, 3)) };
      await app.change(tenant, user, { kind: 'policy', policy: { referral } }, 'regole di porta un amico');
      setFlash(token, 'ok', referral.enabled ? 'Regole di porta un amico salvate.' : 'Porta un amico spento.'); redirect(res, `${base}/giochi`); return;
    }
    const gm = rest.match(/^giochi\/([a-z0-9-]+)$/);
    if (gm && method === 'POST') {
      const g = pl.engine.games.def(gm[1]!); if (!g || !('reward' in g) || !g.reward) { send(res, 404, UI.messagePage('Gioco non trovato', '')); return; }
      const reward: Reward = g.reward.type === 'points' ? { type: 'points', points: clampInt(posted.points, 1, 100_000, g.reward.points) } : g.reward.type === 'voucher' ? { ...g.reward, cents: Math.round(clampNum(posted.eur, 0.5, 500, g.reward.cents / 100) * 100) } : g.reward;
      await change({ kind: 'game.define', def: { ...g, reward } }, 'premio del gioco cambiato', 'Premio aggiornato: vale per i prossimi traguardi.', `${base}/giochi`); return;
    }
    if (rest === 'regole') {
      if (method === 'POST') { await change({ kind: 'policy', policy: policyFromForm(posted, pl.engine.policy) }, 'regole di contatto cambiate', 'Regole salvate: valgono da subito per tutti i percorsi.', `${base}/regole`); return; }
      send(res, 200, UP.policyPage(c, pl)); return;
    }
    const pm = rest.match(/^persona\/([\w-]+)$/);
    if (pm) { send(res, 200, UP.personPage(c, pl, pm[1]!)); return; }
    if (rest === 'clienti') { send(res, 200, UI.customersPage(c, w, { group: url.searchParams.get('group') ?? undefined, minRisk: Number(url.searchParams.get('minRisk')) || undefined, sort: url.searchParams.get('sort') ?? undefined })); return; }
    if (rest === 'modelli') { send(res, 200, UI.modelsPage(c, w, await app.versions(tenant.id), !!readerCfg)); return; }
    if (rest === 'modelli/schede.txt') { res.setHeader('content-type', 'text/plain; charset=utf-8'); res.setHeader('content-disposition', `attachment; filename="schede-modelli-${tenant.id}.txt"`); res.end(modelCardsText(modelCards(w, await app.versions(tenant.id), { llm: !!readerCfg }), tenant.name)); return; }
    if (rest === 'ricalibra' && method === 'POST') { need('marketing'); const v = await app.recalibrate(tenant, user); setFlash(token, 'ok', `Nuova versione ${v.id}: ${v.note}.`); redirect(res, `${base}/modelli`); return; }
    if (rest === 'canali') {
      const dom = url.searchParams.get('domain')?.trim().toLowerCase();
      const check = dom && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(dom) ? await checkDomain(dom, (process.env.DKIM_SELECTORS ?? 'brevo1,brevo2').split(',')) : undefined;
      send(res, 200, UI.channelsPage(c, deps.cfg, await app.recipients(tenant.id), w.members, check, await app.deliveries(tenant.id), fl?.extra)); return;
    }
    if (rest === 'destinatari' && method === 'POST') {
      need('marketing');
      await app.addRecipient(tenant, user, { name: posted.name ?? '', email: posted.email, phone: posted.phone, receiveAll: posted.mode === 'all', card: posted.mode !== 'all' ? posted.mode : undefined });
      setFlash(token, 'ok', 'Destinatario aggiunto: ora invia il codice di conferma su uno dei suoi canali.'); redirect(res, `${base}/canali`); return;
    }
    const dm = rest.match(/^destinatari\/([\w-]+)\/(codice|conferma|rimuovi)$/);
    if (dm && method === 'POST') {
      need('marketing');
      if (dm[2] === 'codice') { const ch = posted.channel as 'email' | 'sms' | 'whatsapp'; const r = await app.sendCode(tenant, dm[1]!, ch); setFlash(token, r.ok ? 'ok' : 'err', r.ok ? 'Codice inviato: valido 30 minuti.' : `Invio non riuscito: ${r.error}`, r.code); }
      if (dm[2] === 'conferma') { await app.confirm(tenant, dm[1]!, posted.code ?? ''); setFlash(token, 'ok', 'Confermato: da ora riceve i messaggi reali della sandbox.'); }
      if (dm[2] === 'rimuovi') { await app.removeRecipient(tenant, user, dm[1]!); setFlash(token, 'ok', 'Destinatario rimosso.'); }
      redirect(res, `${base}/canali`); return;
    }
    if (rest === 'app') { const card = url.searchParams.get('card'); if (card) { redirect(res, `${base}/app/${encodeURIComponent(card)}`); return; } send(res, 200, UI.appPage(c, undefined, [], { points: 0, vouchers: [] }, w.members)); return; }
    const am = rest.match(/^app\/([\w-]+)(?:\/(spesa|preferenze|conferma|invita|spesa-amico)(?:\/([\w-]+))?)?$/);
    if (am) {
      const m = w.members.find((x) => x.card === am[1]);
      if (am[2] && method === 'POST') {
        need('marketing');
        try {
          if (am[2] === 'spesa') { await app.simulatePurchase(tenant, user, am[1]!, 40); setFlash(token, 'ok', 'Spesa da 40 € registrata: il motore ha già reagito.'); }
          else if (am[2] === 'preferenze') {
            const r = await app.savePrefs(tenant, user, am[1]!, { channels: CHANNELS.filter((ch) => posted[`ch_${ch}`] === 'on'), marketing: posted.marketing === 'on', profiling: posted.profiling === 'on' });
            setFlash(token, 'ok', r.waiting.length ? `Preferenze salvate. ${r.waiting.map((x) => CHANNEL_LABEL[x]).join(', ')}: in attesa della conferma della persona.` : 'Preferenze salvate: il motore le rispetta da subito.');
          } else if (am[2] === 'invita') { const f = await app.inviteFriend(tenant, user, am[1]!); setFlash(token, 'ok', `Amico invitato: nuova carta ${f}. Premio a entrambi con la prima spesa minima in tempo.`); }
          else if (am[2] === 'spesa-amico' && am[3] && pl.engine.referralsOf(am[1]!).some((x) => x.friend === am[3])) { await app.simulatePurchase(tenant, user, am[3], 30); setFlash(token, 'ok', `Prima spesa da 30 € della carta ${am[3]}.`); }
          else if (am[2] === 'conferma' && am[3] && (['email', 'sms', 'whatsapp'] as string[]).includes(am[3])) { await app.confirmPref(tenant, user, am[1]!, am[3] as ChannelId); setFlash(token, 'ok', `${CHANNEL_LABEL[am[3] as ChannelId]} confermato dalla persona.`); }
        } catch (err) { setFlash(token, 'err', (err as Error).message); }
        redirect(res, `${base}/app/${am[1]}`); return;
      }
      const prof = m ? pl.engine.profile(m.card) : undefined;
      const prefs = prof ? { ...prof.consents, channels: prof.consents.channels as ChannelId[], pending: await app.prefPending(tenant.id, prof.id) } : undefined;
      send(res, 200, UI.appPage(c, m, await app.inbox(tenant.id, am[1]!), await app.wallet(tenant.id, am[1]!), w.members, m ? pl.engine.explain(m.card) : undefined, prefs, m ? pl.engine.referralsOf(m.card) : [])); return;
    }
    if (rest === 'utenti') {
      need('owner');
      let link: string | undefined;
      if (method === 'POST') {
        const role = (['viewer', 'marketing', 'owner', 'admin'].includes(posted.role ?? '') ? posted.role : 'viewer') as Role;
        const tok = await auth.invite(user, { email: posted.email ?? '', name: posted.name ?? '', role, tenant: tenant.id });
        link = `${deps.cfg.baseUrl}/invito/${tok}`;
        const sent = await channels.send({ channel: 'email', to: posted.email ?? '', subject: `Invito alla sandbox ${tenant.name}`, text: `${user.name} ti ha invitato nella sandbox ${tenant.name} di FinGroove. Attiva l'accesso entro 72 ore: ${link}` });
        await app.audit(tenant.id, user.email, 'invito creato', `${posted.email} (${role})${sent.simulated ? '' : ', inviato per email'}`);
      }
      const users = (await auth.users()).filter((u) => u.role === 'admin' || u.staff || u.tenants.includes(tenant.id));
      send(res, 200, UI.usersPage(c, users, link)); return;
    }
    if (rest === 'rapporto') { send(res, 200, UP.reportPage(c, pl, alertsFor(pl, await forecasts()), (await reportSubscribers(app)).includes(user.id)), true); return; }
    if (rest === 'rapporto/email' && method === 'POST') {
      const on = posted.on === '1'; await setReportSubscription(app, user, on);
      setFlash(token, 'ok', on ? 'Riceverai il rapporto ogni lunedì mattina per email.' : 'Non riceverai più il rapporto per email.'); redirect(res, `${base}/rapporto`); return;
    }
    if (rest === 'rapporto.xlsx') {
      const rows = UP.reportRows(pl);
      const head = ['Percorso', 'Stato', 'Entrate', 'Controllo', 'Effetto ogni 1.000', 'Margine di errore', 'Esito', 'Spesa (€)', 'Margine in più (€)', 'Netto (€)', '€ per € speso'];
      const book = xlsx('Rapporto', [head, ...rows.map((r) => [r.name, r.status.replace('-', ' '), r.entered, r.holdout, r.uplift, r.margin, r.verdict === 'positivo' ? 'funziona' : r.verdict === 'negativo' ? 'peggiora' : 'da confermare', +(r.spentCents / 100).toFixed(2), r.marginCents === null ? null : +(r.marginCents / 100).toFixed(2), r.netCents === null ? null : +(r.netCents / 100).toFixed(2), r.returnPerEuro === null ? null : +r.returnPerEuro.toFixed(2)])]);
      res.setHeader('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); res.setHeader('content-disposition', `attachment; filename="rapporto-${tenant.id}.xlsx"`); res.setHeader('x-content-type-options', 'nosniff'); res.end(book); return;
    }
    if (rest === 'rapporto.csv') {
      // Numbers as they are; text quoted when needed and never read as a formula by a spreadsheet.
      const q = (v: unknown) => { if (typeof v === 'number') return String(v); const x = String(v ?? ''); return /[;"\n]/.test(x) || /^[=+\-@]/.test(x) ? `"${x.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"` : x; };
      const rows = UP.reportRows(pl);
      const csv = ['percorso;stato;entrate;controllo;effetto_ogni_1000;margine_errore;esito;spesa_eur;margine_in_piu_eur;netto_eur;euro_per_euro', ...rows.map((r) => [r.name, r.status, r.entered, r.holdout, r.uplift, r.margin, r.verdict, +(r.spentCents / 100).toFixed(2), r.marginCents === null ? '' : +(r.marginCents / 100).toFixed(2), r.netCents === null ? '' : +(r.netCents / 100).toFixed(2), r.returnPerEuro === null ? '' : +r.returnPerEuro.toFixed(2)].map(q).join(';'))].join('\r\n');
      res.setHeader('content-type', 'text/csv; charset=utf-8'); res.setHeader('content-disposition', `attachment; filename="rapporto-${tenant.id}.csv"`); res.setHeader('x-content-type-options', 'nosniff'); res.end('\ufeff' + csv); return;
    }
    if (rest === 'registro') { send(res, 200, UI.auditPage(c, await app.auditLog(tenant.id))); return; }
    send(res, 404, UI.messagePage('Pagina non trovata', 'Controlla l\'indirizzo.'));
  }

  const server = createServer((req, res) => {
    const t0 = performance.now();
    res.on('finish', () => {
      const ms = performance.now() - t0, cls = `${Math.floor(res.statusCode / 100)}xx`;
      metrics.requests[cls] = (metrics.requests[cls] ?? 0) + 1; metrics.latencyMs += ms; metrics.count++;
      // One line per request, no personal data: method, route shape, status, time.
      if (process.env.LOG_REQUESTS !== '0' && !(req.url ?? '').startsWith('/static/')) console.log(JSON.stringify({ t: new Date().toISOString(), m: req.method, p: routeShape(req.url ?? '/'), s: res.statusCode, ms: Math.round(ms) }));
    });
    if ((req.url ?? '').split('?')[0] === '/metrics') { serveMetrics(req, res); return; }
    handle(req, res).catch((err: Error & { status?: number }) => {
      const status = err.status ?? 400;
      const t = parseCookies(req.headers.cookie).sb;
      if (req.method === 'POST' && t && status < 500 && req.headers.referer) { setFlash(t, 'err', err.message); try { const ref = new URL(req.headers.referer); res.statusCode = 303; res.setHeader('location', ref.pathname + ref.search); res.end(); return; } catch { /* fall through */ } }
      if (status >= 500) { metrics.errors++; console.error(JSON.stringify({ t: new Date().toISOString(), level: 'error', p: routeShape(req.url ?? '/'), msg: err.message, stack: (err.stack ?? '').split('\n').slice(0, 4).join(' | ') })); }
      if (!res.headersSent) send(res, status, UI.messagePage('Non è stato possibile', err.message));
    });
  });
  return { server, app, auth };
}

/** Process metrics in Prometheus text form; served only with METRICS_TOKEN as a bearer token. */
const metrics = { requests: {} as Record<string, number>, latencyMs: 0, count: 0, errors: 0, agentJobs: 0, started: Date.now() };
function serveMetrics(req: IncomingMessage, res: ServerResponse) {
  const tok = process.env.METRICS_TOKEN;
  if (!tok || req.headers.authorization !== `Bearer ${tok}`) { res.statusCode = 404; res.end(); return; }
  const mem = process.memoryUsage();
  const lines = [
    '# TYPE og_requests_total counter', ...Object.entries(metrics.requests).map(([k, v]) => `og_requests_total{class="${k}"} ${v}`),
    '# TYPE og_request_seconds_sum counter', `og_request_seconds_sum ${(metrics.latencyMs / 1000).toFixed(3)}`, `og_request_seconds_count ${metrics.count}`,
    '# TYPE og_errors_total counter', `og_errors_total ${metrics.errors}`,
    '# TYPE og_agent_jobs_total counter', `og_agent_jobs_total ${metrics.agentJobs}`,
    '# TYPE og_uptime_seconds gauge', `og_uptime_seconds ${Math.round((Date.now() - metrics.started) / 1000)}`,
    '# TYPE og_heap_bytes gauge', `og_heap_bytes ${mem.heapUsed}`, `og_rss_bytes ${mem.rss}`,
  ];
  res.setHeader('content-type', 'text/plain; version=0.0.4'); res.end(lines.join('\n') + '\n');
}
/** The route without ids, tokens or query: /t/:env/agente/proposta/:id. */
const routeShape = (u: string) => u.split('?')[0]!.replace(/^\/t\/[^/]+/, '/t/:env').replace(/\/[a-f0-9]{16,}/g, '/:id').replace(/\/(u|invito)\/[^/]+/, '/$1/:token').slice(0, 120);

const clampNum = (v: string | undefined, lo: number, hi: number, d: number) => { const x = Number(v); return Number.isFinite(x) && v !== '' && v !== undefined ? Math.min(hi, Math.max(lo, x)) : d; };
const clampInt = (v: string | undefined, lo: number, hi: number, d: number) => Math.round(clampNum(v, lo, hi, d));
const clip = (v: string | undefined, max: number, d: string) => (v ?? d).trim().slice(0, max) || d;

/** Problems of a rejected change, in one readable message. */
function problemsOf(err: unknown): string {
  if (err instanceof EngineError && err.problems.length) return `${err.message} ${err.problems.join(' ')}`;
  if (err instanceof ContentError && err.findings.length) return `${err.message} ${err.findings.filter((f) => f.level === 'errore').map((f) => `${f.where}: ${f.text}.`).join(' ')}`;
  return err instanceof Error ? err.message : String(err);
}

/** Back to the page the person came from, only within the environment. */
function safeBack(req: IncomingMessage, base: string): string {
  try { const r = new URL(req.headers.referer ?? ''); return r.pathname.startsWith(`${base}`) ? r.pathname : base; } catch { return base; }
}

/** A content draft from the edit form. The author is set by the application from the session, never from the form. */
function contentFromForm(f: Record<string, string>, prev?: ContentItem): Omit<ContentItem, 'status' | 'version' | 'updatedAt' | 'approvedBy' | 'approvedAt'> {
  const id = prev?.id ?? (f.id ?? '').trim().toLowerCase();
  const lever = (f.lever && f.lever in LEVERS ? f.lever : prev?.lever ?? 'promemoria') as LeverId;
  const purpose: Purpose = f.purpose === 'service' ? 'service' : f.purpose === 'marketing' ? 'marketing' : prev?.purpose ?? 'marketing';
  const variables = (f.variables ?? '').split(',').map((x) => x.trim()).filter((x) => /^[A-Za-z_][A-Za-z0-9_]{0,30}$/.test(x)).slice(0, 10);
  const variants = (CHANNELS as ChannelId[]).filter((ch) => f[`v_${ch}_on`] === 'on').map((ch) => ({ channel: ch, locale: 'it', title: (f[`v_${ch}_title`] ?? '').trim().slice(0, 120), body: (f[`v_${ch}_body`] ?? '').trim().slice(0, 2100), cta: (f[`v_${ch}_cta`] ?? '').trim().slice(0, 30) }));
  return { id, name: clip(f.name, 60, prev?.name ?? id), purpose, lever, variables, variants, author: '' };
}

function policyFromForm(f: Record<string, string>, cur: ContactPolicy): Partial<ContactPolicy> {
  return {
    quietFrom: clampInt(f.quietFrom, 0, 23, cur.quietFrom), quietTo: clampInt(f.quietTo, 0, 23, cur.quietTo), maxPerDay: clampInt(f.maxPerDay, 1, 5, cur.maxPerDay), maxPerWeek: clampInt(f.maxPerWeek, 1, 14, cur.maxPerWeek),
    fatigue: { ignored: clampInt(f.ignored, 2, 10, cur.fatigue.ignored), pauseDays: clampInt(f.pauseDays, 1, 90, cur.fatigue.pauseDays) },
    budgetCents: Math.round(clampNum(f.budgetEur, 0, 100_000_000, cur.budgetCents / 100) * 100),
    channelCostCents: Object.fromEntries(CHANNELS.map((ch) => [ch, clampNum(f[`cost_${ch}`], 0, 100, cur.channelCostCents[ch])])) as Record<ChannelId, number>,
    universalHoldoutPct: clampInt(f.universalPct, 0, 20, cur.universalHoldoutPct ?? 0), approvalThresholdCents: Math.round(clampNum(f.approvalEur, 0, 10_000_000, (cur.approvalThresholdCents ?? 0) / 100) * 100), grossMarginPct: clampNum(f.marginPct, 1, 80, Math.round((cur.grossMarginPct ?? 0.22) * 100)) / 100,
  };
}

if (import.meta.main) {
  const store = await storeFromEnv();
  const cfg = configFromEnv();
  const { server, auth, app } = await createSandbox({ store, cfg });
  const reset = process.env.ADMIN_RESET === '1';
  // A wrong administrator password in the environment must never stop the server: it is logged and the sign-in page stays up.
  const resetUser = await auth.bootstrap(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, process.env.ADMIN_NAME, reset)
    .catch((err: Error) => { console.error(JSON.stringify({ event: 'admin-bootstrap-failed', reason: err.message })); return null; });
  if (reset) console.log(JSON.stringify({ event: 'admin-reset', done: Boolean(resetUser), note: 'togliere ADMIN_RESET dalle variabili' }));
  // Demo environment on first start, so the sandbox is never empty.
  const admin = (await auth.users()).find((u) => u.role === 'admin');
  if (admin && !(await app.tenants(admin)).length && process.env.DEMO_TENANT !== '0') await app.createTenant(admin, { name: process.env.DEMO_TENANT_NAME ?? 'Mercato Sole (demo)', cards: Number(process.env.DEMO_CARDS ?? 20000) });
  for (const t of admin ? await app.tenants(admin) : []) void app.platform(t);
  const port = Number(process.env.PORT ?? 8090);
  server.listen(port, process.env.HOST ?? '0.0.0.0', () => console.log(`FinGroove Engagement sandbox su ${cfg.baseUrl} (porta ${port})`));
  // Weekly report by email, Monday from 8:00 Rome time, once per environment and week.
  setInterval(() => { sendDueReports(app, auth, cfg.baseUrl).then((n) => { if (n) console.log(JSON.stringify({ event: 'weekly-report', sent: n })); }).catch((err: Error) => console.error(JSON.stringify({ event: 'weekly-report-failed', reason: err.message }))); }, 10 * 60_000).unref();
}
