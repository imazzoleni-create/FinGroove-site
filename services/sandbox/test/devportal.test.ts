import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { MemoryStore } from '../src/store.ts';
import { Auth } from '../src/auth.ts';
import { createSandbox } from '../src/server.ts';
import * as DP from '../src/devportal.ts';

const PW = `Pw${randomBytes(8).toString('hex')}9`;
const ROOT = join(import.meta.dirname, '..', '..', '..');
const good = { name: 'Giulia Verdi', email: 'Giulia.Verdi@Azienda.it', company: 'Azienda Spa', jobRole: 'CTO', interest: 'api', reason: 'Vorremmo integrare il wallet nella nostra app per un programma fedeltà.', consent: 'si', source: 'sito' };

describe('FinGroove Developers · accesso su richiesta (ADR-057)', () => {
  it('modulo: campi obbligatori, email normalizzata, campo nascosto per i bot', () => {
    const r = DP.readRequest(good);
    assert.ok('input' in r); assert.equal(r.input.email, 'giulia.verdi@azienda.it'); assert.equal(r.input.interest, 'api');
    const bad = DP.readRequest({ ...good, email: 'no', reason: 'corto', consent: '' });
    assert.ok('problems' in bad); assert.equal(bad.problems.length, 3);
    assert.ok('bot' in DP.readRequest({ ...good, website: 'http://spam' }));
    assert.ok('problems' in DP.readRequest({ ...good, interest: 'altro' }));
  });

  it('archivio: una sola richiesta in attesa per email, decisione una volta sola, cancellazione', async () => {
    const s = new MemoryStore(), admin = await new Auth(s).createUser({ email: 'a@fingroove.it', name: 'A', role: 'admin', tenants: [], password: PW });
    const r = DP.readRequest(good); assert.ok('input' in r);
    const a = await DP.saveRequest(s, r.input), b = await DP.saveRequest(s, { ...r.input, reason: 'Seconda versione della richiesta, più dettagliata.' });
    assert.equal(a.id, b.id); assert.equal((await DP.requests(s)).length, 1);
    const d = await DP.decide(s, a.id, 'rifiutata', admin, 'fuori target');
    assert.equal(d.status, 'rifiutata'); assert.equal(d.decidedBy, 'a@fingroove.it');
    await assert.rejects(DP.decide(s, a.id, 'approvata', admin), /già rifiutata/);
    await DP.eraseRequest(s, a.id); assert.equal((await DP.requests(s)).length, 0);
  });

  it('riferimento API: allineato al contratto OpenAPI, senza nomi di cliente né numeri di decisione interni', () => {
    const yaml = readFileSync(join(ROOT, 'docs/02-architettura/openapi.yaml'), 'utf8');
    const paths = yaml.split('\n').filter((l) => /^ {2}\/\S*:\s*$/.test(l)).length;
    const ref = JSON.parse(readFileSync(join(ROOT, 'services/sandbox/public/api-reference.json'), 'utf8')) as DP.ApiReference;
    assert.equal(ref.paths, paths, 'rigenera con: python3 tools/devportal/genera-api-reference.py');
    assert.ok(ref.operations.length >= paths);
    const text = JSON.stringify(ref);
    assert.doesNotMatch(text, /\b(mypass|valleepay|gulliver|castelfranco|immergas|michelin|jakala|jnext)\b/i);
    assert.doesNotMatch(text, /ADR-\d+/);
    const groups = DP.grouped(ref);
    assert.equal(groups[0]!.label, 'Wallet');
    assert.equal(groups.reduce((n, g) => n + g.ops.length, 0), ref.operations.length);
  });

  it('server: richiesta pubblica, approvazione con invito, area riservata solo dopo l\'accesso', async () => {
    const store = new MemoryStore(), auth = new Auth(store);
    await auth.createUser({ email: 'admin@fingroove.it', name: 'Admin', role: 'admin', tenants: [], password: PW });
    const { server, app } = await createSandbox({ store, cfg: { baseUrl: 'http://127.0.0.1' }, secureCookies: false, autoBuild: false });
    const admin = (await auth.byEmail('admin@fingroove.it'))!;
    const t = await app.createTenant(admin, { name: 'Developers', cards: 500, vertical: 'gdo' });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const post = (path: string, data: Record<string, string>, cookie = '') => fetch(`${base}${path}`, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/x-www-form-urlencoded', cookie }, body: new URLSearchParams(data).toString() });
    const login = async (email: string, password: string) => { const r = await post('/login', { email, password }); return r.headers.get('set-cookie')!.split(';')[0]!; };
    const csrfOf = (html: string) => /name="_csrf" value="([^"]+)"/.exec(html)![1]!;
    try {
      const form = await fetch(`${base}/accesso?da=sito`);
      assert.equal(form.status, 200); const fh = await form.text();
      assert.match(fh, /Richiedi l'accesso/); assert.match(fh, /name="source" value="sito"/); assert.match(fh, /fingroove\.png/);
      // The two doors of the site pre-select the interest and change the opening words.
      const dev = await (await fetch(`${base}/accesso?da=sito-dev&uso=api`)).text();
      assert.match(dev, /per chi integra/); assert.match(dev, /value="api" checked/); assert.match(dev, /value="sito-dev"/);
      const demo = await (await fetch(`${base}/accesso?da=sito-demo&uso=demo`)).text();
      assert.match(demo, /da provare con mano/); assert.match(demo, /value="demo" checked/); assert.match(demo, /30 minuti/);
      assert.doesNotMatch(await (await fetch(`${base}/accesso?uso=altro`)).text(), / checked/);
      assert.equal((await post('/accesso', { ...good, reason: 'corto' })).status, 400);
      const ok = await post('/accesso', good); assert.equal(ok.status, 200); assert.match(await ok.text(), /Grazie, Giulia/);
      assert.equal((await fetch(`${base}/sviluppatori`, { redirect: 'manual' })).status, 303, 'portale riservato');
      assert.equal((await fetch(`${base}/richieste`, { redirect: 'manual' })).status, 303);

      const ck = await login('admin@fingroove.it', PW);
      const list = await (await fetch(`${base}/richieste`, { headers: { cookie: ck } })).text();
      assert.match(list, /giulia\.verdi@azienda\.it/); assert.match(list, /1 in attesa/);
      const id = (await DP.requests(store))[0]!.id;
      const ap = await post(`/richieste/${id}/approva`, { _csrf: csrfOf(list), tenant: t.id, role: 'marketing' }, ck);
      assert.equal(ap.status, 200); const aph = await ap.text();
      const link = /value="(http:\/\/127\.0\.0\.1\/invito\/[\w-]+)"/.exec(aph)![1]!;
      assert.match(aph, /mailto:giulia\.verdi%40azienda\.it/);
      assert.equal((await DP.request(store, id))!.status, 'approvata');

      // The invited person sets the password and reaches the portal and the API reference.
      const inv = new URL(link).pathname;
      assert.equal((await post(inv, { password: PW })).status, 200);
      const gl = await post('/login', { email: 'giulia.verdi@azienda.it', password: PW });
      assert.equal(gl.headers.get('location'), '/?entrata=1');
      const gck = gl.headers.get('set-cookie')!.split(';')[0]!;
      // Asked for the API: right after signing in, the reference; the «Sandbox» link still opens the environments.
      assert.equal((await fetch(`${base}/?entrata=1`, { headers: { cookie: gck }, redirect: 'manual' })).headers.get('location'), '/sviluppatori');
      assert.notEqual((await fetch(`${base}/`, { headers: { cookie: gck }, redirect: 'manual' })).headers.get('location'), '/sviluppatori');
      const home = await (await fetch(`${base}/sviluppatori`, { headers: { cookie: gck } })).text();
      assert.match(home, /Integrare o provare/); assert.match(home, /Developers/);
      const api = await (await fetch(`${base}/sviluppatori/api?q=wallets`, { headers: { cookie: gck } })).text();
      assert.match(api, /\/v1\/wallets/); assert.match(api, /Idempotency-Key/);
      const js = await fetch(`${base}/sviluppatori/openapi.json`, { headers: { cookie: gck } });
      assert.equal(js.status, 200); assert.ok(((await js.json()) as DP.ApiReference).operations.length > 100);
      assert.equal((await fetch(`${base}/richieste`, { headers: { cookie: gck }, redirect: 'manual' })).status, 403, 'solo amministratori');
    } finally { server.close(); }
  });
});
