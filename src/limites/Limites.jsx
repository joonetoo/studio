import React, { useCallback, useEffect, useRef, useState } from "react";
import { montarLimites } from "./logica.js";
import { useLimites } from "./useLimites.js";

// Limites do Claude (pedido do Joel, 05/12/2026; jeito A aprovado nos dois): um indicador pequeno que, ao tocar,
// abre as três barras listradas. Mac: na lateral, abre um menuzinho ao lado. Celular: no topo, abre uma folha.

function Barras({ m }) {
  if (m.nada) return <p className="lim-vazio">Ainda não chegou nenhuma leitura do Mac. Ela aparece quando o Claude estiver aberto lá.</p>;
  return (
    <div className="lim-barras">
      {m.barras.map((b) => (
        <div key={b.id} className={`lim-med ${b.cor}${m.velho || b.velho ? " velho" : ""}`}>
          <div className="lim-med-topo"><b>{b.nome}</b><em>{b.pct}%</em></div>
          <div className={`rv-barra lim-barra ${b.cor}`} role="img" aria-label={`${b.nome}: ${b.pct}%`}><span style={{ width: `${Math.min(100, b.pct)}%` }} /></div>
          {(b.info || b.nota) && <div className={`lim-info${b.forte ? " forte" : ""}`}>{[b.info, b.nota].filter(Boolean).join(" · ")}</div>}
        </div>
      ))}
      {m.estourado && !m.velho && <p className="lim-aviso vermelho">Limite {m.estourado.id === "sessao" ? "da sessão" : "da semana"} acabou. O Jota volta {m.estourado.info?.replace(/^parado até /, "às ")}.</p>}
      {m.velho && <p className="lim-aviso cinza">{m.lido ? `Última leitura: ${m.lido.replace(/^lido /, "")}.` : "Sem leitura."} O Mac está desligado ou o Claude está fechado, então esses números podem estar velhos.</p>}
    </div>
  );
}

const Mini = ({ m }) => (
  <span className="lim-mini" aria-hidden="true">
    {m.barras.map((b) => <span key={b.id} className={`lim-mini-b ${m.velho ? "cinza" : b.cor}`}><span style={{ width: `${Math.min(100, b.pct)}%` }} /></span>)}
  </span>
);

const Cabeca = ({ m }) => (
  <div className="lim-cab"><b>Limites do Claude</b>{m.atualizado && <small>{m.atualizado}</small>}</div>
);

// Mac: o indicador na lateral e o menuzinho que abre ao lado
export function LimitesMac({ fina = false, topo = false }) {
  const { valor, agora, atualizar } = useLimites();
  const m = montarLimites(valor, agora);
  const [aberto, setAberto] = useState(false);
  const caixa = useRef(null);
  useEffect(() => {
    if (!aberto) return;
    atualizar();
    const fora = (e) => { if (caixa.current && !caixa.current.contains(e.target)) setAberto(false); };
    const esc = (e) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("pointerdown", fora);
    window.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", fora); window.removeEventListener("keydown", esc); };
  }, [aberto, atualizar]);
  const pct = m.maior ? `${m.maior.pct}%` : "–";
  return (
    <div className={`lim-mac${fina ? " fina" : ""}${topo ? " no-topo" : ""}`} ref={caixa}>
      <button className={`lim-indic${aberto ? " aberto" : ""}${m.velho ? " velho" : ""} ${m.maior && !m.velho ? m.maior.cor : ""}`} onClick={() => setAberto((a) => !a)}
        aria-expanded={aberto} aria-label={`Limites do Claude${m.maior ? `: o maior está em ${pct}` : ""}`} title={fina ? "Limites do Claude" : undefined}>
        {fina ? <><span className="trilho-ic">{!m.nada && <Mini m={m} />}<span className="lim-pct">{pct}</span></span><span className="trilho-nome">Claude</span></>
          : <>{!m.nada && <Mini m={m} />}{!topo && <span className="lim-rot">Claude</span>}<span className="lim-pct">{pct}</span></>}
      </button>
      {aberto && (
        <div className="lim-menu" role="dialog" aria-label="Limites do Claude">
          <Cabeca m={m} />
          <Barras m={m} />
          <div className="lim-rod"><span>contexto, sessão e semana</span><span>atualiza a cada 30 s</span></div>
        </div>
      )}
    </div>
  );
}

// Celular: a bolinha no topo e a folha (o voltar do Android fecha)
export function LimitesCelular() {
  const { valor, agora, atualizar } = useLimites();
  const m = montarLimites(valor, agora);
  const [aberta, setAberta] = useState(() => { try { return !!window.history.state?.folhaLimites; } catch { return false; } });
  const abrir = () => { try { window.history.pushState({ folhaLimites: 1 }, ""); } catch { /* ok */ } setAberta(true); atualizar(); };
  const fechar = useCallback(() => { setAberta(false); try { if (window.history.state?.folhaLimites) window.history.back(); } catch { /* ok */ } }, []);
  useEffect(() => { const v = () => setAberta(!!window.history.state?.folhaLimites); window.addEventListener("popstate", v); return () => window.removeEventListener("popstate", v); }, []);
  return (
    <>
      <button className={`lim-chip${m.velho ? " velho" : ""} ${m.maior && !m.velho ? m.maior.cor : ""}`} onClick={abrir} aria-label={`Limites do Claude${m.maior ? `: o maior está em ${m.maior.pct}%` : ""}`}>
        {!m.nada && <Mini m={m} />}<span className="lim-pct">{m.maior ? `${m.maior.pct}%` : "–"}</span>
      </button>
      {aberta && (
        <div className="folha-fundo" onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}>
          <div className="folha lim-folha" role="dialog" aria-modal="true" aria-label="Limites do Claude">
            <span className="alca" aria-hidden="true" />
            <Cabeca m={m} />
            <Barras m={m} />
          </div>
        </div>
      )}
    </>
  );
}
