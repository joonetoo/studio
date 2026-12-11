// A conversa com o Jota no Mac (Studio novo, etapa 3, 11/12/2026; quadro Tela-Mac-Conversa): um pop-up à direita, embaixo
// do chip do Jota. Cartão "Agora" (o que ele edita e a fila, na ordem dele), a conversa com rostinho e horário, perguntas
// prontas e a barra de fala. Mandar usa o MESMO caminho de sempre (j.enviar: nuvem → ponte → caixinha → conversa do
// Jota). A janela antiga continua em Jota.jsx (CONVERSA_NOVA).
import { useEffect, useMemo, useRef, useState } from "react";
import { useTravaRecarregar } from "../recarregar.js";
import { IconeT } from "../marca.jsx";
import { useDitado } from "../ditado.js";
import { AvatarRosto, CenaJota } from "./Avatar.jsx";
import { BlocoPassos } from "./Espiar.jsx";
import { blocosDoFio, semOPassoDeAgora } from "./espiar.js";
import { horaDaFala, SITUACAO } from "./logica.js";
import { atalhosDePergunta, relogioDaFala, separadores } from "./olhinho.js";
import { painelComJota } from "./painel.js";
import Texto from "./Texto.jsx";

const RASCUNHO = "studio-jota-rascunho"; // o mesmo rascunho da caixa de antes (e do celular)

function Fala({ m, tentar }) {
  if (m.q === "ev") return <p className="cp-ev"><span className="cp-ev-ponto" aria-hidden="true" /><span>{m.texto}</span>{m.t && <span className="cp-ev-hora">{horaDaFala(m.t)}</span>}</p>;
  if (m.q === "e") {
    return (
      <div className="cp-eu">
        <div className="jt-txt"><Texto texto={m.texto} /></div>
        <small>{m.t ? horaDaFala(m.t) : "agora"}{m.situacao ? ` · ${SITUACAO[m.situacao]}` : ""}</small>
        {m.situacao === "falhou" && <button className="cp-tentar" onClick={() => tentar(m.id)}>Tentar de novo</button>}
      </div>
    );
  }
  return (
    <div className="cp-ele"><AvatarRosto tam={30} />
      <div className="cp-ele-balao"><div className="jt-txt"><Texto texto={m.texto} /></div>{m.t && <small>{horaDaFala(m.t)}</small>}</div>
    </div>
  );
}

export function Fio({ falas, tentar, pensando }) {
  const ref = useRef(null);
  const blocos = useMemo(() => semOPassoDeAgora(blocosDoFio(falas), pensando), [falas, pensando]);
  const seps = useMemo(() => separadores(blocos), [blocos]);
  const fim = blocos[blocos.length - 1]?.id + (blocos[blocos.length - 1]?.itens?.length ?? "");
  // igual no Claude: só desce sozinho se ele já estava lá embaixo; a mensagem que ele mesmo manda sempre desce
  const colado = useRef(true);
  const minha = falas.filter((m) => m.q === "e").at(-1)?.id;
  const minhaAntes = useRef(minha);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const mandou = minha !== minhaAntes.current; minhaAntes.current = minha;
    if (colado.current || mandou) { el.scrollTop = el.scrollHeight; colado.current = true; }
  }, [fim, blocos.length, pensando, minha]);
  const rolou = () => { const el = ref.current; if (el) colado.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40; };
  return (
    <div className="cp-fio" ref={ref} onScroll={rolou} aria-live="polite">
      {!blocos.length && <p className="suave cp-vazio">A conversa com o Jota aparece aqui assim que o Mac mandar.</p>}
      {blocos.map((b) => (
        <div className="cp-bloco" key={b.id}>
          {seps[b.id] && <div className="cp-sep" aria-hidden="true"><i />{seps[b.id]}<i /></div>}
          {b.tipo === "passos" ? <BlocoPassos b={b} /> : <Fala m={b.m} tentar={tentar} />}
        </div>
      ))}
      {pensando && <div className="cp-ele cp-pensando" role="status"><AvatarRosto tam={30} /><div className="cp-ele-balao"><i aria-hidden="true"><b /><b /><b /></i>{pensando}</div></div>}
    </div>
  );
}

// a barra de fala: vazio = microfone; falando, o texto aparece na hora e o botão (quadrado) só PARA (Joel, 09/12: no Mac
// não manda sozinho, ele lê antes); com texto, vira Enviar. Enter envia, Shift + Enter pula linha.
// `paraEManda` (celular, etapa 6) ficou DESLIGADO na auditoria (Joel, 11/12: "só para, igual ao Mac"); a opção continua aqui.
// Perguntas prontas (auditoria #2): um toque não manda na hora; espera 5 s com Desfazer e "Já" (como o pedido de
// Demandas), e um segundo toque não manda de novo. Fechar a conversa no meio da espera manda (ele já escolheu).
// "Responder falando" vale UMA vez: o mesmo pedido não liga o mic de novo quando a barra remonta (trocar de vista,
// reabrir a conversa). Revisão independente da etapa 6, 11/12/2026.
const FALAR_USADOS = new Set();
export const usarFalar = (falar) => { if (!falar || FALAR_USADOS.has(falar)) return false; FALAR_USADOS.add(falar); return true; };
export function BarraDeFala({ j, falar = 0, foco, paraEManda = false }) {
  const [t, setT] = useState(() => { try { return localStorage.getItem(RASCUNHO) ?? ""; } catch { return ""; } });
  const ref = useRef(null);
  useEffect(() => { try { localStorage.setItem(RASCUNHO, t); } catch { /* cheio */ } }, [t]);
  useEffect(() => { if (foco) ref.current?.focus(); }, [foco]);
  const ditado = useDitado(setT);
  const ouvindo = ditado.ouvindo;
  const falarVisto = useRef(0);
  useEffect(() => { if (falar && falar !== falarVisto.current) { falarVisto.current = falar; if (usarFalar(falar) && !ditado.ouvindo) ditado.comecar(t); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [falar]);
  // o relógio do "Ouvindo · 0:07"
  const [desde, setDesde] = useState(null);
  const [, tique] = useState(0);
  useEffect(() => { setDesde(ouvindo ? Date.now() : null); if (!ouvindo) return undefined; const k = setInterval(() => tique((x) => x + 1), 1000); return () => clearInterval(k); }, [ouvindo]);
  const [pronta, setPronta] = useState(null); // { texto, fim }
  const prontaRef = useRef(null);
  useTravaRecarregar(!!pronta, "uma pergunta pronta está na contagem do Desfazer");
  useTravaRecarregar(ouvindo, "o microfone da conversa está ouvindo");
  const jRef = useRef(j);
  jRef.current = j;
  const soltarPronta = () => { const p = prontaRef.current; if (!p) return; prontaRef.current = null; setPronta(null); jRef.current.enviar(p.texto); };
  // a pergunta pronta que está esperando sai antes do que ele digitou (a ordem chega certa ao Jota)
  const mandar = (texto = t) => { if (ditado.ouvindo) ditado.parar(); soltarPronta(); if (j.enviar(texto) && texto === t) setT(""); };
  const escolherPronta = (a) => { if (prontaRef.current) return; const p = { texto: a, fim: Date.now() + 5000 }; prontaRef.current = p; setPronta(p); };
  const desfazerPronta = () => { prontaRef.current = null; setPronta(null); };
  useEffect(() => {
    if (!pronta) return undefined;
    const k = setInterval(() => { if (Date.now() >= pronta.fim) soltarPronta(); else tique((x) => x + 1); }, 250);
    return () => clearInterval(k);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pronta]);
  useEffect(() => () => soltarPronta(), []); // eslint-disable-line react-hooks/exhaustive-deps
  // escondeu o app (bloqueou a tela, trocou de app): manda na hora, como o pedido de Demandas; o Android pode congelar o relógio
  useEffect(() => {
    const f = () => { if (document.visibilityState === "hidden") soltarPronta(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const virouMic = !t.trim() || ouvindo;
  return (
    <>
      {ditado.erro && <p className="aviso-erro cp-erro" role="alert">{ditado.erro}</p>}
      {pronta ? (
        <div className="contagem cp-contagem" role="status">
          <span>Mandando “{pronta.texto}” em {Math.max(1, Math.ceil((pronta.fim - Date.now()) / 1000))} s</span>
          <button className="botao" onClick={desfazerPronta}>Desfazer</button>
          <button className="botao" onClick={soltarPronta}>Já</button>
        </div>
      ) : (
        <div className="cp-atalhos" aria-label="Perguntas prontas">
          {atalhosDePergunta(painelComJota({ lista: j.lista, renders: j.renders, agoras: j.agoras, outros: j.andamentos })).map((a) => (
            <button key={a} className="cp-atalho" onClick={() => escolherPronta(a)} title="Mandar esta pergunta ao Jota (dá 5 s para desfazer)">{a}</button>
          ))}
        </div>
      )}
      <div className={`cp-barra${ouvindo ? " ouvindo" : ""}`}>
        <div className="cp-barra-tx">
          {ouvindo && <span className="cp-ouvindo"><span className="cp-rec" aria-hidden="true" />Ouvindo · {relogioDaFala(Date.now() - (desde ?? Date.now()))}</span>}
          <textarea ref={ref} rows={1} value={t} placeholder={ouvindo ? "Pode falar…" : "Falar com o Jota…"} aria-label="Mensagem para o Jota"
            onChange={(e) => { if (ouvindo) ditado.parar(); setT(e.target.value); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); mandar(); } }} />
        </div>
        {ouvindo && <span className="cp-onda" aria-hidden="true">{[12, 22, 28, 18, 24, 10].map((h, i) => <i key={i} style={{ height: h, animationDelay: `${i * 0.12}s` }} />)}</span>}
        {virouMic
          ? <button className={`cp-mic${ouvindo ? " ouvindo" : ""}`} onClick={() => (ouvindo ? (paraEManda ? mandar() : ditado.parar()) : ditado.comecar(t))} aria-label={ouvindo ? (paraEManda ? "Parar e enviar ao Jota" : "Parar de gravar") : "Falar com o Jota"} aria-pressed={ouvindo} title={ouvindo ? (paraEManda ? "Parar e enviar" : "Parar (você lê antes de mandar)") : "Falar"}>
            {ouvindo ? <span className="cp-parar" /> : IconeT("mic", 22, 2.2)}</button>
          : <button className="cp-mic" onClick={() => mandar()} aria-label="Enviar ao Jota" title="Enviar (Enter)">{IconeT("enviar", 22, 2.6)}</button>}
      </div>
    </>
  );
}

// o cartão "Agora": o que ele está editando e a fila, na ordem dele (~min só com render que diz quanto falta)
function Agora({ p }) {
  const l = [...p.editando.map((x) => ({ ...x, vivo: true })), ...p.fila.map((x) => ({ ...x, vivo: false }))];
  if (!l.length) return null;
  return (
    <div className="cp-agora">
      <div className="cp-agora-cab"><span>Agora</span><span className="suave">na ordem do Jota</span></div>
      {l.slice(0, 3).map((x, i) => (
        <div className="cp-agora-it" key={x.id}>
          <div className="cp-agora-linha"><span className={`cp-n${x.vivo ? " vivo" : ""}`}>{i + 1}</span><b title={x.item.nome}>{x.nome}</b>
            <span className="suave">{x.vivo ? (x.render ?? x.etiqueta) : i === p.editando.length ? `logo depois · ${x.etiqueta}` : x.etiqueta}</span>
            {x.min != null && <span className="cp-min">~{x.min} min</span>}</div>
          {x.vivo && Number.isFinite(x.pct) && <span className="cp-agora-tri" aria-hidden="true"><i style={{ width: `${Math.max(3, x.pct)}%` }} /></span>}
        </div>
      ))}
      {l.length > 3 && <span className="suave cp-agora-mais">+ {l.length - 3} depois</span>}
    </div>
  );
}

export function ConversaPop({ j, cena, onFechar, falar }) {
  useEffect(() => { const k = (e) => { if (e.key === "Escape") onFechar(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onFechar]);
  const p = useMemo(() => painelComJota({ lista: j.lista, renders: j.renders, agoras: j.agoras, outros: j.andamentos }), [j.lista, j.renders, j.agoras, j.andamentos]);
  const fora = j.estado.tom === "fora" || j.estado.tom === "nao-sei";
  return (
    <div className="cp-veu" onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <section className="cp" role="dialog" aria-modal="true" aria-label="Conversa com o Jota">
        <header className="cp-cab">
          <div className="cp-quem"><h2 className="wm">Jota</h2><span className={`cp-estado${fora ? ` ${j.estado.tom}` : ""}`}>{fora ? j.estado.texto : p.resumo}</span></div>
          <div className={`jt-palco cp-cena ${cena}`} role="img" aria-label={`O Jota: ${j.estado.texto}`}><CenaJota estado={cena} pct={j.renders[0]?.pct ?? null} /></div>
          <button className="cp-fechar" onClick={onFechar} aria-label="Fechar a conversa">{IconeT("x", 18, 2.6)}</button>
        </header>
        <Agora p={p} />
        <Fio falas={j.falas} tentar={j.tentarDeNovo} pensando={j.pensando} />
        <BarraDeFala j={j} falar={falar} foco />
        <p className="cp-nota">Falar vem primeiro. Conversa longa, com foto e vídeo: no Claude.</p>
      </section>
    </div>
  );
}
