// C21 (06/12/2026): só as partes da biblioteca do Supabase que o app usa (login, tabela e funções; da gaveta, só o
// endereço assinado). O
// `createClient` trazia junto o tempo real (que o app não usa) e era 65% do código baixado. O cliente abaixo monta as
// mesmas peças do mesmo jeito que o `createClient` da versão 2.120 (mesmas URLs, mesmos cabeçalhos, mesma entrada
// guardada em "ritmo-auth"): conferido pedido a pedido contra a biblioteca inteira em `testes/supa.test.js`.
import { AuthClient } from "@supabase/auth-js";
import { PostgrestClient } from "@supabase/postgrest-js";
import { FunctionsClient } from "@supabase/functions-js";

// Mesmo Supabase do Oink e do Ritmo (banco trancado: só o e-mail do Joel lê e grava).
export const SUPABASE_URL = "https://oikbmfdlhvqesbgnmeky.supabase.co";
export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9pa2JtZmRsaHZxZXNiZ25tZWt5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkyMjUxMTgsImV4cCI6MjEwNDgwMTExOH0.VRvyNxYyvkjNaBnKAsHqfDTZxSM8pd5W9k5ElqGeeF8";

// A entrada fica guardada no MESMO lugar do Ritmo ("ritmo-auth"): o Ritmo roda aqui dentro, no mesmo
// endereço (joonetoo.github.io), então entrar no Studio já entra no Ritmo, e quem já estava no Ritmo
// neste aparelho já está no Studio. Sair num sai do outro.
// Toda chamada tem tempo-limite: com sinal ruim, a biblioteca esperaria minutos sem desistir e a tela ficaria presa
// em "Lendo…" ou "Mandando…" (o Oink já teve esse problema). Passou do limite, conta como falha e a tela reage.
const LIMITE_MS = 20000;
const comLimite = (url, opcoes = {}) => fetch(url, { ...opcoes, signal: opcoes.signal ?? AbortSignal.timeout(LIMITE_MS) });

// `fetchWithAuth` da biblioteca: põe a chave pública e, com alguém entrado, o crachá da sessão em cada pedido
export function montarCliente(url, chave, { fetch: buscar = comLimite, storage } = {}) {
  const base = url.endsWith("/") ? url : `${url}/`;
  const auth = new AuthClient({
    url: new URL("auth/v1", base).href,
    headers: { Authorization: `Bearer ${chave}`, apikey: chave },
    storageKey: "ritmo-auth",
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: "implicit",
    fetch: buscar,
    hasCustomAuthorizationHeader: false,
    ...(storage ? { storage } : {}),
  });
  const crachaDaSessao = async () => (await auth.getSession()).data.session?.access_token ?? null;
  const comCracha = (f, { semChaveComoCracha = false } = {}) => async (entrada, init) => {
    const token = await crachaDaSessao();
    const cab = new Headers(init?.headers);
    if (!cab.has("apikey")) cab.set("apikey", chave);
    if (!cab.has("Authorization")) {
      const portador = token ?? (semChaveComoCracha && chave.startsWith("sb_") ? null : chave);
      if (portador) cab.set("Authorization", `Bearer ${portador}`);
    }
    return f(entrada, { ...init, headers: cab });
  };
  // A biblioteca repetia sozinha cada leitura até 4 vezes (com espera entre elas): somado às 3 tentativas da
  // nossa leitura, uma conexão pendurada segurava a tela por minutos. Aqui quem tenta de novo é só o nosso código.
  const rest = new PostgrestClient(new URL("rest/v1", base).href, { headers: {}, schema: "public", fetch: buscar, wrapFetch: (f) => comCracha(f), retry: false });
  // gaveta: o app só pede o endereço assinado da cópia leve; o mesmo pedido que o `createSignedUrl` da biblioteca faz
  // (POST object/sign/<gaveta>/<arquivo> com {expiresIn}), sem trazer a biblioteca da gaveta inteira
  const storageUrl = new URL("storage/v1", base).href, comCrachaGaveta = comCracha(buscar);
  const storageCli = {
    from: (gaveta) => ({
      createSignedUrl: async (caminho, expiresIn) => {
        try {
          const r = await comCrachaGaveta(new URL(`${storageUrl}/object/sign/${gaveta}/${String(caminho).replace(/^\/+/, "")}`).href,
            { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn }) });
          if (!r.ok) return { data: null, error: new Error(`a gaveta respondeu ${r.status}`) };
          const d = await r.json();
          return { data: { signedUrl: encodeURI(`${storageUrl}${d.signedURL}`) }, error: null };
        } catch (e) { return { data: null, error: e }; }
      },
    }),
  };
  const functionsUrl = new URL("functions/v1", base).href;
  const funcoesFetch = comCracha(buscar, { semChaveComoCracha: true });
  return {
    auth,
    storage: storageCli,
    from: (tabela, opcoes) => rest.from(tabela, opcoes),
    get functions() { return new FunctionsClient(functionsUrl, { headers: {}, customFetch: funcoesFetch }); },
  };
}

export const supabase = montarCliente(SUPABASE_URL, SUPABASE_ANON_KEY);

export const EMAIL_DO_DONO = "joel.netomga@gmail.com";
export const APELIDO_DO_DONO = "Joel";
export const FALSA = false;
