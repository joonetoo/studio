import { useCallback, useEffect, useRef, useState } from "react";
import { useTravaRecarregar } from "../recarregar.js";
import { lerLinha } from "../demandas/nuvem.js";
import { mudarAvisos } from "./nuvem.js";
import { LINHA_AVISOS, LINHA_AVISOS_MAC, aparelhosDaLinha, comEscolha, comMinhaEntrada, comTeste, meuAparelho, nomeDoAparelho, novoIdAparelho, semMinhaEntrada, TIPOS } from "./logica.js";

// Os avisos deste aparelho: pedir a permissão, assinar o push no sw.js e guardar a assinatura e as escolhas na linha
// `studio-avisos-v1` (só a própria entrada, gravação condicional). Quem MANDA os avisos é a ponte do Mac.
const CHAVE_ID = "studio-avisos-aparelho";
const lerId = () => { try { return localStorage.getItem(CHAVE_ID); } catch { return null; } };
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deB64u = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((t.length + 3) % 4)), (c) => c.charCodeAt(0));

export const temSuporte = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

// o sw.js é registrado pelo main.jsx no app publicado; nos servidores de teste, só aqui (com ?dev=1 ele não guarda nada)
async function registro() {
  if (!import.meta.env.PROD) {
    const atual = await navigator.serviceWorker.getRegistration("./");
    if (!atual) await navigator.serviceWorker.register("./sw.js?dev=1");
  }
  return Promise.race([navigator.serviceWorker.ready, new Promise((_, nao) => setTimeout(() => nao(new Error("o app ainda está se preparando; tente de novo em alguns segundos")), 15000))]);
}

async function assinar(chave) {
  const reg = await registro();
  let sub = await reg.pushManager.getSubscription();
  const deOutraChave = sub && sub.options?.applicationServerKey && b64u(sub.options.applicationServerKey) !== chave;
  if (deOutraChave) { await sub.unsubscribe(); sub = null; }
  // o Chrome às vezes não responde (sem o serviço de push do Google): desiste em 25 s em vez de ficar "Ligando…" para sempre
  sub ??= await Promise.race([
    reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: deB64u(chave) }),
    new Promise((_, nao) => setTimeout(() => nao(new Error("o Chrome não respondeu. Confira a internet e tente de novo")), 25000)),
  ]);
  const j = sub.toJSON();
  if (!j.endpoint || !j.keys?.p256dh || !j.keys?.auth) throw new Error("o Chrome não devolveu a assinatura");
  return { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } };
}

export function useAvisos(aberto) {
  const suporte = temSuporte();
  const [permissao, setPermissao] = useState(() => (suporte ? Notification.permission : "denied"));
  const [linha, setLinha] = useState(null); // { valor } | null (ainda não li)
  const [doMac, setDoMac] = useState(null); // a linha da ponte
  const [ok, setOk] = useState(null); // a última leitura deu certo?
  const [ligando, setLigando] = useState(false);
  const [ocupado, setOcupado] = useState(""); // o tipo (ou "teste") que está gravando agora
  useTravaRecarregar(!!ocupado, "um aviso está gravando", true);
  const [erro, setErro] = useState("");
  const [id, setId] = useState(lerId);
  const consertou = useRef(false);

  const ler = useCallback(async () => {
    const [a, m] = await Promise.all([lerLinha(LINHA_AVISOS), lerLinha(LINHA_AVISOS_MAC)]);
    if (a.ok) setLinha({ valor: a.valor });
    if (m.ok) setDoMac(m.valor);
    setOk(a.ok && m.ok);
    if (suporte) setPermissao(Notification.permission);
    return { a, m };
  }, [suporte]);

  let eu = null, estranho = false;
  try { eu = linha ? meuAparelho(aparelhosDaLinha(linha.valor), id) : null; } catch { estranho = true; }

  const gravar = useCallback(async (fn) => { const r = await mudarAvisos(fn); setLinha({ valor: r.valor }); return r; }, []);

  const ligar = useCallback(async () => {
    setErro(""); setLigando(true);
    try {
      let p = Notification.permission;
      if (p !== "granted") p = await Notification.requestPermission();
      setPermissao(p);
      if (p !== "granted") { setErro(p === "denied" ? "" : "Sem a permissão do Chrome os avisos não chegam. Toque de novo e escolha Permitir."); return; }
      const { m } = await ler();
      const chave = m.ok ? m.valor?.chave : null;
      if (!chave) throw new Error("o Mac ainda não preparou os avisos (ele precisa estar ligado). Tente de novo em 1 minuto");
      const assinatura = await assinar(chave);
      let meu = id;
      if (!meu) { meu = novoIdAparelho(); try { localStorage.setItem(CHAVE_ID, meu); } catch { /* sem lugar: vale até fechar */ } setId(meu); }
      await gravar((ap) => {
        const antes = meuAparelho(ap, meu);
        return comMinhaEntrada(ap, { id: meu, nome: nomeDoAparelho(navigator.userAgent), chave, assinatura, escolhas: antes?.escolhas ?? Object.fromEntries(TIPOS.map((t) => [t.id, true])) });
      });
    } catch (e) { setErro(`Não deu para ligar: ${e?.message ?? e}.`); }
    finally { setLigando(false); }
  }, [id, ler, gravar]);

  const desligar = useCallback(async () => {
    setErro(""); setLigando(true);
    try {
      await gravar((ap) => semMinhaEntrada(ap, id)); // primeiro some da nuvem (a ponte para de mandar); depois o Chrome esquece
      try { const reg = await navigator.serviceWorker.getRegistration("./"); const sub = await reg?.pushManager.getSubscription(); await sub?.unsubscribe(); } catch { /* ok */ }
    } catch (e) { setErro(`Não deu para desligar: ${e?.message ?? e}.`); }
    finally { setLigando(false); }
  }, [id, gravar]);

  const escolher = useCallback(async (tipo, valor) => {
    setErro(""); setOcupado(tipo);
    try { await gravar((ap) => comEscolha(ap, id, tipo, valor)); } catch (e) { setErro(`Não guardei a escolha: ${e?.message ?? e}.`); }
    finally { setOcupado(""); }
  }, [id, gravar]);

  const testar = useCallback(async () => {
    setErro(""); setOcupado("teste");
    try { await gravar((ap) => comTeste(ap, id)); } catch (e) { setErro(`Não pedi o teste: ${e?.message ?? e}.`); }
    finally { setOcupado(""); }
  }, [id, gravar]);

  // Conserto calado, uma vez por abertura: o Chrome às vezes troca o endereço da assinatura, ou a ponte trocou a chave.
  // Só quando este aparelho JÁ estava ligado e a permissão continua dada.
  useEffect(() => {
    if (!suporte || consertou.current) return undefined;
    const t = setTimeout(async () => {
      consertou.current = true;
      try {
        if (Notification.permission !== "granted" || !lerId()) return;
        const { a, m } = await ler();
        if (!a.ok || !m.ok || !m.valor?.chave) return;
        const meu = meuAparelho(aparelhosDaLinha(a.valor), lerId());
        if (!meu) return;
        const reg = await navigator.serviceWorker.getRegistration("./");
        const sub = await reg?.pushManager.getSubscription();
        if (sub && sub.endpoint === meu.assinatura?.endpoint && meu.chave === m.valor.chave) return;
        const assinatura = await assinar(m.valor.chave);
        await gravar((ap) => (meuAparelho(ap, meu.id) ? comMinhaEntrada(ap, { ...meuAparelho(ap, meu.id), chave: m.valor.chave, assinatura }) : ap));
      } catch { /* tenta na próxima abertura */ }
    }, 6000);
    return () => clearTimeout(t);
  }, [suporte, ler, gravar]);

  // com as Configurações abertas: lê agora e de 4 em 4 s (para o resultado do teste aparecer)
  useEffect(() => {
    if (!aberto) return undefined;
    ler().catch(() => setOk(false));
    const t = setInterval(() => { ler().catch(() => setOk(false)); }, 4000);
    return () => clearInterval(t);
  }, [aberto, ler]);

  return { suporte, permissao, eu, estranho, doMac: (id && doMac?.aparelhos?.[id]) || null, ok, lido: !!linha, ligando, ocupado, erro, ligar, desligar, escolher, testar };
}
