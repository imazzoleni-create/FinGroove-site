# ADR-057 · FinGroove Developers: portale per sviluppatori con accesso su richiesta

- **Stato:** proposta, da approvare da Ivan (richiesta del 16/12/2026); preparata da un agente
- **Data:** 16 dicembre 2026

## Contesto
Il sito fingroove.it è statico (GitHub Pages). Ivan vuole un'area riservata con documentazione delle API e sandbox, a cui si accede dopo una richiesta (email e motivo), così FinGroove sa chi entra e perché. La sandbox ha già accessi con password, inviti a 72 ore, ruoli, accesso aziendale e connettori con chiavi (`services/sandbox`, ADR-053). Il contratto delle API è `docs/02-architettura/openapi.yaml`.

## Decisione
1. **Nome:** «FinGroove Developers», voce «Developers» nel sito. Un solo ingresso per due usi: chi integra (API) e chi vuole provare il prodotto (sandbox come demo). Nel modulo la persona sceglie: integrare, provare, entrambe.
2. **Dove vive:** nella sandbox (`sandbox.fingroove.it`), non nel sito statico. Il sito ha solo una sezione di presentazione e due link: «Richiedi l'accesso» (`/accesso?da=sito`) e «Accedi» (`/login`). Con il passaggio a Google Cloud (ADR-056) potrà avere l'indirizzo `developers.fingroove.it` sullo stesso servizio.
3. **Accesso su richiesta:** modulo pubblico con nome, email di lavoro, azienda, ruolo facoltativo, scelta d'uso, motivo e presa visione dell'informativa; campo nascosto contro i bot; cinque richieste l'ora per connessione (conteggio solo in memoria, nessun indirizzo IP salvato); una sola richiesta in attesa per email.
4. **Decisione umana:** solo gli amministratori FinGroove vedono le richieste. Approvare crea un invito della sandbox (72 ore, la persona sceglie la password) su un ambiente scelto, con ruolo «sola lettura» o «marketing»; la piattaforma mostra link e bozza di email, **l'email la manda una persona**. Rifiuto con motivo interno; cancellazione dei dati della richiesta su domanda.
5. **Area riservata:** `/sviluppatori` (come iniziare, ambienti assegnati, primo invio di eventi), `/sviluppatori/api` (riferimento raggruppato per area, con ricerca), `/sviluppatori/openapi.json` (scaricabile). Il riferimento è generato dal contratto con `tools/devportal/genera-api-reference.py` e pulito da nomi di clienti e numeri di decisione interni; un test controlla che resti allineato al contratto.
6. **Password o link:** password scelta dalla persona all'invito (regole di ADR-053: 12 caratteri, blocco dopo 5 errori). Accesso aziendale (SSO) disponibile per i domini configurati.

## Conseguenze
- Nessuna nuova dipendenza e nessun nuovo servizio: si riusano accessi, inviti e registro della sandbox.
- Nessuna email automatica: notifiche delle nuove richieste e invio automatico degli inviti sono un passo successivo (Brevo è già configurato per la sandbox).
- La documentazione è riservata e i riepiloghi delle operazioni restano in inglese come il contratto; una versione italiana è un passo successivo.
- Da decidere: un ambiente dedicato agli accessi esterni (consigliato «Developers · prova», settore a scelta), la durata degli accessi e la revoca dopo un periodo di inattività.

## Aggiunta del 18/12/2026: un solo account, due porte
Decisione di Ivan: un solo accesso e un solo account per persona, ma due porte d'ingresso nel sito con messaggi diversi.
- **«Per chi integra»** (developer, CTO, CIO): `/accesso?da=sito-dev&uso=api`, con «Integrare le API» già scelto e il testo d'apertura sulle API.
- **«Per chi vuole vedere la piattaforma»** (BDM, marketing): `/accesso?da=sito-demo&uso=demo`, con «Provare la piattaforma» già scelto e la proposta di 30 minuti di presentazione.
- Un solo «Accedi» nel menu del sito.
- Dopo l'approvazione l'invito ricorda che cosa la persona aveva chiesto: chi ha chiesto le API (o entrambe) appena entra arriva sul riferimento API (`/sviluppatori`), chi ha chiesto la prova arriva nel suo ambiente. Il link «Sandbox» del portale porta comunque agli ambienti.
- Con il passaggio a Google Cloud: `developers.fingroove.it` e `sandbox.fingroove.it` sullo stesso servizio e con lo stesso account.
