// Il server vero e proprio: file statici, percorsi ostili, QR, connessioni da altri siti.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('file statici, percorsi ostili, QR e origine del WebSocket', async t => {
  const data = mkdtempSync(join(tmpdir(), 'baretto-')), port = 20000 + (process.pid % 20000);
  const server = spawn(process.execPath, [join(import.meta.dirname, '..', 'server.js'), '--port', String(port), '--data', data]);
  t.after(() => { server.kill(); rmSync(data, { recursive: true, force: true }); });
  let out = '';
  await new Promise((ok, no) => {
    server.stdout.on('data', d => { out += d; if (out.includes('Ctrl+C')) ok(); });
    server.on('exit', code => no(new Error(`server uscito con ${code}`)));
  });
  const get = (path, headers = {}, method = 'GET') => new Promise((ok, no) => {
    const r = request({ host: '127.0.0.1', port, path, headers, method }, res => { let b = ''; res.on('data', d => { b += d; }); res.on('end', () => ok({ code: res.statusCode, type: res.headers['content-type'], body: b })); });
    r.on('upgrade', (res, s) => { s.destroy(); ok({ code: 101 }); });
    r.on('error', no);
    r.end();
  });
  assert.match((await get('/')).body, /PediaBaretto/);
  assert.match((await get('/app.js')).type, /javascript/);
  for (const p of ['/../server.js', '/..%2f..%2fserver.js', '/%2e%2e/src/db.js', '/%ff', '/fonts', '/nonesiste']) assert.equal((await get(p)).code, 404, p);
  assert.equal((await get('/', {}, 'POST')).code, 405);
  const url = out.match(/Gli altri:\s+\S*?(http:\/\/[\w.]+:\d+)/)[1];
  assert.match((await get(`/qr.svg?u=${encodeURIComponent(`${url}/#/t/ABCD`)}`)).body, /^<svg/);
  assert.equal((await get('/qr.svg?u=http://altrove.example')).code, 400);
  const ws = origin => get('/ws', { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', Origin: origin });
  assert.equal((await ws(`http://127.0.0.1:${port}`)).code, 101);
  assert.equal((await ws('http://altrove.example')).code, 400);
});
