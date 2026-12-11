// O olhinho no Mac (Studio novo, etapa 3, 11/12/2026; quadro Tela-Mac-Olhinho): o resumo da edição de uma conversa do
// Jota numa folha à direita, por cima de tudo. Só para olhar: nada aqui escreve na conversa. Lê a mesma conversa
// espiada de sempre (useEspiar: o pedido de espiar deste aparelho, que vence sozinho) e junta com o que o app já tem.
// O fio inteiro continua aqui, na linha do tempo (cada item abre); a janela antiga fica em Espiar.jsx (OLHINHO_NOVO).
import { useEffect, useMemo, useState } from "react";
import { IconeT } from "../marca.jsx";
import { lerEnviados } from "../revisao/comOJota.js";
import { tempoCurto } from "../revisao/celular.js";
import { Passo } from "./Espiar.jsx";
import { estadoDaFilha, haQuanto } from "./espiar.js";
import { resumoDaEdicao } from "./olhinho.js";
import Texto from "./Texto.jsx";
import { useEspiar } from "./useEspiar.js";

function Etapas({ etapas }) {
  if (!etapas.length) return null;
  return (
    <ol className="ol-etapas" style={{ gridTemplateColumns: `repeat(${etapas.length}, minmax(0, 1fr))` }}>
      {etapas.map((e, i) => (
        <li key={`${e.nome}-${i}`} className={e.estado}>
          {i < etapas.length - 1 && <i className={`ol-liga ${e.estado}`} aria-hidden="true" />}
          <span className="ol-bola" aria-hidden="true">{e.estado === "feita" ? IconeT("aprovado", 15, 3.2) : e.estado === "fazendo" ? IconeT("fila", 18, 2.6) : <span className="ol-bola-ponto" />}</span>
          <b>{e.nome}</b><span>{e.rotulo}</span>
        </li>
      ))}
    </ol>
  );
}

function ItemDoTempo({ x, ultimoFeito }) {
  const [aberto, setAberto] = useState(false);
  const abre = !!(x.passos?.length || (x.texto && x.resto));
  const miolo = (
    <>
      {x.tipo !== "depois" && <i className={`ol-tempo-fio${ultimoFeito ? " ate-agora" : ""}`} aria-hidden="true" />}
      <span className={`ol-tempo-bola ${x.tipo}`} aria-hidden="true">{x.tipo === "feito" ? IconeT("aprovado", 12, 3.4) : x.tipo === "agora" || x.tipo === "parado" ? <span /> : null}</span>
      <span className="ol-tempo-tx"><b>{x.titulo}</b>{x.resto && <span className="suave"> {x.resto}</span>}</span>
      <span className={`ol-tempo-hora ${x.tipo}`}>{x.hora}</span>
    </>
  );
  return (
    <li className={`ol-tempo ${x.tipo}${aberto ? " aberto" : ""}`}>
      {abre ? <button className="ol-tempo-linha" onClick={() => setAberto((a) => !a)} aria-expanded={aberto}>{miolo}</button> : <div className="ol-tempo-linha">{miolo}</div>}
      {aberto && (x.passos ? <ul className="esp-passos ol-tempo-passos">{x.passos.map((p) => <Passo key={p.id} p={p} />)}</ul>
        : <div className="ol-tempo-texto jt-txt"><Texto texto={x.texto} /></div>)}
    </li>
  );
}

export function Olhinho({ item, r, renders, previsto = null, onFechar, falarComJota }) {
  const { filha, pedido } = useEspiar(item.id);
  const [, tique] = useState(0);
  useEffect(() => { const t = setInterval(() => tique((x) => x + 1), 5000); return () => clearInterval(t); }, []); // "há N s" anda
  useEffect(() => { const k = (e) => { if (e.key === "Escape") onFechar(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onFechar]);
  const enviados = useMemo(() => lerEnviados(), []);
  const s = resumoDaEdicao({ item, filha, lista: r?.lista, detalhe: r?.detalhe, capas: r?.capas, renders, enviados, previsto });
  const est = pedido === "falhou" && !filha ? { tom: "fora", texto: "sem contato com a nuvem" } : estadoDaFilha(filha);
  const feitos = s.linha.filter((x) => x.tipo === "feito").length;
  const aviso = !filha ? (pedido === "falhou" ? "Sem contato com a nuvem agora. Tento de novo sozinho." : "Pedindo ao Mac a conversa… aparece em alguns segundos.")
    : filha.naoAchei ? "O Mac não achou esta conversa. Ela pode ter sido apagada ou ainda não ter começado."
      : !s.linha.length ? "Esta conversa ainda não começou a trabalhar." : null;
  return (
    <div className="ol-veu" onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <section className="ol-folha" role="dialog" aria-modal="true" aria-label={`Resumo da edição: ${s.nome}`}>
        <header className="ol-cab">
          {s.capa ? <span className="ol-capa" style={{ backgroundImage: `url("${s.capa}")` }} aria-hidden="true" />
            : <span className={`ol-capa vazia ag-${s.ag ?? "outra"}`} aria-hidden="true">{IconeT("revisao", 20, 2.4)}</span>}
          <div className="ol-quem">
            <div className="ol-cima">
              <span className={`bolinha pequena ag-${s.ag ?? "outra"}`} aria-hidden="true">{s.sigla}</span>
              {s.cima && <span className="ol-cima-tx">{s.cima}</span>}
              {s.rodada && <span className="ol-rodada">↻ {s.rodada}ª rodada</span>}
            </div>
            <h2 className="wm">{s.nome}</h2>
            <p className="ol-sub">
              <span className={`jt-estado ${est.tom}`}><span className="ponto" aria-hidden="true" />{est.texto}</span>
              {s.sub && <span className="suave">· {s.sub}</span>}
            </p>
          </div>
          <button className="ol-fechar" onClick={onFechar} aria-label="Fechar o resumo">{IconeT("x", 18, 2.6)}</button>
        </header>

        {(s.min != null || s.etapas.length || s.etapaAgora) && (
          <div className="ol-poco ol-quando">
            <div className="ol-quanto">
              {s.min != null
                ? <><span className="ol-min wm">~{s.min} <small>min</small></span><span className="suave">pronto por volta de <b>{s.hora}</b></span></>
                : <span className="ol-agora-tx">{s.etapaAgora ?? "Andando"}</span>}
              {filha?.ultimo && <span className="ol-atual">atualizado {haQuanto(filha.ultimo)}</span>}
            </div>
            {s.pct != null && <span className={`sn-tri ol-tri ${s.ag ?? ""}`} role="progressbar" aria-label="Quanto já andou" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(s.pct)}><b style={{ width: `${Math.max(3, s.pct)}%` }} /></span>}
            <Etapas etapas={s.etapas} />
            {s.min != null && s.etapaAgora && <p className="ol-etapa-agora suave">{s.etapaAgora}</p>}
          </div>
        )}

        <div className="ol-feito">
          <h3 className="sn-rotulo">O que ele fez{filha?.antes > 0 && <span>· {filha.antes} itens mais antigos ficaram no Mac</span>}</h3>
          {aviso ? <p className="suave ol-vazio">{aviso}</p> : (
            <ol className="ol-linha" aria-live="polite">
              {s.linha.map((x, i) => <ItemDoTempo key={x.id} x={x} ultimoFeito={x.tipo === "feito" && i === feitos - 1} />)}
            </ol>
          )}
        </div>

        {(s.escolha || s.recado) && (
          <div className="ol-notas">
            {s.escolha && (
              <div className="ol-poco ol-nota escolha">
                <div className="ol-nota-cab"><span className="ol-nota-ic" aria-hidden="true">{IconeT("musica", 15, 2.4)}</span><b>Escolha criativa</b></div>
                <p>{s.escolha.texto}</p>
                {s.escolha.mais > 0 && <span className="suave ol-mais">e mais {s.escolha.mais} no editor</span>}
              </div>
            )}
            {s.recado && (
              <div className="ol-poco ol-nota recado">
                <div className="ol-nota-cab"><span className="ol-nota-ic" aria-hidden="true"><b>!</b></span><b>Recado para você</b></div>
                <p>{s.recado.texto}</p>
                {s.recado.de != null && <span className="ol-em">{IconeT("fila", 13, 2.6)}em {tempoCurto(s.recado.de)}{s.recado.onde ? ` · ${s.recado.onde}` : ""}</span>}
                {s.recado.mais > 0 && <span className="suave ol-mais">e mais {s.recado.mais} no editor</span>}
              </div>
            )}
          </div>
        )}

        <footer className="ol-pe">
          <span className="ol-so-olhar">{IconeT("olho", 18, 2.4)}Só para olhar</span>
          <button className="ol-falar" onClick={falarComJota}>{IconeT("mic", 20, 2.2)}Falar com o Jota</button>
        </footer>
      </section>
    </div>
  );
}
