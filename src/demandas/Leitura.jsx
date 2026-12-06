import React, { useCallback, useEffect, useRef, useState } from "react";
import { AGENCIAS, ESTADOS_JOTA, partesComLinks, prazoInfo, quandoCurto } from "./logica.js";
import { lerCard } from "./nuvem.js";
import { SIGLAS } from "../casca-logica.js";
import { Icone } from "../marca.jsx";

// Janela de leitura de um card (Joel, 04/12/2026): o que está escrito no ClickUp ou no Trello, para conferir a
// demanda sem sair do Studio. SÓ LEITURA: nada aqui comenta, move ou marca. Abre na hora com o que a lista já
// tem (nome, prazo, descrição) e busca o resto (links, anexos, comentários, movimentos) no porteiro da nuvem.
// O que já foi lido fica guardado enquanto o app está aberto: reabrir mostra na hora e atualiza por trás.
const lidos = new Map();
// C34 (06/12/2026): só endereço http(s) vira link (o que vem do ClickUp e do Trello não passa direto para o href)
const linkSeguro = (u) => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : null);

const Texto = ({ children }) => (
  <p className="lt-texto">
    {partesComLinks(children).map((p, i) => (linkSeguro(p.url)
      ? <a key={i} href={linkSeguro(p.url)} target="_blank" rel="noreferrer" title={p.url}>{p.texto}</a>
      : <React.Fragment key={i}>{p.texto}</React.Fragment>))}
  </p>
);

function Eventos({ lista }) {
  return (
    <ol className="lt-eventos">
      {lista.map((e, i) => (
        <li key={i} className={e.tipo === "comentario" ? "ev" : "ev leve"}>
          <span className="ev-topo"><b>{e.quem}</b>{e.tipo === "moveu" ? " moveu o card" : e.tipo === "anexou" ? " anexou" : ""}{e.quando ? <span className="fraco"> · {quandoCurto(e.quando)}</span> : null}</span>
          {e.tipo === "comentario" ? <div className="ev-fala"><Texto>{e.texto}</Texto></div> : <span className="ev-texto">{e.texto}</span>}
        </li>
      ))}
    </ol>
  );
}

export default function Leitura({ card, secao, estadoJota, aoFechar, embutida = false }) {
  const [det, setDet] = useState(() => lidos.get(card.id) ?? null);
  const [estado, setEstado] = useState("lendo"); // lendo | ok | erro
  const [erro, setErro] = useState("");
  const fechar = useRef(null);
  const vez = useRef(0);

  const buscar = useCallback(async () => {
    const minha = ++vez.current;
    setEstado("lendo"); setErro("");
    try {
      const d = await lerCard(card.id);
      if (minha !== vez.current) return;
      lidos.set(card.id, d); setDet(d); setEstado("ok");
    } catch (e) {
      if (minha !== vez.current) return;
      setErro(/Não consegui/.test(e?.message ?? "") ? e.message : "Não consegui ler os comentários agora. Confira a internet e tente de novo.");
      setEstado("erro");
    }
  }, [card.id]);

  useEffect(() => { buscar(); return () => { vez.current++; }; }, [buscar]);
  useEffect(() => {
    fechar.current?.focus();
    const tecla = (e) => { if (e.key === "Escape") { e.stopPropagation(); aoFechar(); } };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aoFechar]);

  const ag = AGENCIAS[card.ag]?.nome ?? card.ag;
  const fonte = card.id.startsWith("clickup:") ? "ClickUp" : "Trello";
  const desc = det?.desc ?? card.desc ?? "";
  const prazo = det?.prazo ?? card.prazo;
  const pz = prazoInfo(prazo);
  const eventos = det?.eventos ?? [];
  const comentarios = eventos.filter((e) => e.tipo === "comentario").length;
  const lendo = estado === "lendo";

  // embutida (toque largo, 05/12/2026): a leitura mora no painel da direita, sem o fundo escuro por cima
  const Fundo = embutida ? React.Fragment : "div";
  const fundo = embutida ? {} : { className: "leitura-fundo", onClick: (e) => e.target === e.currentTarget && aoFechar() };
  return (
    <Fundo {...fundo}>
      <div className={`leitura${embutida ? " embutida" : ""}`} role={embutida ? "region" : "dialog"} aria-modal={embutida ? undefined : "true"} aria-label={`Card ${card.cli}`}>
        <header className="lt-cabeca">
          <span className={`bolinha ag-${card.ag}`} aria-hidden="true">{SIGLAS[card.ag] ?? ""}</span>
          <div className="lt-titulo">
            <span className="fraco pequeno">{ag} · {det?.lista || secao || fonte}</span>
            <h2>{card.cli}</h2>
            {card.tit && <p className="suave">{card.tit}</p>}
            <div className="lt-meta">
              {estadoJota && <span className={`etiqueta tom-${ESTADOS_JOTA[estadoJota].tom}`}>{ESTADOS_JOTA[estadoJota].texto}</span>}
              {card.alt && <span className="etiqueta tom-alt">alteração</span>}
              {(det?.etiquetas ?? []).map((t) => <span key={t} className="etiqueta tom-neutro">{t}</span>)}
              <span className={`prazo solto${pz.urgente && !card.feito ? " urgente" : ""}`}>{card.feito ? "concluído" : pz.texto}</span>
            </div>
          </div>
          {linkSeguro(card.url) && <a className="botao" href={linkSeguro(card.url)} target="_blank" rel="noreferrer">Abrir no {fonte} {Icone.abrir}</a>}
          <button ref={fechar} className="botao so-icone fechar" onClick={aoFechar} aria-label="Fechar" title="Fechar (Esc)">{Icone.x}</button>
        </header>

        <div className="lt-corpo">
          <div className="lt-col">
            <section>
              <h3>Descrição</h3>
              {desc ? <Texto>{desc}</Texto> : <p className="vazio">{lendo && !det ? "Lendo…" : "Nada escrito na descrição deste card."}</p>}
            </section>
            {det?.pai && (det.pai.desc || det.pai.eventos.length > 0) && (
              <section>
                <h3>Card da semana · {det.pai.nome}</h3>
                {det.pai.desc ? <Texto>{det.pai.desc}</Texto> : <p className="vazio">Nada escrito na descrição da semana.</p>}
                {det.pai.eventos.length > 0 && <Eventos lista={det.pai.eventos} />}
              </section>
            )}
            {det && det.anexos.length > 0 && (
              <section>
                <h3>Anexos <span className="fraco">{det.anexos.length}</span></h3>
                <ul className="lt-anexos">
                  {det.anexos.map((a, i) => (
                    <li key={i}>
                      {linkSeguro(a.url) ? <a href={linkSeguro(a.url)} target="_blank" rel="noreferrer">{a.nome}</a> : <span>{a.nome}</span>}
                      {a.quando && <span className="fraco"> · {quandoCurto(a.quando)}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          <div className="lt-col lt-lado">
            <section>
              <h3>Comentários e atividade {det && <span className="fraco">{comentarios === 1 ? "1 comentário" : `${comentarios} comentários`}</span>}</h3>
              {estado === "erro" && (
                <div className="faixa neutro"><span>{erro}</span><button className="botao" onClick={buscar}>Tentar de novo</button></div>
              )}
              {lendo && !det && <p className="vazio" role="status">Lendo os comentários…</p>}
              {det && eventos.length === 0 && <p className="vazio">Nenhum comentário neste card.</p>}
              {eventos.length > 0 && <Eventos lista={eventos} />}
            </section>
          </div>
        </div>
      </div>
    </Fundo>
  );
}
