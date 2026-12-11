import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PuxarApp from "./PuxarApp.jsx";
import { decidir, livreParaAtualizar, travasAgora, travasDoRitmo } from "./recarregar.js";
import Demandas, { DEMANDAS_NOVO } from "./demandas/Demandas.jsx";
import Revisao from "./Revisao.jsx";
import { IconeStudio, Marca, Icone, IconeG, IconeT } from "./marca.jsx";
import { useFormato } from "./formato.js";
import { LINHA_MAC, LINHA_PEDIDOS, lerCarimbos, lerLinha, lerQuadros } from "./demandas/nuvem.js";
import { macAcordado, pedidoTravado } from "./demandas/logica.js";
import { dataLonga, cartoesAbertos, juntarQuadros, prontosParaRevisar, textoDoChip } from "./casca-logica.js";
import { useEspelho } from "./revisao/useEspelho.js";
import { dividir, lerEnviados } from "./revisao/comOJota.js";
import { useRitmo } from "./revisao/useRitmo.js";
import { proposta } from "./revisao/lancamento.js";
import { useLancarNoRitmo } from "./revisao/useLancar.js";
import { ColunaJota, TelaJota } from "./jota/Jota.jsx";
import { AvatarRosto } from "./jota/Avatar.jsx";
import { listaDoJota } from "./jota/logica.js";
import { rendersAgora } from "./revisao/logica.js";
import { LimitesCelular, LimitesMac } from "./limites/Limites.jsx";
import { useAvulsos } from "./demandas/useAvulsos.js";
import { useValores } from "./revisao/useValores.js";
import { avulsosParaConcluir } from "./demandas/avulsos.js";
import { destinoDoToque } from "./avisos/logica.js";
import { AvisosAqui } from "./avisos/Avisos.jsx";

// A casca do Studio de produção: as três abas e o que elas dividem (os quadros e o sinal do Mac).
// O Ritmo roda inteiro dentro de um quadro, com o código, os dados e as proteções dele: a casca
// nunca lê nem grava a linha do Ritmo.
// (em produção o endereço leva o carimbo da montagem: casca nova sempre abre o Ritmo novo, sem esperar a memória do navegador)
/* global __CARIMBO__ */
const RITMO_URL = import.meta.env.DEV ? (import.meta.env.VITE_RITMO_URL || "http://localhost:5197/") : `./ritmo/?v=${__CARIMBO__}`;
const ABAS = [
  { id: "demandas", nome: "Demandas", icone: Icone.lista },
  { id: "revisao", nome: "Studio de revisão", curto: "Revisão", icone: Icone.filme },
  { id: "ritmo", nome: "Ritmo", icone: Icone.nota },
];
// Celular 2 (05/12/2026): no toque são quatro lugares; o Jota ganha o dele (no Mac ele fica na lateral)
// Studio novo (11/12/2026, quadro aprovado): Demandas, Revisão, Ritmo e Jota (com o rosto), nesta ordem.
// (Celular 2 tinha Jota · Revisar · Demandas · Ritmo, com ícones Solar)
const LUGARES_CEL = [
  { id: "demandas", nome: "Demandas", icone: "demandas" },
  { id: "revisao", nome: "Revisão", icone: "revisao" },
  { id: "ritmo", nome: "Ritmo", icone: "ritmo" },
  { id: "jota", nome: "Jota", icone: "jota" },
];
// DESLIGADO no Studio novo (11/12/2026), não apagado: a lateral do Studio 2.0 no Mac (logo, data, sinal do Mac, abas
// e o Jota numa coluna à esquerda; trilho fino no Ritmo). Para religar: só true (o topo novo sai sozinho quando a
// lateral liga; auditoria #20). Para ter também a faixa coral "O Jota precisa de você", religar junto NOVO_MAC = false.
const LATERAL_2_0 = false;
const CACHE_QUADROS = "demandas-quadros-cache";
const CACHE_MAC = "studio-mac-cache"; // a última fila do Mac lida (para abrir já com as listas, mesmo sem sinal)
const lerLocal = (k, padrao) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch { return padrao; } };
const guardarLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ok */ } };

// Os quadros (ClickUp e Trello, pelo porteiro) e a fila do Mac: só leitura, relidos a cada 30 s com a tela na frente.
function useQuadros() {
  const [quadros, setQuadros] = useState(() => lerLocal(CACHE_QUADROS, null));
  const [lendo, setLendo] = useState(() => !lerLocal(CACHE_QUADROS, null)); // sem nada guardado, já abre em "Lendo…"
  const [erroQuadros, setErroQuadros] = useState("");
  const [mac, setMac] = useState(() => lerLocal(CACHE_MAC, null));
  const [filaOk, setFilaOk] = useState(null); // null = ainda não li nesta abertura · true = li · false = a última leitura falhou
  const [pedidos, setPedidos] = useState([]);
  const quadrosAgora = useRef(quadros);
  quadrosAgora.current = quadros;
  const quadrosTxt = useRef(null);
  const carimbosFila = useRef({}); // C19: o carimbo de cada linha da fila na última leitura boa
  const ultimaLeitura = useRef(0);
  const rapidoAte = useRef(0); // depois de mandar um pedido, olha a fila a cada 5 s por 2 min
  const lendoAgora = useRef(false);
  const filaAgora = useRef(false);
  const filaLidaEm = useRef(0); // quando a fila foi lida com sucesso pela última vez
  const [, setVoltouFresca] = useState(0); // força um redesenho quando a leitura volta a ficar fresca (ver abaixo)

  // auto = a leitura de fundo: não gira o botão nem troca a tela se der erro uma vez
  // (a tela avisa sozinha quando a última leitura boa ficou velha)
  const atualizarQuadros = useCallback(async (auto = false) => {
    if (lendoAgora.current) { if (!auto) setLendo(true); return; } // já tem uma leitura andando: só mostra que está lendo
    lendoAgora.current = true;
    if (!auto) { setLendo(true); setErroQuadros(""); }
    try {
      const q = juntarQuadros(await lerQuadros(), quadrosAgora.current);
      // C19 (06/12/2026): só troca e regrava no aparelho quando os quadros mudaram (antes regravava a cada 30 s,
      // com a descrição de cada card, e redesenhava a casca inteira)
      const txt = JSON.stringify(q);
      if (txt !== quadrosTxt.current) { quadrosTxt.current = txt; setQuadros(q); guardarLocal(CACHE_QUADROS, q); }
      setErroQuadros("");
      ultimaLeitura.current = Date.now();
    } catch (e) {
      if (!auto) setErroQuadros(navigator.onLine ? "Não consegui ler os quadros agora. Mostrando a última leitura." : "Sem internet. Mostrando a última leitura.");
    } finally { lendoAgora.current = false; setLendo(false); }
  }, []);

  const atualizarFila = useCallback(async () => {
    if (filaAgora.current) return; // uma leitura da fila por vez (com sinal ruim elas não se empilham)
    filaAgora.current = true;
    try {
      // C19 (06/12/2026): pergunta antes só o carimbo das duas linhas e lê inteira só a que mudou (a de pedidos guarda 60
      // pedidos com o texto inteiro e era relida a cada 30 s, e a cada 5 s depois de cada mensagem ao Jota)
      let c = null;
      try { c = await lerCarimbos([LINHA_MAC, LINHA_PEDIDOS]); } catch { c = null; }
      const visto = carimbosFila.current;
      // lê se não conseguiu o carimbo, se nunca leu, ou se mudou (linha que não existe tem carimbo null: não relê)
      const precisa = (id) => !c || !(id in visto) || (c[id] ?? null) !== visto[id];
      const [m, p] = await Promise.all([
        precisa(LINHA_MAC) ? lerLinha(LINHA_MAC) : { ok: true, mesmo: true },
        precisa(LINHA_PEDIDOS) ? lerLinha(LINHA_PEDIDOS) : { ok: true, mesmo: true },
      ]);
      if (m.ok) {
        // carimbo igual = o que está na tela é o que está na nuvem agora. Se a leitura anterior já estava (ou quase)
        // velha, redesenha: com o Mac desligado a linha não muda, e sem isto "Mac desligado" e o ponto de pedido travado
        // esperariam o relógio de 1 min da casca (revisão do C19)
        const antes = filaLidaEm.current;
        filaLidaEm.current = Date.now();
        if (filaLidaEm.current - antes > 100000) setVoltouFresca((n) => n + 1);
        if (!m.mesmo) { visto[LINHA_MAC] = m.carimbo ?? null; setMac(m.valor); guardarLocal(CACHE_MAC, m.valor); }
      }
      if (p.ok && !p.mesmo) { visto[LINHA_PEDIDOS] = p.carimbo ?? null; setPedidos(Array.isArray(p.valor?.pedidos) ? p.valor.pedidos : []); }
      setFilaOk(m.ok);
    } finally { filaAgora.current = false; }
  }, []);

  useEffect(() => {
    atualizarQuadros(); atualizarFila();
    const vis = () => {
      if (document.visibilityState !== "visible") return;
      atualizarFila();
      if (Date.now() - ultimaLeitura.current > 25000) atualizarQuadros(true);
    };
    let passo = 0;
    const t = setInterval(() => {
      passo++;
      if (document.visibilityState !== "visible") return;
      if (Date.now() < rapidoAte.current || passo % 6 === 0) atualizarFila();
      if (passo % 6 === 0 && Date.now() - ultimaLeitura.current > 25000) atualizarQuadros(true);
    }, 5000);
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("focus", vis);
    window.addEventListener("online", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); window.removeEventListener("focus", vis); window.removeEventListener("online", vis); };
  }, [atualizarQuadros, atualizarFila]);

  return { quadros, lendo, erroQuadros, mac, filaOk, filaLidaEm, pedidos, atualizarQuadros, atualizarFila, rapidoAte };
}

// Com o app aberto por dias (janela do Mac, app do celular só retomado), uma publicação nova não chegaria sozinha.
// Ao voltar para a frente, confere se a página publicada ainda aponta para o mesmo código; se mudou, a casca oferece
// "Atualizar" (não recarrega sozinha, para não atropelar nada que esteja sendo feito). Só no app publicado.
// `conferida` = já consegui comparar com a página publicada nesta abertura (05/12/2026): o lançamento automático no
// Ritmo só sai depois disso e sem versão nova pendente, para um aparelho com o app antigo guardado não lançar com as
// regras velhas (foi o que trocou o nome de 5 lançamentos em 04/12).
function useVersaoNova() {
  const [nova, setNova] = useState(false);
  const [conferida, setConferida] = useState(!import.meta.env.PROD); // em teste não há página publicada para comparar
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const meu = document.querySelector('script[type="module"][src]')?.getAttribute("src")?.split("/").pop();
    if (!meu) return;
    let ultima = 0;
    let jaConferiu = false;
    const conferir = async () => {
      // até a primeira comparação dar certo, tenta sempre que chamado; depois, no máximo uma vez por minuto (11/12:
      // eram 5 min e só no visibilitychange, e a janela do Mac atrás das outras não avisava por até 30 min)
      if (document.visibilityState !== "visible" || (jaConferiu && Date.now() - ultima < 60 * 1000)) return;
      ultima = Date.now();
      try {
        const r = await fetch("./index.html", { cache: "no-store", signal: AbortSignal.timeout(10000) });
        if (!r.ok) return;
        const pagina = await r.text();
        if (!/assets\/index-[\w-]+\.js/.test(pagina)) return;
        if (!pagina.includes(meu)) setNova(true);
        jaConferiu = true; setConferida(true);
      } catch { /* sem rede: confere na próxima */ }
    };
    conferir(); // já na abertura (antes só conferia ao voltar para a frente)
    const cedo = setInterval(() => { if (!jaConferiu) conferir(); }, 30 * 1000);
    const t = setInterval(conferir, 30 * 60 * 1000);
    // voltar para a janela do Mac (focus) e reabrir do cache do navegador (pageshow) também conferem
    const vez = () => { conferir(); };
    document.addEventListener("visibilitychange", vez);
    window.addEventListener("focus", vez);
    window.addEventListener("pageshow", vez);
    return () => {
      clearInterval(cedo); clearInterval(t);
      document.removeEventListener("visibilitychange", vez); window.removeEventListener("focus", vez); window.removeEventListener("pageshow", vez);
    };
  }, []);
  return { nova, conferida };
}

// Celular (11/12/2026, o Joel testou um build velho sem saber): com versão nova publicada, o app se atualiza sozinho
// assim que estiver livre (livreParaAtualizar: nada pela metade, nada aberto por cima, sem campo em foco). Sem poder
// olhar dentro do Ritmo, não atualiza. Se acabou de atualizar e a página publicada ainda não mudou (cache do GitHub),
// não insiste por 3 min; a faixa "Saiu uma versão nova" continua para o toque.
function useAtualizarSozinho(ligado, nova, quadro) {
  useEffect(() => {
    if (!ligado || !nova) return undefined;
    let ultimo = 0;
    try { ultimo = Number(sessionStorage.getItem("studio-atualizou-sozinho")) || 0; } catch { /* ok */ }
    if (Date.now() - ultimo < 3 * 60 * 1000) return undefined;
    const t = setInterval(() => {
      const q = quadro.current;
      let doc = null;
      if (q) { try { doc = q.contentDocument; } catch { return; } if (!doc) return; }
      if (!livreParaAtualizar(document, [...travasAgora(), ...travasDoRitmo(doc)])) return;
      clearInterval(t);
      try { sessionStorage.setItem("studio-atualizou-sozinho", String(Date.now())); } catch { /* ok */ }
      window.location.reload();
    }, 2000);
    return () => clearInterval(t);
  }, [ligado, nova, quadro]);
}

// O Ritmo guarda no aparelho ("caixa de saída") a edição que ainda não chegou na nuvem e reenvia ao abrir.
// Aqui ele só abre quando a aba é aberta; então, se há caixa guardada, a casca acorda o Ritmo já na abertura.
// Só olha o NOME das chaves do aparelho: não lê os dados nem a linha do Ritmo.
function temCaixaDoRitmo() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      if (k.startsWith("jnf-outbox:jnf-financeiro-v1:") && !k.endsWith(":base")) return true;
    }
  } catch { /* ok */ }
  return false;
}

// Se uma aba quebrar por um dado estranho, as outras continuam (o Ritmo principalmente).
class Rede extends React.Component {
  constructor(p) { super(p); this.state = { caiu: false }; }
  static getDerivedStateFromError() { return { caiu: true }; }
  componentDidCatch() { try { localStorage.removeItem(CACHE_QUADROS); } catch { /* ok */ } } // a última leitura guardada pode ser a causa
  render() {
    if (!this.state.caiu) return this.props.children;
    return (
      <div className="dm"><div className="carregando">
        <p className="aviso-erro">Esta aba teve um problema para desenhar. As outras continuam funcionando.</p>
        <button className="botao ouro" onClick={() => location.reload()}>Abrir de novo</button>
      </div></div>
    );
  }
}

// O tema é o do Ritmo (guardado em "ritmo-tema"): mudou lá dentro, a casca acompanha.
function useTemaDoRitmo() {
  useEffect(() => {
    const aplicar = () => {
      let t = "auto";
      try { t = localStorage.getItem("ritmo-tema") || "auto"; } catch { /* ok */ }
      const escuro = t === "escuro" || (t === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("escuro", escuro);
      const m = document.querySelector("meta[name=theme-color]");
      if (m) m.content = escuro ? "#272420" : "#E2D9C5";
    };
    const aoGuardar = (e) => { if (!e.key || e.key === "ritmo-tema") aplicar(); };
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    window.addEventListener("storage", aoGuardar);
    mq.addEventListener("change", aplicar);
    return () => { window.removeEventListener("storage", aoGuardar); mq.removeEventListener("change", aplicar); };
  }, []);
}

// Configurações do app (Joel, 04/12/2026): por enquanto o tema. É o MESMO tema do Ritmo (chave "ritmo-tema", só
// aparência, guardada no aparelho): mudou aqui, o Ritmo de dentro acompanha na hora, e vice-versa.
const TEMAS = [["claro", "Claro"], ["escuro", "Escuro"], ["auto", "Automático"]];
// Mac (Joel, 11/12/2026: "deixa ele sempre lá em cima do lado do solzinho"): um atualizar só, ao lado do sol, que
// atualiza a aba aberta. Demandas = os quadros; Revisão = a lista do Mac; Ritmo = recarrega só o quadro do Ritmo, e só
// se nada estiver pela metade nele (as mesmas travas do puxar do celular, recarregar.js: salvando, campo não salvo,
// janela aberta). O Ritmo puxa sozinho o que outro aparelho gravou; isto é o F5 dele.
function AtualizarAba({ aba, d, r, quadroDoRitmo }) {
  const [ritmoLendo, setRitmoLendo] = useState(false);
  const [aviso, setAviso] = useState("");
  const tempo = useRef(null);
  useEffect(() => () => clearTimeout(tempo.current), []);
  useEffect(() => { setAviso(""); }, [aba]);
  const avisar = (t) => { clearTimeout(tempo.current); setAviso(t); tempo.current = setTimeout(() => setAviso(""), 6000); };
  const recarregarRitmo = () => {
    const q = quadroDoRitmo.current;
    let doc = null; try { doc = q?.contentDocument ?? null; } catch { /* outro endereço (teste) */ }
    // sem conseguir olhar dentro do Ritmo não dá para saber se há algo pela metade: não recarrega (zero perda de dado)
    if (!q || !doc) { avisar(q ? "Não consegui conferir o Ritmo, então não atualizei." : "O Ritmo ainda não abriu."); return; }
    const dec = decidir(travasDoRitmo(doc));
    if (dec.acao !== "pode") { avisar(`Não atualizei o Ritmo: ${dec.motivos.join("; ")}. ${dec.acao === "esperar" ? "Tente daqui a pouco." : "Termine isso e tente de novo."}`); return; }
    setRitmoLendo(true); setAviso("");
    const fim = () => { q.removeEventListener("load", fim); setRitmoLendo(false); };
    q.addEventListener("load", fim);
    setTimeout(fim, 15000); // se o load não vier, o ícone não gira para sempre
    try { q.contentWindow.location.reload(); } catch { fim(); }
  };
  const lendo = aba === "demandas" ? d.lendo : aba === "revisao" ? r.lendo : ritmoLendo;
  const rotulo = aba === "demandas" ? "Atualizar os quadros" : aba === "revisao" ? "Atualizar a lista" : "Atualizar o Ritmo";
  const fazer = () => { setAviso(""); if (aba === "demandas") d.atualizarQuadros(); else if (aba === "revisao") r.atualizar(true); else recarregarRitmo(); };
  return (
    <span className="tn-atualizar-ancora">
      <button className="botao so-icone leve tn-atualizar" onClick={fazer} disabled={lendo} aria-label={rotulo} title={lendo ? "Atualizando…" : rotulo}>
        <span className={lendo ? "girando" : ""}>{IconeT("atualizar", 20, 2.2)}</span></button>
      {aviso && <span className="tn-atualizar-aviso" role="status">{aviso}</span>}
    </span>
  );
}

// cel: no celular a caixa é um passo no histórico, como as folhas da fila e dos limites: o voltar do Android fecha só
// ela (antes saía do app). Cada Config tem o seu id (há várias montadas: uma no topo de cada aba e a do trilho).
function Config({ quadroDoRitmo, icone = Icone.config, rotulo = null, cel = false }) {
  const id = React.useId();
  const [aberta, setAbertaJa] = useState(() => { try { return cel && window.history.state?.configDoStudio === id; } catch { return false; } });
  useEffect(() => {
    if (!cel) return undefined;
    const v = () => setAbertaJa(window.history.state?.configDoStudio === id);
    window.addEventListener("popstate", v); return () => window.removeEventListener("popstate", v);
  }, [cel, id]);
  // abrir põe o passo; fechar (tocar fora, Esc, o botão de novo) tira o passo com o voltar, e o popstate fecha
  const abertaAgora = useRef(aberta);
  abertaAgora.current = aberta;
  const setAberta = useCallback((quer) => {
    const a = abertaAgora.current;
    const nova = typeof quer === "function" ? quer(a) : quer;
    if (nova === a) return;
    abertaAgora.current = nova;
    if (cel) {
      try {
        if (nova) window.history.pushState({ configDoStudio: id }, "");
        else if (window.history.state?.configDoStudio === id) { window.history.back(); return; } // o popstate fecha
      } catch { /* ok */ }
    }
    setAbertaJa(nova);
  }, [cel, id]);
  const [tema, setTema] = useState(() => { try { return localStorage.getItem("ritmo-tema") || "auto"; } catch { return "auto"; } });
  const caixa = useRef(null);
  useEffect(() => {
    if (!aberta) return undefined;
    const fora = (e) => { if (!caixa.current?.contains(e.target)) setAberta(false); };
    const tecla = (e) => { if (e.key === "Escape") setAberta(false); };
    document.addEventListener("pointerdown", fora); window.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", fora); window.removeEventListener("keydown", tecla); };
  }, [aberta]);
  const escolher = (t) => {
    setTema(t);
    try { localStorage.setItem("ritmo-tema", t); } catch { /* sem lugar para guardar: vale só agora */ }
    window.dispatchEvent(new StorageEvent("storage", { key: "ritmo-tema" })); // a casca aplica (useTemaDoRitmo)
    const escuro = t === "escuro" || (t === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    // o Ritmo de dentro só relê o tema ao abrir: troca a classe dele na hora (aparência; não toca em dado nenhum)
    try { quadroDoRitmo?.current?.contentDocument?.documentElement.classList.toggle("escuro", escuro); } catch { /* quadro de outro endereço (teste) */ }
  };
  return (
    <span ref={caixa} className="cfg-ancora">
      <button className="botao so-icone leve" onClick={() => setAberta((a) => !a)} aria-label="Configurações" aria-expanded={aberta} title="Configurações">{rotulo ? <><span className="trilho-ic">{icone}</span><span className="trilho-nome">{rotulo}</span></> : icone}</button>
      {aberta && (
        <div className="cfg cfg-av" role="dialog" aria-label="Configurações">
          <h3>Configurações</h3>
          <p className="rotulo">Tema do app</p>
          <div className="pilula" role="group" aria-label="Tema">
            {TEMAS.map(([t, nome]) => <button key={t} className={tema === t ? "ativa" : ""} aria-pressed={tema === t} onClick={() => escolher(t)}>{nome}</button>)}
          </div>
          <p className="fraco pequeno">Vale para o Studio inteiro neste aparelho: Demandas, Studio de revisão, editor e Ritmo.</p>
          <AvisosAqui aberto={aberta} />
          <button className="botao" onClick={() => location.reload()}>{Icone.atualizar}Recarregar o app</button>
        </div>
      )}
    </span>
  );
}

// Studio novo (11/12/2026): o chip do Jota no topo (rosto + o que ele está fazendo). Só faz conta com o que a casca
// já tem (lista espelhada e fila do Mac): não abre leitura nova da nuvem. Tocar abre a conversa.
function ChipJota({ d, r, acordado, aoTocar, cel = false }) {
  const contas = useMemo(() => listaDoJota(r.lista?.conversas).contas, [r.lista]);
  const renders = useMemo(() => rendersAgora(d.mac?.render, r.lista?.videos), [d.mac, r.lista]);
  const c = textoDoChip({ filaOk: d.filaOk, acordado, contas, renders });
  return (
    <button className={`chip-jota ${c.tom}${cel ? " cel" : ""}`} onClick={aoTocar} aria-label={`Jota: ${c.texto}. Abrir a conversa`} title={`Jota · ${c.texto}`}>
      <span className="chip-jota-rosto"><AvatarRosto tam={cel ? 34 : 42} fora={c.tom === "fora"} /></span>
      {/* auditoria #24: no celular "sem contato com a nuvem" não cabe; o texto inteiro fica no nome para leitor de tela */}
      <span className="chip-jota-txt">{!cel && <b>Jota</b>}<span>{cel && c.tom === "sem-nuvem" ? "sem nuvem" : c.texto}</span></span>
    </button>
  );
}

// auditoria #25: o chip do Jota tem rede própria; se ele cair, some sozinho (sem a caixa grande no topo e sem limpar cache)
class RedeQuieta extends React.Component {
  constructor(p) { super(p); this.state = { caiu: false }; }
  static getDerivedStateFromError() { return { caiu: true }; }
  render() { return this.state.caiu ? null : this.props.children; }
}

// Rede de segurança em volta de tudo: um dado estranho guardado no aparelho não pode impedir o app de abrir.
export default function CascaSegura() { return <Rede><Casca /></Rede>; }

function Casca() {
  const { formato, teclado } = useFormato();
  const celular = formato !== "mac";
  const largo = formato === "largo";
  const celularRef = useRef(celular);
  celularRef.current = celular;
  const d = useQuadros();
  useTemaDoRitmo();
  const [aba, setAba] = useState(() => { const a = lerLocal("studio-aba", "demandas"); return ABAS.some((x) => x.id === a) || (celular && a === "jota") ? a : "demandas"; });
  // o Jota só é um lugar no toque: virou Mac (janela alargou) com ele aberto, vai para Demandas
  useEffect(() => { if (!celular && aba === "jota") setAba("demandas"); }, [celular, aba]);
  // o Ritmo carrega na primeira vez que a aba abre, ou já na abertura se ficou edição guardada no aparelho
  const r = useEspelho(aba === "revisao", aba === "jota"); // a lista e as capas do Studio de revisão (espelho que o Mac publica)
  const valores = useValores(); // valor fora do padrão anotado (ficha em Demandas, pedido ao Jota; 10/12/2026)
  const av = useAvulsos(); // demandas avulsas (05/12/2026): o quarto quadro da Demandas e o lançamento delas no Ritmo
  const [ritmoAberto, setRitmoAberto] = useState(() => aba === "ritmo" || temCaixaDoRitmo());
  const [pedidoParado, setPedidoParado] = useState(false);
  // com um vídeo aberto no editor, a barra de cima encolhe e vira uma só: abas + volta para a lista + nome do vídeo
  const [editorAberto, setEditorAberto] = useState(false);
  const [vagaDoEditor, setVagaDoEditor] = useState(null);
  const { nova: versaoNova, conferida: versaoConferida } = useVersaoNova();
  const [ritmoComErro, setRitmoComErro] = useState(false);
  // o Jota na lateral (04/12/2026): em Demandas o "Pedido ao Jota" é desenhado dentro da coluna dele, nesta vaga
  const [vagaPedido, setVagaPedido] = useState(null);
  const [vagaFaixa, setVagaFaixa] = useState(null); // Studio novo, etapa 2: a faixa "O Jota precisa de você" no alto da Revisão
  const [vagaCel, setVagaCel] = useState(null); // Joel, 11/12/2026: a faixa "No celular · Ligar todos" mora no topo do Mac, ao lado das abas
  const [comPedido, setComPedido] = useState(false);
  const [ritmoCarregou, setRitmoCarregou] = useState(false);
  // Fluidez: o Ritmo começa a carregar sozinho logo depois que a casca abre (com o aparelho já parado), para a
  // aba dele abrir na hora. É o mesmo que abrir o Ritmo: ele lê os dados dele e reenvia o que ficou guardado.
  useEffect(() => {
    if (ritmoAberto || navigator.connection?.saveData) return;
    const espera = celular ? 3500 : 1200;
    const t = setTimeout(() => setRitmoAberto(true), espera);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [, setMinuto] = useState(0);
  const quadro = useRef(null);
  useAtualizarSozinho(celular, versaoNova, quadro);

  // ---- aprovou no Studio de revisão → lança no Ritmo (etapa 3, 04/12/2026) ----
  // A casca só PEDE; quem lança e grava é o Ritmo, pelo caminho protegido dele, e é o livro dele que diz o que já
  // foi lançado (por isso não lança duas vezes, nem com dois aparelhos abertos). Sem o Ritmo pronto, nada sai.
  const ritmoOrigem = useMemo(() => new URL(RITMO_URL, window.location.href).origin, []);
  const ritmo = useRitmo(quadro, ritmoAberto && ritmoCarregou, ritmoOrigem);
  // o efeito que lança sozinho mora em revisao/useLancar.js (C31: com teste); `recusados` é o que o Ritmo recusou
  const recusados = useLancarNoRitmo({ r, av, ritmo, ritmoAberto, setRitmoAberto, versaoConferida, versaoNova, valores });
  // avulso lançado no Ritmo = avulso concluído (sai de "Abertos" sozinho; o Joel pode reabrir)
  useEffect(() => {
    if (av.ok !== true || !ritmo.livro) return;
    // uma vez por lançamento: reaberto pelo Joel depois de lançado fica aberto (auditoria C09)
    const fechar = avulsosParaConcluir(av.itens, ritmo.livro);
    for (const a of fechar) av.concluir(a.id).catch(() => { /* tenta de novo na próxima leitura */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [av.ok, av.itens, ritmo.livro]);
  const lancamento = useMemo(() => ({
    livro: ritmo.livro, pronto: ritmo.pronto, avulsos: av.itens, padroes: ritmo.padroes, valores: valores.vals, valoresOk: valores.ok,
    recusa: (chave) => recusados.current.get(chave) ?? null,
    // mesmoAssim: o Joel confirmou depois do aviso "parece já estar no Ritmo, lançado à mão" (vídeo apagado lá e relançado)
    lancar: async (v, { mesmoAssim = false } = {}) => {
      if (!ritmoAberto) setRitmoAberto(true);
      const p = proposta(v, av.itens, valores.vals);
      const res = await ritmo.pedir("lancar", { pedidos: [p], forcar: true, ...(mesmoAssim ? { mesmoAssim: true } : {}) });
      const falha = (res.falhas ?? [])[0];
      if (res.ok && !falha && p.valorDe === "card") valores.usarCard(p.valorChave).catch(() => {});
      if (res.ok && !falha) recusados.current.delete(v.slug);
      return res.ok && !falha ? { ok: true } : { ok: false, motivo: falha?.motivo ?? res.motivo ?? "não deu para lançar agora" };
    },
    desfazer: (chave) => ritmo.pedir("desfazer", { chave }),
    // "Abrir no Ritmo" (valor anotado diferente do que está lá, 10/12/2026); irParaRef é preenchido mais abaixo
    abrirRitmo: () => irParaRef.current?.("ritmo"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [ritmo.livro, ritmo.pronto, ritmo.pedir, ritmo.padroes, ritmoAberto, av.itens, valores.vals, valores.ok, valores.usarCard]);

  useEffect(() => { const t = setInterval(() => setMinuto((n) => n + 1), 60000); return () => clearInterval(t); }, []);

  // o Ritmo de dentro se arruma pelo formato (em pé, largo ou Mac): a casca conta quando ele abre e quando muda.
  // Só aparência: o recado não leva nem pede dado nenhum.
  useEffect(() => { if (ritmoCarregou) ritmo.pedir("formato", { formato }); }, [formato, ritmoCarregou, ritmo.pedir]);

  // Toque numa notificação (avisos, 05/12/2026): o sw.js abre o Studio com ?abrir=… ou, se ele já está aberto, manda
  // um recado. A casca vai para a aba certa e abre a conversa do Jota ou o vídeo. Só navega: não lê nem grava nada.
  const [toque, setToque] = useState({ jota: 0, video: null });
  const [cliquesJota, setCliquesJota] = useState(0); // Studio novo: tocou no chip do Jota no topo → abre a conversa
  const irParaRef = useRef(null);
  useEffect(() => {
    const seguir = (busca) => {
      const d = destinoDoToque(busca);
      if (!d) return;
      irParaRef.current?.(d.jota && celularRef.current ? "jota" : d.aba); // no toque a conversa do Jota é um lugar
      setToque((t) => ({ jota: d.jota ? t.jota + 1 : t.jota, video: d.video ? { slug: d.video, n: (t.video?.n ?? 0) + 1 } : t.video }));
    };
    if (window.location.search.includes("abrir=")) {
      seguir(window.location.search);
      try { window.history.replaceState(window.history.state, "", window.location.pathname); } catch { /* ok */ }
    }
    const recado = (ev) => { if (ev.data?.tipo === "studio-abrir" && typeof ev.data.busca === "string") seguir(ev.data.busca); };
    navigator.serviceWorker?.addEventListener("message", recado);
    return () => navigator.serviceWorker?.removeEventListener("message", recado);
  }, []);

  // "erro ao salvar" do Ritmo tem que aparecer mesmo com outra aba na frente: a casca só olha o aviso que o
  // próprio Ritmo desenha (não lê dado nenhum) e acende um ponto vermelho na aba dele.
  useEffect(() => {
    if (!ritmoAberto) return;
    const t = setInterval(() => {
      let erro = false;
      // erro ao salvar · aviso de versões diferentes entre aparelhos · sem conexão · pedindo para entrar de novo
      try { erro = !!quadro.current?.contentDocument?.querySelector(".savestate.error, .conflito-banner, .off-aviso, .lg-card"); } catch { /* quadro de outro endereço (teste) */ }
      setRitmoComErro(erro);
    }, 3000);
    return () => clearInterval(t);
  }, [ritmoAberto]);

  const irPara = (id) => {
    if (!ABAS.some((x) => x.id === id) && !(id === "jota" && celular)) return;
    setAba(id); guardarLocal("studio-aba", id);
    if (id !== "ritmo") return;
    setRitmoAberto(true);
    // voltou para o Ritmo: avisa o quadro, para ele buscar o que mudou em outro aparelho (como ao voltar para a janela)
    try { quadro.current?.contentWindow?.dispatchEvent(new Event("focus")); } catch { /* quadro de outro endereço (teste) */ }
  };

  irParaRef.current = irPara;
  const colunas = d.quadros?.colunas ?? null;
  // Só afirma "Jota no ar" / "Mac desligado" com a fila lida há pouco (2 min). Ao voltar de um tempo em segundo
  // plano, a leitura antiga não vale: fica "conferindo…" até a nova chegar. null = não sei.
  const fresca = d.filaOk === true && Date.now() - d.filaLidaEm.current < 120000;
  const acordado = fresca ? macAcordado(d.mac) : null;
  const nDemandas = useMemo(() => cartoesAbertos(colunas, d.mac?.jota ?? null), [colunas, d.mac]);
  // o número da aba vem da lista do Studio de revisão; enquanto ela não chegou, da fila do Jota (como antes)
  // (06/12/2026) sem os que estão "com o Jota": o mesmo número da seção "Para revisar"
  const [marcasJota, setMarcasJota] = useState(0);
  useEffect(() => {
    const mudou = () => setMarcasJota((n) => n + 1);
    window.addEventListener("studio-revisao-enviados", mudou);
    window.addEventListener("storage", mudou);
    return () => { window.removeEventListener("studio-revisao-enviados", mudou); window.removeEventListener("storage", mudou); };
  }, []);
  const nRevisar = useMemo(() => (r.lista ? dividir(r.lista, { enviados: lerEnviados(), revisoes: d.mac?.revisoes ?? null, render: d.mac?.render ?? null }).revisar.length : prontosParaRevisar(colunas, d.mac?.jota ?? null).length), [r.lista, colunas, d.mac, marcasJota]);
  const conta = { demandas: nDemandas, revisao: nRevisar, ritmo: 0 };
  const travado = fresca ? pedidoTravado(d.pedidos, d.mac) : null; // refeito a cada minuto (o relógio da casca) e a cada leitura que muda a fila
  const alerta = { demandas: pedidoParado || !!travado, revisao: false, ritmo: ritmoComErro && aba !== "ritmo" };
  const compacta = !celular && aba === "revisao" && editorAberto;
  const videoNoCelular = celular && aba === "revisao" && editorAberto; // revisando um vídeo no celular: a tela é toda dele
  const marca = (id) => (alerta[id] ? <span className="alerta" role="img" aria-label="precisa de atenção" /> : conta[id] > 0 ? <span key={conta[id]} className={`conta conta-${id}`}>{conta[id]}</span> : null);
  const comJota = !celular && aba !== "ritmo" && !compacta; // Mac: o Jota à esquerda em Demandas e no Studio de revisão
  const textoSinal = d.filaOk === false ? "sem contato com a nuvem" : acordado === null ? "conferindo o Mac…" : acordado ? "Jota no ar" : "Mac desligado";
  // no toque: só "Mac" com a bolinha (o texto inteiro fica no nome para leitor de tela e no toque longo)
  const sinalCel = <span className="sinal-cel" role="status" aria-label={textoSinal} title={textoSinal}><span className={`ponto ${acordado ? "verde" : "cinza"}`} aria-hidden="true" />{acordado === false ? "Mac desligado" : d.filaOk === false ? "sem nuvem" : "Mac"}</span>;
  // Studio novo (11/12/2026): "Studio" + limites + chip do Jota (que também diz se o Mac está no ar). O nome do lugar
  // fica para o leitor de tela; o sinal-cel do Celular 2 ficou desligado (o chip diz o mesmo).
  const chipCel = <RedeQuieta><ChipJota d={d} r={r} acordado={acordado} cel aoTocar={() => { irPara("jota"); setCliquesJota((n) => n + 1); }} /></RedeQuieta>;
  const topoCel = (titulo, extra = null) => (
    <header className="topo-aba topo-novo-cel"><h1><span className="tn-nome">Studio</span><span className="visualmente-oculto"> · {titulo}</span></h1><span className="vao" />{extra}<Rede><LimitesCelular /></Rede>{chipCel}</header>
  );
  void sinalCel; // desligado no Studio novo, não apagado
  const marcaCel = (id) => (alerta[id] ? <span className="alerta" role="img" aria-label="precisa de atenção" /> : conta[id] > 0 ? <span key={conta[id]} className={`conta conta-${id}`}>{conta[id]}</span> : null);
  const botoesCel = LUGARES_CEL.map((a) => (
    <button key={a.id} className={aba === a.id ? "ativa" : ""} aria-current={aba === a.id ? "page" : undefined} onClick={() => irPara(a.id)} aria-label={a.nome}>
      <span className="lugar-ic">{a.id === "jota" ? <AvatarRosto tam={30} fora={acordado === false} /> : IconeT(a.icone, 24, 2.2)}{aba !== a.id && marcaCel(a.id)}</span><span className="lugar-nome">{a.nome}</span>
    </button>
  ));
  const sinal = <span className="sinal"><span className={`ponto ${acordado ? "verde" : "cinza"}`} aria-hidden="true" />{d.filaOk === false ? "sem contato com a nuvem" : acordado === null ? "conferindo o Mac…" : acordado ? "Jota no ar" : "Mac desligado"}</span>;

  // Studio 2.0 (04/12/2026): no Mac a barra de cima saiu. Logo, as três abas e o Jota ficam numa lateral só; no Ritmo
  // ela vira um trilho fino (o Ritmo ganha a largura) e, com um vídeo aberto, some: volta a barra única do editor.
  // Studio novo (11/12/2026): no Mac volta um topo em pílula (marca, abas com número, limites, chip do Jota). O Jota
  // fica numa coluna à direita em Demandas e no Studio de revisão (as etapas 2, 3 e 5 trocam o que vai nela); no Ritmo a
  // coluna some e a conversa abre pelo chip. Com um vídeo aberto continua a barra única do editor (etapa 4).
  const topoMac = !celular && !compacta;
  // etapa 5 (11/12/2026): em Demandas a coluna do Jota também sai (os quadros ganham a largura; o pedido abre num balão
  // em cima da barra e a conversa pelo chip). Religar: DEMANDAS_NOVO = false em demandas/Demandas.jsx.
  const colunaJota = topoMac && aba !== "ritmo" && !(DEMANDAS_NOVO && aba === "demandas");
  const lateral = LATERAL_2_0 && topoMac;
  const fina = lateral && aba === "ritmo";
  // modo: "nome" (lateral: ícone e nome curto lado a lado), "trilho" (Ritmo: nome embaixo do ícone), "icone" (barra do editor)
  const botoesDasAbas = (modo) => ABAS.map((a) => (
    <button key={a.id} className={aba === a.id ? "ativa" : ""} aria-current={aba === a.id ? "page" : undefined} onClick={() => irPara(a.id)} aria-label={a.nome} title={modo === "nome" ? undefined : a.nome}>
      {modo === "topo" ? <>{a.curto || a.nome}{marca(a.id)}</>
        : <><span className="nav-ic">{a.icone}{marca(a.id)}</span>{modo !== "icone" && <span className={modo === "nome" ? "nav-nome" : "trilho-nome"}>{a.curto || a.nome}</span>}</>}
    </button>
  ));

  // Uma montagem só para Mac e toque (Celular 2, 05/12/2026): cada pedaço fica sempre no mesmo lugar da árvore, então
  // girar o aparelho, abrir o Fold ou estreitar a janela só troca o arranjo. Nada remonta (o Ritmo não recarrega).
  const tela = videoNoCelular; // revisando um vídeo no toque: a tela é toda dele
  const trilho = largo && !tela;
  const barra4 = celular && !largo && !tela && !teclado;
  return (
    <div className={celular ? `casca cel ${formato}${teclado ? " com-teclado" : ""}${tela ? " com-video" : ""}` : "casca mac"}>
      {compacta && (
        <header className="topo compacto">
          <div className="topo-marca"><IconeStudio /></div>
          <nav className="pilula so-icones" aria-label="Abas do Studio">{botoesDasAbas("icone")}</nav>
          <div className="barra-editor" ref={setVagaDoEditor} />
          <Rede><ColunaJota modo="mini" d={d} r={r} acordado={acordado} abrirConversa={toque.jota} /></Rede>
        </header>
      )}
      {topoMac && !lateral && (
        <header className="topo-novo">
          <div className="tn-marca"><IconeStudio tam={34} /><Marca tam={20} /></div>
          <nav className="tn-abas" aria-label="Abas do Studio">{botoesDasAbas("topo")}</nav>
          <div className="tn-vaga-cel" ref={setVagaCel} />
          <div className="tn-dir">
            {/* Joel, 11/12/2026: o atualizar do Mac mora aqui, ao lado do sol, em todas as abas (saiu de cada tela) */}
            <AtualizarAba aba={aba} d={d} r={r} quadroDoRitmo={quadro} />
            <Config quadroDoRitmo={quadro} icone={IconeT("config", 20, 2.2)} />
            <Rede><LimitesMac topo /></Rede>
            <RedeQuieta><ChipJota d={d} r={r} acordado={acordado} aoTocar={() => setCliquesJota((n) => n + 1)} /></RedeQuieta>
          </div>
        </header>
      )}
      {versaoNova && (
        <div className="faixa ok faixa-versao" role="status"><span>Saiu uma versão nova do Studio.</span>
          <button className="botao" onClick={() => location.reload()}>Atualizar</button></div>
      )}
      <div className={celular ? "corpo corpo-cel" : `corpo${lateral ? " com-lateral" : ""}${fina ? " fina" : ""}${topoMac ? " com-topo" : ""}${colunaJota ? " com-coluna" : ""}`}>
        {lateral && (
          <aside className="lat" aria-label="Studio">
            <div className="lat-topo">
              <div className="lat-marca"><IconeStudio tam={fina ? 44 : 38} />{!fina && <span className="lat-titulo"><Marca tam={24} /><span className="fraco lat-data"><span>{dataLonga()}</span>{sinal}</span></span>}<Rede><LimitesMac fina={fina} topo={!fina} /></Rede><Config quadroDoRitmo={quadro} rotulo={fina ? "Ajustes" : null} /></div>
              <nav className="nav" aria-label="Abas do Studio">{botoesDasAbas(fina ? "trilho" : "nome")}</nav>
            </div>
            <Rede><ColunaJota modo={fina ? "mini" : "coluna"} rotulo={fina} d={d} r={r} acordado={acordado} vagaPedido={setVagaPedido} comPedido={aba === "demandas" && comPedido} abrirConversa={toque.jota} /></Rede>
          </aside>
        )}
        {trilho && (
          <nav className="trilho" aria-label="Lugares do Studio">
            <span className="trilho-logo"><IconeStudio tam={42} /></span>
            {botoesCel}
            <span className="trilho-fim"><Config cel quadroDoRitmo={quadro} icone={IconeG("config", 24)} /></span>
          </nav>
        )}
        <main className="palco">
          {celular && (
            <section className="aba aba-jota" hidden={aba !== "jota"}>
              <Rede><TelaJota d={d} r={r} acordado={acordado} largo={largo} naFrente={aba === "jota"} abrirConversa={toque.jota + cliquesJota} topo={largo ? null : topoCel("Jota", <Config cel quadroDoRitmo={quadro} icone={IconeG("config", 24)} />)}
                extras={<><Rede><LimitesCelular /></Rede>{!largo && <Config cel quadroDoRitmo={quadro} icone={IconeG("config", 24)} />}</>} /></Rede>
            </section>
          )}
          <section className="aba" hidden={aba !== "demandas"}>
            {celular && topoCel("Demandas")}
            <Rede><Demandas d={d} av={av} valores={valores} padroes={ritmo.padroes} celular={celular} largo={largo} acordado={acordado} aoAtencao={setPedidoParado} travado={travado} vaga={comJota && !DEMANDAS_NOVO ? vagaPedido : null} aoPedido={setComPedido} /></Rede>
          </section>
          <section className="aba" hidden={aba !== "revisao"}>
            {celular && !tela && topoCel("Revisar")}
            <Rede><Revisao d={d} r={r} celular={celular} largo={largo} acordado={acordado} ativa={aba === "revisao"} aoEditor={setEditorAberto} vagaNaBarra={celular ? null : vagaDoEditor} lancamento={lancamento} abrirVideo={toque.video} vagaFaixa={celular ? null : setVagaFaixa} vagaCel={celular || !topoMac || lateral ? null : vagaCel} /></Rede>
          </section>
          {aba === "ritmo" && !ritmoCarregou && <p className="suave abrindo-ritmo" role="status">Abrindo o Ritmo…</p>}
          {ritmoAberto && <iframe ref={quadro} className="quadro-ritmo" title="Ritmo" src={RITMO_URL} hidden={aba !== "ritmo"} onLoad={() => setRitmoCarregou(true)} />}
        </main>
        {topoMac && !lateral && (
          <div className={`col-jota${colunaJota ? "" : " vazia"}`}>
            <Rede><ColunaJota modo={!colunaJota ? "janelas" : aba === "revisao" ? "revisao" : "coluna"} vagaFaixa={vagaFaixa} d={d} r={r} acordado={acordado} vagaPedido={setVagaPedido} comPedido={aba === "demandas" && comPedido} abrirConversa={toque.jota + cliquesJota} /></Rede>
          </div>
        )}
      </div>
      {barra4 && <nav className="barra barra-4" aria-label="Lugares do Studio"><div className="barra-pilula">{botoesCel}</div></nav>}
      {celular && <PuxarApp ligado quadroRitmo={quadro} />}
    </div>
  );
}
