const fs = require('fs');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType, LevelFormat, HeadingLevel, Header, Footer, PageNumber, BorderStyle, TableOfContents, PageBreak } = require('docx');
const NAVY = '06315F', TEAL = '0E8F7E', GREY = '44586F', LINE = 'D7E0EA', BG = 'F4F7FA';
const W = 9638; // A4 text width with 2 cm margins (DXA)
const runs = (t, o = {}) => t.split(/(\*\*[^*]+\*\*)/).filter(Boolean).map((s) => s.startsWith('**') ? new TextRun({ text: s.slice(2, -2), bold: true, ...o }) : new TextRun({ text: s, ...o }));
const P = (t, o = {}) => new Paragraph({ children: runs(t, o.run), spacing: { after: 120, line: 276 }, ...o.p });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const B = (t, lvl = 0) => new Paragraph({ numbering: { reference: 'b', level: lvl }, children: runs(t), spacing: { after: 60, line: 264 } });
const N = (t, ref = 'n') => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t), spacing: { after: 60, line: 264 } });
const F = (t) => new Paragraph({ children: [new TextRun({ text: t, font: 'Courier New', size: 19, color: NAVY })], shading: { type: ShadingType.CLEAR, fill: BG, color: 'auto' }, spacing: { before: 60, after: 120 }, indent: { left: 284 } });
const NOTE = (t) => new Paragraph({ children: runs(t, { italics: true, color: GREY, size: 18 }), spacing: { after: 160 } });
const cell = (t, w, head, i) => new TableCell({ width: { size: w, type: WidthType.DXA }, shading: { type: ShadingType.CLEAR, color: 'auto', fill: head ? NAVY : (i % 2 ? 'FFFFFF' : BG) }, margins: { top: 60, bottom: 60, left: 100, right: 100 },
  children: [new Paragraph({ children: runs(String(t), { color: head ? 'FFFFFF' : '0B1C30', bold: head || undefined, size: 18 }) })] });
const T = (rows, ws) => { const tot = ws.reduce((a, b) => a + b, 0); const w = ws.map((x) => Math.round(x / tot * W)); w[w.length - 1] += W - w.reduce((a, b) => a + b, 0);
  return [new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: w, borders: { top: { style: BorderStyle.SINGLE, size: 4, color: LINE }, bottom: { style: BorderStyle.SINGLE, size: 4, color: LINE }, left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: LINE }, insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } },
    rows: rows.map((r, i) => new TableRow({ tableHeader: i === 0, children: r.map((c, j) => cell(c, w[j], i === 0, i)) })) }), new Paragraph({ spacing: { after: 120 }, children: [] })]; };

const C = [];
// Title block
C.push(new Paragraph({ children: [new TextRun({ text: 'ONEGROOVE PLATFORM · DOCUMENTO TECNICO · USO INTERNO', bold: true, color: TEAL, size: 18, characterSpacing: 40 })], spacing: { after: 200 } }));
C.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun('Data strategy e modelli per il premio anticipato')] }));
C.push(new Paragraph({ children: [new TextRun({ text: 'Come scegliamo i clienti, da quali dati, con quali modelli, e come il sistema apprende', color: TEAL, size: 26, bold: true })], spacing: { after: 240 } }));
C.push(P('Per Francesco Bertuzzi e Claudio Bonetti · in copia lo SteeCo (Giorgio Crippa, Agostino Ghebbioni, Patrizia Masserani) · redatto da Ivan Mazzoleni · v1 · 18/12/2026', { run: { color: GREY, size: 19 } }));
C.push(P('**Fonti:** codice services/retail-analytics (moduli loyalty-score, loyalty-v2, premio-anticipato), ADR-033, ADR-052, ADR-058, ADR-060; richieste di Claudio nella call dell’11/12, domanda di Francesco su se e come il modello apprende, richieste di Promotica del 10/12. Tutti i numeri sono misurati su dati sintetici, con seme fisso e riproducibili (appendice C).', { run: { size: 19 } }));

// 0 Sintesi
C.push(H1('In sintesi'));
C.push(P('Il premio anticipato è una **decisione sotto incertezza ripetuta su migliaia di clienti**: a chi anticipare un premio il cui costo si recupera solo se il cliente continua a fare la spesa nell’insegna. Lo affrontiamo come un problema di decisione con due incognite per cliente, stimate da dati transazionali che l’insegna possiede già, e con un ciclo di apprendimento che usa sempre un gruppo di controllo casuale.'));
C.push(...T([
  ['Domanda', 'Risposta breve', 'Dove'],
  ['Qual è la strategia? (Claudio)', 'Due stime per carta: probabilità di completare il piano se premiata, μ₁(x), ed effetto causale del premio, τ(x). Si invita solo dove entrambe superano una soglia e i margini attesi sono positivi.', '§1, §4.6'],
  ['Da quali dati, se il cliente non ce li dà? (Claudio, Promotica)', 'Solo dati first-party transazionali e comportamentali dell’insegna, pseudonimizzati; nessuna anagrafica, nessun dato creditizio o esterno. Tre modi di accesso, fino a far girare il calcolo nell’ambiente dell’insegna. Dal pilota in poi i dati del programma nascono nel wallet FinGroove.', '§2'],
  ['Con quale soluzione di dati? (Claudio)', 'Pipeline a zone (grezzo, curato, feature con correttezza temporale), un servizio di decisione e il registro del wallet come fonte di verità degli esiti.', '§3'],
  ['Con quali modelli? (Francesco)', 'Regressione logistica L2 e gradient boosting a confronto; uplift con T-learner e class transformation; sopravvivenza a tempo discreto; allarme in corso di piano; strato di decisione economico. Tutto senza dipendenze, spiegabile per carta.', '§4'],
  ['Se e come apprende? (Francesco)', 'Sì, ma per versioni e con cancelli: riaddestramento mensile a origine mobile, etichette che maturano, esplorazione e controllo casuale per non auto-confermarsi, ricalibrazione, registro dei modelli. Non si auto-modifica in produzione.', '§5'],
  ['Quando siamo confidenti? (Claudio)', 'Tre cancelli misurabili: storico, prova in ombra, pilota con controllo. Le soglie sono in §6.', '§6'],
], [24, 62, 14]));
C.push(P('**Cosa sappiamo e cosa no.** Sui dati sintetici il metodo funziona e soprattutto discrimina: la regola combinata completa il 68% dei piani contro il 54% a caso e trattiene 64 clienti in più ogni 1.000 premiati contro 42 della sola probabilità di completare. Ma la capacità di ordinamento del modello di completamento è moderata (AUC 0,67) e la stima dell’effetto causale è rumorosa: i numeri veri si misurano solo sullo storico dell’insegna e nel pilota. Il documento lo dice ogni volta.'));

// 1 Problema
C.push(H1('1. Il problema, formalizzato'));
C.push(H2('1.1 Unità, trattamento, esito'));
C.push(B('**Unità:** la carta fedeltà i (pseudonimizzata), descritta al tempo t da un vettore x ∈ ℝ²⁶ costruito solo su eventi precedenti a t.'));
C.push(B('**Trattamento:** T = 1 se la carta riceve l’invito al premio anticipato, T = 0 altrimenti.'));
C.push(B('**Esito:** Y = 1 se nelle 26 settimane successive la carta mantiene almeno il 60% della spesa settimanale abituale (in alternativa: non si allontana, cioè non registra 6 settimane consecutive sotto il 25% dell’abituale). È l’evento che fa maturare il piano.'));
C.push(H2('1.2 Le due quantità da stimare'));
C.push(F('μ₁(x) = P(Y = 1 | T = 1, X = x)    completa il piano se premiata'));
C.push(F('μ₀(x) = P(Y = 1 | T = 0, X = x)    mantiene la spesa senza premio'));
C.push(F('τ(x)  = μ₁(x) − μ₀(x)              effetto causale (CATE) del premio'));
C.push(P('μ₁ protegge dal rischio «prende il premio e se ne va»; τ protegge dallo spreco «il premio a chi sarebbe rimasto comunque». Ottimizzare solo μ₁ seleziona i clienti più fedeli, per i quali τ ≈ 0 (i «sicuri»): l’insegna paga un premio che non cambia nulla. Ottimizzare solo τ seleziona clienti instabili per cui il premio pesa, ma molti non completano. Da qui la regola congiunta.'));
C.push(H2('1.3 Quattro gruppi e regola di decisione'));
C.push(...T([
  ['Gruppo', 'μ₁(x)', 'τ(x)', 'Decisione'],
  ['Persuadibili', '≥ θ', '≥ δ', 'Invito, se i margini attesi sono positivi'],
  ['Sicuri', '≥ θ', '< δ', 'Nessun invito: il premio sarebbe un regalo'],
  ['Opportunisti', '< θ', '≥ δ', 'Nessun invito: il premio andrebbe perso'],
  ['Persi', '< θ', '< δ', 'Nessun invito'],
], [22, 14, 14, 50]));
C.push(P('Con c = costo d’acquisto del premio, e = quota coperta all’ingresso (punti o Loyalty Plus), S = spesa di riferimento del piano, r = contributo dell’insegna sulla spesa fatta, f = quota di S fatta da un piano che non matura, m = margine lordo dell’insegna, U = spesa abituale nella finestra del piano:'));
C.push(F('E[spesa nel piano]   = μ₁·S + (1 − μ₁)·f·S'));
C.push(F('Margine programma    = e·c + r·E[spesa] − c'));
C.push(F('Valore per insegna   = τ·U·m − r·E[spesa]'));
C.push(F('Perdita se non matura = max(0, c − e·c − r·f·S)'));
C.push(F('EL (perdita attesa)    = (1 − μ₁) · perdita'));
C.push(P('Invito ⇔ μ₁ ≥ θ ∧ τ ≥ δ ∧ margine programma ≥ 0 ∧ valore per insegna ≥ 0; ordinamento per somma dei due valori, taglio per quota dell’ondata (20%) e tetto di esposizione Σc ≤ E_max. Valori di partenza: θ = 0,65, δ = 2 punti percentuali, e = 0,5, r = 2,25%, c/S = 2,78% (500 € su 18.000 €), f = 0,4, m = 22%. Sull’esempio della proposta la formula restituisce 250 + 405 − 500 = 155 €, verificato da un test.'));
C.push(NOTE('Il valore per l’insegna spiega perché i «sicuri» vanno esclusi: con τ ≈ 0 l’insegna paga r·E[spesa] senza guadagnare spesa incrementale.'));

// 2 Data strategy
C.push(H1('2. Data strategy'));
C.push(H2('2.1 Principi'));
C.push(N('**Solo dati first-party dell’insegna, transazionali e comportamentali.** Scontrini a livello di riga, canali digitali, campagne. È ciò che l’insegna già raccoglie con il programma fedeltà.', 'p'));
C.push(N('**Minimizzazione e pseudonimizzazione.** Codice carta al posto dell’identità; nessuna anagrafica (nome, indirizzo, età), nessun dato della carta di pagamento oltre all’indicatore di cambio, nessun dato creditizio, nessun dato acquistato da terzi.', 'p'));
C.push(N('**Separazione per tenant.** I dati di un’insegna non si mescolano con quelli di un’altra; verso i brand solo aggregati con cella minima di 10 (ADR-052).', 'p'));
C.push(N('**Correttezza temporale.** Ogni variabile usa solo eventi precedenti alla data della decisione: nessuna informazione dal futuro nel training.', 'p'));
C.push(N('**Esperimenti come fonte di dati.** Ogni campagna ha un gruppo di controllo casuale registrato: è l’unico modo di stimare τ in modo non distorto.', 'p'));
C.push(N('**Inquadramento.** Selezione su dati di spesa per un beneficio di fedeltà, non valutazione del merito creditizio (AI Act, allegato III, punto 5b). Profilazione con base giuridica, informativa e opposizione definite con il DPO dell’insegna; decisione finale sotto il controllo dell’insegna (GDPR art. 22).', 'p'));
C.push(H2('2.2 «Il dato non te lo dà il cliente»: tre modalità di accesso'));
C.push(P('L’obiezione di Promotica (e di Claudio) è fondata: un’insegna difficilmente cede i dati dei propri clienti. Per questo il modello non richiede che i dati escano dall’insegna.'));
C.push(...T([
  ['Modalità', 'Cosa esce dall’insegna', 'Quando'],
  ['A. Calcolo nell’ambiente dell’insegna', 'Niente a livello di cliente: portiamo il codice (pacchetto senza dipendenze) dove stanno i dati; escono solo metriche aggregate e i parametri del modello', 'Insegne con vincoli forti; backtest iniziale'],
  ['B. Estrazione pseudonimizzata', 'Scontrini con codice carta, sotto accordo di trattamento (FinGroove responsabile del trattamento)', 'Caso standard per storico, prova in ombra e pilota'],
  ['C. Dati nativi del programma', 'Nessuna estrazione: adesioni, avanzamento, stati del piano ed eventi dell’app nascono nel wallet FinGroove (emittente, ADR-058)', 'Dal pilota in poi; è il volano dei dati'],
], [26, 50, 24]));
C.push(P('La modalità C è il punto strategico: una volta attivo il programma, i dati che servono per far apprendere il modello (chi aderisce, chi avanza, chi rallenta, chi matura) sono **prodotti dal nostro stesso sistema**, non chiesti all’insegna. La modalità A risolve il primo ingresso.'));
C.push(H2('2.3 Dati in ingresso'));
C.push(...T([
  ['Entità', 'Campi minimi', 'Granularità', 'Obbligo'],
  ['Carta', 'codice carta, data di adesione, punto vendita abituale, fascia della famiglia', '1 riga per carta', 'Sì (fascia facoltativa)'],
  ['Scontrino', 'codice carta, data e ora, punto vendita, id scontrino', 'evento', 'Sì'],
  ['Riga scontrino', 'id scontrino, prodotto, quantità, importo, promozione s/n', 'evento', 'Sì'],
  ['Prodotto', 'categoria, reparto, fresco s/n', 'anagrafica', 'Sì'],
  ['Punto vendita', 'zona, fascia di reddito della zona, apertura concorrenti', 'anagrafica', 'Consigliato'],
  ['Eventi digitali', 'aperture app, coupon attivati, volantino sfogliato, ordini online', 'carta × settimana', 'Consigliato'],
  ['Pagamento', 'cambio carta s/n, quota buoni pasto', 'carta × settimana', 'Facoltativo'],
  ['Campagna', 'carta, data, esposto s/n, assegnazione casuale s/n, usato s/n', 'carta × campagna', 'Molto utile'],
  ['Piano (nativo)', 'apertura, premio, S, avanzamento, stato, chiusura', 'evento nel registro', 'Generato da FinGroove'],
], [16, 44, 18, 22]));
C.push(H2('2.4 Le 26 variabili, in sei famiglie'));
C.push(P('Calcolate su una finestra di osservazione (di norma 26 settimane) che termina alla data della decisione. L’elenco completo è nell’appendice A.'));
C.push(...T([
  ['Famiglia', 'N.', 'Esempi', 'AUC cumulata (logistica)'],
  ['Scontrini', '10', 'spesa media, settimane attive, regolarità (CV), trend ultime vs precedenti, ampiezza del carrello, quota freschi, quota in volantino, fedeltà al punto vendita, recency, pause ≥ 2 settimane', '0,589'],
  ['Zona', '3', 'reddito medio della zona, concorrente aperto vicino, settimane dall’apertura', '0,613'],
  ['Digitale', '6', 'uso dell’app, aperture nelle ultime 8 settimane, trend delle aperture, coupon, trend del volantino, ordini online', '0,660'],
  ['Pagamenti', '3', 'cambio della carta di pagamento, quota buoni pasto, buoni pasto interrotti', '0,670'],
  ['Storia campagne', '3', 'campagne ricevute, usate, tasso di risposta', '0,670'],
  ['Quota di spesa', '1', 'spesa osservata / spesa attesa per fascia della famiglia', '0,669'],
], [16, 6, 58, 20]));
C.push(NOTE('Lettura: lo scontrino da solo ordina poco (0,59); i segnali digitali portano il salto più grande, perché il distacco si vede prima nel comportamento digitale che nella spesa. È un’indicazione utile per l’insegna: senza dati dell’app il modello vale meno.'));

// 3 Architettura
C.push(H1('3. Architettura dei dati'));
C.push(P('Proposta da validare con Francesco e TechGroove; i componenti cloud seguono l’ADR-056 (Google Cloud, regioni UE). Da allineare con il lavoro di Claudio su data lake e livello semantico.'));
C.push(...T([
  ['Livello', 'Contenuto', 'Tecnologia proposta', 'Regole'],
  ['1. Ingresso', 'API in tempo reale dalla cassa o dal programma fedeltà; file notturni su canale sicuro', 'API FinGroove; Cloud Storage con caricamento firmato', 'Contratto di schema versionato; rifiuto dei record non validi con report'],
  ['2. Zona grezza', 'Copia immutabile di ciò che arriva', 'Cloud Storage, partizionato per tenant e data', 'Solo aggiunta; conservazione definita (ADR-032)'],
  ['3. Zona curata', 'Carte, scontrini, righe tipizzati e deduplicati', 'Magazzino colonnare (es. BigQuery UE), un dataset per tenant', 'Chiavi pseudonime; resi e storni riconciliati'],
  ['4. Feature store', 'Le 26 variabili per carta e data di decisione', 'Tabelle con validità temporale (as-of)', 'Join «point-in-time»: nessuna fuga di informazione dal futuro'],
  ['5. Training e scoring', 'Modelli versionati, punteggi per ondata', 'Job batch; codice TypeScript senza dipendenze (oggi), portabile', 'Registro dei modelli, seme e versione dei dati per ogni addestramento'],
  ['6. Servizio di decisione', 'Regola dell’ADR-060, quote, tetti, motivi', 'Servizio della piattaforma', 'Ogni decisione registrata con input, versione e motivi'],
  ['7. Registro del wallet', 'Piani, avanzamento, stati, contributi', 'Ledger a partita doppia su Cloud SQL (ADR-048, ADR-058)', 'Fonte di verità degli esiti: le etichette del training vengono da qui'],
  ['8. Rendiconto e monitoraggio', 'Rendiconto mensile, deriva dei dati, calibrazione', 'Viste sul magazzino e sul registro', 'Allarmi su soglie (§5.5)'],
], [16, 28, 28, 28]));
C.push(P('**Il punto architetturale chiave** è il livello 7: gli esiti che il modello deve imparare (maturato, allungato, chiuso) non sono una stima a posteriori ma movimenti contabili del registro. Questo dà etichette pulite, verificabili e senza ritardo di riconciliazione, e lega il ciclo di apprendimento al prodotto.'));

// 4 Modelli
C.push(H1('4. I modelli'));
C.push(H2('4.1 Il mondo sintetico'));
C.push(P('Senza dati reali abbiamo costruito un generatore con seme fisso: una catena di fantasia con 60 punti vendita, 12.000 carte, 52 settimane, circa un milione di scontrini. Ogni famiglia ha tratti nascosti (profilo, stabilità, sensibilità alle promozioni) e un motivo di distacco nascosto (abitudini, concorrente, fine dei buoni pasto, spesa altrove). Alcune sono **persuadibili**: si allontanerebbero, ma un premio le trattiene. Alla settimana 14 una campagna fedeltà viene assegnata a caso a metà delle carte.'));
C.push(P('Lo scopo non è «fare numeri belli», ma **verificare i metodi contro una verità nota**: sappiamo chi è persuadibile, e possiamo misurare se il modello lo ritrova. Il generatore è volutamente imperfetto (segnali rumorosi, cause esterne) perché un mondo sintetico troppo pulito sopravvaluta qualsiasi modello.'));
C.push(H2('4.2 Probabilità di completare il piano, μ₁'));
C.push(P('Training su carte con finestra di osservazione settimane 0–26 ed esito nelle settimane 26–52; validazione su un 30% di carte mai viste (assegnazione deterministica per hash). Due modelli a confronto:'));
C.push(B('**Regressione logistica con regolarizzazione L2** su variabili standardizzate: leggibile, contributi per variabile come motivi del punteggio.'));
C.push(B('**Gradient boosting** su alberi di profondità 3, con istogrammi (bin), passo 0,05–0,1, foglia minima e penalità L2: cattura non linearità e interazioni.'));
C.push(...T([
  ['Indicatore (carte di prova: 2.768)', 'Valore'],
  ['Quota di base che mantiene la spesa', '69,6%'],
  ['AUC logistica / gradient boosting, tutte le fonti', '0,669 / 0,672'],
  ['Mantengono la spesa, primo 5% del punteggio', '85,5%'],
  ['Mantengono la spesa, primo 10% / 20%', '83,8% / 83,6%'],
], [70, 30]));
C.push(P('**Calibrazione per decili** (previsto → osservato): 0,87→0,84 · 0,82→0,83 · 0,79→0,80 · 0,77→0,77 · 0,74→0,70 · 0,70→0,71 · 0,67→0,74 · 0,62→0,64 · 0,54→0,57 · 0,36→0,36. Errore massimo 7 punti nel settimo decile: le probabilità sono utilizzabili direttamente nel calcolo dei margini.'));
C.push(P('Le due famiglie di modelli si equivalgono (0,669 contro 0,672): **la capacità del modello non è il collo di bottiglia, lo sono i segnali**. Per questo teniamo la logistica come modello di riferimento spiegabile e il boosting come sfidante.'));
C.push(H2('4.3 Effetto causale del premio, τ (uplift)'));
C.push(P('Stimato solo dove l’assegnazione è casuale (campagna della settimana 14, propensione 0,5). Due stimatori mediati:'));
C.push(F('T-learner:  τ̂_T(x) = m̂₁(x) − m̂₀(x)   (GBM su trattati e su controlli)'));
C.push(F('Class transformation:  Z = 1 se T = Y;  τ̂_Z(x) = 2·P̂(Z = 1 | x) − 1'));
C.push(NOTE('La class transformation è valida perché la propensione è 0,5.'));
C.push(F('τ̂(x) = ½·τ̂_T(x) + ½·τ̂_Z(x)'));
C.push(P('Valutazione in stile Qini: si invita la quota superiore secondo ciascun ordinamento e si misura, sulle sole carte di prova, il tasso di esito tra trattati meno quello tra controlli. Su 30.000 carte (6.846 di prova; effetto medio della campagna +26 carte trattenute ogni 1.000):'));
C.push(...T([
  ['Ordinamento', 'Primo 10%: trattenute in più ogni 1.000', 'Primo 20%', 'Quota di persuadibili veri (primo 20%)'],
  ['Effetto causale τ̂', '65', '75', '33%'],
  ['Solo probabilità di mantenere la spesa', '29', '39', '13%'],
  ['A caso', '38', '38', '20%'],
], [34, 26, 14, 26]));
C.push(P('Ordinare per probabilità di mantenere la spesa fa **peggio del caso** sull’effetto incrementale: sceglie i fedeli, per cui il premio non cambia nulla. È la dimostrazione quantitativa del perché servono due modelli.'));
C.push(NOTE('Avvertenza: la stima di τ è molto rumorosa. Ripetendo la validazione su quattro mondi da 16.000 carte, l’effetto incrementale dei vari ordinamenti oscilla di decine di punti per 1.000 tra un mondo e l’altro. Le dimensioni dei gruppi di controllo vanno quindi pianificate (§6).'));
C.push(H2('4.4 Tempo all’abbandono'));
C.push(P('Modello di sopravvivenza a tempo discreto: regressione logistica sull’azzardo settimanale con 5 fasce temporali come variabili, su dati espansi carta × settimana fino all’evento o alla censura (settimana 50). Abbandono = 6 settimane consecutive sotto il 25% della spesa abituale.'));
C.push(B('Indice di concordanza (C-index) sulle carte di prova: **0,636**.'));
C.push(B('Delle carte con rischio stimato > 50% (1.176), il **66%** si allontana davvero; l’anticipo mediano è di **6 settimane**.'));
C.push(P('Serve a due cose: scegliere la durata del piano (un piano più lungo dell’orizzonte di previsione affidabile aumenta il rischio) e stimare f, la quota di spesa fatta prima di un eventuale abbandono.'));
C.push(H2('4.5 Allarme durante il piano'));
C.push(P('Dopo 4 settimane di piano un piccolo modello logistico usa avanzamento relativo, variazione delle aperture dell’app rispetto alle 8 settimane precedenti, cambio della carta di pagamento e uso dell’app. Su 562 piani simulati (18% non matura): AUC **0,675**; tra il 10% segnalato il 43% non matura davvero (contro il 18% di base). Il segnale attiva il promemoria e l’offerta, mai una richiesta di pagamento.'));
C.push(H2('4.6 Strato di decisione ed esposizione (ADR-060)'));
C.push(P('Con μ₁ dal modello sui trattati e τ̂ come sopra, la regola di §1.3 è stata confrontata con tre alternative a parità di quota massima (20%). Medie su quattro mondi da 16.000 carte, carte di prova:'));
C.push(...T([
  ['Politica', 'Piani completati', 'Trattenute in più ogni 1.000 premiati', 'Quota di persuadibili', 'Inviti'],
  ['A caso', '54%', '17', '18%', '20%'],
  ['Solo μ₁', '70%', '42', '15%', '20%'],
  ['Solo τ̂', '52%', '26', '26%', '20%'],
  ['Regola congiunta', '68%', '64', '24%', '≈ 9%'],
], [26, 16, 24, 18, 16]));
C.push(P('La regola congiunta perde 2 punti di affidabilità rispetto a «solo μ₁» e guadagna circa il 50% di effetto incrementale, invitando meno della metà delle carte. Esposizione con piani di 6 mesi: perdita attesa ≈ 5% del costo anticipato; fondo rischi = 1,5 × EL ≈ 8%; lo stress (probabilità di non completare +30% per tutti) resta coperto; per i piani che maturano i contributi coprono il costo al quarto mese.'));
C.push(H2('4.7 Spiegabilità'));
C.push(P('Ogni decisione porta i suoi motivi: per la logistica i contributi w_j·(x_j − μ_j)/σ_j raggruppati per famiglia; per la regola, le condizioni non soddisfatte in parole semplici. Esempio reale dal mondo sintetico, carta a punteggio basso: «calo delle aperture dell’app», «carta di pagamento cambiata di recente», «buoni pasto interrotti», «spesa irregolare». È il presidio di trasparenza richiesto dall’ADR-033 e utile all’insegna per spiegare la scelta.'));

// 5 Come apprende
C.push(H1('5. Se e come apprende'));
C.push(P('Risposta breve alla domanda di Francesco: **sì, apprende, ma per versioni controllate e non in modo autonomo**. Il ciclo è supervisionato offline, alimentato dagli esiti registrati nel wallet, protetto da esplorazione casuale contro l’auto-conferma, e ogni nuova versione passa un cancello prima di decidere su clienti veri.'));
C.push(H2('5.1 Il ciclo'));
C.push(N('**Etichette che maturano.** L’esito di un piano si conosce dopo la sua durata (26 settimane nel disegno di riferimento). Ogni mese le carte la cui finestra si è chiusa diventano esempi etichettati, con etichetta presa dal registro.', 'c'));
C.push(N('**Riaddestramento a origine mobile.** Ogni mese si riaddestra su una finestra scorrevole (per esempio gli ultimi 12–18 mesi di decisioni maturate), con validazione sul mese più recente: mai su dati più vecchi del training.', 'c'));
C.push(N('**Etichette rapide come anticipo.** Poiché l’esito finale arriva tardi, l’avanzamento a 4–8 settimane (§4.5) fa da segnale precoce per l’allarme e per un controllo di deriva, senza sostituire l’etichetta vera nel training di μ₁.', 'c'));
C.push(N('**Ricalibrazione.** Se l’ordinamento regge ma il livello si sposta (stagionalità, inflazione), si ricalibra (Platt o isotonica) sull’ultimo mese senza riaddestrare tutto.', 'c'));
C.push(N('**Champion e challenger.** La nuova versione gira in ombra accanto a quella in uso; viene promossa solo se migliora le metriche del §6 sullo stesso periodo.', 'c'));
C.push(N('**Registro dei modelli.** Ogni versione con dati, seme, codice, metriche, data di promozione e possibilità di ritorno alla precedente (ADR-033).', 'c'));
C.push(H2('5.2 Il rischio di auto-conferma e come lo evitiamo'));
C.push(P('È il punto tecnicamente più delicato. Se invitiamo solo i clienti scelti dal modello, osserviamo l’esito con premio solo per quei profili: il training successivo vede una popolazione distorta, e τ non è più identificabile perché manca il confronto. Il modello finirebbe per confermare se stesso.'));
C.push(B('**Gruppo di controllo permanente:** in ogni ondata una quota casuale (10% di partenza) delle carte idonee non riceve l’invito. Identifica τ e misura il risultato reale.'));
C.push(B('**Esplorazione:** una piccola quota casuale di inviti (per esempio 5%) va a carte vicine alla soglia, ma sotto. Mantiene il supporto dei dati dove decidiamo.'));
C.push(B('**Propensione registrata:** per ogni carta si salva la probabilità con cui è stata invitata; nel training si usa la ponderazione inversa (IPW) o stimatori doppiamente robusti per correggere la selezione.'));
C.push(P('Il costo è noto e piccolo (un 10–15% di decisioni non ottimali nel breve periodo); il beneficio è un modello che resta onesto nel tempo.'));
C.push(H2('5.3 Curva di apprendimento e partenza a freddo'));
C.push(P('Quanto serve per partire? Abbiamo misurato la qualità su una nuova insegna in funzione delle carte con storia disponibili, addestrando sulla sola insegna oppure insieme ad altre due insegne (sintetiche, 8.000 carte ciascuna).'));
C.push(...T([
  ['Carte dell’insegna nuova', 'AUC, solo insegna', 'AUC, insieme ad altre insegne', 'Mantengono la spesa nel primo 5%, insieme ad altre'],
  ['50', '0,50', '0,685', '89%'],
  ['150', '0,617', '0,693', '89%'],
  ['500', '0,648', '0,695', '89%'],
  ['1.500', '0,675', '0,696', '89%'],
  ['4.000', '0,688', '0,696', '89%'],
], [24, 22, 26, 28]));
C.push(P('Da sola un’insegna ha bisogno di qualche migliaio di carte per avvicinarsi al massimo; partendo da un modello addestrato su altre insegne è vicina al massimo da subito. **Il valore della piattaforma cresce con il numero di insegne**: è il vantaggio di rete del modello.'));
C.push(NOTE('Vincolo: l’apprendimento tra insegne non deve spostare dati tra loro. Le opzioni sono tre, da decidere con il DPO: modello pre-addestrato su dati sintetici calibrati, scambio dei soli parametri (apprendimento federato), oppure accordo esplicito tra le parti. Nella simulazione l’addestramento è congiunto; in produzione va scelta una delle tre.'));
C.push(P('Una nota di onestà sulla storia: con il solo scontrino, allungare la storia di osservazione da 4 a 26 settimane non migliora l’ordinamento in modo stabile (AUC tra 0,54 e 0,60). Quello che migliora la qualità sono **le fonti** (soprattutto digitali) e **il numero di carte**, non la lunghezza della storia.'));
C.push(H2('5.4 Cosa non apprende da solo'));
C.push(B('Le soglie θ e δ, i tetti e i parametri economici sono decisioni umane, di insegna e programma, prese sui numeri del rendiconto.'));
C.push(B('Nessuna modifica automatica in produzione: un modello nuovo entra solo dopo il cancello del §6.'));
C.push(B('Nessun uso di modelli linguistici nella decisione sul singolo cliente; l’assistente della piattaforma (ADR-055) legge i dati aggregati e propone, non decide.'));
C.push(H2('5.5 Monitoraggio'));
C.push(...T([
  ['Cosa', 'Misura', 'Soglia di allarme'],
  ['Deriva dei dati', 'PSI per variabile, mese su mese', 'PSI > 0,2 su una variabile importante'],
  ['Deriva del concetto', 'Calibrazione per decili sugli esiti maturati', 'Scarto > 5 punti in un decile'],
  ['Qualità di ordinamento', 'AUC su esiti maturati', 'Calo > 0,03 rispetto alla validazione'],
  ['Effetto reale', 'Trattati contro controllo, per ondata', 'Intervallo di confidenza che include zero per due ondate'],
  ['Esposizione', 'Perdita attesa contro fondo rischi', 'Fondo < 1,2 × perdita attesa'],
], [22, 44, 34]));

// 6 Delivery e cancelli
C.push(H1('6. Come lo portiamo al cliente: cancelli di fiducia'));
C.push(P('È la «curva di apprendimento da mostrare al cliente» chiesta da Claudio: non si chiede di credere al modello, si mostra che regge, un passo alla volta.'));
C.push(...T([
  ['Fase', 'Cosa si fa', 'Cancello per passare oltre'],
  ['0. Mondo sintetico (fatto)', 'Metodi validati contro una verità nota', 'Il metodo ritrova i persuadibili meglio del caso'],
  ['1. Storico (3–4 settimane)', 'Backtest a origine mobile su 18–24 mesi dell’insegna', 'AUC ≥ 0,62 su μ₁; calibrazione entro 5 punti per decile; margine simulato ≥ 0'],
  ['2. In ombra (6–8 settimane)', 'Il sistema sceglie su dati correnti, nessuno è invitato', 'Metriche stabili sui mesi nuovi (PSI < 0,2; calo AUC < 0,03)'],
  ['3. Pilota (6 mesi + 1)', 'Inviti con controllo casuale 50/50 tra le carte idonee', 'Effetto incrementale > 0 con intervallo al 95% che esclude lo zero; margine netto ≥ 0'],
  ['4. Estensione', 'Ondate successive con controllo al 10% ed esplorazione', 'Monitoraggio del §5.5'],
], [24, 40, 36]));
C.push(H2('6.1 Dimensione del pilota'));
C.push(F('n ≈ (z₀,₉₇₅ + z₀,₈₀)² · [p₀(1−p₀) + p₁(1−p₁)] / (p₁ − p₀)²'));
C.push(F('p₀ = 0,80, p₁ = 0,85:  n ≈ 7,85 · (0,160 + 0,128) / 0,0025 ≈ 900'));
C.push(P('Servono circa 900 carte invitate e 900 di controllo, cioè circa 2.000 carte idonee. Con meno carte il pilota misura solo effetti più grandi. Lo stesso calcolo spiega la variabilità osservata nel §4.3.'));

// 7 Limiti
C.push(H1('7. Limiti e rischi'));
C.push(...T([
  ['Limite', 'Perché conta', 'Come lo gestiamo'],
  ['Numeri sintetici', 'Nessuna metrica qui è una promessa sui dati veri', 'Backtest prima di qualsiasi impegno commerciale'],
  ['Ordinamento moderato (AUC ≈ 0,67)', 'Buono per scegliere gruppi, non per certezze sul singolo', 'Decisioni per quote e con fondo rischi, mai sul singolo caso'],
  ['τ rumoroso', 'Effetti piccoli su gruppi piccoli non si vedono', 'Pilota dimensionato (§6.1), stimatori mediati, controllo permanente'],
  ['Ritardo delle etichette', 'Il modello impara con 6 mesi di ritardo', 'Piani brevi, etichette rapide, ricalibrazione mensile'],
  ['Dipendenza dai segnali digitali', 'Senza app la qualità scende verso 0,59–0,61', 'Dichiararlo all’insegna; il wallet porta segnali nuovi'],
  ['Inquadramento normativo', 'Credito al consumo, AI Act, GDPR art. 22, DPR 430/2001', 'Parere di Giulio prima del pilota; linguaggio e meccanica senza elementi di finanziamento'],
], [24, 38, 38]));

// 8 Decisioni
C.push(H1('8. Decisioni che chiediamo'));
C.push(N('**Francesco:** architettura del §3 (in particolare magazzino colonnare e feature store), porting dei modelli e piano di industrializzazione con TechGroove.', 'd'));
C.push(N('**Claudio:** allineamento con il lavoro su data lake e semantica; quale delle tre opzioni di apprendimento tra insegne proporre a Promotica.', 'd'));
C.push(N('**Francesco e Claudio:** soglie dei cancelli del §6 e quota di controllo ed esplorazione (proposta: 10% + 5%).', 'd'));
C.push(N('**SteeCo:** riprendere il tema in una prossima riunione, con il documento come pre-lettura.', 'd'));

// Appendici
C.push(new Paragraph({ children: [new PageBreak()] }));
C.push(H1('Appendice A · Le 26 variabili'));
const feats = [['Scontrini', 'spesa settimanale media; settimane con almeno una spesa; regolarità della spesa (coefficiente di variazione); andamento recente (ultimo 30% della finestra sul resto); categorie nel carrello; quota di freschi; quota in volantino; fedeltà al punto vendita (quota nel punto principale); settimane dall’ultima spesa; pause di due o più settimane'], ['Zona', 'reddito medio della zona; concorrente aperto vicino; settimane dall’apertura del concorrente'], ['Digitale', 'usa l’app; aperture dell’app nelle ultime 8 settimane; andamento delle aperture; coupon attivati; andamento del volantino sfogliato; ordini online'], ['Pagamenti', 'carta di pagamento cambiata di recente; quota pagata con buoni pasto; buoni pasto interrotti'], ['Storia campagne', 'campagne ricevute; campagne usate; tasso di risposta'], ['Quota di spesa', 'spesa osservata / spesa attesa per la fascia della famiglia (3.000 + 2.400 × componenti, centesimi a settimana, illustrativa)']];
C.push(...T([['Famiglia', 'Variabili'], ...feats], [18, 82]));
C.push(H1('Appendice B · Iperparametri'));
C.push(...T([
  ['Modello', 'Impostazioni'],
  ['Logistica L2', 'variabili standardizzate; discesa del gradiente; epoche 150–300; λ L2 di default del modulo'],
  ['Gradient boosting', 'profondità 3; 40–120 alberi; passo 0,05–0,1; istogrammi; foglia minima 60–80; L2 sulle foglie'],
  ['Uplift', 'due GBM (80 alberi, passo 0,05, foglia minima 80) + GBM sulla variabile Z; media dei due stimatori'],
  ['Sopravvivenza', 'logistica sull’azzardo; 5 fasce temporali; orizzonte 18 settimane; passo 1 (validazione) o 2 (servizio)'],
  ['Allarme nel piano', 'logistica a 4 variabili, verifica alla quarta settimana di piano'],
  ['Decisione', 'θ = 0,65; δ = 0,02; quota 20%; fondo 1,5 × EL; stress +30%'],
], [24, 76]));
C.push(H1('Appendice C · Riproducibilità'));
C.push(B('Repository FinGroove, commit c630f09 (ADR-060) e precedenti; nessuna dipendenza esterna a runtime.'));
C.push(B('Test: npm test (362 verifiche, tra cui premio-anticipato.test.ts, loyalty-v2.test.ts, loyalty-score.test.ts).'));
C.push(B('Numeri dei §4.2–4.5: node tools/presentazioni/promotica-selezione/model2.mts (seme di default, 12.000 carte; uplift su 30.000 carte, seme 31; tre insegne, semi 501–503).'));
C.push(B('Numeri del §4.6: validate() di premio-anticipato.ts su generate({ households: 16000, seed }) con semi 42, 7, 11, 3.'));

const doc = new Document({
  creator: 'Ivan Mazzoleni', title: 'Data strategy e modelli per il premio anticipato',
  styles: { default: { document: { run: { font: 'Arial', size: 21, color: '0B1C30' } } },
    paragraphStyles: [
      { id: 'Title', name: 'Title', basedOn: 'Normal', run: { font: 'Arial', size: 44, bold: true, color: NAVY }, paragraph: { spacing: { before: 0, after: 120 }, keepNext: true } },
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: 'Arial', size: 30, bold: true, color: NAVY }, paragraph: { spacing: { before: 360, after: 140 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: 'Arial', size: 24, bold: true, color: TEAL }, paragraph: { spacing: { before: 240, after: 100 }, keepNext: true, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: 'Arial', size: 21, bold: true, color: NAVY }, paragraph: { spacing: { before: 160, after: 80 }, keepNext: true, outlineLevel: 2 } },
    ] },
  numbering: { config: [
    { reference: 'b', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 426, hanging: 284 } } } }] },
    ...['n', 'p', 'c', 'd'].map((r) => ({ reference: r, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 426, hanging: 340 } } } }] })),
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'FinGroove · OneGroove Platform · riservato, uso interno', size: 16, color: GREY })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'Data strategy e modelli per il premio anticipato · pagina ', size: 16, color: GREY }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: GREY })] })] }) },
    children: C,
  }],
});
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(process.argv[2], b); console.log('ok'); });
