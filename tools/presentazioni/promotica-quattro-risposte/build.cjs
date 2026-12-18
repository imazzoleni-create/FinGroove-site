// LoyalPay · le quattro risposte di FinGroove per Promotica · v1.1 · 18/12/2026 (aggiunta la purpose in chiusura)
// Numbers from services/retail-analytics/src/premio-anticipato.ts (ADR-060), synthetic data, averages of four sets.
const pptxgen = require('pptxgenjs');
const path = require('node:path');
const OUT = process.argv[2] || 'deck.pptx';

const applyTheme = process.env.PPTX_SKILL ? require(process.env.PPTX_SKILL + '/scripts/apply_theme.js').applyTheme : async () => {};
const I = (f) => path.join(__dirname, '..', 'loyalpay-v6', 'img', f);
const LOGO = I('fingroove.png');
const C = { bg: '0B1020', card: '151B2E', card2: '1B2238', line: '2A3350', ink: 'F5F3EE', sub: 'A7AFC2', dim: '6E7891', amber: 'F7B733', orange: 'FC7A3C', teal: '2EC4B6', coral: 'FD6741' };
const THEME = { name: 'FinGroove 2026', headFontFace: 'Arial', bodyFontFace: 'Arial',
  colors: { dk1: C.bg, lt1: 'FFFFFF', dk2: C.card, lt2: C.ink, accent1: C.amber, accent2: C.teal, accent3: C.orange, accent4: C.coral, accent5: C.sub, accent6: C.line, hlink: C.teal, folHlink: C.sub } };
const pct = (v) => Math.round(v * 100) + '%';
const it = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const pres = new pptxgen();
pres.layout = 'LAYOUT_16x9';
pres.title = 'LoyalPay · le quattro risposte di FinGroove';
pres.author = 'FinGroove'; pres.company = 'FinGroove';
pres.theme = { headFontFace: 'Arial', bodyFontFace: 'Arial' };
const footer = (bg) => ({ background: { path: I(bg) }, objects: [
  { rect: { x: 0.45, y: 5.18, w: 0.62, h: 0.2, fill: { color: 'FFFFFF' }, rectRadius: 0.04 } },
  { image: { path: LOGO, x: 0.5, y: 5.205, w: 0.52, h: 0.128 } },
  { text: { text: 'LoyalPay · le quattro risposte di FinGroove · riservato', options: { x: 1.2, y: 5.16, w: 6, h: 0.24, fontSize: 7.5, color: C.dim, fontFace: 'Arial', margin: 0 } } },
], slideNumber: { x: 9.2, y: 5.16, w: 0.35, h: 0.24, fontSize: 7.5, color: C.dim, fontFace: 'Arial', align: 'right' } });
pres.defineSlideMaster({ title: 'DARK_A', ...footer('bg_a.jpg') });
pres.defineSlideMaster({ title: 'DARK_B', ...footer('bg_b.jpg') });
pres.defineSlideMaster({ title: 'DARK_C', ...footer('bg_c.jpg') });
pres.defineSlideMaster({ title: 'COVER', background: { color: C.bg }, objects: [] });

let n = 0;
const tx = (s, text, o) => s.addText(text, { fontFace: 'Arial', color: C.ink, margin: 0, isTextBox: true, valign: 'top', objectName: `t${++n}`, ...o });
const card = (s, x, y, w, h, o = {}) => s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.09, fill: { color: o.fill || C.card, transparency: o.t ?? 15 }, line: { color: o.line || C.line, width: o.lw || 0.75 }, objectName: `c${++n}` });
const kicker = (s, k, y = 0.38) => tx(s, k, { x: 0.5, y, w: 6, h: 0.22, fontSize: 9, bold: true, color: C.amber, charSpacing: 3 });
const title = (s, a, b, o = {}) => tx(s, [{ text: a, options: { color: C.ink, breakLine: true } }, { text: b, options: { color: C.amber } }], { x: 0.5, y: 0.64, w: o.w || 9, h: 0.95, fontSize: o.size || 24, bold: true, lineSpacingMultiple: 0.95 });
const note = (s, t, y = 4.86) => tx(s, t, { x: 0.5, y, w: 9, h: 0.24, fontSize: 7.5, italic: true, color: C.dim });
const sec = (t) => pres.addSection({ title: t });

// 1 · Copertina
sec('Apertura');
const sub = (s, t, o) => tx(s, t, { fontSize: 9.5, color: C.sub, ...o });
const label = (s, t, x, y, w, col = C.teal) => tx(s, t, { x, y, w, h: 0.2, fontSize: 8, bold: true, color: col, charSpacing: 2 });

// 1 · Copertina
sec('Apertura');
let s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Apertura' });
s.addImage({ path: I('hero.jpg'), x: 4.25, y: 0, w: 5.75, h: 5.625, sizing: { type: 'cover', w: 5.75, h: 5.625 }, altText: 'Famiglia che apre un premio' });
s.addImage({ path: I('fade_r.png'), x: 4.2, y: 0, w: 2.6, h: 5.625, altText: '' });
tx(s, 'LOYALPAY · FINGROOVE × PROMOTICA', { x: 0.55, y: 0.55, w: 4.2, h: 0.25, fontSize: 9, bold: true, color: C.amber, charSpacing: 3 });
tx(s, [{ text: 'Le quattro risposte', options: { color: C.ink, breakLine: true } }, { text: 'che rendono concreto il premio prima.', options: { color: C.amber } }], { x: 0.55, y: 1.3, w: 4.6, h: 1.6, fontSize: 26, bold: true, lineSpacingMultiple: 0.95 });
s.addShape(pres.shapes.RECTANGLE, { x: 0.57, y: 3.15, w: 0.55, h: 0.04, fill: { color: C.orange }, line: { color: C.orange } });
tx(s, [{ text: '01  Selezione dei clienti', options: { breakLine: true } }, { text: '02  Motore del premio anticipato', options: { breakLine: true } }, { text: '03  Wallet e rendicontazione', options: { breakLine: true } }, { text: '04  Contenimento del rischio' }], { x: 0.55, y: 3.32, w: 4.0, h: 1.0, fontSize: 11, bold: true, paraSpaceAfter: 2 });
tx(s, 'Per Diego Toscani · Milano, dicembre 2026', { x: 0.55, y: 4.38, w: 4.5, h: 0.25, fontSize: 10, color: C.sub });
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.55, y: 4.82, w: 1.1, h: 0.34, rectRadius: 0.05, fill: { color: 'FFFFFF' }, line: { color: 'FFFFFF' } });
s.addImage({ path: LOGO, x: 0.62, y: 4.89, w: 0.96, h: 0.236, altText: 'Logo FinGroove' });
tx(s, 'Materiale riservato di FinGroove e SDM, da usare solo per valutare la proposta LoyalPay.', { x: 1.8, y: 4.85, w: 2.6, h: 0.32, fontSize: 7, color: C.dim });
s.addNotes('Dopo l’incontro del 10 dicembre ci avete chiesto di rendere concreti i quattro compiti di FinGroove. Una pagina per ciascuno, poi il protocollo del test gratuito. Il dettaglio tecnico è nell’allegato per il team IT.');

// 2 · Selezione dei clienti
sec('Le quattro risposte');
s = pres.addSlide({ masterName: 'DARK_A', sectionTitle: 'Le quattro risposte' });
kicker(s, '01 · SELEZIONE DEI CLIENTI');
title(s, 'Invitiamo chi completerà il piano', 'e cambia comportamento grazie al premio.');
const gx = 0.75, gy = 1.85, qw = 2.2, qh = 1.18, gap = 0.1;
const quad = (x, y, name, line, out, hot) => {
  card(s, x, y, qw, qh, hot ? { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 } : {});
  tx(s, name, { x: x + 0.16, y: y + 0.13, w: qw - 0.3, h: 0.26, fontSize: 12, bold: true, color: hot ? C.amber : C.ink });
  sub(s, line, { x: x + 0.16, y: y + 0.44, w: qw - 0.3, h: 0.45 });
  tx(s, out, { x: x + 0.16, y: y + qh - 0.32, w: qw - 0.3, h: 0.2, fontSize: 8, bold: true, color: hot ? C.amber : C.dim, charSpacing: 1 });
};
quad(gx, gy, 'Sicuri', 'Restano comunque: il premio sarebbe un regalo', 'NESSUN INVITO');
quad(gx + qw + gap, gy, 'Persuadibili', 'Il premio li trattiene e il piano si completa', 'INVITO', true);
quad(gx, gy + qh + gap, 'Persi', 'Si allontanano in ogni caso', 'NESSUN INVITO');
quad(gx + qw + gap, gy + qh + gap, 'Opportunisti', 'Rischiano di prendere il premio e poi allontanarsi', 'NESSUN INVITO');
// axes
s.addShape(pres.shapes.LINE, { x: 0.6, y: gy, w: 0, h: 2 * qh + gap, line: { color: C.dim, width: 1 } });
tx(s, 'COMPLETA IL PIANO ↑', { x: -0.33, y: gy + qh - 0.1, w: 1.6, h: 0.18, fontSize: 6.5, bold: true, color: C.dim, rotate: 270, align: 'center', charSpacing: 1 });
s.addShape(pres.shapes.LINE, { x: gx, y: gy + 2 * qh + gap + 0.1, w: 2 * qw + gap, h: 0, line: { color: C.dim, width: 1 } });
tx(s, 'IL PREMIO CAMBIA IL COMPORTAMENTO →', { x: gx, y: gy + 2 * qh + gap + 0.15, w: 2 * qw + gap, h: 0.18, fontSize: 6.5, bold: true, color: C.dim, align: 'center', charSpacing: 1 });
// results
const rx = 5.6, rw = 3.9;
card(s, rx, gy, rw, 2 * qh + gap);
label(s, 'IN SIMULAZIONE, OGNI 1.000 PREMIATI', rx + 0.2, gy + 0.14, rw - 0.4);
tx(s, [{ text: 'Piani completati', options: {} }], { x: rx + 2.05, y: gy + 0.42, w: 0.85, h: 0.3, fontSize: 7.5, color: C.dim, align: 'right' });
tx(s, 'Clienti trattenuti in più', { x: rx + 2.95, y: gy + 0.42, w: 0.8, h: 0.3, fontSize: 7.5, color: C.dim, align: 'right' });
[['A caso', '54%', '17', false], ['Solo chi completa', '70%', '42', false], ['Solo effetto del premio', '52%', '26', false], ['Le due domande insieme', '68%', '64', true]].forEach((r, i) => {
  const y = gy + 0.82 + i * 0.44;
  s.addShape(pres.shapes.LINE, { x: rx + 0.2, y: y - 0.06, w: rw - 0.4, h: 0, line: { color: C.line, width: 0.5 } });
  tx(s, r[0], { x: rx + 0.2, y, w: 1.85, h: 0.3, fontSize: 10, bold: r[3], color: r[3] ? C.amber : C.ink, valign: 'middle' });
  tx(s, r[1], { x: rx + 2.05, y, w: 0.85, h: 0.3, fontSize: r[3] ? 14 : 11, bold: true, color: r[3] ? C.amber : C.ink, align: 'right', valign: 'middle' });
  tx(s, r[2], { x: rx + 2.95, y, w: 0.8, h: 0.3, fontSize: r[3] ? 14 : 11, bold: true, color: r[3] ? C.amber : C.ink, align: 'right', valign: 'middle' });
});
note(s, 'Selezione su dati di spesa dell’insegna, non valutazione del merito: nessun dato personale o finanziario, ogni scelta con i suoi motivi. Simulazione su dati realistici, carte mai viste dal modello; i valori veri si misurano sullo storico dell’insegna.', 4.72);
s.addNotes('Due domande per ogni carta: completerà il piano, e il premio cambia davvero il suo comportamento? Si invita solo chi risponde sì a entrambe. Unirle tiene quasi la stessa affidabilità e trattiene circa il 50% di clienti in più. Obiezione attesa: è credit scoring? No, usa solo la spesa nell’insegna, per un beneficio di fedeltà.');

// 3 · Motore del premio anticipato
s = pres.addSlide({ masterName: 'DARK_B', sectionTitle: 'Le quattro risposte' });
kicker(s, '02 · MOTORE DEL PREMIO ANTICIPATO');
title(s, 'Il premio arriva subito,', 'la spesa nell’insegna lo matura nel tempo.');
const steps = [['Proposta', 'L’insegna sceglie premi e ondata; il sistema seleziona le carte'], ['Adesione', 'Il cliente sceglie il premio e il piano di spesa'], ['Consegna', 'Promotica consegna il premio, il wallet apre il piano'], ['Maturazione', 'Ogni scontrino con la carta fa avanzare il piano'], ['Se rallenta', 'Promemoria, poi il piano si allunga'], ['Chiusura', 'Piano maturato: si apre un nuovo premio']];
const sx0 = 0.95, sdx = 1.62, sy = 2.05;
s.addShape(pres.shapes.LINE, { x: sx0, y: sy, w: sdx * 5, h: 0, line: { color: C.line, width: 1.75 } });
steps.forEach((st, i) => {
  const cx = sx0 + i * sdx, hot = i === 4;
  s.addShape(pres.shapes.OVAL, { x: cx - 0.17, y: sy - 0.17, w: 0.34, h: 0.34, fill: { color: hot ? C.amber : C.bg }, line: { color: hot ? C.amber : C.teal, width: 1.25 } });
  tx(s, String(i + 1), { x: cx - 0.17, y: sy - 0.17, w: 0.34, h: 0.34, fontSize: 10, bold: true, align: 'center', valign: 'middle', color: hot ? C.bg : C.teal });
  tx(s, st[0], { x: cx - 0.75, y: sy + 0.28, w: 1.5, h: 0.25, fontSize: 11, bold: true, align: 'center', color: hot ? C.amber : C.ink });
  sub(s, st[1], { x: cx - 0.74, y: sy + 0.56, w: 1.48, h: 0.7, fontSize: 8.5, align: 'center' });
});
card(s, 0.5, 3.4, 4.55, 1.12, { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 });
label(s, 'SE IL CLIENTE RALLENTA', 0.7, 3.52, 4, C.amber);
tx(s, [{ text: 'Il piano si allunga al ritmo attuale. ', options: { bold: true } }, { text: 'Nulla da restituire, nessun addebito, nessuna penale: è un beneficio di fedeltà, non un finanziamento.', options: { color: C.sub } }], { x: 0.7, y: 3.78, w: 4.2, h: 0.65, fontSize: 10 });
card(s, 5.2, 3.4, 4.3, 1.12);
label(s, 'L’ESEMPIO DELLA PROPOSTA', 5.4, 3.52, 3.9);
tx(s, [{ text: '250 €', options: { bold: true, color: C.ink } }, { text: ' ingresso  +  ', options: { color: C.sub } }, { text: '405 €', options: { bold: true, color: C.ink } }, { text: ' contributo  −  ', options: { color: C.sub } }, { text: '500 €', options: { bold: true, color: C.ink } }, { text: ' premio  =  ', options: { color: C.sub } }, { text: '155 €', options: { bold: true, color: C.amber } }], { x: 5.4, y: 3.8, w: 4.0, h: 0.28, fontSize: 10.5 });
sub(s, 'Tutti i parametri si fissano con l’insegna. Per la spesa alimentare consigliamo piani di 6–12 mesi.', { x: 5.4, y: 4.14, w: 3.95, h: 0.34, fontSize: 8.5 });
note(s, 'Esempio illustrativo: robot da cucina da 1.000 €, costo 500 €, 2,25% su 18.000 € di spesa in 36 mesi; prima di costi operativi, fondo rischi, finanza e imposte.', 4.72);
s.addNotes('Sei passi, dalla proposta alla chiusura. Il punto che conta: se il cliente rallenta il piano si allunga, non si chiede nulla indietro. Obiezione attesa: e se sparisce? Lo copre il fondo rischi, pagina 4.');

// 4 · Wallet e rendicontazione
s = pres.addSlide({ masterName: 'DARK_C', sectionTitle: 'Le quattro risposte' });
kicker(s, '03 · WALLET E RENDICONTAZIONE');
title(s, 'Ogni movimento nel wallet,', 'ogni mese un rendiconto verificabile.');
const cy = 1.85, ch = 2.68;
card(s, 0.5, cy, 2.95, ch);
label(s, 'NEL WALLET DEL CLIENTE', 0.7, cy + 0.15, 2.6);
['Apertura del piano e premio scelto', 'Punti o Loyalty Plus all’ingresso', 'Avanzamento a ogni scontrino', 'Stato: in linea, promemoria, allungato, maturato'].forEach((t, i) => {
  const y = cy + 0.48 + i * 0.5;
  tx(s, String(i + 1).padStart(2, '0'), { x: 0.7, y, w: 0.35, h: 0.3, fontSize: 10, bold: true, color: C.amber });
  tx(s, t, { x: 1.08, y, w: 2.25, h: 0.45, fontSize: 9.5 });
});
card(s, 3.6, cy, 2.75, ch);
label(s, 'INTEGRAZIONE', 3.8, cy + 0.15, 2.4);
tx(s, [{ text: 'In tempo reale', options: { bold: true, breakLine: true } }, { text: 'con le API FinGroove, dalla cassa o dal programma fedeltà', options: { color: C.sub } }], { x: 3.8, y: cy + 0.48, w: 2.4, h: 0.7, fontSize: 9.5 });
tx(s, [{ text: 'Oppure ogni notte', options: { bold: true, breakLine: true } }, { text: 'con un file sul canale sicuro', options: { color: C.sub } }], { x: 3.8, y: cy + 1.25, w: 2.4, h: 0.55, fontSize: 9.5 });
tx(s, [{ text: 'Nessun cambio di cassa', options: { bold: true, color: C.teal, breakLine: true } }, { text: 'l’app mostra l’avanzamento con un componente pronto', options: { color: C.sub } }], { x: 3.8, y: cy + 1.88, w: 2.4, h: 0.65, fontSize: 9.5 });
card(s, 6.5, cy, 3.0, ch, { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 });
label(s, 'IL RENDICONTO MENSILE', 6.7, cy + 0.15, 2.7, C.amber);
[['Piani', 'aperti, in linea, allungati, maturati'], ['Spesa', 'maturata e abituale a confronto'], ['Contributi', 'dovuti dall’insegna nel mese'], ['Premi', 'consegnati, costo, quota coperta'], ['Rischio', 'esposizione e fondo rischi'], ['Risultato', 'invitati contro gruppo di controllo']].forEach((r, i) => {
  const y = cy + 0.46 + i * 0.35;
  tx(s, [{ text: r[0] + '  ', options: { bold: true, color: C.ink } }, { text: r[1], options: { color: C.sub } }], { x: 6.7, y, w: 2.7, h: 0.3, fontSize: 9 });
});
note(s, 'FinGroove è l’emittente e tiene il registro: ogni numero del rendiconto si ricostruisce dai movimenti, quindi è verificabile dall’insegna e dai suoi revisori. Nessun interesse sui saldi, nessun credito.', 4.66);
s.addNotes('Il wallet è il registro: apertura, ingresso, ogni scontrino, ogni cambio di stato. L’insegna si collega in tempo reale o con un file notturno, senza cambiare la cassa. Ogni mese un rendiconto che si ricostruisce dai movimenti. Obiezione attesa: quanto lavoro per l’IT? Un’estrazione o una chiamata API per scontrino.');

// 5 · Contenimento del rischio
s = pres.addSlide({ masterName: 'DARK_A', sectionTitle: 'Le quattro risposte' });
kicker(s, '04 · CONTENIMENTO DEL RISCHIO');
title(s, 'Un solo rischio, sei presidi,', 'e un fondo che regge lo stress.');
sub(s, 'Il rischio: il costo del premio non ancora coperto quando un piano non matura.', { x: 0.5, y: 1.62, w: 5.4, h: 0.25, fontSize: 10 });
const pres6 = [['Selezione', 'solo chi completerà il piano'], ['Premio proporzionato', 'alla spesa abituale; un piano per cliente'], ['Tetti', 'massimo 20% delle carte per ondata, tetto di esposizione'], ['Fondo rischi', '1,5 volte la perdita attesa, verifica mensile'], ['Allarme nel piano', 'i ritardi si vedono nelle prime settimane'], ['Regole anti-abuso', 'resi, carte regalo, limiti per scontrino']];
pres6.forEach((p, i) => {
  const col = i % 2, row = Math.floor(i / 2), x = 0.5 + col * 2.75, y = 2.0 + row * 0.86;
  card(s, x, y, 2.6, 0.74);
  tx(s, String(i + 1).padStart(2, '0'), { x: x + 0.15, y: y + 0.12, w: 0.4, h: 0.3, fontSize: 12, bold: true, color: C.amber });
  tx(s, p[0], { x: x + 0.55, y: y + 0.1, w: 1.95, h: 0.26, fontSize: 10.5, bold: true });
  sub(s, p[1], { x: x + 0.55, y: y + 0.36, w: 1.95, h: 0.34, fontSize: 8 });
});
card(s, 6.15, 1.62, 3.35, 2.92, { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 });
label(s, 'IN SIMULAZIONE, PIANI DI 6 MESI', 6.35, 1.76, 3.0, C.amber);
[['5%', 'perdita attesa sul costo dei premi anticipati'], ['8%', 'fondo rischi: regge la perdita attesa +30%'], ['4° mese', 'i contributi coprono il costo del premio']].forEach((k, i) => {
  const y = 2.08 + i * 0.8;
  tx(s, k[0], { x: 6.35, y, w: 1.45, h: 0.5, fontSize: 20, bold: true, color: C.amber, valign: 'middle' });
  sub(s, k[1], { x: 7.85, y: y + 0.04, w: 1.55, h: 0.48, fontSize: 9, valign: 'middle' });
});
note(s, 'Valori indicativi su dati di spesa realistici; quelli veri si misurano nel test. Nell’esempio della proposta, con piani di 36 mesi, la copertura arriva intorno al mese 23: per il test consigliamo piani brevi.', 4.66);
s.addNotes('Il rischio è uno solo e lo conteniamo prima, durante e dopo l’invito. In simulazione la perdita attesa è circa il 5% del costo dei premi e un fondo dell’8% regge anche uno scenario peggiore del 30%. Obiezione attesa: chi mette la cassa e il fondo? Si decide nell’accordo, è sul tavolo.');

// 6 · Il test gratuito e il prossimo passo
sec('Prossimo passo');
s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Prossimo passo' });
s.addImage({ path: I('bike.jpg'), x: 0, y: 0, w: 4.1, h: 5.625, sizing: { type: 'cover', w: 4.1, h: 5.625 }, altText: 'Donna in bicicletta al tramonto' });
s.addImage({ path: I('fade_l.png'), x: 2.9, y: 0, w: 1.25, h: 5.625, altText: '' });
tx(s, 'IL TEST GRATUITO', { x: 4.55, y: 0.42, w: 5, h: 0.22, fontSize: 9, bold: true, color: C.amber, charSpacing: 3 });
tx(s, [{ text: 'Prima i dati, poi l’ombra,', options: { color: C.ink, breakLine: true } }, { text: 'poi il pilota con il controllo.', options: { color: C.amber } }], { x: 4.55, y: 0.68, w: 5.2, h: 1.05, fontSize: 24, bold: true });
s.addShape(pres.shapes.LINE, { x: 5.0, y: 2.2, w: 3.9, h: 0, line: { color: C.line, width: 1.5 } });
[['Storico', '18–24 mesi di dati dell’insegna; si tarano soglie e premi · 3–4 settimane', C.teal], ['In ombra', 'il sistema sceglie, nessuno è invitato; previsioni contro realtà · 6–8 settimane', C.amber], ['Pilota', 'circa 2.000 carte, metà invitate e metà di controllo · piani di 6 mesi', C.orange]].forEach((p, i) => {
  const cx = 5.0 + i * 1.95;
  s.addShape(pres.shapes.OVAL, { x: cx - 0.13, y: 2.07, w: 0.26, h: 0.26, fill: { color: p[2] }, line: { color: p[2] } });
  tx(s, p[0], { x: cx - 0.8, y: 2.42, w: 1.6, h: 0.28, fontSize: 12, bold: true, align: 'center', color: p[2] });
  tx(s, p[1], { x: cx - 0.8, y: 2.72, w: 1.6, h: 0.85, fontSize: 8.5, align: 'center', color: C.sub });
});
card(s, 4.55, 3.65, 5.0, 1.1, { fill: '2A1E14', line: C.amber, t: 5 });
tx(s, 'IL PROSSIMO PASSO', { x: 4.75, y: 3.77, w: 4.6, h: 0.2, fontSize: 8, bold: true, color: C.amber, charSpacing: 2 });
tx(s, [{ text: 'Un’ora con il vostro team IT entro gennaio ', options: { bold: true } }, { text: 'per il flusso dei dati, poi il workshop con l’insegna pilota.', options: { color: C.sub } }], { x: 4.75, y: 4.02, w: 4.6, h: 0.65, fontSize: 11 });
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 4.55, y: 5.0, w: 0.9, h: 0.27, rectRadius: 0.04, fill: { color: 'FFFFFF' }, line: { color: 'FFFFFF' } });
s.addImage({ path: LOGO, x: 4.6, y: 5.045, w: 0.8, h: 0.197, altText: 'Logo FinGroove' });
tx(s, 'Insieme, la fedeltà si premia prima.', { x: 5.6, y: 5.0, w: 4, h: 0.27, fontSize: 11, bold: true, color: C.amber, valign: 'middle' });
s.addNotes('Tre fasi, si passa alla successiva solo con risultati chiari. Per misurare con sicurezza 5 punti di permanenza in più servono circa 900 carte invitate e 900 di controllo. Richiesta concreta: un’ora con il vostro IT entro gennaio.');


// 7 · Purpose (sempre l'ultima slide)
sec('Chiusura');
s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Chiusura' });
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 3.75, y: 0.75, w: 2.5, h: 0.72, rectRadius: 0.14, fill: { color: 'FFFFFF' }, line: { color: 'FFFFFF' } });
s.addImage({ path: LOGO, x: 4.05, y: 0.93, w: 1.9, h: 1.9 * 0.246, altText: 'Logo FinGroove' });
tx(s, 'IL NOSTRO PERCHÉ', { x: 1, y: 1.85, w: 8, h: 0.3, fontSize: 11, bold: true, color: C.amber, align: 'center', charSpacing: 4 });
tx(s, [{ text: 'Facciamo tornare il valore', options: { color: 'FFFFFF', breakLine: true } }, { text: 'a chi lo crea.', options: { color: C.amber } }], { x: 0.7, y: 2.2, w: 8.6, h: 1.3, fontSize: 36, bold: true, align: 'center', valign: 'middle', lineSpacingMultiple: 0.95 });
tx(s, 'Il cliente che resta fedele crea valore per l’insegna ogni settimana: il premio prima glielo restituisce subito.', { x: 1.4, y: 3.65, w: 7.2, h: 0.6, fontSize: 12.5, color: C.sub, align: 'center' });
tx(s, 'Fin + Mar + Tech = OneGroove', { x: 1, y: 4.45, w: 8, h: 0.3, fontSize: 10, bold: true, color: C.teal, align: 'center', charSpacing: 2 });
s.addNotes('Chiusura sulla purpose di FinGroove: il valore della fedeltà torna al cliente prima, non alla fine.');

(async () => { await pres.writeFile({ fileName: OUT }); await applyTheme(OUT, THEME); console.log('ok', OUT); })();
