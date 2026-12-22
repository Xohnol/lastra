/**
 * What Lastra recognises. Everything here is plain data: adding a supplier, a
 * port or a word is a one-line change.
 */

/** Suppliers recognised from the end of a hostname. [ending, name, kind] */
const HOSTS = [
  // Email
  ['aspmx.l.google.com', 'Google Workspace', 'mail'],
  ['googlemail.com', 'Google Workspace', 'mail'],
  ['smtp.google.com', 'Google Workspace', 'mail'],
  ['mail.protection.outlook.com', 'Microsoft 365', 'mail'],
  ['mx.microsoft', 'Microsoft 365', 'mail'],
  ['pphosted.com', 'Proofpoint', 'mail'],
  ['ppe-hosted.com', 'Proofpoint Essentials', 'mail'],
  ['mimecast.com', 'Mimecast', 'mail'],
  ['iphmx.com', 'Cisco Secure Email', 'mail'],
  ['barracudanetworks.com', 'Barracuda', 'mail'],
  ['antispameurope.com', 'Hornetsecurity', 'mail'],
  ['hornetsecurity.com', 'Hornetsecurity', 'mail'],
  ['zoho.com', 'Zoho Mail', 'mail'],
  ['zoho.eu', 'Zoho Mail', 'mail'],
  ['messagingengine.com', 'Fastmail', 'mail'],
  ['protonmail.ch', 'Proton Mail', 'mail'],
  ['mail.icloud.com', 'iCloud Mail', 'mail'],
  ['kundenserver.de', 'IONOS', 'mail'],
  ['ionos.it', 'IONOS', 'mail'],
  ['ionos.com', 'IONOS', 'mail'],
  ['mail.ovh.net', 'OVHcloud', 'mail'],
  ['aruba.it', 'Aruba', 'mail'],
  ['register.it', 'Register.it', 'mail'],
  ['improvmx.com', 'ImprovMX', 'mail'],
  ['forwardemail.net', 'Forward Email', 'mail'],
  // DNS
  ['ns.cloudflare.com', 'Cloudflare', 'dns'],
  ['azure-dns.com', 'Azure DNS', 'dns'],
  ['azure-dns.net', 'Azure DNS', 'dns'],
  ['azure-dns.org', 'Azure DNS', 'dns'],
  ['azure-dns.info', 'Azure DNS', 'dns'],
  ['googledomains.com', 'Google Cloud DNS', 'dns'],
  ['domaincontrol.com', 'GoDaddy', 'dns'],
  ['technorail.com', 'Aruba', 'dns'],
  ['arubadns.net', 'Aruba', 'dns'],
  ['arubadns.cz', 'Aruba', 'dns'],
  ['register.it', 'Register.it', 'dns'],
  ['ovh.net', 'OVHcloud', 'dns'],
  ['ovh.ca', 'OVHcloud', 'dns'],
  ['anycast.me', 'OVHcloud', 'dns'],
  ['registrar-servers.com', 'Namecheap', 'dns'],
  ['gandi.net', 'Gandi', 'dns'],
  ['nsone.net', 'NS1', 'dns'],
  ['dnsimple.com', 'DNSimple', 'dns'],
  ['digitalocean.com', 'DigitalOcean', 'dns'],
  ['hetzner.com', 'Hetzner', 'dns'],
  ['akam.net', 'Akamai', 'dns'],
  ['wixdns.net', 'Wix', 'dns'],
  // Sites, shops and delivery networks reached through a CNAME
  ['github.io', 'GitHub Pages', 'site'],
  ['gitlab.io', 'GitLab Pages', 'site'],
  ['netlify.app', 'Netlify', 'site'],
  ['netlify.com', 'Netlify', 'site'],
  ['netlifyglobalcdn.com', 'Netlify', 'site'],
  ['vercel.app', 'Vercel', 'site'],
  ['vercel-dns.com', 'Vercel', 'site'],
  ['pages.dev', 'Cloudflare Pages', 'site'],
  ['workers.dev', 'Cloudflare Workers', 'site'],
  ['herokuapp.com', 'Heroku', 'site'],
  ['herokudns.com', 'Heroku', 'site'],
  ['azurewebsites.net', 'Azure App Service', 'site'],
  ['azurestaticapps.net', 'Azure Static Web Apps', 'site'],
  ['cloudapp.azure.com', 'Microsoft Azure', 'site'],
  ['cloudapp.net', 'Microsoft Azure', 'site'],
  ['trafficmanager.net', 'Azure Traffic Manager', 'site'],
  ['blob.core.windows.net', 'Azure Storage', 'site'],
  ['myshopify.com', 'Shopify', 'site'],
  ['squarespace.com', 'Squarespace', 'site'],
  ['wixsite.com', 'Wix', 'site'],
  ['webflow.com', 'Webflow', 'site'],
  ['webflow.io', 'Webflow', 'site'],
  ['wordpress.com', 'WordPress.com', 'site'],
  ['wpengine.com', 'WP Engine', 'site'],
  ['ghost.io', 'Ghost', 'site'],
  ['hubspot.net', 'HubSpot', 'site'],
  ['hs-sites.com', 'HubSpot', 'site'],
  ['hs-sites-eu1.com', 'HubSpot', 'site'],
  ['unbouncepages.com', 'Unbounce', 'site'],
  ['readthedocs.io', 'Read the Docs', 'site'],
  ['gitbook.io', 'GitBook', 'site'],
  ['ghs.googlehosted.com', 'Google', 'site'],
  ['ghs.google.com', 'Google', 'site'],
  ['storage.googleapis.com', 'Google Cloud Storage', 'site'],
  ['elasticbeanstalk.com', 'AWS Elastic Beanstalk', 'site'],
  ['elb.amazonaws.com', 'AWS', 'site'],
  ['awsglobalaccelerator.com', 'AWS', 'site'],
  ['cloudfront.net', 'Amazon CloudFront', 'cdn'],
  ['azureedge.net', 'Azure CDN', 'cdn'],
  ['azurefd.net', 'Azure Front Door', 'cdn'],
  ['fastly.net', 'Fastly', 'cdn'],
  ['edgekey.net', 'Akamai', 'cdn'],
  ['edgesuite.net', 'Akamai', 'cdn'],
  ['akamaiedge.net', 'Akamai', 'cdn'],
  ['akamaized.net', 'Akamai', 'cdn'],
  ['cdn.cloudflare.net', 'Cloudflare', 'cdn'],
  ['b-cdn.net', 'bunny.net', 'cdn'],
  ['impervadns.net', 'Imperva', 'cdn'],
  // Support, status, forms
  ['zendesk.com', 'Zendesk', 'app'],
  ['freshdesk.com', 'Freshdesk', 'app'],
  ['helpscoutdocs.com', 'Help Scout', 'app'],
  ['statuspage.io', 'Statuspage', 'app'],
  ['stspg-customer.com', 'Statuspage', 'app'],
  ['uservoice.com', 'UserVoice', 'app'],
  ['readme.io', 'ReadMe', 'app'],
  ['autodiscover.outlook.com', 'Microsoft 365', 'app'],
  ['sendgrid.net', 'SendGrid', 'sender'],
  ['mailgun.org', 'Mailgun', 'sender'],
];

/** Storage buckets have the region in the middle of the name, so an ending is not enough. */
const HOST_PATTERNS = [
  [/\.s3[.-][a-z0-9.-]*amazonaws\.com$|(^|\.)s3\.amazonaws\.com$/, 'Amazon S3', 'site'],
  [/(^|\.)awsdns-\d+\.(com|net|org|co\.uk)$/, 'Amazon Route 53', 'dns'],
  [/(^|\.)ui-dns\.(com|de|org|biz)$/, 'IONOS', 'dns'],
  [/\.compute(-1)?\.amazonaws\.com$/, 'AWS', 'site'],
];

/** Services allowed to send email for the domain, from the `include:` parts of its SPF record. */
const SENDERS = [
  ['_spf.google.com', 'Google Workspace'],
  ['spf.protection.outlook.com', 'Microsoft 365'],
  ['sendgrid.net', 'SendGrid'],
  ['servers.mcsv.net', 'Mailchimp'],
  ['spf.mandrillapp.com', 'Mailchimp Transactional'],
  ['mailgun.org', 'Mailgun'],
  ['amazonses.com', 'Amazon SES'],
  ['_spf.salesforce.com', 'Salesforce'],
  ['mail.zendesk.com', 'Zendesk'],
  ['spf.mailjet.com', 'Mailjet'],
  ['spf.brevo.com', 'Brevo'],
  ['spf.sendinblue.com', 'Brevo'],
  ['hubspotemail.net', 'HubSpot'],
  ['mktomail.com', 'Marketo'],
  ['zoho.com', 'Zoho'],
  ['zoho.eu', 'Zoho'],
  ['aruba.it', 'Aruba'],
  ['mx.ovh.com', 'OVHcloud'],
  ['spf.mtasv.net', 'Postmark'],
  ['freshemail.io', 'Freshdesk'],
  ['spf.constantcontact.com', 'Constant Contact'],
  ['pphosted.com', 'Proofpoint'],
  ['mimecast.com', 'Mimecast'],
];

/** Accounts a company has confirmed by adding a TXT record. */
const ACCOUNTS = [
  ['google-site-verification=', 'Google'],
  ['ms=', 'Microsoft 365'],
  ['facebook-domain-verification=', 'Meta Business'],
  ['apple-domain-verification=', 'Apple Business'],
  ['atlassian-domain-verification=', 'Atlassian'],
  ['adobe-idp-site-verification=', 'Adobe'],
  ['adobe-sign-verification=', 'Adobe Acrobat Sign'],
  ['docusign=', 'DocuSign'],
  ['stripe-verification=', 'Stripe'],
  ['slack-domain-verification=', 'Slack'],
  ['zoom_verify_', 'Zoom'],
  ['zoom-domain-verification=', 'Zoom'],
  ['dropbox-domain-verification=', 'Dropbox'],
  ['notion-domain-verification=', 'Notion'],
  ['miro-verification=', 'Miro'],
  ['canva-site-verification=', 'Canva'],
  ['openai-domain-verification=', 'OpenAI'],
  ['anthropic-domain-verification', 'Anthropic'],
  ['webexdomainverification', 'Webex'],
  ['cisco-ci-domain-verification=', 'Cisco'],
  ['citrix-verification-code=', 'Citrix'],
  ['mongodb-site-verification=', 'MongoDB Atlas'],
  ['twilio-domain-verification=', 'Twilio'],
  ['shopify-verification-code=', 'Shopify'],
  ['hubspot-developer-verification=', 'HubSpot'],
  ['hubspot-domain-verification=', 'HubSpot'],
  ['pardot', 'Salesforce Pardot'],
  ['onetrust-domain-verification=', 'OneTrust'],
  ['globalsign-domain-verification=', 'GlobalSign'],
  ['1password-site-verification=', '1Password'],
  ['teamviewer-sso-verification=', 'TeamViewer'],
  ['pinterest-site-verification=', 'Pinterest'],
  ['tiktok-domain-verification=', 'TikTok'],
  ['yandex-verification:', 'Yandex'],
  ['jamf-site-verification=', 'Jamf'],
];

const endsWithHost = (host, ending) => host === ending || host.endsWith(`.${ending}`);

/** The supplier behind a hostname, or null. `kinds` limits the search, for example to email. */
export function supplierOf(host, kinds) {
  const fits = (kind) => !kinds || kinds.includes(kind);
  const hit =
    HOSTS.find(([ending, , kind]) => fits(kind) && endsWithHost(host, ending)) ??
    HOST_PATTERNS.find(([pattern, , kind]) => fits(kind) && pattern.test(host));
  return hit ? { name: hit[1], kind: hit[2] } : null;
}

export const senderOf = (include) => SENDERS.find(([ending]) => endsWithHost(include, ending))?.[1] ?? null;

export const accountOf = (txt) => {
  const text = txt.toLowerCase();
  return ACCOUNTS.find(([start]) => text.startsWith(start))?.[1] ?? null;
};

/**
 * Networks that sit in front of other people's servers. The ports seen there
 * belong to the network, not to the scanned domain, so no finding is raised.
 */
export const EDGE_NETWORKS = new Map([
  [13335, 'Cloudflare'],
  [209242, 'Cloudflare'],
  [54113, 'Fastly'],
  [20940, 'Akamai'],
  [16625, 'Akamai'],
  [19551, 'Imperva'],
  [30148, 'Sucuri'],
  [60068, 'CDN77'],
  [200325, 'bunny.net'],
]);

/** Ports worth a name. `risk` groups the ones that should not be open to everyone. */
export const PORTS = {
  21: { name: 'FTP', risk: 'ftp' },
  22: { name: 'SSH', risk: 'ssh' },
  23: { name: 'Telnet', risk: 'remote' },
  25: { name: 'SMTP' },
  53: { name: 'DNS' },
  80: { name: 'HTTP' },
  110: { name: 'POP3' },
  135: { name: 'Windows RPC', risk: 'files' },
  139: { name: 'NetBIOS', risk: 'files' },
  143: { name: 'IMAP' },
  161: { name: 'SNMP', risk: 'panel' },
  389: { name: 'LDAP', risk: 'panel' },
  443: { name: 'HTTPS' },
  445: { name: 'SMB', risk: 'files' },
  465: { name: 'SMTPS' },
  587: { name: 'SMTP' },
  873: { name: 'rsync', risk: 'files' },
  993: { name: 'IMAPS' },
  995: { name: 'POP3S' },
  1433: { name: 'SQL Server', risk: 'database' },
  1521: { name: 'Oracle', risk: 'database' },
  2049: { name: 'NFS', risk: 'files' },
  2082: { name: 'cPanel', risk: 'panel' },
  2083: { name: 'cPanel', risk: 'panel' },
  2086: { name: 'WHM', risk: 'panel' },
  2087: { name: 'WHM', risk: 'panel' },
  2375: { name: 'Docker', risk: 'infra' },
  2379: { name: 'etcd', risk: 'infra' },
  3306: { name: 'MySQL', risk: 'database' },
  3389: { name: 'RDP', risk: 'remote' },
  5432: { name: 'PostgreSQL', risk: 'database' },
  5601: { name: 'Kibana', risk: 'panel' },
  5900: { name: 'VNC', risk: 'remote' },
  5901: { name: 'VNC', risk: 'remote' },
  5984: { name: 'CouchDB', risk: 'database' },
  5985: { name: 'WinRM', risk: 'remote' },
  6379: { name: 'Redis', risk: 'database' },
  6443: { name: 'Kubernetes', risk: 'panel' },
  8006: { name: 'Proxmox', risk: 'panel' },
  8080: { name: 'HTTP' },
  8443: { name: 'HTTPS' },
  9200: { name: 'Elasticsearch', risk: 'database' },
  10000: { name: 'Webmin', risk: 'panel' },
  10250: { name: 'Kubelet', risk: 'infra' },
  11211: { name: 'Memcached', risk: 'database' },
  15672: { name: 'RabbitMQ', risk: 'panel' },
  27017: { name: 'MongoDB', risk: 'database' },
};

/** Where to look a domain up by hand when its registry publishes no open data. */
export const registryPage = (tld) =>
  tld === 'it' ? 'https://www.nic.it/it/webwhois' : `https://www.iana.org/domains/root/db/${tld}.html`;

const TEST_WORDS = new Set([
  'dev', 'develop', 'devel', 'test', 'tests', 'testing', 'prova', 'prove', 'stage', 'staging', 'uat', 'qa',
  'preprod', 'collaudo', 'sviluppo', 'demo', 'sandbox', 'beta', 'old', 'vecchio', 'backup', 'bak', 'legacy', 'tmp', 'temp',
]);

const ENTRY_WORDS = new Set([
  'admin', 'administrator', 'amministrazione', 'panel', 'cpanel', 'plesk', 'whm', 'phpmyadmin', 'pma', 'vpn', 'remote',
  'remoto', 'rdp', 'rdweb', 'citrix', 'intranet', 'jenkins', 'gitlab', 'git', 'grafana', 'kibana', 'nas', 'erp', 'gestionale',
]);

/** 'test', 'entry' or null, judged only from the words in the name. */
export function kindOfName(short) {
  const words = short.split(/[.\-_]|(?<=[a-z])(?=\d)|(?<=\d)(?=[a-z])/);
  if (words.some((w) => TEST_WORDS.has(w))) return 'test';
  if (words.some((w) => ENTRY_WORDS.has(w))) return 'entry';
  return null;
}

/** Products whose usual name cannot be rebuilt from their CPE. */
const PRODUCTS = {
  http_server: 'Apache HTTP Server', nginx: 'nginx', openssh: 'OpenSSH', openssl: 'OpenSSL', php: 'PHP', mysql: 'MySQL',
  mariadb: 'MariaDB', postgresql: 'PostgreSQL', mongodb: 'MongoDB', internet_information_services: 'Microsoft IIS',
  iis: 'Microsoft IIS', wordpress: 'WordPress', jquery: 'jQuery', proftpd: 'ProFTPD', 'pure-ftpd': 'Pure-FTPd', vsftpd: 'vsftpd',
  'node.js': 'Node.js', phpmyadmin: 'phpMyAdmin', exchange_server: 'Microsoft Exchange Server', linux_kernel: 'Linux',
  litespeed_web_server: 'LiteSpeed', ntp: 'ntpd', mod_wsgi: 'mod_wsgi', mod_ssl: 'mod_ssl', mod_perl: 'mod_perl', ruby_on_rails: 'Ruby on Rails', bootstrap: 'Bootstrap', windows: 'Microsoft Windows', debian_linux: 'Debian', ubuntu_linux: 'Ubuntu',
};

/** Readable names for a list of CPEs, those with a version first. "Python" is dropped next to "Python 3.12". */
export function softwareNames(cpes) {
  const names = [...new Set(cpes.map(softwareName))];
  const hasVersion = (name) => /\d/.test(name.split(' ').at(-1));
  return names
    .filter((name) => !names.some((other) => other.startsWith(`${name} `) && hasVersion(other)))
    .sort((a, b) => hasVersion(b) - hasVersion(a));
}

// cpe:/a:apache:http_server:2.4.49 → "Apache HTTP Server 2.4.49"
function softwareName(cpe) {
  const [, , product = '', version = ''] = cpe.replace(/^cpe:(\/|2\.3:)/, '').replace(/\\/g, '').split(':');
  const name = PRODUCTS[product] ?? product.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  return /\d/.test(version) ? `${name} ${version}` : name;
}
