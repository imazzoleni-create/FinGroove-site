# LoyalPay · stato al 10/12/2026

Il premio anticipato: i clienti più fedeli di un'insegna ricevono oggi un premio di valore e lo maturano con la spesa dei mesi successivi. Proposta di partnership a Promotica (Giorgio Crippa e Claudio Bonetti, incontro del 10/12/2026).

## Le versioni
| Versione | Di chi | Note |
| --- | --- | --- |
| v5.1 · 22/11 | FinGroove (Ivan) | Racconto per immagini, slide non modificabili; pilota con «0 € di cassa esposta», 600 € al mese, 350 € di punti |
| Proposta di partnership · 10/12 | Giorgio | Filo logico chiaro e conti espliciti; reintroduce elementi da credito al consumo |
| v6.0 · 10/12 | FinGroove (Claude per Ivan) | Filo logico di Giorgio nel layout scuro; correzioni sotto. File: `LoyalPay - proposta di partnership per Promotica - v6.0 - 2026-12-10.pdf`; sorgente in `tools/presentazioni/loyalpay-v6` |

## Decisioni e correzioni della v6
- **Niente elementi da finanziamento:** nessun pagamento del residuo, nessun addebito diretto per recuperare, nessuna valutazione della capacità di spesa, nessuna penale. Chi rallenta allunga il piano. Un parere legale conferma che non è credito al consumo prima del pilota.
- **Selezione dei clienti** descritta come selezione su dati di spesa dell'insegna (circa l'1% dei clienti), non come valutazione del merito (AI Act, allegato III).
- **Dato di mercato:** il 24% citato nella versione di Giorgio («Ricerca Consumer 2026») non era verificabile; sostituito con il dato verificato dell'Osservatorio Fedeltà dell'Università di Parma su Nielsen Consumer Panel 2022: il 44,3% delle famiglie è iscritto a tre o più programmi fedeltà della spesa alimentare.
- **Marchi:** «robot da cucina» al posto di un marchio registrato.
- **Prossimo passo:** workshop di mezza giornata a gennaio con un'insegna pilota.

## Esempio economico (illustrativo)
Premio da 1.000 € per il cliente, costo d'acquisto 500 €; 250 € di punti all'ingresso; contributo dell'insegna 2,25% su 18.000 € di spesa programmata (500 € al mese per 36 mesi) = 405 €; margine 155 € per premio (31% dello sconto d'acquisto), prima di costi operativi, fondo rischi, finanza e imposte. Costo del premio coperto intorno al mese 23.

## Ipotesi da validare
| Ipotesi | Con chi |
| --- | --- |
| Costo d'acquisto dei premi al 50% del valore | Promotica |
| Contributo dell'insegna al 2,25% della spesa (peso sul margine di un supermercato) | Promotica, insegna pilota |
| Cassa anticipata fino al mese 23: chi la finanzia | Ivan, Claudio |
| Confine con il credito al consumo | Consulente legale |
| Numeri coerenti tra versioni (250 o 350 € di punti, 500 o 600 € al mese) e nelle schermate | Ivan, Giorgio |

## 18/12/2026 · Le quattro richieste di Toscani
Dopo l'incontro del 10/12, Toscani ha chiesto di rendere concreti i quattro compiti di FinGroove: motore del premio anticipato, selezione dei clienti, wallet e rendicontazione, contenimento del rischio (mail di Giorgio del 14/12). Risposta in ADR-060 e in `services/retail-analytics/src/premio-anticipato.ts`: quattro gruppi di clienti, regola di invito sulle due dimensioni (completa il piano, il premio cambia il comportamento), economia del piano parametrica, fondo rischi con stress, piano che si allunga invece di qualsiasi recupero. Attenzione: la versione della proposta vista da Toscani è quella di Giorgio, con «pagamento del residuo», «RID» e «capacità di spesa»; le schede di approfondimento lo correggono.
