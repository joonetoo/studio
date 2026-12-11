// A coluna do Jota (Joel, 04/12/2026): "o Jota como um funcionário meu, na lateral, mostrando o que está fazendo, e eu
// converso com ele por aqui". No Mac fica à esquerda em Demandas e no Studio de revisão; no celular é uma faixa no
// topo que abre a folha inteira. Lê a lista de conversas (espelho do Studio de revisão), o render (sinal do Mac) e a
// conversa (linha que a ponte espelha). Escrever usa o MESMO caminho dos pedidos de Demandas: a nuvem guarda, a ponte
// leva à caixinha e o mod do Claude entrega na conversa do Jota.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { acrescentarPedido } from "../demandas/nuvem.js";
import { Icone, IconeG, IconeT } from "../marca.jsx";
import { SIGLAS } from "../casca-logica.js";
import { copiasAgora, painelComJota, prontasNovas, quemPrecisa } from "./painel.js";
import { chaveDe } from "../revisao/interruptor.js";
import { useDitado } from "../ditado.js";
import { andamentosAgora, rendersAgora } from "../revisao/logica.js";
import { AvatarRosto, CenaJota } from "./Avatar.jsx";
import { BlocoPassos, FolhaFilha, JanelaFilha, PainelFilha } from "./Espiar.jsx";
import { BarraDeFala, ConversaPop, Fio as FioNovo, usarFalar } from "./ConversaPop.jsx";
import { Olhinho } from "./Olhinho.jsx";
import { agoraNaLista, blocosDoFio, conversaComPassos, podeEspiar, semOPassoDeAgora } from "./espiar.js";
import { aReenviar, conversaNaTela, enviadasQueFicam, estadoDoJota, horaDaFala, listaDoJota, SITUACAO } from "./logica.js";
import Texto from "./Texto.jsx";
import { ESPERA_MS, useConversa } from "./useConversa.js";
import { useAgoraDasConversas } from "./useEspiar.js";

const GUARDADAS = "studio-jota-enviadas";
// Studio novo, etapa 3 (11/12/2026), só no Mac. OLHINHO_NOVO: o olho abre o resumo da edição numa folha à direita
// (Olhinho.jsx) em vez da conversa espiada ao lado da lista (JanelaFilha). CONVERSA_NOVA: a conversa abre no pop-up
// novo (ConversaPop.jsx) em vez da janela grande. Religar o de antes: `false` (nada foi apagado).
const OLHINHO_NOVO = true;
const CONVERSA_NOVA = true;
// Studio novo, etapa 6 (11/12/2026), só no celular em pé: a aba Jota com "Conversa | Trabalhos" (quadro Tela-Cel-Jota,
// Tela-Cel-Conversa) e a folha da fila (Tela-Cel-Fila). Religar a aba de antes (cabeça + "Conversa | O que ele faz"):
// `false`. O deitado/Fold (largo) continua o de antes.
const CEL_NOVO = true;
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
  const esperando = useRef(0); // acabei de escrever e ele ainda não respondeu: até quando o app pergunta mais vezes
  const { espelho } = useConversa(esperando);
  const [enviadas, setEnviadas] = useState(lerEnviadas);
  const guardar = useCallback((f) => setEnviadas((l) => { const n = f(l); try { localStorage.setItem(GUARDADAS, JSON.stringify(n)); } catch { /* cheio */ } return n; }), []);
  // a mensagem apareceu na conversa espelhada: o aparelho esquece (e as de mais de um dia também)
  useEffect(() => { guardar((l) => { const f = enviadasQueFicam(l, espelho, Date.now(), d.mac); return f.length === l.length ? l : f; }); }, [espelho, d.mac, guardar]);

  const subindo = useRef(new Set()); // um envio por mensagem de cada vez
  const subir = useCallback(async (p) => {
    if (subindo.current.has(p.id)) return;
    subindo.current.add(p.id);
    guardar((l) => l.map((x) => (x.id === p.id ? { ...x, falhou: false } : x)));
    try {
      await acrescentarPedido({ id: p.id, criado: p.criado, texto: p.texto, cards: [], conversa: true });
      guardar((l) => l.map((x) => (x.id === p.id ? { ...x, naNuvem: true } : x)));
      d.rapidoAte.current = Date.now() + 120000; d.atualizarFila(); // olha o Mac a cada 5 s por 2 min
    } catch {
      guardar((l) => l.map((x) => (x.id === p.id ? { ...x, falhou: true } : x)));
    } finally {
      subindo.current.delete(p.id);
    }
  }, [d, guardar]);
  // (auditoria C08) o que ficou no meio do caminho sai sozinho: ao abrir, ao voltar para a frente e quando a internet volta
  // (refs: o efeito liga uma vez só; com `subir` nas dependências ele rodaria a cada desenho e insistiria sem parar)
  const enviadasAgora = useRef(enviadas);
  enviadasAgora.current = enviadas;
  const subirAgora = useRef(subir);
  subirAgora.current = subir;
  useEffect(() => {
    const reenviar = () => { if (document.visibilityState === "visible" && navigator.onLine !== false) for (const p of aReenviar(enviadasAgora.current)) subirAgora.current(p); };
    reenviar();
    document.addEventListener("visibilitychange", reenviar);
    window.addEventListener("online", reenviar);
    return () => { document.removeEventListener("visibilitychange", reenviar); window.removeEventListener("online", reenviar); };
  }, []);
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
  // o que o Mac faz fora do render (ex.: subindo ao Drive): campo novo da ponte (etapa 8); sem ele, lista vazia
  const andamentos = useMemo(() => andamentosAgora(d.mac?.render), [d.mac]);
  // a cópia do celular de cada vídeo, etapa por etapa (o mesmo texto do card da Revisão)
  const copias = useMemo(() => copiasAgora({ videos: r.lista?.videos, detalhe: r.detalhe, chave: chaveDe(r.celular), andamento: r.andamento, celular: r.celular, macLigado: acordado !== false }),
    [r.lista, r.detalhe, r.celular, r.andamento, acordado]);
  const estado = estadoDoJota({ contas: lista.contas, renders: renders.length, acordado });
  // as falas com os passos do Jota no meio (Joel, 05/12/2026: "ver o que ele está fazendo, como no Claude")
  const falas = useMemo(() => conversaComPassos(conversaNaTela(espelho, enviadas, d.mac), espelho?.passos), [espelho, enviadas, d.mac]);
  const agoras = useAgoraDasConversas(true);
  // "ele ouviu e está pensando": a última fala é minha e é recente (até 10 min) → três pontinhos até a resposta chegar
  const ultima = falas.filter((m) => m.q !== "p").at(-1);
  const fresca = ultima?.q === "e" && Date.now() - (Date.parse(ultima.t) || 0) < ESPERA_MS;
  esperando.current = fresca ? (Date.parse(ultima.t) || 0) + ESPERA_MS : 0; // até quando ele pergunta mais vezes
  const pensando = !fresca || acordado === false ? null
    : ultima.situacao === "falhou" ? null
      : ultima.situacao === "saindo" || ultima.situacao === "na-nuvem" ? "mandando para o Mac"
        : ultima.situacao === "no-mac" ? "chegou no Mac, entregando ao Jota"
          : ultima.situacao === "acordando" ? "acordando o Jota"
          : "Jota está pensando";
  // o que ele está fazendo agora (o passo aberto no Claude), quando a ponte diz que ele está trabalhando
  const ativo = acordado !== false && espelho?.trabalhando && Date.now() - (Date.parse(espelho.atualizado) || 0) < 15 * 60 * 1000
    ? (typeof espelho.agora === "string" && espelho.agora && espelho.agora !== "pensando" ? espelho.agora : "pensando") : null;
  const pensandoAgora = pensando === "Jota está pensando" || pensando === null ? (ativo ?? pensando) : pensando;
  return { lista, renders, andamentos, copias, estado, falas, pensando: pensandoAgora, enviar, tentarDeNovo, temConversa: !!espelho, agoras };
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
// `espiar(item)`: abre a conversa daquela linha (olho no Mac; a linha inteira no celular, com `linhaToda`)
function Grupos({ lista, comVoce, desde, agoras, espiar, espiando, linhaToda }) {
  const gs = lista.grupos.filter((g) => g.itens.length && (comVoce || g.id !== "voce"));
  if (!gs.length) return <p className="suave jt-vazio">Nada andando agora. Mande um pedido em Demandas ou escreva para ele aqui embaixo.</p>;
  return gs.map((g) => (
    <div className="jt-grupo" key={g.id}>
      <h4>{g.nome}<span className="fraco">{g.itens.length}</span></h4>
      <ul>
        {g.itens.map((x) => {
          const pode = !!espiar && podeEspiar(x.id);
          const agora = g.id === "fazendo" ? agoraNaLista(agoras, x.id) : null;
          const sel = espiando === x.id;
          const miolo = (
            <>
              <span className={`jt-em${g.id === "fazendo" ? " agora" : ""}`} aria-hidden="true">{emojiColorido(x.emoji)}</span>
              <span className="jt-nome"><b>{x.nome}</b>{(g.id === "fazendo" || desde) && <span className={`jt-etq ${g.id}`}>{x.etiqueta}{x.desde ? ` · desde ${horaDaFala(x.desde)}` : ""}</span>}
                {agora && <span className="jt-agora"><span aria-hidden="true">{Icone.render}</span>agora: {agora}</span>}</span>
            </>
          );
          if (pode && linhaToda) {
            return <li key={x.id} className={`jt-li-botao${sel ? " sel" : ""}`}><button className="jt-linha" onClick={() => espiar(x)} aria-label={`Espiar a conversa ${x.nome}`} aria-pressed={sel}>{miolo}<span className="jt-linha-olho" aria-hidden="true">{IconeG("olho", 22)}</span></button></li>;
          }
          return (
            <li key={x.id} className={sel ? "sel" : undefined}>
              {miolo}
              {pode ? (
                <button className={`jt-espiar${sel ? " ligado" : ""}`} onClick={() => espiar(x)} aria-pressed={sel}
                  aria-label={sel ? `Espiando ${x.nome}` : `Espiar a conversa ${x.nome}`} title={sel ? undefined : "Espiar a conversa"}>
                  {Icone.olho}{sel && <span>Espiando</span>}
                </button>
              ) : <span className={`ponto${x.viva ? " vivo" : ""}`} aria-hidden="true" />}
            </li>
          );
        })}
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
  const blocos = useMemo(() => semOPassoDeAgora(blocosDoFio(falas, ultimas), pensando), [falas, ultimas, pensando]);
  const mostrar = falas;
  const fim = blocos[blocos.length - 1]?.id + (blocos[blocos.length - 1]?.itens?.length ?? "");
  // Igual no Claude (Joel, 05/12/2026): só desce sozinho se ele já estava lá embaixo. Se subiu para ler, fica parado
  // onde está. A mensagem que ele mesmo manda sempre desce, para ver que saiu.
  const colado = useRef(true);
  const minha = mostrar.filter((m) => m.q === "e").at(-1)?.id; // a última mensagem dele: mudou = ele acabou de mandar
  const minhaAntes = useRef(minha);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const mandou = minha !== minhaAntes.current; minhaAntes.current = minha;
    if (colado.current || mandou) { el.scrollTop = el.scrollHeight; colado.current = true; }
  }, [fim, blocos.length, pensando, minha]);
  const rolou = () => { const el = ref.current; if (el) colado.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; };
  return (
    <div className="jt-fio" ref={ref} onScroll={rolou} aria-live="polite">
      {!blocos.length && <p className="suave jt-vazio">A conversa com o Jota aparece aqui assim que o Mac mandar.</p>}
      {blocos.map((b) => (b.tipo === "passos" ? <BlocoPassos key={b.id} b={b} ultimoSo={!!ultimas} /> : <Fala key={b.id} m={b.m} tentar={tentar} />))}
      {pensando && <div className="jt-ele jt-pensando" role="status"><i aria-hidden="true"><b /><b /><b /></i>{pensando}</div>}
    </div>
  );
}
function Escrever({ j, grande, foco, mic, falar = 0 }) {
  const [t, setT] = useState(() => { try { return localStorage.getItem("studio-jota-rascunho") ?? ""; } catch { return ""; } });
  const ref = useRef(null);
  useEffect(() => { try { localStorage.setItem("studio-jota-rascunho", t); } catch { /* cheio */ } }, [t]);
  useEffect(() => { if (foco) ref.current?.focus(); }, [foco]);
  const ditado = useDitado(setT);
  // "Responder falando" (faixa coral da Revisão, 11/12/2026): a janela abre já ouvindo
  const falarVisto = useRef(0);
  useEffect(() => { if (falar && falar !== falarVisto.current) { falarVisto.current = falar; if (usarFalar(falar) && !ditado.ouvindo) ditado.comecar(t); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [falar]);
  const mandar = () => { if (ditado.ouvindo) ditado.parar(); if (j.enviar(t)) setT(""); };
  if (mic) {
    // toque (Celular 2): caixa grande e o botão redondo. Vazio = microfone; falando, o texto aparece na caixa e o
    // mesmo botão (escuro, "ouvindo") para e manda; com texto escrito, vira Enviar.
    const ouvindo = ditado.ouvindo;
    return (
      <div className="jt-compor">
        {ditado.erro && <p className="aviso-erro jt-compor-erro" role="alert">{ditado.erro}</p>}
        <div className="jt-compor-linha">
          <textarea ref={ref} rows={1} value={t} placeholder={ouvindo ? "Pode falar…" : "Falar com o Jota…"} aria-label="Mensagem para o Jota"
            onChange={(e) => { if (ouvindo) ditado.parar(); setT(e.target.value); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar(); } }} />
          {t.trim() && !ouvindo
            ? <button className="jt-redondo" onClick={mandar} aria-label="Enviar ao Jota">{IconeG("enviar", 26)}</button>
            : <button className={`jt-redondo${ouvindo ? " ouvindo" : ""}`} onClick={() => (ouvindo ? mandar() : ditado.comecar(t))} aria-label={ouvindo ? "Parar e enviar ao Jota" : "Falar com o Jota"} aria-pressed={ouvindo}>{IconeG("mic", 26)}</button>}
        </div>
      </div>
    );
  }
  // Mac (pedido de 09/12/2026): o mesmo botão escreve OU fala. Vazio = microfone; falando, o texto aparece na caixa e o
  // mesmo botão (verde, "ouvindo") só PARA (Joel, 09/12: não manda sozinho, ele lê antes); aí vira Enviar.
  const ouvindo = ditado.ouvindo;
  const virouMic = !t.trim() || ouvindo;
  return (
    <div className={`jt-escrever${grande ? " grande" : ""}`}>
      {ditado.erro && <p className="aviso-erro jt-escrever-erro" role="alert">{ditado.erro}</p>}
      <textarea ref={ref} rows={grande ? 3 : 1} value={t} placeholder={ouvindo ? "Pode falar…" : "Falar com o Jota…"} aria-label="Mensagem para o Jota"
        onChange={(e) => { if (ouvindo) ditado.parar(); setT(e.target.value); }}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar(); } }} />
      {virouMic
        ? <button className={`botao ouro${grande ? "" : " so-icone"}${ouvindo ? " ouvindo" : ""}`} onClick={() => (ouvindo ? ditado.parar() : ditado.comecar(t))} aria-label={ouvindo ? "Parar de gravar" : "Falar com o Jota"} aria-pressed={ouvindo}>{IconeG("mic", 18)}{grande ? (ouvindo ? "Parar" : "Falar") : null}</button>
        : <button className={`botao ouro${grande ? "" : " so-icone"}`} onClick={mandar} aria-label="Enviar ao Jota">{Icone.enviar}{grande ? "Enviar" : null}</button>}
      {grande && <p className="fraco pequeno jt-dica">Enter envia · Shift + Enter pula linha · chega na conversa do Jota no Claude em alguns segundos</p>}
    </div>
  );
}

// janela por cima de tudo (Mac): fecha no Esc e clicando fora
// `onFora`: Esc e clique fora (com a conversa espiada aberta, fecham só ela); `ao lado`: a janela da conversa espiada
function Janela({ titulo, sub, onFechar, onFora = onFechar, rotulo = "Fechar", classe = "", aoLado = null, children }) {
  useEffect(() => { const k = (e) => { if (e.key === "Escape") onFora(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onFora]);
  return (
    <div className={`jt-veu${aoLado ? " com-filha" : ""}`} onMouseDown={(e) => { if (e.target === e.currentTarget) onFora(); }}>
      <div className={`jt-janela ${classe}`} role="dialog" aria-modal={aoLado ? undefined : "true"} aria-label={titulo}>
        <div className="jt-janela-cab"><AvatarRosto tam={44} /><div className="jt-quem"><h2>{titulo}</h2>{sub}</div>
          <button className="botao pequeno" onClick={onFechar}>{DIMINUIR}{rotulo}</button></div>
        {children}
      </div>
      {aoLado}
    </div>
  );
}

// ---------------------------------------------------------------- Mac: a coluna
// modo "mini": só o rostinho (trilho fino do Ritmo e barra do editor); tocar nele abre a conversa
// ---------------------------------------------------------------- Revisão no Mac (Studio novo, etapa 2, 11/12/2026)
// Bolinha da agência no tamanho pedido
const Ag = ({ ag, tam = 22 }) => (ag ? <span className={`bolinha pequena ag-${ag} sn-ag`} style={{ width: tam, height: tam, flexBasis: tam }} aria-hidden="true">{SIGLAS[ag] ?? ""}</span> : null);
// trilha de luz: com % enche até ele; sem %, a luz passa pela trilha inteira (está andando, sem saber quanto)
// a cópia do celular dentro do card do vídeo em Editando: uma linha com a etapa e a barrinha dela
const CopiaNoCard = ({ c, ag }) => (
  <span className={`sn-ed-cel ${c.tipo}`}>
    <span className="sn-ed-cel-tx"><b>{IconeT("celular", 15, 2.4)}Cópia</b><span className="suave">{c.texto}</span></span>
    <Trilha pct={c.pct} ag={c.tipo === "acabou" ? "pronto" : ag} rotulo={`Cópia para o celular: ${c.texto}`} />
  </span>
);
const Trilha = ({ pct, ag, rotulo }) => (
  <span className={`sn-tri${ag ? ` ${ag}` : ""}${Number.isFinite(pct) ? "" : " solta"}`} role={Number.isFinite(pct) ? "progressbar" : "img"} aria-label={rotulo}
    {...(Number.isFinite(pct) ? { "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.floor(pct) } : {})}>
    <b style={{ width: `${Number.isFinite(pct) ? Math.max(3, pct) : 100}%` }} />
  </span>
);
// a faixa coral "O Jota precisa de você" (vai por portal para o alto da Revisão)
function FaixaPrecisa({ quem, ver, responder }) {
  if (!quem.length) return null;
  const q = quem[0];
  const nome = q.doJota ? "" : ` · ${q.nome.replace(/^(WIDE|F[ÁA]BIO|WAD|AVULSO)\s*·\s*/i, "")}`;
  return (
    <div className="sn-precisa" role="status">
      <span className="sn-precisa-rosto"><AvatarRosto tam={44} /><span className="sn-precisa-mark" aria-hidden="true">!</span></span>
      <div className="sn-precisa-txt"><b>O Jota precisa de você{nome}{quem.length > 1 ? ` (e mais ${quem.length - 1})` : ""}</b><span>{q.texto}</span></div>
      {!q.doJota && q.item && podeEspiar(q.item.id) && <button className="botao sn-precisa-ver" onClick={() => ver(q.item)}>{IconeT("olho", 18)}Ver</button>}
      <button className="botao sn-precisa-falar" onClick={responder}>{IconeT("mic", 20)}Responder falando</button>
    </div>
  );
}
function PainelRevisao({ j, espiar, abrirLista }) {
  const p = useMemo(() => painelComJota({ lista: j.lista, renders: j.renders, agoras: j.agoras, outros: j.andamentos, copias: j.copias }), [j.lista, j.renders, j.agoras, j.andamentos, j.copias]);
  // "ficou pronta": aparece uns segundos quando uma conversa entra em "Prontos para você"
  const vistos = useRef(null);
  const [pronta, setPronta] = useState(null);
  useEffect(() => {
    const { novas, ids } = prontasNovas(vistos.current, j.lista);
    vistos.current = ids;
    if (novas.length) setPronta({ nome: novas[0].nome.replace(/^(WIDE|F[ÁA]BIO|WAD|AVULSO)\s*·\s*/i, ""), mais: novas.length - 1, em: Date.now() });
  }, [j.lista]);
  useEffect(() => { if (!pronta) return undefined; const t = setTimeout(() => setPronta(null), 6000); return () => clearTimeout(t); }, [pronta]);
  const cena = cenaDe(j);
  return (
    <aside className="cartao sn-com" aria-label="Com o Jota">
      <div className="sn-com-cab">
        <div className="sn-com-tit"><h2 className="wm">Com o Jota</h2><span className="suave">{p.resumo}</span></div>
        <div className={`jt-palco sn-com-cena ${cena}`} role="img" aria-label={`O Jota: ${j.estado.texto}`}><CenaJota estado={cena} pct={j.renders[0]?.pct ?? null} /></div>
      </div>
      {pronta && (
        <div className="sn-pronta" role="status"><span className="sn-ic ok">{IconeT("aprovado", 16, 3)}</span>
          <span className="sn-pronta-txt"><b>{pronta.nome} ficou pronta{pronta.mais > 0 ? ` (+${pronta.mais})` : ""}</b><span>foi para "Para você revisar"</span></span></div>
      )}
      <div className="sn-com-rola">
        <h3 className="sn-rotulo">Editando{p.editando.length > 0 && <span>{p.editando.length}</span>}</h3>
        {p.editando.length ? p.editando.map((x) => (
          <div className="sn-ed" key={x.id}>
            <div className="sn-ed-topo"><Ag ag={x.ag} /><b title={x.item.nome}>{x.nome}</b>{x.min != null && <span className="sn-eta">{IconeT("fila", 15, 2.4)}~{x.min} min</span>}</div>
            <Trilha pct={x.pct} ag={x.ag} rotulo={x.render ?? `${x.etiqueta}: andando`} />
            <div className="sn-ed-pe"><b>{x.render ?? x.etiqueta}</b>{x.agora && <span className="suave">· {x.agora}</span>}
              {podeEspiar(x.id) && <button className="botao so-icone sn-olho" onClick={() => espiar(x.item)} aria-label={`Ver o que o Jota está fazendo em ${x.item.nome}`} title="Ver o resumo">{IconeT("olho", 18)}</button>}</div>
            {x.copia && <CopiaNoCard c={x.copia} ag={x.ag} />}
          </div>
        )) : <p className="suave sn-vazio">Nada sendo editado agora.</p>}
        {p.envios.length > 0 && <>
          <h3 className="sn-rotulo">Renders e envios</h3>
          {p.envios.map((x) => (
            <div className="sn-env" key={x.chave}>
              <div className="sn-env-topo"><span className={`sn-ic ${x.tipo}`}>{IconeT(x.tipo === "celular" ? "celular" : x.tipo === "drive" ? "enviar" : "tela", 20, 2.4)}</span><b title={x.titulo}>{x.titulo}</b>
                <span className="suave">{x.estado ?? (Number.isFinite(x.pct) ? `${Math.floor(x.pct)}%` : "preparando")}{x.min != null ? ` · ~${x.min} min` : ""}</span></div>
              <Trilha pct={x.pct} ag={x.ag} rotulo={x.detalhe ?? x.titulo} />
              {x.detalhe && <span className={`suave sn-env-pe${x.etapa ? ` ${x.etapa}` : ""}`}>{x.detalhe}</span>}
            </div>
          ))}
        </>}
      </div>
      <div className="sn-fila">
        <div className="sn-fila-cab"><b>Na fila · {p.fila.length}</b><button className="botao pequeno sn-fila-tudo" onClick={abrirLista}>{IconeT("lista", 16)}Ver tudo</button></div>
        {p.fila.length ? (
          <ol>{p.fila.slice(0, 4).map((x, i) => (
            <li key={x.id}><span className="sn-fila-n">{i + 1}</span><Ag ag={x.ag} tam={18} /><b title={`${x.item.nome} · ${x.etiqueta}`}>{x.nome}</b></li>
          ))}{p.fila.length > 4 && <li className="sn-fila-mais suave">+ {p.fila.length - 4} depois</li>}</ol>
        ) : <p className="suave sn-vazio">Fila vazia.</p>}
      </div>
    </aside>
  );
}

export function ColunaJota({ d, r, acordado, vagaPedido, comPedido, modo = "coluna", abrirConversa = 0, rotulo = false, vagaFaixa = null }) {
  // (cabeça menor que no celular: a coluna precisa da altura para a conversa)
  const j = useJota({ d, r, acordado });
  const [janela, setJanela] = useState(null); // null | "lista" | "conversa"
  const [espiando, setEspiando] = useState(null); // { id, nome, etiqueta } da conversa aberta ao lado da lista
  // tocou no aviso "O Jota respondeu". Só um toque NOVO abre: a coluna nasce de novo ao abrir um vídeo (vira a "mini" da
  // barra) e não pode reabrir a conversa por causa de um toque antigo (Joel, 05/12/2026).
  const toqueVisto = useRef(abrirConversa);
  useEffect(() => { if (abrirConversa !== toqueVisto.current) { toqueVisto.current = abrirConversa; setJanela("conversa"); } }, [abrirConversa]);
  const fechar = useCallback(() => { setJanela(null); setEspiando(null); }, []);
  const fecharFilha = useCallback(() => setEspiando(null), []);
  const foraDaLista = useCallback(() => (espiando ? setEspiando(null) : fechar()), [espiando, fechar]);
  // olho: abre a lista (se veio da coluna) com a conversa ao lado; o mesmo olho de novo fecha
  const espiar = useCallback((x) => {
    if (!OLHINHO_NOVO) setJanela("lista"); // o olhinho novo abre sozinho, por cima de onde estiver
    setEspiando((e) => (e?.id === x.id ? null : { id: x.id, nome: x.nome, etiqueta: x.etiqueta, desde: x.desde ?? null }));
  }, []);
  const falarComJota = useCallback(() => { setEspiando(null); setJanela("conversa"); }, []);
  const [falar, setFalar] = useState(0); // "Responder falando": abre a conversa já ouvindo
  const responderFalando = useCallback(() => { setEspiando(null); setJanela("conversa"); setFalar(Date.now()); }, []);
  const quem = useMemo(() => (modo === "revisao" ? quemPrecisa({ lista: j.lista, agoras: j.agoras, falas: j.falas }) : []), [modo, j.lista, j.agoras, j.falas]);
  const total = j.lista.contas.fazendo + j.lista.contas.esperando + j.lista.contas.fila;
  const janelas = (
    <>
      {janela === "lista" && (
        <Janela titulo="O que o Jota está fazendo" sub={<span className="jt-estado-sub">{j.lista.contas.fazendo} fazendo · {j.lista.contas.esperando + j.lista.contas.fila} esperando · {j.lista.contas.voce} para você</span>}
          onFechar={fechar} onFora={foraDaLista} classe={`lista${espiando && !OLHINHO_NOVO ? " com-filha" : ""}`}
          aoLado={espiando && !OLHINHO_NOVO && <JanelaFilha id={espiando.id} titulo={espiando.nome} etiqueta={espiando.etiqueta} onFechar={fecharFilha} falarComJota={falarComJota} />}>
          <Renders rs={j.renders} />
          <div className="jt-rola grande"><Grupos lista={j.lista} comVoce desde agoras={j.agoras} espiar={espiar} espiando={espiando?.id} /></div>
        </Janela>
      )}
      {OLHINHO_NOVO && espiando && <Olhinho key={espiando.id} item={espiando} r={r} renders={j.renders} previsto={j.agoras?.conversas?.[espiando.id]?.previsto} onFechar={fecharFilha} falarComJota={falarComJota} />}
      {janela === "conversa" && CONVERSA_NOVA && <ConversaPop j={j} cena={cenaDe(j)} onFechar={fechar} falar={falar} />}
      {janela === "conversa" && !CONVERSA_NOVA && (
        <Janela titulo="Jota" sub={<span className={`jt-estado ${j.estado.tom}`}><span className="ponto" aria-hidden="true" />{j.estado.texto}</span>} onFechar={fechar} rotulo="Diminuir" classe="conversa">
          <Fio falas={j.falas} tentar={j.tentarDeNovo} pensando={j.pensando} />
          <Escrever j={j} grande foco falar={falar} />
        </Janela>
      )}
    </>
  );
  // Studio novo (11/12/2026): no Ritmo a coluna some e quem abre a conversa é o chip do Jota no topo (abrirConversa);
  // aqui só ficam as janelas
  if (modo === "janelas") return <div className="jt jt-so-janelas">{janelas}</div>;
  if (modo === "revisao") {
    return (
      <>
        <PainelRevisao j={j} espiar={espiar} abrirLista={() => setJanela("lista")} />
        {/* o pedido de Demandas continua tendo onde morar (escondido) enquanto a Revisão está na frente */}
        <div className="jt-vaga" ref={vagaPedido} hidden />
        {vagaFaixa && createPortal(<FaixaPrecisa quem={quem} ver={espiar} responder={responderFalando} />, vagaFaixa)}
        <div className="jt jt-so-janelas">{janelas}</div>
      </>
    );
  }
  if (modo === "mini") {
    return (
      <div className="jt jt-mini">
        <button className="jt-mini-botao" onClick={() => setJanela("conversa")} aria-label={`Jota: ${j.estado.texto}. Abrir a conversa`} title={`Jota · ${j.estado.texto}`}>
          <span className="jt-mini-rosto"><AvatarRosto tam={44} fora={j.estado.tom === "fora"} /><span className={`jt-mini-ponto ${j.estado.tom}`} aria-hidden="true" /></span>
          {rotulo && <span className="trilho-nome">Jota</span>}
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
        <div className="jt-rola"><Grupos lista={j.lista} agoras={j.agoras} espiar={espiar} /></div>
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

// ---------------------------------------------------------------- celular em pé, Studio novo (etapa 6)
// a folha da fila: um passo no histórico (o voltar do Android fecha), ✕ e arrastar a alça para baixo também
function FolhaFila({ p, quem, onFechar }) {
  const toque = useRef(null);
  const precisa = new Set(quem.map((q) => q.id));
  return (
    <div className="folha-fundo cn-fila-fundo" onClick={(e) => e.target === e.currentTarget && onFechar()}>
      <section className="folha cn-fila" role="dialog" aria-modal="true" aria-label="Na fila do Jota"
        onTouchStart={(e) => { toque.current = e.touches[0].clientY; }}
        onTouchEnd={(e) => { const y0 = toque.current; toque.current = null; if (y0 != null && e.changedTouches[0].clientY - y0 > 90 && e.currentTarget.scrollTop <= 0) onFechar(); }}>
        <span className="alca" aria-hidden="true" />
        <header className="cn-fila-cab">
          <div><h2 className="wm">Na fila · {p.fila.length}</h2><span className="suave">na ordem do Jota</span></div>
          <button className="cp-fechar" onClick={onFechar} aria-label="Fechar a fila">{IconeT("x", 18, 2.6)}</button>
        </header>
        {p.fila.length ? (
          <ol className="cn-fila-lista">{p.fila.map((x, i) => (
            <li key={x.id} className={precisa.has(x.id) ? "precisa" : ""}>
              <span className="cn-n">{i + 1}</span><Ag ag={x.ag} tam={26} />
              <span className="cn-fila-nome"><b>{x.nome}</b><span className="suave">{precisa.has(x.id) ? "esperando você" : x.etiqueta}</span></span>
              {precisa.has(x.id) && <span className="cn-fila-pede">precisa de você</span>}
            </li>
          ))}</ol>
        ) : <p className="suave sn-vazio">Fila vazia.</p>}
        <p className="fraco cn-fila-dica">Arraste para baixo para fechar</p>
      </section>
    </div>
  );
}

function Trabalhos({ j, quem, espiar, abrirFila, responder, verTudo, setVerTudo }) {
  const p = useMemo(() => painelComJota({ lista: j.lista, renders: j.renders, agoras: j.agoras, outros: j.andamentos, copias: j.copias }), [j.lista, j.renders, j.agoras, j.andamentos, j.copias]);
  const cena = cenaDe(j);
  const q = quem[0];
  return (
    <div className="tj-rola cn-trab">
      <div className="cartao cn-resumo">
        <div className="cn-resumo-tx"><b className="wm">Editando {p.editando.length}</b><span className="suave">{p.fila.length} na fila{p.nRenders ? ` · ${p.nRenders === 1 ? "1 render" : `${p.nRenders} renders`}` : ""}{p.nEnviando ? <span style={{ whiteSpace: "nowrap" }}>{` · ${p.nEnviando === 1 ? "1 envio" : `${p.nEnviando} envios`}`}</span> : null}</span></div>
        <div className={`jt-palco cn-cena ${cena}`} role="img" aria-label={`O Jota: ${j.estado.texto}`}><CenaJota estado={cena} pct={j.renders[0]?.pct ?? null} /></div>
      </div>
      {q && (
        <div className="cn-precisa" role="status">
          <span className="sn-precisa-rosto"><AvatarRosto tam={38} /><span className="sn-precisa-mark" aria-hidden="true">!</span></span>
          <span className="cn-precisa-tx"><b>{q.doJota ? "O Jota precisa de você" : `${q.nome.replace(/^(WIDE|F[ÁA]BIO|WAD|AVULSO)\s*·\s*/i, "")} precisa de você`}{quem.length > 1 ? ` (+${quem.length - 1})` : ""}</b><span>{q.texto}</span></span>
          {!q.doJota && q.item && podeEspiar(q.item.id) && <button className="cn-redondo claro" onClick={() => espiar(q.item)} aria-label="Ver a conversa">{IconeT("olho", 20)}</button>}
          <button className="cn-redondo" onClick={responder} aria-label="Responder falando">{IconeT("mic", 20, 2.4)}</button>
        </div>
      )}
      {p.editando.map((x) => {
        const pode = podeEspiar(x.id);
        const corpo = <>
          <span className="sn-ed-topo"><Ag ag={x.ag} /><b title={x.item.nome}>{x.nome}</b>{x.min != null && <span className="sn-eta">{IconeT("fila", 15, 2.4)}~{x.min} min</span>}{pode && <span className="cn-olho" aria-hidden="true">{IconeT("olho", 18)}</span>}</span>
          <Trilha pct={x.pct} ag={x.ag} rotulo={x.render ?? `${x.etiqueta}: andando`} />
          <span className="sn-ed-pe"><b>{x.render ?? x.etiqueta}</b>{x.agora && <span className="suave">· {x.agora}</span>}</span>
          {x.copia && <CopiaNoCard c={x.copia} ag={x.ag} />}
        </>;
        return pode
          ? <button key={x.id} className="cartao cn-ed" onClick={() => espiar(x.item)} aria-label={`${x.item.nome}: ver o que o Jota está fazendo`}>{corpo}</button>
          : <div key={x.id} className="cartao cn-ed">{corpo}</div>;
      })}
      {!p.editando.length && <p className="suave cn-vazio">Nada sendo editado agora.</p>}
      {p.envios.length > 0 && (
        <div className="cartao cn-envios">{p.envios.map((x) => (
          <div className="cn-env" key={x.chave}>
            <span className="cn-env-topo"><b title={x.titulo}>{x.titulo}</b><span className="suave">{x.estado ?? (Number.isFinite(x.pct) ? `${Math.floor(x.pct)}%` : "preparando")}{x.min != null ? ` · ~${x.min} min` : ""}</span></span>
            <Trilha pct={x.pct} ag={x.ag} rotulo={x.detalhe ?? x.titulo} />
            {x.detalhe && <span className={`suave sn-env-pe${x.etapa ? ` ${x.etapa}` : ""}`}>{x.detalhe}</span>}
          </div>
        ))}</div>
      )}
      <button className="cn-fila-b" onClick={abrirFila} aria-label={`Na fila: ${p.fila.length}. Abrir a fila`}>
        <span className="cn-fila-b-topo"><b>Na fila · {p.fila.length}</b>{IconeG("direita", 20)}</span>
        <span className="suave">{p.fila.length ? `${p.fila.slice(0, 2).map((x) => x.nome).join(" · ")}${p.fila.length > 2 ? ` · +${p.fila.length - 2}` : ""}` : "Fila vazia"}</span>
      </button>
      {/* a lista inteira de antes (todas as conversas, com "Prontos para você" e o olho): nada some, só fica dobrada */}
      <button className="cn-todas" onClick={() => setVerTudo((v) => !v)} aria-expanded={verTudo}>{verTudo ? "Esconder todas as conversas" : "Ver todas as conversas"}</button>
      {verTudo && <div className="cn-todas-lista"><Renders rs={j.renders} /><Grupos lista={j.lista} comVoce desde agoras={j.agoras} espiar={espiar} linhaToda /></div>}
    </div>
  );
}

// ---------------------------------------------------------------- toque: o lugar do Jota (Celular 2, 05/12/2026)
// Em pé: cabeça com o Jota, "Conversa | O que ele faz" e a caixa com microfone. Largo (deitado, Fold aberto): a lista
// à esquerda e a conversa (ou a conversa espiada) à direita. A faixa do topo que abria a folha saiu: o Jota virou lugar.
const VISTA = "studio-jota-vista";
export function TelaJota({ d, r, acordado, largo, abrirConversa = 0, extras = null, topo = null, naFrente = true }) {
  const j = useJota({ d, r, acordado });
  const [vista, setVista] = useState(() => { try { return localStorage.getItem(VISTA) === "agora" ? "agora" : "conversa"; } catch { return "conversa"; } });
  const trocar = (v) => { setVista(v); try { localStorage.setItem(VISTA, v); } catch { /* ok */ } };
  // espiar em pé: uma tela por cima, que o voltar do Android fecha (um passo no histórico)
  const [filha, setFilha] = useState(() => { try { return window.history.state?.filhaDoJota ?? null; } catch { return null; } });
  useEffect(() => {
    const v = () => setFilha(window.history.state?.filhaDoJota ?? null);
    window.addEventListener("popstate", v); return () => window.removeEventListener("popstate", v);
  }, []);
  // espiar no largo: no painel da direita (sem passo no histórico)
  const [lado, setLado] = useState(null);
  const espiar = useCallback((x) => {
    if (largo) { setLado((l) => (l?.id === x.id ? null : { id: x.id, nome: x.nome, etiqueta: x.etiqueta })); return; }
    try { window.history.pushState({ filhaDoJota: x.id }, ""); } catch { /* ok */ }
    setFilha(x.id);
  }, [largo]);
  const fecharFilha = useCallback(() => { try { if (window.history.state?.filhaDoJota) { window.history.back(); return; } } catch { /* ok */ } setFilha(null); }, []);
  const falarComJota = useCallback(() => { setLado(null); trocar("conversa"); fecharFilha(); }, [fecharFilha]);
  // girou para o largo com uma conversa espiada aberta em tela cheia: ela passa para o painel do lado
  useEffect(() => { if (largo && filha) { const x = j.lista.grupos.flatMap((g) => g.itens).find((i) => i.id === filha); fecharFilha(); if (x) setLado({ id: x.id, nome: x.nome, etiqueta: x.etiqueta }); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [largo]);
  // tocou no aviso "O Jota respondeu": mostra a conversa (só um toque novo)
  const toqueVisto = useRef(abrirConversa);

  // etapa 6: a folha da fila (passo no histórico), quem precisa dele, "Responder falando" e a lista inteira dobrada
  const [fila, setFila] = useState(() => { try { return !!window.history.state?.filaDoJota; } catch { return false; } });
  useEffect(() => { const v = () => setFila(!!window.history.state?.filaDoJota); window.addEventListener("popstate", v); return () => window.removeEventListener("popstate", v); }, []);
  const abrirFila = useCallback(() => { try { window.history.pushState({ filaDoJota: 1 }, ""); } catch { /* ok */ } setFila(true); }, []);
  const fecharFila = useCallback(() => { try { if (window.history.state?.filaDoJota) { window.history.back(); return; } } catch { /* ok */ } setFila(false); }, []);
  // fecha a fila e a conversa espiada de uma vez (um passo só no histórico: as duas nunca ficam abertas juntas)
  // (saindo da aba: troca o passo em vez de voltar, porque a outra aba pode estar empilhando o dela no mesmo instante)
  const fecharFolhas = useCallback((semVoltar = false) => {
    let st = null;
    try { st = window.history.state; } catch { /* ok */ }
    if (st?.filhaDoJota || st?.filaDoJota) {
      try {
        if (semVoltar) { const n = { ...st }; delete n.filhaDoJota; delete n.filaDoJota; window.history.replaceState(n, ""); }
        else window.history.back();
      } catch { /* ok */ }
    }
    setFilha(null); setFila(false);
  }, []);
  // auditoria #6: tocou no aviso "O Jota respondeu" com a fila (ou uma conversa espiada) aberta: ela fecha e a conversa aparece
  useEffect(() => { if (abrirConversa === toqueVisto.current) return; toqueVisto.current = abrirConversa; setLado(null); trocar("conversa"); fecharFolhas(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [abrirConversa]);
  // auditoria #5: saiu da aba Jota (barra de baixo) com a fila aberta: ela fecha junto, senão o voltar do Android
  // fecharia uma folha escondida e pareceria não fazer nada
  useEffect(() => { if (!naFrente) fecharFolhas(true); }, [naFrente, fecharFolhas]);
  const quem = useMemo(() => quemPrecisa({ lista: j.lista, agoras: j.agoras, falas: j.falas }), [j.lista, j.agoras, j.falas]);
  const painel = useMemo(() => painelComJota({ lista: j.lista, renders: j.renders, agoras: j.agoras, outros: j.andamentos, copias: j.copias }), [j.lista, j.renders, j.agoras, j.andamentos, j.copias]);
  const [falar, setFalar] = useState(0);
  const responderFalando = useCallback(() => { trocar("conversa"); setFalar(Date.now()); }, []);
  const [verTudo, setVerTudo] = useState(false);
  const c = j.lista.contas;
  const total = c.fazendo + c.esperando + c.fila;
  const itemDaFilha = filha ? j.lista.grupos.flatMap((g) => g.itens).find((x) => x.id === filha) : null;
  const rd = j.renders[0];
  const estadoTx = rd ? `renderizando ${rd.nome}${rd.pct != null ? ` · ${Math.floor(rd.pct)}%` : ""}` : j.estado.texto;
  const cabeca = (
    <header className="jcab">
      <AvatarRosto tam={largo ? 42 : 50} fora={j.estado.tom === "fora"} />
      <div className="jcab-quem"><h1>Jota</h1><span className={`jt-estado ${j.estado.tom}`}><span className="ponto" aria-hidden="true" />{estadoTx}</span></div>
      {extras}
    </header>
  );
  const lista = (
    <div className="tj-rola">
      <Renders rs={j.renders} />
      <Grupos lista={j.lista} comVoce desde agoras={j.agoras} espiar={espiar} espiando={largo ? lado?.id : null} linhaToda />
    </div>
  );
  const conversa = (
    <>
      <Fio falas={j.falas} tentar={j.tentarDeNovo} pensando={j.pensando} />
      <Escrever j={j} mic />
    </>
  );
  if (largo) {
    return (
      <div className="tj largo">
        <div className="tj-lado">
          <header className="tj-lado-cab"><h1>O que ele faz</h1><span className="conta apagada">{total}</span></header>
          {lista}
        </div>
        <div className="tj-principal">
          {lado ? <PainelFilha id={lado.id} titulo={lado.nome} etiqueta={lado.etiqueta} onFechar={() => setLado(null)} falarComJota={falarComJota} /> : <>{cabeca}{conversa}</>}
        </div>
      </div>
    );
  }
  if (CEL_NOVO && topo) {
    return (
      <div className="tj pe cn">
        {topo}
        <div className="seg tj-seg cn-seg" role="tablist" aria-label="O que mostrar">
          <button role="tab" aria-selected={vista === "conversa"} className={vista === "conversa" ? "ativa" : ""} onClick={() => trocar("conversa")}>Conversa</button>
          <button role="tab" aria-selected={vista === "agora"} className={vista === "agora" ? "ativa" : ""} onClick={() => trocar("agora")}>Trabalhos{quem.length > 0 && vista !== "agora" && <span className="cn-seg-alerta" role="img" aria-label="precisa de você" />}</button>
        </div>
        {vista === "conversa"
          ? <div className="cn-conversa"><FioNovo falas={j.falas} tentar={j.tentarDeNovo} pensando={j.pensando} /><BarraDeFala j={j} falar={falar} /></div>
          : <Trabalhos j={j} quem={quem} espiar={espiar} abrirFila={abrirFila} responder={responderFalando} verTudo={verTudo} setVerTudo={setVerTudo} />}
        {filha && <FolhaFilha id={filha} titulo={itemDaFilha?.nome ?? ""} onFechar={fecharFilha} falarComJota={falarComJota} />}
        {fila && <FolhaFila p={painel} quem={quem} onFechar={fecharFila} />}
      </div>
    );
  }
  return (
    <div className="tj pe">
      {cabeca}
      <div className="seg tj-seg" role="tablist" aria-label="O que mostrar">
        <button role="tab" aria-selected={vista === "conversa"} className={vista === "conversa" ? "ativa" : ""} onClick={() => trocar("conversa")}>Conversa</button>
        <button role="tab" aria-selected={vista === "agora"} className={vista === "agora" ? "ativa" : ""} onClick={() => trocar("agora")}>O que ele faz<span className={`conta${vista === "agora" ? "" : " apagada"}`}>{total}</span></button>
      </div>
      {vista === "conversa" ? conversa : lista}
      {filha && <FolhaFilha id={filha} titulo={itemDaFilha?.nome ?? ""} onFechar={fecharFilha} falarComJota={falarComJota} />}
    </div>
  );
}
