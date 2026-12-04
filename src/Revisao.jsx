import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { horaCurta } from "./demandas/logica.js";
import { agenciaDe, aprovadosHoje, detalhe, emEdicao, estadoCurto, etiqueta, nomeUnico, paraRevisar, porMes, quando, textoRender } from "./revisao/logica.js";
import { SIGLAS } from "./casca-logica.js";
import { Icone } from "./marca.jsx";

// Aba Studio de revisão (tela nova, jeito A aprovado pelo Joel em 04/12/2026): a lista dos vídeos para revisar com a
// capa de cada um, o que está em edição, os aprovados de hoje e um aviso pequeno de render. Igual no Mac e no celular.
// Tudo aqui é LEITURA do espelho que a ponte do Mac publica na nuvem (lista, capas e render): nada grava.
// "Revisar" abre o editor de vídeo, que continua sendo o do Studio de revisão que roda no Mac (porta 3200):
//   · no Mac, dentro da aba, com um botão para voltar à lista (o Chrome pede uma permissão, uma vez só);
//   · no celular, pelo Tailscale, como sempre. Assistir pelo celular sem o Mac é a próxima parte.
const NO_MAC = "http://localhost:3200/";
const NO_CELULAR = "http://macbook-pro-de-joel:3200/";

// O Studio de revisão está respondendo neste computador? (a resposta vem "opaca": só interessa se chegou)
async function responde(prazo) {
  try { await fetch(`${NO_MAC}_painel/manifest.webmanifest`, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(prazo) }); return true; }
  catch { return false; }
}
async function permissao() {
  try { return (await navigator.permissions.query({ name: "local-network-access" })).state; } // granted | prompt | denied
  catch { return "livre"; } // navegador que não tem essa pergunta: é só tentar
}

// O editor deste Mac: dá para abrir aqui dentro? vendo | pedir | perguntando | negado | desligado | pronto
function useEditorDoMac(ligar) {
  const [fase, setFase] = useState("vendo");
  const tentando = useRef(false);

  const tentar = useCallback(async (perguntar) => {
    if (tentando.current) return;
    tentando.current = true;
    try {
      const p = await permissao();
      // A pergunta do Chrome só existe quando a página vem da internet. Aberta do próprio Mac (teste), é só tentar.
      const daqui = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
      const vaiPerguntar = p === "prompt" && !daqui;
      if (vaiPerguntar && !perguntar) { setFase("pedir"); return; } // nada de caixinha do Chrome sem o Joel pedir
      if (vaiPerguntar) setFase("perguntando");
      const ok = await responde(vaiPerguntar ? 120000 : 4000); // com a pergunta na tela, espera a resposta dele
      const depois = await permissao();
      setFase(ok ? "pronto" : daqui ? "desligado" : depois === "denied" ? "negado" : depois === "prompt" ? "pedir" : "desligado");
    } finally { tentando.current = false; }
  }, []);

  useEffect(() => {
    if (!ligar) return undefined;
    if (fase === "vendo") { tentar(false); return undefined; }
    if (fase === "desligado") { const t = setInterval(() => tentar(false), 5000); return () => clearInterval(t); }
    if (fase === "pronto") {
      let falhas = 0;
      const t = setInterval(async () => { falhas = (await responde(4000)) ? 0 : falhas + 1; if (falhas >= 2) setFase("desligado"); }, 15000);
      return () => clearInterval(t);
    }
    return undefined;
  }, [ligar, fase, tentar]);

  return { fase, pedir: () => tentar(true), conferir: () => tentar(false) };
}

const Capa = ({ src, classe = "" }) => (src
  ? <span className={`rv-capa ${classe}`} aria-hidden="true" style={{ backgroundImage: `url("${src}")` }} />
  : <span className={`rv-capa vazia ${classe}`} aria-hidden="true">{Icone.tocar}</span>);

const Bolinha = ({ ag }) => (ag ? <span className={`bolinha pequena ag-${ag}`} aria-hidden="true">{SIGLAS[ag] ?? ""}</span> : null);

function AvisoRender({ render, videos, celular }) {
  const t = textoRender(render, videos);
  if (celular) {
    return <p className="rv-render-cel" role="status">{t ? <><span className="girando rv-gira">{Icone.atualizar}</span>{t.titulo.replace("Renderizando · ", "Renderizando ")} · {t.linha}</> : <><span className="ponto cinza" />Nenhum render agora</>}</p>;
  }
  if (!t) return <div className="cartao rv-render" role="status"><span className="ponto cinza" /><span className="suave">Nenhum render agora</span></div>;
  return (
    <div className="cartao rv-render" role="status">
      <span className="rv-render-ic"><span className="girando">{Icone.atualizar}</span></span>
      <span className="rv-render-txt"><b>{t.titulo}</b><span className="suave">{t.linha}</span></span>
      {t.espera > 0 && <span className="fraco rv-render-fila">+{t.espera} na fila</span>}
    </div>
  );
}

export default function Revisao({ d, r, celular, acordado, ativa }) {
  const { lista, capas } = r;
  const [vista, setVista] = useState("agora"); // agora | todos
  const [video, setVideo] = useState(null); // slug do vídeo aberto no editor (só no Mac)
  const [jaAbriu, setJaAbriu] = useState(false); // a aba já foi aberta alguma vez (só então o editor do Mac é procurado)
  useEffect(() => { if (ativa) setJaAbriu(true); }, [ativa]);
  const mac = useEditorDoMac(!celular && jaAbriu && ativa);
  const querAbrir = useRef(null);

  const revisar = useMemo(() => paraRevisar(lista), [lista]);
  const edicao = useMemo(() => emEdicao(lista), [lista]);
  const aprovados = useMemo(() => aprovadosHoje(lista), [lista]);
  const meses = useMemo(() => (vista === "todos" ? porMes(lista) : []), [lista, vista]);
  const total = lista?.videos?.length ?? 0;

  // depois do "Permitir" do Chrome, abre o vídeo que ele tinha pedido
  useEffect(() => { if (mac.fase === "pronto" && querAbrir.current) { setVideo(querAbrir.current); querAbrir.current = null; } }, [mac.fase]);

  const endereco = (slug) => `${celular ? NO_CELULAR : NO_MAC}?video=${encodeURIComponent(slug)}`;
  const abrir = (e, slug) => {
    if (celular || e.metaKey || e.ctrlKey) return; // celular (Tailscale) e Cmd+clique: o link abre numa aba nova
    if (mac.fase === "pronto") { e.preventDefault(); setVideo(slug); }
    else if (mac.fase === "pedir") { e.preventDefault(); querAbrir.current = slug; mac.pedir(); }
    // negado, desligado ou ainda vendo: o link abre numa janela
  };

  // ---------- o editor aberto dentro da aba (Mac) ----------
  const aberto = !celular && video && mac.fase === "pronto" ? (lista?.videos ?? []).find((v) => v.slug === video) ?? { slug: video } : null;
  if (aberto) {
    return (
      <div className="rv-editor">
        <div className="rv-editor-topo">
          <button className="botao" onClick={() => setVideo(null)}>{Icone.voltar}Lista</button>
          <Bolinha ag={agenciaDe(aberto)} />
          <b>{nomeUnico(aberto)}</b>
          <span className="suave rv-editor-sub">{detalhe(aberto)}</span>
          <a className="botao leve" href={endereco(aberto.slug)} target="_blank" rel="noreferrer">Abrir numa janela {Icone.abrir}</a>
        </div>
        <iframe key={aberto.slug} className="quadro-revisao" title={`Editor de ${nomeUnico(aberto)}`} src={endereco(aberto.slug)} allow="fullscreen; autoplay; clipboard-write; local-network-access" />
      </div>
    );
  }

  // ---------- avisos ----------
  const avisos = (
    <>
      {r.ok === false && <p className="faixa neutro"><span>Não consegui atualizar a lista agora{lista?.atualizado ? `: esta é a das ${horaCurta(lista.atualizado)}` : ""}.</span><button className="botao" onClick={r.atualizar} disabled={r.lendo}>{r.lendo ? "Lendo…" : "Tentar de novo"}</button></p>}
      {r.ok !== false && d.filaOk === true && acordado === false && <p className="faixa neutro"><span>O Mac está desligado ou dormindo. A lista é a última que ele mandou{d.mac?.visto ? `, às ${horaCurta(d.mac.visto)}` : ""}.</span></p>}
      {r.ok !== false && acordado === true && d.mac?.revisao === false && <p className="faixa neutro"><span>O Studio de revisão está desligado no Mac. A lista é a última que ele mandou{lista?.atualizado ? `, às ${horaCurta(lista.atualizado)}` : ""}, e o editor não abre até ele ligar.</span></p>}
      {!celular && mac.fase === "pedir" && <p className="faixa neutro"><span>Para o editor abrir aqui dentro, o Chrome pergunta uma vez se esta página pode falar com os programas deste Mac. Escolha <b>Permitir</b>.</span><button className="botao" onClick={mac.pedir}>Permitir agora</button></p>}
      {!celular && mac.fase === "perguntando" && <p className="faixa neutro" role="status"><span>O Chrome está perguntando se esta página pode falar com os programas deste Mac. Escolha <b>Permitir</b> na caixinha perto do endereço.</span></p>}
      {!celular && mac.fase === "negado" && <p className="faixa neutro"><span>O Chrome está bloqueando o editor aqui dentro, então "Revisar" abre numa janela. Para liberar: ícone à esquerda do endereço › "Acesso à rede local" › Permitir.</span><button className="botao" onClick={mac.conferir}>Tentar de novo</button></p>}
    </>
  );

  if (!lista) {
    return (
      <div className="rv">
        {r.ok === false
          ? <div className="carregando"><p className="aviso-erro">Não consegui ler a lista de vídeos.</p><button className="botao ouro" onClick={r.atualizar}>Tentar de novo</button></div>
          : <p className="suave carregando" role="status">Lendo a lista de vídeos…</p>}
      </div>
    );
  }

  // ---------- as linhas ----------
  const linhaRevisar = (v) => {
    const e = etiqueta(v), ag = agenciaDe(v), det = detalhe(v), qd = quando(v.desde);
    const etqs = <><span className={`etiqueta tom-${e.tom}`}>{e.texto}</span>{v.notas > 0 && <span className="etiqueta tom-neutro">{v.notas === 1 ? "1 nota sua" : `${v.notas} notas suas`}</span>}</>;
    if (celular) {
      return (
        <li key={v.slug}>
          <a className="cartao rv-video-cel" href={endereco(v.slug)} target="_blank" rel="noreferrer">
            <Capa src={capas[v.slug]} classe="grande" />
            <span className="rv-nome"><span className="rv-titulo"><Bolinha ag={ag} /><b>{nomeUnico(v)}</b></span>
              {det && <span className="suave rv-sub">{det}</span>}
              <span className="rv-etqs">{etqs}<span className="fraco">{qd}</span></span></span>
          </a>
        </li>
      );
    }
    return (
      <li className="rv-video" key={v.slug}>
        <Capa src={capas[v.slug]} />
        <span className="rv-nome"><span className="rv-titulo"><Bolinha ag={ag} /><b>{nomeUnico(v)}</b></span>
          {det && <span className="suave rv-sub">{det}</span>}
          <span className="rv-etqs">{etqs}</span></span>
        {qd && <span className="fraco rv-quando">entregue {qd}</span>}
        <a className="botao ouro" href={endereco(v.slug)} target="_blank" rel="noreferrer" onClick={(ev) => abrir(ev, v.slug)}>Revisar</a>
      </li>
    );
  };
  const linhaEdicao = (c, i) => (
    <li className="rv-linha" key={`${c.nome}:${i}`}>
      <Bolinha ag={c.ag} />
      <span className="rv-nome"><b>{c.nome}</b></span>
      <span className={`etiqueta tom-${c.tom}`}>{c.texto}</span>
      {!celular && <span className="fraco rv-quando curto">{c.desde ? `desde ${quando(c.desde).replace("hoje ", "")}` : ""}</span>}
    </li>
  );
  const linhaTodos = (v) => {
    const e = estadoCurto(v), det = detalhe(v);
    return (
      <li className="rv-linha" key={v.slug}>
        <Capa src={capas[v.slug]} classe="mini" />
        <span className="rv-nome"><span className="rv-titulo"><Bolinha ag={agenciaDe(v)} /><b>{nomeUnico(v)}</b></span>{det && <span className="suave rv-sub">{det}</span>}</span>
        <span className={`etiqueta tom-${e.tom}`}>{e.texto}</span>
        <a className="botao" href={endereco(v.slug)} target="_blank" rel="noreferrer" onClick={(ev) => abrir(ev, v.slug)}>Abrir</a>
      </li>
    );
  };

  const escolha = (
    <div className="rv-escolha">
      <div className="pilula" role="group" aria-label="O que mostrar">
        <button className={vista === "agora" ? "ativa" : ""} aria-pressed={vista === "agora"} onClick={() => setVista("agora")}>Agora<span className={`conta${vista === "agora" ? "" : " apagada"}`}>{revisar.length + edicao.length}</span></button>
        <button className={vista === "todos" ? "ativa" : ""} aria-pressed={vista === "todos"} onClick={() => setVista("todos")}>Todos os vídeos<span className={`conta${vista === "todos" ? "" : " apagada"}`}>{total}</span></button>
      </div>
      <button className="botao so-icone" onClick={r.atualizar} disabled={r.lendo} aria-label="Atualizar a lista"><span className={r.lendo ? "girando" : ""}>{Icone.atualizar}</span></button>
    </div>
  );

  const agora = (
    <>
      <section className={celular ? "rv-secao" : "cartao rv-bloco"}>
        <h2>Para revisar<span className="conta">{revisar.length}</span>{!celular && revisar.length > 1 && <span className="fraco rv-ordem">do mais novo para o mais antigo</span>}</h2>
        {revisar.length ? <ul className={celular ? "rv-cartoes" : ""}>{revisar.map(linhaRevisar)}</ul> : <p className="vazio">Nada esperando revisão agora.</p>}
      </section>
      <section className="cartao rv-bloco">
        <h2>Em edição<span className="conta apagada">{edicao.length}</span></h2>
        {edicao.length ? <ul>{edicao.map(linhaEdicao)}</ul> : <p className="vazio">Nenhum vídeo em edição agora.</p>}
      </section>
    </>
  );
  const todos = meses.map((g) => (
    <section className="cartao rv-bloco" key={g.mes}>
      <h2>{g.mes}<span className="conta apagada">{g.videos.length}</span></h2>
      <ul>{g.videos.map(linhaTodos)}</ul>
    </section>
  ));
  const aprovadosBloco = (
    <section className="cartao rv-bloco">
      <h2>Aprovados hoje{aprovados.length > 0 && <span className="conta apagada">{aprovados.length}</span>}</h2>
      {aprovados.length ? (
        <ul>{aprovados.map((v) => (
          <li className="rv-linha" key={v.slug}>
            <span className="rv-ok" aria-hidden="true">{Icone.ok}</span>
            <span className="rv-nome"><b>{nomeUnico(v)}</b><span className="suave rv-sub">{[detalhe(v), `aprovado às ${quando(v.aprovado).replace("hoje ", "")}`].filter(Boolean).join(" · ")}</span></span>
          </li>
        ))}</ul>
      ) : <p className="vazio">Nenhum vídeo aprovado hoje ainda.</p>}
    </section>
  );

  if (celular) {
    return (
      <div className="rv">
        <AvisoRender render={d.mac?.render} videos={lista.videos} celular />
        {avisos}
        {escolha}
        {vista === "agora" ? <>{agora}{aprovadosBloco}</> : todos}
      </div>
    );
  }
  return (
    <div className="rv">
      {avisos}
      <div className="rv-mesa">
        <div className="rv-esq">{escolha}{vista === "agora" ? agora : todos}</div>
        <aside className="rv-dir"><AvisoRender render={d.mac?.render} videos={lista.videos} />{aprovadosBloco}</aside>
      </div>
    </div>
  );
}
