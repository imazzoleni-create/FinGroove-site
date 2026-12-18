# ADR-059 · La console della OneGroove Platform: aree, ruoli e confini dal lavoro di Cristiano

- **Stato:** proposta (Claude, notte del 17–18/12/2026, su indicazione di Ivan: «integrare il suo ottimo lavoro nella nostra struttura e architettura»); decidono Ivan (prodotto) e Francesco (architettura), con Cristiano per il prodotto lato SDM
- **Data:** 18 dicembre 2026
- **Collegata a:** ADR-011 e ADR-026 (concorsi e giochi), ADR-013 e ADR-044 (consensi e canali), ADR-031 (accessi degli operatori), ADR-052 (analytics GDO), ADR-053 (sandbox), ADR-054 (motore unico di attivazione), ADR-055 (agente delle campagne), ADR-057 (portale sviluppatori), ADR-058 (wallet su conti comuni)
- **Fonti:**
  - prototipo di Cristiano v6 (`tools/prototipi/platform/onegroove-prototipo-v6.html`);
  - la sua analisi funzionale v0.1 (`docs/03-specifiche/platform/analisi-funzionale-v0.1.md`);
  - i suoi 24 commenti di prodotto del 17/12, riportati in `docs/03-specifiche/platform/integrazione.md`;
  - la call Ivan–Cristiano del 17/12.

## Contesto
La piattaforma ha già i motori:
- analytics GDO;
- motore unico di attivazione (eventi, pubblici, percorsi, contenuti, giochi, misura);
- agente delle campagne;
- sandbox con accessi e invii reali;
- wallet;
- concorsi.

Mancava un disegno unico della console che il cliente usa ogni giorno: aree, ruoli, confini tra i dati. Cristiano ha preso la console GDO dell'11/12 e l'ha portata a un prototipo completo con 30 anni di mestiere SDM dentro, poi l'ha descritto in 23 requisiti (RF-01–RF-23) con i casi di collaudo.

Tre sue osservazioni cambiano il prodotto:
1. **Normativa:** nella console del cliente non si parla di «premio» se non è dato a tutti come promessa al pubblico. I concorsi (DPR 430/2001) restano a SDM con il regolamento.
2. **Valore consulenziale:** l'agente non deve sostituire il consiglio di SDM sulle meccaniche. Al cliente si dà prima l'Analista, che legge i dati; la configurazione guidata resta uno strumento del team.
3. **Confini dei dati:** vincite, partecipazioni, profili CRM e invii sono oggetti diversi. Non si sommano e non si deducono l'uno dall'altro.

## Decisione proposta

### 1. Sette aree, uguali per tutti i clienti
| Area | Cosa contiene | Motore sotto |
|---|---|---|
| Panoramica | indicatori delle iniziative e dei percorsi, agenda | `retail-analytics`, `orchestrator` (misura) |
| Iniziative | promozioni (loyalty, concorsi, cashback, operazioni a premio), buoni e sconti, altri servizi (eventi, welfare) | `engagement` (concorsi, giochi, livelli), `wallet-core` (bucket cashback, welfare, buoni), `retail-analytics` (gruppi di controllo) |
| CRM | profili, database e fonti, sincronizzazioni, pubblici | `orchestrator` (profili e pubblici), vault (ADR-032), consensi (ADR-013) |
| Marketing | percorsi, automazioni, invii, libreria messaggi | `orchestrator` (percorsi e contenuti approvati), connettori dei canali (ADR-044) |
| Analisi | Analista: domande in italiano su metriche dichiarate | `retail-analytics`, lettore dell'agente (ADR-055) in sola lettura |
| Operations | moderazione dei concorsi, verifica dei pagamenti | `engagement` (concorsi SDM), `wallet-core` (sospesi, quattro occhi, ADR-058) |
| Impostazioni | fonti dati, canali, domini, API, webhook | `sandbox` (connettori), portale sviluppatori (ADR-057) |

Ogni verticale (golf, mamme, welfare, sport) usa la stessa console. Cambia solo la sezione dei vantaggi e le parole, come nelle app white-label di GolfGroove: base comune al 90%, verticale al 10%.

### 2. Cinque ruoli, con la separazione dei compiti
| Ruolo | Cosa può fare |
|---|---|
| Marketing del cliente | Iniziative, CRM, marketing e analisi del proprio ambiente; crea e propone |
| Team FinGroove/SDM | Gli stessi strumenti su tutti i clienti che segue; approva e pubblica quando il contratto lo prevede |
| Operations | Pratiche dei concorsi e dei pagamenti, con le evidenze; niente segreti, niente configurazione |
| Approvatore | Approva le proposte di Operations; mai le proprie |
| IT | Connettori, domini, chiavi; per default non vede i dati personali né i dettagli dei pagamenti |

- I permessi si verificano sul server, su ogni risorsa, comprese API, export e allegati.
- Secondo fattore per tutti gli utenti della console, non solo per gli operatori FinGroove (estende l'ADR-031).
- Chi crea, chi approva e chi attiva sono configurabili per progetto.

### 3. Cosa il cliente configura da solo e cosa no
| Il cliente configura | Il cliente vede solo il report | Resta a SDM |
|---|---|---|
| Buoni e sconti con gruppo di controllo, timbri e member-get-member, percorsi e messaggi con contenuti approvati | Concorsi, operazioni a premio, transato del proprio progetto | Regolamento, giocate, estrazioni e convalide dei concorsi (DPR 430/2001), instant win |

- Nella console del cliente la parola «premio» compare solo per i concorsi gestiti da SDM.
- Altrove si parla di «buono», «sconto» o «vantaggio».

### 4. I confini dei dati
- Ogni report dichiara fonte, periodo, granularità, ultimo aggiornamento e copertura.
- Non si sommano punti, buoni, cashback, welfare e saldo del wallet.
- Una vincita non crea un profilo marketing e non diventa un partecipante: i consensi si raccolgono e si provano a parte (RF-11).
- Profili di carta, socio e contatto non si fondono automaticamente per somiglianza.

### 5. L'agente diventa prima di tutto l'Analista
- **Al cliente:** l'Analista calcola solo metriche dichiarate, con formula, base e fonte. Rifiuta le domande senza denominatore e chiede chiarimenti.
- **Al team FinGroove/SDM:** l'agente che configura le campagne (ADR-055) resta disponibile. Il consiglio sulle meccaniche è un servizio, che si vende come canone o come progetto.
- **Obiettivi nel linguaggio del trade**, aggiunti al catalogo dell'agente: scontrino medio, unità per scontrino, acquisto multiplo, vendita abbinata.

### 6. Misura sempre contro chi non riceve nulla
È la leva di consulenza più forte, secondo Cristiano. Il gruppo di controllo è già nel motore (ADR-054) e la console lo mette in primo piano, con il risultato nel linguaggio del brand: «ogni persona raggiunta ha speso in media X € in più».

### 7. Marketing automation: nostra, con la porta aperta
- Il designer a nodi resta nostro e deterministico; l'AI è un aiuto facoltativo, per non spendere token dove non serve.
- Un passo «percorso esterno» delega l'invio a una piattaforma di marketing automation del cliente o a un partner. Il riferimento di settore indicato da Cristiano è Magnews. L'anti-duplicato impedisce di inviare due volte nello stesso ramo.
- Lo stesso vale per la loyalty: il motore è nostro e si collega a una piattaforma esterna dove il cliente la usa già. Riferimento: Antavo.

## Alternative considerate
- **Due console separate, una per il marketing e una per le operations.** Sono più semplici da proteggere, ma il cliente perde il filo tra iniziativa, pratica e risultato. Si tiene una console unica, con aree e ruoli separati.
- **Dare subito l'agente delle campagne al cliente.** È più spettacolare, ma rischioso sul piano normativo (meccaniche a premio) e toglie valore alla consulenza SDM. Si fa più avanti, con la validazione del team.
- **Integrare subito una piattaforma esterna per l'email marketing.** È più veloce sui canali, ma aggiunge una dipendenza. Si fa per i clienti che la hanno già.

## Conseguenze
- `docs/03-specifiche/platform/integrazione.md` contiene:
  - la mappa dei 23 requisiti di Cristiano sui servizi;
  - la risposta a ciascuno dei suoi commenti;
  - il backlog P0, P1, P2.
- Il prototipo di Cristiano diventa il riferimento dell'esperienza della console, al posto della console GDO dell'11/12. Lo sviluppo segue le specifiche, non il codice del prototipo, che è statico.
- Prima del pilota serve un passaggio UX/UI con il design system FinGroove (suggerimento di Cristiano: aspetto meno «da AI») e la matrice dei requisiti per area, partendo dall'Excel della RFP.
- App dell'esercente sul modello Satispay (commento di Cristiano): va nel backlog del wallet, collegata a ValléePay.
