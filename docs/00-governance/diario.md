# Diario di lavoro · Wallet Platform v2

Ogni voce: data e ora, cosa è stato fatto, cosa resta, cosa deve decidere Ivan.

## 4 dicembre 2026, sera

**Fatto**
- Repository GitHub creato da Ivan: `imazzoleni-create/FinGroove`.
- Struttura del repository e README.
- ADR-001: TypeScript su Node.js (consultato Francesco sul linguaggio del team di revisione).

**Aperto**
- Collegamento di GitHub a Claude non ancora attivo (il link di autorizzazione non apre GitHub, né dall'app né dal browser). Ripiego: Claude prepara i file, Ivan li carica a mano su GitHub. Caricamento di stasera completato alle 22:20 e struttura delle cartelle verificata.
- Repository reso privato da Ivan alle 21:59 (verificato: non più leggibile senza autenticazione).
- Spostamento del repository in un'organizzazione GitHub intestata a FinGroove (entro l'8/12).

**Decisioni per Ivan**
- Informare Claudio del lavoro del fine settimana.

## 4 dicembre 2026, 22:32 · Decisione di Claudio Bonetti

### Deciso
- Il prototipo è un progetto di **R&D**, parallelo alla delivery, con un budget dedicato e tracciato a parte.
- Commitment iniziale di Claudio; il perimetro si estende quando il prototipo matura.
- **Riservatezza:** non si presenta allo SteeCo finché non è maturo, per non disperdere valore davanti a una platea ancora scettica.
- Si usano gli account GitHub e AWS di FinGroove. A Francesco passano utenze e governance. Gli ambienti R&D restano separati da quelli di produzione.

### Conseguenze
- Il repository va spostato nell'account GitHub di FinGroove, gestito da Francesco.
- Serve un ambiente AWS R&D separato, con limite di spesa e allarmi.
- Il lavoro non va nel tracker condiviso, che ha anche ospiti esterni.
- La demo di mercoledì 9/12 è riservata (Ivan, Claudio, Francesco), non allo SteeCo.

## 4–5 dicembre 2026, notte · primo blocco di sviluppo

### Fatto
- Letti i documenti di progetto su Drive (welfare ValléePay v0.5.1, stato MyPass, nota tecnica Immergas, piano Michelin, scheda Gulliver, sintesi delle call su multi-banking e bucket) e raccolti in `docs/01-prodotto/fonti-e-requisiti.md`.
- Architettura (`docs/02-architettura/`), ADR-002…006, modello dei dati e piano dei conti, API.
- Codice in `services/wallet-core/`: ledger a partita doppia con catena di hash, catalogo dei bucket, motore regole, interfaccia bancaria con tre partner simulati (IMEL, IP, banca), servizio wallet (ricariche, SDD, welfare con quattro occhi, cashback, premi, liquidazioni, recuperi, chiusura serale, rete limitata), vault dei dati personali cifrato, connettore di cassa, API REST.
- Test: 34 verdi, tra cui i sei scenari dei clienti end-to-end; demo narrata (`npm run demo`).
- Specifiche per cliente (`docs/03-specifiche/`), mappa normativa, threat model, piano dei penetration test, runbook.

### Scelte fatte senza Ivan (da confermare)
- Ricarica SDD spendibile solo dopo l'incasso; storno successivo → credito verso il cliente e blocco del wallet.
- Ordine di consumo MyPass: credito premio, cashback, saldo. Scadenze 90 e 180 giorni.
- Cashback Gulliver come sconto finanziato da Gulliver, valido 365 giorni, solo nei suoi punti vendita.
- Connettore di cassa «Argentea-like»: forma plausibile, non la specifica vera.

### Aperto
- Collegamento GitHub di Claude (domani con Francesco).
- Revisione del codice da parte del team di Francesco; poi ambiente AWS R&D e penetration test.

## 5 dicembre 2026, notte · secondo blocco

### Fatto
- Console web della demo per mercoledì (`npm run console`, poi `/console`): wallet e saldi per circuito, cassa con QR e conferma, ricarica da bonifico, chiusura serale, quadrature, eventi. Stile OneGroove.
- Export CSV: buoni welfare per VdA per te, prospetto mensile per Immergas (protetti dalle formule).
- Protezioni: un partner vede solo i wallet del proprio circuito (T11); limite di richieste per chiave (T12).
- Contratto OpenAPI (`docs/02-architettura/openapi.yaml`).
- Test: 38 verdi.

## 5 dicembre 2026, mattina · risposte di Ivan alle cinque scelte

### Deciso (Ivan, 9:25)
1. Ricarica SDD: lo zero rischio resta l'impostazione predefinita, ma il cliente deve poter scegliere l'anticipo della disponibilità prima dell'incasso.
2. Ordine di consumo: proposto in automatico, ma il cliente e l'utente finale possono scegliere il proprio. La scadenza del credito è un parametro del cliente: da 1 giorno («vale solo domani») a nessuna scadenza.
3. Gulliver: scadenza e perimetro (territorio, rete) li sceglie il cliente.
4. Connettore di cassa simulato: va bene per ora; si disegna puntualmente con le specifiche di Argentea o di altri player.
5. Demo riservata; poi eventualmente un mini team R&D con 1–2 sviluppatori di fiducia di Francesco.
- In più: i moduli del wallet si configurano per cliente, con regole proprie; un cliente può usare anche una sola funzione (Immergas: premio sull'IBAN).

### Fatto
- ADR-007 e implementazione: politica di rischio sulle ricariche con tetto per wallet, ordine di consumo a tre livelli, validità per bucket e per singolo accredito, perimetro configurabile, moduli per circuito, permessi e audit.
- Immergas e Michelin configurati con i soli moduli di accredito e liquidazione.
- Test: 45 verdi (7 nuovi sulle scelte del cliente).

## 5 dicembre 2026, ore 10 · prodotto e personalizzazioni

### Deciso (Claudio e Ivan, 9:38)
- Distinguere le componenti di prodotto da quelle custom per cliente, per capitalizzare il lavoro e scalare. La Wallet Platform v2 è un prodotto.
- Modello operativo indicato da Ivan: una struttura IT snella e senior che verifica le scelte architetturali e il codice di Claude, più un team di Account che raccoglie dai clienti i requisiti delle funzionalità.

### Fatto
- ADR-008: tre strati (nucleo di prodotto, configurazione del cliente, adattatori) e la regola «nessun nome di cliente nel codice del nucleo».
- Verifica sul codice: circa 3.000 righe di nucleo senza rami per cliente; i sei clienti sono solo configurazione (circa 200 righe).
- Test di architettura che ferma la build se il nucleo si lega a un cliente; provato con una violazione simulata. Test: 47 verdi.

## 5–6 dicembre 2026, notte · moduli di evoluzione (mandato di Ivan delle 18:08)

### Fatto
- Analisi funzionale dei cinque moduli (`docs/01-prodotto/evoluzione/`): meccaniche (regole, concorsi e instant win, livelli, sfide, attività), donazioni, obiettivi, rate e dilazioni, comunicazioni e consensi. Backlog prioritizzato fino alle 9:00.
- Architettura (`docs/02-architettura/evoluzione-architettura.md`) e ADR-009…014.
- Nucleo: bucket GOAL, sei primitive nuove, evento di pagamento arricchito (ADR-010). I 47 test esistenti restano verdi.
- Pacchetto `services/engagement`: hub degli eventi, meccaniche, concorsi, donazioni, obiettivi, rate, comunicazioni e assistente; API REST montate sul server del prototipo; demo narrata `npm run demo:evoluzione`; OpenAPI aggiornato.
- Test: 73 verdi (26 nuovi, tra cui 5 scenari end-to-end che finiscono con la quadratura).
- Bug trovato e corretto dal test dell'API: dopo una consegna a vuoto l'hub non consegnava più gli eventi.

- Backlog oltre i cinque moduli: ricarica con carta (ADR-015), webview white label, offerte degli esercenti, pagamenti tra utenti e salvadanaio di gruppo, segmentazione e propensione v0, pagoPA via PSP, pass Apple e Google, conti per figli. Restano gift card e scontrino digitale.
- Test finali: 85 verdi, 0 falliti; le due demo e l'API partono.

### Decisioni prese senza Ivan
- Registro completo in `docs/00-governance/decisioni-notte-6-dicembre.md`, con alternativa scartata e chi deve confermare.

## 5–6 dicembre 2026, notte · seconda parte (richieste delle 20:03–23:29)

### Fatto
- Test end-to-end via HTTP (`npm run e2e`: 34 controlli), OnePage e film demo.
- Webview Flutter di MyPass e concorsi del motore SDM (ADR-016).
- Gift card con scadenza parametrica, scontrino digitale, SDD per obiettivi/rate/risparmio, federazione di circuiti (iMamma), indice di affidabilità, documenti legali dalla configurazione.
- HCE, app nativa ValléePay, ricariche da Satispay/PayPal/Revolut/Bancomat Pay/open banking, network familiare, ricevute ed estratti, portali esercente/istituzione/azienda.
- Bucket Risparmio con partner agnostici, euro digitale segregato, buoni pasto Toduba e ticketing.
- Analisi 11–24, ADR-016…025, specifica OpenAPI estesa a tutti gli endpoint.
- Test: 103 verdi; e2e 34/34; console con tutte le funzioni provata nel browser.

### Decisioni prese senza Ivan
- Sezione «Seconda parte della notte» del registro decisioni.

## 6 dicembre 2026, sera · gap Jakala/IsyBank (mandato di Ivan delle 19:40)

### Fatto
- Integrazione partner: OAuth2 client credentials con token legati al certificato, verifica JWT del partner, punti esterni con riserva/conferma/rilascio, QR firmati, checkout online, rimborsi proporzionali, eventi SELL/REFUND su broker SASL_SSL + SCRAM-SHA-512 (ADR-027…029).
- Commissioni a regola con franchigia e soglia, canoni, operazioni a preventivo, lead premium, revenue sharing ed estratto mensile (ADR-030).
- Sicurezza e privacy: MFA TOTP per gli operatori, blocco e inattività, sessioni limitate e ruotate, audit a catena SHA-256 con archivio e purge, retention per tenant, scansione segreti, SBOM CycloneDX, governo dell'IA (ADR-031…033).
- Caso di prova del benchmark (50 € = 20 € in punti + 30 €) alla cassa e online, con storno, reso e chiusura serale, su IMEL e su banca digitale con SCT Inst.
- Test: 124 verdi.

### Restano fuori dal prodotto
- Client Kafka reale, integrazioni di cassa reali, penetration test, infrastruttura e DR, procedure organizzative (ISMS, DPA, DORA).

## Notte del 6–7 dicembre 2026 · relazioni, territori e dati (mandato di Ivan delle 22:43)

### Fatto
- Percorsi di fedeltà a visite: stagione dei comprensori con giornate tranquille, instant win, impianti collegati con consenso, Grand Tour e finale; scoperta del territorio con botteghe, artigiani, zone e quattro stagioni (ADR-034).
- Gift card multicanale di circuito, di esercente e di comprensorio, con ordini B2B, piattaforme welfare, codici, acquisto in app e scheda fiscale (ADR-035).
- Nucleo del marketplace dei brand: livelli di permesso, clean room, campagne con gruppo di controllo, dividendo, fee in contabilità, uplift (ADR-036).
- 29 rotte API nuove; test: 129 verdi.
- Benchmark internazionale e strategia in una relazione Word con OnePage (fuori dal repository).

### Decisioni prese senza Ivan
- Punti di stagione non monetari; premi solo da budget prefinanziati.
- Commissioni dei distributori fatturate e non trattenute.
- Fee del marketplace registrata come ricavo del pool; ripartizione con i circuiti da decidere.

## 7 dicembre 2026, mattina · risposte di Ivan
- Quota della fee del marketplace al circuito: parametro da 0% a 100%, per circuito con eccezioni per brand; la fee si divide in due conti di ricavo.
- Titolarità dei dati: parametro per circuito (FinGroove se app e circuito sono nostri, il proprietario del circuito altrimenti; titolare del livello condivisione configurabile).
- Gift card di circuito: prepagato, debito dell'emittente verso il titolare fino all'uso; prospetto del prepagato per emittente.
- Test: 129 verdi.

## Notte dell'8–9 dicembre 2026 · GolfGroove, il gestionale del circolo (mandato di Ivan delle 21:10)

### Fatto
- Nuovo servizio `services/golfgroove/`: nucleo condiviso tra browser e server, comandi registrati, circolo salvato come punto di partenza più giornale (ADR-041).
- GolfPay con saldo multiuso e credito palline monouso (parametri), scadenze FIFO; quadratura giornaliera con sette tipi di differenza e correzioni proposte.
- Segreteria (import CSV con minimizzazione, quote e rate), cassa, distributore, tee sheet, gare con WHS e premi di buca, punti e catalogo con fondo premi, valore del socio e simulatore delle quote.
- Sei agenti a regole con evidenze e comandi da approvare; bozze mai inviate.
- API HTTP multi-circolo con isolamento per chiave; web app in un unico file HTML (esbuild) con sandbox nel browser (ADR-042).
- Proposta di ambiente cloud AWS per Francesco (ADR-043). Specifica e copione della demo di lunedì 14/12 in `docs/03-specifiche/golfgroove/`.
- Test: 164 verdi (30 nuovi: 28 di GolfGroove e 2 di architettura).

### Decisioni prese senza Ivan
- Default fiscali: saldo GolfPay multiuso, credito palline monouso, quote di segreteria al 22%: tutti parametri, da confermare con il commercialista del circolo.
- Commissione calcolata sul transato GolfPay (spese e quote pagate con GolfPay).
- Nella demo il nome dei punti è «Birdie», da approvare con Giorgio; nel prodotto il default è «Punti».
- Le viste usano ruoli (direzione, segreterie, socio), non i nomi delle persone del circolo pilota.

## 9 dicembre 2026, mattina · comunicazioni senza SMS (richiesta di Ivan delle 8:42)
- Modulo comunicazioni: ordine dei canali per socio (app, WhatsApp con consenso, email, SMS per ultimo), servizio e promozione, costi parametrici con confronto contro i soli SMS, bozza e invio simulato, messaggio nell'app del socio (ADR-044).
- Prezzi pubblici verificati: WhatsApp Italia 0,0248 € servizio e 0,0658 € marketing (Meta, dal 1/10/2026) più 0,005 $ Twilio; SMS Italia Twilio 0,0927 $ a segmento.
- Test: 169 verdi.

## 9 dicembre 2026, 9:47 · comunicazioni: canale successivo solo se non letto (indicazioni di Ivan)
- Ordine di default app, email, WhatsApp di servizio, SMS; il successivo solo se il messaggio non è letto entro l'attesa del canale. Ordine e attese sono parametri del circolo.
- Costi variabili a carico del circolo, con tetto mensile facoltativo; costo atteso, caso peggiore e confronto con i soli SMS.
- Simulazione deterministica delle letture; lettura dal socio nell'app.
- Test: 171 verdi.

## 9 dicembre 2026, pomeriggio · dossier di passaggio a Francesco (indicazioni di Ivan dopo l'approvazione del budget R&D)
- Nuova cartella `docs/06-produzione`: codice, architettura, ambienti e cloud, sviluppo e rilascio, organizzazione, team agentico, sicurezza, piano e budget, domande aperte, esito della riunione del pomeriggio con Claudio e Francesco.
- ADR-045 (ambienti e landing zone AWS a Milano, sostituisce ADR-043) e ADR-046 (team agentico).
- Cartella `infra/` in Terraform: organizzazione con quattro SCP, moduli, produzione e sandbox. Scansione Checkov: 413 controlli superati, 0 falliti, 41 eccezioni motivate. Terraform non eseguito: l'ambiente di lavoro non poteva scaricarlo.
- Fuori dal repository: Word del dossier, slide del kick-off ed Excel del budget, per lo SharePoint di FinGroove.
- Dopo lo SteeCo e le indicazioni di Ivan delle 17: presidio umano su codice, architettura, infrastruttura e sicurezza; confronto dei costi con le strutture tecniche di oggi; verifica di Francesco su codice, architettura e copertura funzionale del wallet (responsabile della domanda: Ivan); riuso dei componenti SDM a tappe; dipendenze Fabrick, Banca Sella, Flowe, Promo Suite.
- Punto aperto principale: cosa coprono i 50.000 € citati da Claudio.

## 9 dicembre 2026, sera · governance a livelli, fabbrica degli agenti, ledger su PostgreSQL (indicazioni di Ivan delle 18)
- Governance a livelli L1, L2, L3 nel codice: catalogo di 35 controlli mappati sulle norme, livello per progetto, verificatore nella pipeline, profilo Terraform per livello (ADR-047).
- Fabbrica degli agenti: `CLAUDE.md`, otto agenti con registro e proprietari, rapporto del mattino, workflow GitHub per test, sicurezza, infrastruttura e agenti.
- Ledger su PostgreSQL 16 con regole, sola aggiunta e ruoli nel database; provato su un PostgreSQL vero anche con otto connessioni parallele (ADR-048).
- Tracciamento delle richieste compatibile con OpenTelemetry (ADR-049); tipi del wallet separati, backlog 001 per dividere il servizio.
- Documenti 11 (governance e prove) e 12 (azienda AI-native). Test: 195 verdi.
- Non eseguiti: Terraform e pipeline GitHub (servono gli account); installare un PostgreSQL in WASM per i test è stato rifiutato dal controllo automatico, si è usato il PostgreSQL 16 già presente nell'ambiente.

## 9 dicembre 2026, sera · lettura della posta
- Aggiornate le specifiche MyPass (sezione 11, stato dell'integrazione dopo la call tecnica del 9/12), Gulliver (sezione 9, API per Interlaced), ValléePay (sezione 10) e Jakala (stato della qualifica).
- Nuovo registro `docs/00-governance/azioni-aperte.md`.
- Da notare: il modello MyPass concordato (RESERVE sincrona, COMMIT, bonifico) è diverso da quello del prototipo; va riallineato prima che il prototipo diventi la base del prodotto.

## 10 dicembre 2026 · presentazioni e LoyalPay
- LoyalPay v6.0 per l'incontro con Promotica: filo logico di Giorgio nel layout scuro, senza elementi da credito al consumo, dato di mercato verificato. Stato e ipotesi in `docs/03-specifiche/loyalpay/README.md`.
- Modello presentazioni FinGroove 2026 con quattro registri (Tech, Premium, Semplice, Istituzionale) in `docs/00-governance/brand/modelli/`, regole in `docs/00-governance/brand/presentazioni.md`, sorgenti in `tools/presentazioni/`.
- Nuovo agente `presentazioni` nel registro (nove agenti attivi).
- Modello caricato da Ivan nel canale Teams «MarCom».

## 10 dicembre 2026 · iMamma
- Preparati per l'incontro con Elisa Tattoni dell'11/12: presentazione v1.1, prototipo iMamma Wallet, video di 66 secondi, business case della NewCo e OnePage interno. Stato e punti aperti in `docs/03-specifiche/imamma/README.md`.
- Dalla call Claudio–Ivan: obiettivo exit di iMamma in due anni, schema NewCo 70/30 con conferimenti FinGroove per circa 3 M€.

## 17–18 dicembre 2026, notte · il lavoro di Cristiano nella piattaforma
- Il prototipo v6 della console e l'analisi funzionale v0.1 di Cristiano entrano nel repository (`tools/prototipi/platform/`, `docs/03-specifiche/platform/`).
- ADR-059: sette aree, cinque ruoli, cosa configura il cliente e cosa resta a SDM (concorsi, DPR 430/2001), l'agente prima di tutto come Analista, misura sempre contro il gruppo di controllo.
- Mappa dei 23 requisiti di Cristiano sui servizi esistenti, risposta ai suoi 24 commenti e backlog P0, P1, P2.
- ADR-058: wallet su conti comuni con FinGroove emittente unico, come da parere di Giulio del 16–17/12 (richiesta di Lorenzo di fissare le regole in un ADR). La specifica di Cristiano è mappata requisito per requisito sul codice (R01–R17).
- Correzione di linguaggio importante: non «fondi del circuito» ma «copertura attribuita al circuito».
- ValléePay: backlog verso il lancio del 15/3 con le decisioni dei contratti del 17/12 e della call con Cristiano (`docs/03-specifiche/valleepay/backlog.md`).

## 18/12/2026 · LoyalPay: le quattro richieste di Toscani
- ADR-060: selezione su due dimensioni (probabilità di completare il piano ed effetto netto del premio), quattro gruppi di clienti, regola di invito con i motivi, economia del piano parametrica, fondo rischi a 1,5 volte la perdita attesa con stress, chi rallenta allunga il piano.
- `premio-anticipato.ts` con test: ritrova i 155 € dell'esempio della proposta; su dati sintetici la regola combinata completa il 68% dei piani (54% a caso) e trattiene 64 carte in più ogni 1.000 premiate (42 con la sola probabilità di completare).

## 18/12/2026 · Data strategy e modelli per lo SteeCo
- Documento tecnico per Francesco e Claudio (Word, sorgente in `tools/presentazioni/steeco-data-strategy/documento-tecnico.cjs`): problema formale (μ₁, τ, regola congiunta), principi e modalità di accesso ai dati, architettura a zone con il registro del wallet come fonte delle etichette, modelli e risultati sintetici, come apprende (riaddestramento mensile, controllo ed esplorazione contro l'auto-conferma, champion e challenger), cancelli di fiducia, limiti.
- Slide divulgative per lo SteeCo (`steeco-data-strategy/build.cjs`), chiuse dalla purpose. Aggiunta la purpose anche alle quattro risposte per Promotica (v1.1).

## 18/12/2026 · Sito v5: un solo account, due porte
- ADR-057, aggiunta: due porte nel sito («Per chi integra», «Per chi vuole vedere la piattaforma») verso lo stesso modulo con l'interesse già scelto (`?uso=api|demo`); dopo il primo accesso chi ha chiesto le API arriva sul riferimento API, chi ha chiesto la prova nel suo ambiente. Test aggiornati.
