import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTravaRecarregar } from "../recarregar.js";
import { enderecoDaCopia, mandarRevisao } from "../demandas/nuvem.js";
import { agenciaDe, detalhe as detalheDoNome, etiqueta, nomeUnico } from "./logica.js";
import { acaoDaRevisao, antesDoItem, comRespostas, conferirCarimbo, emOrdemDeTempo, envioAceito, envioDeAgora, marcaNotasEdicao, notasDaEdicao, rascunhoLivre, relogio, rascunhoVazio, tempoCurto, TIPOS_NOTA_EDICAO } from "./celular.js";
import { SIGLAS } from "../casca-logica.js";
import { Icone, IconeG, Seta } from "../marca.jsx";
import { useDitado } from "../ditado.js";

// Revisão de um vídeo pelo CELULAR, sem o Mac por perto (04/12/2026): toca a cópia leve que a ponte do Mac pôs na
// gaveta fechada da nuvem; mostra os itens do conferir e as notas; deixa marcar "ficou bom / ainda não", escrever
// nota num ponto do vídeo ou nota geral, e no fim MANDAR AO JOTA ou APROVAR.
// Nada aqui grava no Mac direto: o que o Joel fez vira UM envio na fila da nuvem (studio-revisao-pedidos-v1); a ponte
// do Mac pega e aplica pelo próprio Studio de revisão (as mesmas gravações que o editor faz). Enquanto não manda,
// o que ele marcou fica guardado no aparelho (rascunho por vídeo): fechar o app não perde nada.
// Desenho: o do celular aprovado no quadro (vídeo do mesmo tamanho nas duas abas; o nome do item fica FORA da imagem).
const CHAVE = (slug) => `studio-revisao-rascunho:${slug}`;
const lerRascunho = (slug) => { try { const r = JSON.parse(localStorage.getItem(CHAVE(slug))); return r && typeof r === "object" ? { ...rascunhoVazio(), ...r } : rascunhoVazio(); } catch { return rascunhoVazio(); } };
// devolve false se o aparelho não guardou (cheio): a tela avisa, em vez de o rascunho viver só na memória calado
const guardarRascunho = (slug, r) => { try { localStorage.setItem(CHAVE(slug), JSON.stringify(r)); return true; } catch { return false; } };
const VELOCIDADES = [1, 1.5, 2, 0.5];


// A tela de escrever: contexto em cima, campo grande no meio, Guardar no alto e o microfone embaixo. Nada fica atrás
// do teclado (a tela encolhe junto com ele). Guarda só ao tocar em Guardar.
// Texto em andamento (auditoria 06/12/2026, C15): fica no aparelho a cada letra e volta ao reabrir, para o voltar do
// Android ou o app descartado pelo sistema não perderem a nota. Só some ao Guardar ou no X ("Fechar sem guardar").
const lerEscrita = (k) => { try { return k ? localStorage.getItem(k) || "" : ""; } catch { return ""; } };
const guardarEscrita = (k, t) => { try { if (!k) return; if (t) localStorage.setItem(k, t); else localStorage.removeItem(k); } catch { /* sem lugar: vale só agora */ } };
function TelaEscrever({ titulo, ctxTitulo, ctxTexto, tempo, capa, valor, dica, aoGuardar, aoFechar, chaveEscrita = null }) {
  const [recuperou] = useState(() => !!lerEscrita(chaveEscrita));
  const [t, setT0] = useState(() => lerEscrita(chaveEscrita) || (valor ?? ""));
  const setT = useCallback((x) => setT0((a) => { const n = typeof x === "function" ? x(a) : x; guardarEscrita(chaveEscrita, n); return n; }), [chaveEscrita]);
  const ditado = useDitado(setT);
  const ref = useRef(null);
  useEffect(() => { const el = ref.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, []);
  const guardar = () => { if (ditado.ouvindo) ditado.parar(); guardarEscrita(chaveEscrita, ""); aoGuardar(t); };
  return (
    <div className="tv-esc" role="dialog" aria-modal="true" aria-label={titulo}>
      <header className="tv-esc-topo">
        <button className="tv-redondo leve" onClick={() => { ditado.parar(); guardarEscrita(chaveEscrita, ""); aoFechar(); }} aria-label="Fechar sem guardar">{IconeG("x", 26)}</button>
        <h2>{titulo}</h2>
        <button className="botao ouro tv-guardar" onClick={guardar}>Guardar</button>
      </header>
      <div className="tv-esc-ctx">
        <span className="tv-esc-mini" style={capa ? { backgroundImage: `url("${capa}")` } : undefined} aria-hidden="true">{tempo != null && <span>{relogio(tempo)}</span>}</span>
        <span className="tv-esc-ctx-tx"><b>{ctxTitulo}</b>{ctxTexto && <span>{ctxTexto}</span>}</span>
      </div>
      {recuperou && <p className="fraco tv-esc-erro" role="status">Voltei o que você tinha escrito antes de sair.</p>}
      <textarea ref={ref} className="tv-esc-area" value={t} maxLength={2000} placeholder="O que é para fazer?" aria-label="Texto"
        onChange={(e) => { if (ditado.ouvindo) ditado.parar(); setT(e.target.value); }} />
      {ditado.erro && <p className="aviso-erro tv-esc-erro" role="alert">{ditado.erro}</p>}
      <div className="tv-esc-pe">
        <button className={`botao tv-falar${ditado.ouvindo ? " ouvindo" : ""}`} onClick={() => (ditado.ouvindo ? ditado.parar() : ditado.comecar(t))} aria-pressed={ditado.ouvindo}>{IconeG("mic", 22)}{ditado.ouvindo ? "Parar" : "Falar"}</button>
        <span className="fraco">{ditado.ouvindo ? "Ouvindo… pode falar" : dica}</span>
      </div>
    </div>
  );
}

// Tela cheia nova (Studio novo, etapa 6, 11/12/2026): pausou, sobe uma folha "Anotar em 0:41" por cima do vídeo.
// "Salvar e voltar" grava a nota pelo MESMO caminho de sempre (o rascunho do vídeo, que vai no envio) e volta a tocar.
// O texto em andamento fica no aparelho a cada letra (como na tela de escrever). Religar a antiga: CHEIA_NOVA = false.
const CHEIA_NOVA = true;
// auditoria #4: o ponto da nota é o da pausa em que ele COMEÇOU a escrever (fica em "<chave>:quadro"), não o da hora
// de salvar ou de sair da tela cheia; o texto que espera pausas seguintes continua preso a esse ponto.
const quadroDaCheia = (chave) => { const n = parseInt(lerEscrita(chave ? `${chave}:quadro` : null), 10); return Number.isFinite(n) && n >= 0 ? n : null; };
// vídeo cuja nota da tela cheia acabou de ser recuperada (fora do componente: o React pode desenhar duas vezes ao abrir)
const CHEIA_RECUPERADA = new Map();
const recuperouAgora = (slug) => Date.now() - (CHEIA_RECUPERADA.get(slug) ?? 0) < 1500;
function AnotarCheia({ seg, fps, nJa, chave, aoSalvar }) {
  const [t, setT0] = useState(() => lerEscrita(chave));
  const setT = useCallback((x) => setT0((a) => {
    const n = typeof x === "function" ? x(a) : x;
    if (n && quadroDaCheia(chave) == null) guardarEscrita(`${chave}:quadro`, String(Math.round(seg * fps)));
    guardarEscrita(chave, n);
    if (!n) guardarEscrita(`${chave}:quadro`, "");
    return n;
  }), [chave, seg, fps]);
  const ditado = useDitado(setT);
  // ainda pausado, acertou o ponto com ±1 s: a nota vai junto para o ponto novo (o texto de uma pausa anterior não muda)
  const segInicial = useRef(seg);
  useEffect(() => { if (seg === segInicial.current) return; segInicial.current = seg; if (lerEscrita(chave)) guardarEscrita(`${chave}:quadro`, String(Math.round(seg * fps))); }, [seg, chave, fps]);
  const q = t ? quadroDaCheia(chave) : null;
  const segNota = q != null ? q / fps : seg;
  const salvar = () => { if (ditado.ouvindo) ditado.parar(); const texto = String(t ?? "").trim(); const quadro = quadroDaCheia(chave); guardarEscrita(chave, ""); guardarEscrita(`${chave}:quadro`, ""); setT0(""); aoSalvar(texto, quadro); };
  return (
    <section className="tv-ch-folha" role="dialog" aria-label={`Anotar em ${relogio(segNota)}`} onClick={(e) => e.stopPropagation()}>
      <div className="tv-ch-cab"><b>Anotar em {relogio(segNota)}</b>{nJa > 0 && <span>{nJa === 1 ? "1 nota já" : `${nJa} notas já`}</span>}</div>
      <textarea className="tv-ch-area" value={t} maxLength={2000} placeholder="O que é para fazer aqui?" aria-label="Texto da nota"
        onChange={(e) => { if (ditado.ouvindo) ditado.parar(); setT(e.target.value); }} />
      {ditado.erro && <p className="aviso-erro" role="alert">{ditado.erro}</p>}
      <div className="tv-ch-pe">
        <button className={`botao tv-ch-falar${ditado.ouvindo ? " ouvindo" : ""}`} onClick={() => (ditado.ouvindo ? ditado.parar() : ditado.comecar(t))} aria-pressed={ditado.ouvindo}>{IconeG("mic", 22)}{ditado.ouvindo ? "Parar" : "Falar"}</button>
        <button className="botao ouro tv-ch-salvar" onClick={salvar}>{t.trim() ? "Salvar e voltar" : "Voltar a tocar"}</button>
      </div>
    </section>
  );
}

export default function TelaDoVideo({ v, det, enviados, aoFechar, aoMandado = null, largo = false, capa = null, fresco = false }) {
  const fps = det?.copia?.fps || 30;
  // o rascunho de um envio antigo não vale para uma entrega nova do mesmo vídeo (o Jota devolveu: começa limpo)
  // (sem nada esperando o Mac e sem nada novo escrito aqui; o que espera o Mac nunca some sozinho)
  // auditoria #3: nota escrita na tela cheia e não salva quando o app fechou (descartado pelo sistema, aba fechada) entra
  // nas notas ao abrir o vídeo de novo, pelo mesmo rascunho. Feito aqui (e não num efeito) para nenhuma gravação velha
  // passar por cima; só limpa o texto guardado DEPOIS de o rascunho com a nota estar gravado (rodar 2x não duplica).
  const [rasc, setRasc] = useState(() => {
    const r = lerRascunho(v.slug), livre = rascunhoLivre(r);
    const vazio = !(r.pendentes ?? []).length && !Object.keys(livre.conferir).length && !livre.notas.length && !livre.gerais.length;
    const base = r.enviado && vazio && r.enviadoDesde !== (v.desde ?? null) ? rascunhoVazio() : r;
    const k = `studio-revisao-escrita:${v.slug}:cheia`;
    const texto = lerEscrita(k).trim();
    if (!CHEIA_NOVA || !texto) return base;
    const quadro = quadroDaCheia(k);
    // sem o ponto guardado (texto de antes desta correção) vira nota geral, sem tempo
    const n = quadro != null ? { ...base, notas: [...base.notas, { quadro, texto }] } : { ...base, gerais: [...base.gerais, texto] };
    if (!guardarRascunho(v.slug, n)) return base; // não gravou: o texto continua no aparelho e volta na folha da tela cheia
    guardarEscrita(k, ""); guardarEscrita(`${k}:quadro`, "");
    CHEIA_RECUPERADA.set(v.slug, Date.now());
    return n;
  });
  const [naoGuardou, setNaoGuardou] = useState(false);
  const mudar = useCallback((f) => setRasc((r) => { const n = f(r); setNaoGuardou(!guardarRascunho(v.slug, n)); return n; }), [v.slug]);
  const [aba, setAba] = useState(() => (!recuperouAgora(v.slug) && det?.conferir?.itens?.length ? "conferir" : "notas"));
  const [item, setItem] = useState(null); // id do item do conferir em foco
  // notas da edição (Joel, 10/12/2026): o bilhete da conversa, só leitura; o ponto some depois de abrir a aba uma vez
  const ned = useMemo(() => notasDaEdicao(det), [det]);
  const chaveNed = `studio-revisao-ned-visto:${v.slug}`;
  const [nedVisto, setNedVisto] = useState(() => { try { return localStorage.getItem(chaveNed) ?? ""; } catch { return ""; } });
  useEffect(() => {
    if (aba !== "edicao" || !ned.notas.length) return;
    const m = marcaNotasEdicao(ned);
    if (nedVisto !== m) { try { localStorage.setItem(chaveNed, m); } catch { /* sem memória: o ponto só não some */ } setNedVisto(m); }
  }, [aba, ned, nedVisto, chaveNed]);
  const nedNovo = ned.notas.length > 0 && nedVisto !== marcaNotasEdicao(ned);
  const [escrever, setEscrever] = useState(null); // { tipo: "falta", id } | { tipo: "nota", geral }
  const [lerTudo, setLerTudo] = useState(false);
  const [confirma, setConfirma] = useState(null); // "mandar" | "aprovar"
  const [mandando, setMandando] = useState(false);
  useTravaRecarregar(mandando, "a revisão do vídeo está sendo mandada", true);
  const [aviso, setAviso] = useState(() => (recuperouAgora(v.slug) ? { texto: "A nota que você escreveu na tela cheia e não salvou entrou nas notas.", tom: "neutro" } : null)); // { texto, tom }
  // Mandou os ajustes: a tela fecha e o vídeo fica apagado na lista, "com o Jota" (Joel, 06/12/2026). Fecha só DEPOIS de
  // o rascunho com o envio ter sido guardado no aparelho (o `mudar` grava ao desenhar; fechar antes perderia a gravação).
  const [fecharApos, setFecharApos] = useState(null);
  // (sem conseguir guardar no aparelho, a tela fica aberta com o aviso: fechar perderia o que ele marcou)
  // (se não guardou, desiste de fechar: fechar mais tarde, sozinho, pegaria o Joel de surpresa)
  useEffect(() => { if (!fecharApos) return; if (naoGuardou) { setFecharApos(null); return; } if (aoMandado) aoMandado(fecharApos.id, fecharApos.tipo); }, [fecharApos, aoMandado, naoGuardou]);

  // marcações de outra entrega ou rodada não valem (C02): confere quando a lista e o detalhe foram lidos agora
  const rodadaAgora = det?.conferir?.rodada ?? null;
  useEffect(() => {
    if (!fresco || !det) return;
    const { rasc: n, aviso: a } = conferirCarimbo(rasc, v.desde ?? null, rodadaAgora);
    if (n.desde !== rasc.desde || n.rodada !== rasc.rodada || n.conferir !== rasc.conferir) mudar(() => n);
    if (a) setAviso({ texto: a, tom: "neutro" });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresco, det, v.desde, rodadaAgora]);
  // o que o Mac respondeu sobre os envios que estão esperando (só aí o rascunho perde o que foi)
  useEffect(() => {
    if (!(rasc.pendentes ?? []).length) return;
    const { rasc: n, avisos } = comRespostas(rasc, enviados);
    if (!avisos.length) return;
    mudar(() => n);
    const ruim = avisos.find((a) => !a.ok), bom = avisos.find((a) => a.ok);
    if (ruim) setAviso({ texto: `O Mac não conseguiu aplicar: ${ruim.erro}. O que você marcou voltou para cá: confira e mande de novo.`, tom: "erro" });
    else if (bom) setAviso({ texto: bom.tipo === "aprovar" ? "O Mac recebeu a aprovação." : "O Mac recebeu e passou ao Jota.", tom: "ok" });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enviados, rasc.pendentes]);

  // ---- o vídeo ----
  const video = useRef(null);
  const [fonte, setFonte] = useState({ estado: det?.copia?.arq ? "lendo" : "sem", url: "" });
  const [tocando, setTocando] = useState(false);
  const [agora, setAgora] = useState(0);
  const [total, setTotal] = useState(det?.copia?.seg || 0);
  const [vel, setVel] = useState(1);
  const [prop, setProp] = useState(9 / 16); // largura ÷ altura do vídeo (em pé até ele dizer o contrário)
  const arq = det?.copia?.arq ?? null;
  const buscar = useCallback(async () => {
    if (!arq) { setFonte({ estado: "sem", url: "" }); return; }
    setFonte({ estado: "lendo", url: "" });
    try { setFonte({ estado: "ok", url: await enderecoDaCopia(arq) }); } catch { setFonte({ estado: "erro", url: "" }); }
  }, [arq]);
  useEffect(() => { buscar(); }, [buscar]);
  const ir = (seg) => { const el = video.current; if (!el) return; el.currentTime = Math.max(0, Math.min(seg, el.duration || total || seg)); setAgora(el.currentTime); };
  const tocar = () => { const el = video.current; if (!el) return; if (el.paused) el.play().catch(() => {}); else el.pause(); };
  // tela cheia (só no celular em pé): o quadro do vídeo vira a tela inteira, com os controles de assistir; nota e conferir ficam de fora
  const quadro = useRef(null);
  const [cheia, setCheia] = useState(false);
  const podeCheia = !largo && typeof document !== "undefined" && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const entrarCheia = () => { const el = quadro.current; if (!el) return; try { const p = (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el); p?.catch?.(() => {}); } catch { /* sem tela cheia */ } };
  const sairCheia = () => { try { const p = (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); p?.catch?.(() => {}); } catch { /* ok */ } };
  useEffect(() => {
    const f = () => setCheia((document.fullscreenElement || document.webkitFullscreenElement) === quadro.current && !!quadro.current);
    document.addEventListener("fullscreenchange", f); document.addEventListener("webkitfullscreenchange", f);
    return () => { document.removeEventListener("fullscreenchange", f); document.removeEventListener("webkitfullscreenchange", f); if ((document.fullscreenElement || document.webkitFullscreenElement) === quadro.current) sairCheia(); };
  }, []);
  const [mudo, setMudo] = useState(false);
  const trocarMudo = () => { const n = !mudo; setMudo(n); if (video.current) video.current.muted = n; };
  const trocarVel = () => { const n = VELOCIDADES[(VELOCIDADES.indexOf(vel) + 1) % VELOCIDADES.length]; setVel(n); if (video.current) video.current.playbackRate = n; };

  // ---- conferir, notas e o que falta fazer ----
  const itensDoArquivo = det?.conferir?.itens ?? []; // a ordem do arquivo: é a que vai no envio
  const itens = useMemo(() => emOrdemDeTempo(itensDoArquivo), [itensDoArquivo]); // a tela mostra do começo ao fim do vídeo
  const estadoDe = (i) => rasc.conferir[i.id]?.estado ?? i.estado ?? null;
  const faltaDe = (i) => rasc.conferir[i.id]?.falta ?? i.falta ?? "";
  const marcar = (i, estado) => mudar((r) => ({ ...r, conferir: { ...r.conferir, [i.id]: { estado, falta: estado === "nao" ? (r.conferir[i.id]?.falta ?? i.falta ?? "") : "" } } }));
  const escreverFalta = (i, falta) => mudar((r) => ({ ...r, conferir: { ...r.conferir, [i.id]: { estado: "nao", falta } } }));
  // notas que já estão no vídeo e o Jota ainda não aplicou também pedem "mandar" (a mesma trava do editor)
  const novasNoVideo = (det?.notas ?? []).filter((n) => n.nova).length + (det?.gerais ?? []).filter((n) => n.nova).length;
  // o que espera o Mac continua no rascunho (conta como respondido), mas não entra num envio novo nem na contagem
  const livre = useMemo(() => rascunhoLivre(rasc), [rasc]);
  const acao = useMemo(() => ({ ...acaoDaRevisao(itensDoArquivo, rasc, novasNoVideo), quantos: acaoDaRevisao(itensDoArquivo, livre, novasNoVideo).quantos }), [itensDoArquivo, rasc, livre, novasNoVideo]);
  // já mandou e não mexeu em mais nada: o botão fica parado em "enviado" (não manda o mesmo pedido duas vezes)
  const semMudanca = !Object.keys(livre.conferir).length && !livre.notas.length && !livre.gerais.length;
  const jaEnviou = !!rasc.enviado && semMudanca;
  const esperando = rasc.pendentes ?? [];
  const notasDaqui = rasc.notas, geraisDaqui = rasc.gerais;
  const nNotas = (det?.notas?.length ?? 0) + (det?.gerais?.length ?? 0) + notasDaqui.length + geraisDaqui.length;
  const jaFoi = esperando.some((e) => e.id === rasc.enviado) ? null : enviados?.[rasc.enviado] ?? null; // o que a ponte respondeu sobre o último envio daqui

  // um item por vez: começa no primeiro que ainda não foi conferido
  const pos = Math.max(0, item ? itens.findIndex((i) => i.id === item) : itens.findIndex((i) => !estadoDe(i)));
  const foco = itens[pos] ?? null;
  const irItem = (n) => { const i = itens[Math.max(0, Math.min(itens.length - 1, n))]; if (!i) return; setItem(i.id); setAba("conferir"); ir(antesDoItem(i.quadro / fps)); };
  // abriu o vídeo: a agulha já fica 6 s antes do item em que a tela começa (uma vez só, quando o vídeo carrega)
  const jaPosNoItem = useRef(false);
  const [carregou, setCarregou] = useState(0);
  useEffect(() => { // (vale também quando os itens chegam depois do vídeo)
    const el = video.current;
    if (!carregou || !el || jaPosNoItem.current || !foco) return;
    jaPosNoItem.current = true;
    const s = antesDoItem(foco.quadro / fps);
    if (s > 0 && el.currentTime < 0.05) { el.currentTime = Math.min(s, el.duration || s); setAgora(el.currentTime); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregou, foco?.id]);

  // a tela de escrever é um passo no histórico: o voltar do Android fecha ela (e não o vídeo)
  const abrirEscrever = (e) => { video.current?.pause(); try { window.history.pushState({ videoDaRevisao: 1, escrevendo: 1 }, ""); } catch { /* ok */ } setEscrever(e); };
  const fecharEscrever = useCallback(() => { try { if (window.history.state?.escrevendo) { window.history.back(); return; } } catch { /* ok */ } setEscrever(null); }, []);
  useEffect(() => { const f = () => { if (!window.history.state?.escrevendo) setEscrever(null); }; window.addEventListener("popstate", f); return () => window.removeEventListener("popstate", f); }, []);
  const abrirNota = (geral) => abrirEscrever({ tipo: "nota", geral, seg: video.current?.currentTime ?? agora });
  const guardarNota = (texto0) => {
    const texto = String(texto0 ?? "").trim();
    if (texto) mudar((r) => (escrever.geral ? { ...r, gerais: [...r.gerais, texto] } : { ...r, notas: [...r.notas, { quadro: Math.round((escrever.seg ?? video.current?.currentTime ?? agora) * fps), texto }] }));
    if (texto) setAba("notas");
    fecharEscrever();
  };
  // nota feita na tela cheia nova: mesmo caminho do guardarNota (rascunho do vídeo), no ponto em que pausou
  const anotarNaCheia = (texto, quadro = null) => {
    if (texto) mudar((r) => ({ ...r, notas: [...r.notas, { quadro: quadro ?? Math.round((video.current?.currentTime ?? agora) * fps), texto }] }));
    if (texto) setAba("notas");
    video.current?.play().catch(() => {});
  };
  // saiu da tela cheia (✕ ou voltar do Android) com nota escrita e não salva: ela entra nas notas do mesmo jeito,
  // no ponto em que estava pausado (revisão independente da etapa 6: não pode ficar escondida no aparelho)
  const estavaCheia = useRef(false);
  useEffect(() => {
    if (cheia) { estavaCheia.current = true; return; }
    if (!estavaCheia.current || !CHEIA_NOVA) return;
    estavaCheia.current = false;
    const k = `studio-revisao-escrita:${v.slug}:cheia`;
    const texto = lerEscrita(k).trim();
    if (!texto) { guardarEscrita(`${k}:quadro`, ""); return; }
    const quadro = quadroDaCheia(k) ?? Math.round((video.current?.currentTime ?? agora) * fps);
    mudar((r) => ({ ...r, notas: [...r.notas, { quadro, texto }] }));
    guardarEscrita(k, ""); guardarEscrita(`${k}:quadro`, "");
    setAba("notas");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cheia]);
  const ainda = (i) => { setItem(i.id); marcar(i, "nao"); abrirEscrever({ tipo: "falta", id: i.id }); };
  const tirarNota = (geral, idx) => mudar((r) => (geral ? { ...r, gerais: r.gerais.filter((_, i) => i !== idx) } : { ...r, notas: r.notas.filter((_, i) => i !== idx) }));

  const mandar = async (tipo) => {
    setConfirma(null); setMandando(true); setAviso(null);
    // o envio fica guardado no aparelho ANTES de sair, com o id fixo: se a resposta se perder, "tentar de novo" manda
    // o mesmo envio (a nuvem ignora o repetido). O que ele leva só sai do aparelho quando o Mac confirmar.
    const envio = envioDeAgora(v.slug, tipo, itensDoArquivo, rasc, new Date(), rodadaAgora);
    mudar((r) => ({ ...r, tentativa: envio }));
    try {
      await mandarRevisao(envio);
      mudar((r) => envioAceito(r, envio, v.desde ?? null));
      setFecharApos({ id: envio.id, tipo }); // mandou ou aprovou: a tela fecha e volta para a lista (Joel, 06/12/2026)
      setAviso({ texto: tipo === "aprovar" ? "Aprovação enviada. O Mac recebe em até um minuto e o Jota exporta. O que você marcou fica guardado aqui até ele confirmar." : "Enviado ao Jota. O Mac recebe em até um minuto. As notas ficam guardadas aqui até ele confirmar.", tom: "ok" });
    } catch {
      setAviso({ texto: "Não saiu: sem conexão com a nuvem. O que você marcou continua guardado aqui; tente de novo (vai o mesmo envio, sem repetir).", tom: "erro" });
    } finally { setMandando(false); }
  };

  // o Esc fecha a tela (ou o que estiver aberto por cima); o voltar do Android é cuidado pelo histórico
  useEffect(() => {
    const tecla = (e) => { if (e.key !== "Escape") return; if (escrever) fecharEscrever(); else if (lerTudo) setLerTudo(false); else if (confirma) setConfirma(null); else aoFechar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [escrever, lerTudo, confirma, aoFechar, fecharEscrever]);

  // deslizar o cartão do item troca de item
  const toque = useRef(null);
  const deslizar = {
    onTouchStart: (e) => { const t = e.touches[0]; toque.current = { x: t.clientX, y: t.clientY }; },
    onTouchEnd: (e) => {
      const o = toque.current; toque.current = null; if (!o || aba !== "conferir") return;
      const t = e.changedTouches[0]; const dx = t.clientX - o.x, dy = t.clientY - o.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) irItem(pos + (dx < 0 ? 1 : -1));
    },
  };

  const et = etiqueta(v);
  const pct = (q) => (total > 0 ? Math.min(100, (q / fps / total) * 100) : 0);
  const pctAgora = total > 0 ? Math.min(100, (agora / total) * 100) : 0;
  const deitadoV = prop > 1.05; // vídeo deitado: os botões vão numa fileira embaixo, não nas faixas do lado
  const ok = fonte.estado === "ok";

  const cab = (
    <header className="tv-topo">
      <button className="tv-redondo leve" onClick={aoFechar} aria-label="Voltar para a lista">{Seta("esq", 26)}</button>
      <span className="tv-nome"><b>{nomeUnico(v)}</b><span className="suave">{detalheDoNome(v)}</span></span>
      <span className={`etiqueta tom-${et.tom}`}>{et.texto}</span>
    </header>
  );
  const quadroDoVideo = (
    <div className={`tv-video${cheia ? " cheia" : ""}`} ref={quadro} style={{ "--prop": prop }}>
      {ok && (
        <video ref={video} src={fonte.url} playsInline preload="metadata" onClick={tocar}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget; setTotal(el.duration || total); el.playbackRate = vel; if (el.videoWidth && el.videoHeight) setProp(el.videoWidth / el.videoHeight);
            setCarregou((n) => n + 1);
          }}
          onTimeUpdate={(e) => setAgora(e.currentTarget.currentTime)} onPlay={() => setTocando(true)} onPause={() => setTocando(false)}
          onError={() => setFonte({ estado: "erro", url: "" })} />
      )}
      {ok && !tocando && !(cheia && CHEIA_NOVA) && <button className="tv-play" onClick={tocar} aria-label="Tocar">{IconeG("tocar", 30)}</button>}
      {ok && podeCheia && !cheia && <button className="tv-cheia-b" onClick={entrarCheia} aria-label="Tela cheia">{IconeG("expandir", 22)}</button>}
      {cheia && CHEIA_NOVA && (
        <div className={`tv-ch${tocando ? " tocando" : ""}`}>
          <div className="tv-ch-topo">
            <button className="tv-ch-x" onClick={sairCheia} aria-label="Sair da tela cheia">{IconeG("x", 22)}</button>
            <b className="tv-ch-nome">{nomeUnico(v)}</b>
            <button className={`tv-ch-mudo${mudo ? " on" : ""}`} onClick={trocarMudo} aria-pressed={mudo}>{mudo ? "mudo" : "som"}</button>
          </div>
          {!tocando && ok && <button className="tv-ch-play" onClick={tocar} aria-label="Tocar">{IconeG("tocar", 36)}</button>}
          <div className="tv-ch-barra">
            <div className="tv-ch-trilha">
              <span className="tv-ch-feito" style={{ width: `${pctAgora}%` }} />
              {(det?.notas ?? []).concat(notasDaqui).map((n, k) => <i key={`c${k}`} className="tv-ch-mk" style={{ left: `${pct(n.quadro)}%` }} aria-hidden="true" />)}
              <span className="tv-ch-agulha" style={{ left: `${pctAgora}%` }} />
              <input type="range" min="0" max={Math.max(total, 0.1)} step="0.05" value={Math.min(agora, total || agora)} onChange={(e) => ir(Number(e.target.value))} aria-label="Posição no vídeo" />
            </div>
            <div className="tv-ch-tempos"><b>{tempoCurto(agora)}</b><span>{tempoCurto(total)}</span></div>
            <div className="tv-ch-ctl">
              <button className="tv-ch-b" onClick={trocarVel} aria-label={`Velocidade ${vel}×`}>{String(vel).replace(".", ",")}×</button>
              <button className="tv-ch-b" onClick={() => ir(agora - 1)} aria-label="Voltar 1 segundo"><b>−1s</b></button>
              <button className="tv-ch-b" onClick={tocar} aria-label={tocando ? "Pausar" : "Tocar"}>{tocando ? IconeG("pausa", 22) : IconeG("tocar", 22)}</button>
              <button className="tv-ch-b" onClick={() => ir(agora + 1)} aria-label="Avançar 1 segundo"><b>+1s</b></button>
            </div>
          </div>
          {!tocando && ok && <AnotarCheia seg={agora} fps={fps} nJa={(det?.notas?.length ?? 0) + notasDaqui.length} chave={`studio-revisao-escrita:${v.slug}:cheia`} aoSalvar={anotarNaCheia} />}
        </div>
      )}
      {cheia && !CHEIA_NOVA && (
        <div className="tv-cheia-ctl">
          <button className="tv-b" onClick={trocarVel} aria-label={`Velocidade ${vel}×`}>{String(vel).replace(".", ",")}×</button>
          <button className="tv-b" onClick={() => ir(agora - 1)} aria-label="Voltar 1 segundo"><b className="tv-seg">−1s</b></button>
          <button className="tv-b" onClick={tocar} aria-label={tocando ? "Pausar" : "Tocar"}>{tocando ? IconeG("pausa", 24) : IconeG("tocar", 24)}</button>
          <button className="tv-b" onClick={() => ir(agora + 1)} aria-label="Avançar 1 segundo"><b className="tv-seg">+1s</b></button>
          <button className="tv-b" onClick={sairCheia} aria-label="Sair da tela cheia">{IconeG("x", 22)}</button>
        </div>
      )}
      {fonte.estado === "lendo" && <p className="tv-aviso" role="status">Abrindo o vídeo…</p>}
      {fonte.estado === "erro" && <div className="tv-aviso"><p>Não consegui abrir o vídeo agora.</p><button className="botao" onClick={buscar}>Tentar de novo</button></div>}
      {fonte.estado === "sem" && <p className="tv-aviso">{det?.copia?.grande ? "Este vídeo é grande demais para a cópia do celular. Revise no Mac."
        : det?.copia?.fazendo ? "O Mac está gerando a cópia deste vídeo agora. Costuma levar alguns minutos: volte daqui a pouco."
        : "A cópia deste vídeo ainda não chegou na nuvem. O Mac gera sozinho quando a fila de render fica livre; se estiver com pressa, revise no Mac."}</p>}
    </div>
  );
  const bVel = <button className="tv-b" onClick={trocarVel} aria-label={`Velocidade ${vel}×`}>{String(vel).replace(".", ",")}×</button>;
  const bVolta = <button className="tv-b" onClick={() => ir(agora - 1)} aria-label="Voltar 1 segundo" disabled={!ok}><b className="tv-seg">−1s</b></button>;
  const bAvanca = <button className="tv-b" onClick={() => ir(agora + 1)} aria-label="Avançar 1 segundo" disabled={!ok}><b className="tv-seg">+1s</b></button>;
  const bNota = <button className="tv-b nota" onClick={() => abrirNota(false)} aria-label="Nota neste ponto">{IconeG("pino", 22)}Nota</button>;
  const bTocar = <button className="tv-b tocar" onClick={tocar} aria-label={tocando ? "Pausar" : "Tocar"} disabled={!ok}>{tocando ? IconeG("pausa", 24) : IconeG("tocar", 24)}</button>;
  const fileira = <div className="tv-fileira">{bVel}{bVolta}{bTocar}{bAvanca}{bNota}</div>;

  const linha = (
    <div className="tv-tempo">
      <div className="tv-trilha">
        <span className="tv-base" /><span className="tv-feito" style={{ width: `${pctAgora}%` }} />
        {(det?.notas ?? []).concat(notasDaqui).map((n, k) => <i key={`n${k}`} className="tv-mk-nota" style={{ left: `${pct(n.quadro)}%` }} aria-hidden="true" />)}
        <span className="tv-cab" style={{ left: `${pctAgora}%` }} />
        <input type="range" min="0" max={Math.max(total, 0.1)} step="0.05" value={Math.min(agora, total || agora)} onChange={(e) => ir(Number(e.target.value))} aria-label="Posição no vídeo" disabled={!ok} />
        {itens.map((i, n) => {
          const e = estadoDe(i);
          return <button key={i.id} className={`tv-mk${e === "ok" ? " ok" : e === "nao" ? " nao" : ""}${foco?.id === i.id && aba === "conferir" ? " on" : ""}`} style={{ left: `${pct(i.quadro)}%` }} onClick={() => irItem(n)} aria-label={`Item ${n + 1}: ${i.titulo}`}>{n + 1}</button>;
        })}
      </div>
      <div className="tv-tempos"><b>{relogio(agora)}</b><span className="fraco">{relogio(total)}</span></div>
    </div>
  );

  const avisos = (
    <>
      {det?.copia?.velha && <p className="faixa neutro tv-faixa" role="status"><span>Esta cópia é de antes da última mexida do Jota no vídeo. A nova está a caminho; para ter certeza, espere ou revise no Mac.</span></p>}
      {aviso && <p className={`faixa ${aviso.tom} tv-faixa`} role="status"><span>{aviso.texto}</span></p>}
      {naoGuardou && <p className="faixa erro tv-faixa" role="alert"><span>O celular não conseguiu guardar o rascunho (memória cheia?). Não feche esta tela antes de mandar.</span></p>}
      {jaFoi && !aviso && <p className={`faixa ${jaFoi.ok ? "ok" : "erro"} tv-faixa`} role="status"><span>{jaFoi.ok ? (rasc.enviadoTipo === "aprovar" ? "O Mac recebeu a aprovação." : "O Mac recebeu e passou ao Jota.") : `O Mac não conseguiu aplicar: ${jaFoi.erro ?? "erro"}. O que você marcou voltou para cá: confira e mande de novo.`}</span></p>}
      {esperando.length > 0 && !aviso && <p className="faixa neutro tv-faixa" role="status"><span>{(() => {
        const t = Date.parse(esperando[0].criado), hora = new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
        const base = esperando.at(-1).tipo === "aprovar" ? "Aprovação enviada" : "Envio ao Jota feito";
        return Date.now() - t > 2 * 3600 * 1000 ? `${base} às ${hora}, e o Mac ainda não recebeu. Ele aplica quando ligar; o que você marcou fica guardado aqui.` : `${base}: esperando o Mac receber.`;
      })()}</span></p>}
    </>
  );

  const eFoco = foco ? estadoDe(foco) : null;
  const cartao = (
    <div className="tv-cartao" {...deslizar}>
      <div className="tv-cartao-cab">
        <div className={`seg tv-abas${ned.notas.length ? " tres" : ""}`} role="tablist">
          <button role="tab" aria-selected={aba === "conferir"} className={aba === "conferir" ? "ativa" : ""} onClick={() => setAba("conferir")}>Conferir{acao.pendentes > 0 && <span className="conta">{acao.pendentes}</span>}</button>
          <button role="tab" aria-selected={aba === "notas"} className={aba === "notas" ? "ativa" : ""} onClick={() => setAba("notas")}>Notas{nNotas > 0 && <span className="conta apagada">{nNotas}</span>}</button>
          {ned.notas.length > 0 && <button role="tab" aria-selected={aba === "edicao"} className={aba === "edicao" ? "ativa" : ""} onClick={() => setAba("edicao")}>Da edição<span className={`conta${nedNovo ? " ned-nova" : " apagada"}`}>{ned.notas.length}</span></button>}
        </div>
        {aba === "conferir" && itens.length > 1 && (
          <span className="tv-setas">
            <button className="tv-redondo" onClick={() => irItem(pos - 1)} disabled={pos <= 0} aria-label="Item anterior">{Seta("esq", 22)}</button>
            <button className="tv-redondo" onClick={() => irItem(pos + 1)} disabled={pos >= itens.length - 1} aria-label="Próximo item">{Seta("dir", 22)}</button>
          </span>
        )}
      </div>
      {aba === "conferir" && (foco ? (
        <div className="tv-item">
          <div className="tv-item-de">
            <b>Item {pos + 1} de {itens.length} · {relogio(foco.quadro / fps)}</b>
            <span className="tv-pontos" aria-hidden="true">{itens.map((i, n) => { const e = estadoDe(i); return <i key={i.id} className={n === pos ? "on" : e === "ok" ? "ok" : e === "nao" ? "nao" : ""} />; })}</span>
            <button className="tv-ler" onClick={() => setLerTudo(true)}>{IconeG("ler", 18)}Ler tudo</button>
          </div>
          <div className="tv-item-corpo">
            <div className="tv-item-tx">
              <h3>{foco.titulo}</h3>
              <div className="tv-item-texto">{foco.antes && <p className="tv-antes">{foco.antes}</p>}<p>{foco.agora}</p></div>
            </div>
            <div className="tv-dupla">
              <button className={`tv-b2${eFoco === "ok" ? " marcado-ok" : ""}`} aria-pressed={eFoco === "ok"} onClick={() => { setItem(foco.id); marcar(foco, "ok"); }}>{IconeG("ok", 20)}Ficou bom</button>
              <button className={`tv-b2${eFoco === "nao" ? " marcado-nao" : ""}`} aria-pressed={eFoco === "nao"} onClick={() => ainda(foco)}>Ainda não</button>
            </div>
          </div>
          {eFoco === "nao" && (
            <button className="tv-falta" onClick={() => abrirEscrever({ tipo: "falta", id: foco.id })}>
              {faltaDe(foco) ? <><b>Falta:</b> {faltaDe(foco)}</> : <span className="fraco">Escrever o que ainda falta (opcional)</span>}
            </button>
          )}
        </div>
      ) : <p className="vazio tv-vazio">Primeira revisão: não há lista de itens para conferir. Assista e, se precisar, deixe notas.</p>)}
      {aba === "edicao" && (
        <div className="tv-notas-rola">
          {ned.notas.length ? (
            <>
              <p className="tv-ned-cab">A conversa de edição deixou{ned.entrega && !Number.isNaN(Date.parse(ned.entrega)) ? ` na entrega de ${new Date(ned.entrega).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", " às")}` : " na entrega"}. Só para ler.</p>
              <ul className="tv-ned">
                {ned.notas.map((n, i) => (
                  <li key={i}>
                    <div className="tv-ned-topo">
                      <b className={`tv-ned-tipo t-${n.tipo}`}>{TIPOS_NOTA_EDICAO[n.tipo]}</b>
                      {n.de != null ? <button className="tv-ned-ir" onClick={() => ir(n.de)} aria-label={`Ir para ${tempoCurto(n.de)} no vídeo`}>{IconeG("tocar", 14)}{tempoCurto(n.de)}</button> : <span className="fraco">vídeo todo</span>}
                    </div>
                    <p>{n.texto}</p>
                    {n.onde && <span className="fraco">{n.onde}</span>}
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="vazio"><b>A conversa não deixou nota neste vídeo.</b> Quando ela deixar algo para olhar, uma escolha ou o que ficou de fora, aparece aqui.</p>}
        </div>
      )}
      {aba === "notas" && (
        <div className="tv-notas-rola">
          <ul className="tv-notas">
            {notasDaqui.map((n, i) => <li key={`a${i}`} className="nova"><button onClick={() => ir(n.quadro / fps)}><span className="etiqueta tom-nota">{relogio(n.quadro / fps)}</span><span>{n.texto}</span></button><button className="tv-redondo leve" onClick={() => tirarNota(false, i)} aria-label="Tirar esta nota">{IconeG("x", 22)}</button></li>)}
            {geraisDaqui.map((t, i) => <li key={`g${i}`} className="nova"><button><span className="etiqueta tom-ok">geral</span><span>{t}</span></button><button className="tv-redondo leve" onClick={() => tirarNota(true, i)} aria-label="Tirar esta nota">{IconeG("x", 22)}</button></li>)}
            {(det?.notas ?? []).map((n) => <li key={`n${n.i}`}><button onClick={() => ir(n.quadro / fps)}><span className="etiqueta tom-neutro">{relogio(n.quadro / fps)}</span><span>{n.texto}</span></button></li>)}
            {(det?.gerais ?? []).map((n) => <li key={`og${n.i}`}><button><span className="etiqueta tom-neutro">geral</span><span>{n.texto}</span></button></li>)}
          </ul>
          {nNotas === 0 && <p className="vazio">Nenhuma nota. O botão Nota deixa uma nota no ponto em que o vídeo está.</p>}
          <button className="botao tv-geral" onClick={() => abrirNota(true)}>{IconeG("lapis", 20)}Nota geral (vale para o vídeo todo)</button>
        </div>
      )}
    </div>
  );

  const botaoFinal = jaEnviou ? <button className="botao grande tv-final" disabled>{rasc.enviadoTipo === "aprovar" ? "Aprovação enviada" : "Enviado ao Jota"}</button>
    : acao.tipo === "falta" ? <button className="botao grande tv-final" disabled>{acao.pendentes === 1 ? "Falta conferir 1 item" : `Falta conferir ${acao.pendentes} itens`}</button>
    : acao.tipo === "mandar" ? <button className="botao ouro grande tv-final" disabled={mandando} onClick={() => setConfirma("mandar")}>{IconeG("enviar", 22)}{mandando ? "Mandando…" : `Mandar ao Jota · ${acao.quantos} ${acao.quantos === 1 ? "ajuste" : "ajustes"}`}</button>
    : <button className="botao ouro grande tv-final" disabled={mandando} onClick={() => setConfirma("aprovar")}>{IconeG("ok", 22)}{mandando ? "Mandando…" : "Aprovar o vídeo"}</button>;

  const itemEsc = escrever?.tipo === "falta" ? itens.find((i) => i.id === escrever.id) : null;
  const sobre = (
    <>
      {escrever?.tipo === "falta" && itemEsc && (
        <TelaEscrever titulo={`O que ainda falta · item ${itens.indexOf(itemEsc) + 1}`} ctxTitulo={itemEsc.titulo} ctxTexto={itemEsc.agora} tempo={itemEsc.quadro / fps} capa={capa}
          valor={faltaDe(itemEsc)} chaveEscrita={`studio-revisao-escrita:${v.slug}:falta:${itemEsc.id}`} dica="fica guardado no aparelho" aoFechar={fecharEscrever} aoGuardar={(t) => { escreverFalta(itemEsc, t.trim()); fecharEscrever(); }} />
      )}
      {escrever?.tipo === "nota" && (
        <TelaEscrever titulo={escrever.geral ? "Nota geral" : `Nota em ${relogio(escrever.seg ?? agora)}`}
          ctxTitulo={escrever.geral ? "Vale para o vídeo todo" : "O vídeo pausou aqui"}
          ctxTexto={escrever.geral ? "Sem tempo marcado. Vai ao Jota junto com as outras notas." : "A nota vai ao Jota com este tempo. Para nota do vídeo todo, use “Nota geral” na aba Notas."}
          tempo={escrever.geral ? null : escrever.seg ?? agora} capa={capa} valor="" chaveEscrita={`studio-revisao-escrita:${v.slug}:${escrever.geral ? "geral" : "nota"}`} dica="fica guardado no aparelho" aoFechar={fecharEscrever} aoGuardar={guardarNota} />
      )}
      {lerTudo && foco && (
        <div className="folha-fundo" onClick={(e) => e.target === e.currentTarget && setLerTudo(false)}>
          <div className="folha tv-ler-folha" role="dialog" aria-modal="true" aria-label={`Item ${pos + 1}`}>
            <span className="alca" aria-hidden="true" />
            <p className="fraco"><b>Item {pos + 1} de {itens.length} · {relogio(foco.quadro / fps)}</b></p>
            <h3>{foco.titulo}</h3>
            {foco.antes && <p className="tv-antes solto"><span className="rotulo">antes</span>{foco.antes}</p>}
            <p>{foco.agora}</p>
            {eFoco === "nao" && faltaDe(foco) && <p><b>Falta:</b> {faltaDe(foco)}</p>}
            <button className="botao grande" onClick={() => setLerTudo(false)}>Fechar</button>
          </div>
        </div>
      )}
      {confirma && (
        <div className="folha-fundo" onClick={(e) => e.target === e.currentTarget && setConfirma(null)}>
          <div className="folha" role="dialog" aria-modal="true" aria-label="Confirmar">
            <span className="alca" aria-hidden="true" />
            <h3 className="tv-folha-t">{confirma === "aprovar" ? "Aprovar este vídeo?" : `Mandar ${acao.quantos} ${acao.quantos === 1 ? "ajuste" : "ajustes"} ao Jota?`}</h3>
            <p className="suave">{confirma === "aprovar" ? "O Jota exporta e posta no card, e o vídeo é lançado no Ritmo." : "O Jota recebe as notas e os itens marcados como “ainda não” e o vídeo volta para cá quando ele terminar."}</p>
            <div className="dupla"><button className="botao grande" onClick={() => setConfirma(null)}>Cancelar</button><button className="botao ouro grande" onClick={() => mandar(confirma)}>{confirma === "aprovar" ? "Aprovar" : "Mandar"}</button></div>
          </div>
        </div>
      )}
    </>
  );

  if (largo) {
    return (
      <div className="tv largo" role="dialog" aria-modal="true" aria-label={`Revisar ${nomeUnico(v)}`}>
        <div className="tv-palco">{quadroDoVideo}</div>
        <div className="tv-dir">
          {cab}{linha}{fileira}
          <div className="tv-meio">{avisos}{cartao}</div>
          <div className="tv-acao">{botaoFinal}</div>
        </div>
        {sobre}
      </div>
    );
  }
  return (
    <div className="tv pe" role="dialog" aria-modal="true" aria-label={`Revisar ${nomeUnico(v)}`}>
      {cab}
      <div className={`tv-palco${deitadoV ? " deitado" : ""}`}>
        {!deitadoV && <div className="tv-lado">{bVel}{bVolta}</div>}
        {quadroDoVideo}
        {!deitadoV && <div className="tv-lado">{bAvanca}{bNota}</div>}
      </div>
      {linha}
      {deitadoV && fileira}
      <div className="tv-meio">{avisos}{cartao}</div>
      <div className="tv-acao">{botaoFinal}</div>
      {sobre}
    </div>
  );
}
