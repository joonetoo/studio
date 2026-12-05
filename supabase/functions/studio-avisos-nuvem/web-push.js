// Web Push sem biblioteca (Joel, 05/12/2026: avisos do Studio de produção com o app fechado).
// Só usa o WebCrypto (globalThis.crypto.subtle), que existe no Node 24 do Mac e no Deno das funções do Supabase:
// o mesmo arquivo serve aos dois (a função da nuvem leva uma cópia).
//  - VAPID (RFC 8292): o Mac assina com a chave PRIVADA, que mora só em ~/.studio-revisao/demandas/vapid.json.
//  - Cifra do conteúdo (RFC 8291, "aes128gcm"): só precisa das chaves PÚBLICAS do aparelho (p256dh e auth).
// Conferido contra o exemplo da própria RFC 8291 (apêndice A) em scripts/avisos.test.mjs.
const sutil = globalThis.crypto.subtle;
const txt = new TextEncoder();

export const b64u = (bytes) => {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const deB64u = (t) => {
  const s = atob(String(t).replace(/-/g, "+").replace(/_/g, "/") + "===".slice((String(t).length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};
const junta = (...partes) => {
  const out = new Uint8Array(partes.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of partes) { out.set(p, i); i += p.length; }
  return out;
};
async function hmac(chave, dados) {
  const k = await sutil.importKey("raw", chave, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await sutil.sign("HMAC", k, dados));
}
// chave pública "crua" (65 bytes, 0x04 || x || y) → JWK
const jwkPublica = (cru) => ({ kty: "EC", crv: "P-256", x: b64u(cru.slice(1, 33)), y: b64u(cru.slice(33, 65)), ext: true });

// Um par novo de chaves VAPID: { publica: texto (vai para o app), privada: JWK (fica só no Mac) }
export async function gerarChaves() {
  const par = await sutil.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privada = await sutil.exportKey("jwk", par.privateKey);
  const publica = b64u(await sutil.exportKey("raw", par.publicKey));
  return { publica, privada: { kty: privada.kty, crv: privada.crv, x: privada.x, y: privada.y, d: privada.d } };
}

// O "crachá" VAPID para um serviço de push (aud = origem do endereço, ex.: https://fcm.googleapis.com).
// Vale no máximo 24 h (regra dos serviços). `sub` é um endereço de contato: o do app, nunca o e-mail do Joel.
export async function assinarVapid({ aud, privada, sub = "https://joonetoo.github.io/studio/", validadeS = 12 * 3600, agora = Date.now() }) {
  const cab = b64u(txt.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const corpo = b64u(txt.encode(JSON.stringify({ aud, exp: Math.floor(agora / 1000) + validadeS, sub })));
  const k = await sutil.importKey("jwk", { ...privada, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const assinatura = await sutil.sign({ name: "ECDSA", hash: "SHA-256" }, k, txt.encode(`${cab}.${corpo}`));
  return `${cab}.${corpo}.${b64u(assinatura)}`;
}

// Cifra o conteúdo para UM aparelho (RFC 8291). `teste` só existe para conferir contra o exemplo da RFC
// (sal e chave do servidor fixos); no uso normal os dois são novos a cada aviso.
export async function cifrar(conteudo, p256dh, auth, teste = null) {
  const uaPublica = deB64u(p256dh);
  const segredo = deB64u(auth);
  if (uaPublica.length !== 65 || segredo.length !== 16) throw new Error("assinatura do aparelho fora do formato");
  const sal = teste?.sal ? deB64u(teste.sal) : globalThis.crypto.getRandomValues(new Uint8Array(16));
  let asPrivada, asPublica;
  if (teste?.privada) {
    asPublica = deB64u(teste.publica);
    asPrivada = await sutil.importKey("jwk", { ...jwkPublica(asPublica), d: teste.privada }, { name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
  } else {
    const par = await sutil.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    asPrivada = par.privateKey;
    asPublica = new Uint8Array(await sutil.exportKey("raw", par.publicKey));
  }
  const uaChave = await sutil.importKey("raw", uaPublica, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await sutil.deriveBits({ name: "ECDH", public: uaChave }, asPrivada, 256));
  const prkChave = await hmac(segredo, ecdh);
  const ikm = await hmac(prkChave, junta(txt.encode("WebPush: info\0"), uaPublica, asPublica, new Uint8Array([1])));
  const prk = await hmac(sal, ikm);
  const cek = (await hmac(prk, txt.encode("Content-Encoding: aes128gcm\0\x01"))).slice(0, 16);
  const nonce = (await hmac(prk, txt.encode("Content-Encoding: nonce\0\x01"))).slice(0, 12);
  const dados = typeof conteudo === "string" ? txt.encode(conteudo) : new Uint8Array(conteudo);
  const k = await sutil.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const cifrado = new Uint8Array(await sutil.encrypt({ name: "AES-GCM", iv: nonce }, k, junta(dados, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return junta(sal, rs, new Uint8Array([65]), asPublica, cifrado);
}

// Manda um aviso. `cracha` = o VAPID já assinado para a origem do endereço. Devolve { ok, status, vencida }.
// vencida = o aparelho desinstalou, trocou de navegador ou tirou a permissão (404/410): não adianta insistir.
export async function mandar({ assinatura, conteudo, cracha, publica, ttl = 3600, urgencia = "normal", topico = null, espera = 15000 }) {
  const corpo = await cifrar(JSON.stringify(conteudo), assinatura.keys.p256dh, assinatura.keys.auth);
  const r = await fetch(assinatura.endpoint, {
    method: "POST",
    headers: {
      TTL: String(ttl), Urgency: urgencia, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream",
      Authorization: `vapid t=${cracha}, k=${publica}`, ...(topico ? { Topic: topico } : {}),
    },
    body: corpo, signal: AbortSignal.timeout(espera),
  });
  const ok = r.status >= 200 && r.status < 300;
  let erro = "";
  if (!ok) { try { erro = (await r.text()).slice(0, 140); } catch { /* ok */ } }
  return { ok, status: r.status, vencida: r.status === 404 || r.status === 410, erro };
}

// endereço aceito: só os serviços de push conhecidos dos navegadores (a ponte nunca manda nada para outro lugar)
export function enderecoAceito(endpoint) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && /(^|\.)(fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/.test(u.hostname);
  } catch { return false; }
}
