# ADR-058 · Wallet multi-circuito su conti comuni, con FinGroove emittente unico

- **Stato:** proposta (Claude, notte del 17–18/12/2026, su richiesta di Lorenzo del 17/12 di fissare le regole in un ADR); decidono Ivan (prodotto) e Francesco (architettura), con il parere di Giulio sul perimetro regolamentare
- **Data:** 18 dicembre 2026
- **Collegata a:** ADR-002 (ledger a partita doppia), ADR-003 (bucket segregati), ADR-004 (interfaccia bancaria), ADR-017 (federazione di circuiti), ADR-030 (commissioni), ADR-048 (ledger su PostgreSQL)
- **Fonti:** specifica «Wallet multi-tenant su conti comuni» di Cristiano (17/12, in `docs/03-specifiche/wallet/multi-tenant-conti-comuni.md` con la mappa sul codice); thread «Compliance nuovo modello Wallet FinGroove 2.0 (LNE/LNP)» con Giulio e Lorenzo, 14–17/12

## Contesto
Il Wallet 2.0 tiene nel ledger FinGroove i saldi di più circuiti a spendibilità limitata (MyPass, ValléePay, Gulliver e i successivi). Le banche e gli istituti (Flowe oggi, Fabrick domani) eseguono solo le entrate e le uscite sui conti intestati a FinGroove.

Lorenzo ha chiesto se questa configurazione regga. Il dubbio riguarda in particolare un conto unico che contiene «denaro di sottoproprietari» non visibili alla banca. Giulio ha risposto il 16 e il 17/12. Il modello è lecito a queste condizioni:
- **FinGroove è l'unica controparte** di utenti ed esercenti;
- i fondi sui suoi conti sono **di FinGroove**, come corrispettivo del valore emesso;
- **ogni circuito ha marchio, convenzioni, saldo e limiti tecnici propri**, senza trasferimenti di valore tra un circuito e l'altro.

La configurazione da evitare è quella in cui il denaro resta dei titolari dei circuiti e FinGroove lo gira ai loro esercenti: servirebbe una licenza.

Cristiano ha scritto la specifica tecnica del wallet su conti comuni: ledger, stati, funding, payout, riconciliazione, console. Gran parte esiste già in `services/wallet-core`. Questo ADR fissa le regole e le parole da usare, perché la specifica e il codice dicano la stessa cosa del parere.

## Decisione proposta

### 1. Chi possiede che cosa
1. **FinGroove emette il valore di ogni circuito in nome proprio.** Il bonifico o l'SDD dell'utente compra il valore: il denaro sul conto diventa di FinGroove e nel ledger nasce un debito di FinGroove verso l'utente.
2. **Il debito verso l'esercente è di FinGroove**, perché la convenzione con l'esercente la firma FinGroove. Il payout salda un debito proprio con denaro proprio.
3. **I titolari dei circuiti** (gruppi della distribuzione, consorzi, enti) **sono partner commerciali.** Comprano servizi, sponsorizzano premi e cashback, ma non sono titolari di fondi sui conti FinGroove. I contratti devono dirlo, e i modelli in `apps/legal` lo riportano.
4. **Nel codice e nei documenti non si scrive «fondi del circuito» né «sottoproprietario».** Si scrive «valore emesso nel circuito», «debito verso utenti ed esercenti del circuito» e «copertura attribuita al circuito». La parola cambia la qualificazione giuridica.

### 2. Separazione per circuito: contabile, tecnica, documentabile
1. **Un circuito è un'unità separata nel ledger**: conti logici, bucket, limiti e regole propri. Un'operazione non attraversa circuiti, salvo la federazione dell'ADR-017, che passa da un accordo esplicito.
2. **Separazione delle identità.** Una persona presente in più circuiti ha account e wallet distinti. Un collegamento anagrafico verificato può unire la vista, mai i saldi né i permessi (specifica §3.1, test R17).
3. **Limiti tecnici documentabili alla Banca d'Italia**, per circuito: limiti di ricarica, saldo e spesa, esercenti ammessi, valori ammessi. Sono dati di configurazione versionati, con il numero di versione salvato su ogni operazione.
4. **I volumi si sommano solo per la soglia di notifica**: il contatore per circuito già esiste (ADR-003); si aggiunge la somma per emittente.

### 3. Copertura e tesoreria
1. **La copertura per circuito è una regola di tesoreria**, non di proprietà. Per ogni conto e pool il ledger tiene la quota attribuita a ciascun circuito. Il payout di un circuito parte solo se:
   - la cassa reale del conto basta;
   - la quota attribuita a quel circuito basta;

   altrimenti resta in attesa di fondi (`WAITING_FUNDING`, già presente). Così la contabilità di ogni circuito si chiude da sola. Ai circuiti che chiedono una tutela verso i creditori si offre una garanzia sui saldi o un emittente dedicato, come indica Giulio.
2. **Ruoli dei conti configurabili**, senza identificativi scritti nel codice: incasso e rimborso, copertura, regolamento, conto operativo. Ogni giroconto ha due gambe registrate e un conto di transito. Un giroconto in transito non abilita il payout dal conto di arrivo.
3. **Commissioni separate**: lordo, commissione e netto con la regola e la versione. Le commissioni sono ricavo di FinGroove e non riducono il saldo degli utenti (ADR-030).

### 4. Operazioni sul saldo e stati
1. **Le operazioni di Cristiano corrispondono a quelle che esistono già:**

   | Nella specifica | Nel codice |
   |---|---|
   | RESERVE | `authorize` |
   | COMMIT | `capture` |
   | CANCEL/EXPIRE | rilascio e scadenza dell'autorizzazione |
   | REFUND | `refund` |

   Si aggiunge **REDUCE**: rilascio parziale di una riserva prima del COMMIT, per esempio un pieno da 70 € che ne costa 40.
2. **Macchine a stati esplicite** per wallet, riserva, entrata, payout e rimborso. Il payout ha anche lo stato `UNKNOWN`: un timeout non autorizza un nuovo invio. Si interroga lo stato e l'estratto; se l'esito resta ignoto si passa a una persona.
3. **Idempotenza**: chiave = cliente + tipo di comando + identificativo della richiesta. Stessa chiave con contenuto diverso dà conflitto (già così nel ledger: `IDEMPOTENCY_CONFLICT`). Va esteso ai comandi dell'API, non solo alle scritture.

### 5. Connettore, eventi e riconciliazione
1. **Il connettore bancario** resta quello dell'ADR-004, con le capacità dichiarate. Si aggiungono quattro capacità:
   - giroconto interno;
   - ricerca per riferimento del cliente;
   - creazione idempotente;
   - richiamo e restituzione.

   Dove una capacità manca, l'automatismo si ferma e parte una procedura controllata.
2. **Eventi con inbox e outbox.** L'inbox deduplica per identificativo; l'outbox va nella stessa transazione del ledger. Uno stato finale non torna indietro per un evento arrivato tardi. L'outbox esiste già verso i partner (ADR-029); va estesa agli eventi bancari.
3. **Riconciliazione a esecuzioni numerate** (identificativo, punto di arrivo, fuso orario), per conto, per circuito e per ordine. Gira prima di ogni lotto. Una differenza non attribuibile blocca il conto o il pool coinvolto.
4. **Console operativa con quattro occhi**, già presente per i fondi welfare: chi propone non approva. Il cambio di IBAN di un esercente invalida le approvazioni in corso. Il saldo non si modifica mai a mano: si corregge con una scrittura.

## Alternative considerate
- **Un conto bancario per circuito.** È più semplice da spiegare, ma moltiplica conti, costi e riconciliazioni, e non cambia la qualificazione: resta valida per i circuiti che chiedono un emittente dedicato.
- **Sub-wallet intestati agli utenti presso un IMEL** (modello attuale con Flowe). Sono necessari solo se il valore è moneta elettronica. Si mantengono per i circuiti già attivi finché non migrano.
- **Copertura solo aggregata per conto.** Funziona sul piano giuridico, perché i fondi sono di FinGroove, ma rende impossibile dimostrare che ogni circuito si regge da solo. Si scarta.

## Conseguenze
- Il backlog della specifica (R01–R17) diventa il piano di lavoro di TechGroove. La mappa sul codice è in `docs/03-specifiche/wallet/multi-tenant-conti-comuni.md`, con:
  - quello che c'è;
  - quello che va esteso;
  - quello che manca.
- I modelli di convenzione con esercenti, utenti e partner (`apps/legal`) vanno riletti con Giulio: FinGroove è l'unica controparte, i partner non sono titolari di fondi.
- Da chiudere con Giulio:
  - testo per la garanzia sui saldi;
  - comunicazioni a Flowe sull'antiriciclaggio;
  - qualificazione ACN per i circuiti affidati da enti pubblici, per esempio il welfare della Valle d'Aosta.
