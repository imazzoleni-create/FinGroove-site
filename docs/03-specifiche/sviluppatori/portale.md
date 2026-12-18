# FinGroove Developers · come funziona

Versione 0.1 · 16/12/2026 · ADR-057

## Percorsi
| Indirizzo | Chi | Che cosa |
| --- | --- | --- |
| `/accesso` | tutti | Modulo di richiesta; `?da=sito` registra la provenienza |
| `/richieste` | amministratori | Elenco, approva (invito su un ambiente), rifiuta, cancella i dati |
| `/sviluppatori` | persone con accesso | Come iniziare, ambienti assegnati, primo invio di eventi |
| `/sviluppatori/api` | persone con accesso | Riferimento delle API raggruppato, con ricerca (`?q=`) |
| `/sviluppatori/openapi.json` | persone con accesso | Riferimento scaricabile |

## Dati della richiesta
Nome, email di lavoro, azienda, ruolo (facoltativo), uso scelto (API, prova, entrambe), motivo, provenienza, data, stato, chi ha deciso e quando, nota interna. Nessun indirizzo IP. Cancellabili dall'amministratore.

## Aggiornare la documentazione
Dopo ogni modifica di `docs/02-architettura/openapi.yaml`:
```
python3 tools/devportal/genera-api-reference.py
```
Il test `services/sandbox/test/devportal.test.ts` fallisce se il riferimento non è allineato o contiene nomi di clienti.
