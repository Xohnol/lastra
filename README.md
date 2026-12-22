# Lastra

[Italiano](README.it.md)

An X-ray of a domain, made from public sources only. Type `example.com` and see its subdomains, servers, certificates and exposed points on one map, each with its source and a plain explanation of what to do about it.

![The map of an invented company: services on the left, networks and servers on the right, problems circled in red](docs/map.webp)

*The company in the picture does not exist. "Lastra" is Italian for X-ray film.*

- **Nothing to install.** It is one HTML file that opens with a double click. No account, no key, no server of ours.
- **It never touches the site.** It asks public archives and does not connect to the servers it describes.
- **It does not look for people.** Names, email addresses and phone numbers are dropped, even when a source shows them.
- **You can check everything.** Every fact has its source next to it, with a link to see it for yourself.

## Use it

Download `lastra.html` from the [latest release](../../releases/latest), open it in an up-to-date browser and type a domain. The report takes a few seconds. The certificate history can take up to a minute, and is added by itself. You can copy the report, print it, save it as a PDF or download the data as JSON. The page speaks English and Italian.

From the terminal, with Node.js 22 or newer:

```sh
npm ci
node bin/lastra.js example.com           # report in Markdown
node bin/lastra.js example.com --json    # everything that was found
```

## Where the data comes from

| Source | What it says | Good to know |
| --- | --- | --- |
| [Google Public DNS](https://developers.google.com/speed/public-dns) | Addresses, email, SPF, DMARC, DNSSEC, CAA | Cloudflare answers when Google does not |
| [Cert Spotter](https://sslmate.com/ct_search_api/) | Valid certificates, which reveal the subdomains | 10 free searches an hour |
| [crt.sh](https://crt.sh/) | Certificate history, abandoned names included | Often slow and sometimes down: Lastra tries again, and says so when it is missing |
| [RDAP](https://about.rdap.org/) | Registrar, creation and expiry | Some registries do not offer it, `.it` among them |
| [Team Cymru](https://www.team-cymru.com/ip-asn-mapping) | The network of each address | |
| [Shodan InternetDB](https://internetdb.shodan.io/) | Ports, software and known flaws, updated weekly | **Free for non-commercial use only** |
| [CISA KEV](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) | Flaws already used in real attacks | |

## What it cannot see

- Names that never appeared in a public certificate or in the records of the domain. Lastra does not guess.
- The real server behind Cloudflare, Fastly and similar networks.
- Open ports on IPv6 addresses.
- Whether a flaw is really there. Flaws are deduced from the version a server declares, so they are hints, not proof.

A clean report does not mean that a site is safe.

## Other tools

Based on what each project says about itself, read on 21 and 22 December 2026. Every piece of Lastra already exists somewhere. What we did not find is all of it together: nothing to install, a map you can read at a glance, a source next to each fact and the remedy in plain words.

| Tool | What you need | How it differs |
| --- | --- | --- |
| [SpiderFoot](https://github.com/smicallef/spiderfoot) | Python | Over 200 modules, active scans too. MIT. A [community version](https://pypi.org/project/spiderfoot-ng/) was updated in June 2026 |
| [Maltego](https://docs.maltego.com/support/solutions/articles/15000018947-what-is-maltego-community-edition-ce-) | A program and an account | Investigations by hand on a graph. The free edition stops at 24 results per search |
| [surfacemap](https://github.com/choochootrain23/surfacemap) | A browser, or Python | The closest: passive, with a graph, and it compares two scans. It does not cover ports and known flaws |
| [Max Intel Domain Recon](https://maxintel.org/domain-recon.html) | A browser | Similar sources, plus lookalike domains and the Wayback Machine. No map, and its page mentions no public code |
| [Flowsint](https://github.com/reconurge/flowsint) | Docker, PostgreSQL, Neo4j | Investigations on a graph, people included. Apache 2.0 |
| [web-check](https://github.com/lissy93/web-check) | Its site, or Docker | A deep look at one website. MIT |
| [DNSDumpster](https://dnsdumpster.com/about-faq/) | A free account | 50 results per search in the free version |

## Fair use

Lastra reads what is already public. If you find a problem on a domain that is not yours, tell the people who run it: many sites publish a contact at `/.well-known/security.txt`. Active tests need their permission.

## Contribute

```sh
npm ci
npm test         # never touches the network: it scans the invented company
npm run build    # writes dist/lastra.html
```

- `src/core` is the engine, shared by the page and the command line. `catalog.js` holds suppliers, ports and words: adding one is a one-line change.
- `src/text` holds the words. A new language is one more file, added to `index.js`.
- `src/web` is the page. It builds the DOM from text only, because everything a scan returns was written by strangers.
- Every pull request is tested by GitHub, which also builds the page: open `lastra.html` from the run to try the change without installing anything.
- To release a version, create a release on GitHub with a new tag such as `v0.2.0`. GitHub runs the tests, builds the page and attaches `lastra.html`.

## Licence

[MIT](LICENSE). The built page also contains [tldts](https://github.com/remusao/tldts) (MIT), the [Public Suffix List](https://publicsuffix.org) (MPL 2.0) and the [Barlow](https://github.com/jpt/barlow) typeface (SIL OFL 1.1), with their licences inside the file.
