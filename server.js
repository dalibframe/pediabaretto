#!/usr/bin/env node
// PediaBaretto: briscola, scopa e tressette in LAN. Avvio: node server.js [--port 4040]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { attach } from './src/ws.js';
import { Store } from './src/db.js';
import { Baretto } from './src/baretto.js';
import { toSvg, toTerminal } from './src/qr.js';

const { values: args } = parseArgs({ options: { port: { type: 'string' }, data: { type: 'string' }, 'reset-pin': { type: 'string' }, pin: { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
if (args.help) {
  console.log(`PediaBaretto
  node server.js                              apre il baretto sulla porta 4040
  node server.js --port 8080                  usa un'altra porta
  node server.js --data /percorso             cartella dell'archivio (predefinita: data/)
  node server.js --reset-pin Nome --pin 1234  cambia il PIN di chi l'ha dimenticato`);
  process.exit(0);
}

const root = join(import.meta.dirname, 'public'), dataDir = args.data ?? process.env.BARETTO_DATA ?? join(import.meta.dirname, 'data');
mkdirSync(dataDir, { recursive: true });
const store = new Store(join(dataDir, 'circolo.db'));

if (args['reset-pin']) {
  const p = store.byName(args['reset-pin']);
  if (!p || !/^\d{4,8}$/.test(args.pin ?? '')) { console.error(p ? 'Serve --pin con 4-8 cifre' : 'Nessun giocatore con questo nome'); process.exit(1); }
  store.setPin(p.id, args.pin);
  console.log(`PIN di ${p.name} cambiato.`);
  process.exit(0);
}

// Gli indirizzi della rete di casa vengono prima; schede virtuali e VPN in fondo.
function addresses() {
  const virtual = /^(docker|br-|veth|virbr|vmnet|vbox|tun|tap|wg|tailscale|zt|utun|vEthernet)/i;
  return Object.entries(networkInterfaces())
    .flatMap(([name, list]) => list.filter(a => a.family === 'IPv4' && !a.internal).map(a => ({ ip: a.address, bad: virtual.test(name) || a.address.startsWith('169.254.') })))
    .sort((a, b) => a.bad - b.bad || b.ip.startsWith('192.168.') - a.ip.startsWith('192.168.'))
    .filter((a, _, all) => !a.bad || all.every(x => x.bad)).map(a => a.ip);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
const HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-cache',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws:; frame-ancestors 'none'",
};
let urls = [];

const server = createServer(async (req, res) => {
  const reply = (code, type, body) => { res.writeHead(code, { ...HEADERS, 'Content-Type': type }); res.end(req.method === 'HEAD' ? undefined : body); };
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return reply(405, 'text/plain', 'Metodo non ammesso');
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/qr.svg') {
      const u = url.searchParams.get('u') ?? '';
      return urls.some(x => u === x || u.startsWith(`${x}/`)) && u.length <= 100 ? reply(200, TYPES['.svg'], toSvg(u)) : reply(400, 'text/plain', 'Indirizzo non valido');
    }
    const file = normalize(join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
    if (!file.startsWith(root + sep)) return reply(404, 'text/plain', 'Non trovato');
    reply(200, TYPES[extname(file)] ?? 'application/octet-stream', await readFile(file));
  } catch (e) {
    reply(e.code === 'ENOENT' || e.code === 'EISDIR' || e instanceof URIError ? 404 : 500, 'text/plain; charset=utf-8', 'Non trovato');
  }
});

const baretto = new Baretto(store, { speed: Number(process.env.BARETTO_SPEED ?? 1) });
attach(server, '/ws', ws => baretto.connect(ws));

const wanted = Number(args.port ?? process.env.PORT ?? 4040);
let port = wanted;
server.on('error', e => {
  if (e.code === 'EADDRINUSE' && !args.port && port < wanted + 10) return server.listen(++port);
  console.error(e.code === 'EADDRINUSE' ? `La porta ${port} è occupata: prova con --port` : e.message);
  process.exit(1);
});
server.on('listening', () => {
  port = server.address().port;
  const ips = addresses();
  urls = baretto.urls = (ips.length ? ips : ['localhost']).map(ip => `http://${ip}:${port}`);
  const bold = s => `\x1b[1;33m${s}\x1b[0m`;
  console.log(`\n  PediaBaretto è aperto.\n\n  Tu:         ${bold(`http://localhost:${port}`)}\n  Gli altri:  ${urls.map(bold).join('\n              ')}\n`);
  console.log(toTerminal(urls[0]));
  console.log('\n  Dal telefono: inquadra il codice (stessa rete Wi-Fi). Ctrl+C per chiudere; le partite aperte si riprendono al riavvio.\n');
});
server.listen(port);

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { baretto.stop(); store.db.close(); process.exit(0); });
