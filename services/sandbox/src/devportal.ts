/**
 * FinGroove Developers (ADR-057). Access on request: a public page where a person leaves name, work email, company
 * and the reason for asking, so FinGroove knows who comes in and why; administrators approve or refuse, and an
 * approval becomes an ordinary sandbox invitation (72 hours, the person chooses the password). Behind the sign-in:
 * the API reference, built from the OpenAPI contract, and the way into the sandbox, which serves both developers
 * and people who want to try the product.
 * Nothing personal beyond name, work email, company and the reason written by the person; no IP address is stored.
 */
import { randomBytes } from 'node:crypto';
import type { DocStore } from './store.ts';
import { e, page, csrf, dt, layout, type Ctx } from './ui.ts';
import type { User } from './auth.ts';
import type { Tenant } from './app.ts';

const SYS = '_system', KIND = 'access-request';

export type Interest = 'api' | 'demo' | 'entrambi';
export const INTEREST_LABEL: Record<Interest, string> = {
  api: 'Integrare le API',
  demo: 'Provare la piattaforma',
  entrambi: 'Entrambe le cose',
};
export type RequestStatus = 'in attesa' | 'approvata' | 'rifiutata';

/** The interest pre-selected by the site's two doors (`?uso=api|demo|entrambi`); anything else selects nothing. */
export const interestFrom = (v: string | null): Interest | undefined => (v === 'api' || v === 'demo' || v === 'entrambi' ? v : undefined);
/** Where a person lands after signing in, from what they asked for: the API reference or the sandbox. */
export const startFor = (i: Interest): 'api' | 'demo' => (i === 'demo' ? 'demo' : 'api');

export interface AccessRequest {
  id: string; at: string; name: string; email: string; company: string; jobRole: string;
  interest: Interest; reason: string; source: string; consent: true;
  status: RequestStatus; decidedAt?: string; decidedBy?: string; note?: string;
}

const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[a-z]{2,24}$/i;
const clip = (s: string | undefined, max: number) => (s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** Reads the public form. `bot` when the hidden field (invisible to people) was filled. */
export function readRequest(f: Record<string, string>): { input: Omit<AccessRequest, 'id' | 'at' | 'status'> } | { problems: string[] } | { bot: true } {
  if ((f.website ?? '').trim()) return { bot: true };
  const name = clip(f.name, 80), email = clip(f.email, 200).toLowerCase(), company = clip(f.company, 120), jobRole = clip(f.jobRole, 80);
  const reason = (f.reason ?? '').replace(/\r/g, '').trim().slice(0, 1200);
  const interest = (Object.keys(INTEREST_LABEL) as Interest[]).find((k) => k === f.interest);
  const problems: string[] = [];
  if (name.length < 2) problems.push('Scrivi nome e cognome.');
  if (!EMAIL.test(email)) problems.push('Scrivi un indirizzo email valido.');
  if (company.length < 2) problems.push('Scrivi l\'azienda o l\'ente.');
  if (!interest) problems.push('Scegli che cosa vuoi fare.');
  if (reason.length < 20) problems.push('Raccontaci in almeno una frase perché chiedi l\'accesso.');
  if (f.consent !== 'si') problems.push('Serve la presa visione dell\'informativa.');
  if (problems.length) return { problems };
  return { input: { name, email, company, jobRole, interest: interest!, reason, source: clip(f.source, 40) || 'diretto', consent: true } };
}

/** Saves a request. A second request from the same email while the first is pending updates it (no duplicates). */
export async function saveRequest(s: DocStore, input: Omit<AccessRequest, 'id' | 'at' | 'status'>): Promise<AccessRequest> {
  const pending = (await requests(s)).find((r) => r.email === input.email && r.status === 'in attesa');
  const r: AccessRequest = { ...(pending ?? { id: `ar_${randomBytes(8).toString('hex')}` }), ...input, at: new Date().toISOString(), status: 'in attesa' };
  await s.put(SYS, KIND, r.id, r);
  return r;
}
export async function requests(s: DocStore): Promise<AccessRequest[]> {
  return (await s.list<AccessRequest>(SYS, KIND)).sort((a, b) => b.at.localeCompare(a.at));
}
export async function request(s: DocStore, id: string) { return s.get<AccessRequest>(SYS, KIND, id); }
export async function decide(s: DocStore, id: string, status: Exclude<RequestStatus, 'in attesa'>, by: User, note = ''): Promise<AccessRequest> {
  const r = await request(s, id);
  if (!r) throw Object.assign(new Error('Richiesta non trovata.'), { status: 404 });
  if (r.status !== 'in attesa') throw Object.assign(new Error(`La richiesta è già ${r.status}.`), { status: 409 });
  const out: AccessRequest = { ...r, status, decidedAt: new Date().toISOString(), decidedBy: by.email, note: clip(note, 300) };
  await s.put(SYS, KIND, id, out);
  return out;
}
/** Erases a request (privacy: on request of the person, or when it is no longer needed). */
export async function eraseRequest(s: DocStore, id: string) { await s.del(SYS, KIND, id); }

// ------------------------------------------------------------------------------------------------ API reference

export interface ApiOp { method: string; path: string; tag: string; summary: string; description: string; params: { name: string; in: string; required: boolean }[]; body: string | null; responses: string[]; auth: string[] }
export interface ApiReference { title: string; version: string; paths: number; operations: ApiOp[] }

const GROUP_LABEL: Record<string, string> = {
  wallets: 'Wallet', payments: 'Pagamenti alle casse', circuits: 'Circuiti', activations: 'Attivazioni', plans: 'Piani',
  'funding-proposals': 'Proposte di provvista', ops: 'Operazioni', 'top-ups': 'Ricariche', sdd: 'Addebiti diretti SDD',
  engagement: 'Engagement', games: 'Giochi e premi', savings: 'Risparmio', simulation: 'Simulazione', family: 'Famiglia',
  'family-network': 'Rete familiare', 'gift-cards': 'Carte regalo', 'digital-euro': 'Euro digitale', 'merchant-app': 'App esercente',
  receipts: 'Scontrini', reliability: 'Affidabilità', documents: 'Documenti', 'meal-vouchers': 'Buoni pasto', legal: 'Documenti legali',
  ticketing: 'Biglietteria', federation: 'Federazione', app: 'App del cliente', hce: 'Pagamento contactless (HCE)', passes: 'Pass', portals: 'Portali',
};
const ORDER = ['wallets', 'payments', 'top-ups', 'sdd', 'circuits', 'activations', 'plans', 'funding-proposals', 'ops'];
/** The group of an operation: its tag, or the first segment of the path when the contract gives none. */
export const groupOf = (op: ApiOp) => (op.tag && op.tag !== 'Altro' ? op.tag : op.path.split('/')[2] ?? 'altro');
export const groupLabel = (g: string) => GROUP_LABEL[g] ?? g.charAt(0).toUpperCase() + g.slice(1).replace(/-/g, ' ');
export function grouped(ref: ApiReference): { group: string; label: string; ops: ApiOp[] }[] {
  const m = new Map<string, ApiOp[]>();
  for (const op of ref.operations) { const g = groupOf(op); m.set(g, [...(m.get(g) ?? []), op]); }
  const rank = (g: string) => (ORDER.includes(g) ? ORDER.indexOf(g) : ORDER.length);
  return [...m.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || groupLabel(a[0]).localeCompare(groupLabel(b[0]), 'it'))
    .map(([group, ops]) => ({ group, label: groupLabel(group), ops }));
}

// ------------------------------------------------------------------------------------------------ pages

const LOGO = '<img src="/static/fingroove.png" alt="FinGroove" style="height:30px;width:auto">';
const brandBar = (right = '') => `<header style="display:flex;align-items:center;gap:14px;padding:18px 28px;border-bottom:1px solid var(--line,#22355F)">${LOGO}<span style="font:600 15px var(--font-head,inherit);letter-spacing:.02em">Developers</span><span style="flex:1"></span>${right}</header>`;

export interface FormValues { name?: string; email?: string; company?: string; jobRole?: string; interest?: string; reason?: string; source?: string }

/** Public page: ask for access. */
export function requestPage(v: FormValues = {}, problems: string[] = []) {
  const opt = (k: Interest) => `<label style="display:flex;gap:8px;align-items:flex-start;margin:6px 0;font-weight:400"><input type="radio" name="interest" value="${k}"${v.interest === k ? ' checked' : ''} required style="width:auto;margin-top:3px"> <span>${INTEREST_LABEL[k]}</span></label>`;
  const hero = v.interest === 'api'
    ? '<h2>Le API di FinGroove<br><span>per chi integra.</span></h2>\n<p>Documentazione completa, contratto OpenAPI, ambienti di prova con chiavi dedicate: per developer, CTO e CIO che valutano l\'integrazione.</p>'
    : v.interest === 'demo'
      ? '<h2>La piattaforma<br><span>da provare con mano.</span></h2>\n<p>Un ambiente con dati di esempio del tuo settore: percorsi, giochi e premi, wallet, simulatore del valore. Con l\'accesso ti proponiamo 30 minuti di presentazione con il nostro team.</p>'
      : '<h2>API e sandbox<br><span>su richiesta.</span></h2>\n<p>Documentazione completa delle API e una sandbox con dati sintetici, per integrare o per provare la piattaforma prima di partire.</p>';
  return page('Richiedi l\'accesso · FinGroove Developers', `${brandBar('<a class="btn sm" href="/login">Accedi</a>')}
<div class="login"><div class="login-hero">${hero}
<p class="small muted">Leggiamo ogni richiesta e rispondiamo entro due giorni lavorativi. Se l'accesso viene approvato, ricevi un link personale per scegliere la password.</p></div>
<div class="card"><h1 style="font-size:22px">Richiedi l'accesso</h1>
${problems.length ? `<div class="flash err">${problems.map((p) => e(p)).join('<br>')}</div>` : ''}
<form method="post" action="/accesso">
<input type="hidden" name="source" value="${e(v.source ?? '')}">
<div aria-hidden="true" style="position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden"><label>Sito web</label><input type="text" name="website" tabindex="-1" autocomplete="off"></div>
<label>Nome e cognome</label><input type="text" name="name" required maxlength="80" autocomplete="name" value="${e(v.name ?? '')}">
<label>Email di lavoro</label><input type="email" name="email" required maxlength="200" autocomplete="email" value="${e(v.email ?? '')}">
<label>Azienda o ente</label><input type="text" name="company" required maxlength="120" autocomplete="organization" value="${e(v.company ?? '')}">
<label>Ruolo <span class="muted small">(facoltativo)</span></label><input type="text" name="jobRole" maxlength="80" value="${e(v.jobRole ?? '')}">
<label>Che cosa vuoi fare</label>${(Object.keys(INTEREST_LABEL) as Interest[]).map(opt).join('')}
<label>Perché chiedi l'accesso</label><textarea name="reason" required minlength="20" maxlength="1200" rows="4" placeholder="Il progetto, che cosa vorresti provare o integrare, i tempi">${e(v.reason ?? '')}</textarea>
<label style="display:flex;gap:8px;align-items:flex-start;font-weight:400;margin-top:12px"><input type="checkbox" name="consent" value="si" required style="width:auto;margin-top:3px"> <span class="small">Ho letto l'informativa: FinGroove S.r.l. Società Benefit usa questi dati solo per valutare la richiesta e gestire l'accesso, e li cancella su richiesta o quando l'accesso termina.</span></label>
<div style="margin-top:18px"><button class="btn pri" style="width:100%;justify-content:center">Invia la richiesta</button></div>
</form><p class="small muted" style="margin-top:14px">Hai già un accesso? <a href="/login">Entra</a>.</p></div></div>`);
}

export function thanksPage(name: string) {
  return page('Richiesta ricevuta · FinGroove Developers', `${brandBar()}<div class="login"><div class="card"><h1 style="font-size:22px">Grazie, ${e(name.split(' ')[0] ?? '')}</h1>
<p>Abbiamo ricevuto la tua richiesta. La leggiamo e ti rispondiamo entro due giorni lavorativi all'indirizzo che hai indicato.</p>
<p class="small muted">Se l'accesso viene approvato, ricevi un link personale valido 72 ore per scegliere la password.</p></div></div>`);
}

const statusPill = (s: RequestStatus) => `<span class="pill ${s === 'approvata' ? 'on' : 'off'}">${s}</span>`;

/** Administrators: the requests, with approve (an invitation on a chosen environment) or refuse. */
export function requestsPage(c: Ctx, list: AccessRequest[], tenants: Tenant[], baseUrl: string) {
  const pending = list.filter((r) => r.status === 'in attesa');
  const envOptions = tenants.map((t) => `<option value="${e(t.id)}">${e(t.name)}</option>`).join('');
  const row = (r: AccessRequest) => `<tr><td style="min-width:220px"><b>${e(r.name)}</b><div class="small">${e(r.email)}</div><div class="small muted">${e(r.company)}${r.jobRole ? ` · ${e(r.jobRole)}` : ''}</div></td>
<td><span class="chip">${e(INTEREST_LABEL[r.interest])}</span><p class="small" style="margin:6px 0 0;white-space:pre-wrap;max-width:420px">${e(r.reason)}</p></td>
<td class="small">${dt(r.at)}<div class="muted">da ${e(r.source)}</div></td>
<td>${statusPill(r.status)}${r.decidedBy ? `<div class="small muted">${e(r.decidedBy)} · ${dt(r.decidedAt)}</div>` : ''}${r.note ? `<div class="small">${e(r.note)}</div>` : ''}</td>
<td style="min-width:260px">${r.status === 'in attesa' ? `${tenants.length ? `<form method="post" action="/richieste/${e(r.id)}/approva" class="row" style="gap:6px">${csrf(c)}<select name="tenant" required>${envOptions}</select><select name="role"><option value="viewer">Sola lettura</option><option value="marketing">Marketing (può provare)</option></select><button class="btn pri sm">Approva</button></form>` : '<p class="small muted">Crea prima un ambiente per gli accessi esterni.</p>'}
<form method="post" action="/richieste/${e(r.id)}/rifiuta" class="row" style="gap:6px;margin-top:6px">${csrf(c)}<input type="text" name="note" maxlength="300" placeholder="Motivo (resta interno)"><button class="btn sm">Rifiuta</button></form>` : ''}
<form method="post" action="/richieste/${e(r.id)}/cancella" style="margin-top:6px">${csrf(c)}<button class="btn sm" title="Cancella i dati della richiesta">Cancella i dati</button></form></td></tr>`;
  const body = `<div class="card"><p class="small">Pagina pubblica da collegare al sito: <code>${e(baseUrl)}/accesso</code> · per sapere da dove arriva una richiesta aggiungi <code>?da=sito</code>.</p>
${list.length ? `<table><tr><th>Chi</th><th>Che cosa e perché</th><th>Quando</th><th>Stato</th><th>Decisione</th></tr>${list.map(row).join('')}</table>` : '<p class="muted">Nessuna richiesta per ora.</p>'}</div>`;
  return layout(c, 'richieste', 'Richieste di accesso', 'FinGroove Developers', `${pending.length} in attesa. Approvare crea un invito di 72 ore su un ambiente: la persona sceglie la password. Il link lo mandi tu: da qui non parte nessuna email.`, body);
}

/** After an approval: the invitation link and a draft email, to send from one's own mailbox. */
export function approvedPage(c: Ctx, r: AccessRequest, link: string, tenantName: string) {
  const subject = 'Il tuo accesso a FinGroove Developers';
  const text = `Ciao ${r.name.split(' ')[0]},\n\ngrazie per la richiesta. Ti abbiamo abilitato all'area Developers di FinGroove: documentazione delle API e sandbox con dati sintetici (ambiente «${tenantName}»).\n\nScegli la tua password da questo link personale, valido 72 ore:\n${link}\n\nDopo l'accesso trovi la documentazione in Developers > API.\n\nA presto,\n`;
  const mail = `mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  return layout(c, 'richieste', `Accesso approvato per ${r.name}`, 'FinGroove Developers', 'Copia il link o apri la bozza: l\'email la mandi tu dalla tua casella.', `<div class="card">
<label>Link personale (72 ore)</label><div class="row" style="gap:6px;flex-wrap:nowrap"><input type="text" id="inv" readonly value="${e(link)}"><button type="button" class="btn pri" data-copy="#inv">Copia</button></div>
<label style="margin-top:14px">Bozza dell'email</label><textarea readonly rows="11">${e(text)}</textarea>
<div class="row" style="margin-top:12px"><a class="btn pri" href="${e(mail)}">Apri la bozza nella posta</a><a class="btn" href="/richieste">Torna alle richieste</a></div></div><script src="/static/copy.js" defer></script>`);
}

const portalNav = (c: Ctx, active: 'home' | 'api') => {
  const a = (href: string, k: string, l: string) => `<a href="${href}" class="btn sm${active === k ? ' pri' : ''}">${l}</a>`;
  return brandBar(`${a('/sviluppatori', 'home', 'Inizia')}${a('/sviluppatori/api', 'api', 'API')}<a class="btn sm" href="/">Sandbox</a><form class="inline" method="post" action="/logout">${csrf(c)}<button class="btn sm">Esci</button></form>`);
};

/** Behind the sign-in: where to start. */
export function portalHome(c: Ctx, tenants: Tenant[], ref: ApiReference, baseUrl: string) {
  const envs = tenants.map((t) => `<li><a href="/t/${e(t.id)}">${e(t.name)}</a>${c.user.role === 'admin' || c.user.role === 'owner' ? ` · <a class="small" href="/t/${e(t.id)}/connettori">chiavi API</a>` : ''}</li>`).join('');
  return page('FinGroove Developers', `${portalNav(c, 'home')}<main class="main" style="max-width:980px;margin:0 auto;padding:28px">
<div class="kicker">Benvenuto, ${e(c.user.name.split(' ')[0] ?? '')}</div><h1>Integrare o provare,<br><span style="color:var(--accent,#01BFA8)">dallo stesso posto.</span></h1>
<div class="grid g3" style="margin-top:22px">
<div class="card"><h2>1 · Leggi le API</h2><p class="small">${ref.operations.length} operazioni su ${ref.paths} percorsi: wallet, pagamenti alle casse, ricariche, circuiti, engagement. REST e JSON, importi in centesimi, idempotenza su ogni scrittura.</p><a class="btn pri" href="/sviluppatori/api">Apri la documentazione</a></div>
<div class="card"><h2>2 · Prova nella sandbox</h2><p class="small">Ambienti con dati sintetici: percorsi, giochi e premi, simulatore del valore, componente wallet. Nessun dato reale.</p>${envs ? `<ul class="small">${envs}</ul>` : '<p class="small muted">Nessun ambiente ancora assegnato.</p>'}</div>
<div class="card"><h2>3 · Manda i primi eventi</h2><p class="small">Con una chiave dell'ambiente (la crea il responsabile dell'ambiente):</p><pre class="small" style="white-space:pre-wrap;overflow-wrap:anywhere">curl ${e(baseUrl)}/api/v1/stato \\
  -H "Authorization: Bearer og_sbx_…"</pre></div></div>
<div class="card" style="margin-top:18px"><h2>Regole comuni</h2><ul class="small"><li>Autenticazione server-to-server con chiave; in produzione OAuth 2.0 client credentials e mTLS per le casse.</li><li>Ogni POST richiede l'intestazione <code>Idempotency-Key</code>: stessa chiave e stesso corpo, stessa risposta.</li><li>Importi sempre interi in centesimi.</li><li>Errori nel formato <code>{ "error": { "code", "message", "details" } }</code>.</li><li>Ambienti e documentazione sono riservati: non condividere link, chiavi e contenuti.</li></ul></div>
</main>`, { theme: c.theme });
}

/** Behind the sign-in: the API reference, grouped, with a filter that works without scripts (the browser's find). */
export function apiPage(c: Ctx, ref: ApiReference, q = '') {
  const needle = q.trim().toLowerCase();
  const groups = grouped(ref).map((g) => ({ ...g, ops: needle ? g.ops.filter((o) => `${o.method} ${o.path} ${o.summary} ${g.label}`.toLowerCase().includes(needle)) : g.ops })).filter((g) => g.ops.length);
  const op = (o: ApiOp) => `<details class="card" style="padding:12px 16px;margin:8px 0"><summary style="cursor:pointer;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap"><code style="font-weight:700;min-width:58px">${e(o.method)}</code><code>${e(o.path)}</code><span class="small muted">${e(o.summary)}</span></summary>
${o.description ? `<p class="small" style="white-space:pre-wrap">${e(o.description)}</p>` : ''}
${o.params.length ? `<table class="small"><tr><th>Parametro</th><th>Dove</th><th>Obbligatorio</th></tr>${o.params.map((p) => `<tr><td><code>${e(p.name)}</code></td><td>${e(p.in)}</td><td>${p.required ? 'sì' : 'no'}</td></tr>`).join('')}</table>` : ''}
<p class="small">${o.body ? `Corpo: <code>${e(o.body)}</code> · ` : ''}Risposte: ${o.responses.map((r) => `<code>${e(r)}</code>`).join(' ')}${o.auth.length ? ` · Autenticazione: ${o.auth.map((a) => `<code>${e(a)}</code>`).join(' ')}` : ''}</p></details>`;
  const toc = groups.map((g) => `<a class="chip" href="#g-${e(g.group)}">${e(g.label)} · ${g.ops.length}</a>`).join(' ');
  return page('API · FinGroove Developers', `${portalNav(c, 'api')}<main class="main" style="max-width:1080px;margin:0 auto;padding:28px">
<div class="kicker">Documentazione · versione ${e(ref.version)}</div><h1>API della piattaforma</h1>
<p class="lead small">${ref.operations.length} operazioni su ${ref.paths} percorsi. REST e JSON. Il contratto completo in formato OpenAPI si scarica da qui: <a href="/sviluppatori/openapi.json">openapi.json</a>.</p>
<form method="get" action="/sviluppatori/api" class="row" style="gap:8px;margin:14px 0"><input type="text" name="q" value="${e(q)}" placeholder="Cerca: wallet, ricarica, payments…" style="max-width:420px"><button class="btn">Cerca</button>${q ? '<a class="btn" href="/sviluppatori/api">Tutte</a>' : ''}</form>
<div class="row" style="flex-wrap:wrap;gap:6px">${toc}</div>
${groups.map((g) => `<h2 id="g-${e(g.group)}" style="margin-top:26px">${e(g.label)}</h2>${g.ops.map(op).join('')}`).join('') || '<p class="muted">Nessuna operazione trovata.</p>'}
</main>`, { theme: c.theme });
}
