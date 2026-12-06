// O texto do Jota desenhado com elementos de verdade (nunca innerHTML): parágrafo, título, lista, tabela, código.
import { blocos, pedacos } from "./logica.js";

function Linha({ texto }) {
  return pedacos(texto).map((p, i) => (
    p.t === "b" ? <b key={i}>{p.v}</b>
      : p.t === "code" ? <code key={i}>{p.v}</code>
        : p.t === "a" ? <a key={i} href={p.href} target="_blank" rel="noreferrer noopener">{p.code ? <code>{p.v}</code> : p.v}</a>
          : <span key={i}>{p.v}</span>
  ));
}

export default function Texto({ texto }) {
  return blocos(texto).map((b, i) => {
    if (b.tipo === "h") return <p key={i} className="jt-h"><b><Linha texto={b.texto} /></b></p>;
    if (b.tipo === "ul") return <ul key={i}>{b.itens.map((x, j) => <li key={j}><Linha texto={x} /></li>)}</ul>;
    if (b.tipo === "ol") return <ol key={i}>{b.itens.map((x, j) => <li key={j}><Linha texto={x} /></li>)}</ol>;
    if (b.tipo === "codigo") return <pre key={i}><code>{b.texto}</code></pre>;
    if (b.tipo === "tabela") {
      return (
        <div key={i} className="jt-tabela"><table>
          <thead><tr>{b.cab.map((c, j) => <th key={j}><Linha texto={c} /></th>)}</tr></thead>
          <tbody>{b.corpo.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}><Linha texto={c} /></td>)}</tr>)}</tbody>
        </table></div>
      );
    }
    return <p key={i}>{b.linhas.map((l, j) => <span key={j}>{j > 0 && <br />}<Linha texto={l} /></span>)}</p>;
  });
}
