// La radio: il comando del tavolo, l'elenco di Radio Browser (con un finto servizio) e la Content Security Policy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { open } from './aiuto.js';
import { cerca, trova } from '../public/radio.js';

const A = '960cf833-0601-11e8-ae97-52543be04c81', B = 'd1a54d2e-623e-4970-ab11-35f7b56c5ec3';

test('radio del tavolo: solo chi l’ha aperto, solo identificativo e nome, anche agli spettatori', async () => {
  const s = await open(':memory:', 1), a = await s.client('Ada'), b = await s.client('Bruno'), c = await s.client('Carla');
  const id = await a.ask('create', { game: 'briscola', n: 2, opts: {} });
  assert.equal((await b.ask('watch', { table: id })).radio, null);
  await assert.rejects(c.ask('radio', { stazione: A, nome: 'x' }), /Non sei seduto/);
  await c.ask('join', { table: id });
  await assert.rejects(c.ask('radio', { stazione: A, nome: 'x' }), /chi ha aperto/);
  for (const stazione of ['https://altrove.example/a.mp3', `${A}/../x`, `${A}\n`, '', 7, true, {}, [A], undefined]) await assert.rejects(a.ask('radio', { stazione, nome: 'x' }), /non valida/, String(stazione));

  await a.ask('radio', { stazione: A.toUpperCase(), nome: '  Radio\n\u202e <b>Prova</b>\u0000 ', url: 'https://altrove.example/a.mp3' });
  for (const x of [a, b, c]) assert.deepEqual(await x.until(() => x.table?.radio), { id: A, nome: 'Radio <b>Prova</b>' });
  assert.ok(!JSON.stringify(s.baretto.tables.get(id)).includes('altrove'));
  await a.ask('radio', { stazione: A, nome: 'Uguale' }); // la stessa: niente da fare, e non conta per il limite
  await assert.rejects(a.ask('radio', { stazione: B, nome: 'Altra' }), /pazienza/);
  await a.ask('radio', { stazione: null }); // togliere si può sempre
  await b.until(() => b.table.radio === null);

  s.baretto.rt.get(id).last.clear();
  await a.ask('radio', { stazione: B, nome: `${'🎷'.repeat(300)}` });
  assert.equal([...s.baretto.tables.get(id).radio.nome].length, 60);
  assert.ok(s.baretto.tables.get(id).radio.nome.isWellFormed());
  s.baretto.rt.get(id).last.clear();
  await a.ask('radio', { stazione: A, nome: { x: 1 } });
  assert.equal(s.baretto.tables.get(id).radio.nome, 'Radio senza nome');
  await a.ask('leave', { table: id }); // il tavolo passa a Carla, e con lui la radio
  await c.ask('radio', { stazione: null });
  await s.close();
});

test('radio del tavolo: durante la partita non sposta tempi e scadenze', async () => {
  const s = await open(':memory:', 1), a = await s.client('Ada');
  const id = await a.ask('create', { game: 'scopa', n: 2, opts: { timer: 30 }, now: true }), rt = s.baretto.rt.get(id), { due, turnAt } = rt;
  await a.ask('radio', { stazione: A, nome: 'Prova' });
  assert.deepEqual([rt.due, rt.turnAt], [due, turnAt]);
  await s.close();
});

// Una stazione nella forma documentata su docs.radio-browser.info.
const voce = (n, x = {}) => ({ stationuuid: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, name: `Radio ${n}`, url: `https://r.example/${n}`, url_resolved: `https://r.example/${n}`, countrycode: 'IT', codec: 'MP3', bitrate: 128, hls: 0, lastcheckok: 1, ssl_error: 0, ...x });

test('elenco: ripiego sui server, filtri, stazioni che un browser non sa suonare', async t => {
  const chieste = [], vero = globalThis.fetch;
  let risponde = () => null;
  globalThis.document = { createElement: () => ({ canPlayType: tipo => (tipo === 'audio/flac' ? '' : 'maybe') }) };
  globalThis.fetch = async (url, opz) => {
    const u = new URL(url);
    chieste.push(u);
    assert.equal(opz.credentials, 'omit');
    const r = risponde(u);
    if (!r) throw new TypeError('fetch failed');
    return Response.json(r);
  };
  t.after(() => { globalThis.fetch = vero; delete globalThis.document; });

  await assert.rejects(cerca({ tag: 'jazz' }), /serve internet/);
  assert.deepEqual(chieste.map(u => u.host.split('.')[0]), ['all', 'de1', 'fi1']);

  // L'elenco dei server contiene anche un nome che non c'entra: non si chiama mai. Il primo che si prova è guasto.
  let guasto = null;
  chieste.length = 0;
  risponde = u => {
    if (u.pathname === '/json/servers') return u.host.startsWith('all') ? null : [{ ip: '1.1.1.1', name: 'xx1.api.radio-browser.info' }, { ip: '::1', name: 'xx1.api.radio-browser.info' }, { name: 'xx2.api.radio-browser.info' }, { name: 'altrove.example' }];
    guasto ??= u.host;
    if (u.host === guasto) return null;
    return [voce(1), voce(2, { url_resolved: 'http://r.example/2' }), voce(3, { hls: 1 }), voce(4, { lastcheckok: 0 }), voce(5, { codec: 'UNKNOWN' }), voce(6, { codec: 'AAC,H.264' }), voce(7, { codec: 'FLAC' }),
      voce(8, { url_resolved: 'https://r.example/x.m3u8' }), voce(9, { url_resolved: 'https://r.example/1' }), voce(10, { stationuuid: 'storto' }), voce(11, { url_resolved: 'javascript:alert(1)' }), voce(12, { codec: 'constructor' }),
      voce(13, { name: '  Radio\t<i>13</i> ', codec: 'AAC+', bitrate: 0, countrycode: '' })];
  };
  const r = await cerca({ tag: 'jazz' });
  assert.deepEqual(r.map(s => [s.nome, s.sotto]), [['Radio 1', 'Italia · 128 kbps'], ['Radio <i>13</i>', '']]);
  assert.ok(chieste.every(u => u.protocol === 'https:' && u.host.endsWith('.api.radio-browser.info')));
  const q = chieste.at(-1).searchParams;
  assert.deepEqual(['tag', 'is_https', 'hidebroken', 'order', 'reverse'].map(k => q.get(k)), ['jazz', 'true', 'true', 'clickcount', 'true']);

  chieste.length = 0;
  risponde = u => (u.host === guasto ? null : u.searchParams.get('uuids') === A ? [voce(1, { stationuuid: A })] : u.searchParams.get('uuids') === B ? [voce(2, { hls: 1 })] : []);
  assert.equal((await trova(A)).url, 'https://r.example/1');
  assert.equal(chieste.length, 1); // il server guasto è finito in coda
  await assert.rejects(trova(B), /non si può ascoltare/);
  await assert.rejects(trova('00000000-0000-4000-8000-000000000099'), /non è più nell’elenco/);
});

test('la CSP apre solo Radio Browser e l’audio in HTTPS', async t => {
  const data = mkdtempSync(join(tmpdir(), 'baretto-')), port = 40000 + (process.pid % 20000);
  const server = spawn(process.execPath, [join(import.meta.dirname, '..', 'server.js'), '--port', String(port), '--data', data]);
  t.after(() => { server.kill(); rmSync(data, { recursive: true, force: true }); });
  let out = '';
  await new Promise((ok, no) => { server.stdout.on('data', d => { out += d; if (out.includes('Ctrl+C')) ok(); }); server.on('exit', c => no(new Error(`server uscito con ${c}`))); });
  const csp = Object.fromEntries((await fetch(`http://127.0.0.1:${port}/`)).headers.get('content-security-policy').split('; ').map(x => [x.split(' ')[0], x.split(' ').slice(1).join(' ')]));
  assert.deepEqual(csp, { 'default-src': "'self'", 'img-src': "'self' data:", 'style-src': "'self' 'unsafe-inline'", 'connect-src': "'self' ws: https://*.api.radio-browser.info", 'media-src': 'https:', 'frame-ancestors': "'none'" });
});
