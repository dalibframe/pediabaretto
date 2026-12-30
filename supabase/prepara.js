// Copia le regole e la sala accanto alla funzione: Supabase pubblica solo quello che sta in supabase/functions.
import { cpSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const src = join(import.meta.dirname, '..', 'src'), out = join(import.meta.dirname, 'functions', '_shared', 'gioco');
mkdirSync(out, { recursive: true });
for (const f of ['cards', 'tricks', 'scopa', 'chiamata', 'dama', 'scacchi', 'biliardo', 'match', 'bot', 'badges', 'elo', 'caratteri', 'baretto']) cpSync(join(src, `${f}.js`), join(out, `${f}.js`));
