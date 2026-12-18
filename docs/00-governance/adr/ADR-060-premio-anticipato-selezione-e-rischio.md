# ADR-060 · Premio anticipato (LoyalPay): selezione su due dimensioni, piano, wallet e rischio

- **Stato:** proposta (Claude, 18/12/2026, su indicazione di Ivan); decidono Ivan (prodotto) e Francesco (architettura); Giulio per i punti legali
- **Data:** 18 dicembre 2026
- **Collegata a:** ADR-052 (analytics GDO e punteggi di fedeltà futura), ADR-054 (motore unico di attivazione), ADR-058 (wallet su conti comuni)
- **Fonti:**
  - mail di Giorgio Crippa del 14/12 sull'incontro con Diego Toscani (Promotica) del 10/12;
  - proposta di partnership del 10/12, ultima slide «Perché insieme»;
  - `docs/03-specifiche/loyalpay/README.md`.

## Contesto
Toscani ha chiesto di rendere concreti i quattro compiti che la proposta assegna a FinGroove:
1. motore del premio anticipato;
2. algoritmi di selezione clienti;
3. wallet e rendicontazione;
4. framework di contenimento del rischio.

Vorrebbe partire con un test gratuito presso un'insegna sua cliente.

I punteggi dell'ADR-052 rispondono già alle due domande, ma separatamente:
- **probabilità di completare il piano** = la carta mantiene la spesa se riceve il premio;
- **effetto netto del premio** = quanto cambia quella probabilità rispetto a chi non lo riceve, misurato con un gruppo di controllo.

Mancavano tre cose:
- la regola che le unisce;
- l'economia del singolo piano;
- il rischio dell'insieme dei piani.

## Decisione proposta

### 1. Quattro gruppi, si invitano solo i persuadibili
| Gruppo | Completa il piano | Il premio cambia il comportamento | Cosa si fa |
| --- | --- | --- | --- |
| Persuadibili | sì | sì | invito |
| Sicuri | sì | no | nessun invito: il premio sarebbe un regalo |
| Opportunisti | no | sì o no | nessun invito: il premio andrebbe perso |
| Persi | no | no | nessun invito |

### 2. Regola di invito
Una carta è invitata quando valgono tutte e quattro le condizioni:
- probabilità di completare il piano almeno del 65% (soglia di partenza, da tarare sul backtest dell'insegna);
- effetto netto almeno di 2 punti;
- margine atteso del programma positivo;
- valore atteso per l'insegna positivo, cioè margine sulla spesa trattenuta meno il contributo pagato.

Le carte invitate:
- sono ordinate per la somma dei due valori;
- sono tagliate dalla quota dell'ondata (20%) e dal tetto di esposizione.

Ogni decisione porta i suoi motivi in parole semplici.

### 3. Economia del piano, tutta parametrica
Il piano impegna:
- una spesa mensile pari a una quota della spesa abituale;
- per un numero di mesi stabilito.

Le altre voci:
- **Premio:** costa una quota della spesa impegnata.
- **Ingresso:** punti o Loyalty Plus coprono metà del costo.
- **Contributo dell'insegna:** una percentuale sulla spesa effettivamente fatta.

Sull'esempio della proposta (500 € di costo, 250 € all'ingresso, 2,25% su 18.000 €) il modulo ritrova i 155 € di margine.

### 4. Nessun elemento da finanziamento
- Chi rallenta vede il piano **allungarsi**: niente residuo da pagare, niente addebito per recuperare, niente penali.
- Durante il piano ci sono solo due azioni:
  - un promemoria con l'avanzamento;
  - l'allungamento del piano.
- Il costo non recuperato dei piani che non maturano è il rischio del programma. Lo copre un **fondo rischi**:
  - dimensione: 1,5 volte la perdita attesa;
  - verifica: deve reggere uno scenario di stress in cui la probabilità di non completare cresce del 30%.

### 5. Wallet e rendicontazione (ADR-058)
- Il premio è un'operazione del wallet del cliente nel circuito dell'insegna.
- Gli avanzamenti del piano si registrano a ogni scontrino.
- La rendicontazione mensile all'insegna mostra:
  - piani attivi;
  - spesa maturata;
  - contributi dovuti;
  - fondo rischi;
  - risultato contro il gruppo di controllo.

### 6. Validazione
Prima di ogni pilota:
- backtest sullo storico dell'insegna;
- prova in ombra (si calcola, non si invita).

Il pilota:
- sempre con gruppo di controllo casuale;
- dimensionato per misurare l'effetto netto.

Il modello va ricalibrato ogni mese, con registro delle versioni.

## Codice
`services/retail-analytics/src/premio-anticipato.ts`, senza dipendenze:
- `planOf`;
- `quadrantOf`;
- `decide`;
- `exposureOf`;
- `watch`;
- `validate`.

Test: `services/retail-analytics/test/premio-anticipato.test.ts`.

## Risultati su dati sintetici
Medie su quattro insiemi da 16.000 famiglie, carte di prova mai viste dal modello.

| Come si sceglie | Piani completati | Carte trattenute in più ogni 1.000 premiate | Quota di persuadibili |
| --- | --- | --- | --- |
| A caso | 54% | 17 | 18% |
| Solo probabilità di completare | 70% | 42 | 15% |
| Solo effetto netto | 52% | 26 | 26% |
| Regola combinata | 68% | 64 | 24% |

Cosa dicono questi numeri:
- La regola combinata tiene quasi la stessa affidabilità della sola probabilità di completare.
- Trattiene circa il 50% in più delle carte.
- Invita meno persone: circa il 9% delle carte, contro il 20%.

Fondo rischi:
- la perdita attesa è intorno al 5% del costo anticipato;
- il fondo, a 1,5 volte la perdita attesa, regge lo stress.

Avvertenze sui numeri:
- Sono volutamente realistici e rumorosi: l'effetto netto stimato su gruppi di controllo piccoli oscilla molto.
- Per questo il pilota va dimensionato.
- I valori veri si misurano nel backtest dell'insegna.

## Punti aperti
- **Giulio:**
  - confine con il credito al consumo del piano che si allunga;
  - inquadramento del premio anticipato rispetto al DPR 430/2001.
- **Ivan e Claudio:** chi finanzia la cassa anticipata fino alla copertura e chi alimenta il fondo rischi.
- **Promotica:** costo d'acquisto dei premi e contributo dell'insegna, che sono ipotesi.
