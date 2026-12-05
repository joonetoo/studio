// A coluna do Jota (Joel, 04/12/2026): "o Jota como um funcionário meu, na lateral, mostrando o que está fazendo, e eu
// converso com ele por aqui". No Mac fica à esquerda em Demandas e no Studio de revisão; no celular é uma faixa no
// topo que abre a folha inteira. Lê a lista de conversas (espelho do Studio de revisão), o render (sinal do Mac) e a
// conversa (linha que a ponte espelha). Escrever usa o MESMO caminho dos pedidos de Demandas: a nuvem guarda, a ponte
// leva à caixinha e o mod do Claude entrega na conversa do Jota.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { acrescentarPedido } from "../demandas/nuvem.js";
import { Icone } from "../marca.jsx";
import { rendersAgora } from "../revisao/logica.js";
import { AvatarRosto, CenaJota } from "./Avatar.jsx";
import { conversaNaTela, enviadasQueFicam, estadoDoJota, horaDaFala, listaDoJota, SITUACAO } from "./logica.js";
import Texto from "./Texto.jsx";
import { useConversa } from "./useConversa.js";

const GUARDADAS = "studio-jota-enviadas";
const lerEnviadas = () => { try { const l = JSON.parse(localStorage.getItem(GUARDADAS)); return Array.isArray(l) ? l : []; } catch { return []; } };
const EXPANDIR = Icone.expandir;
const DIMINUIR = Icone.diminuir;
// o emoji do título da conversa aparece como emoji de verdade, igual na barra do Claude (Joel, 05/12/2026). O "\uFE0F"
// pede a versão colorida para os que também existem como símbolo de texto (✂ ⏸ ⏳).
const emojiColorido = (e) => (e && !e.endsWith("\uFE0F") ? `${e}\uFE0F` : e);
// o que a cena do Jota mostra, pelo que está acontecendo de verdade
const cenaDe = (j) => (j.estado.tom === "fora" ? "fora" : j.estado.tom === "nao-sei" ? "nao-sei" : j.renders.length ? "renderizando" : j.lista.contas.fazendo > 0 ? "editando" : j.lista.contas.voce > 0 ? "voce" : "livre");

// ---------------------------------------------------------------- o que manda e recebe (uma vez, para Mac e celular)
function useJota({ d, r, acordado }) {
  const esperando = useRef(false); // acabei de escrever e ele ainda não respondeu: o app pergunta mais vezes
  const { espelho } = useConversa(esperando);
  const [enviadas, setEnviadas] = useState(lerEnviadas);
  const guardar = useCallback((f) => setEnviadas((l) => { const n = f(l); try { localStorage.setItem(GUARDADAS, JSON.stringify(n)); } catch { /* cheio */ } return n; }), []);
  // a mensagem apareceu na conversa espelhada: o aparelho esquece (e as de mais de um dia também)
  useEffect(() => { guardar((l) => { const f = enviadasQueFicam(l, espelho); return f.length === l.length ? l : f; }); }, [espelho, guardar]);

  const subir = useCallback(async (p) => {
    guardar((l) => l.map((x) => (x.id === p.id ? { ...x, falhou: false } : x)));
    try {
      await acrescentarPedido({ id: p.id, criado: p.criado, texto: p.texto, cards: [], conversa: true });
      guardar((l) => l.map((x) => (x.id === p.id ? { ...x, naNuvem: true } : x)));
      d.rapidoAte.current = Date.now() + 120000; d.atualizarFila(); // olha o Mac a cada 5 s por 2 min
    } catch {
      guardar((l) => l.map((x) => (x.id === p.id ? { ...x, falhou: true } : x)));
    }
  }, [d, guardar]);
  const enviar = useCallback((texto) => {
    const t = String(texto ?? "").trim();
    if (!t) return false;
    const p = { id: `p${Date.now()}`, criado: new Date().toISOString(), texto: t };
    guardar((l) => [...l, p]);
    subir(p);
    return true;
  }, [guardar, subir]);
  const tentarDeNovo = useCallback((id) => { const p = enviadas.find((x) => x.id === id); if (p) subir(p); }, [enviadas, subir]);

  const lista = useMemo(() => listaDoJota(r.lista?.conversas), [r.lista]);
  const renders = useMemo(() => rendersAgora(d.mac?.render, r.lista?.videos), [d.mac, r.lista]);
  const estado = estadoDoJota({ contas: lista.contas, renders: renders.length, acordado });
  const falas = useMemo(() => conversaNaTela(espelho, enviadas, d.mac), [espelho, enviadas, d.mac]);
  // "ele ouviu e está pensando": a última fala é minha e é recente (até 10 min) → três pontinhos até a resposta chegar
  const ultima = falas[falas.length - 1];
  const fresca = ultima?.q === "e" && Date.now() - (Date.parse(ultima.t) || 0) < 10 * 60 * 1000;
  esperando.current = !!fresca;
  const pensando = !fresca || acordado === false ? null
    : ultima.situacao === "falhou" ? null
      : ultima.situacao === "saindo" || ultima.situacao === "na-nuvem" ? "mandando para o Mac"
        : ultima.situacao === "no-mac" ? "chegou no Mac, entregando ao Jota"
          : "Jota está pensando";
  return { lista, renders, estado, falas, pensando, enviar, tentarDeNovo, temConversa: !!espelho };
}

// ---------------------------------------------------------------- pedaços
function Cabeca({ j }) {
  const cena = cenaDe(j);
  return (
    <div className="jt-cab">
      <div className={`jt-palco ${cena}`}><CenaJota estado={cena} pct={j.renders[0]?.pct ?? null} /></div>
      <div className="jt-quem">
        <h2>Jota</h2>
        <span className={`jt-estado ${j.estado.tom}`}><span className="ponto" aria-hidden="true" />{j.estado.texto}</span>
      </div>
    </div>
  );
}
function Numeros({ c }) {
  return (
    <div className="jt-nums">
      <span><b>{c.fazendo}</b>{c.fazendo === 1 ? "fazendo" : "fazendo"}</span>
      <span><b>{c.esperando + c.fila}</b>esperando</span>
      <span><b>{c.voce}</b>para você</span>
    </div>
  );
}
function Renders({ rs }) {
  if (!rs.length) return null;
  return (
    <div className="jt-renders" role="status">
      {rs.map((x) => (
        <div className="rv-rd" key={x.chave}>
          <div className="rv-rd-topo"><b>Renderizando · {x.nome}</b>{x.pct != null && <span className="rv-rd-pct">{Math.floor(x.pct)}%</span>}</div>
          <div className={`rv-barra${x.rapida ? " rapida" : ""}${x.pct == null ? " sem-pct" : ""}`} role="progressbar" aria-label={`Render de ${x.nome}`}
            aria-valuemin={0} aria-valuemax={100} {...(x.pct != null ? { "aria-valuenow": Math.floor(x.pct) } : {})}><span style={{ width: `${x.pct == null ? 100 : Math.max(2, x.pct)}%` }} /></div>
          <span className="suave rv-rd-linha">{x.linha}</span>
        </div>
      ))}
    </div>
  );
}
function Grupos({ lista, comVoce, desde }) {
  const gs = lista.grupos.filter((g) => g.itens.length && (comVoce || g.id !== "voce"));
  if (!gs.length) return <p className="suave jt-vazio">Nada andando agora. Mande um pedido em Demandas ou escreva para ele aqui embaixo.</p>;
  return gs.map((g) => (
    <div className="jt-grupo" key={g.id}>
      <h4>{g.nome}<span className="fraco">{g.itens.length}</span></h4>
      <ul>
        {g.itens.map((x) => (
          <li key={x.id}>
            <span className={`jt-em${g.id === "fazendo" ? " agora" : ""}`} aria-hidden="true">{emojiColorido(x.emoji)}</span>
            <span className="jt-nome"><b>{x.nome}</b>{(g.id === "fazendo" || desde) && <span className={`jt-etq ${g.id}`}>{x.etiqueta}{x.desde ? ` · desde ${horaDaFala(x.desde)}` : ""}</span>}</span>
            <span className={`ponto${x.viva ? " vivo" : ""}`} aria-hidden="true" />
          </li>
        ))}
      </ul>
    </div>
  ));
}
function Fala({ m, tentar }) {
  if (m.q === "ev") return <p className="jt-ev"><span>{m.texto}</span>{m.t && <span className="fraco"> · {horaDaFala(m.t)}</span>}</p>;
  if (m.q === "e") {
    return (
      <div className="jt-eu">
        <small>você{m.t ? ` · ${horaDaFala(m.t)}` : ""}{m.situacao ? ` · ${SITUACAO[m.situacao]}` : ""}</small>
        <div className="jt-txt"><Texto texto={m.texto} /></div>
        {m.situacao === "falhou" && <button className="botao pequeno" onClick={() => tentar(m.id)}>Tentar de novo</button>}
      </div>
    );
  }
  return <div className="jt-ele"><small>Jota{m.t ? ` · ${horaDaFala(m.t)}` : ""}</small><div className="jt-txt"><Texto texto={m.texto} /></div></div>;
}
function Fio({ falas, tentar, ultimas, pensando }) {
  const ref = useRef(null);
  const mostrar = ultimas ? falas.slice(-ultimas) : falas;
  const fim = mostrar[mostrar.length - 1]?.id;
  // Igual no Claude (Joel, 05/12/2026): só desce sozinho se ele já estava lá embaixo. Se subiu para ler, fica parado
  // onde está. A mensagem que ele mesmo manda sempre desce, para ver que saiu.
  const colado = useRef(true);
  const minha = mostrar.filter((m) => m.q === "e").at(-1)?.id; // a última mensagem dele: mudou = ele acabou de mandar
  const minhaAntes = useRef(minha);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const mandou = minha !== minhaAntes.current; minhaAntes.current = minha;
    if (colado.current || mandou) { el.scrollTop = el.scrollHeight; colado.current = true; }
  }, [fim, mostrar.length, pensando, minha]);
  const rolou = () => { const el = ref.current; if (el) colado.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; };
  return (
    <div className="jt-fio" ref={ref} onScroll={rolou} aria-live="polite">
      {!mostrar.length && <p className="suave jt-vazio">A conversa com o Jota aparece aqui assim que o Mac mandar.</p>}
      {mostrar.map((m) => <Fala key={m.id} m={m} tentar={tentar} />)}
      {pensando && <div className="jt-ele jt-pensando" role="status"><i aria-hidden="true"><b /><b /><b /></i>{pensando}</div>}
    </div>
  );
}
function Escrever({ j, grande, foco }) {
  const [t, setT] = useState(() => { try { return localStorage.getItem("studio-jota-rascunho") ?? ""; } catch { return ""; } });
  const ref = useRef(null);
  useEffect(() => { try { localStorage.setItem("studio-jota-rascunho", t); } catch { /* cheio */ } }, [t]);
  useEffect(() => { if (foco) ref.current?.focus(); }, [foco]);
  const mandar = () => { if (j.enviar(t)) setT(""); };
  return (
    <div className={`jt-escrever${grande ? " grande" : ""}`}>
      <textarea ref={ref} rows={grande ? 3 : 1} value={t} placeholder="Falar com o Jota…" aria-label="Mensagem para o Jota"
        onChange={(e) => setT(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar(); } }} />
      <button className={`botao ouro${grande ? "" : " so-icone"}`} onClick={mandar} disabled={!t.trim()} aria-label="Enviar ao Jota">{Icone.enviar}{grande ? "Enviar" : null}</button>
      {grande && <p className="fraco pequeno jt-dica">Enter envia · Shift + Enter pula linha · chega na conversa do Jota no Claude em alguns segundos</p>}
    </div>
  );
}

// janela por cima de tudo (Mac): fecha no Esc e clicando fora
function Janela({ titulo, sub, onFechar, rotulo = "Fechar", classe = "", children }) {
  useEffect(() => { const k = (e) => { if (e.key === "Escape") onFechar(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onFechar]);
  return (
    <div className="jt-veu" onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className={`jt-janela ${classe}`} role="dialog" aria-modal="true" aria-label={titulo}>
        <div className="jt-janela-cab"><AvatarRosto tam={44} /><div className="jt-quem"><h2>{titulo}</h2>{sub}</div>
          <button className="botao pequeno" onClick={onFechar}>{DIMINUIR}{rotulo}</button></div>
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Mac: a coluna
// modo "mini": só o rostinho (trilho fino do Ritmo e barra do editor); tocar nele abre a conversa
export function ColunaJota({ d, r, acordado, vagaPedido, comPedido, modo = "coluna", abrirConversa = 0 }) {
  // (cabeça menor que no celular: a coluna precisa da altura para a conversa)
  const j = useJota({ d, r, acordado });
  const [janela, setJanela] = useState(null); // null | "lista" | "conversa"
  // tocou no aviso "O Jota respondeu". Só um toque NOVO abre: a coluna nasce de novo ao abrir um vídeo (vira a "mini" da
  // barra) e não pode reabrir a conversa por causa de um toque antigo (Joel, 05/12/2026).
  const toqueVisto = useRef(abrirConversa);
  useEffect(() => { if (abrirConversa !== toqueVisto.current) { toqueVisto.current = abrirConversa; setJanela("conversa"); } }, [abrirConversa]);
  const fechar = useCallback(() => setJanela(null), []);
  const total = j.lista.contas.fazendo + j.lista.contas.esperando + j.lista.contas.fila;
  const janelas = (
    <>
      {janela === "lista" && (
        <Janela titulo="O que o Jota está fazendo" sub={<span className="jt-estado-sub">{j.lista.contas.fazendo} fazendo · {j.lista.contas.esperando + j.lista.contas.fila} esperando · {j.lista.contas.voce} para você</span>} onFechar={fechar} classe="lista">
          <Renders rs={j.renders} />
          <div className="jt-rola grande"><Grupos lista={j.lista} comVoce desde /></div>
        </Janela>
      )}
      {janela === "conversa" && (
        <Janela titulo="Jota" sub={<span className={`jt-estado ${j.estado.tom}`}><span className="ponto" aria-hidden="true" />{j.estado.texto}</span>} onFechar={fechar} rotulo="Diminuir" classe="conversa">
          <Fio falas={j.falas} tentar={j.tentarDeNovo} pensando={j.pensando} />
          <Escrever j={j} grande foco />
        </Janela>
      )}
    </>
  );
  if (modo === "mini") {
    return (
      <div className="jt jt-mini">
        <button className="jt-mini-botao" onClick={() => setJanela("conversa")} aria-label={`Jota: ${j.estado.texto}. Abrir a conversa`} title={`Jota · ${j.estado.texto}`}>
          <AvatarRosto tam={44} fora={j.estado.tom === "fora"} /><span className={`jt-mini-ponto ${j.estado.tom}`} aria-hidden="true" />
        </button>
        {janelas}
      </div>
    );
  }
  return (
    <aside className="cartao jt" aria-label="Jota">
      <Cabeca j={j} />
      <Numeros c={j.lista.contas} />
      <Renders rs={j.renders} />
      <div className={`jt-lista${comPedido ? " curta" : ""}`}>
        <div className="jt-sec"><h3>O que ele está fazendo<span className="fraco">{total}</span></h3>
          <button className="botao pequeno" onClick={() => setJanela("lista")}>{EXPANDIR}Ver tudo</button></div>
        <div className="jt-rola"><Grupos lista={j.lista} /></div>
      </div>
      <div className="jt-vaga" ref={vagaPedido} hidden={!comPedido} />
      <div className={`jt-conversa${comPedido ? " curta" : ""}`}>
        <div className="jt-sec"><h3>Conversa com o Jota</h3>
          <button className="botao pequeno" onClick={() => setJanela("conversa")}>{EXPANDIR}Abrir</button></div>
        <Fio falas={j.falas} tentar={j.tentarDeNovo} ultimas={comPedido ? 2 : 14} pensando={j.pensando} />
        <Escrever j={j} />
      </div>
      {janelas}
    </aside>
  );
}

// ---------------------------------------------------------------- celular: a faixa e a folha
export function FaixaJota({ d, r, acordado, abrirConversa = 0 }) {
  const j = useJota({ d, r, acordado });
  const [aberta, setAberta] = useState(() => { try { return !!window.history.state?.folhaDoJota; } catch { return false; } });
  const abrir = () => { try { window.history.pushState({ folhaDoJota: 1 }, ""); } catch { /* ok */ } setAberta(true); };
  const fechar = useCallback(() => { setAberta(false); try { if (window.history.state?.folhaDoJota) window.history.back(); } catch { /* ok */ } }, []);
  useEffect(() => { const v = () => setAberta(!!window.history.state?.folhaDoJota); window.addEventListener("popstate", v); return () => window.removeEventListener("popstate", v); }, []);
  // tocou no aviso "O Jota respondeu": abre a folha com a conversa
  const toqueVisto = useRef(abrirConversa); // só um toque novo abre (a faixa nasce de novo ao fechar um vídeo)
  useEffect(() => { if (abrirConversa === toqueVisto.current) return; toqueVisto.current = abrirConversa; if (!window.history.state?.folhaDoJota) abrir(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [abrirConversa]);
  const ultima = [...j.falas].reverse().find((m) => m.q === "j");
  const c = j.lista.contas;
  return (
    <>
      <button className="jt-faixa" onClick={abrir} aria-label="Abrir o Jota">
        <AvatarRosto tam={40} fora={j.estado.tom === "fora"} />
        <span className="jt-faixa-txt">
          <b>Jota <span className={`jt-estado ${j.estado.tom}`}><span className="ponto" aria-hidden="true" />{j.estado.texto}</span></b>
          <span className="suave">{j.renders.length ? `renderizando ${j.renders[0].nome}${j.renders[0].pct != null ? ` · ${Math.floor(j.renders[0].pct)}%` : ""}` : ultima ? ultima.texto.replace(/\s+/g, " ").slice(0, 80) : `${c.fazendo} fazendo · ${c.esperando + c.fila} esperando`}</span>
        </span>
        <span className="jt-faixa-seta" aria-hidden="true">{Icone.seta}</span>
      </button>
      {aberta && (
        <div className="folha-fundo" onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}>
          <div className="folha jt-folha" role="dialog" aria-modal="true" aria-label="Jota">
            <div className="jt-folha-cab"><button className="botao so-icone" onClick={fechar} aria-label="Fechar o Jota">{Icone.voltar}</button><span className="jt-folha-nome"><b>Jota</b><span className={`jt-estado ${j.estado.tom}`}><span className="ponto" aria-hidden="true" />{j.estado.texto}</span></span></div>
            <div className={`jt-palco ${cenaDe(j)}`}><CenaJota estado={cenaDe(j)} pct={j.renders[0]?.pct ?? null} /></div>
            <Numeros c={c} />
            <Renders rs={j.renders} />
            <details className="jt-det"><summary>O que ele está fazendo · {c.fazendo + c.esperando + c.fila}</summary><Grupos lista={j.lista} comVoce desde /></details>
            <Fio falas={j.falas} tentar={j.tentarDeNovo} pensando={j.pensando} />
            <Escrever j={j} />
          </div>
        </div>
      )}
    </>
  );
}
