# Lastra

[English](README.md)

La radiografia di un dominio, fatta solo con fonti pubbliche. Scrivi `esempio.it` e vedi su una mappa sottodomini, server, certificati e punti esposti, ognuno con la sua fonte e con una spiegazione semplice di cosa fare.

![La mappa di un'azienda inventata: i servizi a sinistra, le reti e i server a destra, i problemi cerchiati in rosso](docs/mappa.webp)

*L'azienda nell'immagine non esiste.*

- **Niente da installare.** È un solo file HTML che si apre con un doppio clic. Nessun account, nessuna chiave, nessun nostro server.
- **Non tocca il sito.** Interroga archivi pubblici e non si collega ai server che descrive.
- **Non cerca persone.** Nomi, indirizzi email e telefoni vengono scartati, anche quando una fonte li mostra.
- **Tutto si può controllare.** Accanto a ogni dato c'è la fonte, con il link per vederlo con i tuoi occhi.

## Come si usa

Scarica `lastra.html` dall'[ultima versione](../../releases/latest), aprilo con un browser aggiornato e scrivi un dominio. Il referto arriva in pochi secondi. Lo storico dei certificati può metterci fino a un minuto, e si aggiunge da solo. Il referto si può copiare, stampare, salvare in PDF o scaricare in JSON. La pagina parla italiano e inglese.

Dal terminale, con Node.js 22 o più recente:

```sh
npm ci
node bin/lastra.js esempio.it           # referto in Markdown
node bin/lastra.js esempio.it --json    # tutto quello che è stato trovato
```

## Da dove vengono i dati

| Fonte | Cosa dice | Da sapere |
| --- | --- | --- |
| [Google Public DNS](https://developers.google.com/speed/public-dns) | Indirizzi, posta, SPF, DMARC, DNSSEC, CAA | Se Google non risponde c'è Cloudflare |
| [Cert Spotter](https://sslmate.com/ct_search_api/) | Certificati validi, da cui si ricavano i sottodomini | 10 ricerche gratis all'ora |
| [crt.sh](https://crt.sh/) | Storico dei certificati, compresi i nomi abbandonati | Spesso lento e a volte fermo: Lastra riprova, e quando manca lo dice |
| [RDAP](https://about.rdap.org/) | Registrar, nascita e scadenza | Alcuni registri non lo offrono, tra cui `.it` |
| [Team Cymru](https://www.team-cymru.com/ip-asn-mapping) | La rete di ogni indirizzo | |
| [Shodan InternetDB](https://internetdb.shodan.io/) | Porte, software e falle note, aggiornati ogni settimana | **Gratis solo per uso non commerciale** |
| [CISA KEV](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) | Falle già usate in attacchi reali | |

## Cosa non vede

- I nomi mai comparsi in un certificato pubblico o nei record del dominio. Lastra non tira a indovinare.
- Il server vero dietro Cloudflare, Fastly e reti simili.
- Le porte aperte sugli indirizzi IPv6.
- Se una falla c'è davvero. Le falle si deducono dalla versione che il server dichiara: sono indizi, non prove.

Un referto pulito non vuol dire che il sito sia sicuro.

## Gli altri strumenti

Confronto basato su ciò che ogni progetto dice di sé, letto il 21 e 22 dicembre 2026. Ogni pezzo di Lastra esiste già da qualche parte. Quello che non abbiamo trovato è l'insieme: niente da installare, una mappa che si legge a colpo d'occhio, la fonte accanto a ogni dato e il rimedio in parole semplici.

| Strumento | Cosa serve | In cosa è diverso |
| --- | --- | --- |
| [SpiderFoot](https://github.com/smicallef/spiderfoot) | Python | Oltre 200 moduli, anche scansioni attive. MIT. Una [versione della comunità](https://pypi.org/project/spiderfoot-ng/) è stata aggiornata a giugno 2026 |
| [Maltego](https://docs.maltego.com/support/solutions/articles/15000018947-what-is-maltego-community-edition-ce-) | Un programma e un account | Indagini a mano su un grafo. L'edizione gratuita si ferma a 24 risultati per ricerca |
| [surfacemap](https://github.com/choochootrain23/surfacemap) | Un browser, oppure Python | Il più vicino: passivo, con un grafo, e confronta due analisi. Non copre porte e falle note |
| [Max Intel Domain Recon](https://maxintel.org/domain-recon.html) | Un browser | Fonti simili, più i domini sosia e la Wayback Machine. Nessuna mappa, e la pagina non parla di codice pubblico |
| [Flowsint](https://github.com/reconurge/flowsint) | Docker, PostgreSQL, Neo4j | Indagini su un grafo, anche su persone. Apache 2.0 |
| [web-check](https://github.com/lissy93/web-check) | Il suo sito, oppure Docker | Guarda a fondo un singolo sito. MIT |
| [DNSDumpster](https://dnsdumpster.com/about-faq/) | Un account gratuito | 50 risultati per ricerca nella versione gratuita |

## Uso corretto

Lastra legge ciò che è già pubblico. Se trovi un problema su un dominio non tuo, avvisa chi lo gestisce: molti siti pubblicano un contatto in `/.well-known/security.txt`. Per le prove attive serve il loro permesso.

## Contribuire

```sh
npm ci
npm test         # non usa mai la rete: analizza l'azienda inventata
npm run build    # scrive dist/lastra.html
```

- `src/core` è il motore, usato sia dalla pagina sia dal terminale. In `catalog.js` ci sono fornitori, porte e parole: aggiungerne uno è una riga.
- `src/text` contiene i testi. Una nuova lingua è un file in più, aggiunto a `index.js`.
- `src/web` è la pagina. Costruisce tutto da semplice testo, perché ciò che un'analisi trova è stato scritto da estranei.
- GitHub prova ogni pull request e costruisce anche la pagina: apri `lastra.html` dall'esecuzione per vedere la modifica senza installare nulla.
- Per pubblicare una versione, crea una release su GitHub con un tag nuovo, per esempio `v0.2.0`. GitHub esegue i test, costruisce la pagina e allega `lastra.html`.

## Licenza

[MIT](LICENSE). La pagina costruita contiene anche [tldts](https://github.com/remusao/tldts) (MIT), la [Public Suffix List](https://publicsuffix.org) (MPL 2.0) e il carattere [Barlow](https://github.com/jpt/barlow) (SIL OFL 1.1), con le loro licenze dentro il file.
