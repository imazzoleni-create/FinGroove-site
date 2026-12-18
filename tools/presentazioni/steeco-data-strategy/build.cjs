// SteeCo · data strategy e modelli del premio anticipato, spiegati semplici · v1 · 18/12/2026
// Numbers: tools/presentazioni/promotica-selezione/model2.mts and premio-anticipato.ts (ADR-060), synthetic data.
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
pres.title = 'Come scegliamo i clienti e come il sistema impara';
pres.author = 'FinGroove'; pres.company = 'FinGroove';
pres.theme = { headFontFace: 'Arial', bodyFontFace: 'Arial' };
const footer = (bg) => ({ background: { path: I(bg) }, objects: [
  { rect: { x: 0.45, y: 5.18, w: 0.62, h: 0.2, fill: { color: 'FFFFFF' }, rectRadius: 0.04 } },
  { image: { path: LOGO, x: 0.5, y: 5.205, w: 0.52, h: 0.128 } },
  { text: { text: 'Come scegliamo i clienti e come il sistema impara · OneGroove · uso interno', options: { x: 1.2, y: 5.16, w: 6, h: 0.24, fontSize: 7.5, color: C.dim, fontFace: 'Arial', margin: 0 } } },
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
let s;
// 1 · Copertina
sec('Apertura');
s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Apertura' });
s.addImage({ path: I('hero.jpg'), x: 4.25, y: 0, w: 5.75, h: 5.625, sizing: { type: 'cover', w: 5.75, h: 5.625 }, altText: 'Famiglia che apre un premio' });
s.addImage({ path: I('fade_r.png'), x: 4.2, y: 0, w: 2.6, h: 5.625, altText: '' });
tx(s, 'STEECO · DATI E MODELLI', { x: 0.55, y: 0.55, w: 4.2, h: 0.25, fontSize: 9, bold: true, color: C.amber, charSpacing: 3 });
tx(s, [{ text: 'Come scegliamo i clienti', options: { color: C.ink, breakLine: true } }, { text: 'e come il sistema impara.', options: { color: C.amber } }], { x: 0.55, y: 1.3, w: 4.6, h: 1.3, fontSize: 26, bold: true, lineSpacingMultiple: 0.95 });
s.addShape(pres.shapes.RECTANGLE, { x: 0.57, y: 2.85, w: 0.55, h: 0.04, fill: { color: C.orange }, line: { color: C.orange } });
tx(s, 'La data strategy del premio anticipato, spiegata senza formule', { x: 0.55, y: 3.02, w: 3.9, h: 0.55, fontSize: 13, bold: true });
tx(s, 'Per lo SteeCo · Milano, dicembre 2026', { x: 0.55, y: 3.68, w: 4.5, h: 0.3, fontSize: 11, color: C.sub });
sub(s, 'Il dettaglio tecnico è nel documento per Francesco e Claudio.', { x: 0.55, y: 4.05, w: 3.9, h: 0.4, fontSize: 9 });
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.55, y: 4.72, w: 1.1, h: 0.34, rectRadius: 0.05, fill: { color: 'FFFFFF' }, line: { color: 'FFFFFF' } });
s.addImage({ path: LOGO, x: 0.62, y: 4.79, w: 0.96, h: 0.236, altText: 'Logo FinGroove' });
tx(s, 'Uso interno OneGroove: FinGroove, SDM (MarGroove), TechGroove.', { x: 1.8, y: 4.75, w: 2.6, h: 0.32, fontSize: 7, color: C.dim });
s.addNotes('Obiettivo: rendere comprensibile a tutti come funziona la scelta dei clienti nel premio anticipato e come il sistema migliora nel tempo. Il documento tecnico per Francesco e Claudio entra nel dettaglio matematico.');

// 2 · Due domande
sec('L’idea');
s = pres.addSlide({ masterName: 'DARK_A', sectionTitle: 'L’idea' });
kicker(s, 'L’IDEA IN UNA PAGINA');
title(s, 'Per ogni cliente facciamo due domande.', 'Premiamo solo chi risponde sì a entrambe.');
const q = (x, num, head, body, col) => { card(s, x, 1.85, 2.95, 1.6); tx(s, num, { x: x + 0.2, y: 1.98, w: 0.6, h: 0.45, fontSize: 24, bold: true, color: col }); tx(s, head, { x: x + 0.2, y: 2.45, w: 2.6, h: 0.5, fontSize: 13, bold: true }); sub(s, body, { x: x + 0.2, y: 2.95, w: 2.6, h: 0.45 }); };
q(0.5, '1', 'Resterà con noi se lo premiamo?', 'Così il premio non va a chi lo prende e se ne va.', C.teal);
q(3.6, '2', 'Il premio fa davvero la differenza?', 'Così il premio non va a chi sarebbe rimasto comunque.', C.teal);
card(s, 6.7, 1.85, 2.8, 1.6, { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 });
label(s, 'IL PUNTO CONTROINTUITIVO', 6.9, 1.98, 2.5, C.amber);
tx(s, [{ text: 'Premiare i più fedeli sembra prudente, ', options: { bold: true } }, { text: 'ma è un regalo: per loro il premio non cambia nulla. Nella simulazione sceglierli non fa meglio del caso.', options: { color: C.sub } }], { x: 6.9, y: 2.25, w: 2.45, h: 1.15, fontSize: 9.5 });
[['Persuadibili', 'sì · sì', 'premio', true], ['Sicuri', 'sì · no', 'regalo', false], ['Opportunisti', 'no · sì', 'premio perso', false], ['Persi', 'no · no', 'nessun effetto', false]].forEach((g, i) => {
  const x = 0.5 + i * 2.27; card(s, x, 3.65, 2.12, 0.85, g[3] ? { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 } : {});
  tx(s, g[0], { x: x + 0.15, y: 3.74, w: 1.85, h: 0.28, fontSize: 11.5, bold: true, color: g[3] ? C.amber : C.ink });
  sub(s, `${g[1]}: ${g[2]}`, { x: x + 0.15, y: 4.08, w: 1.85, h: 0.3, fontSize: 9 });
});
note(s, 'Le risposte sono probabilità calcolate dai dati di spesa, non giudizi sulle persone: è una selezione per un beneficio di fedeltà, non una valutazione del merito.', 4.7);
s.addNotes('Due domande. La prima protegge dal cliente che prende il premio e sparisce. La seconda dallo spreco: premiare chi sarebbe rimasto comunque. Il punto controintuitivo: scegliere i più fedeli è la strategia più spontanea ed è sbagliata.');

// 3 · I dati
sec('I dati');
s = pres.addSlide({ masterName: 'DARK_B', sectionTitle: 'I dati' });
kicker(s, 'QUALI DATI');
title(s, 'Usiamo solo ciò che l’insegna sa già.', 'Poi i dati li genera il nostro wallet.');
const col = (x, w, head, items, c, hot) => { card(s, x, 1.85, w, 2.65, hot ? { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 } : {}); label(s, head, x + 0.2, 1.98, w - 0.4, c); items.forEach((t, i) => tx(s, t, { x: x + 0.2, y: 2.3 + i * 0.42, w: w - 0.4, h: 0.4, fontSize: 9.5, color: C.ink })); };
col(0.5, 2.85, 'COSA USIAMO', ['Scontrini con un codice carta', 'Prodotti e reparti', 'Uso dell’app e dei coupon', 'Risposte alle campagne', 'Zona del punto vendita'], C.teal);
col(3.5, 2.85, 'COSA NON USIAMO', ['Nome, indirizzo, età', 'Dati bancari o creditizi', 'Dati comprati da terzi', 'Nulla chiesto al cliente'], C.coral);
card(s, 6.5, 1.85, 3.0, 2.65, { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 });
label(s, '«IL DATO NON CE LO DANNO»', 6.7, 1.98, 2.7, C.amber);
[['Il calcolo va da loro', 'nessun dato esce dall’insegna'], ['Estrazione anonima', 'con accordo di trattamento'], ['I dati nascono nel wallet', 'dal primo pilota in poi']].forEach((r, i) => {
  const y = 2.3 + i * 0.7; tx(s, String(i + 1), { x: 6.7, y, w: 0.3, h: 0.3, fontSize: 13, bold: true, color: C.amber });
  tx(s, [{ text: r[0], options: { bold: true, breakLine: true } }, { text: r[1], options: { color: C.sub } }], { x: 7.05, y, w: 2.3, h: 0.6, fontSize: 9.5 });
});
note(s, 'Il terzo punto è strategico: quando il programma è attivo, adesioni, avanzamenti e abbandoni sono movimenti del wallet FinGroove. Il modello impara da dati nostri, non chiesti.', 4.7);
s.addNotes('Risposta all’obiezione di Promotica e di Claudio: un’insegna difficilmente cede i dati dei clienti. Tre strade, fino a portare il calcolo dentro l’insegna. E dal pilota in poi i dati del programma nascono nel nostro wallet.');

// 4 · Quali segnali contano
s = pres.addSlide({ masterName: 'DARK_C', sectionTitle: 'I dati' });
kicker(s, 'QUALI SEGNALI CONTANO');
title(s, 'Chi sta per andarsene si vede prima nell’app', 'che nello scontrino.');
s.addChart(pres.charts.BAR, [{ name: 'Capacità di riconoscere chi resta', labels: ['Solo scontrini', '+ zona', '+ app e coupon', '+ pagamenti', '+ campagne', '+ quota di spesa'], values: [0.589, 0.613, 0.660, 0.670, 0.670, 0.669] }], {
  x: 0.5, y: 1.75, w: 5.9, h: 2.85, barDir: 'col', chartColors: [C.teal], valAxisMinVal: 0.5, valAxisMaxVal: 0.7, valAxisMajorUnit: 0.05, valAxisLabelFormatCode: '0.00',
  showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.00', dataLabelColor: C.ink, dataLabelFontSize: 9, dataLabelFontFace: 'Arial',
  catAxisLabelColor: C.sub, valAxisLabelColor: C.dim, catAxisLabelFontSize: 8.5, valAxisLabelFontSize: 8, catAxisLabelFontFace: 'Arial', valAxisLabelFontFace: 'Arial',
  valGridLine: { color: C.line, size: 0.5 }, catGridLine: { style: 'none' }, showLegend: false, plotArea: { fill: { color: C.bg, transparency: 100 } } });
card(s, 6.65, 1.85, 2.85, 2.65, { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 });
label(s, 'COME LEGGERLO', 6.85, 1.98, 2.5, C.amber);
tx(s, [{ text: '0,5 = tirare a indovinare, 1 = perfetto. ', options: { bold: true, breakLine: true } }, { text: 'Lo scontrino da solo dice poco. Il salto arriva con l’app: il distacco comincia lì, settimane prima che la spesa cali.', options: { color: C.sub, breakLine: true } }, { text: ' ', options: { breakLine: true } }, { text: 'Per l’insegna: senza dati dell’app il modello vale meno.', options: { bold: true, color: C.amber } }], { x: 6.85, y: 2.28, w: 2.5, h: 2.15, fontSize: 9.5 });
note(s, 'Simulazione su 12.000 carte sintetiche, carte di prova mai viste dal modello. Valori reali da misurare sullo storico dell’insegna.', 4.7);
s.addNotes('Abbiamo aggiunto una fonte alla volta. Lo scontrino da solo riconosce poco; l’app e i coupon portano il salto più grande. È un messaggio da dare all’insegna: più segnali digitali, migliore la scelta.');

// 5 · Come impara
sec('Come impara');
s = pres.addSlide({ masterName: 'DARK_A', sectionTitle: 'Come impara' });
kicker(s, 'COME IMPARA');
title(s, 'Impara ogni mese da come va davvero,', 'ma una versione nuova entra solo se è migliore.');
const cx0 = 2.4, cy0 = 3.2, R = 1.05;
s.addShape(pres.shapes.OVAL, { x: cx0 - R, y: cy0 - R, w: 2 * R, h: 2 * R, fill: { color: C.bg, transparency: 100 }, line: { color: C.line, width: 1.75 } });
const steps5 = [['Sceglie', 'chi invitare'], ['Osserva', 'nel wallet'], ['Impara', 'ogni mese'], ['Prova in ombra', 'accanto alla versione attuale'], ['Promuove', 'solo se migliore']];
steps5.forEach((st, i) => {
  const a = -Math.PI / 2 + i * 2 * Math.PI / 5, x = cx0 + R * Math.cos(a), y = cy0 + R * Math.sin(a), hot = i === 2;
  s.addShape(pres.shapes.OVAL, { x: x - 0.2, y: y - 0.2, w: 0.4, h: 0.4, fill: { color: hot ? C.amber : C.bg }, line: { color: hot ? C.amber : C.teal, width: 1.25 } });
  tx(s, String(i + 1), { x: x - 0.2, y: y - 0.2, w: 0.4, h: 0.4, fontSize: 11, bold: true, align: 'center', valign: 'middle', color: hot ? C.bg : C.teal });
  const right = Math.cos(a) > 0.2 || i === 0, left = Math.cos(a) < -0.2;
  const lx = right ? x + 0.28 : left ? x - 1.68 : x - 0.7, ly = y - 0.2;
  tx(s, [{ text: st[0], options: { bold: true, breakLine: true, color: hot ? C.amber : C.ink } }, { text: st[1], options: { color: C.sub } }], { x: lx, y: ly, w: 1.4, h: 0.45, fontSize: 9, align: right ? 'left' : left ? 'right' : 'center' });
});
card(s, 5.2, 1.85, 4.3, 1.25, { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 });
label(s, 'SEMPRE UN GRUPPO DI CONTROLLO', 5.4, 1.98, 3.9, C.amber);
tx(s, [{ text: 'Una parte dei clienti, scelta a caso, non riceve l’invito. ', options: { bold: true } }, { text: 'Senza questo confronto il sistema finirebbe per dare ragione a se stesso.', options: { color: C.sub } }], { x: 5.4, y: 2.25, w: 3.95, h: 0.8, fontSize: 10 });
card(s, 5.2, 3.25, 4.3, 1.25);
label(s, 'COSA NON FA DA SOLO', 5.4, 3.38, 3.9);
tx(s, [{ text: 'Non cambia regole, soglie o budget: ', options: { bold: true } }, { text: 'quelli li decidono le persone, sui numeri del rendiconto. Ogni versione resta registrata e si può tornare indietro.', options: { color: C.sub } }], { x: 5.4, y: 3.65, w: 3.95, h: 0.8, fontSize: 10 });
note(s, 'La risposta alla domanda di Francesco: sì, apprende, ma per versioni controllate e non in modo autonomo.', 4.7);
s.addNotes('Il ciclo: sceglie, osserva nel wallet come va il piano, ogni mese si riaddestra, la nuova versione gira in ombra e viene promossa solo se migliore. Due garanzie: il gruppo di controllo casuale, e le decisioni di fondo restano umane.');

// 6 · Effetto rete
s = pres.addSlide({ masterName: 'DARK_B', sectionTitle: 'Come impara' });
kicker(s, 'PIÙ INSEGNE, PIÙ BRAVO');
title(s, 'Ogni insegna in più rende il modello', 'più bravo per tutte le altre.');
s.addChart(pres.charts.LINE, [
  { name: 'Partendo da zero', labels: ['50', '150', '500', '1.500', '4.000'], values: [0.50, 0.617, 0.648, 0.675, 0.688] },
  { name: 'Partendo da altre insegne', labels: ['50', '150', '500', '1.500', '4.000'], values: [0.685, 0.693, 0.695, 0.696, 0.696] },
], { x: 0.5, y: 1.75, w: 5.9, h: 2.85, chartColors: [C.sub, C.amber], lineSize: 2.5, lineDataSymbol: 'circle', lineDataSymbolSize: 7,
  valAxisMinVal: 0.5, valAxisMaxVal: 0.7, valAxisMajorUnit: 0.05, valAxisLabelFormatCode: '0.00', catAxisTitle: 'Carte con storia della nuova insegna', showCatAxisTitle: true, catAxisTitleColor: C.dim, catAxisTitleFontSize: 8,
  catAxisLabelColor: C.sub, valAxisLabelColor: C.dim, catAxisLabelFontSize: 8.5, valAxisLabelFontSize: 8, catAxisLabelFontFace: 'Arial', valAxisLabelFontFace: 'Arial', catAxisTitleFontFace: 'Arial',
  valGridLine: { color: C.line, size: 0.5 }, catGridLine: { style: 'none' }, showLegend: true, legendPos: 'b', legendColor: C.sub, legendFontSize: 8.5, legendFontFace: 'Arial' });
card(s, 6.65, 1.85, 2.85, 2.65, { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 });
label(s, 'COSA VUOL DIRE', 6.85, 1.98, 2.5, C.amber);
tx(s, [{ text: 'Una nuova insegna da sola ha bisogno di migliaia di clienti per scegliere bene. ', options: { color: C.sub } }, { text: 'Partendo da quanto imparato altrove, sceglie bene da subito.', options: { bold: true, breakLine: true } }, { text: ' ', options: { breakLine: true } }, { text: 'È il vantaggio di rete della piattaforma.', options: { bold: true, color: C.amber } }], { x: 6.85, y: 2.28, w: 2.5, h: 2.15, fontSize: 9.5 });
note(s, 'Senza spostare dati tra insegne: modello pre-addestrato, scambio dei soli parametri o accordo esplicito, da decidere con il DPO. Simulazione su tre insegne sintetiche.', 4.7);
s.addNotes('La curva grigia è una nuova insegna che parte da zero; quella arancione parte da quanto imparato su altre insegne. È il motivo per cui la piattaforma vale di più a ogni cliente che entra.');

// 7 · I numeri
sec('I risultati');
s = pres.addSlide({ masterName: 'DARK_C', sectionTitle: 'I risultati' });
kicker(s, 'COSA ABBIAMO MISURATO');
title(s, 'Le due domande insieme trattengono più clienti', 'e invitano meno della metà delle persone.');
const big = (x, v, vs, lab, hot) => { card(s, x, 1.85, 2.9, 2.0, hot ? { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 } : {}); tx(s, v, { x: x + 0.2, y: 2.0, w: 2.5, h: 0.75, fontSize: 36, bold: true, color: hot ? C.amber : C.ink }); tx(s, lab, { x: x + 0.2, y: 2.8, w: 2.5, h: 0.5, fontSize: 10, bold: true }); sub(s, vs, { x: x + 0.2, y: 3.3, w: 2.5, h: 0.45, fontSize: 9 }); };
big(0.5, '64', 'contro 17 a caso e 42 premiando i più fedeli', 'clienti trattenuti in più ogni 1.000 premiati', true);
big(3.55, '68%', 'contro 54% scegliendo a caso', 'dei piani arriva in fondo');
big(6.6, '5%', 'del costo dei premi; il fondo rischi regge uno scenario peggiore del 30%', 'perdita attesa');
note(s, 'Numeri di simulazione su dati sintetici realistici (medie di quattro insiemi da 16.000 carte). Il modello riconosce chi resta in modo utile ma non perfetto (0,67 su una scala da 0,5 a 1): si decide per gruppi, con un fondo rischi, mai sul singolo caso. I numeri veri si misurano sullo storico dell’insegna.', 4.2);
s.addNotes('Il risultato che conta è il primo: a parità di premi, la regola trattiene molti più clienti di quanto faccia premiare i più fedeli. Onestà sui limiti: il modello è utile ma non infallibile, e i valori veri arriveranno dal test.');

// 8 · Scala della fiducia
sec('Prossimo passo');
s = pres.addSlide({ masterName: 'DARK_A', sectionTitle: 'Prossimo passo' });
kicker(s, 'LA SCALA DELLA FIDUCIA');
title(s, 'Non chiediamo di crederci:', 'lo mostriamo un passo alla volta.');
const lad = [['Mondo simulato', 'Il metodo ritrova i clienti giusti meglio del caso', 'fatto', C.teal], ['Storico', '18–24 mesi di dati dell’insegna, 3–4 settimane', 'gennaio', C.amber], ['In ombra', 'Il sistema sceglie, nessuno è invitato, 6–8 settimane', 'dopo lo storico', C.amber], ['Pilota', 'Metà invitati e metà di controllo, circa 2.000 clienti, 6 mesi', 'se i primi due reggono', C.orange]];
s.addShape(pres.shapes.LINE, { x: 1.4, y: 2.15, w: 6.9, h: 0, line: { color: C.line, width: 1.75 } });
lad.forEach((l, i) => {
  const cx = 1.4 + i * 2.3;
  s.addShape(pres.shapes.OVAL, { x: cx - 0.17, y: 1.98, w: 0.34, h: 0.34, fill: { color: i === 0 ? l[3] : C.bg }, line: { color: l[3], width: 1.5 } });
  tx(s, String(i + 1), { x: cx - 0.17, y: 1.98, w: 0.34, h: 0.34, fontSize: 10, bold: true, align: 'center', valign: 'middle', color: i === 0 ? C.bg : l[3] });
  tx(s, l[0], { x: cx - 0.95, y: 2.45, w: 1.9, h: 0.28, fontSize: 12, bold: true, align: 'center', color: l[3] });
  sub(s, l[1], { x: cx - 0.95, y: 2.75, w: 1.9, h: 0.6, fontSize: 8.5, align: 'center' });
  tx(s, l[2].toUpperCase(), { x: cx - 0.95, y: 3.38, w: 1.9, h: 0.2, fontSize: 7, bold: true, align: 'center', color: C.dim, charSpacing: 1 });
});
card(s, 0.5, 3.75, 9.0, 0.85, { fill: '2A1E14', line: C.amber, lw: 1.25, t: 5 });
label(s, 'COSA CHIEDIAMO ALLO STEECO', 0.7, 3.86, 5, C.amber);
tx(s, [{ text: 'Riprendere il tema in un prossimo SteeCo entro gennaio: ', options: { bold: true } }, { text: 'architettura dei dati con Francesco, allineamento con il lavoro di Claudio su data lake e semantica, quota di controllo nei test.', options: { color: C.sub } }], { x: 0.7, y: 4.12, w: 8.6, h: 0.42, fontSize: 10 });
s.addNotes('Ogni passo ha una soglia chiara per passare al successivo: il dettaglio è nel documento tecnico. Allo SteeCo chiediamo di riprendere il tema entro gennaio con tre decisioni.');

// 9 · Purpose
sec('Chiusura');
s = pres.addSlide({ masterName: 'COVER', sectionTitle: 'Chiusura' });
s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 3.75, y: 0.75, w: 2.5, h: 0.72, rectRadius: 0.14, fill: { color: 'FFFFFF' }, line: { color: 'FFFFFF' } });
s.addImage({ path: LOGO, x: 4.05, y: 0.93, w: 1.9, h: 1.9 * 0.246, altText: 'Logo FinGroove' });
tx(s, 'IL NOSTRO PERCHÉ', { x: 1, y: 1.85, w: 8, h: 0.3, fontSize: 11, bold: true, color: C.amber, align: 'center', charSpacing: 4 });
tx(s, [{ text: 'Facciamo tornare il valore', options: { color: 'FFFFFF', breakLine: true } }, { text: 'a chi lo crea.', options: { color: C.amber } }], { x: 0.7, y: 2.2, w: 8.6, h: 1.3, fontSize: 36, bold: true, align: 'center', valign: 'middle', lineSpacingMultiple: 0.95 });
tx(s, 'Usare bene i dati serve a questo: dare il premio a chi la fedeltà la crea davvero, quando conta.', { x: 1.4, y: 3.65, w: 7.2, h: 0.6, fontSize: 12.5, color: C.sub, align: 'center' });
tx(s, 'Fin + Mar + Tech = OneGroove', { x: 1, y: 4.45, w: 8, h: 0.3, fontSize: 10, bold: true, color: C.teal, align: 'center', charSpacing: 2 });
s.addNotes('Chiusura sulla purpose di FinGroove.');

(async () => { await pres.writeFile({ fileName: OUT }); await applyTheme(OUT, THEME); console.log('ok', OUT); })();
