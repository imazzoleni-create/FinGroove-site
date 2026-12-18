# OneGroove Platform · come il lavoro di Cristiano entra nell'architettura

Versione 0.1 · 18/12/2026 · ADR-059

## I materiali
| Materiale | Dove |
|---|---|
| Prototipo interattivo v6 (17/12) | `tools/prototipi/platform/onegroove-prototipo-v6.html` |
| Analisi funzionale e specifiche di prodotto v0.1 | `analisi-funzionale-v0.1.md` |
| Commenti e suggerimenti di prodotto (19 sulla piattaforma, 5 sul prodotto) | sezione «I commenti di Cristiano, uno per uno» qui sotto |
| Specifica del wallet su conti comuni | `docs/03-specifiche/wallet/multi-tenant-conti-comuni.md` e ADR-058 |

Il prototipo nasce dalla console GDO dell'11/12 (`tools/prototipi/gdo/`). Cristiano l'ha portata a:
- sette aree;
- cinque profili di accesso;
- un caso guida completo, «Merenda in doppio»: buono da 2 € per due confezioni nello stesso scontrino, con 12.000 carte in offerta e 3.000 di controllo;
- CRM con tre database;
- percorsi a nodi;
- libreria di messaggi multicanale;
- Analista;
- Operations per concorsi e pagamenti.

## I requisiti, uno per uno
Legenda: **c'è** = il motore esiste e va solo esposto in console; **estendere** = esiste in parte; **nuovo** = da fare.

| Requisito | In breve | Dove vive | Stato |
|---|---|---|---|
| RF-01 | Ambiente e permessi verificati sul server, anche su API, export e allegati | `sandbox` (ruoli e sessioni, ADR-053) | estendere: verifica per risorsa su export e allegati |
| RF-02 | Chi crea, chi approva, chi attiva; configurabile per progetto | `orchestrator` (contenuti approvati a quattro occhi), `agente` (approva e avvia) | estendere: flusso di approvazione per progetto |
| RF-03 | Operations vede le pratiche; l'approvatore non convalida sé stesso; IT senza dati personali | `wallet-core` (quattro occhi), ADR-031 | estendere: ruolo IT senza accesso ai dati |
| RF-04 | Ogni report dichiara fonte, granularità, periodo, aggiornamento, copertura | `retail-analytics` (report) | estendere: metadati di provenienza su ogni report |
| RF-05 | Non sommare valori di natura diversa; transato per progetto | bucket segregati (ADR-003) | c'è nel wallet; da rispettare nei cruscotti |
| RF-06 | Progetto con fonte responsabile, regole, stati, proprietario; esterno o configurabile | — | nuovo: oggetto «progetto» trasversale |
| RF-07 | Risultato della promozione indipendente dalla comunicazione | `orchestrator` (finestra di attribuzione dichiarata) | c'è |
| RF-08 | Registro delle emissioni di buoni: idempotenza, budget, scaduti, conferma di cassa | `wallet-core` (bucket buoni, idempotenza), `orchestrator` (budget) | estendere: conferma di utilizzo dalla cassa (connettore touchpoint, ADR-005) |
| RF-09 | Analisi acquisti: scontrini, righe, frequenze, co-acquisti, insegne, regioni | `retail-analytics` (scontrini riga per riga, ADR-052) | c'è |
| RF-10 | Misura su tutti gli assegnati, gruppo e finestra dichiarati | `orchestrator` e `retail-analytics` (effetto netto con margine al 95%) | c'è |
| RF-11 | Sincronizzazione dei soli contatti idonei; revoca non riabilitata da eventi vecchi | consensi per finalità e canale con storico (ADR-013) | estendere: flusso di adesioni da concorsi |
| RF-12 | Scheda profilo completa, ricerca, filtri, qualità, conservazione | `orchestrator` (profilo pseudonimo), vault (ADR-032) | estendere: vista tabellare per il cliente titolare |
| RF-13 | Filtri con campi e operatori ammessi; liste salvate versionate | `orchestrator` (pubblici dichiarativi, elenco chiuso di campi) | c'è |
| RF-14 | Prima dell'invio ricontrollo di preferenze e canale; conteggi separati; niente recapiti doppi | `orchestrator` (decisione per invio), politica di contatto | estendere: deduplica per recapito normalizzato |
| RF-15 | Ambito del percorso confermato; messaggi versionati | `orchestrator` (percorsi versionati, contenuti con stato) | c'è |
| RF-16 | Validazione prima dell'invio: destinatari, campi, canale, costi | `agente` (controlli statici), ADR-044 (costi) | c'è |
| RF-17 | Esiti di consegna separati dalla conversione | `orchestrator` (esiti come eventi, misura sull'obiettivo) | c'è |
| RF-18 | Prova di struttura, scenari di prova, traccia per profilo | `agente` (prova sul gemello), `orchestrator` (motivi per decisione) | c'è |
| RF-19 | Versioni attive immutabili, pause, retry, idempotenza | `orchestrator` | estendere: pausa e ripresa in console |
| RF-20 | Analista su metriche e fonti consentite; rifiuta domande senza denominatore | `retail-analytics`, lettore dell'agente (ADR-055) | nuovo: catalogo semantico delle metriche |
| RF-21 | Il cliente vede il transato del progetto, non riconciliazioni e sospesi | `wallet-core` (estratti per circuito) | estendere: vista cliente separata dalla console operativa |
| RF-22 | Segreti protetti, permessi minimi, log senza dati sensibili, ambienti separati | ADR-045, ADR-047, ADR-049 | c'è nel disegno; da provare in produzione |
| RF-23 | SLA, retry, idempotenza, conservazione | runbook, ADR-032 | estendere: SLA per connettore |

## I commenti di Cristiano, uno per uno
| # | Commento | Risposta |
|---|---|---|
| 1 | Accesso con secondo fattore | Accolto. Il secondo fattore vale per tutti gli utenti della console (ADR-059, punto 2). |
| 2 | Segmentare la promo per fare test A/B | C'è già nel motore: gruppo di controllo per ogni esecuzione. La console lo mette in primo piano. |
| 3 | Un solo tipo di inserimento; obiettivi nel linguaggio del trade | Accolto: scontrino medio, unità per scontrino, acquisto multiplo e vendita abbinata entrano nel catalogo dell'agente. Input a scelta o liberi, non misti. |
| 4 | L'agente non riconosce l'obiettivo «contest kids, volume per trip e acquisto multiplo» | Accolto. La frase diventa un caso di prova del lettore; la versione con modello linguistico (ADR-055 v2) deve riconoscere gli obiettivi composti. |
| 5 | Non si può parlare di premio se non è dato a tutti; l'agente come Analista | Accolto: è il punto 3 e il punto 5 dell'ADR-059. |
| 6 | La campagna presuppone logiche che il trade vuole gestire a mano | Accolto: ogni parametro della proposta è modificabile prima della prova. |
| 7 | Il percorso a nodi piace, ma è macchinoso e costa in token | Accolto: designer deterministico, AI facoltativa. |
| 8 | Il percorso «Aumentare spesa e frequenza» non si attiva | Difetto da riprodurre nel prototipo; nella sandbox i controlli dicono sempre cosa manca. |
| 9 e 14 | Accesso alle anagrafiche, non solo ai numeri; vista tabellare con filtri per periodo e promo | Accolto per il cliente titolare dei dati, con permessi ed export tracciati (RF-12). |
| 10 | Raccogliere push, email e WhatsApp sotto «Messaggi e push», con la scelta del metodo | Accolto nella struttura della libreria messaggi. |
| 11 | Instant win e altre manifestazioni a premio sono regolate dal DPR 430/2001 | Accolto: nella console del cliente solo buoni, timbri e member-get-member; concorsi e instant win restano a SDM. |
| 12 | Costo per messaggio poco chiaro | Accolto: costi da listino dei connettori (WhatsApp, SMS, push dell'app) come nell'ADR-044, con il tetto mensile. |
| 13 | «Ogni persona raggiunta ha speso in media 46 € in più» è la leva più forte | Accolto: è il risultato principale di ogni iniziativa (ADR-059, punto 6). |
| 15 | I dati reali degli scontrini di PromoSuite non vengono letti | Accolto: connettore PromoSuite in P1, con un caso studio anonimizzato per la prova. |
| 16 | Buoni con gruppi di controllo sì, concorsi no; accessi separati cliente e SDM | Accolto: è il punto 3 dell'ADR-059. |
| 17 | La console non parla con l'engagement delle app (GolfGroove, iMamma) | Accolto: gli eventi delle app entrano nel motore come eventi; nuova categoria «Esperienze nelle app». |
| 18 | Manca l'operations dei pagamenti | C'è nel wallet (sospesi, quattro occhi): si espone nell'area Operations (ADR-058). |
| 19 | Valutare Magnews come partner | Accolto come connettore «percorso esterno» per chi lo usa già. |
| P1 | Layout standard e sezione «vantaggi» personalizzabile per verticale | Accolto: stessa regola delle app GolfGroove (base comune, verticale personalizzato). |
| P2–P3 | Aspetto troppo «da AI»; passaggio con il team UX/UI e documento dei requisiti | Accolto: passaggio con il design system FinGroove prima del pilota. |
| P4 | Partire dall'Excel della RFP, poi una matrice per area | Accolto: è il formato del backlog qui sotto, da portare nella matrice. |
| P5 | App dell'esercente come Satispay | Accolto nel backlog del wallet, collegato a ValléePay. |

## Backlog della console
**P0 · Fondazioni (prima di qualsiasi dato reale)**
1. Ruoli dell'ADR-059 con verifica sul server su ogni risorsa, export compresi; secondo fattore per tutti.
2. Oggetto «progetto» trasversale (RF-06): fonte, regole, stati, proprietario, configurabile o solo report.
3. Metadati di provenienza su ogni report (RF-04).
4. Consensi e adesioni dai concorsi con il flusso di RF-11.

**P1 · Pilota**
1. Buoni e sconti con gruppo di controllo, approvazione e conferma dalla cassa (RF-08).
2. CRM con vista tabellare, pubblici e percorsi; invio email controllato.
3. Analista con catalogo semantico delle metriche (RF-20).
4. Operations: concorsi (moderazione) e pagamenti (sospesi e quattro occhi).
5. Connettori: PromoSuite, Brevo, Twilio, push delle app; Magnews come percorso esterno.

**P2 · Evoluzione**
1. Motore loyalty configurabile dalla console: regole earn e burn, livelli, catalogo, scadenze.
2. CRM evoluto: identità risolta con controllo, centro preferenze, profilazione progressiva.
3. Agente delle campagne per il cliente, dopo la validazione del team.
4. App dell'esercente.

## Decisioni da chiudere con Cristiano, Lorenzo e Francesco
1. Quali iniziative il cliente configura da solo, quali con approvazione FinGroove/SDM, quali solo in report.
2. Chi governa identità e consensi; quali chiavi esistono davvero in ogni fonte.
3. Canali e fornitori del pilota; chi possiede il percorso e chi invia.
4. Il primo programma loyalty da supportare e con quali meccaniche; cosa è nostro e cosa integrato.
