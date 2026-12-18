# ValléePay · backlog verso il lancio del 15 marzo 2027

Versione 0.2 · 18/12/2026 · aggiornata con le bozze dei contratti del 17/12 e con la call Ivan–Cristiano del 17/12

## Le tappe
| Data | Tappa |
|---|---|
| 23/12 | Bozze dei contratti a Confcommercio VdA (inviate il 17/12) |
| 30/12 | Commenti di Confcommercio; meccaniche promozionali e concorsi da Cristiano |
| 8/1 | Revisione congiunta dei contratti e piano di comunicazione |
| dal 10/1 | Comunicazione di Confcommercio ai soci |
| 15/1 | Firma e montepremi |
| 1/2 o prima | App in TestFlight e su Google Play in prova chiusa |
| 12/2 | Welfare «VdA per te» nel wallet |
| 1–10/3 | Pilota con i negozi |
| 11/3 | Decisione di andare avanti o fermarsi |
| 15/3 | Lancio |

Il Gantt con attività, responsabili e scadenze lo condivide Cristiano.

## Decisioni del 17/12 che entrano nel prodotto
Fonti: bozze dei contratti v1.3 e call Ivan–Cristiano.

1. **Listino esercenti.**
   - Soci Confcommercio: 0,69%, 0,67%, 0,65%, 0,62%, 0,59% a scaglioni di transato.
   - Non soci: +0,10 punti percentuali.
   - Pagamenti sotto i 10 €: 0%.
2. **Zero commissioni per tutti gli esercenti fino al 31/12/2027.** Le paga Confcommercio. Il sistema calcola la commissione di listino, la fattura a Confcommercio e all'esercente mostra zero.
3. **Fondo per la Valle:** 1 centesimo per ogni pagamento da 10 € in su. FinGroove lo accantona in un conto dedicato, con rendiconto.
4. **Esercenti pagati ogni sera** con bonifico istantaneo, una disposizione per esercente.
5. **Welfare «VdA per te» senza commissioni.** Confcommercio non vuole sottrarre valore come fanno gli emettitori tradizionali. Il prezzo standard (il maggiore tra 1.500 €/mese e il 3% del welfare speso, più 9.000 € di avvio) è nell'Allegato C, dato in omaggio per la partnership.
6. **Quota associativa a Confcommercio pagata da ValléePay.**
   - Nell'app dell'esercente c'è un pulsante «Associati» per chi non è socio.
   - La quota di 150 € va a Confcommercio, che è a sua volta un esercente di ValléePay.
   - I soci esistenti si etichettano con l'elenco di Ylenia.
   - La differenza di tariffa del socio (−0,10 punti) alimenta un borsellino del socio, come un cashback.
7. **Concorsi:**
   - FinGroove è il promotore;
   - Confcommercio copre gli oneri come sponsorizzazione: il 60% prima della comunicazione al Ministero, il resto alla chiusura;
   - i premi sono in cambio merce.

   Le meccaniche devono far vincere spesso sia chi compra sia chi vende.
8. **EasyVoucher può essere superato.** I bonifici ai beneficiari che oggi passano da EasyVoucher si gestiscono con le API di Fabrick, quando il conto sarà su Fabrick.

## Backlog
Priorità: **M** = necessario al lancio, **S** = primi rilasci, **C** = dopo il lancio.

| ID | Cosa | Pri. | Entro | Dipende da | Stato |
|---|---|---|---|---|---|
| VP-01 | Listino a scaglioni per soci e non soci, 0% sotto 10 € | M | 1/2 | bozze dei contratti | nuovo |
| VP-02 | Commissione calcolata e fatturata a Confcommercio, zero per l'esercente fino al 31/12/2027 | M | 1/2 | VP-01; modello di fattura (commercialista) | nuovo |
| VP-03 | Fondo per la Valle: 1 cent per pagamento da 10 € in su, conto dedicato e rendiconto mensile | M | 1/2 | conto dedicato (Flowe o Fabrick) | nuovo |
| VP-04 | Etichetta socio Confcommercio sugli esercenti, importata dall'elenco di Ylenia | M | 15/1 | elenco soci (Ylenia) | nuovo |
| VP-05 | Pulsante «Associati» nell'app dell'esercente: quota di 150 € pagata con ValléePay a Confcommercio come esercente | M | 1/2 | VP-04; Confcommercio censito come esercente | nuovo |
| VP-06 | Borsellino del socio con la differenza di tariffa (−0,10 punti) | S | 15/3 | VP-01, VP-04 | nuovo |
| VP-07 | Logo e scheda Confcommercio nell'onboarding dell'esercente | M | 1/2 | materiali grafici di Confcommercio | nuovo |
| VP-08 | Pagamento serale agli esercenti con bonifico istantaneo, una disposizione per esercente | M | 1/3 | conto con istantaneo in uscita | c'è nel prototipo (`nightlyClose`) |
| VP-09 | Welfare «VdA per te» senza commissioni e con rendiconto per Confcommercio | M | 12/2 | Allegato C | c'è nel prototipo; manca il rendiconto CSV (UC-W-14) |
| VP-10 | Bonifici ai beneficiari con le API di Fabrick al posto di EasyVoucher | S | dopo il passaggio a Fabrick | contratto e sandbox Fabrick | nuovo |
| VP-11 | Meccaniche promozionali e concorsi nell'app: vincite per chi compra e per chi vende | M | 1/3 | meccaniche di Cristiano entro il 30/12; regolamento e comunicazione al Ministero | nuovo |
| VP-12 | Sponsorizzazione dei concorsi: 60% prima della comunicazione al Ministero, saldo alla chiusura; premi in cambio merce | M | 15/1 | firma | nuovo |
| VP-13 | Cruscotto dell'esercente nell'app: incassi, commissioni (zero), Fondo per la Valle, vincite | S | 1/3 | VP-01–VP-03 | nuovo |
| VP-14 | Aggiornamenti periodici a Confcommercio di elenchi di aziende, piani, beneficiari ed esercenti (contratto 1, art. 5.2) | M | 12/2 | — | nuovo |
| VP-15 | Incontri: mensili nei primi 6 mesi, poi trimestrali; semestrali su piano e budget | C | dal 15/3 | — | processo, non software |
| VP-16 | Centesimi, avvisi di scadenza a 30 e 7 giorni, revoca (RB-06, RB-08, RB-10) | S | 12/2 | Ylenia, VdA per te | aperto dalla v0.1 |

## Punti aperti
1. Nota del commercialista sull'art. 4.4 del contratto di partnership (rimasta aperta nella v1.3).
2. Conto per il Fondo per la Valle e per la provvista welfare: Flowe subito o direttamente Fabrick.
3. Modello di fattura della commissione a Confcommercio nel periodo a zero commissioni.
