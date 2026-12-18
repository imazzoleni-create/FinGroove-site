/**
 * Pages of the sandbox, rendered on the server: no framework and no external scripts, so the page works under a
 * strict Content-Security-Policy. Every form carries the session's CSRF token.
 */
export { escapeHtml as e } from './channels.ts';
import { escapeHtml as e, maskEmail, maskPhone, WARMUP, type DomainCheck, type Recipient, channelStatus, pendingCodes, type ChannelConfig } from './channels.ts';
import { ROLE_LABEL, can, type Role, type User } from './auth.ts';
import { CHANNELS, CHANNEL_LABEL, type ChannelId, type World, type Member } from './world.ts';
import { modelCards, type ModelCard } from './modelcards.ts';
import type { AuditEntry, CardWallet, InboxItem, ModelVersion, Tenant } from './app.ts';
import type { Platform } from './platform.ts';
import { VERTICAL_LABEL } from '../../orchestrator/src/catalogue.ts';
import type { Engine } from '../../orchestrator/src/engine.ts';

export interface Ctx { user: User; csrf: string; tenant?: Tenant; flash?: { kind: 'ok' | 'err'; text: string }; theme?: Theme; path?: string }
export type Theme = 'dark' | 'light';
export const eur = (x: number) => `${Math.round(x).toLocaleString('it-IT', { useGrouping: 'always' })} €`;
export const n = (x: number) => Math.round(x).toLocaleString('it-IT', { useGrouping: 'always' });
export const pc = (x: number, d = 0) => `${(x * 100).toFixed(d).replace('.', ',')}%`;
export const dec = (x: number, d = 2) => x.toFixed(d).replace('.', ',');
/** Date and time in Rome, for people (stored times are UTC). */
export const dt = (iso?: string) => (iso ? new Date(iso).toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
export const csrf = (c: Ctx) => `<input type="hidden" name="_csrf" value="${e(c.csrf)}">`;
export const btnForm = (c: Ctx, action: string, label: string, cls = 'btn sm', extra = '') => `<form class="inline" method="post" action="${e(action)}">${csrf(c)}${extra}<button class="${cls}">${label}</button></form>`;

export function page(title: string, body: string, opts: { refresh?: number; theme?: Theme } = {}) {
  return `<!doctype html><html lang="it" data-theme="${opts.theme === 'light' ? 'light' : 'dark'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${e(title)} · OneGroove Platform</title>${opts.refresh ? `<meta http-equiv="refresh" content="${opts.refresh}">` : ''}<link rel="preload" href="/static/fonts/inter.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/static/app.css"><link rel="icon" href="/static/brand/favicon.png" type="image/png"></head><body>${ICON_SPRITE}${body}</body></html>`;
}

// ------------------------------------------------------------------------------------------------ icons and the OG mark

/** Line icons drawn for the platform (24 px grid, 1.7 stroke). One sprite per page; `icon()` points into it. */
const ICONS: Record<string, string> = {
  panoramica: '<rect x="3" y="3" width="7.5" height="9" rx="2"/><rect x="13.5" y="3" width="7.5" height="5.5" rx="2"/><rect x="13.5" y="11.5" width="7.5" height="9.5" rx="2"/><rect x="3" y="15" width="7.5" height="6" rx="2"/>',
  agente: '<path d="M12 2.8l1.9 5.3 5.3 1.9-5.3 1.9L12 17.2l-1.9-5.3L4.8 10l5.3-1.9z"/><path d="M18.6 14.6l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  percorsi: '<circle cx="5.5" cy="18.5" r="2.2"/><circle cx="18.5" cy="5.5" r="2.2"/><path d="M7.7 18.5h7.8a3.5 3.5 0 000-7h-7a3.5 3.5 0 010-7h7.8"/>',
  contenuti: '<path d="M4 5.5A1.5 1.5 0 015.5 4h13A1.5 1.5 0 0120 5.5v9a1.5 1.5 0 01-1.5 1.5H9l-5 4z"/><path d="M8 8.5h8M8 11.5h5"/>',
  giochi: '<path d="M8 3.5h8v5.5a4 4 0 01-8 0z"/><path d="M8 5.5H5a3 3 0 003 4.2M16 5.5h3a3 3 0 01-3 4.2M12 13v3.5M8.5 20.5h7M9.5 16.5h5v4h-5z"/>',
  regole: '<path d="M12 3l7.5 3v5.6c0 4.7-3.2 7.9-7.5 9.4-4.3-1.5-7.5-4.7-7.5-9.4V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
  clienti: '<circle cx="9" cy="8" r="3.4"/><path d="M2.8 20a6.2 6.2 0 0112.4 0"/><path d="M15.5 4.8a3.4 3.4 0 010 6.4M17.6 14.2a6 6 0 013.6 5.8"/>',
  modelli: '<path d="M3.5 20.5h17"/><path d="M5.5 16.5l4.2-5.2 3.2 3 5.6-7.3"/><circle cx="18.5" cy="7" r="1.6"/><circle cx="9.7" cy="11.3" r="1.2"/>',
  simulatore: '<path d="M4 6.5h9M17 6.5h3M4 12h3.5M11.5 12H20M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9.5" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  canali: '<path d="M20.5 3.5L10.2 13.8"/><path d="M20.5 3.5l-6.6 17-3.7-6.7-6.7-3.7z"/>',
  app: '<rect x="6.8" y="2.5" width="10.4" height="19" rx="2.6"/><path d="M10.8 18.5h2.4"/>',
  utenti: '<circle cx="9" cy="8" r="3.4"/><path d="M3 20a6 6 0 0112 0"/><path d="M19 7.5v6M16 10.5h6"/>',
  'accesso-aziendale': '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V7.5a4 4 0 018 0v3"/><circle cx="12" cy="15.5" r="1.3"/>',
  wallet: '<rect x="3.5" y="6" width="17" height="13" rx="2.5"/><path d="M3.5 10h17M15.5 14.5h2"/>',
  privacy: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z"/><path d="M9.5 12l1.8 1.8 3.4-3.6"/>',
  connettori: '<path d="M9 7V3M15 7V3M7 7h10v4a5 5 0 0 1-10 0V7zM12 16v5"/>',
  dati: '<ellipse cx="12" cy="5.8" rx="7" ry="2.6"/><path d="M5 5.8v12.4c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6V5.8M5 12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6"/>',
  rapporto: '<path d="M6 3.5h9l4 4v13H6z"/><path d="M15 3.5v4h4M9 12.5h6M9 16h6M9 9h3"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><path d="M3.5 9.5h17M8 3v4M16 3v4M7 13h3M7 16.5h7"/>',
  registro: '<path d="M9.5 6.5h10.5M9.5 12h10.5M9.5 17.5h10.5"/><circle cx="5" cy="6.5" r="1.1"/><circle cx="5" cy="12" r="1.1"/><circle cx="5" cy="17.5" r="1.1"/>',
  presentazioni: '<rect x="3.5" y="4.5" width="17" height="12" rx="2"/><path d="M12 16.5v3.5M8.5 20h7"/><path d="M10.5 8.5l4 2-4 2z"/>',
  ambienti: '<path d="M12 3.2l8.8 4.9L12 13 3.2 8.1z"/><path d="M3.2 12.2L12 17l8.8-4.8M3.2 16.2L12 21l8.8-4.8"/>',
  sole: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6L6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  luna: '<path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/>',
  microfono: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/>',
  carica: '<path d="M12 15.5V4M7.5 8.5L12 4l4.5 4.5"/><path d="M4 15.5v3A2.5 2.5 0 006.5 21h11a2.5 2.5 0 002.5-2.5v-3"/>',
  ok: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  avviso: '<path d="M12 4l9 15.5H3z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  blocca: '<circle cx="12" cy="12" r="8.5"/><path d="M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4"/>',
  esci: '<path d="M14 4.5h4a2 2 0 012 2v11a2 2 0 01-2 2h-4"/><path d="M10 8l-4 4 4 4M6 12h9.5"/>',
};
const ICON_SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(ICONS).map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`).join('')}</svg>`;
export const icon = (name: string, cls = 'i') => ICONS[name] ? `<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>` : '';

let markSeq = 0;
/**
 * The agent's living mark: the OneGroove symbol, unchanged, inside a field of light. The symbol never moves or
 * changes; around it the core breathes (riposo), ripples (ascolta), the orbit speeds up (ragiona), glows (pronto).
 * The negative symbol on dark grounds, the positive one on light grounds.
 */
export function ogMark(size: 'sm' | 'md' | 'lg' | 'xl' = 'md', state: 'riposo' | 'ascolta' | 'ragiona' | 'pronto' = 'riposo', label = 'Agente OneGroove') {
  const k = `og${++markSeq}`;
  return `<span class="og og-${size} og-${state}" role="img" aria-label="${e(label)}"><svg class="og-fx" viewBox="0 0 64 64" aria-hidden="true">
<defs><linearGradient id="${k}a" x1="6" y1="10" x2="58" y2="54" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5FE3D1"/><stop offset=".55" stop-color="#01BFA8"/><stop offset="1" stop-color="#FD6741"/></linearGradient>
<radialGradient id="${k}c" cx="32" cy="32" r="28" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5FE3D1" stop-opacity=".5"/><stop offset=".6" stop-color="#01BFA8" stop-opacity=".18"/><stop offset="1" stop-color="#01BFA8" stop-opacity="0"/></radialGradient></defs>
<circle class="og-core" cx="32" cy="32" r="28" fill="url(#${k}c)"/>
<g class="og-ring"><circle cx="32" cy="32" r="30" fill="none" stroke="url(#${k}a)" stroke-width=".8" stroke-dasharray="2 5" opacity=".6"/></g>
<g class="og-orbit"><circle cx="32" cy="2" r="2.4" fill="#FD6741"/></g>
</svg><img class="og-sym og-neg" src="/static/brand/onegroove-symbol-neg.png" alt=""><img class="og-sym og-pos" src="/static/brand/onegroove-symbol-pos.png" alt=""></span>`;
}

export function layout(c: Ctx, active: string, title: string, kicker: string, lead: string, body: string, actions = '', opts: { refresh?: number; wide?: boolean } = {}) {
  const t = c.tenant;
  const link = ([p, l]: string[]) => `<a class="${active === p || (p === '' && active === 'panoramica') ? 'on' : ''}" href="/t/${e(t!.id)}${p ? `/${p}` : ''}">${icon(p || 'panoramica')}<span>${l}</span></a>`;
  const sec = (label: string) => `<div class="nav-sec">${label}</div>`;
  const nav = t ? [
    link(['', 'Panoramica']),
    sec('Attivazione'), ...[['agente', 'Agente'], ['percorsi', 'Percorsi'], ['calendario', 'Calendario'], ['contenuti', 'Contenuti'], ['giochi', 'Giochi e premi'], ['regole', 'Regole di contatto']].map(link),
    sec('Dati e modelli'), ...[['rapporto', 'Rapporto della settimana'], ['clienti', 'Clienti e gruppi'], ['modelli', 'Modelli e previsioni'], ['simulatore', 'Simulatore del valore']].map(link),
    sec('Canali'), ...[['canali', 'Canali e recapito'], ['app', 'App del cliente'], ['wallet', 'Componente wallet']].map(link),
    sec('Ambiente'), ...[...(can(c.user.role, 'owner') ? [['utenti', 'Persone e accessi'], ['accesso-aziendale', 'Accesso aziendale'], ['dati', 'Dati del cliente'], ['connettori', 'Connettori'], ['privacy', 'Richieste privacy']] : []), ['registro', 'Registro attività']].map(link),
  ].join('') : '';
  const theme = c.theme === 'light' ? 'light' : 'dark', back = encodeURIComponent(c.path ?? '/');
  const topbar = `<header class="topbar"><div class="crumbs">${t ? `<a class="env-pill" href="/">${icon('ambienti')}<span>${e(t.name)}</span><em>${e(VERTICAL_LABEL[t.vertical])}</em></a>` : '<span class="env-pill">' + icon('ambienti') + '<span>Ambienti</span></span>'}</div><div class="spacer"></div>
${t && active !== 'agente' ? `<a class="ask" href="/t/${e(t.id)}/agente">${ogMark('sm')}<span>Chiedi all'agente</span></a>` : ''}
<a class="theme" href="/tema?to=${theme === 'dark' ? 'light' : 'dark'}&back=${back}" title="${theme === 'dark' ? 'Tema chiaro' : 'Tema scuro'}" aria-label="${theme === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro'}">${icon(theme === 'dark' ? 'sole' : 'luna')}</a>
<div class="me"><span class="av">${e(initials(c.user.name))}</span><div><b>${e(c.user.name)}</b><span>${e(ROLE_LABEL[c.user.role])}</span></div><form class="inline" method="post" action="/logout">${csrf(c)}<button class="icon-btn" title="Esci" aria-label="Esci">${icon('esci')}</button></form></div></header>`;
  return page(title, `<div class="shell"><nav class="side">
<a class="brand" href="/" aria-label="OneGroove Platform"><img src="/static/brand/onegroove-platform-neg.png" alt="OneGroove Platform"></a>
<a class="${active === 'ambienti' ? 'on' : ''}" href="/">${icon('ambienti')}<span>Ambienti</span></a>
${!t && c.user.role === 'admin' ? `<a class="${active === 'presentazioni' ? 'on' : ''}" href="/presentazioni">${icon('presentazioni')}<span>Presentazioni</span></a>` : ''}
${!t && c.user.role === 'admin' ? `<a class="${active === 'richieste' ? 'on' : ''}" href="/richieste">${icon('utenti')}<span>Richieste di accesso</span></a>` : ''}
${!t ? `<a href="/sviluppatori">${icon('rapporto')}<span>Developers</span></a>` : ''}
${nav}
<div class="foot"><span>${t?.source === 'dati' ? 'Dati del cliente, pseudonimizzati.' : 'Dati sintetici. Nessun dato reale di clienti.'}</span><span class="by">Una piattaforma <b>FinGroove</b></span></div>
</nav><div class="stage">${topbar}<main class="main${opts.wide ? ' wide' : ''}">${c.flash ? `<div class="flash ${c.flash.kind}">${icon(c.flash.kind === 'ok' ? 'ok' : 'avviso')}<span>${e(c.flash.text)}</span></div>` : ''}
${opts.wide ? '' : `<div class="top"><div><div class="kicker">${e(kicker)}</div><h1>${e(title)}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</div><div class="row">${actions}</div></div>`}${body}</main></div></div>`, { ...opts, theme });
}
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '·';

export function loginPage(error?: string, info?: string) {
  return page('Accesso', `<div class="login"><div class="login-hero"><img class="login-logo" src="/static/brand/onegroove-platform-neg.png" alt="OneGroove Platform"><h2>Engagement e fedeltà,<br><span>guidati da un agente.</span></h2><p>Un solo motore per contenuti, gamification, percorsi e misurazione.<br>Decidi l'obiettivo, l'agente configura la campagna e la prova prima che parta.</p><span class="by">Una piattaforma FinGroove</span></div><div class="card"><div class="row" style="margin-bottom:6px"><span class="pill">Sandbox</span></div>
<h1 style="font-size:22px">Accedi</h1><p class="muted small">Ambienti con dati sintetici, per provare tutto prima della produzione.</p>
${error ? `<div class="flash err">${e(error)}</div>` : ''}${info ? `<div class="flash ok">${e(info)}</div>` : ''}
<form method="post" action="/login"><label>Email</label><input type="email" name="email" autocomplete="username" required><label>Password</label><input type="password" name="password" autocomplete="current-password" required><div style="margin-top:18px"><button class="btn pri" style="width:100%;justify-content:center">Entra</button></div></form>
<div class="or"><span>oppure</span></div>
<form method="post" action="/sso/start"><label>Email aziendale</label><input type="email" name="email" autocomplete="username" placeholder="nome@azienda.it" required><div style="margin-top:12px"><button class="btn" style="width:100%;justify-content:center">Accedi con l'account aziendale</button></div><p class="small muted" style="margin:8px 0 0">Microsoft o Google, se la tua azienda l'ha attivato.</p></form></div></div>`);
}

export function invitePage(token: string, email: string, error?: string) {
  return page('Invito', `<div class="login"><div class="login-hero"><img class="login-logo" src="/static/brand/onegroove-platform-neg.png" alt="OneGroove Platform"><span class="by">Una piattaforma FinGroove</span></div><div class="card"><h1 style="font-size:22px">Benvenuto</h1><p class="muted small">Scegli la password per ${e(email)}: almeno 12 caratteri, con lettere e numeri.</p>
${error ? `<div class="flash err">${e(error)}</div>` : ''}<form method="post" action="/invito/${e(token)}"><label>Password</label><input type="password" name="password" autocomplete="new-password" required minlength="12"><div style="margin-top:18px"><button class="btn pri" style="width:100%;justify-content:center">Attiva l'accesso</button></div></form></div></div>`);
}

export function tenantsPage(c: Ctx, tenants: Tenant[], building: (id: string) => boolean) {
  const rows = tenants.map((t) => `<tr><td><a href="/t/${e(t.id)}"><b>${e(t.name)}</b></a><div class="small muted">${e(VERTICAL_LABEL[t.vertical ?? 'gdo'])} · ${n(t.cards)} ${t.source === 'dati' ? 'carte del cliente' : 'carte sintetiche'}</div></td><td>${building(t.id) ? '<span class="pill off">in preparazione</span>' : '<span class="pill">pronto</span>'}</td><td class="small muted">${e(t.createdAt.slice(0, 10))} · ${e(t.createdBy)}</td></tr>`).join('');
  const create = c.user.role === 'admin' ? `<div class="card"><h2>Nuovo ambiente</h2><p class="small muted">Un ambiente è una sandbox per un cliente o una demo: dati sintetici propri, regole, persone con i loro accessi.</p>
<form method="post" action="/ambienti">${csrf(c)}<div class="grid g4"><div><label>Nome</label><input type="text" name="name" required placeholder="Cliente di prova"></div><div><label>Settore</label><select name="vertical">${Object.entries(VERTICAL_LABEL).map(([k, l]) => `<option value="${k}">${e(l)}</option>`).join('')}</select></div><div><label>Carte sintetiche</label><input type="number" name="cards" value="15000" min="2000" max="20000" step="1000"></div><div><label>Colore del cliente</label><input type="text" name="color" value="#0E8F7E" pattern="#[0-9A-Fa-f]{6}"></div></div><div style="margin-top:14px"><button class="btn pri">Crea l'ambiente</button></div></form></div>` : '';
  return layout(c, 'ambienti', 'Ambienti', 'Sandbox', 'Ogni ambiente ha i suoi dati sintetici, le sue regole e le sue persone. I dati si generano in meno di un minuto alla creazione.', `<div class="grid"><div class="card">${rows ? `<table><tr><th>Ambiente</th><th>Stato</th><th>Creato</th></tr>${rows}</table>` : '<p class="muted">Nessun ambiente ancora.</p>'}</div>${create}</div>`);
}

export function buildingPage(c: Ctx) {
  return layout(c, '', c.tenant!.name, 'Preparazione', '', `<div class="card ag-job">${ogMark('xl', 'ragiona')}<div><h2>Sto generando il gemello dell'ambiente</h2><p class="muted">Carte, scontrini di un anno, segnali digitali e di pagamento, gruppi di clienti, modelli addestrati e percorsi del settore. Ci vuole circa un minuto: la pagina si aggiorna da sola.</p><div class="bar build"><i></i></div></div></div>`, '', { refresh: 4 });
}

export function sparkBars(values: number[], w = 560, h = 120, color = '#0E8F7E') {
  const max = Math.max(...values, 1), bw = w / values.length;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" role="img" aria-label="andamento settimanale">${values.map((v, i) => `<rect x="${(i * bw + 1).toFixed(1)}" y="${(h - (v / max) * (h - 4)).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${((v / max) * (h - 4)).toFixed(1)}" rx="2" fill="${i >= 26 ? '#C9D6E6' : color}"/>`).join('')}<line x1="${26 * bw}" x2="${26 * bw}" y1="0" y2="${h}" stroke="#FD6741" stroke-dasharray="3 3"/></svg>`;
}

function reasons(m: Member) { return m.reasons.map((r) => `<span class="chip ${r.sign > 0 ? 'pos' : 'neg'}">${r.sign > 0 ? '+' : '−'} ${e(r.text)}</span>`).join(''); }

export function customersPage(c: Ctx, w: World, q: { group?: string; minRisk?: number; sort?: string }) {
  const g = w.report.clustering.clusters;
  const cards = g.map((x) => `<div class="card"><div class="row"><h3 style="margin:0">${e(x.name)}</h3><span class="spacer"></span><span class="pill off">${pc(x.shareOfCustomers)}</span></div><div class="small muted" style="margin:6px 0">${e(x.traits.join(" · "))}</div><div class="small">Spesa media ${eur(x.avgSpendEur)} · ${dec(x.visitsPerWeek, 1)} visite a settimana · scontrino ${dec(x.avgTicketEur)} €</div><div style="margin-top:6px">${x.topCategories.slice(0, 4).map((t) => `<span class="chip">${e(t.name)}</span>`).join('')}</div></div>`).join('');
  let list = w.members.filter((m) => m.score !== null);
  if (q.group && q.group !== 'tutti') list = list.filter((m) => String(m.groupId) === q.group);
  if (q.minRisk) list = list.filter((m) => (m.risk ?? 0) >= q.minRisk!);
  const key = q.sort === 'effetto' ? (m: Member) => -(m.uplift ?? 0) : q.sort === 'punteggio' ? (m: Member) => -(m.score ?? 0) : (m: Member) => -(m.risk ?? 0);
  list = list.sort((a, b) => key(a) - key(b)).slice(0, 80);
  const rows = list.map((m) => `<tr><td><a href="/t/${e(c.tenant!.id)}/app/${e(m.card)}">${e(m.card)}</a><div class="small muted">${e(m.group)}</div></td><td class="n">${m.score}</td><td class="n">${m.risk}%</td><td class="n">${m.uplift === null ? '—' : `${m.uplift > 0 ? '+' : ''}${m.uplift}`}</td><td class="n">${dec(m.weeklyEur, 0)} €</td><td>${reasons(m)}</td></tr>`).join('');
  const opts = `<option value="tutti">Tutti i gruppi</option>${w.groups.map((x) => `<option value="${x.id}" ${q.group === String(x.id) ? 'selected' : ''}>${e(x.name)}</option>`).join('')}`;
  return layout(c, 'clienti', 'Clienti e gruppi', 'Segmentazione', `${w.groups.length} gruppi trovati dall'algoritmo sui comportamenti di spesa, con un nome che si spiega da solo. Sotto, le carte con il punteggio e i motivi.`,
    `<div class="grid g3">${cards}</div><div class="card" style="margin-top:16px"><form method="get" class="row"><select name="group" style="width:auto">${opts}</select><select name="sort" style="width:auto"><option value="rischio">Ordina per rischio</option><option value="effetto" ${q.sort === 'effetto' ? 'selected' : ''}>per effetto del premio</option><option value="punteggio" ${q.sort === 'punteggio' ? 'selected' : ''}>per punteggio di fedeltà</option></select><input type="number" name="minRisk" placeholder="rischio minimo" value="${q.minRisk ?? ''}" style="width:150px"><button class="btn sm">Filtra</button></form>
<table style="margin-top:10px"><tr><th>Carta</th><th class="n">Punteggio</th><th class="n">Rischio</th><th class="n">Effetto premio (punti)</th><th class="n">Spesa/sett.</th><th>Perché</th></tr>${rows}</table><p class="small muted">Prime 80 carte. Punteggio di fedeltà futura 0–100; rischio di abbandono nelle prossime 18 settimane; effetto del premio = punti percentuali di probabilità di restare in più se riceve un premio.</p></div>`);
}

export function hbars(items: { label: string; value: number; fmt: string; color?: string }[], max: number) {
  return items.map((i) => `<div style="margin:8px 0"><div class="row small"><span>${e(i.label)}</span><span class="spacer"></span><b>${i.fmt}</b></div><div class="bar"><i style="width:${Math.max(2, (i.value / max) * 100).toFixed(1)}%;background:${i.color ?? '#0E8F7E'}"></i></div></div>`).join('');
}

export function modelsPage(c: Ctx, w: World, versions: ModelVersion[], llm = false) {
  const q = w.quality;
  const abl = hbars(q.ablation.map((a, i) => ({ label: i === 0 ? a.label : `+ ${a.label}`, value: a.auc - 0.5, fmt: dec(a.auc) })), 0.25);
  const up = !q.upliftGain.length ? `<tr><td colspan="4" class="small muted">Per stimare l'effetto netto serve una campagna vera del cliente con gruppo di controllo estratto a caso. Finché non c'è, i percorsi scelgono sul rischio e misurano l'effetto con il loro gruppo di controllo.</td></tr>` : q.upliftGain.map((u) => `<tr><td>Primo ${pc(u.share)}</td><td class="n"><b>${u.byUplift}</b></td><td class="n">${u.byScore}</td><td class="n">${u.atRandom}</td></tr>`).join('');
  const top = q.top.map((t) => `<tr><td>Primo ${pc(t.share)} per punteggio</td><td class="n">${pc(t.kept)}</td></tr>`).join('');
  const vs = versions.map((v) => `<tr><td><b>${e(v.id)}</b><div class="small muted">${dt(v.at)} · giorno ${v.simDay} · ${e(v.by)}</div></td><td class="n">${dec(v.auc, 3)}</td><td class="n">${pc(v.top5)}</td><td class="small">${e(v.note)}</td></tr>`).join('');
  const gdo = !w.vertical || w.vertical === 'gdo';
  return layout(c, 'modelli', 'Modelli e previsioni', 'Algoritmi', gdo ? 'Quattro modelli, tutti spiegabili e verificati su carte che non hanno mai visto: il punteggio di fedeltà futura, l\'effetto netto del premio, il tempo all\'abbandono e l\'allarme durante il piano.' : 'Il rischio di abbandono e il tempo all\'abbandono, spiegabili e verificati su persone che il modello non ha mai visto. L\'effetto netto del premio si stima sulla prima campagna vera con gruppo di controllo.',
    `<div class="grid g2"><div class="card"><h2>Ogni fonte di dati in più migliora la previsione</h2><p class="small muted">Capacità di ordinare i clienti (AUC, 0,5 = caso, 1 = perfetto) aggiungendo una fonte alla volta.</p>${abl}</div>
<div class="card"><h2>${gdo ? 'Chi scegliamo mantiene la spesa' : 'Chi scegliamo resta attivo'}</h2><table><tr><th>Selezione</th><th class="n">${gdo ? 'Mantiene la spesa' : 'Resta attivo'}</th></tr><tr><td>Tutte le carte</td><td class="n">${pc(q.base)}</td></tr>${top}</table></div></div>
<div class="grid g2" style="margin-top:16px"><div class="card"><h2>Effetto netto: premiare chi il premio fa restare</h2><p class="small muted">Clienti trattenuti in più ogni 1.000 invitati, misurati su una campagna a estrazione casuale con gruppo di controllo.</p><table><tr><th>Chi si invita</th><th class="n">Per effetto netto</th><th class="n">Per punteggio</th><th class="n">A caso</th></tr>${up}</table></div>
<div class="card"><h2>Tempo all'abbandono e allarme nel piano</h2><p>Indice di concordanza <b>${dec(q.cIndex)}</b>: chi se ne va prima ha quasi sempre un rischio più alto. Il modello stima anche fra quante settimane, così si interviene prima.</p>${gdo ? '<p class="small muted">Durante il premio prima, dopo 4 settimane un secondo modello segnala i piani in ritardo per un promemoria gentile.</p>' : ''}</div></div>
<div class="card" style="margin-top:16px"><div class="row"><h2 style="margin:0">Versioni del modello</h2><span class="spacer"></span>${can(c.user.role, 'marketing') ? btnForm(c, `/t/${c.tenant!.id}/ricalibra`, 'Ricalibra ora', 'btn pri sm') : ''}</div><p class="small muted">Ogni mese gli esiti delle campagne (chi ha mantenuto la spesa, chi no) diventano esempi nuovi. La versione nuova entra in uso solo se non peggiora sulle carte di verifica.</p>${vs ? `<table><tr><th>Versione</th><th class="n">AUC</th><th class="n">Primo 5%</th><th>Nota</th></tr>${vs}</table>` : '<p class="muted">Nessuna ricalibrazione ancora.</p>'}</div><div class="card" style="margin-top:16px"><div class="row"><h2 style="margin:0">Schede dei modelli (AI Act)</h2><span class="spacer"></span><a class="btn sm" href="/t/${e(c.tenant!.id)}/modelli/schede.txt">Scarica le schede</a></div><p class="small muted">Per ogni modello: a cosa serve, cosa legge e cosa no, quanto funziona, i limiti, chi lo controlla. Selezione su dati di spesa per proporre offerte: rischio limitato, nessuna decisione su credito o servizi essenziali.</p>${modelCards(w, versions, { llm }).map((m: ModelCard) => `<details class="mcard"><summary><b>${e(m.name)}</b><span class="small muted"> · ${e(m.purpose)}</span></summary><table><tr><td>Decisione supportata</td><td>${e(m.decision)}</td></tr><tr><td>Dati in ingresso</td><td><ul>${m.inputs.map((x) => `<li>${e(x)}</li>`).join('')}</ul></td></tr><tr><td>Dati esclusi</td><td>${e(m.notUsed)}</td></tr><tr><td>Risultato</td><td>${e(m.output)}</td></tr><tr><td>Qualità misurata</td><td><ul>${m.quality.map((x) => `<li>${e(x)}</li>`).join('')}</ul></td></tr><tr><td>Limiti noti</td><td><ul>${m.limits.map((x) => `<li>${e(x)}</li>`).join('')}</ul></td></tr><tr><td>Supervisione umana</td><td>${e(m.oversight)}</td></tr><tr><td>Classificazione</td><td>${e(m.risk)}</td></tr><tr><td>Versione</td><td>${e(m.version)}</td></tr><tr><td>Responsabile</td><td>${e(m.owner)}</td></tr></table></details>`).join('')}</div>`);
}

export function channelsPage(c: Ctx, cfg: ChannelConfig, recips: Recipient[], members: Member[], domain?: DomainCheck, deliveries: Record<string, string>[] = [], codeShown?: string) {
  const st = channelStatus(cfg);
  const chRows = (Object.keys(st) as ChannelId[]).map((k) => `<tr><td>${CHANNEL_LABEL[k]}</td><td>${st[k].live ? '<span class="pill live">attivo</span>' : '<span class="pill off">simulazione</span>'}</td><td class="small muted">${e(st[k].note)}</td></tr>`).join('');
  const canEdit = can(c.user.role, 'marketing');
  const rc = recips.map((r) => {
    const v = Object.keys(r.verified);
    const waiting = pendingCodes(r);
    const codeBtns = (['email', 'sms', 'whatsapp'] as const).filter((ch) => (ch === 'email' ? r.email : r.phone) && !r.verified[ch]).map((ch) => btnForm(c, `/t/${c.tenant!.id}/destinatari/${r.id}/codice`, `Invia codice ${CHANNEL_LABEL[ch]}`, 'btn sm', `<input type="hidden" name="channel" value="${ch}">`)).join(' ');
    return `<tr><td><b>${e(r.name)}</b><div class="small muted">${r.email ? e(maskEmail(r.email)) : ''} ${r.phone ? e(maskPhone(r.phone)) : ''}</div></td><td class="small">${v.length ? v.map((x) => `<span class="pill">${CHANNEL_LABEL[x as ChannelId]}</span>`).join(' ') : '<span class="pill warn">da confermare</span>'}${r.unsubscribed ? ' <span class="pill off">disiscritto</span>' : ''}</td><td class="small">${r.receiveAll ? 'tutte le campagne' : r.card ? `come la carta ${e(r.card)}` : '—'}</td><td>${canEdit ? `${codeBtns}${waiting.length ? `<form class="row" method="post" action="/t/${e(c.tenant!.id)}/destinatari/${e(r.id)}/conferma" style="margin-top:6px">${csrf(c)}<input type="text" name="code" placeholder="codice" style="width:110px" inputmode="numeric" autocomplete="one-time-code"><button class="btn sm pri">Conferma</button></form><div class="small muted" style="margin-top:4px">${waiting.map(([ch, p]) => p.expires < Date.now() ? `${CHANNEL_LABEL[ch]}: codice scaduto, chiedine uno nuovo` : p.tries >= 5 ? `${CHANNEL_LABEL[ch]}: troppi tentativi, chiedi un nuovo codice` : `${CHANNEL_LABEL[ch]}: codice in attesa fino alle ${new Date(p.expires).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' })}`).join(' · ')}. Vale l'ultimo codice ricevuto su ciascun canale.</div>` : ''} ${btnForm(c, `/t/${c.tenant!.id}/destinatari/${r.id}/rimuovi`, 'Rimuovi', 'btn sm danger')}` : ''}</td></tr>`;
  }).join('');
  const cardOpts = members.filter((m) => m.score !== null).slice(0, 300).map((m) => `<option value="${e(m.card)}">${e(m.card)} · ${e(m.group)}</option>`).join('');
  const dom = domain ? `<table><tr><th>Controllo</th><th>Esito</th><th>Dettaglio</th><th>Come sistemarlo</th></tr>${domain.checks.map((x) => `<tr><td>${x.name}</td><td>${x.ok === null ? '<span class="pill off">—</span>' : x.ok ? '<span class="pill">ok</span>' : x.advice ? '<span class="pill off">consigliato</span>' : '<span class="pill warn">da fare</span>'}</td><td class="small">${e(x.detail)}</td><td class="small muted">${e(x.fix)}</td></tr>`).join('')}</table>` : '<p class="small muted">Inserisci il dominio da cui partono le email per controllare SPF, DKIM e DMARC.</p>';
  const dl = deliveries.slice(-10).reverse().map((d) => `<tr><td class="small">${dt(d.at)}</td><td>${e(d.channel ?? '')}</td><td>${e(d.status ?? '')}</td></tr>`).join('');
  return layout(c, 'canali', 'Canali e recapito', 'Invii reali', 'I messaggi reali partono solo verso i destinatari di prova che hanno confermato con un codice. Le carte sintetiche non ricevono mai nulla.',
    `${codeShown ? `<div class="flash ok">Canale in simulazione: il codice che sarebbe partito è <b>${e(codeShown)}</b>.</div>` : ''}<div class="grid g2"><div class="card"><h2>Canali</h2><table>${chRows}</table><p class="small muted">Le chiavi dei fornitori stanno nelle variabili d'ambiente del server, mai nella sandbox.</p></div>
<div class="card"><h2>Dominio di invio delle email</h2><form method="get" class="row">${''}<input type="text" name="domain" placeholder="mail.esempio.it" value="${e(domain?.domain ?? cfg.mailFrom?.split('@')[1] ?? '')}" style="flex:1"><button class="btn sm">Controlla</button></form><div style="margin-top:10px">${dom}</div></div></div>
<div class="grid g2" style="margin-top:16px"><div class="card"><h2>Regole per non finire nello spam</h2>${['Dominio di invio dedicato, autenticato con SPF, DKIM e DMARC.', 'Disiscrizione con un clic in ogni email, rispettata subito.', 'Solo chi ha confermato (doppia conferma) e lista pulita: niente indirizzi che rimbalzano.', 'Segnalazioni come spam sotto lo 0,3%: oltre, si ferma tutto.', 'Volumi che crescono gradualmente nelle prime settimane.'].map((s, i) => `<div class="step"><span class="n">${i + 1}</span><span>${s}</span></div>`).join('')}</div>
<div class="card"><h2>Riscaldamento del dominio</h2><p class="small muted">Massimo di email al giorno nelle prime settimane, da raddoppiare solo se rimbalzi e segnalazioni restano bassi.</p>${hbars(WARMUP.map((v, i) => ({ label: `Giorno ${i * 3 + 1}–${i * 3 + 3}`, value: v, fmt: n(v) })), WARMUP.at(-1)!)}</div></div>
<div class="card" style="margin-top:16px"><h2>Destinatari di prova</h2>${rc ? `<table><tr><th>Persona</th><th>Canali confermati</th><th>Riceve</th><th></th></tr>${rc}</table>` : '<p class="muted">Nessun destinatario ancora.</p>'}
${canEdit ? `<form method="post" action="/t/${e(c.tenant!.id)}/destinatari" style="margin-top:14px">${csrf(c)}<div class="grid g4"><div><label>Nome</label><input type="text" name="name" required></div><div><label>Email</label><input type="email" name="email"></div><div><label>Cellulare (SMS e WhatsApp)</label><input type="tel" name="phone" placeholder="+39 333 1234567"></div><div><label>Riceve</label><select name="mode"><option value="all">tutte le campagne</option>${cardOpts ? `<optgroup label="come una carta">${cardOpts}</optgroup>` : ''}</select></div></div><p class="small muted">Per WhatsApp in prova, il destinatario scrive prima il messaggio di adesione al numero della sandbox di Twilio${cfg.whatsappJoinCode ? `: <code>join ${e(cfg.whatsappJoinCode)}</code>` : ''}.</p><button class="btn pri">Aggiungi e poi conferma con un codice</button></form>` : ''}</div>
${dl ? `<div class="card" style="margin-top:16px"><h2>Ultimi esiti dai fornitori</h2><table>${dl}</table></div>` : ''}`);
}

export interface PrefView { channels: ChannelId[]; marketing: boolean; profiling: boolean; pending: ChannelId[] }
export function appPage(c: Ctx, m: Member | undefined, inbox: InboxItem[], wallet: CardWallet, members: Member[], why?: ReturnType<Engine['explain']>, prefs?: PrefView, friends: ReturnType<Engine['referralsOf']> = []) {
  const t = c.tenant!;
  const pick = `<form method="get" action="/t/${e(t.id)}/app" class="row"><select name="card" style="width:auto">${members.filter((x) => x.score !== null).slice(0, 200).map((x) => `<option value="${e(x.card)}" ${m && x.card === m.card ? 'selected' : ''}>${e(x.card)} · ${e(x.group)}</option>`).join('')}</select><button class="btn sm">Apri</button></form>`;
  if (!m) return layout(c, 'app', 'App del cliente', 'Vista del titolare della carta', 'Come vede i messaggi e i premi chi ha la carta.', `<div class="card">${pick}</div>`);
  const plan = wallet.plan ? `<div class="sec"><div class="tag">Premio prima</div><div style="font-size:22px;font-weight:300;color:${e(t.color)}">${eur(wallet.plan.eur)} <span class="small muted">già nel wallet</span></div><div class="bar" style="margin:8px 0"><i style="width:${Math.round((wallet.plan.spentEur / wallet.plan.targetEur) * 100)}%;background:${e(t.color)}"></i></div><div class="small muted">Maturato ${eur(wallet.plan.spentEur)} di ${eur(wallet.plan.targetEur)} di spesa, facendo la spesa come sempre.</div></div>` : '';
  const msgs = inbox.length ? inbox.map((i) => `<div class="msg"><div class="tag">${CHANNEL_LABEL[i.channel]} · ${e(i.at.slice(0, 10))}${i.real ? ' · inviato davvero' : ''}</div><div class="t">${e(i.title)}</div><div class="small">${e(i.body)}</div><div style="margin-top:6px"><span class="btn sm" style="background:${e(t.color)};color:#fff;border-color:${e(t.color)}">${e(i.cta)}</span></div></div>`).join('') : '<p class="small muted">Nessun messaggio ancora in questa vista. Le decisioni del motore per questa carta sono a destra.</p>';
  const tip = `<div class="sec"><div class="tag">Lo sapevi</div><div class="small">Mettere da parte 5 € a settimana fa 260 € in un anno. Con il salvadanaio del wallet lo fai in automatico a ogni spesa.</div></div>`;
  const phone = `<div class="phone"><div class="bar0" style="background:${e(t.color)}"><div class="small" style="opacity:.8">${e(t.name)}</div><div style="font-size:20px;font-weight:700">Ciao!</div><div class="small" style="opacity:.85">Carta ${e(m.card)}</div></div>
<div class="sec"><div class="row"><div><div class="tag">Punti</div><div style="font-size:22px;font-weight:300">${n(wallet.points)}</div></div><span class="spacer"></span><div><div class="tag">Buoni</div><div style="font-size:22px;font-weight:300">${wallet.vouchers.length}</div></div></div>${wallet.vouchers.slice(0, 2).map((v) => `<div class="small">${eur(v.eur)} · ${e(v.label)} · fino al ${e(v.until)}</div>`).join('')}</div>${plan}<div class="sec"><div class="tag">Messaggi</div>${msgs}</div>${tip}${prefs ? prefBox(c, m.card, prefs) : ''}</div>`;
  const side = `<div class="card"><h2>La carta vista dai modelli</h2><table><tr><td>Gruppo</td><td><b>${e(m.group)}</b></td></tr><tr><td>Punteggio di fedeltà</td><td><b>${m.score ?? '—'}</b></td></tr><tr><td>Rischio di abbandono</td><td><b>${m.risk ?? '—'}%</b>${m.riskWeeks !== null ? ` in circa ${m.riskWeeks} settimane` : ''}</td></tr><tr><td>Effetto di un premio</td><td><b>${m.uplift !== null && m.uplift > 0 ? '+' : ''}${m.uplift ?? '—'} punti</b></td></tr><tr><td>Consensi</td><td class="small">${(prefs ?? m.consents).marketing ? 'marketing' : 'niente marketing'}, ${(prefs ?? m.consents).profiling ? 'profilazione' : 'niente profilazione'}; ${(prefs ?? m.consents).channels.map((x) => CHANNEL_LABEL[x]).join(', ') || 'nessun canale'}${prefs?.pending.length ? ` (da confermare: ${prefs.pending.map((x) => CHANNEL_LABEL[x]).join(', ')})` : ''}</td></tr></table><div style="margin-top:8px">${reasons(m)}</div>
${can(c.user.role, 'marketing') ? `<div style="margin-top:14px" class="row">${btnForm(c, `/t/${t.id}/app/${m.card}/spesa`, 'Simula una spesa da 40 €', 'btn')}${btnForm(c, `/t/${t.id}/app/${m.card}/invita`, 'Simula un amico invitato', 'btn')}<a class="btn" href="/t/${e(t.id)}/persona/${e(m.card)}">Tutte le decisioni</a></div>` : ''}</div>
${friends.length ? `<div class="card" style="margin-top:16px"><h2>Amici invitati</h2><table>${friends.map((f) => `<tr><td><b>${e(f.friend)}</b><div class="small muted">${dt(new Date(f.at).toISOString())}</div></td><td>${f.state === 'premiato' ? '<span class="pill live">premiati entrambi</span>' : f.state === 'in attesa' ? '<span class="pill off">in attesa della prima spesa</span>' : `<span class="pill warn">${e(f.state)}</span>`}</td><td>${f.state === 'in attesa' && can(c.user.role, 'marketing') ? btnForm(c, `/t/${t.id}/app/${m.card}/spesa-amico/${f.friend}`, 'Simula la prima spesa da 30 €', 'btn sm') : ''}</td></tr>`).join('')}</table></div>` : ''}${why ? `<div class="card" style="margin-top:16px"><h2>Ultime decisioni del motore</h2>${why.decisions.slice(0, 6).map((d) => `<div style="margin:8px 0"><div class="small muted">${dt(d.at)}${d.journey ? ` · ${e(d.journey)}` : ''}</div><b>${e(d.outcome)}</b>${d.reasons.length ? `<div class="small">${d.reasons.map((r) => e(r)).join(' · ')}</div>` : ''}</div>`).join('') || '<p class="small muted">Nessuna decisione ancora per questa carta.</p>'}</div>` : ''}`;
  return layout(c, 'app', 'App del cliente', 'Vista del titolare della carta', 'Come arrivano i messaggi e i premi a chi ha la carta. I dati della carta sono sintetici.', `<div class="card" style="margin-bottom:16px">${pick}</div><div class="grid g2"><div>${phone}</div><div>${side}</div></div>`);
}

/** The card holder's preference centre, inside the app: channels, marketing, profiling; new channels wait for confirmation. */
function prefBox(c: Ctx, card: string, p: PrefView): string {
  const t = c.tenant!, act = `/t/${e(t.id)}/app/${e(card)}`;
  const chans = (['inapp', 'push', 'email', 'sms', 'whatsapp'] as ChannelId[]).map((ch) => `<label class="pref"><input type="checkbox" name="ch_${ch}" ${p.channels.includes(ch) || p.pending.includes(ch) ? 'checked' : ''} ${c.user.role === 'viewer' ? 'disabled' : ''}><span>${CHANNEL_LABEL[ch]}${p.pending.includes(ch) ? ' <em>da confermare</em>' : ''}</span></label>`).join('');
  const waiting = p.pending.map((ch) => `<div class="pref-wait small">Abbiamo scritto su ${CHANNEL_LABEL[ch]}: vale solo dopo la conferma. ${c.user.role === 'viewer' ? '' : btnForm(c, `${act}/conferma/${ch}`, 'Simula la conferma', 'btn sm')}</div>`).join('');
  return `<div class="sec"><div class="tag">Le mie preferenze</div><form method="post" action="${act}/preferenze">${csrf(c)}<div class="small muted" style="margin:4px 0 6px">Dove vuoi ricevere i nostri messaggi</div>${chans}
<label class="pref"><input type="checkbox" name="marketing" ${p.marketing ? 'checked' : ''} ${c.user.role === 'viewer' ? 'disabled' : ''}><span>Offerte e novità</span></label><label class="pref"><input type="checkbox" name="profiling" ${p.profiling ? 'checked' : ''} ${c.user.role === 'viewer' ? 'disabled' : ''}><span>Proposte su misura dalle mie spese</span></label>
${c.user.role === 'viewer' ? '' : '<button class="btn sm pri" style="margin-top:8px">Salva</button>'}</form>${waiting}</div>`;
}

export function usersPage(c: Ctx, users: User[], inviteLink?: string) {
  const rows = users.map((u) => `<tr><td><b>${e(u.name)}</b><div class="small muted">${e(u.email)}</div></td><td>${e(ROLE_LABEL[u.role])}</td><td>${u.active ? '<span class="pill">attivo</span>' : '<span class="pill off">sospeso</span>'}</td></tr>`).join('');
  const roles = (['marketing', 'viewer', 'owner', ...(c.user.role === 'admin' ? ['admin'] : [])] as Role[]).map((r) => `<option value="${r}">${ROLE_LABEL[r]}</option>`).join('');
  return layout(c, 'utenti', 'Persone e accessi', 'Accessi', 'Chi può entrare in questo ambiente, con quale ruolo. Gli inviti valgono 72 ore.',
    `${inviteLink ? `<div class="flash ok">Invito creato. Link da mandare alla persona (vale 72 ore): <code>${e(inviteLink)}</code></div>` : ''}<div class="grid g2"><div class="card"><table><tr><th>Persona</th><th>Ruolo</th><th>Stato</th></tr>${rows}</table></div>
<div class="card"><h2>Invita una persona</h2><form method="post" action="/t/${e(c.tenant!.id)}/utenti">${csrf(c)}<label>Nome</label><input type="text" name="name" required><label>Email di lavoro</label><input type="email" name="email" required><label>Ruolo</label><select name="role">${roles}</select><div style="margin-top:14px"><button class="btn pri">Crea l'invito</button></div></form><p class="small muted">Sola lettura: vede tutto e non cambia nulla. Marketing: scrive contenuti, cambia e lancia i percorsi, approva i contenuti scritti da altri, gestisce i destinatari di prova. Responsabile: in più invita le persone.</p></div></div>`);
}

export function auditPage(c: Ctx, log: AuditEntry[]) {
  return layout(c, 'registro', 'Registro attività', 'Tracciabilità', 'Ogni modifica e ogni esecuzione, con chi l\'ha fatta.',
    `<div class="card"><table><tr><th>Quando</th><th>Chi</th><th>Cosa</th><th>Dettaglio</th></tr>${log.map((a) => `<tr><td class="small">${dt(a.at)}</td><td class="small">${e(a.by)}</td><td>${e(a.action)}</td><td class="small">${e(a.detail)}</td></tr>`).join('')}</table></div>`);
}

export function messagePage(title: string, text: string) {
  return page(title, `<div class="login"><div class="login-hero"><img class="login-logo" src="/static/brand/onegroove-platform-neg.png" alt="OneGroove Platform"></div><div class="card"><h1 style="font-size:22px">${e(title)}</h1><p>${e(text)}</p></div></div>`);
}

type ShowRow = { site: import('./showcase.ts').Site; media?: import('./experience.ts').MediaMeta[]; counters?: { completed: number; people: number }; links: { link: import('./showcase.ts').SiteLink; sum: ReturnType<typeof import('./showcase.ts').summary>; xp?: ReturnType<typeof import('./experience.ts').journeyLine> }[] };
const mins = (ms: number) => ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60_000)} min`;
const when = (t?: number) => t ? new Date(t).toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
export function showcasePage(c: Ctx, rows: ShowRow[], baseUrl: string) {
  const linkRow = (r: ShowRow, x: ShowRow['links'][number]) => {
    const u = `${baseUrl}/p/${r.site.slug}/?k=${x.link.token}`, s = x.sum;
    const top = Object.entries(s.sections).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, ms]) => `<span class="chip">${e(s.labels[k] ?? k)} · ${mins(ms)}</span>`).join('');
    const vids = Object.entries(s.videos).map(([k, v]) => `<span class="chip pos">${e(k)} · ${v.play}×${v.end ? ` · finito ${v.end}×` : ''}</span>`).join('');
    const clk = Object.entries(s.clicks).map(([k, c]) => `<span class="chip">${e(k.startsWith('pdf') ? 'PDF scaricato' : k)} · ${c}×</span>`).join('');
    return `<tr><td style="min-width:320px"><b>${e(x.link.label)}</b>${x.link.revoked ? ' <span class="pill off">revocato</span>' : `<div class="row" style="margin-top:6px;gap:6px;flex-wrap:nowrap"><input type="text" readonly id="l_${e(x.link.token)}" value="${e(u)}" style="font-size:12px;min-width:0"><button type="button" class="btn pri" data-copy="#l_${e(x.link.token)}">Copia</button></div>`}</td><td>${n(s.opens)}<div class="small muted">${n(s.sessions)} ${s.sessions === 1 ? 'visita' : 'visite'}</div></td><td class="small">${when(s.firstAt)}<div class="muted">ultima ${when(s.lastAt)}</div></td><td class="small">${s.totalMs ? `<b>${mins(s.totalMs)}</b> di lettura` : '<span class="muted">non ancora aperto</span>'}<div style="margin-top:4px">${top}${vids}${clk}</div>${x.xp ? `<div style="margin-top:6px"><span class="chip ${x.xp.complete ? 'pos' : ''}">${x.xp.complete ? 'Percorso completato' : x.xp.minimal ? 'Tracciamento minimo' : `${n(x.xp.done)} ${x.xp.done === 1 ? 'tappa completata' : 'tappe completate'}`}</span>${x.xp.moment ? `<span class="chip">momento: ${e(x.xp.moment)}</span>` : ''}${x.xp.wa ? '<span class="chip">WhatsApp</span>' : ''}${x.xp.push ? '<span class="chip">notifiche</span>' : ''}<span class="small muted"> · ${when(Date.parse(x.xp.updatedAt))}</span></div>` : ''}</td><td>${x.link.revoked ? '' : `<a class="btn pri" href="/presentazioni/link/${e(x.link.token)}/email">Prepara l'email</a> <form class="inline" method="post" action="/presentazioni/link/${e(x.link.token)}/revoca">${csrf(c)}<button class="btn">Revoca</button></form>`}</td></tr>`;
  };
  const cards = rows.map((r) => `<div class="card"${r.site.deletedAt ? ' style="opacity:.75"' : ''}><div class="row"><h2 style="margin:0">${e(r.site.title)}</h2><span class="spacer"></span>${r.site.deletedAt ? `<span class="pill off">eliminata il ${e(r.site.deletedAt.slice(0, 10))}</span>` : `<span class="pill off">${r.site.files.length} file · ${(r.site.bytes / 1048576).toFixed(1).replace('.', ',')} MB</span>`}</div><p class="small muted">Indirizzo /p/${e(r.site.slug)}/ · caricata il ${e(r.site.createdAt.slice(0, 10))} da ${e(r.site.by)}. Si apre solo con un link personale.</p>
${r.counters && (r.counters.completed || r.media?.length) ? `<p class="small"><b>${n(r.counters.completed)} di ${n(r.counters.people)}</b> percorsi completati${r.media?.length ? ` · ${r.media.length} file multimediali (${(r.media.reduce((a, m) => a + m.size, 0) / 1048576).toFixed(0)} MB)` : ''}</p>` : ''}${r.links.length ? `<table><tr><th>Link per</th><th>Aperture</th><th>Quando</th><th>Che cosa ha letto e guardato</th><th></th></tr>${r.links.map((x) => linkRow(r, x)).join('')}</table>` : '<p class="muted">Nessun link ancora.</p>'}
${r.site.deletedAt ? '' : `<form method="post" action="/presentazioni/${e(r.site.slug)}/link" class="row" style="margin-top:12px">${csrf(c)}<textarea name="label" required rows="2" placeholder="Per chi è il link: un nome, oppure un nome per riga per crearne molti" style="max-width:420px;width:100%"></textarea><button class="btn pri">Crea i link personali</button>${r.links.length ? `<a class="btn" href="/presentazioni/${e(r.site.slug)}/link.csv">Scarica l'elenco dei link</a>` : ''}</form>`}
${r.site.deletedAt ? '' : `<details style="margin-top:14px"><summary class="small muted" style="cursor:pointer">Aggiungi video e audio lunghi</summary><form method="post" action="/presentazioni/${e(r.site.slug)}/media" enctype="multipart/form-data" class="row" style="margin-top:10px">${csrf(c)}<input type="file" name="media" accept=".zip,.mp4,.webm,.mp3,.m4a,.jpg,.png,.webp" required><button class="btn pri">Carica</button></form><p class="small muted">Un file o uno zip fino a 60 MB per volta. Il sito li trova in media/nome-del-file e li riceve un pezzo alla volta.</p></details>`}<details style="margin-top:14px"><summary class="small muted" style="cursor:pointer">Elimina questa presentazione</summary><form method="post" action="/presentazioni/${e(r.site.slug)}/elimina" style="margin-top:10px">${csrf(c)}<p class="small">${r.site.deletedAt ? 'I file sono già stati eliminati e i link revocati. Puoi cancellare anche le visite registrate.' : 'Elimina il sito e i suoi file e revoca tutti i link: nessuno potrà più aprirlo. Per ripubblicarla, ricaricala con lo stesso indirizzo.'}</p><label class="row small" style="gap:8px;margin-top:6px"><input type="checkbox" name="visite" ${r.site.deletedAt ? 'checked' : ''}> Cancella anche i link e le visite registrate (non si possono recuperare)</label><label class="row small" style="gap:8px;margin-top:6px"><input type="checkbox" name="conferma" required> Confermo l'eliminazione</label><button class="btn" style="margin-top:10px;color:#b42318">Elimina</button></form></details></div>`).join('');
  const up = `<div class="card"><h2>Carica una presentazione</h2><p class="small muted">Uno zip con index.html e i suoi file (immagini, video). Se esiste già con lo stesso indirizzo, viene sostituita e i link restano validi. Il sito deve dire a chi lo apre che cosa viene registrato.</p>
<form method="post" action="/presentazioni" enctype="multipart/form-data">${csrf(c)}<div class="grid g3"><div><label>Titolo</label><input type="text" name="title" required></div><div><label>Indirizzo breve</label><input type="text" name="slug" placeholder="proposta-cliente"></div><div><label>Zip del sito</label><input type="file" name="zip" accept=".zip" required></div></div><div style="margin-top:14px"><button class="btn pri">Carica</button></div></form></div>`;
  return layout(c, 'presentazioni', 'Presentazioni', 'Proposte navigabili', 'Un sito per ogni proposta, aperto con un link personale: vedi quando viene aperto, quali capitoli vengono letti e per quanto, quali video vengono guardati. Niente cookie di tracciamento, nessun dato a terzi, nessun indirizzo IP salvato.', `<div class="grid">${cards}${up}</div><script src="/static/copy.js" defer></script>`);
}

export function followUpPage(c: Ctx, who: string, d: { subject: string; body: string }) {
  const mail = `mailto:?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(d.body)}`;
  return layout(c, 'presentazioni', `Email di follow-up per ${who}`, 'Presentazioni', 'Una bozza costruita sulla visita: suggerisce da dove ripartire, senza citare tempi o conteggi. Rileggila, cambiala e inviala tu dalla tua casella: da qui non parte nulla. Sostituisci le date tra parentesi quadre.', `<div class="card"><label>Oggetto</label><input type="text" value="${e(d.subject)}" readonly><label style="margin-top:12px">Testo</label><textarea rows="18" style="width:100%;font:inherit;line-height:1.5" readonly>${e(d.body)}</textarea><div class="row" style="margin-top:14px"><a class="btn pri" href="${e(mail)}">Apri nel programma di posta</a><a class="btn" href="/presentazioni">Torna alle presentazioni</a></div></div>`);
}
