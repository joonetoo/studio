import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { horaCurta } from "./demandas/logica.js";
import { agenciaDe, aprovadosHoje, detalhe, emEdicao, estaParaRevisar, estadoCurto, estadoDaCopia, etiqueta, nomeUnico, paraRevisar, porMes, quando, rendersAgora, soDaAgencia, textoRender } from "./revisao/logica.js";
import { LIGADO_EM, proposta, textoDoLivro } from "./revisao/lancamento.js";
import { SIGLAS } from "./casca-logica.js";
import { AGENCIAS } from "./demandas/logica.js";
import { Icone } from "./marca.jsx";
import TelaDoVideo from "./revisao/TelaDoVideo.jsx";

// Aba Studio de revisão (tela nova, jeito A aprovado pelo Joel em 04/12/2026): a lista dos vídeos para revisar com a
// capa de cada um, o que está em edição, os aprovados de hoje e um aviso pequeno de render. Igual no Mac e no celular.
// Tudo aqui é LEITURA do espelho que a ponte do Mac publica na nuvem (lista, capas e render): nada grava.
// "Revisar" abre o editor de vídeo. O motor dele é o programa do Studio de revisão que roda no Mac (porta 3200), que
// dentro do app veste a cara nova e o arranjo novo (classe "no-studio" lá: ver o fim do painel.css dele):
//   · no Mac, dentro da aba. A barra de cima do app vira uma só: abas, "← Lista", nome do vídeo, Edição/Cor e o
//     "tudo salvo". Esses dois últimos vêm do editor por recado entre as duas páginas (só com o endereço dele);
//   · no celular, sem o Mac por perto: a tela `revisao/TelaDoVideo.jsx` toca a cópia leve que a ponte pôs na nuvem e
//     manda conferir, notas, "mandar ao Jota" e "aprovar" por uma fila que a ponte do Mac aplica (sem Tailscale).
const NO_MAC = "http://localhost:3200/";
const ORIGEM_DO_EDITOR = "http://localhost:3200";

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
const CHAVE_FILTRO = "studio-revisao-agencia";
const filtroGuardado = () => { try { const f = localStorage.getItem(CHAVE_FILTRO); return AGENCIAS[f] ? f : ""; } catch { return ""; } };
const DE_QUEM = { wide: " da WIDE", wad: " da WAD", fabio: " do Fábio", avulso: " dos avulsos" };

const Bolinha = ({ ag }) => (ag ? <span className={`bolinha pequena ag-${ag}`} aria-hidden="true">{SIGLAS[ag] ?? ""}</span> : null);

function AvisoRender({ render, videos, celular }) {
  const rs = rendersAgora(render, videos);
  const espera = render?.espera || 0;
  if (!rs.length) {
    return celular
      ? <p className="rv-render-cel" role="status"><span className="ponto cinza" />Nenhum render agora</p>
      : <div className="cartao rv-render vazio" role="status"><span className="ponto cinza" /><span className="suave">Nenhum render agora</span></div>;
  }
  return (
    <div className={celular ? "rv-render-cel lista" : "cartao rv-render"} role="status">
      {rs.map((r) => (
        <div className="rv-rd" key={r.chave}>
          <div className="rv-rd-topo"><b>Renderizando · {r.nome}</b>{r.pct != null && <span className="rv-rd-pct">{Math.floor(r.pct)}%</span>}</div>
          <div className={`rv-barra${r.rapida ? " rapida" : ""}${r.pct == null ? " sem-pct" : ""}`} role="progressbar" aria-label={`Render de ${r.nome}`}
            aria-valuemin={0} aria-valuemax={100} {...(r.pct != null ? { "aria-valuenow": Math.floor(r.pct) } : {})}>
            <span style={{ width: `${r.pct == null ? 100 : Math.max(2, r.pct)}%` }} />
          </div>
          <span className="suave rv-rd-linha">{r.linha}</span>
        </div>
      ))}
      {espera > 0 && <span className="fraco rv-render-fila">+{espera} na fila</span>}
    </div>
  );
}

// Uma linha de "Aprovados hoje": o que entrou no Ritmo (com Desfazer) ou por que não entrou (com o botão de lançar).
function Aprovado({ v, lancamento }) {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const reg = lancamento?.livro?.[v.slug] ?? null;
  const prop = useMemo(() => proposta(v, lancamento?.avulsos), [v, lancamento?.avulsos]);
  const fazer = async (f) => { setOcupado(true); setErro(""); try { const res = await f(); if (res && res.ok === false) setErro(res.motivo ?? "Não deu agora."); } finally { setOcupado(false); } };
  const lancar = () => fazer(() => lancamento.lancar(v));
  const recusa = lancamento?.recusa(v.slug);
  let texto, botao = null;
  if (reg && !reg.desfeito && reg.sumiu) {
    // (auditoria C18, 2026-12-06) o livro diz lançado, mas o vídeo foi apagado à mão no Ritmo: sozinho não volta
    texto = `Foi lançado no Ritmo (${textoDoLivro(reg)}), mas o vídeo foi apagado lá depois. Se foi sem querer, lance de novo.`;
    // o Ritmo confere se já há um lançado à mão igual (motivo comum de ter apagado): aí pede a confirmação
    botao = /à mão/.test(erro)
      ? <button className="botao" disabled={ocupado} onClick={() => fazer(() => lancamento.lancar(v, { mesmoAssim: true }))}>Lançar mesmo assim</button>
      : <button className="botao" disabled={ocupado} onClick={lancar}>Lançar de novo</button>;
  } else if (reg && !reg.desfeito) {
    texto = `Lançado no Ritmo: ${textoDoLivro(reg)}${prop.semDuracao ? ". Não consegui medir a duração: se tiver mais de 2 minutos, acerte o valor no Ritmo" : ""}`;
    botao = <button className="botao pequeno" disabled={ocupado} onClick={() => fazer(() => lancamento.desfazer(v.slug))}>Desfazer</button>;
  } else if (reg?.desfeito) {
    texto = "Lançamento desfeito: não está no Ritmo.";
    botao = <button className="botao" disabled={ocupado} onClick={lancar}>Lançar no Ritmo</button>;
  } else if (!lancamento || lancamento.livro === null) {
    texto = "Esperando o Ritmo abrir para conferir o lançamento…";
  } else if (recusa) {
    texto = `Não lancei: ${recusa}.`;
    // já lançado à mão (o Ritmo achou): o botão é para quem tem certeza de que é outro vídeo
    botao = <button className="botao" disabled={ocupado} onClick={lancar}>{/à mão/.test(recusa) ? "Lançar mesmo assim" : "Tentar de novo"}</button>;
  } else if (prop.semAuto) {
    texto = `${prop.semAuto[0].toUpperCase()}${prop.semAuto.slice(1)}.`;
    botao = prop.cliente ? <button className="botao" disabled={ocupado} onClick={lancar}>Lançar mesmo assim</button> : null;
  } else if (Date.parse(v.aprovado) < Date.parse(LIGADO_EM)) {
    texto = "Aprovado antes de o lançamento automático existir. Se você já lançou à mão, não precisa fazer nada.";
    botao = <button className="botao" disabled={ocupado} onClick={lancar}>Lançar no Ritmo</button>;
  } else texto = "Lançando no Ritmo…";
  return (
    <li className="rv-linha rv-aprovado">
      <span className={`rv-ok${reg && !reg.desfeito && !reg.sumiu ? "" : " espera"}`} aria-hidden="true">{Icone.ok}</span>
      <span className="rv-nome"><b>{nomeUnico(v)}</b>
        <span className="suave rv-sub solto">{texto}</span>
        {erro && <span className="rv-erro" role="alert">{erro}</span>}
        {botao && <span className="rv-acoes">{botao}</span>}</span>
    </li>
  );
}

export default function Revisao({ d, r, celular, largo = false, acordado, ativa, aoEditor, vagaNaBarra, lancamento, abrirVideo = null }) {
  const { lista, capas } = r;
  const [vista, setVista] = useState("agora"); // agora | todos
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

  const [filtro, setFiltro] = useState(filtroGuardado); // "" = todas as agências
  const filtrar = (ag) => { setFiltro(ag); try { ag ? localStorage.setItem(CHAVE_FILTRO, ag) : localStorage.removeItem(CHAVE_FILTRO); } catch { /* sem lugar para guardar: vale só agora */ } };
  const de = DE_QUEM[filtro] ?? "";
  const revisar = useMemo(() => soDaAgencia(paraRevisar(lista), filtro), [lista, filtro]);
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
  // editor aberto (Mac) ou vídeo aberto (celular): a casca encolhe a barra de cima; no celular some também a de baixo
  // (celular: só quando o vídeo já está na lista; antes disso a lista comum aparece COM as barras e um aviso)
  const vCel = celular && noCelular ? (lista?.videos ?? []).find((x) => x.slug === noCelular) ?? null : null;
  const telaCheia = temEditor || !!vCel;
  useEffect(() => { aoEditor?.(telaCheia); return () => aoEditor?.(false); }, [telaCheia, aoEditor]);
  // o editor conta o modo (Edição/Cor) e o "tudo salvo"; daqui vai a troca de modo
  const quadro = useRef(null);
  const [ed, setEd] = useState({ modo: "edicao", salvo: "", tipo: "" });
  useEffect(() => {
    if (!temEditor) return undefined;
    setEd({ modo: "edicao", salvo: "", tipo: "" });
    const ouvir = (ev) => {
      if (ev.origin !== ORIGEM_DO_EDITOR || ev.data?.de !== "studio-revisao") return;
      setEd({ modo: ev.data.modo === "cor" ? "cor" : "edicao", salvo: String(ev.data.salvo ?? "").slice(0, 60), tipo: String(ev.data.tipo ?? "") });
    };
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, [temEditor, video]);
  const falar = (recado) => { try { quadro.current?.contentWindow?.postMessage({ para: "studio-revisao", ...recado }, ORIGEM_DO_EDITOR); } catch { /* o quadro ainda não abriu */ } };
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
          <span className="pilula" role="tablist" aria-label="Modo do editor">
            {[["edicao", "Edição"], ["cor", "Cor"]].map(([m, nome]) => (
              <button key={m} role="tab" aria-selected={ed.modo === m} className={ed.modo === m ? "ativa" : ""} onClick={() => falar({ modo: m })}>{nome}</button>
            ))}
          </span>
          {ed.salvo && <span className={`be-salvo${ed.tipo === "erro" ? " erro" : ""}`} role="status"><span className={`ponto ${ed.tipo === "erro" ? "vermelho" : ed.tipo === "gravando" ? "cinza" : "verde"}`} aria-hidden="true" />{ed.salvo}</span>}
          <a className="botao so-icone leve" href={endereco(aberto.slug)} target="_blank" rel="noreferrer" aria-label="Abrir o editor numa janela" title="Abrir numa janela">{Icone.abrir}</a>
        </span>
      </>
    );
    return (
      <div className="rv-editor">
        {vagaNaBarra ? createPortal(barra, vagaNaBarra) : <div className="rv-editor-topo">{barra}</div>}
        <iframe ref={quadro} key={`${aberto.slug}:${escuro}`} className="quadro-revisao" title={`Editor de ${nomeUnico(aberto)}`} src={endereco(aberto.slug)}
          onLoad={() => falar({ pedir: "estado" })} allow="fullscreen; autoplay; clipboard-write; local-network-access" />
      </div>
    );
  }

  // ---------- o vídeo aberto no celular ----------
  if (vCel) return <TelaDoVideo key={vCel.slug} v={vCel} det={r.detalhe?.[vCel.slug] ?? null} enviados={d.mac?.revisoes ?? null} fresco={r.ok === true} aoFechar={fecharNoCelular} largo={largo} capa={capas?.[vCel.slug] ?? null} />;

  // ---------- avisos ----------
  const avisos = (
    <>
      {esperaVideo && <p className="faixa neutro" role="status"><span>O vídeo ainda está chegando… abre assim que a lista atualizar.</span></p>}
      {chegando && <p className="faixa neutro" role="status"><span>Esse vídeo ainda não chegou à lista. Puxe de novo daqui a pouco e toque nele.</span></p>}
      {r.ok === false && <p className="faixa neutro"><span>Não consegui atualizar a lista agora{lista?.atualizado ? `: esta é a das ${horaCurta(lista.atualizado)}` : ""}.</span><button className="botao" onClick={r.atualizar} disabled={r.lendo}>{r.lendo ? "Lendo…" : "Tentar de novo"}</button></p>}
      {r.ok !== false && d.filaOk === true && acordado === false && <p className="faixa neutro"><span>O Mac está desligado ou dormindo. A lista é a última que ele mandou{d.mac?.visto ? `, às ${horaCurta(d.mac.visto)}` : ""}.</span></p>}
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
    const etqs = <><span className={`etiqueta tom-${e.tom}`}>{e.texto}</span>{v.notas > 0 && <span className="etiqueta tom-neutro">{v.notas === 1 ? "1 nota sua" : `${v.notas} notas suas`}</span>}</>;
    if (celular) {
      return (
        <li key={v.slug}>
          <a className="cartao rv-video-cel" href={endereco(v.slug)} onClick={(ev) => { ev.preventDefault(); abrirNoCelular(v.slug); }}>
            <Capa src={capas[v.slug]} classe="grande" />
            <span className="rv-nome"><span className="rv-titulo"><Bolinha ag={ag} /><b>{nomeUnico(v)}</b>{copia}</span>
              {det && <span className="suave rv-sub">{det}</span>}
              <span className="rv-etqs">{etqs}<span className="fraco">{qd}</span></span></span>
          </a>
        </li>
      );
    }
    return (
      <li className="cartao rv-cartao" key={v.slug}>
        <Capa src={capas[v.slug]} classe="alta" />
        <span className="rv-nome"><span className="rv-titulo"><Bolinha ag={ag} /><b title={nomeUnico(v)}>{nomeUnico(v)}</b>{copia}</span>
          {det && <span className="suave rv-sub duas">{det}</span>}
          <span className="rv-etqs">{etqs}</span>
          <span className="rv-pe"><span className="fraco">{qd ? `entregue ${qd}` : ""}</span>
            <a className="botao tinta" href={endereco(v.slug)} target="_blank" rel="noreferrer" onClick={(ev) => abrir(ev, v.slug)}>{Icone.tocar}Revisar</a></span></span>
      </li>
    );
  };
  const linhaEdicao = (c, i) => (
    <li className="rv-linha" key={`${c.nome}:${i}`}>
      <Bolinha ag={c.ag} />
      <span className="rv-nome"><b>{c.nome}</b></span>
      <span className={`etiqueta tom-${c.tom}`}>{c.texto}</span>
      {!celular && <span className="fraco rv-quando curto">{c.desde ? `desde ${quando(c.desde).replace("hoje ", "")}` : ""}</span>}
    </li>
  );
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

  const agora = (
    <>
      <section className="rv-secao">
        <h2>Para revisar<span className="conta">{revisar.length}</span>{!celular && revisar.length > 1 && <span className="fraco rv-ordem">do mais novo para o mais antigo</span>}</h2>
        {revisar.length ? <ul className={celular ? "rv-cartoes" : "rv-grade"}>{revisar.map(linhaRevisar)}</ul> : <p className="vazio">Nada{de} esperando revisão agora.</p>}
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
  // quanto entrou no Ritmo hoje por aqui (só soma o que o livro do Ritmo confirma; lançamento desfeito não conta)
  const lancadoHoje = aprovados.reduce((t, v) => { const reg = lancamento?.livro?.[v.slug]; return reg && !reg.desfeito && !reg.sumiu && Number.isFinite(Number(reg.valor)) ? t + Number(reg.valor) : t; }, 0);
  const porAgencia = filtro ? [] : Object.keys(AGENCIAS).map((ag) => ({ ag, n: soDaAgencia(paraRevisar(lista), ag).length })).filter((x) => x.n > 0);
  const aprovadosBloco = (
    <section className="cartao rv-bloco">
      <h2>Aprovados hoje{aprovados.length > 0 && <span className="conta apagada">{aprovados.length}</span>}{lancadoHoje > 0 && <span className="rv-total">{lancadoHoje.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</span>}</h2>
      {aprovados.length ? (
        <ul>{aprovados.map((v) => <Aprovado key={v.slug} v={v} lancamento={lancamento} />)}</ul>
      ) : <p className="vazio">Nenhum vídeo{de} aprovado hoje ainda.</p>}
    </section>
  );

  if (celular) {
    return (
      <div className="rv">
        {avisos}
        {escolha}
        {vista === "agora" ? <>{agora}{aprovadosBloco}</> : todos}
      </div>
    );
  }
  return (
    <div className="rv">
      {avisos}
      <div className="rv-mesa">
        <div className="rv-esq">{escolha}{vista === "agora" ? agora : todos}</div>
        <aside className="rv-dir">{aprovadosBloco}
          {vista === "agora" && porAgencia.length > 1 && (
            <div className="rv-tijolos">{porAgencia.map((x) => <div key={x.ag} className={`rv-tijolo fundo-${x.ag}`}><b>{x.n}</b><span>{(DE_QUEM[x.ag] ?? ` de ${AGENCIAS[x.ag]?.nome ?? x.ag}`).trim()} para revisar</span></div>)}</div>
          )}</aside>
      </div>
    </div>
  );
}
