const many = (n, one, other) => (n === 1 ? one : other.replace('{n}', n));

export default {
  code: 'it',
  label: 'Italiano',
  language: 'Lingua',

  footer: 'Lastra è un progetto open source e non ha un server: il dominio che scrivi viene inviato solo alle fonti elencate. Legge dati già pubblici. Per fare prove attive su un sito serve il permesso di chi lo gestisce.',

  start: {
    title: 'Cosa si vede da fuori di un dominio',
    intro: 'Scrivi un dominio. Lastra legge i registri pubblici di internet e ti mostra sottodomini, server, certificati e punti esposti.',
    field: 'Dominio da analizzare',
    placeholder: 'esempio.it',
    go: 'Analizza',
    example: 'Guarda un esempio',
    promises: [
      ['Non tocca il sito', 'Legge solo fonti pubbliche e non si collega ai server che analizza.'],
      ['Non cerca persone', 'Nomi, email e telefoni vengono scartati, anche quando una fonte li mostra.'],
      ['Tutto si può controllare', 'Accanto a ogni dato trovi la fonte, con il link per vederlo con i tuoi occhi.'],
    ],
  },

  map: {
    example: 'Esempio inventato: azienda, indirizzi e reti non esistono',
    public: 'Solo fonti pubbliche',
    developing: 'Sto leggendo le fonti',
    slow: 'Il referto si può già leggere. Manca solo lo storico dei certificati di crt.sh, che a volte impiega un minuto: quando arriva, la pagina si aggiorna da sola.',
    counts: {
      names: (n) => many(n, 'nome attivo', 'nomi attivi'),
      servers: () => 'server',
      networks: (n) => many(n, 'rete', 'reti'),
      certs: (n) => many(n, 'certificato valido', 'certificati validi'),
    },
    left: 'Chi lo fa funzionare',
    right: 'Dove si trova',
    legend: 'Ogni costola porta a un servizio o a una rete, ogni punto chiaro è un nome o un record. Il cerchio rosso segna ciò che va sistemato, la riga rossa ciò che si può migliorare. Tocca una parola per vedere i dettagli.',
    more: (n) => many(n, 'un altro', 'altri {n}'),
    moreNetworks: (n) => many(n, 'Mostra un’altra rete', 'Mostra altre {n} reti'),
    lessNetworks: 'Mostra meno reti',
    unknownNetwork: 'Rete sconosciuta',
    readingNetwork: 'Reti in lettura',
    searched: (query, domain) => `Hai cercato ${query}: qui sotto c’è tutto ${domain}.`,
    nothing: 'Nessun nome risponde a un indirizzo pubblico.',
    lost: {
      dangling: 'Puntano a un servizio che non esiste più',
      private: 'Solo dentro la rete interna',
      silent: 'Senza un indirizzo',
      gone: 'Non più nel DNS',
    },
    managed: 'gestito da',
    behind: (edge) => `Dietro ${edge}: il server vero non si vede`,
  },

  marks: { cves: 'falle note' },

  cards: {
    registry: 'Registro',
    dns: 'DNS',
    mail: 'Posta',
    certs: 'Certificati',
    services: 'Servizi collegati',
    related: 'Domini collegati',
    lost: 'Nomi senza server',
    since: (date) => `Registrato il ${date}`,
    until: (date) => `Scade il ${date}`,
    noRegistry: (tld) => `Il registro .${tld} non pubblica questi dati in formato aperto`,
    registryFailed: 'Il registro non ha risposto',
    ownDns: 'Name server propri',
    noMail: 'Non riceve posta',
    ownMail: 'Server di posta propri',
    dnssecOn: 'DNSSEC attivo',
    dnssecOff: 'DNSSEC non attivo',
    spf: 'SPF',
    dmarc: 'DMARC',
    yes: 'sì',
    no: 'manca',
    dmarcState: { none: 'osserva soltanto', quarantine: 'mette in quarantena', reject: 'rifiuta' },
    nextExpiry: (date) => `Prima scadenza ${date}`,
    noCerts: 'Nessun certificato trovato',
    relatedHint: 'Compaiono negli stessi certificati',
  },

  report: {
    title: 'Referto',
    levels: { high: 'Da sistemare', medium: 'Da migliorare', info: 'Da sapere', ok: 'A posto' },
    summary: (high, medium) => {
      const parts = [];
      if (high) parts.push(many(high, 'una cosa da sistemare', '{n} cose da sistemare'));
      if (medium) parts.push(many(medium, 'una da migliorare', '{n} da migliorare'));
      if (!parts.length) return 'Niente di urgente dalle fonti pubbliche.';
      if (!high) parts[0] = many(medium, 'una cosa da migliorare', '{n} cose da migliorare');
      const text = parts.join(' e ');
      return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
    },
    fix: 'Cosa fare',
    show: (n) => many(n, 'Mostra un altro', 'Mostra altri {n}'),
    rest: (n) => many(n, 'e un altro, nei dati JSON', 'e altri {n}, nei dati JSON'),
    limits: 'Questo referto descrive ciò che le fonti pubbliche sanno oggi. Non è una prova che il resto sia sicuro.',
    copy: 'Copia il referto',
    copied: 'Copiato',
    copyFailed: 'Il browser non ha permesso la copia',
    print: 'Stampa o salva in PDF',
    json: 'Scarica i dati (JSON)',
  },

  tables: {
    names: 'Tutti i nomi',
    certs: 'Certificati',
    sources: 'Fonti',
    filter: 'Cerca tra i nomi',
    noMatch: 'Nessun nome corrisponde.',
    name: 'Nome',
    state: 'Stato',
    address: 'Indirizzo',
    network: 'Rete',
    certificate: 'Certificato fino al',
    issuer: 'Emesso da',
    covers: 'Vale per',
    from: 'Dal',
    to: 'Al',
    source: 'Fonte',
    gives: 'Cosa dice',
    outcome: 'Esito',
    more: 'Mostra altri',
    skippedNames: (n) => many(n, 'Un nome non è stato controllato, per non sovraccaricare le fonti gratuite.', '{n} nomi non sono stati controllati, per non sovraccaricare le fonti gratuite.'),
    skippedAddresses: (n) => many(n, 'Un indirizzo non è stato controllato, per non sovraccaricare le fonti gratuite.', '{n} indirizzi non sono stati controllati, per non sovraccaricare le fonti gratuite.'),
    skippedCerts: 'Cert Spotter ha altri certificati oltre a quelli letti.',
    certsFailed: 'Nessuna delle due fonti di certificati ha risposto, quindi mancano quasi tutti i sottodomini. Riprova più tardi.',
  },

  details: {
    close: 'Chiudi',
    names: 'Nomi su questo server',
    siblings: 'Altri indirizzi degli stessi nomi',
    ports: 'Porte aperte',
    noPorts: 'Shodan non ha dati su questo indirizzo.',
    software: 'Software riconosciuto',
    cves: 'Falle collegate alla versione dichiarata',
    exploited: 'già usata in attacchi reali',
    network: 'Rete',
    country: 'Paese di registrazione',
    prefix: 'Blocco di indirizzi',
    certificate: 'Certificato',
    seen: 'Visto in',
    registrar: 'Registrar',
    holder: 'Intestatario',
    nameServers: 'Name server',
    servers: 'Server',
    status: 'Stato',
    target: 'Punta a',
    lookUp: 'Cercalo a mano',
    validity: (date, expired) => (expired ? 'scaduto il' : 'valido fino al') + ` ${date}`,
  },

  nameStates: {
    live: 'attivo',
    gone: 'spento',
    silent: 'senza indirizzo',
    private: 'solo interno',
    dangling: 'orfano',
    unknown: 'non verificato',
    skipped: 'non controllato',
    waiting: 'in lettura',
  },

  kinds: { mail: 'posta', dns: 'DNS', site: 'sito', cdn: 'rete di consegna', app: 'servizio', sender: 'spedisce email', account: 'account verificato' },

  sources: {
    gives: {
      dns: 'Indirizzi dei nomi, posta e protezioni del dominio',
      certspotter: 'Certificati validi, da cui si ricavano i sottodomini',
      crtsh: 'Storico dei certificati, compresi quelli scaduti',
      rdap: 'Registrar, nascita e scadenza del dominio',
      cymru: 'Rete a cui appartiene ogni server',
      internetdb: 'Porte e software visti nelle scansioni di Shodan',
      kev: 'Falle già usate in attacchi reali, secondo la CISA',
    },
    terms: { internetdb: 'Gratis solo per uso non commerciale' },
    states: {
      waiting: 'In attesa',
      running: 'In lettura',
      done: 'Letta',
      partial: 'Letta in parte',
      failed: 'Non letta',
      unavailable: 'Non pubblica dati su questo dominio',
      unneeded: 'Non serviva',
    },
    errors: {
      limit: 'ha raggiunto il limite di richieste gratuite, riprova tra un’ora',
      timeout: 'ha impiegato troppo tempo',
      down: 'è fuori servizio',
      unreachable: 'non è raggiungibile da qui',
      refused: 'ha rifiutato la richiesta',
      format: 'ha dato una risposta illeggibile',
    },
    count: (n) => many(n, 'un risultato', '{n} risultati'),
    gap: (name, error, gives, partial) => partial
      ? `${name} ${error}, quindi manca qualche dato.`
      : `${name} ${error}. Manca: ${gives.charAt(0).toLowerCase()}${gives.slice(1)}.`,
  },

  errors: {
    empty: () => 'Scrivi un dominio, per esempio esempio.it.',
    email: () => 'Questo è un indirizzo email. Lastra analizza domini, non persone: prova con la parte dopo la chiocciola.',
    ip: () => 'Questo è un indirizzo IP. Scrivi un dominio, per esempio esempio.it.',
    suffix: (input) => `«${input}» è un’estensione, non un dominio. Aggiungi il nome che viene prima.`,
    invalid: () => 'Non sembra un dominio. Scrivilo così: esempio.it.',
    missing: (input) => `${input} non esiste nel DNS. Controlla che sia scritto bene.`,
    offline: () => 'Le fonti pubbliche non rispondono. Controlla la connessione e riprova.',
    crash: () => 'Qualcosa è andato storto durante l’analisi. Riprova.',
  },

  findings: {
    'open-database': {
      title: ({ n }) => many(n, 'Un database risponde da internet', '{n} database rispondono da internet'),
      why: () => 'Un database dovrebbe parlare solo con il sito o il gestionale che lo usa. Se chiunque può raggiungerlo, basta una password debole o una falla per copiare o cancellare i dati.',
      fix: ({ shared }) => shared
        ? 'Questo indirizzo sembra un hosting condiviso, dove le porte le gestisce il fornitore. Chiedi a loro se l’accesso è protetto e usa una password lunga per il tuo database.'
        : 'Chiudi la porta al pubblico nel firewall e lascia passare solo i server che ne hanno bisogno. Poi cambia le password del database.',
    },
    'open-remote': {
      title: ({ n }) => many(n, 'Il controllo remoto di un computer è aperto a internet', '{n} accessi di controllo remoto sono aperti a internet'),
      why: () => 'Da qui si comanda un computer a distanza. È una delle strade più usate per far entrare un ransomware, perché si può provare una password dopo l’altra.',
      fix: () => 'Togli l’accesso diretto e fallo passare da una VPN con verifica in due passaggi.',
    },
    'open-files': {
      title: () => 'Cartelle condivise raggiungibili da internet',
      why: () => 'Questi servizi servono a scambiare file dentro una rete interna. Aperti a tutti, possono mostrare documenti o lasciare entrare malware.',
      fix: () => 'Chiudi queste porte al pubblico. Se devi condividere file con l’esterno, usa una VPN o un servizio pensato per questo.',
    },
    'open-infra': {
      title: () => 'Il motore che gestisce i server è aperto a internet',
      why: () => 'Docker, Kubernetes ed etcd controllano intere macchine. Chi li raggiunge senza protezione può avviare programmi e leggere password.',
      fix: () => 'Chiudi subito la porta al pubblico e controlla che non ci siano container o utenti che non riconosci.',
    },
    'open-ftp': {
      title: () => 'FTP è ancora attivo',
      why: () => 'FTP trasmette password e file senza cifratura: chi si trova lungo la strada può leggerli.',
      fix: () => 'Passa a SFTP e spegni FTP. Se il server è del fornitore di hosting, scegli SFTP nel programma che usi e cambia la password.',
    },
    'open-panel': {
      title: () => 'Pannelli di gestione visibili a tutti',
      why: () => 'Sono le porte da cui si amministrano server e servizi. Chi le trova può tentare di entrare.',
      fix: () => 'Limita l’accesso agli indirizzi che usi tu, oppure mettili dietro una VPN, e attiva la verifica in due passaggi.',
    },
    'open-ssh': {
      title: () => 'SSH è raggiungibile da internet',
      why: () => 'È il modo normale di amministrare un server Linux, quindi non è un errore. Riceve però tentativi di accesso continui.',
      fix: () => 'Accetta solo chiavi, non password, e tieni aggiornato il server.',
    },
    compromised: {
      title: ({ n }) => many(n, 'Un server risulta compromesso', '{n} server risultano compromessi'),
      why: () => 'Shodan ha riconosciuto segni di malware o di controllo da parte di estranei su questo indirizzo.',
      fix: () => 'Isola il server, cambia le password usate lì e fallo controllare. Se l’indirizzo non è più tuo, togli il nome dal DNS.',
    },
    exploited: {
      title: () => 'Software con falle già usate in attacchi reali',
      why: () => 'La versione dichiarata dal server rientra tra quelle colpite, e la CISA ha visto sfruttare queste falle davvero. È un indizio forte ma non una prova: alcuni sistemi correggono la falla senza cambiare il numero di versione.',
      fix: () => 'Controlla oggi la versione installata e aggiornala. Se non puoi farlo subito, togli il servizio da internet.',
    },
    vulnerable: {
      title: () => 'Software con falle note',
      why: () => 'Shodan collega queste falle alla versione dichiarata dal server. È un indizio, non una prova: alcuni sistemi correggono senza cambiare il numero di versione.',
      fix: () => 'Verifica quali aggiornamenti mancano e installali.',
    },
    'end-of-life': {
      title: () => 'Software che non riceve più aggiornamenti',
      why: () => 'Il produttore ha smesso di correggerlo, quindi ogni nuova falla resterà aperta.',
      fix: () => 'Pianifica il passaggio a una versione ancora supportata.',
    },
    dangling: {
      title: ({ n }) => many(n, 'Un nome punta a un servizio che non esiste più', '{n} nomi puntano a servizi che non esistono più'),
      why: ({ free }) => free
        ? 'La destinazione usa un dominio che oggi non esiste. Chi lo registra può mostrare ai tuoi visitatori una pagina sua, con il tuo nome nella barra degli indirizzi.'
        : 'Chi apre un account presso lo stesso fornitore potrebbe prendersi quell’indirizzo e mostrare ai tuoi visitatori una pagina sua, con il tuo nome nella barra degli indirizzi.',
      fix: () => 'Cancella questi record dal DNS, oppure falli puntare a un servizio attivo.',
    },
    'broken-link': {
      title: () => 'Nomi che puntano nel vuoto',
      why: () => 'La destinazione non esiste più nel DNS. Di solito è un servizio spento e dimenticato.',
      fix: () => 'Se non ti servono, cancella i record dal DNS.',
    },
    'cert-expired': {
      title: () => 'Certificati scaduti su nomi ancora attivi',
      why: () => 'Per questi nomi l’ultimo certificato pubblico risulta scaduto. Se rispondono ancora in HTTPS, il browser avvisa i visitatori che il sito non è sicuro.',
      fix: () => 'Rinnova il certificato, meglio se in automatico, oppure spegni il nome se non serve più.',
    },
    'cert-expiring': {
      title: () => 'Certificati vicini alla scadenza',
      why: () => 'Non risulta ancora un rinnovo. Alla scadenza il browser mostrerà un avviso al posto del sito.',
      fix: () => 'Controlla che il rinnovo automatico funzioni.',
    },
    'no-dmarc': {
      title: () => 'Manca DMARC: è facile spedire email false a tuo nome',
      why: ({ repeated }) => (repeated ? 'Ci sono due record DMARC, e in questo caso chi riceve li ignora entrambi. ' : '') + 'DMARC dice a chi riceve la posta cosa fare con i messaggi che fingono di arrivare da te. Senza, una finta fattura con il tuo indirizzo ha molte più possibilità di arrivare.',
      fix: ({ repeated }) => repeated ? 'Lascia un solo record DMARC.' : 'Aggiungi un record DMARC. Parti con p=none per osservare, poi passa a quarantine e infine a reject.',
    },
    'dmarc-watching': {
      title: () => 'DMARC osserva ma non blocca le email false',
      why: () => 'Con p=none i messaggi che fingono di arrivare da te vengono segnalati, ma consegnati lo stesso.',
      fix: () => 'Leggi i rapporti per qualche settimana, sistema chi spedisce per te, poi passa a p=quarantine o p=reject.',
    },
    'no-spf': {
      title: () => 'Manca SPF',
      why: () => 'SPF elenca i server che possono spedire email per il dominio. Senza, chi riceve non può distinguerli dagli altri.',
      fix: () => 'Aggiungi un record TXT che comincia con v=spf1 ed elenca chi spedisce per te. Se il dominio non spedisce posta basta «v=spf1 -all».',
    },
    'spf-repeated': {
      title: () => 'Più record SPF si annullano a vicenda',
      why: () => 'Lo standard ne ammette uno solo: con due, la verifica fallisce anche per le tue email.',
      fix: () => 'Uniscili in un solo record.',
    },
    'spf-open': {
      title: () => 'SPF autorizza chiunque a spedire email a tuo nome',
      why: () => 'Il record finisce con +all, che vuol dire «qualsiasi server va bene».',
      fix: () => 'Elenca i server che usi davvero e fai finire il record con -all.',
    },
    'spf-weak': {
      title: () => 'SPF non dice cosa fare con gli altri server',
      why: () => 'Il record elenca chi può spedire, ma non dà un giudizio su tutti gli altri.',
      fix: () => 'Fai finire il record con -all, o con ~all mentre fai le prove.',
    },
    'domain-expiring': {
      title: ({ days }) => days < 0 ? 'Il dominio risulta scaduto' : many(days, 'Il dominio scade tra un giorno', days ? 'Il dominio scade tra {n} giorni' : 'Il dominio scade oggi'),
      why: () => 'Se non viene rinnovato, sito e posta si fermano e dopo qualche settimana chiunque può registrarlo.',
      fix: () => 'Controlla con il registrar che il rinnovo automatico sia attivo e che il metodo di pagamento sia valido.',
    },
    'domain-unlocked': {
      title: () => 'Il dominio non è bloccato contro i trasferimenti',
      why: () => 'Il blocco impedisce di spostare il dominio presso un altro registrar senza il tuo consenso.',
      fix: () => 'Attiva il blocco dei trasferimenti (transfer lock) nel pannello del registrar.',
    },
    'test-names': {
      title: () => 'Ambienti di prova o vecchi siti ancora accesi',
      why: () => 'I nomi fanno pensare a copie di prova o abbandonate. Spesso hanno password semplici e software non aggiornato, e chiunque può trovarle nei registri dei certificati.',
      fix: () => 'Spegni quelle che non servono e proteggi le altre con una password o una VPN.',
    },
    'entry-names': {
      title: () => 'Ingressi riconoscibili dal nome',
      why: () => 'VPN, pannelli e gestionali sono utili e averli non è un errore. Il nome però dice subito a cosa servono, ed è lì che guarda per primo chi cerca un accesso.',
      fix: () => 'Controlla che abbiano la verifica in due passaggi e gli aggiornamenti installati.',
    },
    'private-address': {
      title: () => 'Indirizzi interni pubblicati nel DNS',
      why: () => 'Da fuori non si raggiungono, ma raccontano com’è fatta la rete interna.',
      fix: () => 'Se puoi, tieni questi nomi in un DNS interno.',
    },
    wildcard: {
      title: () => 'Qualsiasi nome porta a un server',
      why: ({ domain }) => `Il DNS ha un record jolly: anche un nome inventato, come abc.${domain}, riceve una risposta. Per questo qualche nome della mappa potrebbe non essere più in uso.`,
      fix: () => 'Se non ti serve, togli il record jolly e tieni solo i nomi che usi.',
    },
    'no-dnssec': {
      title: () => 'DNSSEC non è attivo',
      why: () => 'DNSSEC firma le risposte del DNS, così nessuno può cambiarle lungo la strada. È una protezione in più, non un’urgenza.',
      fix: () => 'Se il tuo fornitore DNS lo offre, attivalo dal suo pannello.',
    },
    'no-caa': {
      title: () => 'Nessun limite a chi può emettere certificati',
      why: () => 'Un record CAA indica quali autorità possono creare certificati per il dominio. Senza, vanno bene tutte.',
      fix: () => 'Aggiungi un record CAA con l’autorità che usi, per esempio: 0 issue "letsencrypt.org".',
    },
    'ok-dnssec': { title: () => 'DNSSEC è attivo' },
    'ok-caa': { title: () => 'Solo le autorità scelte possono emettere certificati' },
    'ok-spf': { title: () => 'SPF elenca chi può spedire email' },
    'ok-dmarc': { title: () => 'DMARC blocca le email false' },
    'ok-exposure': { title: () => 'Shodan non vede porte delicate aperte sui server del dominio' },
    'ok-certs': { title: () => 'I nomi attivi hanno certificati validi' },
  },
};
