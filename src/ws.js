// WebSocket essenziale (RFC 6455): solo messaggi di testo, quanto basta per il gioco e senza dipendenze.
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX = 32 * 1024;

export class Socket extends EventEmitter {
  constructor(sock) {
    super();
    this.sock = sock;
    this.buf = Buffer.alloc(0);
    this.parts = [];
    this.size = 0;
    this.alive = true;
    this.open = true;
    sock.setNoDelay(true);
    sock.on('data', d => { try { this.read(d); } catch { this.close(1002); } });
    sock.on('close', () => this.end());
    sock.on('error', () => this.end());
  }

  read(d) {
    this.buf = this.buf.length ? Buffer.concat([this.buf, d]) : d;
    while (this.open && this.buf.length >= 2) {
      const b = this.buf, fin = b[0] & 0x80, op = b[0] & 0x0f;
      if (b[0] & 0x70 || !(b[1] & 0x80)) return this.close(1002); // estensioni o client senza maschera
      let len = b[1] & 0x7f, at = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); at = 4; }
      else if (len === 127) return this.close(1009);
      if (len + this.size > MAX) return this.close(1009);
      if (b.length < at + 4 + len) return;
      const mask = b.subarray(at, at + 4), data = Buffer.from(b.subarray(at + 4, at + 4 + len));
      for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
      this.buf = b.subarray(at + 4 + len);
      if (op === 8) return this.close(1000);
      if (op === 9) { this.frame(10, data); continue; }
      if (op === 10) { this.alive = true; continue; }
      if (op !== 0 && op !== 1) return this.close(1003);
      this.alive = true;
      this.parts.push(data);
      this.size += len;
      if (fin) {
        const text = Buffer.concat(this.parts).toString('utf8');
        this.parts = []; this.size = 0;
        this.emit('message', text);
      }
    }
  }

  frame(op, data) {
    if (!this.open || this.sock.destroyed) return;
    const len = data.length;
    let head;
    if (len < 126) head = Buffer.from([0x80 | op, len]);
    else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
    else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
    this.sock.write(Buffer.concat([head, data]));
  }

  send(obj) { this.frame(1, Buffer.from(JSON.stringify(obj))); }
  ping() { this.frame(9, Buffer.alloc(0)); }

  close(code = 1000) {
    if (!this.open) return;
    const b = Buffer.alloc(2);
    b.writeUInt16BE(code);
    this.frame(8, b);
    this.sock.end();
    this.end();
  }

  end() {
    if (!this.open) return;
    this.open = false;
    this.sock.destroySoon?.();
    this.emit('close');
  }
}

export function attach(server, path, onSocket) {
  const all = new Set();
  server.on('upgrade', (req, sock) => {
    const key = req.headers['sec-websocket-key'];
    let sameSite = true; // una pagina di un altro sito non deve poter parlare col server
    try { if (req.headers.origin) sameSite = new URL(req.headers.origin).host === req.headers.host; } catch { sameSite = false; }
    if (req.url !== path || !key || !sameSite) return sock.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    const accept = createHash('sha1').update(key + GUID).digest('base64');
    sock.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    const ws = new Socket(sock);
    all.add(ws);
    ws.on('close', () => all.delete(ws));
    onSocket(ws, req);
  });
  setInterval(() => {
    for (const ws of all) {
      if (!ws.alive) { ws.sock.destroy(); ws.end(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, 15000).unref();
  return all;
}
