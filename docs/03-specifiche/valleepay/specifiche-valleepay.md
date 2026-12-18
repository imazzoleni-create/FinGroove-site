# ValléePay · specifiche funzionali, architetturali e tecniche · v0.1

5/12/2026 · uso interno FinGroove, riservato · prototipo R&D, dati sintetici.
Base: «Wallet FinGroove · Welfare · analisi funzionale e specifiche tecniche v0.5.1» (26/11). Questo documento dice **come il prototipo la implementa** e cosa resta fuori.

## 1. Contesto
ValléePay è il circuito della Valle d'Aosta con Confcommercio. Il welfare «VdA per te» oggi è manuale (Excel, buoni PDF con QR e PIN, negozio pagato all'emissione). Con ValléePay il welfare diventa un **sotto-saldo segregato** del wallet FinGroove, in **modalità B**: Confcommercio versa la provvista su un conto FinGroove, FinGroove paga gli esercenti la sera stessa con bonifico istantaneo (tetto 48 ore) [Deciso: Ivan, 26/11, D4, D10]. Lancio desiderato **1–15 marzo 2027** [Deciso, call 27/11].

## 2. Attori
Titolare del welfare (VdA per te), operatore del titolare, azienda, beneficiario, esercente, desk FinGroove, strato bancario (spec v0.5.1, sezione Attori).

## 3. Casi d'uso e copertura del prototipo
| ID (spec) | Caso d'uso | Nel prototipo |
| --- | --- | --- |
| UC-W-01 | Configurare circuito, categorie, modalità | sì, configurazione dichiarativa |
| UC-W-03 | Creare un piano | sì (`createPlan`) |
| UC-W-04 | Caricare beneficiari con esito riga per riga | sì (codice fiscale, email, cellulare, importo, duplicati; avviso fringe benefit) |
| UC-W-05 | Distinta e codice di riconciliazione | sì (`FUND-XXXXXXXX` in causale) |
| UC-W-06 | Abbinare la provvista con doppio controllo | sì (proposta automatica o manuale, quattro occhi, soglie 10.000 € e 25.000 €) |
| UC-W-07 | Invitare e attivare con codice fiscale e stesso contatto | sì (attivazione; invio SMS/email fuori dal prototipo) |
| UC-W-08 | Accreditare dopo la copertura | sì |
| UC-W-09 | Pagare con QR, controllo regole | sì |
| UC-W-10 | Differenza in euro come seconda transazione collegata | sì |
| UC-W-11 | Storno verso il sotto-saldo d'origine | sì, anche parziale |
| UC-W-12 | Scadenza: blocco e residui | sì |
| UC-W-13 | Chiusura serale, quadratura, bonifico istantaneo per esercente | sì |
| UC-W-14 | Rendiconto | buoni di transazione sì; CSV da aggiungere |
| UC-W-22 | Contatore rete limitata | sì |
| UC-W-15…21, 23 | Revoca, portale azienda, buono senza app, buoni pasto, modalità A | no (fasi successive) |

## 4. Regole di business implementate
| ID | Regola | Dove |
| --- | --- | --- |
| RB-01, RB-15 | Welfare separato dall'euro, mai trasferibile né convertibile in denaro | catalogo (`cashOut: never`, `transferable: false`), test `sicurezza` |
| RB-02 | Accredito solo dopo la copertura | `creditActivatedBeneficiaries` |
| RB-03 | Si spende solo presso esercenti abilitati al welfare, con piano attivo e disponibile sufficiente | motore regole |
| RB-04 | Con più piani si consuma prima quello che scade prima | motore regole |
| RB-05 | Lo storno torna al sotto-saldo d'origine | `refund` |
| RB-07 | Avviso oltre 1.000 € di fringe benefit, non bloccante | caricamento |
| RB-09 | Chi propone non approva; oltre 10.000 € responsabile operations; oltre 25.000 € due firme | `approveFunding` |
| RB-11 | Niente pagamento misto in una transazione: welfare e euro separati e collegati | motore regole e gateway |
| RB-13 | Attivazione solo con codice fiscale e contatto uguali al caricamento | `activateBeneficiary` |
| RB-16 | Buono di transazione numerato per ogni pagamento welfare | `capture` (`VT-VALLEEPAY-AAAAMMGG-NNNNNN`) |
| RB-17, RB-18 | Pagamento serale solo con quadratura a zero; una disposizione per esercente | `nightlyClose` |

Non ancora: RB-06 (centesimi: il prototipo li ammette), RB-08 (avvisi a 30 e 7 giorni), RB-10 (revoca), RB-12, RB-14.

## 5. Configurazione
| Bucket | Finanziamento | Pool | Note |
| --- | --- | --- | --- |
| WELFARE | piano | vda-welfare (conto dedicato alla provvista) | mai misto, mai cash-out, esercenti con flag welfare |
| EUR | deposito | vda-eur | ricarica e pagamenti ordinari |

Il prototipo usa due pool distinti: la provvista welfare non tocca mai il conto dell'euro. Se il commercialista chiede solo l'evidenza separata nel ledger (spec, punto aperto 2), basta puntare i due bucket allo stesso pool: la segregazione resta nel ledger.

## 6. Registrazioni
Sono quelle della tabella «Ledger: registrazioni in modalità B» della spec v0.5.1, implementate una per una (vedi `docs/02-architettura/modello-dati.md`). La spec prevede anche gli interessi della giacenza come ricavo, che il prototipo non ha ancora.

## 7. Modalità B2 e A
- **B2** (conto FinGroove presso un'altra banca): nel prototipo è solo un cambio di adattatore del pool (`movePool`), il codice non cambia. Il test Michelin lo dimostra.
- **A** (soldi presso Confcommercio, noi generiamo il file dei bonifici): non implementata.

## 8. Test di scenario
`tests/scenari/valleepay.test.ts`: percorso completo, quattro occhi e soglie, provvista diversa dall'atteso, chiusura bloccata se la quadratura non torna.

## 9. Punti aperti (dalla spec v0.5.1, ancora validi)
1. Conto FinGroove su Flowe per la provvista e bonifici istantanei in uscita (Flowe, via Ivan e Lorenzo).
2. Mandato con VdA per te, conto dedicato o sola evidenza nel ledger (Giulio con il commercialista).
3. Pagamento misto e scontrino (Giulio).
4. Centesimi, categorie, scadenze, commissioni (Ylenia, VdA per te).
5. Portale azienda minimo al lancio (Ivan).

## 10. Stato al 9/12/2026 (dalle mail)
- Lancio confermato per **lunedì 15 marzo 2027**; la Giunta di Confcommercio VdA non ha sollevato obiezioni (Adriano Valieri, 1/12).
- Videocall con Confcommercio VdA **mercoledì 16/12 alle 11:00** (Zoom, link inviato il 9/12) sui passi della slide 16.
- Passi proposti da Claudio il 30/11: decisioni di Confcommercio entro il 18/12; accordi firmati entro il 29/1; pre-lancio con i negozi a febbraio; pilota dall'1 al 10/3; go/no-go l'11/3; lancio il 15/3 con app, welfare VdA nel wallet e concorso «Vinci in Valle».

## 11. Stato al 17/12/2026
- Il 17/12 sono partite per Confcommercio VdA le bozze dei contratti v1.3: contratto di servizio welfare con SLA, accordo con i negozi, regole per chi paga e accordo di partnership.
- Le decisioni che entrano nel prodotto (listino, zero commissioni fino al 31/12/2027, Fondo per la Valle, quota associativa pagata con ValléePay, welfare senza commissioni, concorsi) e il backlog verso il lancio del 15/3 sono in `backlog.md`.
