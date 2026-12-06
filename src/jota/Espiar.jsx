// Espiar uma conversa do Jota (Joel, 05/12/2026): a conversa filha de cada demanda, ao vivo e só para olhar. No Mac abre
// ao lado da janela "O que o Jota está fazendo"; no celular é uma folha inteira (o voltar do Android fecha). Nada aqui
// escreve na conversa: para pedir algo, "Falar com o Jota".
import { useEffect, useRef, useState } from "react";
import { Icone } from "../marca.jsx";
import { agenciaDoTitulo, estadoDaFilha, fioDaFilha, haQuanto, partesDoPasso, resumoDosPassos, semOPassoDeAgora } from "./espiar.js";
import { horaDaFala, nomeDaConversa } from "./logica.js";
import Texto from "./Texto.jsx";
import { useEspiar } from "./useEspiar.js";

// o ícone de cada tipo de passo (os tipos vêm da ponte, scripts/espiar.mjs)
const ICONE_DO_PASSO = {
  cmd: Icone.teclado, ler: Icone.doc, arquivo: Icone.doc, editar: Icone.lapis, img: Icone.imagem, buscar: Icone.imagem,
  recado: Icone.enviar, titulo: Icone.atualizar, andamento: Icone.lista, monitor: Icone.render, aviso: Icone.render,
  web: Icone.abrir, ajudante: Icone.jota, outro: Icone.cursor,
};
export const iconeDoPasso = (tipo) => ICONE_DO_PASSO[tipo] ?? Icone.cursor;

// um passo numa linha: ícone, "Rodou: **o que fez**", ×N e a hora
export function Passo({ p, agora = false }) {
  const { antes, forte } = partesDoPasso(p.texto);
  return (
    <li className={`esp-passo${agora ? " agora" : ""}`}>
      <span className="esp-passo-ic" aria-hidden="true">{iconeDoPasso(p.tipo)}</span>
      <span className="esp-passo-tx">{antes}{forte && <> <b>{forte}</b></>}{p.n > 1 && <span className="esp-vezes"> ×{p.n}</span>}</span>
      {p.t && <time dateTime={p.t}>{horaDaFala(p.t)}</time>}
    </li>
  );
}

// passos seguidos: o último bloco aberto; os de antes, numa pílula que abre e fecha
export function BlocoPassos({ b, ultimoSo = false }) {
  const [aberto, setAberto] = useState(b.aberto);
  if (ultimoSo) {
    const p = b.itens[b.itens.length - 1];
    return <ul className="esp-passos so-um"><Passo p={p} /></ul>;
  }
  const r = resumoDosPassos(b.itens);
  const quando = b.de && b.ate && horaDaFala(b.de) !== horaDaFala(b.ate) ? `${horaDaFala(b.de)} a ${horaDaFala(b.ate)}` : b.de ? horaDaFala(b.de) : "";
  return (
    <div className="esp-bloco">
      {(!b.aberto || aberto !== b.aberto) && (
        <button className={`esp-grupo${aberto ? " aberto" : ""}`} onClick={() => setAberto((x) => !x)} aria-expanded={aberto}>
          <span className="esp-grupo-ics" aria-hidden="true">{[...new Set(b.itens.map((x) => x.tipo))].slice(0, 4).map((t) => <span key={t}>{iconeDoPasso(t)}</span>)}</span>
          <span>{r.total} {r.total === 1 ? "passo" : "passos"}{quando ? ` · ${quando}` : ""}</span>
          <span className="esp-grupo-resumo">{r.texto}</span>
          <span className="esp-seta" aria-hidden="true">{Icone.seta}</span>
        </button>
      )}
      {aberto && <ul className="esp-passos">{b.itens.map((p) => <Passo key={p.id} p={p} />)}</ul>}
    </div>
  );
}

// uma fala da filha: o que ela escreveu (q "j"), o que chegou nela (q "ev": recado do Jota, Studio de revisão) ou o
// que alguém digitou direto nela (q "e")
function FalaDaFilha({ m }) {
  if (m.q === "ev") {
    return (
      <div className="esp-ev">
        <span className="esp-ev-av" aria-hidden="true">{m.de?.startsWith("Studio") ? Icone.filme : Icone.jota}</span>
        <div><small>{!m.de ? "Chegou" : /briefing/i.test(m.de) ? "Briefing do Jota" : `${m.de} mandou`}{m.t ? ` · ${horaDaFala(m.t)}` : ""}</small><div className="jt-txt"><Texto texto={m.texto} /></div></div>
      </div>
    );
  }
  if (m.q === "e") return <div className="jt-eu"><small>digitado na conversa{m.t ? ` · ${horaDaFala(m.t)}` : ""}</small><div className="jt-txt"><Texto texto={m.texto} /></div></div>;
  return <div className="jt-ele"><small>{m.t ? horaDaFala(m.t) : "conversa"}</small><div className="jt-txt"><Texto texto={m.texto} /></div></div>;
}

// as etapas do andamento (Leitura, Alterações, Render…): pílulas no Mac, tracinhos no celular
function Etapas({ etapas, celular }) {
  const l = etapas?.lista;
  if (!Array.isArray(l) || !l.length) return null;
  if (celular) return <div className="esp-tracos" aria-label={l.map((e) => `${e.nome}: ${e.estado}`).join(", ")}>{l.map((e, i) => <i key={i} className={e.estado} />)}</div>;
  return (
    <ol className="esp-etapas">
      {l.map((e, i) => <li key={i} className={e.estado}>{e.estado === "feita" ? Icone.ok : e.estado === "fazendo" ? Icone.render : null}<span>{e.nome}</span></li>)}
    </ol>
  );
}

// o corpo comum (Mac e celular): topo, etapas, fio e o rodapé "só para olhar"
function Corpo({ id, titulo, etiqueta, onFechar, falarComJota, celular }) {
  const { filha, pedido } = useEspiar(id);
  const [, tique] = useState(0);
  useEffect(() => { const t = setInterval(() => tique((x) => x + 1), 5000); return () => clearInterval(t); }, []); // "há N s" anda
  const est = pedido === "falhou" && !filha ? { tom: "fora", texto: "sem contato com a nuvem" } : estadoDaFilha(filha);
  const nome = nomeDaConversa({ titulo: filha?.titulo || titulo });
  const ag = agenciaDoTitulo(nome);

  const fioRef = useRef(null);
  const colado = useRef(true);
  useEffect(() => { const el = fioRef.current; if (el && colado.current) el.scrollTop = el.scrollHeight; }, [filha]);
  const rolou = () => { const el = fioRef.current; if (el) colado.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; };
  const agoraTx = filha?.trabalhando ? (filha.agora && filha.agora !== "pensando" ? filha.agora : "pensando") : null;
  const etapaAgora = filha?.etapas?.agora;
  const blocos = semOPassoDeAgora(fioDaFilha(filha?.itens), agoraTx);
  return (
    <>
      <div className="esp-cab">
        {celular && <button className="botao so-icone esp-voltar" onClick={onFechar} aria-label="Voltar para a lista">{Icone.voltar}</button>}
        {!celular && <span className={`esp-ag ag-${ag.classe}`} aria-hidden="true">{ag.sigla}</span>}
        <div className="esp-quem">
          <h2>{nome}</h2>
          <p className="esp-linha">
            {!celular && etiqueta && <span className="jt-etq fazendo">{etiqueta}</span>}
            <span className={`jt-estado ${est.tom}`}><span className="ponto" aria-hidden="true" />{est.texto}</span>
            {filha?.ultimo && est.tom === "trabalhando" && <span className="fraco">{celular ? haQuanto(filha.ultimo) : `novidade ${haQuanto(filha.ultimo)}`}</span>}
          </p>
        </div>
        {celular ? <span className={`esp-ag ag-${ag.classe}`} aria-hidden="true">{ag.sigla}</span> : (
          <div className="esp-acoes">
            <span className="esp-so-olhar">{Icone.olho}Só para olhar</span>
            <button className="botao pequeno" onClick={onFechar}>{Icone.x}Fechar</button>
          </div>
        )}
      </div>
      {(filha?.etapas?.lista?.length || etapaAgora) && (
        <div className="esp-topo-etapas">
          <Etapas etapas={filha.etapas} celular={celular} />
          {etapaAgora && <p className="esp-etapa-agora"><span aria-hidden="true">{Icone.render}</span><b>{etapaAgora}</b>{filha.etapas.t && <span className="fraco">{horaDaFala(filha.etapas.t)}</span>}</p>}
        </div>
      )}
      <div className="esp-fio" ref={fioRef} onScroll={rolou} aria-live="polite">
        {!filha && <p className="suave esp-vazio">{pedido === "falhou" ? "Sem contato com a nuvem agora. Tento de novo sozinho." : "Pedindo ao Mac a conversa… aparece em alguns segundos."}</p>}
        {filha?.naoAchei && <p className="suave esp-vazio">O Mac não achou esta conversa. Ela pode ter sido apagada ou ainda não ter começado.</p>}
        {filha && !filha.naoAchei && !blocos.length && <p className="suave esp-vazio">Esta conversa ainda não começou a trabalhar.</p>}
        {filha?.antes > 0 && <p className="esp-antes">{filha.antes} itens mais antigos ficaram no Mac</p>}
        {blocos.map((b) => (b.tipo === "passos" ? <BlocoPassos key={b.id} b={b} /> : <FalaDaFilha key={b.id} m={b.m} />))}
        {agoraTx && <div className="jt-pensando esp-agora" role="status"><i aria-hidden="true"><b /><b /><b /></i>{agoraTx}</div>}
        {!agoraTx && filha?.agora?.startsWith?.("esperando") && <div className="jt-pensando esp-agora parado" role="status">{Icone.render}{filha.agora}</div>}
      </div>
      <div className="esp-rodape">
        <span aria-hidden="true">{Icone.olho}</span>
        <span>{celular ? "Só para olhar" : "Só para olhar. Para pedir algo a esta conversa, fale com o Jota."}</span>
        <button className="botao pequeno" onClick={falarComJota}>{Icone.jota}Falar com o Jota</button>
      </div>
    </>
  );
}

// Mac: a janela ao lado da lista (mesmo véu)
export function JanelaFilha({ id, titulo, etiqueta, onFechar, falarComJota }) {
  return (
    <div className="jt-janela esp-janela" role="dialog" aria-modal="true" aria-label={`Conversa: ${nomeDaConversa({ titulo })}`}>
      <Corpo key={id} id={id} titulo={titulo} etiqueta={etiqueta} onFechar={onFechar} falarComJota={falarComJota} />
    </div>
  );
}

// celular: a folha inteira (quem abre cuida do voltar do Android)
export function FolhaFilha({ id, titulo, onFechar, falarComJota }) {
  return (
    <div className="folha-fundo esp-fundo">
      <div className="folha esp-folha" role="dialog" aria-modal="true" aria-label={`Conversa: ${nomeDaConversa({ titulo })}`}>
        <Corpo key={id} id={id} titulo={titulo} onFechar={onFechar} falarComJota={falarComJota} celular />
      </div>
    </div>
  );
}

// toque largo (deitado, Fold aberto): a conversa espiada no painel da direita, ao lado da lista (05/12/2026)
export function PainelFilha({ id, titulo, etiqueta, onFechar, falarComJota }) {
  return (
    <div className="esp-painel" role="region" aria-label={`Conversa: ${nomeDaConversa({ titulo })}`}>
      <Corpo key={id} id={id} titulo={titulo} etiqueta={etiqueta} onFechar={onFechar} falarComJota={falarComJota} />
    </div>
  );
}
