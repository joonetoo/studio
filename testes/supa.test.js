// C21 (06/12/2026): o cliente leve do Supabase (src/supa.js, só login, tabela, funções e o endereço assinado da gaveta)
// tem de fazer EXATAMENTE os mesmos pedidos que o `createClient` da biblioteca inteira fazia com as opções de antes.
// Os dois rodam lado a lado com uma "rede" de mentira que anota cada pedido; nada sai para a internet.
import { describe, it, expect } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { montarCliente } from "../src/supa.js";

const URL_ = "https://exemplo.supabase.co";
const CHAVE = "eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.chave-de-mentira";

const sessao = () => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return { access_token: "cracha-da-sessao", refresh_token: "r", expires_in: 3600, expires_at: exp, token_type: "bearer",
    user: { id: "u1", email: "dono@exemplo.com", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" } };
};
const memoria = (entrou) => {
  const m = new Map(entrou ? [["ritmo-auth", JSON.stringify(sessao())]] : []);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};
// a rede de mentira: responde pelo caminho e anota método, endereço, cabeçalhos e corpo
const rede = () => {
  const pedidos = [];
  const buscar = async (entrada, init = {}) => {
    const url = typeof entrada === "string" ? entrada : entrada.url;
    const cab = {};
    new Headers(init.headers).forEach((v, k) => { if (k !== "x-client-info") cab[k] = v; });
    pedidos.push({ metodo: init.method ?? "GET", url, cab, corpo: typeof init.body === "string" ? init.body : init.body ? "(corpo)" : null });
    const json = (d) => new Response(JSON.stringify(d), { status: 200, headers: { "content-type": "application/json" } });
    if (url.includes("/rest/v1/")) return json(url.includes("select=id") ? [{ id: "x" }] : { data: { a: 1 }, updated_at: "t" });
    if (url.includes("/functions/v1/")) return json({ colunas: [] });
    if (url.includes("/storage/v1/object/sign/")) return json({ signedURL: "/object/sign/studio-revisao/312. andressa-30-11 ção/b.mp4?token=abc" });
    if (url.includes("/auth/v1/otp")) return json({});
    if (url.includes("/auth/v1/verify")) return json(sessao());
    return json({});
  };
  return { pedidos, buscar };
};
const antigo = (entrou) => {
  const r = rede();
  const c = createClient(URL_, CHAVE, {
    auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "ritmo-auth", storage: memoria(entrou) },
    global: { fetch: r.buscar }, db: { retry: false }, realtime: {},
  });
  return { c, r };
};
const novo = (entrou) => {
  const r = rede();
  const c = montarCliente(URL_, CHAVE, { fetch: r.buscar, storage: memoria(entrou) });
  c.auth.stopAutoRefresh?.();
  return { c, r };
};

// a mesma sequência nos dois clientes; devolve os pedidos e os resultados
const roteiro = async (c) => {
  const res = [];
  res.push(await c.from("app_data").select("data, updated_at").eq("id", "demandas-mac-v1").maybeSingle());
  res.push(await c.from("app_data").select("id, updated_at").in("id", ["a", "b"]));
  res.push(await c.from("app_data").update({ data: { a: 1 }, updated_at: "2026-12-06T10:00:00Z" }).eq("id", "x").eq("updated_at", "t0").select("id"));
  res.push(await c.from("app_data").insert({ id: "y", data: {} }).select("id"));
  res.push(await c.functions.invoke("demandas-quadros", { method: "GET" }));
  res.push(await c.functions.invoke("demandas-quadros", { body: { card: "trello:1" } }));
  res.push(await c.storage.from("studio-revisao").createSignedUrl("312. andressa-30-11 ção/b.mp4", 3600));
  return res.map((x) => ({ data: x.data, erro: x.error ? String(x.error.message ?? x.error) : null }));
};

describe("cliente leve do Supabase igual à biblioteca inteira (C21)", () => {
  for (const entrou of [true, false]) {
    it(`mesmos pedidos e mesmas respostas ${entrou ? "com alguém entrado" : "sem ninguém entrado"}`, async () => {
      const a = antigo(entrou), n = novo(entrou);
      const ra = await roteiro(a.c), rn = await roteiro(n.c);
      expect(rn).toEqual(ra);
      expect(n.r.pedidos).toEqual(a.r.pedidos);
      expect(n.r.pedidos.length).toBe(7);
      const portador = n.r.pedidos[0].cab.authorization;
      expect(portador).toBe(entrou ? "Bearer cracha-da-sessao" : `Bearer ${CHAVE}`);
      expect(n.r.pedidos.every((p) => p.cab.apikey === CHAVE)).toBe(true);
    });
  }
  it("a sessão guardada em 'ritmo-auth' é lida igual (a mesma do Ritmo)", async () => {
    const a = antigo(true), n = novo(true);
    const sa = (await a.c.auth.getSession()).data.session, sn = (await n.c.auth.getSession()).data.session;
    expect(sn?.access_token).toBe("cracha-da-sessao");
    expect(sn).toEqual(sa);
  });
  it("pedir e conferir o código de entrada fazem os mesmos pedidos", async () => {
    const a = antigo(false), n = novo(false);
    for (const { c } of [a, n]) {
      await c.auth.signInWithOtp({ email: "dono@exemplo.com", options: { shouldCreateUser: false } });
      await c.auth.verifyOtp({ email: "dono@exemplo.com", token: "123456", type: "email" });
    }
    expect(n.r.pedidos).toEqual(a.r.pedidos);
    expect(n.r.pedidos.map((p) => p.url.replace(URL_, ""))).toEqual(["/auth/v1/otp", "/auth/v1/verify"]);
  });
});
