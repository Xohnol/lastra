const many = (n, one, other) => (n === 1 ? one : other.replace('{n}', n));

export default {
  code: 'en',
  label: 'English',
  language: 'Language',

  footer: 'Lastra is open source and has no server: the domain you type is sent only to the sources listed. It reads data that is already public. Active testing of a site needs the permission of whoever runs it.',

  start: {
    title: 'What a domain shows to the outside world',
    intro: 'Type a domain. Lastra reads the internet’s public records and shows you its subdomains, servers, certificates and exposed points.',
    field: 'Domain to scan',
    placeholder: 'example.com',
    go: 'Scan',
    example: 'See an example',
    promises: [
      ['It leaves the site alone', 'It only reads public sources and never connects to the servers it describes.'],
      ['It is not about people', 'Names, emails and phone numbers are dropped, even when a source shows them.'],
      ['You can check everything', 'Every fact carries its source, with a link to see it for yourself.'],
    ],
  },

  map: {
    example: 'Made-up example: the company, addresses and networks do not exist',
    public: 'Public sources only',
    developing: 'Reading the sources',
    slow: 'The report is ready to read. Only the certificate history from crt.sh is missing, which can take a minute: when it arrives, the page updates by itself.',
    counts: {
      names: (n) => many(n, 'active name', 'active names'),
      servers: (n) => many(n, 'server', 'servers'),
      networks: (n) => many(n, 'network', 'networks'),
      certs: (n) => many(n, 'valid certificate', 'valid certificates'),
    },
    left: 'Who keeps it running',
    right: 'Where it lives',
    legend: 'Each rib leads to a service or a network, each bright dot is a name or a record. A red circle marks something to fix, a red line something to improve. Select a word to see the details.',
    more: (n) => many(n, 'one more', '{n} more'),
    moreNetworks: (n) => many(n, 'Show one more network', 'Show {n} more networks'),
    lessNetworks: 'Show fewer networks',
    unknownNetwork: 'Unknown network',
    readingNetwork: 'Reading networks',
    searched: (query, domain) => `You searched for ${query}: this is all of ${domain}.`,
    nothing: 'No name answers with a public address.',
    lost: {
      dangling: 'Point to a service that no longer exists',
      private: 'Inside the internal network only',
      silent: 'Without an address',
      gone: 'No longer in the DNS',
    },
    managed: 'run by',
    behind: (edge) => `Behind ${edge}: the real server is hidden`,
  },

  marks: { cves: 'known flaws' },

  cards: {
    registry: 'Registration',
    dns: 'DNS',
    mail: 'Email',
    certs: 'Certificates',
    services: 'Connected services',
    related: 'Related domains',
    lost: 'Names without a server',
    since: (date) => `Registered on ${date}`,
    until: (date) => `Expires on ${date}`,
    noRegistry: (tld) => `The .${tld} registry does not publish this as open data`,
    registryFailed: 'The registry did not answer',
    ownDns: 'Own name servers',
    noMail: 'Does not receive email',
    ownMail: 'Own mail servers',
    dnssecOn: 'DNSSEC on',
    dnssecOff: 'DNSSEC off',
    spf: 'SPF',
    dmarc: 'DMARC',
    yes: 'yes',
    no: 'missing',
    dmarcState: { none: 'watching only', quarantine: 'quarantines', reject: 'rejects' },
    nextExpiry: (date) => `First to expire on ${date}`,
    noCerts: 'No certificate found',
    relatedHint: 'Named in the same certificates',
  },

  report: {
    title: 'Report',
    levels: { high: 'Fix this', medium: 'Improve this', info: 'Good to know', ok: 'All good' },
    summary: (high, medium) => {
      const parts = [];
      if (high) parts.push(many(high, 'one thing to fix', '{n} things to fix'));
      if (medium) parts.push(high ? many(medium, 'one to improve', '{n} to improve') : many(medium, 'one thing to improve', '{n} things to improve'));
      if (!parts.length) return 'Nothing urgent in the public sources.';
      const text = parts.join(' and ');
      return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
    },
    fix: 'What to do',
    show: (n) => many(n, 'Show one more', 'Show {n} more'),
    rest: (n) => many(n, 'and one more, in the JSON data', 'and {n} more, in the JSON data'),
    limits: 'This report describes what public sources know today. It does not prove that everything else is safe.',
    copy: 'Copy the report',
    copied: 'Copied',
    copyFailed: 'The browser did not allow copying',
    print: 'Print or save as PDF',
    json: 'Download the data (JSON)',
  },

  tables: {
    names: 'All names',
    certs: 'Certificates',
    sources: 'Sources',
    filter: 'Search the names',
    noMatch: 'No name matches.',
    name: 'Name',
    state: 'State',
    address: 'Address',
    network: 'Network',
    certificate: 'Certificate until',
    issuer: 'Issued by',
    covers: 'Covers',
    from: 'From',
    to: 'To',
    source: 'Source',
    gives: 'What it tells',
    outcome: 'Outcome',
    more: 'Show more',
    skippedNames: (n) => many(n, 'One name was not checked, to go easy on the free sources.', '{n} names were not checked, to go easy on the free sources.'),
    skippedAddresses: (n) => many(n, 'One address was not checked, to go easy on the free sources.', '{n} addresses were not checked, to go easy on the free sources.'),
    skippedCerts: 'Cert Spotter has more certificates than the ones read here.',
    certsFailed: 'Neither certificate source answered, so most subdomains are missing. Try again later.',
  },

  details: {
    close: 'Close',
    names: 'Names on this server',
    siblings: 'Other addresses of the same names',
    ports: 'Open ports',
    noPorts: 'Shodan has no data on this address.',
    software: 'Recognised software',
    cves: 'Flaws linked to the declared version',
    exploited: 'already used in real attacks',
    network: 'Network',
    country: 'Country of registration',
    prefix: 'Address block',
    certificate: 'Certificate',
    seen: 'Seen in',
    registrar: 'Registrar',
    holder: 'Holder',
    nameServers: 'Name servers',
    servers: 'Servers',
    status: 'Status',
    lookUp: 'Look it up by hand',
    target: 'Points to',
    validity: (date, expired) => (expired ? 'expired on' : 'valid until') + ` ${date}`,
  },

  nameStates: {
    live: 'active',
    gone: 'retired',
    silent: 'no address',
    private: 'internal only',
    dangling: 'orphan',
    unknown: 'not verified',
    skipped: 'not checked',
    waiting: 'reading',
  },

  kinds: { mail: 'email', dns: 'DNS', site: 'website', cdn: 'delivery network', app: 'service', sender: 'sends email', account: 'verified account' },

  sources: {
    gives: {
      dns: 'Addresses of the names, email and protections of the domain',
      certspotter: 'Valid certificates, which reveal the subdomains',
      crtsh: 'Certificate history, expired ones included',
      rdap: 'Registrar, creation and expiry of the domain',
      cymru: 'The network each server belongs to',
      internetdb: 'Ports and software seen in Shodan’s own scans',
      kev: 'Flaws already used in real attacks, according to CISA',
    },
    terms: { internetdb: 'Free for non-commercial use only' },
    states: {
      waiting: 'Waiting',
      running: 'Reading',
      done: 'Read',
      partial: 'Partly read',
      failed: 'Not read',
      unavailable: 'Publishes no data on this domain',
      unneeded: 'Not needed',
    },
    errors: {
      limit: 'has reached its free request limit, try again in an hour',
      timeout: 'took too long',
      down: 'is out of service',
      unreachable: 'cannot be reached from here',
      refused: 'refused the request',
      format: 'gave an unreadable answer',
    },
    count: (n) => many(n, 'one result', '{n} results'),
    gap: (name, error, gives, partial) => partial
      ? `${name} ${error}, so some data is missing.`
      : `${name} ${error}. Missing: ${gives.charAt(0).toLowerCase()}${gives.slice(1)}.`,
  },

  errors: {
    empty: () => 'Type a domain, for example example.com.',
    email: () => 'That is an email address. Lastra scans domains, not people: try the part after the @.',
    ip: () => 'That is an IP address. Type a domain, for example example.com.',
    suffix: (input) => `“${input}” is an extension, not a domain. Add the name that comes before it.`,
    invalid: () => 'That does not look like a domain. Write it like this: example.com.',
    missing: (input) => `${input} does not exist in the DNS. Check the spelling.`,
    offline: () => 'The public sources do not answer. Check your connection and try again.',
    crash: () => 'Something went wrong during the scan. Try again.',
  },

  findings: {
    'open-database': {
      title: ({ n }) => many(n, 'A database answers from the internet', '{n} databases answer from the internet'),
      why: () => 'A database should only talk to the site or program that uses it. If anyone can reach it, one weak password or one flaw is enough to copy or delete the data.',
      fix: ({ shared }) => shared
        ? 'This address looks like shared hosting, where the provider manages the ports. Ask them whether access is protected, and use a long password for your database.'
        : 'Close the port to the public in the firewall and let through only the servers that need it. Then change the database passwords.',
    },
    'open-remote': {
      title: ({ n }) => many(n, 'Remote control of a computer is open to the internet', '{n} remote control ports are open to the internet'),
      why: () => 'This is how a computer is controlled from afar. It is one of the most common ways in for ransomware, because attackers can try one password after another.',
      fix: () => 'Remove direct access and put it behind a VPN with two-step verification.',
    },
    'open-files': {
      title: () => 'Shared folders reachable from the internet',
      why: () => 'These services exchange files inside an internal network. Open to everyone, they can expose documents or let malware in.',
      fix: () => 'Close these ports to the public. To share files with the outside, use a VPN or a service made for it.',
    },
    'open-infra': {
      title: () => 'The engine that runs the servers is open to the internet',
      why: () => 'Docker, Kubernetes and etcd control whole machines. Anyone who reaches them unprotected can start programs and read passwords.',
      fix: () => 'Close the port to the public now, and check for containers or users you do not recognise.',
    },
    'open-ftp': {
      title: () => 'FTP is still in use',
      why: () => 'FTP sends passwords and files unencrypted: anyone along the way can read them.',
      fix: () => 'Move to SFTP and turn FTP off. If the server belongs to a hosting provider, choose SFTP in your program and change the password.',
    },
    'open-panel': {
      title: () => 'Management panels visible to everyone',
      why: () => 'These are the doors used to administer servers and services. Anyone who finds them can try to get in.',
      fix: () => 'Allow only the addresses you use, or put them behind a VPN, and turn on two-step verification.',
    },
    'open-ssh': {
      title: () => 'SSH is reachable from the internet',
      why: () => 'It is the normal way to administer a Linux server, so it is not a mistake. It does attract constant login attempts.',
      fix: () => 'Accept keys only, not passwords, and keep the server up to date.',
    },
    compromised: {
      title: ({ n }) => many(n, 'A server appears to be compromised', '{n} servers appear to be compromised'),
      why: () => 'Shodan has recognised signs of malware or outside control on this address.',
      fix: () => 'Isolate the server, change the passwords used there and have it checked. If the address is no longer yours, remove the name from the DNS.',
    },
    exploited: {
      title: () => 'Software with flaws already used in real attacks',
      why: () => 'The version the server declares is among those affected, and CISA has seen these flaws exploited. It is a strong hint, not proof: some systems fix the flaw without changing the version number.',
      fix: () => 'Check the installed version today and update it. If you cannot do it right away, take the service off the internet.',
    },
    vulnerable: {
      title: () => 'Software with known flaws',
      why: () => 'Shodan links these flaws to the version the server declares. It is a hint, not proof: some systems fix flaws without changing the version number.',
      fix: () => 'Check which updates are missing and install them.',
    },
    'end-of-life': {
      title: () => 'Software that no longer gets updates',
      why: () => 'The maker has stopped fixing it, so every new flaw will stay open.',
      fix: () => 'Plan the move to a version that is still supported.',
    },
    dangling: {
      title: ({ n }) => many(n, 'A name points to a service that no longer exists', '{n} names point to services that no longer exist'),
      why: ({ free }) => free
        ? 'The destination uses a domain that does not exist today. Whoever registers it can show your visitors their own page, with your name in the address bar.'
        : 'Anyone who opens an account with the same provider could claim that address and show your visitors their own page, with your name in the address bar.',
      fix: () => 'Delete these records from the DNS, or point them to a service in use.',
    },
    'broken-link': {
      title: () => 'Names that point nowhere',
      why: () => 'The destination is no longer in the DNS. Usually it is a service that was turned off and forgotten.',
      fix: () => 'If you do not need them, delete the records from the DNS.',
    },
    'cert-expired': {
      title: () => 'Expired certificates on names still in use',
      why: () => 'For these names the latest public certificate has expired. If they still answer over HTTPS, browsers warn visitors that the site is not safe.',
      fix: () => 'Renew the certificate, ideally automatically, or retire the name if it is no longer needed.',
    },
    'cert-expiring': {
      title: () => 'Certificates about to expire',
      why: () => 'No renewal has shown up yet. Once they expire, browsers will show a warning instead of the site.',
      fix: () => 'Check that automatic renewal works.',
    },
    'no-dmarc': {
      title: () => 'DMARC is missing: sending fake email in your name is easy',
      why: ({ repeated }) => (repeated ? 'There are two DMARC records, and receivers then ignore both. ' : '') + 'DMARC tells receivers what to do with messages that pretend to come from you. Without it, a fake invoice with your address is far more likely to arrive.',
      fix: ({ repeated }) => repeated ? 'Keep only one DMARC record.' : 'Add a DMARC record. Start with p=none to observe, then move to quarantine and finally to reject.',
    },
    'dmarc-watching': {
      title: () => 'DMARC watches but does not stop fake email',
      why: () => 'With p=none, messages that pretend to come from you are reported but still delivered.',
      fix: () => 'Read the reports for a few weeks, fix the services that send for you, then move to p=quarantine or p=reject.',
    },
    'no-spf': {
      title: () => 'SPF is missing',
      why: () => 'SPF lists the servers allowed to send email for the domain. Without it, receivers cannot tell them apart from any other.',
      fix: () => 'Add a TXT record that starts with v=spf1 and lists who sends for you. If the domain sends no email, “v=spf1 -all” is enough.',
    },
    'spf-repeated': {
      title: () => 'Several SPF records cancel each other out',
      why: () => 'The standard allows only one: with two, the check fails for your own email too.',
      fix: () => 'Merge them into one record.',
    },
    'spf-open': {
      title: () => 'SPF lets anyone send email in your name',
      why: () => 'The record ends with +all, which means “any server is fine”.',
      fix: () => 'List the servers you really use and end the record with -all.',
    },
    'spf-weak': {
      title: () => 'SPF does not say what to do with other servers',
      why: () => 'The record lists who can send, but gives no verdict on everyone else.',
      fix: () => 'End the record with -all, or with ~all while you test.',
    },
    'domain-expiring': {
      title: ({ days }) => days < 0 ? 'The domain appears to have expired' : many(days, 'The domain expires in one day', days ? 'The domain expires in {n} days' : 'The domain expires today'),
      why: () => 'If it is not renewed, the site and email stop, and after a few weeks anyone can register it.',
      fix: () => 'Check with the registrar that automatic renewal is on and the payment method is valid.',
    },
    'domain-unlocked': {
      title: () => 'The domain is not locked against transfers',
      why: () => 'The lock stops the domain from being moved to another registrar without your consent.',
      fix: () => 'Turn on the transfer lock in the registrar’s panel.',
    },
    'test-names': {
      title: () => 'Test environments or old sites still running',
      why: () => 'The names suggest test or abandoned copies. They often have simple passwords and outdated software, and anyone can find them in certificate records.',
      fix: () => 'Turn off the ones you do not need and protect the others with a password or a VPN.',
    },
    'entry-names': {
      title: () => 'Entrances recognisable by name',
      why: () => 'VPNs, panels and business systems are useful, and having them is not a mistake. But the name gives away their purpose, and that is where someone looking for a way in starts.',
      fix: () => 'Check that they have two-step verification and the latest updates.',
    },
    'private-address': {
      title: () => 'Internal addresses published in the DNS',
      why: () => 'They cannot be reached from outside, but they describe how the internal network is built.',
      fix: () => 'If you can, keep these names in an internal DNS.',
    },
    wildcard: {
      title: () => 'Any name leads to a server',
      why: ({ domain }) => `The DNS has a wildcard record: even a made-up name, such as abc.${domain}, gets an answer. Some names on the map may therefore no longer be in use.`,
      fix: () => 'If you do not need it, remove the wildcard record and keep only the names you use.',
    },
    'no-dnssec': {
      title: () => 'DNSSEC is off',
      why: () => 'DNSSEC signs DNS answers so nobody can change them along the way. It is an extra protection, not an emergency.',
      fix: () => 'If your DNS provider offers it, turn it on from their panel.',
    },
    'no-caa': {
      title: () => 'No limit on who can issue certificates',
      why: () => 'A CAA record states which authorities can create certificates for the domain. Without it, all of them can.',
      fix: () => 'Add a CAA record with the authority you use, for example: 0 issue "letsencrypt.org".',
    },
    'ok-dnssec': { title: () => 'DNSSEC is on' },
    'ok-caa': { title: () => 'Only chosen authorities can issue certificates' },
    'ok-spf': { title: () => 'SPF lists who can send email' },
    'ok-dmarc': { title: () => 'DMARC stops fake email' },
    'ok-exposure': { title: () => 'Shodan sees no sensitive port open on the domain’s servers' },
    'ok-certs': { title: () => 'Active names have valid certificates' },
  },
};
