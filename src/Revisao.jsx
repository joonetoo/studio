import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ESTADOS_JOTA, horaCurta } from "./demandas/logica.js";
import { comOJota, nomeDoVideo, prontosParaRevisar, SIGLAS } from "./casca-logica.js";
import { Icone } from "./marca.jsx";

// Aba Studio de revisão.
// NO MAC (etapa 2a, 04/12/2026): o Studio de revisão de hoje abre INTEIRO aqui dentro, num quadro, igual ao Ritmo.
// É o mesmo programa que roda neste Mac (porta 3200): mesma lista com as capas, mesma fila de render, mesmo editor.
// Como o Studio de produção mora na internet e o Studio de revisão mora no Mac, o Chrome pergunta UMA vez se esta
// página pode falar com os programas deste computador ("acesso à rede local"). Só o Joel responde essa pergunta.
// NO CELULAR (e com o Studio de revisão desligado): a lista do que está pronto e do que está com o Jota, só leitura,
// e o botão que abre o Studio de revisão pelo Tailscale. Assistir pelo celular sem o Mac é a etapa 2b (cópia na nuvem).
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

function useStudioDoMac(ligar) {
  const [perm, setPerm] = useState(null);
  const [fase, setFase] = useState("vendo"); // vendo | pedir | perguntando | negado | desligado | aberto
  const tentando = useRef(false);

  const tentar = useCallback(async (perguntar) => {
    if (tentando.current) return;
    tentando.current = true;
    try {
      const p = await permissao();
      setPerm(p);
      // A pergunta do Chrome só existe quando a página vem da internet. Aberta do próprio Mac (teste), é só tentar.
      const daqui = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
      const vaiPerguntar = p === "prompt" && !daqui;
      if (vaiPerguntar && !perguntar) { setFase("pedir"); return; } // nada de caixinha do Chrome sem o Joel pedir
      if (vaiPerguntar) setFase("perguntando");
      const ok = await responde(vaiPerguntar ? 120000 : 4000); // com a pergunta na tela, espera a resposta dele
      const depois = await permissao();
      setPerm(depois);
      setFase(ok ? "aberto" : daqui ? "desligado" : depois === "denied" ? "negado" : depois === "prompt" ? "pedir" : "desligado");
    } finally { tentando.current = false; }
  }, []);

  // ao abrir a aba no Mac: vê em que pé está; desligado → tenta de novo sozinho; aberto → confere se continua no ar
  useEffect(() => {
    if (!ligar) return undefined;
    if (fase === "vendo") { tentar(false); return undefined; }
    if (fase === "desligado") { const t = setInterval(() => tentar(false), 5000); return () => clearInterval(t); }
    if (fase === "aberto") {
      let falhas = 0;
      const t = setInterval(async () => { falhas = (await responde(4000)) ? 0 : falhas + 1; if (falhas >= 2) setFase("desligado"); }, 15000);
      return () => clearInterval(t);
    }
    return undefined;
  }, [ligar, fase, tentar]);

  return { fase, perm, pedir: () => tentar(true), conferir: () => tentar(false) };
}

export default function Revisao({ d, celular, acordado, ativa }) {
  const colunas = d.quadros?.colunas ?? null;
  const jota = d.mac?.jota ?? null;
  const prontos = useMemo(() => prontosParaRevisar(colunas, jota), [colunas, jota]);
  const fila = useMemo(() => comOJota(colunas, jota), [colunas, jota]);
  const [jaAbriu, setJaAbriu] = useState(false); // a aba já foi aberta alguma vez (só então o Mac é procurado)
  useEffect(() => { if (ativa) setJaAbriu(true); }, [ativa]);
  const mac = useStudioDoMac(!celular && jaAbriu && ativa);
  const endereco = celular ? NO_CELULAR : NO_MAC;

  // Depois de aberto, o quadro fica montado enquanto o Studio de revisão responder (trocar de aba não perde o lugar).
  if (!celular && mac.fase === "aberto") {
    return <iframe className="quadro-revisao" title="Studio de revisão" src={NO_MAC} allow="fullscreen; autoplay; clipboard-write; local-network-access" />;
  }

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
      {celular ? (
        <div className="rv-aviso">
          <p><b>No celular, assistir e aprovar aqui dentro chega na próxima etapa.</b> Por enquanto a revisão abre no Studio de revisão, com o Tailscale ligado.</p>
          <a className="botao ouro" href={endereco} target="_blank" rel="noreferrer">Abrir o Studio de revisão {Icone.abrir}</a>
        </div>
      ) : mac.fase === "pedir" ? (
        <div className="rv-aviso">
          <p><b>O Studio de revisão abre aqui dentro.</b> Na primeira vez o Chrome pergunta se esta página pode falar com os programas deste Mac. Escolha <b>Permitir</b>: é o que deixa a aba mostrar o Studio de revisão que roda aqui.</p>
          <button className="botao ouro" onClick={mac.pedir}>Abrir aqui dentro</button>
          <a className="botao" href={endereco} target="_blank" rel="noreferrer">Abrir numa janela {Icone.abrir}</a>
        </div>
      ) : mac.fase === "perguntando" ? (
        <div className="rv-aviso" role="status">
          <p><b>O Chrome está perguntando</b> se esta página pode falar com os programas deste Mac. Escolha <b>Permitir</b> na caixinha que apareceu perto do endereço.</p>
        </div>
      ) : mac.fase === "negado" ? (
        <div className="rv-aviso">
          <p><b>O Chrome está bloqueando o Studio de revisão aqui dentro.</b> Para liberar: clique no ícone à esquerda do endereço (no app instalado, nos três pontinhos › Informações do app), ache "Acesso à rede local" e escolha Permitir. Depois toque em "Tentar de novo".</p>
          <button className="botao ouro" onClick={mac.conferir}>Tentar de novo</button>
          <a className="botao" href={endereco} target="_blank" rel="noreferrer">Abrir numa janela {Icone.abrir}</a>
        </div>
      ) : mac.fase === "desligado" ? (
        <div className="rv-aviso" role="status">
          <p><b>O Studio de revisão não está ligado neste computador.</b> Ele roda no Mac da edição. Assim que ligar, esta aba abre sozinha. Enquanto isso, a lista abaixo mostra o que está pronto.</p>
          <button className="botao" onClick={mac.conferir}>Tentar agora</button>
        </div>
      ) : (
        <p className="suave carregando" role="status">Procurando o Studio de revisão neste Mac…</p>
      )}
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
