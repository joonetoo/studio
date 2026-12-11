import React, { useEffect, useRef, useState } from "react";
import { useTravaRecarregar } from "../recarregar.js";
import { clienteDoCard, lerValor, reaisCurto, valorDoCard } from "../revisao/valores.js";

// A faixa "Valor no Ritmo" embaixo do card de um cliente fixo em Demandas (Joel, 10/12/2026; mockup aprovado
// https://claude.ai/artifact/UCvydMdwSEBkW4xfNwUuBu). Vazio = o padrão do cliente, como sempre. "Mudar" abre o campo;
// "Lembrar para todo vídeo de <cliente>" grava a regra do cliente final (vale para todo vídeo dele), senão vale só para
// este card (uma vez). Quem grava é useValores (condicional ao carimbo, nunca por cima de formato estranho).
export default function ValorFicha({ card, valores, padroes, celular }) {
  const atual = valorDoCard(valores?.vals, card);
  const pad = Number(padroes?.[card.ag]);
  const temPad = Number.isFinite(pad) && pad > 0;
  const cliente = clienteDoCard(card);
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState("");
  const [lembrar, setLembrar] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  useTravaRecarregar(editando, "um valor está aberto para editar");
  useTravaRecarregar(ocupado, "um valor está gravando", true);
  const [erro, setErro] = useState("");
  const campo = useRef(null);
  useEffect(() => { if (editando) campo.current?.focus(); }, [editando]);

  if (!valores) return null;
  const abrir = () => {
    setTexto(atual ? String(atual.valor).replace(".", ",") : "");
    setLembrar(atual ? atual.de === "cliente" : true);
    setErro(""); setEditando(true);
  };
  const gravar = async (escolha) => {
    setOcupado(true); setErro("");
    try { await valores.guardar(card, escolha); setEditando(false); }
    catch (e) { setErro(`Não guardei: ${e?.message ?? "sem conexão"}. Tente de novo.`); }
    finally { setOcupado(false); }
  };
  const guardar = () => {
    const n = lerValor(texto);
    if (n === null) { setErro("Digite um valor, por exemplo 30."); return; }
    gravar({ valor: n, lembrar });
  };
  const fora = atual && (!temPad || Math.abs(atual.valor - pad) >= 0.005);

  if (valores.vals === null) return <div className="dm-valor"><span className="dm-valor-rot">Valor no Ritmo</span><span className="suave">não consegui ler os valores anotados</span></div>;
  if (!editando) {
    return (
      <div className="dm-valor">
        <span className="visualmente-oculto">Valor no Ritmo:</span>
        {atual
          ? <span className={`dm-valor-pil${fora ? " fora" : ""}`}>{reaisCurto(atual.valor)}{fora && temPad && <small>padrão {reaisCurto(pad)}</small>}</span>
          : <span className="dm-valor-pil">{temPad ? reaisCurto(pad) : "padrão"}{temPad && <small>padrão</small>}</span>}
        <button className={celular ? "botao pequeno" : "dm-valor-mudar"} onClick={abrir} aria-label={`Mudar o valor no Ritmo de ${card.cli}`}>{celular ? "Mudar valor" : "Mudar"}</button>
        {atual && <span className="dm-valor-nota">{fora ? "Fora do padrão" : "Anotado"}{atual.de === "cliente" ? `: vale para todo vídeo de ${cliente}` : ": só neste vídeo"}</span>}
      </div>
    );
  }
  return (
    <div className="dm-valor editando" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setEditando(false); } }}>
      <label className="dm-valor-linha">
        <span className="dm-valor-rot">Valor no Ritmo</span>
        <span className="dm-valor-campo"><span aria-hidden="true">R$</span>
          <input ref={campo} inputMode="decimal" value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") guardar(); }} aria-label={`Valor no Ritmo de ${card.cli}, em reais`} disabled={ocupado} />
        </span>
        {temPad && <span className="dm-valor-pad">padrão {reaisCurto(pad)}</span>}
      </label>
      <label className="dm-valor-lembrar">
        <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} disabled={ocupado} />
        <span>Lembrar para todo vídeo de {cliente}</span>
      </label>
      {erro && <span className="rv-erro" role="alert">{erro}</span>}
      <div className="dm-valor-botoes">
        <button className="botao tinta" disabled={ocupado} onClick={guardar}>{ocupado ? "Guardando…" : "Guardar"}</button>
        {atual && <button className="botao" disabled={ocupado} onClick={() => gravar({ valor: null, lembrar: atual.de === "cliente" })}>Voltar ao padrão</button>}
        <button className="botao leve" disabled={ocupado} onClick={() => setEditando(false)}>Cancelar</button>
      </div>
    </div>
  );
}
