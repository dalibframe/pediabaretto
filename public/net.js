// Il resto del gioco usa solo questo: sotto c'è il server in LAN o Supabase, secondo config.js.
import config from './config.js';

export const online = !!config;
export const { on, ask, connect, token } = await import(online ? './online.js' : './lan.js');
