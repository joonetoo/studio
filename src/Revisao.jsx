import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTravaRecarregar } from "./recarregar.js";
import { createPortal } from "react-dom";
import { horaCurta } from "./demandas/logica.js";
import { agenciaDe, aprovadosHoje, detalhe, emEdicao, estaParaRevisar, estadoCurto, estadoDaCopia, etiqueta, nomeUnico, porMes, quando, soDaAgencia } from "./revisao/logica.js";
import { LIGADO_EM, foraDoPadrao, proposta, quandoLancado, textoDoLivro, totalDeHoje, valorNoRitmo } from "./revisao/lancamento.js";
import { reais, reaisCurto } from "./revisao/valores.js";
import { SIGLAS } from "./casca-logica.js";
import { AGENCIAS } from "./demandas/logica.js";
import { Icone, IconeT } from "./marca.jsx";
import { PLAY_CHEIO } from "./icones.jsx";
import TelaDoVideo from "./revisao/TelaDoVideo.jsx";
import { AvatarRosto } from "./jota/Avatar.jsx";
import { CHAVE_ENVIADOS, anotarRespostas, dividir, respostasDoMac, lerEnviados, marcarEnviado, recusado, rodadaDeRevisao, tirarEnviado } from "./revisao/comOJota.js";
import { comRespostas } from "./revisao/celular.js";
import { chaveDe, contaNoCelular, estadoNoCelular, mudarChave, oQueFalta } from "./revisao/interruptor.js";
import { mudarCelular } from "./demandas/nuvem.js";

// Interruptor do celular (09/12/2026): o aviso antes de "Ligar todos". No celular é uma folha (o voltar do Android
// fecha); no Mac, um quadrinho logo abaixo da faixa.
function ConfirmarTodos({ celular, falta, aoLigar, aoFechar }) {
  useEffect(() => {
    if (!celular) return undefined;
    try { if (!window.history.state?.folhaCelular) window.history.pushState({ folhaCelular: 1 }, ""); } catch { /* ok */ }
    const voltar = () => aoFechar(true);
    window.addEventListener("popstate", voltar);
    return () => window.removeEventListener("popstate", voltar);
  }, [celular, aoFechar]);
  const fechar = () => { if (celular) { try { if (window.history.state?.folhaCelular) { window.history.back(); return; } } catch { /* ok */ } } aoFechar(true); };
  const ligar = () => { aoLigar(); if (celular) { try { if (window.history.state?.folhaCelular) window.history.back(); } catch { /* ok */ } } };
  const n = falta.itens.length;
  const miolo = (
    <>
      <h3 className="rv-cel-tit">{n ? `Ligar ${n === 1 ? "o vídeo que falta" : `os ${n} que faltam`} no celular?` : "Ligar todos no celular?"}</h3>
      <p className="suave">{n ? <>O Mac prepara um por vez, depois do que o Jota estiver renderizando. Uns <b>{falta.min} min</b> no total.</> : "Todos os vídeos para revisar já estão no celular."}</p>
      {n > 0 && <ul className="rv-cel-lista">{falta.itens.map((x) => (
        <li key={x.v.slug}><Bolinha ag={agenciaDe(x.v)} /><span>{nomeUnico(x.v)}</span><em className={x.render ? "render" : ""}>{`${x.oque} · ~${x.min} min`}</em></li>
      ))}</ul>}
      <p className="fraco rv-cel-nota">Vídeo novo que chegar também sobe sozinho, até você desligar. Desligar não apaga o que já subiu.</p>
      <div className="rv-cel-botoes"><button className="botao" onClick={fechar}>Agora não</button><button className="botao tinta" onClick={ligar}>Ligar todos</button></div>
    </>
  );
  if (!celular) return <div className="cartao rv-cel-confirma" role="dialog" aria-label="Ligar todos no celular">{miolo}</div>;
  return (
    <div className="folha-fundo" onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <div className="folha rv-cel-folha" role="dialog" aria-modal="true" aria-label="Ligar todos no celular"><span className="alca" aria-hidden="true" />{miolo}</div>
    </div>
  );
}

// Aba Studio de revisão (tela nova, jeito A aprovado pelo Joel em 04/12/2026): a lista dos vídeos para revisar com a
// capa de cada um, o que está em edição, os aprovados de hoje e um aviso pequeno de render. Igual no Mac e no celular.
// Tudo aqui é LEITURA do espelho que a ponte do Mac publica na nuvem (lista, capas e render): nada grava.
// "Revisar" abre o editor de vídeo. O motor dele é o programa do Studio de revisão que roda no Mac (porta 3200), que
// dentro do app veste a cara nova e o arranjo novo (classe "no-studio" lá: ver o fim do painel.css dele):
//   · no Mac, dentro da aba. A barra de cima do app vira uma só: abas, "← Lista", nome do vídeo, Edição/Cor e o
//     "tudo salvo". Esses dois últimos vêm do editor por recado entre as duas páginas (só com o endereço dele);
//   · no celular, sem o Mac por perto: a tela `revisao/TelaDoVideo.jsx` toca a cópia leve que a ponte pôs na nuvem e
//     manda conferir, notas, "mandar ao Jota" e "aprovar" por uma fila que a ponte do Mac aplica (sem Tailscale).
// (só no servidor de teste: localStorage "editor-teste" = "http://localhost:3299/" aponta para um Studio de revisão de
// mentira, para testar "Mandar ao Jota" sem recado de verdade. Na montagem publicada isto nem existe.)
const EDITOR_TESTE = import.meta.env.DEV ? (() => { try { return localStorage.getItem("editor-teste"); } catch { return null; } })() : null;
const NO_MAC = EDITOR_TESTE || "http://localhost:3200/";
const ORIGEM_DO_EDITOR = new URL(NO_MAC).origin;
// Studio novo, etapa 4 (11/12/2026): o editor abre com o arranjo novo (novo=1 no endereço) e "Mandar ao Jota" e
// "Aprovar" moram na barra de cima do app. Para voltar ao editor de antes: EDITOR_NOVO = false.
// A pílula Edição/Cor ficou desligada (o plano tira a aba Cor do editor). Para religar: COR_NO_TOPO = true.
const EDITOR_NOVO = true;
const COR_NO_TOPO = false;

// O Studio de revisão está respondendo neste computador? (a resposta vem "opaca": só interessa se chegou)
async function responde(prazo) {
  try { await fetch(`${NO_MAC}_painel/manifest.webmanifest`, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(prazo) }); return true; }
  catch { return false; }
}
async function permissao() {
  try { return (await navigator.permissions.query({ name: "local-network-access" })).state; } // granted | prompt | denied
  catch { return "livre"; } // navegador que não tem essa pergunta: é só tentar
}

// O editor deste Mac: dá para abrir aqui dentro? vendo | pedir | perguntando | negado | desligado | pronto
function useEditorDoMac(ligar) {
  const [fase, setFase] = useState("vendo");
  const tentando = useRef(false);

  const tentar = useCallback(async (perguntar) => {
    if (tentando.current) return;
    tentando.current = true;
    try {
      const p = await permissao();
      // A pergunta do Chrome só existe quando a página vem da internet. Aberta do próprio Mac (teste), é só tentar.
      const daqui = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
      const vaiPerguntar = p === "prompt" && !daqui;
      if (vaiPerguntar && !perguntar) { setFase("pedir"); return; } // nada de caixinha do Chrome sem o Joel pedir
      if (vaiPerguntar) setFase("perguntando");
      const ok = await responde(vaiPerguntar ? 120000 : 4000); // com a pergunta na tela, espera a resposta dele
      const depois = await permissao();
      setFase(ok ? "pronto" : daqui ? "desligado" : depois === "denied" ? "negado" : depois === "prompt" ? "pedir" : "desligado");
    } finally { tentando.current = false; }
  }, []);

  useEffect(() => {
    if (!ligar) return undefined;
    if (fase === "vendo") { tentar(false); return undefined; }
    if (fase === "desligado") { const t = setInterval(() => tentar(false), 5000); return () => clearInterval(t); }
    if (fase === "pronto") {
      let falhas = 0;
      const t = setInterval(async () => { falhas = (await responde(4000)) ? 0 : falhas + 1; if (falhas >= 2) setFase("desligado"); }, 15000);
      return () => clearInterval(t);
    }
    return undefined;
  }, [ligar, fase, tentar]);

  return { fase, pedir: () => tentar(true), conferir: () => tentar(false) };
}

const Capa = ({ src, classe = "" }) => (src
  ? <span className={`rv-capa ${classe}`} aria-hidden="true" style={{ backgroundImage: `url("${src}")` }} />
  : <span className={`rv-capa vazia ${classe}`} aria-hidden="true">{Icone.tocar}</span>);

// o filtro por agência fica guardado neste aparelho até o Joel tirar (pedido dele, 04/12/2026)
// Studio novo, etapa 2 (11/12/2026): a Revisão do Mac com o desenho do quadro (Tela-Mac-Revisao). `false` volta ao
// arranjo de antes (grade, "Com o Jota · N" no meio da lista, Aprovados e tijolos por agência à direita).
const NOVO_MAC = true;
// a duração do vídeo para a capa: a da lista (medida no render de entrega) ou a da cópia leve do celular
function duracao(v, det) {
  const s = Number(v?.dur) > 0 ? Number(v.dur) : Number(det?.copia?.seg) > 0 ? Number(det.copia.seg) : 0;
  if (!s) return null;
  const t = Math.round(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}
const APROVADOS_A_VISTA = 3;
// Studio novo, etapa 6 (11/12/2026): a Revisão do celular em pé com o desenho do quadro (Tela-Cel-Revisao): cartões em
// duas colunas com capa, play e duração, "Aprovados hoje" com 1 à vista e "Chegando para revisar" com o anel. `false`
// volta à lista de antes (cartões largos, "Com o Jota · N" no meio). O celular deitado (largo) continua o de antes.
const REVISAO_CEL_NOVA = true;
const APROVADOS_CEL = 1;
const CHAVE_FILTRO = "studio-revisao-agencia";
const filtroGuardado = () => { try { const f = localStorage.getItem(CHAVE_FILTRO); return AGENCIAS[f] ? f : ""; } catch { return ""; } };
const DE_QUEM = { wide: " da WIDE", wad: " da WAD", fabio: " do Fábio", avulso: " dos avulsos" };

const Bolinha = ({ ag }) => (ag ? <span className={`bolinha pequena ag-${ag}`} aria-hidden="true">{SIGLAS[ag] ?? ""}</span> : null);

// Uma linha de "Aprovados hoje": o que entrou no Ritmo (com Desfazer) ou por que não entrou (com o botão de lançar).
// "Aprovados hoje" dobrado (etapa 6, revisão independente): só dobra o que já está lançado no Ritmo; o que pede ação
// (falhou, recusou, desfeito, apagado lá, esperando) aparece sempre, além do limite.
const aprovResolvido = (v, lancamento) => { const reg = lancamento?.livro?.[v.slug]; return !!(reg && !reg.desfeito && !reg.sumiu); };
const aprovADobrar = (aprovados, lancamento, n, todos) => (todos ? aprovados : aprovados.filter((v, i) => i < n || !aprovResolvido(v, lancamento)));
function Aprovado({ v, lancamento }) {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const reg = lancamento?.livro?.[v.slug] ?? null;
  const prop = useMemo(() => proposta(v, lancamento?.avulsos, lancamento?.valores), [v, lancamento?.avulsos, lancamento?.valores]);
  const fazer = async (f) => { setOcupado(true); setErro(""); try { const res = await f(); if (res && res.ok === false) setErro(res.motivo ?? "Não deu agora."); } finally { setOcupado(false); } };
  const lancar = () => fazer(() => lancamento.lancar(v));
  const recusa = lancamento?.recusa(v.slug);
  const lanc = quandoLancado(reg);
  let texto, botao = null, jaLancado = false, pilula = null, aviso = null;
  // valor fora do padrão (10/12/2026): o padrão do cliente vem do Ritmo; a pílula aparece no lançado e no que vai lançar
  const padrao = prop.cliente && prop.cliente !== "avulso" ? Number(lancamento?.padroes?.[prop.cliente]) : NaN;
  const vaiPor = prop.valorProprio && !reg ? ` Vai entrar por ${reais(prop.valorProprio)}${Number.isFinite(padrao) && padrao !== prop.valorProprio ? ` (fora do padrão, ${reaisCurto(padrao)})` : ""}.` : "";
  if (reg && !reg.desfeito && reg.sumiu) {
    // (auditoria C18, 2026-12-06) o livro diz lançado, mas o vídeo foi apagado à mão no Ritmo: sozinho não volta
    texto = `Foi lançado no Ritmo${lanc.texto ? ` ${lanc.texto}` : ""} (${textoDoLivro(reg)}), mas o vídeo foi apagado lá depois. Se foi sem querer, lance de novo.`;
    // o Ritmo confere se já há um lançado à mão igual (motivo comum de ter apagado): aí pede a confirmação
    botao = /à mão/.test(erro)
      ? <button className="botao" disabled={ocupado} onClick={() => fazer(() => lancamento.lancar(v, { mesmoAssim: true }))}>Lançar mesmo assim</button>
      : <button className="botao" disabled={ocupado} onClick={lancar}>Lançar de novo</button>;
  } else if (reg && !reg.desfeito && !lanc.hoje) {
    // (Joel, 10/12/2026, opção A) aprovado hoje mas lançado em outro dia: é alteração de um vídeo já lançado. Mostra
    // quando entrou e NÃO oferece Desfazer, que apagaria o lançamento certo.
    texto = `Alteração: já lançado no Ritmo${lanc.texto ? ` ${lanc.texto}` : " antes"} (${textoDoLivro(reg)}). Não lança de novo.`;
    jaLancado = true;
  } else if (reg && !reg.desfeito) {
    texto = `Lançado no Ritmo ${lanc.texto}: ${textoDoLivro(reg)}${prop.semDuracao ? ". Não consegui medir a duração: se tiver mais de 2 minutos, acerte o valor no Ritmo" : ""}`;
    botao = <button className="botao pequeno" disabled={ocupado} onClick={() => fazer(() => lancamento.desfazer(v.slug))}>Desfazer</button>;
    const pad = foraDoPadrao(reg, lancamento?.padroes);
    if (pad !== null) pilula = `fora do padrão (${reaisCurto(pad)})`;
    // o valor anotado mudou depois de lançar: o Studio não mexe no Ritmo sozinho, só avisa
    if (prop.valorProprio && Math.abs(prop.valorProprio - valorNoRitmo(reg)) >= 0.005) {
      aviso = `O valor anotado agora é ${reais(prop.valorProprio)}, mas o Ritmo tem ${reais(valorNoRitmo(reg))}: acerte lá.`;
      botao = <>{botao}{lancamento?.abrirRitmo && <button className="botao pequeno" onClick={lancamento.abrirRitmo}>Abrir no Ritmo</button>}</>;
    }
  } else if (reg?.desfeito) {
    texto = "Lançamento desfeito: não está no Ritmo.";
    botao = <button className="botao" disabled={ocupado} onClick={lancar}>Lançar no Ritmo</button>;
  } else if (!lancamento || lancamento.livro === null) {
    texto = "Esperando o Ritmo abrir para conferir o lançamento…";
  } else if (recusa) {
    texto = `Não lancei: ${recusa}.${vaiPor}`;
    // já lançado à mão (o Ritmo achou): o botão é para quem tem certeza de que é outro vídeo
    botao = <button className="botao" disabled={ocupado} onClick={lancar}>{/à mão/.test(recusa) ? "Lançar mesmo assim" : "Tentar de novo"}</button>;
  } else if (prop.semAuto) {
    texto = `${prop.semAuto[0].toUpperCase()}${prop.semAuto.slice(1)}.${vaiPor}`;
    botao = prop.cliente ? <button className="botao" disabled={ocupado} onClick={lancar}>Lançar mesmo assim</button> : null;
  } else if (Date.parse(v.aprovado) < Date.parse(LIGADO_EM)) {
    texto = "Aprovado antes de o lançamento automático existir. Se você já lançou à mão, não precisa fazer nada.";
    botao = <button className="botao" disabled={ocupado} onClick={lancar}>Lançar no Ritmo</button>;
  } else if (prop.cliente && prop.cliente !== "avulso" && lancamento?.valoresOk !== true) {
    texto = lancamento?.valoresOk === false ? "Não consegui ler os valores anotados na nuvem: espero para não lançar com o valor errado." : "Conferindo os valores anotados antes de lançar…";
  } else texto = `Lançando no Ritmo…${vaiPor}`;
  return (
    <li className="rv-linha rv-aprovado">
      <span className={`rv-ok${reg && !reg.desfeito && !reg.sumiu && !jaLancado ? "" : " espera"}`} aria-hidden="true">{jaLancado ? Icone.atualizar : Icone.ok}</span>
      <span className="rv-nome"><b>{nomeUnico(v)}</b>
        <span className="suave rv-sub solto">{texto}{pilula && <> <span className="rv-fora">{pilula}</span></>}</span>
        {aviso && <span className="rv-erro" role="status">{aviso}</span>}
        {erro && <span className="rv-erro" role="alert">{erro}</span>}
        {botao && <span className="rv-acoes">{botao}</span>}</span>
    </li>
  );
}

// O aviso de baixo depois de mandar os ajustes ao Jota. No Mac, com o tempo de desfazer contando (o Desfazer volta ao
// editor escondido, que é quem fala com o Studio de revisão); no celular, só o aviso.
function AvisoEnvio({ aviso, podeDesfazer, aoDesfazer, aoFechar }) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 250); return () => clearInterval(t); }, []);
  const resta = aviso.ate ? Math.ceil((aviso.ate - agora) / 1000) : 0;
  const fim = aviso.ate ? aviso.ate + 4000 : aviso.em + 6000; // some sozinho
  useEffect(() => { if (agora > fim) aoFechar(); }, [agora, fim, aoFechar]);
  const desfaz = podeDesfazer && resta > 0;
  return (
    <div className="rv-aviso" role="status">
      <span>{aviso.texto}</span>
      {desfaz && <span className="rv-aviso-seg">{resta} s</span>}
      {desfaz && <button className="botao" onClick={aoDesfazer}>Desfazer</button>}
    </div>
  );
}

const PASSOS = ["Enviado ao Jota", "Em ajuste", "Renderizando"];
function Etapas({ passo, nome, passos = PASSOS }) {
  return (
    <span className="rv-etapas" aria-label={`Etapa: ${nome}`}>
      {passos.map((p, i) => (
        <React.Fragment key={p}>
          {i > 0 && <span className="rv-traco" aria-hidden="true" />}
          <span className={`rv-etapa${i < passo ? " feita" : i === passo ? " agora" : ""}`}><i aria-hidden="true" />{i === passo ? nome : ""}</span>
        </React.Fragment>
      ))}
    </span>
  );
}
// o que dizer em cada etapa do card apagado
function textoDaEtapa(x) {
  if (x.etapa === "aprovacao") return { nome: "Aprovação enviada", estado: x.celular ? "o Mac recebe em até um minuto" : "o Mac recebeu; o Jota vai exportar", passos: ["Aprovação enviada"] };
  if (x.etapa === "enviado") return { nome: "Enviado ao Jota", estado: x.celular ? "o Mac recebe em até um minuto" : "agora há pouco; o Jota ainda não pegou" };
  if (x.etapa === "fila") return { nome: "Esperando a vez", estado: "o Jota recebeu; outro ajuste está rodando" };
  if (x.etapa === "render") {
    const falta = /falta ~\d+ min/.exec(x.linha ?? "")?.[0];
    return { nome: "Renderizando", estado: [Number.isFinite(x.pct) ? `${Math.round(x.pct)}%` : "preparando", falta].filter(Boolean).join(" · ") };
  }
  return { nome: "Em ajuste", estado: "o Jota está ajustando" };
}

export default function Revisao({ d, r, celular, largo = false, acordado, ativa, aoEditor, vagaNaBarra, lancamento, abrirVideo = null, vagaFaixa = null, vagaCel = null }) {
  const { lista, capas } = r;
  const [vista, setVista] = useState("agora"); // agora | todos
  const [verTodosAprov, setVerTodosAprov] = useState(false); // Mac novo: "Aprovados hoje" mostra 3 e abre o resto
  const [video, setVideo] = useState(null); // slug do vídeo aberto no editor (só no Mac)
  // no celular: o vídeo aberto na tela de revisão (cópia leve da nuvem). O voltar do Android fecha a tela.
  const [noCelular, setNoCelular] = useState(null);
  const abrirNoCelular = useCallback((slug) => { try { window.history.pushState({ videoDaRevisao: 1 }, ""); } catch { /* ok */ } setNoCelular(slug); }, []);
  const fecharNoCelular = useCallback(() => { setNoCelular(null); try { if (window.history.state?.videoDaRevisao) window.history.back(); } catch { /* ok */ } }, []);
  // (só fecha quando o histórico saiu do vídeo: a tela de escrever é um passo a mais dentro dele)
  useEffect(() => { const voltou = () => { if (!window.history.state?.videoDaRevisao) setNoCelular(null); }; window.addEventListener("popstate", voltou); return () => window.removeEventListener("popstate", voltou); }, []);
  useEffect(() => { if (!celular && noCelular) fecharNoCelular(); }, [celular, noCelular, fecharNoCelular]); // a janela alargou: essa tela é só do celular
  // tocou num aviso de um vídeo (pronto para revisar, o Mac recebeu): no celular, abre a tela daquele vídeo
  useEffect(() => { if (abrirVideo?.slug && celular && noCelular !== abrirVideo.slug) abrirNoCelular(abrirVideo.slug); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [abrirVideo]);
  // tocou num aviso de um vídeo que a lista do aparelho ainda não tem: espera a lista chegar (até 12 s) e desiste com aviso
  const [chegando, setChegando] = useState(false);
  const esperaVideo = celular && !!noCelular && !(lista?.videos ?? []).some((x) => x.slug === noCelular);
  useEffect(() => {
    if (!esperaVideo) return undefined;
    const t = setTimeout(() => { setChegando(true); fecharNoCelular(); }, 12000);
    return () => clearTimeout(t);
  }, [esperaVideo, fecharNoCelular]);
  useEffect(() => { if (!chegando) return undefined; const t = setTimeout(() => setChegando(false), 15000); return () => clearTimeout(t); }, [chegando]);
  const [jaAbriu, setJaAbriu] = useState(false); // a aba já foi aberta alguma vez (só então o editor do Mac é procurado)
  useEffect(() => { if (ativa) setJaAbriu(true); }, [ativa]);
  const mac = useEditorDoMac(!celular && jaAbriu && ativa);
  const querAbrir = useRef(null);

  // "Com o Jota" (06/12/2026): o vídeo que acabou de ir ao Jota fica marcado NESTE aparelho até ele voltar
  const [enviados, setEnviados] = useState(lerEnviados);
  const reler = useCallback(() => setEnviados(lerEnviados()), []);
  // mandou pelo celular: a tela fecha e o vídeo fica apagado até voltar (o Mac aplica o envio em até um minuto)
  const vCelRef = useRef(null);
  // (revisão de 06/12) a tela do vídeo fecha ao mandar: o que o Mac CONFIRMOU sai do rascunho daqui mesmo, sem esperar o
  // Joel reabrir (a resposta só fica na nuvem por um tempo). Recusa e demora continuam só com a tela aberta, que avisa.
  const revisoesMac = d.mac?.revisoes ?? null;
  useEffect(() => { if (anotarRespostas(revisoesMac)) reler(); }, [revisoesMac, reler]); // a resposta do Mac fica na marca
  const respostas = useMemo(() => respostasDoMac(revisoesMac, enviados), [revisoesMac, enviados]);
  useEffect(() => {
    if (!celular || !Object.keys(respostas).length) return;
    const soOk = Object.fromEntries(Object.entries(respostas).filter(([, x]) => x?.ok === true));
    try {
      const chaves = [];
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith("studio-revisao-rascunho:")) chaves.push(k); }
      for (const k of chaves) {
        if (noCelular && k === `studio-revisao-rascunho:${noCelular}`) continue; // a tela aberta cuida do dela
        const r = JSON.parse(localStorage.getItem(k) ?? "null");
        if (!r || !Array.isArray(r.pendentes) || !r.pendentes.length) continue;
        const { rasc: n, avisos } = comRespostas(r, soOk, 0);
        if (avisos.length) localStorage.setItem(k, JSON.stringify(n));
      }
    } catch { /* sem lugar ou rascunho estranho: fica para a tela do vídeo */ }
  }, [celular, respostas, noCelular]);
  const mandadoNoCelular = useCallback((id, tipo = "mandar") => {
    const v = vCelRef.current;
    if (!v) return;
    const nome = detalhe(v).split(" · ")[0] || nomeUnico(v);
    marcarEnviado(v.slug, { desde: v.desde ?? null, id, origem: "cel", nome, tipo });
    reler();
    fecharNoCelular();
    setAvisoEnvio({ texto: tipo === "aprovar" ? `Aprovação do ${nome} enviada. O Mac recebe em até um minuto e o Jota exporta.` : `Ajustes do ${nome} enviados ao Jota. O Mac recebe em até um minuto.`, em: Date.now() });
  }, [reler, fecharNoCelular]);
  const [agoraT, setAgoraT] = useState(() => Date.now()); // a marca vence sozinha (6 h): o relógio refaz a conta
  useEffect(() => {
    const t = setInterval(() => setAgoraT(Date.now()), 60000);
    const st = (e) => { if (e.key === CHAVE_ENVIADOS) reler(); }; // outra aba deste aparelho mandou
    window.addEventListener("storage", st);
    return () => { clearInterval(t); window.removeEventListener("storage", st); };
  }, [reler]);
  const [avisoEnvio, setAvisoEnvio] = useState(null); // { texto, em, id?, ate? } o aviso de baixo depois de mandar
  const fecharAviso = useCallback(() => setAvisoEnvio(null), []);
  const [saindo, setSaindo] = useState(null); // { slug, id, ate } o editor que fechou fica escondido até o pedido sair
  // plano B: o editor escondido não avisou que o pedido saiu (fechou, travou): solta depois do tempo de desfazer
  useEffect(() => {
    if (!saindo) return undefined;
    const t = setTimeout(() => setSaindo(null), Math.max(0, (saindo.ate || Date.now()) - Date.now()) + 20000);
    return () => clearTimeout(t);
  }, [saindo]);

  const [filtro, setFiltro] = useState(filtroGuardado); // "" = todas as agências
  const filtrar = (ag) => { setFiltro(ag); try { ag ? localStorage.setItem(CHAVE_FILTRO, ag) : localStorage.removeItem(CHAVE_FILTRO); } catch { /* sem lugar para guardar: vale só agora */ } };
  const de = DE_QUEM[filtro] ?? "";
  const divididos = useMemo(() => dividir(lista, { enviados, revisoes: d.mac?.revisoes ?? null, render: d.mac?.render ?? null, agora: new Date(agoraT) }), [lista, enviados, d.mac, agoraT]);
  const revisar = useMemo(() => soDaAgencia(divididos.revisar, filtro), [divididos, filtro]);
  const comJota = useMemo(() => divididos.comJota.filter((x) => !filtro || soDaAgencia([x.v], filtro).length), [divididos, filtro]);
  // interruptor do celular (09/12/2026): só o app grava a linha; a ponte só lê. Linha ausente = todos ligados (como antes)
  const chave = useMemo(() => chaveDe(r.celular), [r.celular]);
  const [cel, setCel] = useState({ gravando: false, erro: null, confirmar: false });
  useTravaRecarregar(cel.gravando, "a cópia do celular está gravando", true);
  const { gravouCelular } = r;
  const mudarCel = useCallback(async (acao, slug = null) => {
    setCel({ gravando: true, erro: null, confirmar: false });
    const emRevisao = [...divididos.revisar.map((v) => v.slug), ...divididos.comJota.map((x) => x.v.slug)];
    try { gravouCelular(await mudarCelular((valor) => mudarChave(valor, acao, { slug, emRevisao }))); setCel({ gravando: false, erro: null, confirmar: false }); }
    catch (e) { setCel({ gravando: false, erro: e?.message || "não consegui gravar", confirmar: false }); }
  }, [divididos, gravouCelular]);
  const fecharConfirma = useCallback(() => setCel((c) => ({ ...c, confirmar: false })), []);
  const edicao = useMemo(() => soDaAgencia(emEdicao(lista), filtro), [lista, filtro]);
  const aprovados = useMemo(() => soDaAgencia(aprovadosHoje(lista), filtro), [lista, filtro]);
  const meses = useMemo(() => (vista === "todos" ? porMes(lista).map((g) => ({ ...g, videos: soDaAgencia(g.videos, filtro) })).filter((g) => g.videos.length) : []), [lista, vista, filtro]);
  const total = useMemo(() => soDaAgencia(lista?.videos, filtro).length, [lista, filtro]);

  // depois do "Permitir" do Chrome, abre o vídeo que ele tinha pedido
  useEffect(() => { if (mac.fase === "pronto" && querAbrir.current) { setVideo(querAbrir.current); querAbrir.current = null; } }, [mac.fase]);

  // o editor mora em outro endereço e não enxerga o tema do app: vai no endereço (pedido do Joel: nada de editor
  // escuro com o app no claro). Trocar o tema com um vídeo aberto reabre o editor já na cor certa.
  const [escuro, setEscuro] = useState(() => document.documentElement.classList.contains("escuro"));
  useEffect(() => {
    const o = new MutationObserver(() => setEscuro(document.documentElement.classList.contains("escuro")));
    o.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => o.disconnect();
  }, []);
  // no celular não há endereço do Mac (o Tailscale saiu): o toque abre a tela do vídeo do próprio app (abrirNoCelular)
  const endereco = (slug) => (celular ? "#" : `${NO_MAC}?video=${encodeURIComponent(slug)}&tema=${escuro ? "escuro" : "claro"}`);
  const abrir = (e, slug) => {
    if (celular || e.metaKey || e.ctrlKey) return; // celular (Tailscale) e Cmd+clique: o link abre numa aba nova
    if (mac.fase === "pronto") { e.preventDefault(); setVideo(slug); }
    else if (mac.fase === "pedir") { e.preventDefault(); querAbrir.current = slug; mac.pedir(); }
    // negado, desligado ou ainda vendo: o link abre numa janela
  };

  // ---------- o editor aberto dentro da aba (Mac) ----------
  const aberto = !celular && video && mac.fase === "pronto" ? (lista?.videos ?? []).find((v) => v.slug === video) ?? { slug: video } : null;
  const temEditor = !!aberto;
  // abriu outro vídeo enquanto o anterior saía: o quadro do anterior fecha (o pedido segue no Mac; só não dá mais para desfazer)
  useEffect(() => { if (aberto && saindo && aberto.slug !== saindo.slug) setSaindo(null); }, [aberto, saindo]);
  const slugQuadro = aberto?.slug ?? (!celular ? saindo?.slug : null) ?? null;
  // editor aberto (Mac) ou vídeo aberto (celular): a casca encolhe a barra de cima; no celular some também a de baixo
  // (celular: só quando o vídeo já está na lista; antes disso a lista comum aparece COM as barras e um aviso)
  const vCel = celular && noCelular ? (lista?.videos ?? []).find((x) => x.slug === noCelular) ?? null : null;
  vCelRef.current = vCel;
  const telaCheia = temEditor || !!vCel;
  useEffect(() => { aoEditor?.(telaCheia); return () => aoEditor?.(false); }, [telaCheia, aoEditor]);
  // o editor conta o modo (Edição/Cor) e o "tudo salvo"; daqui vai a troca de modo
  const quadro = useRef(null);
  const [ed, setEd] = useState({ modo: "edicao", salvo: "", tipo: "", acoes: null });
  useEffect(() => {
    if (!temEditor) return;
    setEd({ modo: "edicao", salvo: "", tipo: "", acoes: null });
    try { quadro.current?.contentWindow?.postMessage({ para: "studio-revisao", pedir: "estado" }, ORIGEM_DO_EDITOR); } catch { /* ainda abrindo: o onLoad pede */ }
  }, [temEditor, video]);
  const abertoRef = useRef(null);
  abertoRef.current = aberto;
  useEffect(() => {
    if (!slugQuadro) return undefined;
    const ouvir = (ev) => {
      if (ev.origin !== ORIGEM_DO_EDITOR || ev.data?.de !== "studio-revisao") return;
      const dd = ev.data;
      // "Com o Jota" (06/12/2026): mandou os ajustes → o vídeo fecha, fica apagado na lista e o aviso dá para desfazer
      if (dd.enviado && typeof dd.enviado.id === "string") {
        const v = abertoRef.current;
        if (!v) return;
        const ate = Date.parse(dd.enviado.soltar) || Date.now() + 10000;
        const nome = detalhe(v).split(" · ")[0] || nomeUnico(v);
        marcarEnviado(v.slug, { desde: v.desde ?? null, id: dd.enviado.id, origem: "mac", nome });
        reler();
        setSaindo({ slug: v.slug, id: dd.enviado.id, ate, escuro: document.documentElement.classList.contains("escuro") });
        setVideo(null);
        setAvisoEnvio({ texto: `Ajustes do ${nome} enviados ao Jota. Ele fica apagado na lista até voltar.`, em: Date.now(), id: dd.enviado.id, ate });
        return;
      }
      if (typeof dd.desfeito === "string") {
        // a marca sai pelo id (o "desfeito" pode chegar depois de o quadro ter sido solto)
        for (const [slug, m] of Object.entries(lerEnviados())) if (m?.id === dd.desfeito) tirarEnviado(slug);
        reler();
        setSaindo((s) => (s?.id === dd.desfeito ? null : s));
        setAvisoEnvio((a) => (a?.id === dd.desfeito ? { texto: "Desfeito: nada foi para o Jota.", em: Date.now() } : a));
        return;
      }
      if (typeof dd.solto === "string") { setSaindo((s) => (s?.id === dd.solto ? null : s)); return; }
      // 11/12/2026: o editor nunca mostra a página inicial do 3200 aqui dentro (o "studio velho" que aparecia do nada,
      // minutos depois de aprovar). Aprovou e o Jota recebeu, ou a inicial abriu no quadro: volta para a Lista com um aviso.
      if (dd.inicio === true || typeof dd.aprovado === "string") {
        const v = abertoRef.current;
        if (!v) return;
        if (typeof dd.aprovado === "string" && dd.inicio !== true && dd.aprovado !== v.slug) return;
        const nome = detalhe(v).split(" · ")[0] || nomeUnico(v);
        setVideo(null);
        reler();
        setAvisoEnvio({ texto: typeof dd.aprovado === "string" ? `${nome} aprovado: saiu de “Para revisar”.` : "O editor voltou para o começo dele; voltei para a Lista.", em: Date.now() });
        return;
      }
      if (!abertoRef.current) return;
      // Studio novo: o editor conta também como estão os botões de mandar e aprovar (a barra de cima desenha os dois)
      const ac = EDITOR_NOVO && dd.acoes && typeof dd.acoes === "object" ? dd.acoes : null;
      const acoes = ac ? {
        gerar: { mostra: !!ac.gerar?.mostra, desliga: !!ac.gerar?.desliga, n: Math.max(0, Number(ac.gerar?.n) || 0) },
        aprovar: { mostra: !!ac.aprovar?.mostra, desliga: !!ac.aprovar?.desliga, dica: String(ac.aprovar?.dica ?? "").slice(0, 120) },
      } : null;
      setEd({ modo: dd.modo === "cor" ? "cor" : "edicao", salvo: String(dd.salvo ?? "").slice(0, 60), tipo: String(dd.tipo ?? ""), acoes });
    };
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, [slugQuadro, reler]);
  const falar = (recado) => { try { quadro.current?.contentWindow?.postMessage({ para: "studio-revisao", ...recado }, ORIGEM_DO_EDITOR); } catch { /* o quadro ainda não abriu */ } };
  const desfazerEnvio = () => { if (saindo?.id && avisoEnvio?.id === saindo.id) falar({ desfazer: saindo.id }); };
  // o quadro do editor: aberto, ou escondido enquanto o pedido que acabou de sair ainda pode ser desfeito. A raiz e o
  // lugar dele não mudam entre os dois, para o React não recarregar a página do editor.
  // (revisão de 06/12) trocar o tema durante a contagem não pode recarregar o editor escondido (perderia o Desfazer)
  const temaQuadro = !aberto && saindo ? saindo.escuro : escuro;
  const quadroEl = slugQuadro ? (
    <iframe ref={quadro} key={`${slugQuadro}:${temaQuadro}`} className="quadro-revisao" hidden={!aberto} title={`Editor de ${aberto ? nomeUnico(aberto) : "vídeo"}`} src={`${NO_MAC}?video=${encodeURIComponent(slugQuadro)}&tema=${temaQuadro ? "escuro" : "claro"}${EDITOR_NOVO ? "&novo=1" : ""}`}
      onLoad={() => { falar({ pedir: "estado" }); if (EDITOR_NOVO) falar({ barraAcoes: true }); }} allow="fullscreen; autoplay; clipboard-write; local-network-access" />
  ) : null;
  const avisoBaixo = avisoEnvio ? <AvisoEnvio key={avisoEnvio.em} aviso={avisoEnvio} podeDesfazer={!celular && !!saindo && saindo.id === avisoEnvio.id} aoDesfazer={desfazerEnvio} aoFechar={fecharAviso} /> : null;
  const raiz = (conteudo) => (
    <div className={aberto ? "rv-editor" : "rv-raiz"}>
      <React.Fragment key="conteudo">{conteudo}</React.Fragment>
      {quadroEl}
    </div>
  );
  if (aberto) {
    const e = estaParaRevisar(aberto) ? etiqueta(aberto) : null;
    const barra = (
      <>
        <span className="risco" aria-hidden="true" />
        <button className="botao" onClick={() => setVideo(null)}>{Icone.voltar}Lista</button>
        <Bolinha ag={agenciaDe(aberto)} />
        <span className="be-nome"><b>{nomeUnico(aberto)}</b><span className="suave">{detalhe(aberto)}</span></span>
        {e && <span className={`etiqueta tom-${e.tom}`}>{e.texto}</span>}
        <span className="be-dir">
          {(COR_NO_TOPO || ed.modo === "cor") && <span className="pilula" role="tablist" aria-label="Modo do editor">
            {[["edicao", "Edição"], ["cor", "Cor"]].map(([m, nome]) => (
              <button key={m} role="tab" aria-selected={ed.modo === m} className={ed.modo === m ? "ativa" : ""} onClick={() => falar({ modo: m })}>{nome}</button>
            ))}
          </span>}
          {ed.salvo && <span className={`be-salvo${ed.tipo === "erro" ? " erro" : ""}`} role="status"><span className={`ponto ${ed.tipo === "erro" ? "vermelho" : ed.tipo === "gravando" ? "cinza" : "verde"}`} aria-hidden="true" />{ed.salvo}</span>}
          {/* os mesmos botões do editor, só que aqui em cima: o clique vai para o editor, que faz o de sempre
              ("Mandar" abre a gaveta de conferir o pedido; quem manda de verdade é o botão dela) */}
          {ed.acoes?.gerar.mostra && <button className="botao be-acao" disabled={ed.acoes.gerar.desliga} onClick={() => falar({ clicar: "gerar" })}>
            {ed.acoes.gerar.n ? `Mandar ${ed.acoes.gerar.n} ${ed.acoes.gerar.n > 1 ? "ajustes" : "ajuste"} ao Jota` : "Mandar ao Jota"}</button>}
          {ed.acoes?.aprovar.mostra && <button className={`botao be-acao escuro${ed.acoes.aprovar.desliga ? "" : " pronto"}`} disabled={ed.acoes.aprovar.desliga} title={ed.acoes.aprovar.dica || undefined} onClick={() => falar({ clicar: "aprovar" })}>Aprovar</button>}
          <a className="botao so-icone leve" href={endereco(aberto.slug)} target="_blank" rel="noreferrer" aria-label="Abrir o editor numa janela" title="Abrir numa janela">{Icone.abrir}</a>
        </span>
      </>
    );
    return raiz(vagaNaBarra ? createPortal(barra, vagaNaBarra) : <div className="rv-editor-topo">{barra}</div>);
  }

  // ---------- o vídeo aberto no celular ----------
  if (vCel) return <TelaDoVideo key={vCel.slug} v={vCel} det={r.detalhe?.[vCel.slug] ?? null} enviados={respostas} fresco={r.ok === true} aoFechar={fecharNoCelular} aoMandado={mandadoNoCelular} largo={largo} capa={capas?.[vCel.slug] ?? null} />;

  // ---------- avisos ----------
  const avisos = (
    <>
      {esperaVideo && <p className="faixa neutro" role="status"><span>O vídeo ainda está chegando… abre assim que a lista atualizar.</span></p>}
      {chegando && <p className="faixa neutro" role="status"><span>Esse vídeo ainda não chegou à lista. Puxe de novo daqui a pouco e toque nele.</span></p>}
      {r.ok === false && <p className="faixa neutro"><span>Não consegui atualizar a lista agora{lista?.atualizado ? `: esta é a das ${horaCurta(lista.atualizado)}` : ""}.</span><button className="botao" onClick={r.atualizar} disabled={r.lendo}>{r.lendo ? "Lendo…" : "Tentar de novo"}</button></p>}
      {r.ok !== false && d.filaOk === true && acordado === false && <p className="faixa neutro"><span>O Mac está desligado ou dormindo. A lista é a última que ele mandou{d.mac?.visto ? `, às ${horaCurta(d.mac.visto)}` : ""}.</span></p>}
      {r.ok !== false && acordado === true && d.mac?.revisaoOcupada === true && <p className="faixa neutro" role="status"><span>O Mac está ocupado e o Studio de revisão demorou a responder. A lista pode estar atrasada{lista?.atualizado ? ` (é a das ${horaCurta(lista.atualizado)})` : ""}.</span></p>}
      {r.ok !== false && acordado === true && d.mac?.revisao === false && <p className="faixa neutro"><span>O Studio de revisão está desligado no Mac. A lista é a última que ele mandou{lista?.atualizado ? `, às ${horaCurta(lista.atualizado)}` : ""}, e o editor não abre até ele ligar.</span></p>}
      {!celular && mac.fase === "pedir" && <p className="faixa neutro"><span>Para o editor abrir aqui dentro, o Chrome pergunta uma vez se esta página pode falar com os programas deste Mac. Escolha <b>Permitir</b>.</span><button className="botao" onClick={mac.pedir}>Permitir agora</button></p>}
      {!celular && mac.fase === "perguntando" && <p className="faixa neutro" role="status"><span>O Chrome está perguntando se esta página pode falar com os programas deste Mac. Escolha <b>Permitir</b> na caixinha perto do endereço.</span></p>}
      {!celular && mac.fase === "negado" && <p className="faixa neutro"><span>O Chrome está bloqueando o editor aqui dentro, então "Revisar" abre numa janela. Para liberar: ícone à esquerda do endereço › "Acesso à rede local" › Permitir.</span><button className="botao" onClick={mac.conferir}>Tentar de novo</button></p>}
    </>
  );

  if (!lista) {
    return (
      <div className="rv">
        {r.ok === false
          ? <div className="carregando"><p className="aviso-erro">Não consegui ler a lista de vídeos.</p><button className="botao ouro" onClick={r.atualizar}>Tentar de novo</button></div>
          : <p className="suave carregando" role="status">Lendo a lista de vídeos…</p>}
      </div>
    );
  }

  // ---------- as linhas ----------
  const linhaRevisar = (v) => {
    const e = etiqueta(v), ag = agenciaDe(v), det = detalhe(v), qd = quando(v.desde);
    // a cópia leve do vídeo já está na nuvem, e em dia? (espelho `studio-revisao-detalhe-v1`, só leitura): celular verde
    // ou cinza (cinza também quando a cópia é de antes do último ajuste)
    const { pronta, dica } = estadoDaCopia(r.detalhe?.[v.slug]?.copia);
    const copia = <span className={`rv-copia${pronta ? " pronta" : ""}`} role="img" aria-label={dica} title={dica}>{Icone.celular}</span>;
    // interruptor do celular: no celular deitado (largo) nada muda; em pé e no Mac o cartão diz em que pé está a cópia
    const est = largo ? null : estadoNoCelular({ slug: v.slug, det: r.detalhe?.[v.slug], chave, macLigado: acordado !== false, andamento: r.andamento?.[v.slug], pedidoEm: r.celular?.todos === false ? r.celular?.videos?.[v.slug]?.em : null });
    const ligarEste = (ev) => { ev.preventDefault(); ev.stopPropagation(); mudarCel("este", v.slug); };
    const preparo = est && est.tipo !== "pronta" && est.tipo !== "sem"
      ? <span className="rv-cel-prep"><span className="rv-estado">{est.texto}</span>{est.tipo !== "mac" && <span className={`rv-barra-jota rv-cel-barra${est.pct === 0 ? " vazia" : ""}${est.tipo === "acabou" ? " acabou" : ""}`} aria-hidden="true"><span style={{ width: typeof est.pct === "number" ? `${est.pct}%` : "100%" }} /></span>}</span> : null;
    const rod = rodadaDeRevisao(v);
    const recusa = recusado(enviados[v.slug], v, d.mac?.revisoes); // o Mac não aplicou o envio do celular: volta com o motivo
    const etqs = <>{rod && <span className="etiqueta tom-rodada">↻ {rod}ª rodada</span>}<span className={`etiqueta tom-${e.tom}`}>{e.texto}</span>{v.notas > 0 && <span className="etiqueta tom-neutro">{v.notas === 1 ? "1 nota sua" : `${v.notas} notas suas`}</span>}{recusa && <span className="etiqueta tom-recusa" title={recusa}>o Mac não aplicou: {recusa}</span>}</>;
    if (celular && REVISAO_CEL_NOVA && !largo) {
      const dur = duracao(v, r.detalhe?.[v.slug]);
      const novo = Date.now() - (Date.parse(v.desde) || 0) < 15 * 60 * 1000;
      const sem = est?.tipo === "sem";
      const extras = rod || v.notas > 0 || recusa;
      const corpo = (
        <>
          <span className="cn-capa"><Capa src={capas[v.slug]} classe="alta" />
            {!sem && <span className="sn-play" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24">{PLAY_CHEIO}</svg></span>}
            {dur && <span className="sn-dur">{dur}</span>}
            {novo && !rod && <span className="cn-novo">novo</span>}</span>
          <span className="cn-rv-nome"><span className="rv-titulo"><Bolinha ag={ag} /><b>{nomeUnico(v)}</b>{!sem && copia}</span>
            {det && <span className="suave cn-rv-det">{det}</span>}
            <span className="cn-rv-sub">{e.texto}{qd ? ` · ${qd}` : ""}</span>
            {extras && <span className="rv-etqs">{rod && <span className="etiqueta tom-rodada">↻ {rod}ª rodada</span>}{v.notas > 0 && <span className="etiqueta tom-neutro">{v.notas === 1 ? "1 nota sua" : `${v.notas} notas suas`}</span>}{recusa && <span className="etiqueta tom-recusa" title={recusa}>o Mac não aplicou: {recusa}</span>}</span>}
            {preparo}
            {sem && <span className="cn-rv-sem"><span className="suave">{est.texto}</span><button className="botao tinta" onClick={ligarEste} disabled={cel.gravando}>{Icone.celular}Ligar só este</button></span>}
            {!sem && <span className="cn-rv-acao"><span className="botao tinta" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24">{PLAY_CHEIO}</svg>Revisar</span></span>}</span>
        </>
      );
      return (
        <li key={v.slug} className={novo && !rod ? "sn-brilha cn-rv-li" : "cn-rv-li"}>
          {sem ? <div className="cartao cn-rv-card">{corpo}</div>
            : <a className="cartao cn-rv-card" href={endereco(v.slug)} onClick={(ev) => { ev.preventDefault(); abrirNoCelular(v.slug); }} aria-label={`Revisar ${nomeUnico(v)}`}>{corpo}</a>}
        </li>
      );
    }
    if (celular && est?.tipo === "sem") {
      return (
        <li key={v.slug}>
          <div className="cartao rv-video-cel rv-cel-sem">
            <Capa src={capas[v.slug]} classe="grande" />
            <span className="rv-nome"><span className="rv-titulo"><Bolinha ag={ag} /><b>{nomeUnico(v)}</b></span>
              {det && <span className="suave rv-sub">{det}</span>}
              <span className="rv-cel-linha"><span className="suave">{est.texto}</span><button className="botao tinta" onClick={ligarEste} disabled={cel.gravando}>{Icone.celular}Ligar só este</button></span></span>
          </div>
        </li>
      );
    }
    if (celular) {
      return (
        <li key={v.slug}>
          <a className="cartao rv-video-cel" href={endereco(v.slug)} onClick={(ev) => { ev.preventDefault(); abrirNoCelular(v.slug); }}>
            <Capa src={capas[v.slug]} classe="grande" />
            <span className="rv-nome"><span className="rv-titulo"><Bolinha ag={ag} /><b>{nomeUnico(v)}</b>{copia}</span>
              {det && <span className="suave rv-sub">{det}</span>}
              <span className="rv-etqs">{etqs}<span className="fraco">{qd}</span></span>{preparo}</span>
          </a>
        </li>
      );
    }
    if (NOVO_MAC) {
      // Studio novo (etapa 2): capa com play e duração, chip da etapa, "entregue 22:41" e Revisar. O que acabou de
      // chegar (até 15 min) brilha em ouro.
      const dur = duracao(v, r.detalhe?.[v.slug]);
      const novo = Date.now() - (Date.parse(v.desde) || 0) < 15 * 60 * 1000;
      return (
        <li className={`cartao sn-rv${novo ? " sn-brilha" : ""}`} key={v.slug}>
          <a className="sn-capa" href={endereco(v.slug)} target="_blank" rel="noreferrer" onClick={(ev) => abrir(ev, v.slug)} aria-label={`Revisar ${nomeUnico(v)}`}>
            <Capa src={capas[v.slug]} classe="alta" />
            <span className="sn-play" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24">{PLAY_CHEIO}</svg></span>
            {dur && <span className="sn-dur">{dur}</span>}
          </a>
          <span className="rv-nome"><span className="rv-titulo"><Bolinha ag={ag} /><b title={nomeUnico(v)}>{nomeUnico(v)}</b>{copia}</span>
            {det && <span className="suave rv-sub">{det}</span>}
            <span className="rv-etqs">{novo && !rod && <span className="etiqueta tom-chegou">acabou de chegar</span>}{etqs}</span>
            {est?.tipo === "sem" && <span className="rv-cel-linha"><span className="suave">{est.texto}</span><button className="botao leve rv-cel-ligar" onClick={ligarEste} disabled={cel.gravando}>{Icone.celular}ligar no celular</button></span>}
            {preparo}
            <span className="rv-pe"><span className="fraco">{qd ? `${rod ? "voltou" : "entregue"} ${qd}` : ""}</span>
              <a className="botao tinta" href={endereco(v.slug)} target="_blank" rel="noreferrer" onClick={(ev) => abrir(ev, v.slug)}><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">{PLAY_CHEIO}</svg>Revisar</a></span></span>
        </li>
      );
    }
    return (
      <li className="cartao rv-cartao" key={v.slug}>
        <Capa src={capas[v.slug]} classe="alta" />
        <span className="rv-nome"><span className="rv-titulo"><Bolinha ag={ag} /><b title={nomeUnico(v)}>{nomeUnico(v)}</b>{copia}</span>
          {det && <span className="suave rv-sub duas">{det}</span>}
          <span className="rv-etqs">{etqs}</span>
          {est?.tipo === "sem" && <span className="rv-cel-linha"><span className="suave">{est.texto}</span><button className="botao leve rv-cel-ligar" onClick={ligarEste} disabled={cel.gravando}>{Icone.celular}ligar no celular</button></span>}
          {preparo}
          <span className="rv-pe"><span className="fraco">{qd ? `${rod ? "voltou" : "entregue"} ${qd}` : ""}</span>
            <a className="botao tinta" href={endereco(v.slug)} target="_blank" rel="noreferrer" onClick={(ev) => abrir(ev, v.slug)}>{Icone.tocar}Revisar</a></span></span>
      </li>
    );
  };
  // o card apagado: foi ao Jota e ainda não voltou (mockup aprovado em 06/12/2026)
  const linhaComJota = (x) => {
    const { v } = x, ag = agenciaDe(v), det = detalhe(v), t = textoDaEtapa(x);
    const barraRender = x.etapa === "render" && Number.isFinite(x.pct)
      ? <span className="rv-barra-jota" role="img" aria-label={`${Math.round(x.pct)}% renderizado`}><span style={{ width: `${x.pct}%` }} /></span> : null;
    const miolo = (
      <span className="rv-nome"><span className="rv-titulo"><Bolinha ag={ag} /><b title={nomeUnico(v)}>{nomeUnico(v)}</b></span>
        {det && <span className={`suave rv-sub${celular ? "" : " duas"}`}>{det}</span>}
        <Etapas passo={x.passo} nome={t.nome} passos={t.passos} />
        <span className="rv-estado">{t.estado}</span>
        {barraRender}
        {!celular && <span className="rv-pe"><span /><a className="botao leve rv-mesmo-assim" href={endereco(v.slug)} target="_blank" rel="noreferrer" onClick={(ev) => abrir(ev, v.slug)}>abrir mesmo assim</a></span>}</span>
    );
    if (NOVO_MAC && !celular) {
      // "Chegando para revisar" (etapa 2): cartão tracejado com o anel do quanto falta
      const frac = x.etapa === "render" && Number.isFinite(x.pct) ? x.pct / 100 : (x.passo + 0.5) / Math.max(1, t.passos?.length ?? PASSOS.length);
      const falta = /falta ~(\d+) min/.exec(x.linha ?? "")?.[1];
      const noAnel = falta ? `${falta} min` : x.etapa === "render" && Number.isFinite(x.pct) ? `${Math.round(x.pct)}%` : `${Math.min(x.passo + 1, t.passos?.length ?? PASSOS.length)}/${t.passos?.length ?? PASSOS.length}`;
      return (
        <li className={`sn-chega${x.etapa === "enviado" ? " chegou" : ""}`} key={v.slug}>
          <span className="sn-chega-miolo"><span className="rv-titulo"><Bolinha ag={ag} /><b title={nomeUnico(v)}>{nomeUnico(v)}</b></span>
            <span className="suave">{t.nome}{t.estado ? ` · ${t.estado}` : ""}</span>
            <a className="sn-mesmo-assim" href={endereco(v.slug)} target="_blank" rel="noreferrer" onClick={(ev) => abrir(ev, v.slug)}>abrir mesmo assim</a></span>
          <span className="sn-anel" style={{ "--p": `${Math.round(Math.max(0.04, Math.min(1, frac)) * 100)}%` }} role="img" aria-label={`${t.nome}: ${noAnel}`}><span>{noAnel}</span></span>
        </li>
      );
    }
    if (celular && REVISAO_CEL_NOVA && !largo) {
      // "Chegando para revisar" do celular (etapa 6): linha no poço, com o anel do quanto falta
      const frac = x.etapa === "render" && Number.isFinite(x.pct) ? x.pct / 100 : (x.passo + 0.5) / Math.max(1, t.passos?.length ?? PASSOS.length);
      const falta = /falta ~(\d+) min/.exec(x.linha ?? "")?.[1];
      const noAnel = falta ? `${falta} min` : x.etapa === "render" && Number.isFinite(x.pct) ? `${Math.round(x.pct)}%` : `${Math.min(x.passo + 1, t.passos?.length ?? PASSOS.length)}/${t.passos?.length ?? PASSOS.length}`;
      return (
        <li className={`cn-chega${x.etapa === "enviado" ? " chegou" : ""}`} key={v.slug}>
          <Bolinha ag={ag} />
          <span className="cn-chega-tx"><b title={nomeUnico(v)}>{nomeUnico(v)}</b><span className="suave">{t.nome}{t.estado ? ` · ${t.estado}` : ""}</span></span>
          <span className="sn-anel cn-anel" style={{ "--p": `${Math.round(Math.max(0.04, Math.min(1, frac)) * 100)}%` }} role="img" aria-label={`${t.nome}: ${noAnel}`}><span>{noAnel}</span></span>
        </li>
      );
    }
    return celular
      ? <li key={v.slug}><div className={`cartao rv-video-cel rv-foi${x.etapa === "enviado" ? " chegou" : ""}`}><Capa src={capas[v.slug]} classe="grande" />{miolo}</div></li>
      : <li className={`cartao rv-cartao rv-foi${x.etapa === "enviado" ? " chegou" : ""}`} key={v.slug}><Capa src={capas[v.slug]} classe="alta" />{miolo}</li>;
  };
  const linhaTodos = (v) => {
    const e = estadoCurto(v), det = detalhe(v);
    return (
      <li className="rv-linha" key={v.slug}>
        <Capa src={capas[v.slug]} classe="mini" />
        <span className="rv-nome"><span className="rv-titulo"><Bolinha ag={agenciaDe(v)} /><b>{nomeUnico(v)}</b></span>{det && <span className="suave rv-sub">{det}</span>}</span>
        <span className={`etiqueta tom-${e.tom}`}>{e.texto}</span>
        {celular
          ? (r.detalhe?.[v.slug]?.copia?.arq ? <button className="botao" onClick={() => abrirNoCelular(v.slug)}>Abrir</button> : null) // sem cópia leve na nuvem não há o que tocar no celular
          : <a className="botao" href={endereco(v.slug)} target="_blank" rel="noreferrer" onClick={(ev) => abrir(ev, v.slug)}>Abrir</a>}
      </li>
    );
  };

  const escolha = (
    <div className="rv-escolha">
      <div className="pilula" role="group" aria-label="O que mostrar">
        <button className={vista === "agora" ? "ativa" : ""} aria-pressed={vista === "agora"} onClick={() => setVista("agora")}>Agora<span className={`conta${vista === "agora" ? "" : " apagada"}`}>{revisar.length + edicao.length}</span></button>
        <button className={vista === "todos" ? "ativa" : ""} aria-pressed={vista === "todos"} onClick={() => setVista("todos")}>Todos os vídeos<span className={`conta${vista === "todos" ? "" : " apagada"}`}>{total}</span></button>
      </div>
      <div className="pilula rv-filtro" role="group" aria-label="Filtrar por agência">
        <button className={filtro ? "" : "ativa"} aria-pressed={!filtro} onClick={() => filtrar("")}>Todas</button>
        {Object.entries(AGENCIAS).map(([ag, a]) => (
          <button key={ag} className={filtro === ag ? "ativa" : ""} aria-pressed={filtro === ag} onClick={() => filtrar(filtro === ag ? "" : ag)}><Bolinha ag={ag} />{a.nome}</button>
        ))}
      </div>
      <button className="botao so-icone" onClick={r.atualizar} disabled={r.lendo} aria-label="Atualizar a lista"><span className={r.lendo ? "girando" : ""}>{Icone.atualizar}</span></button>
    </div>
  );

  const conta = contaNoCelular(divididos.revisar, r.detalhe);
  const faixaCel = !largo && divididos.revisar.length > 0 ? (
    <>
      <div className="rv-cel-faixa">
        <span className="rv-cel-ic" aria-hidden="true">{Icone.celular}</span>
        <span className="rv-cel-txt"><b>No celular: {conta.n} de {conta.m}</b><span>{chave.todos ? "todos os vídeos sobem sozinhos" : "só os vídeos que você ligar"}{celular ? "" : ". Aqui no Mac o editor abre direto, com ou sem isso."}</span></span>
        {chave.todos
          ? <button className="botao rv-cel-desligar" onClick={() => mudarCel("desligar")} disabled={cel.gravando}>Desligar</button>
          : <button className="botao ouro" onClick={() => setCel((c) => ({ ...c, confirmar: true, erro: null }))} disabled={cel.gravando}>Ligar todos</button>}
      </div>
      {cel.erro && <p className="faixa erro" role="alert"><span>Não consegui mudar o celular ({cel.erro}). Nada mudou.</span></p>}
      {cel.confirmar && <ConfirmarTodos celular={celular} falta={oQueFalta(divididos.revisar, r.detalhe)} aoLigar={() => mudarCel("todos")} aoFechar={fecharConfirma} />}
    </>
  ) : null;
  // Joel, 11/12/2026: no Mac a faixa vai para o topo, curta, ao lado das abas (vê sem rolar). O aviso de "Ligar todos" e
  // o erro abrem logo abaixo dela. Mesmos botões e a mesma gravação (mudarCel) da faixa de sempre.
  const faixaTopo = vagaCel && ativa && divididos.revisar.length > 0 ? createPortal(
    <div className="tn-cel">
      <div className="rv-cel-faixa tn-cel-faixa" title={chave.todos ? "Todos os vídeos sobem sozinhos para o celular" : "Só sobem para o celular os vídeos que você ligar. Aqui no Mac o editor abre direto, com ou sem isso."}>
        <span className="rv-cel-ic" aria-hidden="true">{Icone.celular}</span>
        <b>No celular: {conta.n} de {conta.m}</b>
        {chave.todos
          ? <button className="botao rv-cel-desligar" onClick={() => mudarCel("desligar")} disabled={cel.gravando}>Desligar</button>
          : <button className="botao ouro" onClick={() => setCel((c) => ({ ...c, confirmar: true, erro: null }))} disabled={cel.gravando}>Ligar todos</button>}
      </div>
      {(cel.erro || cel.confirmar) && (
        <div className="tn-cel-pop">
          {cel.erro && <p className="faixa erro" role="alert"><span>Não consegui mudar o celular ({cel.erro}). Nada mudou.</span></p>}
          {cel.confirmar && <ConfirmarTodos celular={false} falta={oQueFalta(divididos.revisar, r.detalhe)} aoLigar={() => mudarCel("todos")} aoFechar={fecharConfirma} />}
        </div>
      )}
    </div>, vagaCel) : null;
  const agora = (
    <>
      {faixaCel}
      <section className="rv-secao">
        <h2>Para revisar<span className="conta">{revisar.length}</span>{!celular && revisar.length > 1 && <span className="fraco rv-ordem">do mais novo para o mais antigo</span>}</h2>
        {revisar.length ? <ul className={celular ? "rv-cartoes" : "rv-grade"}>{revisar.map(linhaRevisar)}</ul> : <p className="vazio">Nada{de} esperando revisão agora.</p>}
        {comJota.length > 0 && <>
          <h3 className="rv-divisa">Com o Jota · {comJota.length}</h3>
          <ul className={celular ? "rv-cartoes" : "rv-grade"}>{comJota.map(linhaComJota)}</ul>
        </>}
      </section>
      {/* "Em edição" saiu daqui (04/12/2026): o que o Jota está fazendo fica na coluna dele, à esquerda */}
    </>
  );
  const todos = !meses.length && filtro ? <p className="vazio">Nenhum vídeo{de} na lista.</p> : meses.map((g) => (
    <section className="cartao rv-bloco" key={g.mes}>
      <h2>{g.mes}<span className="conta apagada">{g.videos.length}</span></h2>
      <ul>{g.videos.map(linhaTodos)}</ul>
    </section>
  ));
  // quanto entrou no Ritmo hoje por aqui (só soma o que o livro do Ritmo confirma como lançado HOJE; desfeito não conta)
  const hojeNoRitmo = totalDeHoje({ livro: lancamento?.livro, pronto: lancamento?.pronto, aprovados, agencia: filtro || null });
  const { total: lancadoHoje, fora: lancadosFora } = hojeNoRitmo;
  // sem o livro do Ritmo lido nesta abertura, nunca mostra um número (seria errado): diz que está conferindo
  const totalHoje = hojeNoRitmo.estado === "conferindo" ? (aprovados.length > 0 && <span className="rv-total suave" title="Ainda não li o livro do Ritmo">conferindo…</span>)
    : hojeNoRitmo.estado === "valor" && <span className="rv-total">{lancadoHoje.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>;
  // lançado hoje e depois reaberto para ajuste: está no total (o Ritmo tem), mas não na lista de aprovados
  const notaFora = lancadosFora.length > 0 && (
    <p className="suave rv-fora">{`Inclui ${lancadosFora.length === 1 ? "1 vídeo lançado hoje que voltou" : `${lancadosFora.length} vídeos lançados hoje que voltaram`} para ajuste (${lancadosFora.reduce((t, x) => t + x.valor, 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}); não lança de novo.`}</p>
  );
  const porAgencia = filtro ? [] : Object.keys(AGENCIAS).map((ag) => ({ ag, n: soDaAgencia(divididos.revisar, ag).length })).filter((x) => x.n > 0);
  const aprovadosBloco = (
    <section className="cartao rv-bloco">
      <h2>Aprovados hoje{aprovados.length > 0 && <span className="conta apagada">{aprovados.length}</span>}{totalHoje}</h2>{notaFora}
      {aprovados.length ? (
        <ul>{aprovados.map((v) => <Aprovado key={v.slug} v={v} lancamento={lancamento} />)}</ul>
      ) : <p className="vazio">Nenhum vídeo{de} aprovado hoje ainda.</p>}
    </section>
  );

  if (celular && REVISAO_CEL_NOVA && !largo) {
    const listaAprov = aprovADobrar(aprovados, lancamento, APROVADOS_CEL, verTodosAprov); const dobrados = aprovados.length - aprovADobrar(aprovados, lancamento, APROVADOS_CEL, false).length;
    return (
      <div className="rv cn-rv">
        {avisos}
        <div className="cn-rv-cab">
          {vista === "agora"
            ? <><h1 className="wm">Para você revisar</h1><span className="sn-conta">{revisar.length}</span></>
            : <><h1 className="wm">Todos os vídeos</h1><span className="sn-conta neutra">{total}</span></>}
          <span className="vao" />
          <button className="cn-rv-b" onClick={() => setVista(vista === "agora" ? "todos" : "agora")} aria-pressed={vista === "todos"} aria-label={vista === "agora" ? "Ver todos os vídeos" : "Ver só o de agora"}>{IconeT(vista === "agora" ? "lista" : "revisao", 20)}</button>
          <button className="cn-rv-b" onClick={r.atualizar} disabled={r.lendo} aria-label="Atualizar a lista"><span className={r.lendo ? "girando" : ""}>{IconeT("atualizar", 20)}</span></button>
        </div>
        {/* filtro por agência (guardado no aparelho, pedido de 04/12): logo abaixo do título e só quando serve para algo
            (há filtro ligado, a vista é "Todos" ou há vídeos de 2+ agências para revisar). Sem isso ele sumia para o pé
            da tela, esticado (correção de 11/12/2026, print do Joel) */}
        {(filtro || vista === "todos" || porAgencia.length > 1) && <div className="pilula rv-filtro cn-rv-filtro" role="group" aria-label="Filtrar por agência">
          <button className={filtro ? "" : "ativa"} aria-pressed={!filtro} onClick={() => filtrar("")}>Todas</button>
          {Object.entries(AGENCIAS).map(([ag, a]) => (
            <button key={ag} className={filtro === ag ? "ativa" : ""} aria-pressed={filtro === ag} onClick={() => filtrar(filtro === ag ? "" : ag)}><Bolinha ag={ag} />{a.nome}</button>
          ))}
        </div>}
        {vista === "agora" ? (
          <>
            {/* Joel, 11/12: a faixa "No celular" fica em cima, logo abaixo dos chips, e rola junto com a lista */}
            {faixaCel}
            {revisar.length ? <ul className="cn-rv-grade">{revisar.map(linhaRevisar)}</ul> : <p className="vazio">Nada{de} esperando revisão agora.</p>}
            <section className="cartao sn-aprov cn-aprov">
              <h2><span className="wm">Aprovados hoje</span>{aprovados.length > 0 && <span className="conta apagada">{aprovados.length}</span>}{totalHoje}</h2>{notaFora}
              {aprovados.length ? <ul>{listaAprov.map((v) => <Aprovado key={v.slug} v={v} lancamento={lancamento} />)}</ul> : <p className="vazio">Nenhum vídeo{de} aprovado hoje ainda.</p>}
              {dobrados > 0 && (
                <button className="sn-ver-todos" onClick={() => setVerTodosAprov((x) => !x)} aria-expanded={verTodosAprov}>
                  {verTodosAprov ? "Mostrar menos" : `+ ${dobrados} ${dobrados === 1 ? "aprovado" : "aprovados"} · ver todos`}</button>
              )}
            </section>
            {comJota.length > 0 && (
              <section className="cn-chegando" data-n={comJota.length >= 5 ? "5" : comJota.length >= 3 ? "3" : "1"} aria-label="Chegando para revisar">
                <h2 className="cn-chegando-tit"><AvatarRosto tam={22} />Chegando para revisar</h2>
                <ul>{comJota.map(linhaComJota)}</ul>
              </section>
            )}
          </>
        ) : todos}
        {avisoBaixo}
      </div>
    );
  }
  if (celular) {
    return (
      <div className="rv">
        {avisos}
        {escolha}
        {vista === "agora" ? <>{agora}{aprovadosBloco}</> : todos}
        {avisoBaixo}
      </div>
    );
  }
  if (NOVO_MAC) {
    const listaAprov = aprovADobrar(aprovados, lancamento, APROVADOS_A_VISTA, verTodosAprov); const dobrados = aprovados.length - aprovADobrar(aprovados, lancamento, APROVADOS_A_VISTA, false).length;
    return raiz(
      <div className="rv sn-revisao">
        <div className="sn-vaga-faixa" ref={vagaFaixa} />
        {faixaTopo}
        {avisos}
        <div className="sn-rv-cab">
          {vista === "agora"
            ? <><h1 className="wm">Para você revisar</h1><span className="sn-conta">{revisar.length}</span></>
            : <><h1 className="wm">Todos os vídeos</h1><span className="sn-conta neutra">{total}</span></>}
          <div className="sn-rv-ctl">
            <div className="pilula sn-filtro" role="group" aria-label="Filtrar por agência">
              <button className={filtro ? "" : "ativa"} aria-pressed={!filtro} onClick={() => filtrar("")}>Todas</button>
              {Object.entries(AGENCIAS).map(([ag, a]) => (
                <button key={ag} className={filtro === ag ? "ativa" : ""} aria-pressed={filtro === ag} onClick={() => filtrar(filtro === ag ? "" : ag)}><Bolinha ag={ag} />{a.nome}</button>
              ))}
            </div>
            <button className="botao sn-vista" onClick={() => setVista(vista === "agora" ? "todos" : "agora")} aria-pressed={vista === "todos"}>{IconeT(vista === "agora" ? "lista" : "revisao", 18)}{vista === "agora" ? "Todos os vídeos" : "Agora"}</button>
            {/* o atualizar do Mac foi para o topo, ao lado do sol (AtualizarAba na Casca) */}
          </div>
        </div>
        {vista === "agora" ? (
          <>
            {revisar.length ? <ul className="sn-rv-grade">{revisar.map(linhaRevisar)}</ul> : <p className="vazio sn-rv-vazio">Nada{de} esperando revisão agora.</p>}
            {comJota.length > 0 && (
              <section className="sn-chegando" data-n={comJota.length >= 5 ? "5" : comJota.length >= 3 ? "3" : "1"} aria-label="Chegando para revisar">
                <h2 className="sn-rotulo">Chegando para revisar<span className="sn-rotulo-dica">· o Jota ainda está terminando</span></h2>
                <ul>{comJota.map(linhaComJota)}</ul>
              </section>
            )}
            {vagaCel ? null : faixaCel}
            <section className="cartao sn-aprov">
              <h2><span className="wm">Aprovados hoje</span>{aprovados.length > 0 && <span className="conta apagada">{aprovados.length}</span>}{totalHoje}</h2>{notaFora}
              {aprovados.length ? <ul>{listaAprov.map((v) => <Aprovado key={v.slug} v={v} lancamento={lancamento} />)}</ul> : <p className="vazio">Nenhum vídeo{de} aprovado hoje ainda.</p>}
              {dobrados > 0 && (
                <button className="sn-ver-todos" onClick={() => setVerTodosAprov((x) => !x)} aria-expanded={verTodosAprov}>
                  {verTodosAprov ? "Mostrar menos" : `+ ${dobrados} ${dobrados === 1 ? "aprovado" : "aprovados"} · ver todos`}</button>
              )}
            </section>
          </>
        ) : todos}
        {avisoBaixo}
      </div>
    );
  }
  return raiz(
    <div className="rv">
      {avisos}
      <div className="rv-mesa">
        <div className="rv-esq">{escolha}{vista === "agora" ? agora : todos}</div>
        <aside className="rv-dir">{aprovadosBloco}
          {vista === "agora" && porAgencia.length > 1 && (
            <div className="rv-tijolos">{porAgencia.map((x) => <div key={x.ag} className={`rv-tijolo fundo-${x.ag}`}><b>{x.n}</b><span>{(DE_QUEM[x.ag] ?? ` de ${AGENCIAS[x.ag]?.nome ?? x.ag}`).trim()} para revisar</span></div>)}</div>
          )}</aside>
      </div>
      {avisoBaixo}
    </div>
  );
}
