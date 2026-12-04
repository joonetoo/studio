import React, { useMemo } from "react";
import { ESTADOS_JOTA, horaCurta } from "./demandas/logica.js";
import { comOJota, nomeDoVideo, prontosParaRevisar, SIGLAS } from "./casca-logica.js";
import { Icone } from "./marca.jsx";

// Aba Revisão, etapa 1: mostra o que está pronto para revisar e o que está com o Jota (só leitura, pela
// FILA.md que o Mac publica) e abre o Studio de revisão de hoje. Assistir e aprovar aqui dentro é a etapa 2.
export default function Revisao({ d, celular, acordado }) {
  const colunas = d.quadros?.colunas ?? null;
  const jota = d.mac?.jota ?? null;
  const prontos = useMemo(() => prontosParaRevisar(colunas, jota), [colunas, jota]);
  const fila = useMemo(() => comOJota(colunas, jota), [colunas, jota]);
  // no Mac o Studio de revisão mora nele mesmo; no celular, pelo Tailscale (como hoje)
  const endereco = celular ? "http://macbook-pro-de-joel:3200/" : "http://localhost:3200/";

  const linha = (c) => (
    <li className="rv-linha" key={c.id}>
      <span className={`bolinha ag-${c.ag}`} aria-hidden="true">{SIGLAS[c.ag] ?? ""}</span>
      <span className="rv-nome"><b>{nomeDoVideo(c)}</b>{c.tit && <span className="suave">{c.tit}</span>}</span>
      <span className={`etiqueta tom-${ESTADOS_JOTA[c.estado].tom}`}>{ESTADOS_JOTA[c.estado].texto}</span>
      <a className="botao" href={c.url} target="_blank" rel="noreferrer" aria-label={`Abrir o card de ${c.cli}`}>Card {Icone.abrir}</a>
    </li>
  );

  return (
    <div className="rv">
      <div className="rv-aviso">
        <p><b>Assistir e aprovar aqui dentro chega na próxima etapa.</b> Por enquanto a revisão continua no Studio de revisão{celular ? ", com o Tailscale ligado" : ""}.</p>
        <a className="botao ouro" href={endereco} target="_blank" rel="noreferrer">Abrir o Studio de revisão {Icone.abrir}</a>
      </div>
      {d.filaOk === false && <p className="faixa neutro">Não consegui ler a fila do Jota agora{d.mac?.visto ? `: a lista abaixo é a que o Mac mandou às ${horaCurta(d.mac.visto)}` : ""}.</p>}
      {d.filaOk === true && acordado === false && <p className="faixa neutro">O Mac está desligado ou dormindo. A lista abaixo é a última que ele mandou{d.mac?.visto ? `, às ${horaCurta(d.mac.visto)}` : ""}.</p>}
      {(colunas ?? []).filter((c) => c.erro).map((c) => <p className="faixa neutro" key={c.ag}><span><b>{c.nome}:</b> {c.erro} A lista pode estar incompleta{c.desde ? ` (cards da leitura das ${horaCurta(c.desde)})` : ""}.</span></p>)}
      <div className="rv-linha-topo"><span className="fraco pequeno">{d.quadros?.atualizado ? `Quadros lidos às ${horaCurta(d.quadros.atualizado)}` : ""}</span>
        <button className="botao" onClick={() => { d.atualizarQuadros(); d.atualizarFila(); }} disabled={d.lendo}>
          <span className={d.lendo ? "girando" : ""}>{Icone.atualizar}</span>{d.lendo ? "Lendo…" : "Atualizar"}</button></div>
      <section className="cartao rv-bloco">
        <h2>Para revisar<span className="conta">{prontos.length}</span></h2>
        {prontos.length ? <ul>{prontos.map(linha)}</ul> : <p className="vazio">{d.filaOk === null && !d.mac ? "Lendo a fila do Jota…" : "Nada esperando revisão agora."}</p>}
      </section>
      <section className="cartao rv-bloco">
        <h2>Com o Jota<span className="conta apagada">{fila.length}</span></h2>
        {fila.length ? <ul>{fila.map(linha)}</ul> : <p className="vazio">O Jota não está com nenhum vídeo dos quadros.</p>}
      </section>
    </div>
  );
}
