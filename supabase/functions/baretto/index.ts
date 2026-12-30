// L'unica funzione del gioco: riceve un comando, sa chi lo manda, lo passa alla sala.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import postgres from 'npm:postgres@4.4.0';
import { comando, registra } from '../_shared/mondo.js';

const env = (k: string) => Deno.env.get(k);
const segreta = () => { try { return JSON.parse(env('SUPABASE_SECRET_KEYS')!).default; } catch { return undefined; } };
const sb = createClient(env('SUPABASE_URL')!, segreta() ?? env('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const sql = postgres(env('SUPABASE_DB_URL')!, { max: 3, prepare: false, idle_timeout: 30 });
// deno-lint-ignore no-explicit-any
const db = { tx: (fn: any): Promise<any> => sql.begin((t: any) => fn((s: string, p: any[] = []) => t.unsafe(s, p))) };
const auth = {
  crea: async (email: string, password: string) => {
    const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) console.error('registrazione:', error.message);
    return data?.user?.id ?? null;
  },
  togli: (id: string) => sb.auth.admin.deleteUser(id),
};

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

// Al massimo 20 comandi al secondo a testa, contati da ogni istanza della funzione.
const secchi = new Map<string, { n: number; at: number }>();
function troppi(uid: string) {
  const now = Date.now(), s = secchi.get(uid) ?? { n: 40, at: now };
  s.n = Math.min(40, s.n + ((now - s.at) * 20) / 1000) - 1;
  s.at = now;
  if (secchi.size > 1000) secchi.clear();
  secchi.set(uid, s);
  return s.n < 0;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return reply({ err: 'Metodo non ammesso' }, 405);
  try {
    const body = await req.text();
    if (body.length > 32768) return reply({ err: 'Messaggio troppo lungo' }, 413);
    let m;
    try { m = JSON.parse(body); } catch { return reply({ err: 'Messaggio non valido' }, 400); }
    if (m?.t === 'register') return reply(await registra(db, auth, m, !!env('BARETTO_CHIUSO')));
    const token = req.headers.get('authorization')?.replace(/^Bearer /i, '');
    const { data } = token ? await sb.auth.getClaims(token) : { data: null };
    const uid = data?.claims?.role === 'authenticated' ? data.claims.sub : null;
    if (!uid) return reply({ err: 'Prima devi entrare nel baretto', senzaPosto: true }, 401);
    if (troppi(uid)) return reply({ err: 'Un attimo di pazienza…' }, 429);
    return reply(await comando(db, uid, m, { speed: Number(env('BARETTO_SPEED') ?? 1) }));
  } catch (e) {
    console.error(e);
    return reply({ err: 'Qualcosa è andato storto' }, 500);
  }
});
