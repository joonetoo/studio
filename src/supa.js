import { createClient } from "@supabase/supabase-js";

// Mesmo Supabase do Oink e do Ritmo (banco trancado: só o e-mail do Joel lê e grava).
export const SUPABASE_URL = "https://oikbmfdlhvqesbgnmeky.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9pa2JtZmRsaHZxZXNiZ25tZWt5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkyMjUxMTgsImV4cCI6MjEwNDgwMTExOH0.VRvyNxYyvkjNaBnKAsHqfDTZxSM8pd5W9k5ElqGeeF8";

// A entrada fica guardada no MESMO lugar do Ritmo ("ritmo-auth"): o Ritmo roda aqui dentro, no mesmo
// endereço (joonetoo.github.io), então entrar no Studio já entra no Ritmo, e quem já estava no Ritmo
// neste aparelho já está no Studio. Sair num sai do outro.
// Toda chamada tem tempo-limite: com sinal ruim, a biblioteca esperaria minutos sem desistir e a tela ficaria presa
// em "Lendo…" ou "Mandando…" (o Oink já teve esse problema). Passou do limite, conta como falha e a tela reage.
const LIMITE_MS = 20000;
const comLimite = (url, opcoes = {}) => fetch(url, { ...opcoes, signal: opcoes.signal ?? AbortSignal.timeout(LIMITE_MS) });

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "ritmo-auth" },
  global: { fetch: comLimite },
  // A biblioteca repetia sozinha cada leitura até 4 vezes (com espera entre elas): somado às 3 tentativas da
  // nossa leitura, uma conexão pendurada segurava a tela por minutos. Aqui quem tenta de novo é só o nosso código.
  db: { retry: false },
});

export const EMAIL_DO_DONO = "joel.netomga@gmail.com";
export const APELIDO_DO_DONO = "Joel";
export const FALSA = false;
