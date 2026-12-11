import React, { useEffect, useRef, useState } from "react";
import { useTravaRecarregar } from "../recarregar.js";
import { ORIGENS, lerValor, novoId, valorTexto } from "./avulsos.js";
import { prazoInfo } from "./logica.js";
import { Icone } from "../marca.jsx";

// Janela de um avulso (Joel, 05/12/2026): criar um novo, ou ver/editar um que já existe (concluir, reabrir, apagar).
// Nada grava sozinho: só "Criar", "Salvar", "Concluir", "Reabrir" e "Apagar" (este com Desfazer de 10 s, na tela de fora).
const valorNaCaixa = (v) => (v === null || v === undefined ? "" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

// Rascunho do avulso NOVO (só no celular; auditoria 06/12/2026, C15): o voltar do Android ou um toque fora fechavam a
// janela e o que estava escrito sumia. Fica no aparelho a cada mudança e volta ao reabrir; some ao Criar ou em "Descartar".
const CHAVE_RASC = "studio-avulso-rascunho-v1";
const lerRasc = () => { try { const r = JSON.parse(localStorage.getItem(CHAVE_RASC)); return r && typeof r === "object" ? r : null; } catch { return null; } };
const limparRasc = () => { try { localStorage.removeItem(CHAVE_RASC); } catch { /* ok */ } };
const temTexto = (f) => !!(f.cliente || f.valor || f.oque || f.material || f.prazo);

export default function Avulso({ avulso, aoFechar, salvar, concluir, apagar, aoPedido, noPedido, usarDitado, rascunho = false }) {
  const novo = !avulso;
  const guarda = novo && rascunho;
  const [editando, setEditando] = useState(novo);
  const [recuperou, setRecuperou] = useState(false);
  const [f, setF] = useState(() => {
    const base = { origem: avulso?.origem ?? "cliente", cliente: avulso?.cliente ?? "", valor: valorNaCaixa(avulso?.valor),
      oque: avulso?.oque ?? "", material: avulso?.material ?? "", prazo: avulso?.prazo ?? "" };
    const r = guarda ? lerRasc() : null;
    return r && temTexto(r) ? { ...base, ...Object.fromEntries(Object.keys(base).filter((k) => typeof r[k] === "string").map((k) => [k, r[k]])) } : base;
  });
  useEffect(() => { if (guarda && temTexto(f) && lerRasc()) setRecuperou(true); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => { if (!guarda) return; try { if (temTexto(f)) localStorage.setItem(CHAVE_RASC, JSON.stringify(f)); else localStorage.removeItem(CHAVE_RASC); } catch { /* ok */ } }, [guarda, f]);
  const [erro, setErro] = useState("");
  const [gravando, setGravando] = useState(false);
  useTravaRecarregar(gravando, "um avulso está gravando", true);
  const fechar = useRef(null);
  const primeiro = useRef(null);
  const muda = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const ditado = usarDitado((t) => setF((x) => ({ ...x, oque: t }))); // o mesmo microfone do Pedido ao Jota

  useEffect(() => {
    (editando ? primeiro.current : fechar.current)?.focus();
    const tecla = (e) => { if (e.key === "Escape") { e.stopPropagation(); aoFechar(); } };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aoFechar, editando]);
  const pararDitado = ditado.parar;
  useEffect(() => () => pararDitado(), [pararDitado]);

  const tentar = async (fn) => {
    setErro(""); setGravando(true);
    try { await fn(); } catch (e) { setErro(/nuvem|conex|formato|mudou/i.test(e?.message ?? "") ? `Não consegui gravar: ${e.message}. Nada foi perdido; tente de novo.` : e?.message || "Não consegui gravar agora."); }
    finally { setGravando(false); }
  };

  const enviarForm = (e) => {
    e.preventDefault();
    const valor = lerValor(f.valor);
    if (Number.isNaN(valor)) { setErro("O valor não parece um número. Ex.: 150 ou 150,00"); return; }
    const dados = { id: avulso?.id ?? novoId(), criado: avulso?.criado, origem: f.origem, cliente: f.cliente || (f.origem === "tiktok" ? "Meu TikTok" : ""),
      valor, oque: f.oque, material: f.material, prazo: f.prazo || null };
    tentar(async () => {
      await salvar(dados);
      if (guarda) limparRasc();
      if (novo) aoFechar({ criado: dados.id }); else setEditando(false);
    });
  };

  const pz = prazoInfo(avulso?.prazo ?? null);
  return (
    <div className="leitura-fundo" onClick={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className="leitura av-janela" role="dialog" aria-modal="true" aria-label={novo ? "Nova demanda avulsa" : `Avulso ${avulso.cliente}`}>
        <header className="lt-cabeca">
          <span className="bolinha ag-avulso" aria-hidden="true">AV</span>
          <div className="lt-titulo">
            <span className="fraco pequeno">Avulsos · {novo ? "nova demanda" : ORIGENS[avulso.origem]}</span>
            <h2>{novo ? "Nova demanda avulsa" : avulso.cliente}</h2>
            {!novo && !editando && (
              <div className="lt-meta">
                {avulso.concluido && <span className="etiqueta tom-neutro">concluído</span>}
                <span className="etiqueta tom-neutro">{valorTexto(avulso.valor)}</span>
                <span className={`prazo solto${pz.urgente && !avulso.concluido ? " urgente" : ""}`}>{pz.texto}</span>
              </div>
            )}
          </div>
          <button ref={fechar} className="botao so-icone fechar" onClick={() => aoFechar()} aria-label="Fechar" title="Fechar (Esc)">{Icone.x}</button>
        </header>

        {editando ? (
          <form className="av-form" onSubmit={enviarForm}>
            <fieldset className="av-campo">
              <legend>De onde veio</legend>
              <div className="av-pilulas" role="radiogroup">
                {Object.entries(ORIGENS).map(([k, nome]) => (
                  <button type="button" key={k} role="radio" aria-checked={f.origem === k} className={`botao${f.origem === k ? " ativa" : ""}`}
                    onClick={() => setF((x) => ({ ...x, origem: k, cliente: k === "tiktok" && !x.cliente ? "Meu TikTok" : x.cliente }))}>{nome}</button>
                ))}
              </div>
            </fieldset>
            <div className="av-dois">
              <label className="av-campo"><span>Cliente</span><input ref={primeiro} value={f.cliente} onChange={muda("cliente")} placeholder="Nome do cliente" maxLength={80} /></label>
              <label className="av-campo curto"><span>Valor</span><input value={f.valor} onChange={muda("valor")} inputMode="decimal" placeholder={f.origem === "tiktok" ? "sem valor" : "R$ 0,00"} />
                {/* o que vai ser gravado, antes de gravar (auditoria 06/12/2026, C06: "150.50" virava R$ 15.050,00) */}
                {(() => { const v = lerValor(f.valor); return v === null || Number.isNaN(v) ? null : <span className="fraco pequeno av-valor-lido" aria-live="polite">= {valorTexto(v)}</span>; })()}</label>
            </div>
            <label className="av-campo"><span>O que é para fazer</span>
              <textarea value={f.oque} onChange={(e) => { if (ditado?.ouvindo) ditado.parar(); muda("oque")(e); }} rows={4} maxLength={2000}
                placeholder="Ex.: 3 cortes de 30 s do vídeo de lançamento, legenda amarela, sem música." />
            </label>
            {(
              <div className="fala-linha">
                <button type="button" className={`botao${ditado.ouvindo ? " ouvindo" : ""}`} onClick={() => (ditado.ouvindo ? ditado.parar() : ditado.comecar(f.oque))}>
                  {Icone.mic}{ditado.ouvindo ? "Parar" : "Falar"}</button>
                {ditado.ouvindo && <span className="suave" role="status">Ouvindo… pode falar</span>}
                {ditado.erro && <span className="aviso-erro">{ditado.erro}</span>}
              </div>
            )}
            <div className="av-dois">
              <label className="av-campo"><span>Material</span><input value={f.material} onChange={muda("material")} placeholder="Link do Drive, WeTransfer ou pasta do Mac" maxLength={1000} /></label>
              <label className="av-campo curto"><span>Prazo</span><input type="date" value={f.prazo} onChange={muda("prazo")} /></label>
            </div>
            {recuperou && <p className="fraco pequeno" role="status">Voltei o que você tinha escrito antes de sair. <button type="button" className="link" onClick={() => { limparRasc(); setRecuperou(false); setF({ origem: "cliente", cliente: "", valor: "", oque: "", material: "", prazo: "" }); }}>Descartar</button></p>}
            {erro && <p className="aviso-erro" role="alert">{erro}</p>}
            <div className="av-acoes">
              {!novo && <button type="button" className="botao" onClick={() => setEditando(false)} disabled={gravando}>Cancelar</button>}
              <button type="submit" className="botao ouro" disabled={gravando}>{gravando ? "Gravando…" : novo ? "Criar" : "Salvar"}</button>
            </div>
            <p className="fraco pequeno">{novo ? "Depois de criar, toque no card para pôr no Pedido ao Jota, como os outros." : ""}</p>
          </form>
        ) : (
          <div className="av-ver">
            <section><h3>O que é para fazer</h3><p className="lt-texto">{avulso.oque}</p></section>
            <section><h3>Material</h3>{avulso.material
              ? (/^https?:\/\//i.test(avulso.material) ? <a className="lt-link" href={avulso.material} target="_blank" rel="noreferrer">{avulso.material}</a> : <p className="lt-texto">{avulso.material}</p>)
              : <p className="vazio">Sem link. O Jota vai perguntar onde está.</p>}</section>
            {erro && <p className="aviso-erro" role="alert">{erro}</p>}
            <div className="av-acoes">
              <button className="botao" onClick={() => tentar(() => apagar(avulso))} disabled={gravando}>{Icone.x}Apagar</button>
              <button className="botao" onClick={() => setEditando(true)} disabled={gravando}>Editar</button>
              <button className="botao" onClick={() => tentar(() => concluir(avulso.id, !avulso.concluido))} disabled={gravando}>{avulso.concluido ? "Reabrir" : "Concluir"}</button>
              {!avulso.concluido && <button className="botao ouro" onClick={aoPedido}>{noPedido ? "Tirar do pedido" : "Pôr no pedido"}</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
