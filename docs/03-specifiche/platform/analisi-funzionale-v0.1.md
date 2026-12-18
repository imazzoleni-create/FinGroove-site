# OneGroove Platform · Analisi funzionale e specifiche di prodotto · bozza v0.1 di Cristiano Danne

> Documento di Cristiano Danne (SDM), 17/12/2026, trascritto dal file Word senza modifiche al contenuto. Base: il prototipo `tools/prototipi/platform/onegroove-prototipo-v6.html`. Come si integra nell'architettura: `integrazione.md` e ADR-059.

Il prodotto mette a disposizione del cliente un ambiente unico per monitorare le iniziative, consultare i dati disponibili e attivare attività di marketing sui contatti idonei. Le attività di gestione operativa e di configurazione tecnica rimangono in aree dedicate ai ruoli autorizzati.
Il presente documento traduce il prototipo HTML in una prima base di requisiti funzionali per il confronto con Product, UX/UI, sviluppo e Operations. Non costituisce una specifica di integrazione definitiva né un impegno di rilascio.
Perimetro e criteri di lettura

| Stato | Significato |
|---|---|
| D – Demo | Funzione o percorso rappresentato nel prototipo. Dati, esiti, ruoli e configurazioni sono simulati. |
| R – Requisito | Comportamento atteso per un rilascio reale, da confermare e implementare. |
| E – Evoluzione | Funzione da approfondire in una fase successiva, anche attraverso benchmark di settore. |

Struttura del documento

| Sezione | Contenuto |
|---|---|
| 02–03 | Navigazione, ruoli e modello informativo |
| 04–05 | Iniziative, buoni, acquisti e misurazione |
| 06–09 | CRM, audience, journey, invii e workflow |
| 10–11 | Analista, servizi, Operations e integrazioni |
| 12–13 | Roadmap loyalty/CRM e criteri di validazione |

Baseline: onegroove_prototipo.html (v6, 17 dicembre 2026). Documento di contesto: analisi_onegroove_platform_finale.docx, v6. I riferimenti di settore orientano il disegno funzionale, non la riproduzione delle interfacce.
## 02 / SPECIFICHE FUNZIONALI
Architettura di navigazione e accessi
La navigazione deve essere organizzata per compiti ricorrenti. Il cliente lavora sulle attività proprie del tenant; le funzioni gestionali e tecniche sono accessibili con profili distinti.

| Area | Funzione rappresentata (D) | Destinazione / utente |
|---|---|---|
| Panoramica | KPI email, agenda, journey e indicatori delle singole iniziative. Filtro per journey. | Marketing cliente / Team FG |
| Iniziative | Promozioni: loyalty, concorsi, cashback, operazioni a premio. Buoni e sconti: campagne proprie ed esterne. Altri servizi: eventi e welfare. | Marketing cliente / Team FG |
| CRM | Profili, database, campi e fonti, sincronizzazioni, audience. | Marketing cliente / Team FG |
| Marketing | Journey, automazioni, invii email singoli, messaggi multicanale. | Marketing cliente / Team FG |
| Analisi | Domanda o query guidata e link al report di origine. | Marketing cliente / Team FG |
| Operations | Moderazione concorsi; coda verifiche pagamenti e registro. | Operations FG; approvatore solo pagamenti |
| Impostazioni | Fonti dati e stato canali. Amministrazione di domini, API, webhook e connettori. | Marketing (lettura stato); IT (configurazione) |

Accessi, responsabilità e segregazione
- **RF-01 (R)** Il tenant identifica il cliente e i progetti abilitati. Identità e autorizzazioni devono essere verificate lato server su ogni risorsa, comprese API, export e allegati. Il cambio profilo presente in demo non è un controllo di sicurezza.
- **RF-02 (R)** Marketing cliente e Team FinGroove possono predisporre attività in base ai permessi assegnati. Approvazione, pubblicazione ed eventuale gestione diretta del cliente devono essere configurabili per progetto. Separare chi crea, approva e attiva le azioni a rischio.
- **RF-03 (R)** Gli operatori accedono alle pratiche e alle evidenze necessarie. L’approvatore non convalida la propria proposta. L’IT configura i collegamenti senza accedere per default ai dati personali o finanziari di dettaglio.
## 03 / SPECIFICHE FUNZIONALI
Modello informativo e confini dei dati
Il report di una promozione risponde a una domanda di progetto. Il CRM risponde a una domanda sul profilo contattabile. Un’audience è una selezione di profili, non un elenco di pratiche o vincite.

| Oggetto | Chiave e significato | Relazioni da controllare |
|---|---|---|
| Tenant e progetto | ID tenant + ID progetto; tipo, periodo, stato, fonte | Ogni progetto ha un perimetro di lettura e risorse abilitate. |
| Vincita / partecipazione | ID concorso + ID record esterno | Una persona può avere più record. Il dataset vincite non include tutte le partecipazioni. |
| Scontrino e righe | ID documento + ID riga; SKU, quantità, prezzo | Collegamento alla carta e alla campagna, se disponibile e verificato; resi e duplicati. |
| Buono / utilizzo | ID campagna + codice univoco | Assegnazione a carta/profilo; conferma utilizzo dal sistema certificante. |
| Profilo e consenso | ID CRM, ID fonte, finalità, canale, esito, prova, data | Identità e consensi non deducibili dall’esistenza di una vincita o acquisto. |
| Socio loyalty | ID programma + ID socio | Punti, livello e attività. Collegamento a CRM solo con mapping verificato. |
| Audience | ID database + ID segmento + regole/versione | Riferimento in journey, invii e automazioni; lista fissa o dinamica. |
| Journey / messaggio | ID journey, automazione, versione contenuto, ID esecuzione | Ogni invio si collega al pubblico, al canale ed agli esiti del provider. |
| Evento e pratica | ID fonte + ID evento; ID pratica e riscontro | Fonte, stato, timestamp, correlazione e storico delle decisioni. |

Regole di provenienza
- **RF-04 (R)** Ogni report dichiara origine, granularità, periodo, ultimo aggiornamento e copertura. Una fonte deve aprire la relativa destinazione, non un report generico. Chiavi esterne e versioni evitano conteggi doppi.
- **RF-05 (R)** Non sommare punti, buoni, cashback maturato, plafond welfare o disponibilità di wallet. Il transato appartiene a un singolo progetto. I collegamenti tra fonti devono essere espliciti e verificabili.
## 04 / SPECIFICHE FUNZIONALI
Iniziative promozionali
La piattaforma distingue le iniziative monitorate da sistemi esterni da quelle che potranno essere configurate direttamente in OneGroove.

| Verticale / esempio | Perimetro demo (D) | Requisito di prodotto (R) |
|---|---|---|
| Concorsi a premi · La spesa suona, Colazione in viaggio, Sfida dispensa | Tre report esterni con periodo, premi, vincite, esiti convalida e riferimenti alla fonte; lettura per premio, mese e provincia. | PromoSuite resta fonte della gestione ufficiale di regolamento, giocate, estrazioni e convalida. Importare stati e risultati; KPI su partecipanti solo con registro completo. |
| Loyalty · Club Sole | 8.400 soci sintetici, punti, livelli Base/Argento/Oro, attività recente. | Separare anagrafica membro, registro dei punti, premio e conversione. Motore configurabile da sviluppare (sez. 12). |
| Cashback · Weekend in rete | Regola esplicativa, acquisti idonei, transato, maturato, accreditato e in attesa. | Agganciare resi, rettifiche e accrediti all’ordine e al riscontro del partner. Validare soglia e massimale su singolo acquisto. |
| Operazioni a premio · Collezione casa | Richieste premio, consegne, in preparazione e in verifica. | Fonte gestore premi; riconciliare richiesta, consegna, annullamento e stock. |
| Sconti esterni · Benvenuto online | Codici ricevuti, applicati e non utilizzati; regole del partner. | Distinguere emissione esterna, annullamento e applicazione. Non riassegnare codici già usati. |

Il confine tra iniziativa e comunicazione
- **RF-06 (R)** Il progetto conserva ID, tipo, fonte responsabile, regole, date, stati, KPI, proprietario operativo e modalità di gestione. Il cliente deve riconoscere chiaramente se osserva un progetto esterno o può configurarlo in piattaforma.
- **RF-07 (R)** I risultati di una promozione sono indipendenti da una comunicazione. Un legame con il marketing è possibile tramite eventi e riferimenti, senza attribuire automaticamente una vincita o una vendita a un invio.
## 05 / SPECIFICHE FUNZIONALI
Buoni, sconti e analisi acquisti
Caso guida: Merenda in doppio. L’obiettivo è incentivare l’acquisto di due prodotti della linea Kids nello stesso scontrino e misurarne l’effetto rispetto a un gruppo di controllo.
Configurazione della campagna (D)

| Passaggio | Dati richiesti |
|---|---|
| 1. Brief | Nome, obiettivo, KPI primario, incremento atteso, modello (acquisto multiplo o soglia di spesa). |
| 2. Regola | Periodo, SKU o soglia, valore del buono, scadenza, modalità di erogazione; un buono per carta. |
| 3. Pubblico e budget | Segmento dimostrativo, percentuale di controllo, canale, budget massimo, stima contatti e capienza. |
| 4. Revisione | Riepilogo, salvataggio in bozza o invio in revisione; nessuna emissione reale. |

Monitoraggio (D) e regole attese (R)
- **RF-08** Registro emissioni: codice, carta, data, valore, scadenza, disponibilità e utilizzo. Servono idempotenza, vincoli sul budget, gestione scaduti/annullati e conferme di cassa prima del rilascio.
- **RF-09** Report acquisti: andamento, scontrini e righe SKU, frequenze, distribuzioni, insegne, regioni, co-acquisti. Evidenziare le referenze promosse nelle tabelle e distinguere i prodotti concorrenti; non confondere spesa totale e spesa promozionale.
- **RF-10** Misurazione: confronto su assegnati, non solo riscattanti. Dichiarare definizione di gruppo, finestra, denominatore, resi, costo promozionale e costo contatto. La stima economica non è una misura causale se il controllo non è comparabile.

| Esempio indicatore | Definizione |
|---|---|
| Redemption | Buoni utilizzati / buoni emessi nel perimetro osservato. |
| Multiacquisto | Scontrini leggibili con almeno due pezzi promossi / scontrini leggibili. |
| Co-acquisto | Scontrini con entrambi gli SKU / base analizzabile; indicare anche quota condizionata al singolo SKU, se richiesta. |

Da definire: collegare il wizard alle audience CRM effettive e al motore di erogazione. Oggi segmenti e capienza sono ipotesi e non prenotano budget né codici.
## 06 / SPECIFICHE FUNZIONALI
CRM: profili, identità e sincronizzazioni
Il CRM è la base per le relazioni e il marketing. Il progetto concorso rimane separato anche se può generare adesioni marketing idonee.

| Database demo (D) | Origine e chiave | Record iniziali |
|---|---|---|
| Contatti Mercato Sole | Sito, app, adesioni concorso; ID CRM | 811 |
| Carte Mercato Sole | Casse e CRM carte; ID carta | 15.000 |
| Soci Club Sole | CRM loyalty; ID socio | 8.400 |

Il flusso adesioni concorso in demo contiene 120 eventi sintetici, distinti dal file di 300 vincite. I valori sono una base di test, non una misura dei partecipanti al concorso.
Flusso di acquisizione

| Evento in ingresso | Condizione | Esito rappresentato (D) |
|---|---|---|
| Nuova adesione | Identità e recapiti verificati, prova presente, almeno un canale autorizzato | Crea ID CRM e conserva origine, progetto e canali. |
| Adesione esistente | Corrispondenza email normalizzata nella demo | Riutilizza ID, aggiorna provenienza e preferenze. |
| Adesione non idonea | Consenso assente o evidenza/identità incompleta | Escluso o in verifica; non crea nuovo profilo marketing. |
| Evento duplicato | ID evento già elaborato | Ignora duplicato senza creare nuovo profilo. |
| Revoca | Evento di revoca su profilo esistente | Conserva profilo; in demo disabilita tutti i canali. |

- **RF-11 (R)** Automatizzare la sincronizzazione dei soli contatti idonei. Per un’identità esistente, applicare le preferenze per singola finalità, canale e data, senza riabilitare consensi revocati mediante eventi obsoleti. Conservare log ed evidenze.
- **RF-12 (R)** Scheda profilo: ID e riferimenti esterni, campi anagrafici, provenienza, preferenze, interazioni e attributi del database. Ricerca e filtri. Definire qualità, gestione collisioni, diritti di modifica, politiche di conservazione ed esportazione.
Il collegamento tra i tre database va validato in fase evolutiva: non effettuare merge automatici tra carta, socio e contatto sulla sola somiglianza dei dati.
## 07 / SPECIFICHE FUNZIONALI
Audience e gestione dei pubblici
Un’audience è una selezione applicata a un database preciso. La selezione del pubblico non equivale alla disponibilità di un canale di contatto.

| Funzione (D) | Comportamento |
|---|---|
| Editor | Scelta del database, nome, tipo statico/dinamico, più condizioni con logica E oppure O; anteprima prima del salvataggio. |
| Contatti CRM | Provenienza, progetto di acquisizione, regione, preferenze per canale, interazioni email. |
| Carte cliente | Frequenza e spesa, prodotto acquistato, gruppo offerta/controllo, stato buono, recency e preferenze. |
| Soci loyalty | Livello, ultima attività, regione, preferenze e interazioni. |
| Lista dinamica | Ricalcola i profili al variare delle condizioni. Utilizzabile per ingresso nel segmento. |
| Lista statica | Conserva gli ID selezionati; inserimento ID, rimozione manuale, duplica e modifica. |
| Anteprima / attivazione | Totale, quota database, idoneità email e per canale, regioni, lista profili; avvio invio email o automazione compatibile. |

Regole e criteri di accettazione
- **RF-13 (R)** I filtri devono mostrare campo, operatore e valore consentiti per il database. Le liste salvate espongono nome, proprietà e ultima modifica; per i workflow pubblicati prevedere versioni o rivalidazione in caso di modifica.
- **RF-14 (R)** Prima di ogni invio ricontrollare le preferenze, le esclusioni e il canale. Contare separatamente profili selezionati, destinatari effettivi e recapiti univoci. Il codice della demo deduplica per ID profilo, non per recapito normalizzato tra profili distinti.
Esempio di validazione
Creare un’audience dinamica sul database Contatti Mercato Sole, impostare Progetto di acquisizione = La spesa suona E Canale idoneo = Email. Dopo una nuova adesione idonea, la selezione deve aggiornarsi; dopo revoca, il contatto non deve essere più idoneo. Il report delle vincite resta invariato.
## 08 / SPECIFICHE FUNZIONALI
Marketing: journey, invii e messaggi
Il journey organizza le attività di marketing nel tempo, mentre l’automazione definisce una sequenza innescata da un evento. Un messaggio è un contenuto riutilizzabile e distinto dall’invio.

| Oggetto (D) | Funzione e attributi |
|---|---|
| Journey | Nome, obiettivo, responsabile, date e database. Riepilogo indicatori, calendario, invii, automazioni e contenuti. |
| Invio email | Impostazioni, selezione/esclusione audience, contenuto, anteprima, verifica e invio simulato immediato o programmato. Bozza, Programmata, Inviata; duplicazione e report. |
| Libreria messaggi | Filtri per canale, ambito e stato; bozza, modello, preview, prova e versione pronta; riferimento nei flussi. |
| Email | Oggetto, preheader, mittente, reply-to, testo, CTA/link, variabili e valori sostitutivi. |
| WhatsApp | Template, variabili, stato di approvazione e account di prova. |
| SMS | Testo, codifica, segmenti e costo stimato, mittente. |
| Push | App, titolo, testo breve, destinazione/deep link e anteprima. |

- **RF-15 (R)** Confermare l’ambito del journey prima di proporre audience, contenuti o eventi. Non trasferire automaticamente liste e variabili di un database a un altro. Messaggi associati a percorsi attivi devono essere versionati.
- **RF-16 (R)** Prima dell’invio eseguire validazione destinatari, campi dinamici, canale, costi e pianificazione. Distinguere invio singolo, comunicazione automatizzata e delega a provider esterno. Il destinatario non deve ricevere duplicati per la stessa esecuzione.
- **RF-17 (R)** Per il monitoraggio acquisire inviati, consegnati, bounce, aperture e clic con periodo e denominatore dichiarati. Distinguere il recapito o la reazione al messaggio dalla conversione certificata dalla fonte del progetto. Le metriche della demo sono simulate.
Le comunicazioni singole complete sono rappresentate per l’email. Per WhatsApp, SMS e push la demo offre editor e utilizzo nei workflow, non una console di invio singolo equivalente. Da estendere dopo la scelta dei provider.
## 09 / SPECIFICHE FUNZIONALI
Marketing: workflow e automazioni
Il designer deve permettere la creazione da zero, da un modello, da un’audience o da un journey esistente. I nodi e le condizioni devono essere legati a eventi effettivamente disponibili.

| Nodo / regola (D) | Comportamento atteso nel designer |
|---|---|
| Ingresso | Evento compatibile con il database: contatto idoneo, adesione confermata, ingresso segmento; per buoni emissione/scadenza, per loyalty iscrizione/cambio livello. |
| Attesa | Intervallo configurabile (interi da 1 a 90 nell’unità selezionata). |
| Decisione | Due rami sì/no; es. idoneità email, push, apertura/clic, buono utilizzato, soglia acquisto, livello Oro. |
| Invio | Messaggio pronto coerente con ambito, finalità e canale disponibile; preferenze soggetto. |
| Priorità canali | Scelta ordinata fra almeno due canali; percorso alternativo se il primo non è idoneo. |
| Percorso esterno | ID workflow esterno e provider integrato; non duplicare anche l’invio locale nello stesso ramo. |
| Vincoli | Limite contatti, fascia oraria, finalità, compatibilità segmento/evento; validazione tecnica e test. |

Dalla bozza all’attivazione
- **RF-18 (R)** Il sistema verifica struttura, nodi, rami, messaggi, disponibilità canale e regole di contatto. L’utente può eseguire scenari di prova e tracciare il percorso per un singolo profilo. Le dieci prove della demo e la prova contatto non eseguono invii reali.
- **RF-19 (R)** Per la produzione definire versioni immutabili attive, approvazione, pause, ripresa, scadenze, stop, monitoraggio, errori, retry e idempotenza. Uno stesso evento non deve attivare due esecuzioni involontarie.
Caso guida: benvenuto CRM
Nuova adesione idonea → ingresso segmento dinamico → attesa 2 ore → decisione “Email disponibile?” → sì: messaggio di benvenuto; no: uscita o percorso alternativo autorizzato. Testare profilo email, profilo solo push, revoca prima dell’invio e ripetizione dell’evento.
## 10 / SPECIFICHE FUNZIONALI
Analisi, servizi e Operations
Le funzionalità descrittive sono disponibili al cliente. La verifica di singole pratiche e la correzione di esiti tecnici richiedono ruoli operativi dedicati.

| Modulo (D) | Perimetro e regole funzionali (R) |
|---|---|
| Analista | Domanda in italiano o query guidata. Sette metriche: utilizzo buoni, multiacquisto, coppia SKU, convalide, soci attivi, welfare utilizzato, transato. Filtri, formula, base e fonte; salvataggio query in sessione. R: catalogo semantico, autorizzazioni, gestione dato mancante e tracciabilità delle risposte. |
| Servizi verticali | Agenda eventi in negozio, disponibilità, prenotazioni e presenze. R: verticali configurabili (es. corsi, partite, concerti); contare attività confermate, non sole prenotazioni; collegare all’incentivo tramite regola esplicita. |
| Welfare | Piano, utilizzo per categoria, attivazioni, rete abilitata e prova di ammissibilità. R: plafond separato, validità, categorie, soglie, stato e sede convenzionata; reporting aggregato all’azienda. |
| Operations concorsi | Vincite, anagrafiche di pratica, scontrini, coda e registro. Filtri e note obbligatorie. R: evidenze protette, controllo per pratica e aggiornamento dal gestore; non alterare esiti ufficiali senza processo autorizzato. |
| Operations pagamenti | Pratiche: ricarica da attribuire, esito ignoto, disallineamento importo, duplicato. Presa in carico, evidenza, proposta, rinvio/approvazione e storico. R: verifica fonte PSP/registro, blocco esito incerto e doppia verifica ove richiesta. |

- **RF-20 (R)** L’Analista calcola solo su metriche e fonti consentite, può chiedere chiarimenti e deve rifiutare domande prive del denominatore richiesto. Oggi l’interpretazione è regolistica, non un modello AI. Riservare raccomandazioni agentiche alla fase successiva, con validazione del team.
- **RF-21 (R)** Il cliente vede transato e stati economici pertinenti al singolo progetto. Riconciliazioni, scritture, sospesi e dettagli tecnici non fanno parte della dashboard marketing. Il prototipo non effettua alcuna operazione monetaria.
## 11 / SPECIFICHE FUNZIONALI
Integrazioni, sicurezza ed esercizio
Fonti dati censisce origine e destinazione; l’IT configura i collegamenti. La demo simula stati di verifica, non interroga provider, DNS o gestori esterni.

| Ambito | Requisito da specificare (R) |
|---|---|
| Import dei dati | API, webhook e batch/file: dizionario campi, frequenza, cursore, autenticazione, qualità, mapping ID, scarti, aggiornamento e storico. Vista ritardi e data ultimo dato disponibile. |
| Email | Configurazione dominio e identità mittente, SPF/DKIM/DMARC, reply-to, rimbalzi, disiscrizioni e test recapito. Verifica presso provider; separazione ambienti. |
| WhatsApp / SMS / push | Account e template, mittenti, gateway, app ID/token, recapiti, callback esiti e gestione disponibilità. Verifica specifiche del provider scelto. |
| Marketing automation | Scelta invio nativo o orchestrazione via piattaforma esterna (es. Magnews). Mappatura audience, campi, eventi, ID workflow e ritorno esiti; definire owner dell’invio e anti-duplicato. |
| Sistemi promozionali | PromoSuite, CRM carte/loyalty, casse, e-commerce e gestore premi: pipeline separate per risultati e adesioni. Eventi deduplicati e corretti su rettifica/resi. |
| Pagamenti e welfare | Rendiconti per progetto, riferimenti PSP e gestore, esiti e riconciliazione. Esporre aggregati e pratiche ai ruoli pertinenti. |

Controlli trasversali
- **RF-22** Gestire segreti in area IT protetta, permessi minimi, certificati, log con rimozione dei dati sensibili, accessi separati per tenant e segregazione ambienti test/produzione. Nessuna credenziale nel frontend.
- **RF-23** Definire SLA di disponibilità e aggiornamento, retry/backoff, idempotenza, monitoraggio, versionamento dei contratti, gestione scarti e procedure di recupero. Stabilire criteri di conservazione, accessi e finalità con i referenti privacy.
Da produrre dopo questa bozza: specifica per ogni connettore con direzione, fonte autorevole, schema payload, chiavi, sequenza degli eventi, errori, modalità di test e responsabilità. I listini e gli stati canale del prototipo sono ipotesi, non offerte vincolanti.
## 12 / SPECIFICHE FUNZIONALI
Evoluzione loyalty, CRM e roadmap
La fase successiva dovrà rendere il prodotto capace di configurare programmi di loyalty oltre a mostrarne i risultati. Il riferimento Antavo aiuta a distinguere il motore incentivi dall’orchestrazione delle comunicazioni.
Benchmark: la documentazione pubblica Antavo descrive challenge attivate dagli eventi, trigger evento nei workflow e referral con benefit immediati. Questi pattern orientano l’evoluzione, senza implicare l’adozione del fornitore.

| Area evolutiva (E) | Requisiti da approfondire |
|---|---|
| Motore loyalty | Programmi, iscrizioni, regole earn/burn, scadenze, livelli, benefici e catalogo premi. Registro punti per programma; saldo punti distinto dal denaro. Rettifiche, resi e storico. |
| Engagement / incentivi | Missioni, challenge, milestone, streak, referral, bonus, regole su eventi acquisto e non acquisto. Validità, limiti, condizioni, test e priorità tra incentivi. |
| CRM evoluto | Profilo unificato con identity resolution controllata, profili e campi personalizzati, eventi e storico, centro preferenze per finalità/canale, progressive profiling. |
| Segmentazione | Condizioni annidate, operatori temporali, eventi e frequenze, RFM (recenza, frequenza, valore economico), anteprime, esclusioni, versioni e governance. |
| Integrazioni | API/eventi e SDK per POS, e-commerce, app e servizi. Accordi sul dato autorevole; CRM e loyalty possono alimentarsi via eventi, senza duplicare i registri. |

Sequenza proposta, da approvare

| Priorità | Obiettivo e dipendenze |
|---|---|
| P0 – Fondazioni | Identità, fonti, ruoli, data contract, report progetto e consensi. Necessari prima dell’attivazione reale. |
| P1 – Pilota | Buoni configurabili con approvazione, reporting e CRM audience/journey; invio email controllato e Operations. |
| P2 – Evoluzione | Motore loyalty modulare, CRM avanzato, ulteriori canali, connettori e verticali. Analista evoluto dopo qualità dati e governance. |

## 13 / SPECIFICHE FUNZIONALI
Validazione funzionale e decisioni aperte
I seguenti casi definiscono criteri di accettazione proposti. Devono essere ripetuti in ambiente di collaudo con dati di test controllati e risultati documentati; non rappresentano test di produzione già effettuati.

| Caso / riferimenti | Risultato atteso |
|---|---|
| T01 – Ruoli (RF-01–03) | Marketing non accede alle pratiche né ai segreti; Operations e approvatore accedono al proprio perimetro. Accesso diretto via API negato quando non autorizzato. |
| T02 – Fonti (RF-04–07) | Ogni record di fonte apre il report esatto. Vincite non diventano partecipanti, audience o risultati di invio; transato solo del progetto. |
| T03 – Buoni (RF-08–10) | Soglia corretta su righe SKU; duplicato e reso non producono doppia emissione. Budget, scadenza e gruppo controllo rispettati. |
| T04 – CRM (RF-11–12) | Adesione idonea crea/aggiorna profilo; assente o incompleta non lo crea; evento ripetuto e revoca gestiti correttamente per finalità/canale. |
| T05 – Audience (RF-13–14) | Conteggio coerente con le regole E/O; statiche conservano ID, dinamiche aggiornano la selezione. Invio esclude contatti non idonei e recapiti ripetuti. |
| T06 – Marketing · (RF-15–19) | Creazione journey, invio e automazione; rami e priorità validati. Revoca intervenuta prima dell’invio blocca il canale; nessuna doppia esecuzione. |
| T07 – Analista/Operations (RF-20–21) | Metadati e formule controllabili; richieste non supportate rifiutate. Verifiche e approvazioni tracciate, senza reinvio per esito PSP ignoto. |
| T08 – Integrazioni · (RF-22–23) | Test autenticazione, eventi ripetuti, errore temporaneo, scarto e recupero; isolamento tenant/ambiente e ritorno esiti verificati. |

Decisioni da chiudere con il team
Quali iniziative il cliente potrà configurare in autonomia, quali richiederanno approvazione FinGroove e quali resteranno esclusivamente in report?
Quale master governerà identità e consensi? Quali chiavi e attributi sono realmente disponibili da ogni fonte?
Quali canali e provider saranno inclusi nel pilota? Chi possiede il journey e chi effettua l’invio?
Quale primo programma loyalty si intende supportare e con quali meccaniche? Quale parte sarà nativa e quale integrata?
Prossimo deliverable: specifiche di dettaglio per modulo, dizionario dati e connettori, scenari di collaudo e backlog ordinato dopo la validazione della presente bozza.
