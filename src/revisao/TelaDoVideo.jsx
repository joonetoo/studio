import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { enderecoDaCopia, mandarRevisao } from "../demandas/nuvem.js";
import { agenciaDe, detalhe as detalheDoNome, etiqueta, nomeUnico } from "./logica.js";
import { acaoDaRevisao, montarEnvio, relogio, rascunhoVazio } from "./celular.js";
import { SIGLAS } from "../casca-logica.js";
import { Icone } from "../marca.jsx";

// Revisão de um vídeo pelo CELULAR, sem o Mac por perto (04/12/2026): toca a cópia leve que a ponte do Mac pôs na
// gaveta fechada da nuvem; mostra os itens do conferir e as notas; deixa marcar "ficou bom / ainda não", escrever
// nota num ponto do vídeo ou nota geral, e no fim MANDAR AO JOTA ou APROVAR.
// Nada aqui grava no Mac direto: o que o Joel fez vira UM envio na fila da nuvem (studio-revisao-pedidos-v1); a ponte
// do Mac pega e aplica pelo próprio Studio de revisão (as mesmas gravações que o editor faz). Enquanto não manda,
// o que ele marcou fica guardado no aparelho (rascunho por vídeo): fechar o app não perde nada.
// Desenho: o do celular aprovado no quadro (vídeo do mesmo tamanho nas duas abas; o nome do item fica FORA da imagem).
const CHAVE = (slug) => `studio-revisao-rascunho:${slug}`;
const lerRascunho = (slug) => { try { const r = JSON.parse(localStorage.getItem(CHAVE(slug))); return r && typeof r === "object" ? { ...rascunhoVazio(), ...r } : rascunhoVazio(); } catch { return rascunhoVazio(); } };
const guardarRascunho = (slug, r) => { try { localStorage.setItem(CHAVE(slug), JSON.stringify(r)); } catch { /* aparelho cheio: fica na memória */ } };
const VELOCIDADES = [1, 1.5, 2, 0.5];

export default function TelaDoVideo({ v, det, enviados, aoFechar }) {
  const fps = det?.copia?.fps || 30;
  // o rascunho de um envio antigo não vale para uma entrega nova do mesmo vídeo (o Jota devolveu: começa limpo)
  const [rasc, setRasc] = useState(() => { const r = lerRascunho(v.slug); return r.enviado && r.enviadoDesde !== (v.desde ?? null) ? rascunhoVazio() : r; });
  const mudar = useCallback((f) => setRasc((r) => { const n = f(r); guardarRascunho(v.slug, n); return n; }), [v.slug]);
  const [aba, setAba] = useState(() => (det?.conferir?.itens?.length ? "conferir" : "notas"));
  const [item, setItem] = useState(null); // id do item do conferir em foco
  const [folha, setFolha] = useState(null); // { geral, texto } enquanto escreve uma nota
  const [confirma, setConfirma] = useState(null); // "mandar" | "aprovar"
  const [mandando, setMandando] = useState(false);
  const [aviso, setAviso] = useState(null); // { texto, tom }

  // ---- o vídeo ----
  const video = useRef(null);
  const [fonte, setFonte] = useState({ estado: det?.copia?.arq ? "lendo" : "sem", url: "" });
  const [tocando, setTocando] = useState(false);
  const [agora, setAgora] = useState(0);
  const [total, setTotal] = useState(det?.copia?.seg || 0);
  const [vel, setVel] = useState(1);
  const arq = det?.copia?.arq ?? null;
  const buscar = useCallback(async () => {
    if (!arq) { setFonte({ estado: "sem", url: "" }); return; }
    setFonte({ estado: "lendo", url: "" });
    try { setFonte({ estado: "ok", url: await enderecoDaCopia(arq) }); } catch { setFonte({ estado: "erro", url: "" }); }
  }, [arq]);
  useEffect(() => { buscar(); }, [buscar]);
  const ir = (seg) => { const el = video.current; if (!el) return; el.currentTime = Math.max(0, Math.min(seg, el.duration || total || seg)); setAgora(el.currentTime); };
  const tocar = () => { const el = video.current; if (!el) return; if (el.paused) el.play().catch(() => {}); else el.pause(); };
  const trocarVel = () => { const n = VELOCIDADES[(VELOCIDADES.indexOf(vel) + 1) % VELOCIDADES.length]; setVel(n); if (video.current) video.current.playbackRate = n; };

  // ---- conferir, notas e o que falta fazer ----
  const itens = det?.conferir?.itens ?? [];
  const estadoDe = (i) => rasc.conferir[i.id]?.estado ?? i.estado ?? null;
  const faltaDe = (i) => rasc.conferir[i.id]?.falta ?? i.falta ?? "";
  const marcar = (i, estado) => mudar((r) => ({ ...r, conferir: { ...r.conferir, [i.id]: { estado, falta: estado === "nao" ? (r.conferir[i.id]?.falta ?? i.falta ?? "") : "" } } }));
  const escreverFalta = (i, falta) => mudar((r) => ({ ...r, conferir: { ...r.conferir, [i.id]: { estado: "nao", falta } } }));
  // notas que já estão no vídeo e o Jota ainda não aplicou também pedem "mandar" (a mesma trava do editor)
  const novasNoVideo = (det?.notas ?? []).filter((n) => n.nova).length + (det?.gerais ?? []).filter((n) => n.nova).length;
  const acao = useMemo(() => acaoDaRevisao(itens, rasc, novasNoVideo), [itens, rasc, novasNoVideo]);
  // já mandou e não mexeu em mais nada: o botão fica parado em "enviado" (não manda o mesmo pedido duas vezes)
  const semMudanca = !Object.keys(rasc.conferir).length && !rasc.notas.length && !rasc.gerais.length;
  const jaEnviou = !!rasc.enviado && semMudanca;
  const notasDaqui = rasc.notas, geraisDaqui = rasc.gerais;
  const nNotas = (det?.notas?.length ?? 0) + (det?.gerais?.length ?? 0) + notasDaqui.length + geraisDaqui.length;
  const jaFoi = enviados?.[rasc.enviado] ?? null; // o que a ponte do Mac respondeu sobre o último envio daqui

  const abrirNota = (geral) => { video.current?.pause(); setFolha({ geral, texto: "" }); };
  const guardarNota = () => {
    const texto = folha.texto.trim();
    if (!texto) { setFolha(null); return; }
    mudar((r) => (folha.geral ? { ...r, gerais: [...r.gerais, texto] } : { ...r, notas: [...r.notas, { quadro: Math.round((video.current?.currentTime ?? agora) * fps), texto }] }));
    setFolha(null); setAba("notas");
  };
  const tirarNota = (geral, idx) => mudar((r) => (geral ? { ...r, gerais: r.gerais.filter((_, i) => i !== idx) } : { ...r, notas: r.notas.filter((_, i) => i !== idx) }));

  const mandar = async (tipo) => {
    setConfirma(null); setMandando(true); setAviso(null);
    const envio = montarEnvio(v.slug, tipo, itens, rasc);
    try {
      await mandarRevisao(envio);
      // o rascunho vira "enviado": some o que já foi, fica o número do envio para acompanhar a chegada no Mac
      mudar(() => ({ ...rascunhoVazio(), enviado: envio.id, enviadoTipo: tipo, enviadoEm: envio.criado, enviadoDesde: v.desde ?? null }));
      setAviso({ texto: tipo === "aprovar" ? "Aprovação enviada. O Mac recebe em até um minuto e o Jota exporta." : "Enviado ao Jota. O Mac recebe em até um minuto.", tom: "ok" });
    } catch {
      setAviso({ texto: "Não saiu: sem conexão com a nuvem. O que você marcou continua guardado aqui; tente de novo.", tom: "erro" });
    } finally { setMandando(false); }
  };

  // o voltar do Android e o Esc fecham a tela (ou a folha que estiver aberta)
  useEffect(() => {
    const tecla = (e) => { if (e.key === "Escape") { if (folha) setFolha(null); else if (confirma) setConfirma(null); else aoFechar(); } };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [folha, confirma, aoFechar]);

  const ag = agenciaDe(v), et = etiqueta(v), foco = itens.find((i) => i.id === item) ?? null;
  const marcas = [...itens.map((i) => ({ q: i.quadro, tipo: "item" })), ...(det?.notas ?? []).map((n) => ({ q: n.quadro, tipo: "nota" })), ...notasDaqui.map((n) => ({ q: n.quadro, tipo: "nota" }))];
  const pct = (q) => (total > 0 ? Math.min(100, (q / fps / total) * 100) : 0);

  return (
    <div className="tv" role="dialog" aria-modal="true" aria-label={`Revisar ${nomeUnico(v)}`}>
      <header className="tv-topo">
        <button className="botao so-icone leve" onClick={aoFechar} aria-label="Voltar para a lista">{Icone.voltar}</button>
        <span className="tv-nome"><b>{nomeUnico(v)}</b><span className="suave">{detalheDoNome(v)}</span></span>
        <span className={`etiqueta tom-${et.tom}`}>{et.texto}</span>
      </header>

      <div className="tv-palco">
        {fonte.estado === "ok" && (
          <video ref={video} src={fonte.url} playsInline preload="metadata" onClick={tocar}
            onLoadedMetadata={(e) => { setTotal(e.currentTarget.duration || total); e.currentTarget.playbackRate = vel; }}
            onTimeUpdate={(e) => setAgora(e.currentTarget.currentTime)} onPlay={() => setTocando(true)} onPause={() => setTocando(false)}
            onError={() => setFonte({ estado: "erro", url: "" })} />
        )}
        {fonte.estado === "lendo" && <p className="tv-aviso" role="status">Abrindo o vídeo…</p>}
        {fonte.estado === "erro" && <div className="tv-aviso"><p>Não consegui abrir o vídeo agora.</p><button className="botao" onClick={buscar}>Tentar de novo</button></div>}
        {fonte.estado === "sem" && <p className="tv-aviso">{det?.copia?.grande ? "Este vídeo é grande demais para a cópia do celular. Revise no Mac."
          : det?.copia?.fazendo ? "O Mac está gerando a cópia deste vídeo agora. Costuma levar alguns minutos: volte daqui a pouco."
          : "A cópia deste vídeo ainda não chegou na nuvem. O Mac gera sozinho quando a fila de render fica livre; se estiver com pressa, revise no Mac."}</p>}
      </div>
      <p className={`tv-item${foco ? "" : " vazio"}`}>{foco ? <><span className="ordem solta">{itens.indexOf(foco) + 1}</span><span>{foco.titulo}</span></> : <span className="fraco">{itens.length ? "Toque num item do conferir para ir até ele" : " "}</span>}</p>

      <div className="tv-linha">
        <div className="tv-trilho">
          <input type="range" min="0" max={Math.max(total, 0.1)} step="0.05" value={Math.min(agora, total || agora)} onChange={(e) => ir(Number(e.target.value))} aria-label="Posição no vídeo" disabled={fonte.estado !== "ok"} />
          {marcas.map((m, i) => <i key={i} className={m.tipo} style={{ left: `${pct(m.q)}%` }} aria-hidden="true" />)}
        </div>
        <div className="tv-tempos"><b>{relogio(agora)}</b><span className="fraco">{relogio(total)}</span></div>
      </div>
      <div className="tv-ctrl">
        <button className="botao" onClick={trocarVel} aria-label="Velocidade">{String(vel).replace(".", ",")}×</button>
        <button className="botao" onClick={() => ir(agora - 1)} aria-label="Voltar 1 segundo">{Icone.voltar}1s</button>
        <button className="botao ouro tocar" onClick={tocar} aria-label={tocando ? "Pausar" : "Tocar"} disabled={fonte.estado !== "ok"}>{tocando ? Icone.pausa : Icone.tocarCheio}</button>
        <button className="botao" onClick={() => ir(agora + 1)} aria-label="Avançar 1 segundo">1s<span className="vira">{Icone.voltar}</span></button>
        <button className="botao" onClick={() => abrirNota(false)} aria-label="Nota neste ponto">{Icone.pino}</button>
      </div>

      <div className="pilula tv-abas" role="tablist">
        <button role="tab" aria-selected={aba === "conferir"} className={aba === "conferir" ? "ativa" : ""} onClick={() => setAba("conferir")}>Conferir{acao.pendentes > 0 && <span className="conta">{acao.pendentes}</span>}</button>
        <button role="tab" aria-selected={aba === "notas"} className={aba === "notas" ? "ativa" : ""} onClick={() => setAba("notas")}>Notas{nNotas > 0 && <span className="conta apagada">{nNotas}</span>}</button>
      </div>

      <div className="tv-rolo">
        {det?.copia?.velha && <p className="faixa neutro" role="status"><span>Esta cópia é de antes da última mexida do Jota no vídeo. A cópia nova está a caminho; para ter certeza, espere ou revise no Mac.</span></p>}
        {aviso && <p className={`faixa ${aviso.tom}`} role="status"><span>{aviso.texto}</span></p>}
        {jaFoi && <p className={`faixa ${jaFoi.ok ? "ok" : "erro"}`} role="status"><span>{jaFoi.ok ? (rasc.enviadoTipo === "aprovar" ? "O Mac recebeu a aprovação." : "O Mac recebeu e passou ao Jota.") : `O Mac não conseguiu aplicar: ${jaFoi.erro ?? "erro"}. Revise no Mac ou tente de novo.`}</span></p>}
        {rasc.enviado && !jaFoi && !aviso && <p className="faixa neutro" role="status"><span>{rasc.enviadoTipo === "aprovar" ? "Aprovação enviada" : "Envio ao Jota feito"}: esperando o Mac receber.</span></p>}

        {aba === "conferir" && (itens.length ? (
          <ul className="tv-itens">{itens.map((i, n) => {
            const e = estadoDe(i);
            return (
              <li key={i.id} className={`cartao${item === i.id ? " foco" : ""}`}>
                <button className="tv-item-cabeca" onClick={() => { setItem(i.id); ir(i.quadro / fps); }}><span className={`ordem solta${e === "ok" ? " ok" : e === "nao" ? " nao" : ""}`}>{n + 1}</span><b>{i.titulo}</b></button>
                <p className="tv-antes">{i.antes && <><s>{i.antes}</s> → </>}{i.agora}</p>
                <div className="dupla">
                  <button className={`botao${e === "ok" ? " marcado-ok" : ""}`} aria-pressed={e === "ok"} onClick={() => marcar(i, "ok")}>{Icone.ok}Ficou bom</button>
                  <button className={`botao${e === "nao" ? " marcado-nao" : ""}`} aria-pressed={e === "nao"} onClick={() => marcar(i, "nao")}>Ainda não</button>
                </div>
                {e === "nao" && <input className="tv-falta" type="text" value={faltaDe(i)} onChange={(ev) => escreverFalta(i, ev.target.value)} placeholder="O que ainda falta?" aria-label={`O que falta no item ${n + 1}`} />}
              </li>
            );
          })}</ul>
        ) : <p className="vazio">Primeira revisão: não há lista de itens para conferir. Assista e, se precisar, deixe notas.</p>)}

        {aba === "notas" && (
          <>
            <ul className="tv-notas">
              {notasDaqui.map((n, i) => <li key={`a${i}`} className="cartao nova"><button onClick={() => ir(n.quadro / fps)}><span className="etiqueta tom-nota">{relogio(n.quadro / fps)}</span><span>{n.texto}</span></button><button className="botao so-icone leve" onClick={() => tirarNota(false, i)} aria-label="Tirar esta nota">{Icone.x}</button></li>)}
              {geraisDaqui.map((t, i) => <li key={`g${i}`} className="cartao nova"><button><span className="etiqueta tom-ok">geral</span><span>{t}</span></button><button className="botao so-icone leve" onClick={() => tirarNota(true, i)} aria-label="Tirar esta nota">{Icone.x}</button></li>)}
              {(det?.notas ?? []).map((n) => <li key={`n${n.i}`} className="cartao"><button onClick={() => ir(n.quadro / fps)}><span className="etiqueta tom-neutro">{relogio(n.quadro / fps)}</span><span>{n.texto}</span></button></li>)}
              {(det?.gerais ?? []).map((n) => <li key={`og${n.i}`} className="cartao"><button><span className="etiqueta tom-neutro">geral</span><span>{n.texto}</span></button></li>)}
            </ul>
            {nNotas === 0 && <p className="vazio">Nenhuma nota. O botão do alfinete deixa uma nota no ponto em que o vídeo está.</p>}
            <button className="botao" onClick={() => abrirNota(true)}>Nota geral (vale para o vídeo todo)</button>
          </>
        )}
      </div>

      <div className="tv-acao">
        {jaEnviou ? <button className="botao grande" disabled>{rasc.enviadoTipo === "aprovar" ? "Aprovação enviada" : "Enviado ao Jota"}</button>
          : acao.tipo === "falta" ? <button className="botao grande" disabled>{acao.pendentes === 1 ? "Falta conferir 1 item" : `Falta conferir ${acao.pendentes} itens`}</button>
          : acao.tipo === "mandar" ? <button className="botao ouro grande" disabled={mandando} onClick={() => setConfirma("mandar")}>{Icone.enviar}{mandando ? "Mandando…" : `Mandar ao Jota · ${acao.quantos} ${acao.quantos === 1 ? "ajuste" : "ajustes"}`}</button>
          : <button className="botao ouro grande" disabled={mandando} onClick={() => setConfirma("aprovar")}>{Icone.ok}{mandando ? "Mandando…" : "Aprovar o vídeo"}</button>}
      </div>

      {folha && (
        <div className="folha-fundo" onClick={(e) => e.target === e.currentTarget && setFolha(null)}>
          <div className="folha" role="dialog" aria-modal="true" aria-label={folha.geral ? "Nota geral" : "Nota neste ponto"}>
            <span className="alca" aria-hidden="true" />
            <h3 className="tv-folha-t">{folha.geral ? "Nota geral" : <><span className="etiqueta tom-nota">{relogio(agora)}</span> Nota neste ponto</>}</h3>
            <p className="suave pequeno">{folha.geral ? "Vale para o vídeo todo, sem tempo." : "O vídeo pausou aqui. A nota vai ao Jota com este tempo."}</p>
            <textarea autoFocus rows={3} maxLength={2000} value={folha.texto} onChange={(e) => setFolha({ ...folha, texto: e.target.value })} placeholder="O que é para fazer?" aria-label="Texto da nota" />
            <div className="dupla"><button className="botao grande" onClick={() => setFolha(null)}>Cancelar</button><button className="botao ouro grande" onClick={guardarNota}>Guardar nota</button></div>
          </div>
        </div>
      )}
      {confirma && (
        <div className="folha-fundo" onClick={(e) => e.target === e.currentTarget && setConfirma(null)}>
          <div className="folha" role="dialog" aria-modal="true" aria-label="Confirmar">
            <span className="alca" aria-hidden="true" />
            <h3 className="tv-folha-t">{confirma === "aprovar" ? "Aprovar este vídeo?" : `Mandar ${acao.quantos} ${acao.quantos === 1 ? "ajuste" : "ajustes"} ao Jota?`}</h3>
            <p className="suave pequeno">{confirma === "aprovar" ? "O Jota exporta e posta no card, e o vídeo é lançado no Ritmo." : "O Jota recebe as notas e os itens marcados como “ainda não” e o vídeo volta para cá quando ele terminar."}</p>
            <div className="dupla"><button className="botao grande" onClick={() => setConfirma(null)}>Cancelar</button><button className="botao ouro grande" onClick={() => mandar(confirma)}>{confirma === "aprovar" ? "Aprovar" : "Mandar"}</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
