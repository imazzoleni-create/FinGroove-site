# Wallet multi-circuito su conti comuni · specifica di Cristiano e mappa sul codice

Versione 0.1 · 18/12/2026 · ADR-058

## Da dove viene
Cristiano Danne ha scritto il 17/12 la specifica tecnica «Wallet multi-tenant su conti comuni», inviata a Lorenzo e Francesco con Claudio e Ivan in copia. La specifica è indipendente dal fornitore bancario e tiene separata la logica del wallet da quella dei connettori. Questo documento:
- la riassume;
- la allinea al parere di Giulio (ADR-058: FinGroove emittente e unica controparte);
- dice, requisito per requisito, cosa c'è già nel codice.

## La specifica in sintesi
- **Componenti:**
  - orchestratore con API e idempotenza;
  - motore wallet con ledger a partita doppia;
  - motore di copertura e regolamento;
  - connettore bancario con adattatori per fornitore;
  - operations e reporting, che non toccano i saldi.
- **Identità:** una persona può avere un account in più circuiti. Il collegamento anagrafico unisce solo la vista, mai i saldi.
- **Entità:** circuito e strumento, wallet e conti di saldo, esercente e convenzione, conto bancario e pool, scrittura e righe, ordine e riserva, debito verso l'esercente e payout, movimento bancario e abbinamento, eccezione e audit. Gli importi sono interi in centesimi.
- **Conti fisici:**
  - A per incasso e rimborso;
  - B per la copertura;
  - C per il regolamento.

  Ruoli configurabili; invarianti di quadratura per conto, per circuito e prima di ogni payout.
- **Operazioni:**
  - CREATE_WALLET, GET_BALANCE;
  - RESERVE, REDUCE/CANCEL, COMMIT;
  - REFUND, GET_OPERATION.

  Hanno stati espliciti, errori tipizzati e una chiave di idempotenza.
- **Flussi:**
  - ricarica su IBAN unico, con causale che identifica il wallet;
  - riserva e addebito;
  - copertura, giroconti e payout;
  - giornata tipo con quadratura;
  - anomalie e storni.
- **Connettore ed eventi:** contratto interno uniforme, capacità per adattatore, inbox e outbox, nessuna garanzia di «esattamente una volta».
- **Riconciliazione e console:** esecuzioni ripetibili, coda delle eccezioni, quattro occhi, audit in sola aggiunta.

## Una correzione di linguaggio, per il parere di Giulio
La specifica parla di «fondi di un circuito» e di «quota di spettanza» per circuito. Con il parere di Giulio, i fondi sono di FinGroove e il circuito ha una **copertura attribuita** nel ledger. La regola tecnica non cambia: un circuito non paga i debiti di un altro con la sua copertura. Cambia la parola, ed è la parola che i contratti e la Banca d'Italia leggeranno (ADR-058, punto 1.4).

## Requisito per requisito
Legenda: **c'è** = presente e provato; **estendere** = presente in parte; **manca** = da fare.

| ID | Requisito della specifica | Nel codice oggi | Stato |
|---|---|---|---|
| R01 | Ledger: partite bilanciate, importi interi, storno senza modifica | `ledger.ts` e `ledger-pg.ts` (ADR-002, ADR-048): partita doppia per unità, sola aggiunta imposta dal database, un solo storno per scrittura | c'è |
| R02 | Isolamento per circuito: payout di T01 in attesa anche se il conto ha fondi di T02 | pool, bucket per circuito, `WAITING_FUNDING` sui payout dei fondi | estendere: quota attribuita per circuito dentro lo stesso conto e il test del caso «C con 500 € di T02» |
| R03 | Concorrenza e idempotenza: 100 riserve da 2 € su 100 € danno al massimo 50 OK | idempotenza e `IDEMPOTENCY_CONFLICT` nel ledger; concorrenza provata con otto connessioni su PostgreSQL | estendere: chiave di idempotenza anche sui comandi API; test delle 100 riserve |
| R04–05 | Abbinamento e sospesi: riferimento ambiguo resta in sospeso, evento doppio accredita una volta, restituzione a quattro occhi | ogni bonifico entra in sospeso e poi si abbina (`pool:{p}:suspense`); quattro occhi sulle proposte di abbinamento dei fondi welfare | estendere: quattro occhi anche sulla restituzione al mittente |
| R06–07 | Copertura e payout: giroconto in transito non abilita C, lotto con esito per riga | regolamento serale verso gli esercenti, debito per esercente e pool | manca: ruoli A, B, C, giroconti con due gambe, esito per riga del lotto |
| R08 | Quadratura: evento perso recuperato dall'estratto, differenza non attribuibile blocca il pool | chiusura serale e quadratura per pool | estendere: esecuzioni numerate con punto di arrivo, blocco del pool |
| R09 | Connettore e timeout: nessun doppio invio dopo un crash, stato UNKNOWN che non libera fondi | `BankingPort` con capacità (ADR-004); identificativo End-to-End come chiave dei pagamenti | estendere: stato UNKNOWN, ricerca per riferimento, capacità mancanti con procedura controllata |
| R10–11 | Console e audit: chi propone non approva, IBAN cambiato invalida l'approvazione | quattro occhi, audit con catena di hash, MFA degli operatori (ADR-031) | estendere: invalidazione su cambio IBAN |
| R12 | Reporting per periodo, circuito, strumento, esercente | estratti per sponsor ed esercente, contatore della rete limitata | estendere: export unico con filtri e somma per emittente (soglia di notifica) |
| R13 | Secondo adattatore con gli stessi test di contratto | tre adattatori simulati con comportamenti diversi (ADR-004) | c'è nel prototipo; serve l'adattatore Fabrick reale |
| R14 | Resi e chiusura: reso dopo payout, storno di ricarica già spesa, chiusura bloccata con pendenze | rimborsi proporzionali, storno SDD dopo il regolamento | estendere: reso dopo payout come credito verso l'esercente, chiusura del wallet |
| R15 | Migrazione e ripristino senza duplicazioni | — | manca: serve per migrare i wallet MyPass da Flowe |
| R16 | Carico e operabilità | prove di concorrenza del ledger | manca: prove di carico e runbook con evidenze |
| R17 | Stessa persona e stesso IBAN in tre circuiti: saldi isolati | wallet per circuito; nessun collegamento automatico | estendere: test esplicito dei tre circuiti |

## Cosa entra subito nel backlog di TechGroove
1. **REDUCE** sulla riserva (rilascio parziale prima del COMMIT), necessario per MyPass.
2. **Stato UNKNOWN del payout** e regola «mai reinviare alla cieca».
3. **Quota attribuita per circuito** dentro lo stesso conto, con il test R02.
4. **Ruoli dei conti** (incasso, copertura, regolamento) e giroconti con due gambe.
5. **Test R03 e R17.**
6. **Inbox e outbox degli eventi bancari**, esecuzioni di riconciliazione numerate.

Decidono Francesco e Lorenzo l'ordine; il resto segue la migrazione MyPass e l'adattatore Fabrick.
