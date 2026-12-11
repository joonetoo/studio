import { createPortal } from "react-dom";
import ValorFicha from "./ValorFicha.jsx";
import { AG_FIXAS, valorDoCard, clienteDoCard } from "../revisao/valores.js";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AGENCIAS, ESTADOS_JOTA, alternar, estadoDoPedido, horaCurta, jotaDoCard, pedidoRecente, prazoInfo, resumoEscolhidos, textoPedido } from "./logica.js";
import { acrescentarPedido } from "./nuvem.js";
import { SIGLAS } from "../casca-logica.js";
import { Icone, IconeG, IconeT, Seta } from "../marca.jsx";
import { AvatarRosto } from "../jota/Avatar.jsx";
import Leitura from "./Leitura.jsx";
import { useDitado } from "../ditado.js";
import { useTravaRecarregar } from "../recarregar.js";
import Avulso from "./Avulso.jsx";
import { colunaAvulsos, selecaoParaMandar } from "./avulsos.js";

// Aba Demandas: a mesma tela que nasceu em 04/12/2026 (os três quadros, a ordem dos toques, a fala e
// "Mandar ao Jota"), agora dentro do Studio. Só lê os quadros; o que ela grava é o pedido, na linha
// demandas-pedidos-v1, com gravação condicional (nuvem.js).
//
// O caminho de um pedido, sempre um passo de cada vez:
//   escolhendo → contagem de 5 s (dá para desfazer) → mandando → no ar
//                                                     └→ não saiu: fica PARADO, guardado no aparelho
// Enquanto há contagem, envio ou pedido parado, a escolha e o texto ficam travados: o que está na tela é
// exatamente o que vai (ou foi) para o Jota. Pedido parado sai sozinho quando a internet volta (se for recente)
// ou o Joel escolhe "Tentar de novo" / "Descartar".
//
// Guardado só neste aparelho: a seleção e a fala sobrevivem a fechar a página antes de mandar.
// "demandas-pendente" (um pedido só) é a chave da Demandas antiga, que mora no mesmo endereço: o que estiver lá entra na lista daqui.
const LOCAL = { selecao: "demandas-selecao", fala: "demandas-fala", pendentes: "demandas-pendentes", pendenteAntigo: "demandas-pendente", secao: "demandas-secao" };
const ler = (k, padrao) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch { return padrao; } };
const guardar = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* ok */ } };
const DESFAZER_S = 5; // Joel, 05/12/2026: 10 s era muito
const TRES_MIN = 3 * 60 * 1000;
const MAX_POR_SECAO = 60;
// Studio novo, etapa 5 (11/12/2026): o arranjo do quadro aprovado (colunas com faixa de cor, abas em pílula, cartão
// com o Jota, valor e prazo, barra escura "N escolhidos / Fazer um pedido"; no Mac sem a coluna do Jota, o pedido abre
// num balão em cima da barra). Só muda o desenho: tocar, mandar, os 5 s de Desfazer, o valor e os avulsos são os
// mesmos de antes. Religar o arranjo antigo: false (e a coluna do Jota volta em Demandas, ver Casca.jsx).
export const DEMANDAS_NOVO = true;

export default function Demandas({ d, av, valores = null, padroes = null, celular, largo = false, acordado, aoAtencao, travado, vaga, aoPedido }) {
  const { quadros, lendo, erroQuadros, mac, pedidos, atualizarQuadros, atualizarFila, rapidoAte } = d;
  const [selecao, setSelecao] = useState(() => ler(LOCAL.selecao, []));
  const [fala, setFala] = useState(() => ler(LOCAL.fala, ""));
  // Studio 2.0: as seções de cada quadro viraram pílulas no topo dele, uma à vista por vez (a escolha fica no aparelho)
  const [secaoDe, setSecaoDe] = useState(() => ler(LOCAL.secao, {}));
  const [lendoCard, setLendoCard] = useState(null); // { card, secao } do card aberto na janela de leitura
  const [janelaAv, setJanelaAv] = useState(null); // { avulso } (null dentro = novo) da janela de um avulso
  const [apagadoAv, setApagadoAv] = useState(null); // { item, restam } durante os 10 s de desfazer de um avulso apagado
  const [filtro, setFiltro] = useState("tudo");
  // (se o Android descartou a página com a folha aberta, ela volta aberta: o histórico e a tela ficam de acordo)
  const [popMac, setPopMac] = useState(false); // etapa 5: o balão do pedido no Mac
  const [folha, setFolha] = useState(() => { try { return celular && !!window.history.state?.folhaDoPedido; } catch { return false; } });
  const [envio, setEnvio] = useState(null); // { pedido, restam } durante os 5 s de desfazer
  const [mandando, setMandando] = useState(false); // a contagem acabou e a nuvem ainda não respondeu
  const [aviso, setAviso] = useState(null); // { texto, tom }
  // Pedidos que não saíram (sem sinal, app fechado no meio). É uma LISTA: um pedido nunca toma o lugar de outro
  // que ainda não saiu. Fica guardada no aparelho na hora (não espera a tela), por isso o espelho em ref.
  const pendentesRef = useRef(null);
  const absorvido = useRef(null); // id do pedido que veio da chave da Demandas antiga
  if (pendentesRef.current === null) {
    const lista = ler(LOCAL.pendentes, []);
    const antigo = ler(LOCAL.pendenteAntigo, null);
    const ok = (Array.isArray(lista) ? lista : []).filter((x) => x && typeof x.id === "string" && Array.isArray(x.cards));
    if (antigo && typeof antigo.id === "string" && Array.isArray(antigo.cards)) {
      absorvido.current = antigo.id;
      if (!ok.some((x) => x.id === antigo.id)) ok.push(antigo);
    }
    pendentesRef.current = ok;
  }
  const [pendentes, setPendentes] = useState(pendentesRef.current);
  const mudarPendentes = useCallback((f) => {
    const nova = f(pendentesRef.current);
    pendentesRef.current = nova;
    guardar(LOCAL.pendentes, nova.length ? nova : null);
    // a chave antiga só é limpa se ainda guarda o pedido que entrou na lista daqui (a Demandas antiga pode ter gravado outro depois)
    if (absorvido.current && ler(LOCAL.pendenteAntigo, null)?.id === absorvido.current) guardar(LOCAL.pendenteAntigo, null);
    setPendentes(nova);
  }, []);

  useEffect(() => guardar(LOCAL.selecao, selecao), [selecao]);
  useEffect(() => guardar(LOCAL.secao, secaoDe), [secaoDe]);
  useEffect(() => guardar(LOCAL.fala, fala), [fala]);

  const ditado = useDitado(setFala);
  // puxar para recarregar o app (recarregar.js) não passa por cima do que está pela metade aqui
  useTravaRecarregar(!!envio, "um pedido ao Jota está na contagem do Desfazer");
  useTravaRecarregar(mandando, "um pedido ao Jota está saindo", true);
  useTravaRecarregar(ditado.ouvindo, "o microfone do pedido está ouvindo");
  useTravaRecarregar(!!apagadoAv, "um avulso apagado ainda pode ser desfeito");

  // ---- a folha do celular: o botão voltar do Android fecha a folha (em vez de fechar o app e mandar o pedido) ----
  const abrirFolha = useCallback(() => {
    try { window.history.pushState({ folhaDoPedido: 1 }, ""); } catch { /* ok */ }
    setFolha(true);
  }, []);
  const fecharFolha = useCallback(() => {
    setFolha(false);
    try { if (window.history.state?.folhaDoPedido) window.history.back(); } catch { /* ok */ }
  }, []);
  // ---- a janela de leitura de um card: o voltar do Android (e o Esc) fecha a janela ----
  const abrirCard = useCallback((card, secao) => {
    try { window.history.pushState({ cardAberto: 1 }, ""); } catch { /* ok */ }
    setLendoCard({ card, secao });
  }, []);
  const fecharCard = useCallback(() => {
    setLendoCard(null);
    try { if (window.history.state?.cardAberto) window.history.back(); } catch { /* ok */ }
  }, []);
  // ---- a janela de um avulso (nova ou existente): mesmo jeito da leitura (Esc e o voltar do Android fecham) ----
  const abrirAvulso = useCallback((avulso) => {
    try { window.history.pushState({ cardAberto: 1 }, ""); } catch { /* ok */ }
    setJanelaAv({ avulso });
  }, []);
  const fecharAvulso = useCallback(() => {
    setJanelaAv(null);
    try { if (window.history.state?.cardAberto) window.history.back(); } catch { /* ok */ }
  }, []);
  useEffect(() => {
    const voltou = () => { setFolha(false); setLendoCard(null); setJanelaAv(null); };
    window.addEventListener("popstate", voltou);
    return () => window.removeEventListener("popstate", voltou);
  }, []);
  useEffect(() => {
    if (!folha) { if (celular) ditado.parar(); return; } // folha fechada: o microfone não fica ouvindo escondido
    const tecla = (e) => { if (e.key === "Escape") fecharFolha(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folha, celular, fecharFolha]);
  useEffect(() => { if (!celular && folha) fecharFolha(); }, [celular, folha, fecharFolha]); // a janela alargou: a folha não existe no Mac
  useEffect(() => { if (celular) setPopMac(false); }, [celular]); // a janela estreitou: o balão do Mac vira a folha
  // o Esc fecha o balão só se nada estiver aberto por cima dele (leitura de um card, janela de um avulso)
  const porCima = !!lendoCard || !!janelaAv;
  useEffect(() => {
    if (!popMac || porCima) return;
    const tecla = (e) => { if (e.key === "Escape" && !e.defaultPrevented) setPopMac(false); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [popMac, porCima]);
  // balão fechado: o microfone não fica ouvindo escondido (como a folha do celular)
  useEffect(() => {
    if (!celular && DEMANDAS_NOVO && !popMac && ditado.ouvindo) ditado.parar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [popMac, celular]);
  // balão aberto: o foco vai para ele (teclado e leitor de tela)
  const balao = useRef(null);
  useEffect(() => { if (popMac) balao.current?.focus(); }, [popMac]);

  // ---- mandar, com 5 s para desfazer ----
  const emEnvio = useRef(new Set()); // ids saindo agora: o mesmo pedido nunca sai duas vezes ao mesmo tempo (a nuvem ainda confere o id)
  const mandados = useRef(new Set()); // pedidos que saíram desta tela: para avisar quando o Jota receber
  const desfeitos = useRef(new Set()); // pedidos desfeitos na contagem: não saem nem que o "Desfazer" chegue no último instante
  // sozinho = reenvio automático de um pedido que tinha ficado parado: não fecha o painel
  const enviar = useCallback(async (pedido, sozinho = false) => {
    setEnvio((e) => (e && e.pedido.id === pedido.id ? null : e)); // a contagem deste pedido acabou
    if (desfeitos.current.has(pedido.id) || emEnvio.current.has(pedido.id)) return;
    emEnvio.current.add(pedido.id);
    setMandando(true);
    mudarPendentes((l) => (l.some((x) => x.id === pedido.id) ? l : [...l, pedido])); // guardado no aparelho antes de tentar
    try {
      await acrescentarPedido(pedido);
      mandados.current.add(pedido.id);
      mudarPendentes((l) => l.filter((x) => x.id !== pedido.id));
      setSelecao((s) => s.filter((c) => !pedido.cards.some((x) => x.id === c.id)));
      setFala((f) => (f.trim() === pedido.fala ? "" : f)); // só apaga o texto se ainda for o do pedido que saiu
      if (!sozinho) { fecharFolha(); setPopMac(false); }
      setAviso({ texto: sozinho ? `O pedido de ${horaCurta(pedido.criado)}, que tinha ficado parado, saiu agora.` : "Pedido no ar. O Mac entrega ao Jota assim que pegar.", tom: "ok" });
      rapidoAte.current = Date.now() + 120000;
      atualizarFila();
    } catch (e) {
      if (!sozinho) setAviso({ texto: "Não consegui mandar agora. O pedido ficou guardado aqui.", tom: "erro" });
    } finally {
      emEnvio.current.delete(pedido.id);
      setMandando(emEnvio.current.size > 0);
    }
  }, [atualizarFila, rapidoAte, mudarPendentes, fecharFolha]);

  // Pedido parado e recente: tenta de novo sozinho ao abrir, quando a internet volta, quando o app volta para a
  // frente e de minuto em minuto. Repetir é seguro: a nuvem ignora um pedido com id que já chegou.
  // Pedido parado há muito tempo NÃO sai sozinho (o Joel pode já ter resolvido por outro aparelho): ele decide.
  useEffect(() => {
    const tentar = () => {
      if (document.visibilityState !== "visible" || navigator.onLine === false) return;
      for (const p of pendentesRef.current) if (pedidoRecente(p)) enviar(p, true);
    };
    tentar();
    const t = setInterval(tentar, 60000);
    window.addEventListener("online", tentar);
    document.addEventListener("visibilitychange", tentar);
    return () => { clearInterval(t); window.removeEventListener("online", tentar); document.removeEventListener("visibilitychange", tentar); };
  }, [enviar]);

  const parado = !mandando && !envio ? pendentes[0] ?? null : null; // pedido que não saiu e não está saindo agora
  // a casca acende um ponto vermelho na aba Demandas enquanto houver pedido parado
  useEffect(() => { aoAtencao?.(!!parado); }, [parado, aoAtencao]);

  useEffect(() => {
    if (!envio) return;
    if (envio.restam <= 0) { enviar(envio.pedido); return; }
    const t = setTimeout(() => setEnvio((e) => (e ? { ...e, restam: e.restam - 1 } : e)), 1000);
    return () => clearTimeout(t);
  }, [envio, enviar]);

  // fechou ou escondeu a página no meio dos 5 s: manda na hora, para não perder
  useEffect(() => {
    const f = () => { if (document.visibilityState === "hidden" && envio) enviar(envio.pedido); };
    document.addEventListener("visibilitychange", f);
    window.addEventListener("pagehide", f);
    return () => { document.removeEventListener("visibilitychange", f); window.removeEventListener("pagehide", f); };
  }, [envio, enviar]);

  useEffect(() => {
    if (!aviso || aviso.tom === "erro") return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  // O pedido que saiu desta tela chegou na conversa do Jota: avisa uma vez, em qualquer tamanho de tela.
  useEffect(() => {
    for (const id of mandados.current) {
      if (mac?.entregues?.[id]?.jota) {
        mandados.current.delete(id);
        setAviso({ texto: "Pedido entregue ao Jota.", tom: "ok" });
      }
    }
  }, [mac]);

  // Pedido "parado" que na verdade tinha chegado na nuvem (a resposta se perdeu no caminho): a lista de pedidos,
  // lida a cada 30 s, mostra. Sai da lista de parados sozinho, sem mandar de novo.
  useEffect(() => {
    const naNuvem = new Set(pedidos.map((p) => p?.id));
    const chegaram = pendentesRef.current.filter((p) => naNuvem.has(p.id) && !emEnvio.current.has(p.id));
    if (!chegaram.length) return;
    mudarPendentes((l) => l.filter((p) => !chegaram.some((c) => c.id === p.id)));
    setSelecao((s) => s.filter((c) => !chegaram.some((p) => p.cards.some((x) => x.id === c.id))));
    setFala((f) => (chegaram.some((p) => p.fala === f.trim()) ? "" : f));
    chegaram.forEach((p) => mandados.current.add(p.id));
    setAviso({ texto: `O pedido de ${horaCurta(chegaram[0].criado)} já tinha chegado na nuvem. Está tudo certo.`, tom: "ok" });
  }, [pedidos, mudarPendentes]);

  const travaEdicao = !!envio || mandando || pendentes.length > 0;
  // com o Jota na lateral, o pedido aparece na coluna dele só quando tem card escolhido ou pedido saindo/parado
  const pedidoNaTela = selecao.length > 0 || !!envio || mandando || pendentes.length > 0;
  useEffect(() => { aoPedido?.(pedidoNaTela); }, [pedidoNaTela, aoPedido]);
  const mandar = () => {
    if (travaEdicao) return; // um pedido de cada vez
    // sem card escolhido também vale (Joel, 05/12/2026): é pedido falado, de vídeo que não tem card (WhatsApp, TikTok)
    if (!selecao.length && !fala.trim()) { setAviso({ texto: "Escolha um vídeo ou diga o que é para fazer antes de mandar.", tom: "neutro" }); return; }
    if (ditado.ouvindo) ditado.parar();
    const quando = new Date();
    const aparelho = celular ? "celular" : "Mac";
    // avulsos pela lista de agora (o que foi corrigido em "Ver e editar" depois de escolher vai junto)
    const cards = selecaoParaMandar(selecao, itensAv, av?.ok === true && !av?.estranho); // linha em formato estranho não é "fresca"
    if (!cards.length && !fala.trim()) { setSelecao(cards); setAviso({ texto: "O avulso escolhido foi concluído ou apagado. Escolha outro vídeo ou diga o que é para fazer.", tom: "neutro" }); return; }
    if (cards.length !== selecao.length) setSelecao(cards);
    const pedido = { id: `p${quando.getTime()}`, criado: quando.toISOString(), aparelho, cards, fala: fala.trim(), texto: textoPedido({ cards, fala, quando, aparelho, valorDe: (c) => (valores?.vals ? valorDoCard(valores.vals, c) : null), clienteDe: clienteDoCard }) };
    setAviso(null);
    setEnvio({ pedido, restam: DESFAZER_S });
  };
  const desfazer = () => {
    if (!envio || emEnvio.current.has(envio.pedido.id)) return; // já saiu: não dá mais para dizer "nada foi mandado"
    desfeitos.current.add(envio.pedido.id);
    setEnvio(null);
    setAviso({ texto: "Pedido desfeito. Nada foi mandado.", tom: "neutro" });
  };
  // tirar todos os escolhidos de uma vez (Celular 2): só enquanto nada está saindo, e só tira da escolha (não apaga nada)
  const limpar = () => { if (!travaEdicao) setSelecao([]); };
  const descartar = (p) => {
    mudarPendentes((l) => l.filter((x) => x.id !== p.id));
    setAviso({ texto: "Pedido descartado. Os vídeos e o texto continuam aqui, se quiser mandar de novo.", tom: "neutro" });
  };

  // o texto do card não vai junto no pedido (o Jota abre o link); só deixa o pedido mais pesado
  const tocar = (card) => {
    if (envio || mandando) return;
    if (pendentesRef.current.length) { setAviso({ texto: "Há um pedido parado. Mande de novo ou descarte antes de escolher outros vídeos.", tom: "neutro" }); return; }
    const { desc, ...leve } = card;
    setSelecao((s) => alternar(s, leve));
  };
  const ordemDe = useMemo(() => new Map(selecao.map((c, i) => [c.id, i + 1])), [selecao]);
  const jota = mac?.jota ?? null;

  const itensAv = av?.itens;
  const temAv = !!av;
  const colunas = useMemo(() => [...(quadros?.colunas ?? []), ...(temAv ? [colunaAvulsos(itensAv ?? [])] : [])], [quadros, temAv, itensAv]);
  const lidoHora = quadros?.atualizado ? horaCurta(quadros.atualizado) : "";
  const contagem = (col) => (col.secoes ?? []).reduce((n, s) => n + (s.cards ?? []).filter((c) => !c.feito).length, 0);
  // Joel, 11/12: no celular em pé não há "Todos"; uma agência por vez, começando pela primeira que tiver demanda
  const semTodos = !!celular && !largo && DEMANDAS_NOVO;
  const filtroVale = !semTodos || colunas.some((c) => c.ag === filtro)
    ? filtro
    : (colunas.find((c) => contagem(c) > 0) ?? colunas[0])?.ag ?? "tudo";

  // As colunas só são refeitas quando muda o que elas mostram. Digitar ou ditar o pedido (que muda a cada
  // sílaba) não redesenha os cards: é o que mantém a tela leve, principalmente no celular.
  const emContagem = envio !== null;
  const colunasProntas = useMemo(() => {
    const cartao = (c, secao) => {
      const n = ordemDe.get(c.id);
      const pz = prazoInfo(c.prazo);
      const j = jotaDoCard(c, jota);
      // valor fora do padrão (10/12/2026): a faixa "Valor no Ritmo" embaixo do card de cliente fixo ainda por fazer
      const temValor = AG_FIXAS.includes(c.ag) && !c.feito && !c.alt && j !== "ok" && !!valores;
      return (
        <li key={c.id} className={temValor ? "tem-valor" : undefined}>
          <div className="dm-caixa">
          <button className={`dm-card${n ? " escolhido" : ""}${c.feito || j === "ok" ? " apagado" : ""}`} onClick={() => tocar(c)} aria-pressed={!!n}>
            {n ? <span className="ordem" aria-label={`Posição ${n} no pedido`}>{n}</span> : celular ? <span className="ordem vazia" aria-hidden="true" /> : null}
            <span className="dm-cli">{celular && <span className={`bolinha pequena ag-${c.ag}`} aria-hidden="true">{SIGLAS[c.ag] ?? ""}</span>}<span>{c.cli}</span></span>
            {c.tit && <span className="dm-tit">{c.tit}</span>}
            <span className="dm-pe">
              {c.alt && <span className="etiqueta tom-alt">alteração</span>}
              {j && <span className={`etiqueta tom-${ESTADOS_JOTA[j].tom}`}>{ESTADOS_JOTA[j].texto}</span>}
              <span className={`prazo${pz.urgente && !c.feito ? " urgente" : ""}`}>{pz.urgente && !c.feito ? Icone.raio : Icone.prazo}{c.feito ? "concluído" : pz.texto}</span>
            </span>
          </button>
          <button className="ler" aria-haspopup="dialog" onClick={() => (c.ag === "avulso" ? abrirAvulso((itensAv ?? []).find((a) => `avulso:${a.id}` === c.id) ?? null) : abrirCard(c, secao))}>{celular ? IconeG("ler", 20) : Icone.ler}{c.ag === "avulso" ? "Ver e editar" : celular ? "Ler o card" : "Ver o que está escrito"}</button>
          </div>
          {temValor && <ValorFicha card={c} valores={valores} padroes={padroes} celular={celular} />}
        </li>
      );
    };
    const coluna = (col, mostrarCabeca) => {
      const todas = [...(col.secoes ?? []), ...(col.recolhidas ?? [])];
      // sem escolha guardada: a primeira seção de sempre que tem card; as outras mostram a contagem na pílula
      const sel = todas.find((x) => x.nome === secaoDe[col.ag]) ?? (col.secoes ?? []).find((x) => (x.cards ?? []).length) ?? todas[0];
      const cards = sel?.cards ?? [];
      return (
        <section className={`coluna quadro-${col.ag}`} key={col.ag} aria-label={col.nome}>
          <div className={`coluna-topo${mostrarCabeca ? "" : " sem-cabeca"}`}>
            {mostrarCabeca && (
              <h2 className="coluna-cabeca">
                <span className={`bolinha ag-${col.ag}`} aria-hidden="true">{SIGLAS[col.ag] ?? ""}</span>
                {col.nome}
                <span className="fonte">{col.fonte}</span>
                {col.avulsos
                  ? <button className="abrir" onClick={() => abrirAvulso(null)} aria-label="Nova demanda avulsa">+ Nova</button>
                  : <a className="abrir" href={col.url} target="_blank" rel="noreferrer" aria-label={`Abrir o quadro ${col.nome}`}>Abrir {Icone.abrir}</a>}
              </h2>
            )}
            <div className="secoes" role="tablist" aria-label={`Listas de ${col.nome}`}>
              {todas.map((x, i) => {
                const n = (x.cards ?? []).length;
                return (
                  <button key={`${x.nome}:${i}`} role="tab" aria-selected={x === sel} className={`${x === sel ? "ativa" : ""}${n ? " tem" : ""}`} onClick={() => setSecaoDe((a) => ({ ...a, [col.ag]: x.nome }))}>
                    {x.nome}<span className="quanto">{n}</span>
                  </button>
                );
              })}
            </div>
            {col.avulsos && !mostrarCabeca && <button className="av-nova" onClick={() => abrirAvulso(null)} aria-label="Nova demanda avulsa">+ Nova</button>}
          </div>
          {sel && (cards.length ? (
            <>
              <ul className="lista">{cards.slice(0, MAX_POR_SECAO).map((c) => cartao(c, sel.nome))}</ul>
              {cards.length > MAX_POR_SECAO && <p className="vazio">E mais {cards.length - MAX_POR_SECAO} que não couberam aqui. Abra o quadro para ver todos.</p>}
            </>
          ) : <p className="vazio">{col.avulsos ? (/conclu/i.test(sel.nome) ? "Nenhum avulso concluído ainda." : <>Nada avulso agora. Chegou pelo WhatsApp ou é do seu TikTok? <button className="link" onClick={() => abrirAvulso(null)}>Criar um</button></>) : /altera/i.test(sel.nome) ? "Nenhuma alteração pedida." : col.ag === "fabio" && /demanda/i.test(sel.nome) ? "Nada novo do Fábio. Quando ele criar um card, aparece aqui." : "Nada aqui agora."}</p>)}
        </section>
      );
    };
    // ---- etapa 5: o cartão e a coluna do quadro novo (os mesmos toques e botões de cima, outro desenho) ----
    const cartaoNovo = (c, secao) => {
      const n = ordemDe.get(c.id);
      const pz = prazoInfo(c.prazo);
      const j = jotaDoCard(c, jota);
      const temValor = AG_FIXAS.includes(c.ag) && !c.feito && !c.alt && j !== "ok" && !!valores;
      const urgente = pz.urgente && !c.feito;
      const prazo = <span className={`dn-prazo${urgente ? " urgente" : ""}`}>{urgente && Icone.raio}{c.feito ? "concluído" : pz.texto}</span>;
      return (
        <li key={c.id} className="dn-item">
          <div className={`dn-card${n ? " escolhido" : ""}${c.feito || j === "ok" ? " apagado" : ""}`}>
            <button className="dn-toque" onClick={() => tocar(c)} aria-pressed={!!n}>
              <span className="dn-cli">
                {n ? <span className="dn-ordem" aria-label={`Posição ${n} no pedido`}>{n}</span> : <span className={`dn-ag ag-${c.ag}`} aria-hidden="true">{SIGLAS[c.ag] ?? ""}</span>}
                <b>{c.cli}</b>
              </span>
              {c.tit && <span className="dn-tit">{c.tit}</span>}
              {(c.alt || j) && (
                <span className="dn-estado">
                  {c.alt && <span className="dn-pil tom-alt">alteração</span>}
                  {j && <span className={`dn-pil dn-jota tom-${ESTADOS_JOTA[j].tom}`}>{j !== "ok" && <AvatarRosto tam={18} />}{ESTADOS_JOTA[j].texto}</span>}
                </span>
              )}
              {!temValor && <span className="dn-pe">{prazo}</span>}
            </button>
            {temValor && <div className="dn-pe dn-pe-valor"><ValorFicha card={c} valores={valores} padroes={padroes} celular={celular} />{prazo}</div>}
            {/* Joel, 11/12: tudo no mesmo card, com o "Ver o que está escrito" embaixo e dentro dele */}
            <button className="dn-ler" aria-haspopup="dialog" onClick={() => (c.ag === "avulso" ? abrirAvulso((itensAv ?? []).find((a) => `avulso:${a.id}` === c.id) ?? null) : abrirCard(c, secao))}>
              {IconeT("ler", 15, 2.2)}{c.ag === "avulso" ? "Ver e editar" : "Ver o que está escrito"}</button>
          </div>
        </li>
      );
    };
    const vazioNovo = (col, sel) => {
      if (col.avulsos && !/conclu/i.test(sel.nome)) {
        return (
          <div className="dn-vazio">
            <span>Nada avulso agora.<br />Chegou pelo WhatsApp ou é do seu TikTok?</span>
            <button className="dn-bt" onClick={() => abrirAvulso(null)}>{IconeT("mais", 16, 2.4)}Criar um</button>
          </div>
        );
      }
      return <div className="dn-vazio"><span>{col.avulsos ? "Nenhum avulso concluído ainda." : /altera/i.test(sel.nome) ? "Nenhuma alteração pedida." : col.ag === "fabio" && /demanda/i.test(sel.nome) ? "Nada novo do Fábio. Quando ele criar um card, aparece aqui." : "Nada aqui agora."}</span></div>;
    };
    const colunaNova = (col) => {
      const todas = [...(col.secoes ?? []), ...(col.recolhidas ?? [])];
      const sel = todas.find((x) => x.nome === secaoDe[col.ag]) ?? (col.secoes ?? []).find((x) => (x.cards ?? []).length) ?? todas[0];
      const cards = sel?.cards ?? [];
      const lido = col.avulsos ? "do seu jeito" : [col.fonte, lidoHora ? `lido às ${lidoHora}` : ""].filter(Boolean).join(" · ");
      return (
        <section className={`dn-col quadro-${col.ag}`} key={col.ag} aria-label={col.nome}>
          <div className="dn-cabeca">
            <span className="dn-ag grande" aria-hidden="true">{SIGLAS[col.ag] ?? ""}</span>
            <h2>{col.nome}</h2>
            {celular && !col.avulsos && col.fonte && <span className="dn-fonte">{col.fonte}</span>}
            {col.avulsos
              ? <button className="dn-abrir" onClick={() => abrirAvulso(null)} aria-label="Nova demanda avulsa">{IconeT("mais", 15, 2.4)}Nova</button>
              : <a className="dn-abrir" href={col.url} target="_blank" rel="noreferrer" aria-label={`Abrir o quadro ${col.nome}`}>Abrir {Icone.abrir}</a>}
          </div>
          {!celular && lido && <p className="dn-lido">{lido}</p>}
          <div className="dn-secoes" role="tablist" aria-label={`Listas de ${col.nome}`}>
            {todas.map((x, i) => {
              const n = (x.cards ?? []).length;
              return (
                <button key={`${x.nome}:${i}`} role="tab" aria-selected={x === sel} className={x === sel ? "ativa" : n ? "tem" : "zero"} onClick={() => setSecaoDe((a) => ({ ...a, [col.ag]: x.nome }))}>
                  {x.nome}<span className="quanto">{n}</span>
                </button>
              );
            })}
          </div>
          {sel && (cards.length ? (
            <>
              <ul className="dn-lista">{cards.slice(0, MAX_POR_SECAO).map((c) => cartaoNovo(c, sel.nome))}</ul>
              {cards.length > MAX_POR_SECAO && <p className="dn-mais">E mais {cards.length - MAX_POR_SECAO} que não couberam aqui. Abra o quadro para ver todos.</p>}
            </>
          ) : vazioNovo(col, sel))}
        </section>
      );
    };
    const visiveis = !celular || filtroVale === "tudo" ? colunas : colunas.filter((c) => c.ag === filtroVale);
    if (DEMANDAS_NOVO) return visiveis.map((c) => colunaNova(c));
    return visiveis.map((c) => coluna(c, !celular || filtro === "tudo"));
    // `tocar` muda junto com a trava (contagem e envio), que está na lista abaixo; o pedido parado ele lê na hora
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colunas, ordemDe, jota, secaoDe, celular, filtroVale, emContagem, mandando, abrirCard, abrirAvulso, itensAv, valores, padroes, lidoHora]);

  const ultimo = pedidos.filter((p) => !p?.conversa).at(-1); // as mensagens da conversa com o Jota não são pedido de vídeo
  const estUltimo = ultimo ? estadoDoPedido(ultimo, mac) : null;
  const textoUltimo = ultimo ? `Último pedido ${horaCurta(ultimo.criado)}: ${estUltimo.texto}${estUltimo.quando ? ` ${horaCurta(estUltimo.quando)}` : ""}` : "";
  const errosDeQuadro = colunas.filter((c) => c.erro);
  const velho = quadros?.atualizado && Date.now() - Date.parse(quadros.atualizado) > TRES_MIN; // a casca redesenha de minuto em minuto

  // Os avisos aparecem na lista e, no celular, também dentro da folha do pedido (senão ficariam atrás dela).
  const avisos = (
    <>
      {parado && (
        <div className="faixa erro" role="alert">
          <span>{pedidoRecente(parado)
            ? `O pedido de ${horaCurta(parado.criado)} ainda não saiu. Está guardado aqui e sai sozinho quando a internet voltar.`
            : `O pedido de ${horaCurta(parado.criado)} não saiu e ficou guardado aqui. Quer mandar agora ou descartar?`}</span>
          <button className="botao" onClick={() => enviar(parado)}>{pedidoRecente(parado) ? "Tentar agora" : "Mandar agora"}</button>
          <button className="botao" onClick={() => descartar(parado)}>Descartar</button>
        </div>
      )}
      {travado && !parado && <div className="faixa neutro" role="status"><span>{travado.texto}</span></div>}
      {aviso && !(aviso.tom === "erro" && parado) && (
        <div className={`faixa ${aviso.tom}`} role="status"><span>{aviso.texto}</span>
          <button className="botao so-icone leve" onClick={() => setAviso(null)} aria-label="Fechar aviso">{Icone.x}</button></div>
      )}
    </>
  );
  const avisosDosQuadros = (
    <>
      {erroQuadros && <div className="faixa neutro"><span>{erroQuadros}</span></div>}
      {!erroQuadros && velho && (
        <div className="faixa neutro"><span>Os quadros foram lidos às {horaCurta(quadros.atualizado)} e não consegui atualizar desde então.</span>
          <button className="botao" onClick={() => atualizarQuadros()} disabled={lendo}>{lendo ? "Lendo…" : "Atualizar"}</button></div>
      )}
      {errosDeQuadro.map((c) => <div className="faixa neutro" key={c.ag}><span><b>{c.nome}:</b> {c.erro}{c.desde ? ` Os cards dessa agência na tela são da leitura das ${horaCurta(c.desde)}.` : ""}</span></div>)}
    </>
  );

  const painelPedido = (
    <div className="pedido">
      <div className="pedido-cabeca">
        {celular && <button className="botao so-icone" onClick={fecharFolha} aria-label="Voltar para a lista">{Icone.voltar}</button>}
        <h2>Pedido ao Jota</h2>
        {!celular && DEMANDAS_NOVO && <button className="dn-redondo leve dn-fechar" onClick={() => setPopMac(false)} aria-label="Fechar o pedido">{IconeT("x", 18, 2.4)}</button>}
        <span className="suave">{!selecao.length ? "sem card" : selecao.length === 1 ? "1 vídeo" : `${selecao.length} vídeos`}</span>
      </div>
      {celular && avisos}
      {!selecao.length && <p className="suave">Toque nos cards na ordem em que quer editar. Vídeo sem card (chegou pelo WhatsApp, é do seu TikTok)? É só falar aqui embaixo e mandar.</p>}
      <ol className="escolhidos">
        {selecao.map((c, i) => (
          <li key={c.id}>
            <span className="ordem solta">{i + 1}</span>
            <span className="nome">{c.cli}{c.tit ? <span className="suave"> · {c.tit}</span> : null}</span>
            <span className="fraco">{AGENCIAS[c.ag]?.nome ?? c.ag}</span>
            <button className="botao so-icone leve" onClick={() => tocar(c)} aria-label={`Tirar ${c.cli} do pedido`} disabled={travaEdicao}>{Icone.x}</button>
          </li>
        ))}
      </ol>
      <label htmlFor="fala" className="rotulo">O que é para fazer</label>
      <textarea id="fala" value={fala} disabled={travaEdicao} rows={celular ? 5 : 4}
        onChange={(e) => { if (ditado.ouvindo) ditado.parar(); setFala(e.target.value); }}
        placeholder="Aperte Falar e explique os vídeos: o que tem em cada um, o que é urgente, o estilo…" />
      <div className="fala-linha">
        <button className={`botao${ditado.ouvindo ? " ouvindo" : ""}`} onClick={() => (ditado.ouvindo ? ditado.parar() : ditado.comecar(fala))} disabled={travaEdicao}>
          {Icone.mic}{ditado.ouvindo ? "Parar" : "Falar"}</button>
        {ditado.ouvindo && <span className="suave" role="status">Ouvindo… pode falar</span>}
      </div>
      {ditado.erro && <p className="aviso-erro">{ditado.erro}</p>}
      {envio ? (
        <div className="contagem" role="status">
          <span>Mandando em {envio.restam} s</span>
          <button className="botao" onClick={desfazer}>Desfazer</button>
          <button className="botao" onClick={() => enviar(envio.pedido)}>Já</button>
          <div className="rv-barra tinta" aria-hidden="true"><span style={{ width: `${(envio.restam / DESFAZER_S) * 100}%` }} /></div>
        </div>
      ) : mandando ? (
        <button className="botao ouro grande" disabled>Mandando…</button>
      ) : parado ? (
        <div className="dupla">
          <button className="botao ouro grande" onClick={() => enviar(parado)}>{Icone.enviar}Tentar mandar de novo</button>
          <button className="botao grande" onClick={() => descartar(parado)}>Descartar</button>
        </div>
      ) : (
        <button className="botao ouro grande" onClick={mandar}>{Icone.enviar}Mandar ao Jota</button>
      )}
      <p className="fraco pequeno">Depois de mandar, você tem 5 s para desfazer. Se sair do app antes disso, o pedido vai na hora. Chega na conversa do Jota com os links dos cards, nesta ordem.{acordado === false ? " O Mac parece dormindo: o pedido espera e chega quando ele acordar." : ""}</p>
      <p className="fraco pequeno rodape-pedido">
        {d.filaOk === false ? "Sem contato com a nuvem" : acordado === null ? "Conferindo o Mac…" : acordado ? "Mac acordado" : mac?.visto ? `Mac sem sinal desde ${horaCurta(mac.visto)}` : "Mac ainda não deu sinal"}
        {textoUltimo && <> · {textoUltimo}</>}
      </p>
    </div>
  );

  // avulso concluído ou apagado sai do pedido que ainda está sendo escolhido
  useEffect(() => {
    if (!itensAv || av?.ok !== true || envio || mandando) return; // só com a lista lida da nuvem nesta abertura
    const abertos = new Set(itensAv.filter((a) => !a.concluido).map((a) => `avulso:${a.id}`));
    setSelecao((sel) => (sel.some((c) => c.ag === "avulso" && !abertos.has(c.id)) ? sel.filter((c) => c.ag !== "avulso" || abertos.has(c.id)) : sel));
  }, [itensAv, av?.ok, envio, mandando]);
  // apagar um avulso: 10 s para desfazer (o item volta como estava)
  useEffect(() => {
    if (!apagadoAv) return;
    if (apagadoAv.restam <= 0) { setApagadoAv(null); return; }
    const t = setTimeout(() => setApagadoAv((x) => (x ? { ...x, restam: x.restam - 1 } : x)), 1000);
    return () => clearTimeout(t);
  }, [apagadoAv]);
  const apagarAvulso = async (a) => {
    const item = await av.apagar(a.id);
    fecharAvulso();
    if (item) setApagadoAv({ item, restam: 10 });
  };
  const desfazerApagar = async () => {
    const x = apagadoAv; if (!x) return;
    setApagadoAv(null);
    try { await av.devolver(x.item); setAviso({ texto: `${x.item.cliente} voltou para os avulsos.`, tom: "ok" }); }
    catch { setApagadoAv(x); setAviso({ texto: "Não consegui desfazer agora. Tente de novo.", tom: "erro" }); }
  };
  // A janela mostra sempre a versão mais nova do avulso (depois de Concluir/Salvar, ou se outro aparelho mudou).
  const avAberto = janelaAv?.avulso ? ((itensAv ?? []).find((a) => a.id === janelaAv.avulso.id) ?? janelaAv.avulso) : null;
  const janelaAvulso = janelaAv && (
    <Avulso key={janelaAv.avulso?.id ?? "novo"} avulso={avAberto} usarDitado={useDitado} rascunho={!!celular}
      aoFechar={(r) => { fecharAvulso(); if (r?.criado) setAviso({ texto: "Avulso criado. Toque nele para pôr no Pedido ao Jota.", tom: "ok" }); }}
      salvar={av.salvar} concluir={av.concluir} apagar={apagarAvulso}
      noPedido={!!janelaAv.avulso && selecao.some((c) => c.id === `avulso:${janelaAv.avulso.id}`)}
      aoPedido={() => { const c = colunas.find((x) => x.avulsos)?.secoes[0].cards.find((x) => x.id === `avulso:${janelaAv.avulso.id}`); if (c) tocar(c); fecharAvulso(); }} />
  );
  const faixaApagado = apagadoAv && (
    <div className="faixa neutro" role="status"><span>{apagadoAv.item.cliente} foi apagado dos avulsos.</span>
      <button className="botao" onClick={desfazerApagar}>Desfazer ({apagadoAv.restam} s)</button></div>
  );
  const faixaAvulsos = av?.estranho
    ? <div className="faixa neutro"><span>A lista de avulsos na nuvem está num formato que não reconheço. Não mexi nela.</span></div>
    : null;

  const leitura = lendoCard && <Leitura key={lendoCard.card.id} card={lendoCard.card} secao={lendoCard.secao} estadoJota={jotaDoCard(lendoCard.card, jota)} aoFechar={fecharCard} embutida={celular && largo} />;

  const lidosAs = quadros?.atualizado ? `Quadros lidos às ${horaCurta(quadros.atualizado)}` : "";
  const botaoAtualizar = (classe) => (
    <button className={classe} onClick={() => atualizarQuadros()} disabled={lendo} aria-label="Atualizar os quadros">
      <span className={lendo ? "girando" : ""}>{Icone.atualizar}</span>{classe.includes("so-icone") ? null : lendo ? "Lendo…" : "Atualizar"}</button>
  );

  if (!quadros && lendo) return <div className="dm"><p className="suave carregando">Lendo os três quadros…</p></div>;
  if (!quadros) return (
    <div className="dm"><div className="carregando"><p className="aviso-erro">{erroQuadros || "Não consegui ler os quadros."}</p>
      <button className="botao ouro" onClick={() => atualizarQuadros()}>Tentar de novo</button></div></div>
  );

  // ---- etapa 5: a barra escura "N escolhidos / Fazer um pedido" (Mac e celular) ----
  const nEsc = selecao.length;
  const barraNova = (
    <div className={`dn-barra${celular ? " cel" : ""}`}>
      <span className="dn-barra-texto">
        <b>{nEsc ? `${nEsc} ${nEsc === 1 ? "escolhido" : "escolhidos"}` : "Nenhum escolhido"}</b>
        <span>{nEsc ? resumoEscolhidos(selecao) : textoUltimo || "toque nos vídeos, ou só fale"}</span>
      </span>
      {nEsc > 0 && !travaEdicao && <button className="dn-redondo" onClick={limpar} aria-label="Tirar todos os escolhidos">{IconeT("x", 20, 2.4)}</button>}
      {envio && <button className="dn-bt claro" onClick={desfazer}>Desfazer</button>}
      {envio && <button className="dn-bt claro" onClick={() => enviar(envio.pedido)}>Já</button>}
      <button className="dn-bt ouro grande" onClick={celular ? abrirFolha : () => setPopMac((x) => !x)} aria-expanded={celular ? undefined : popMac}>
        {/* auditoria #11: o botão só abre o pedido (falar é no microfone de dentro), então o ícone não é mais o de microfone */}
        {IconeT("enviar", 20, 2.4)}{envio ? `Mandando em ${envio.restam} s` : mandando ? "Mandando…" : parado ? "Pedido parado" : "Fazer um pedido"}</button>
    </div>
  );

  if (!celular && DEMANDAS_NOVO) {
    // Mac: as colunas na largura toda (a coluna do Jota sai de Demandas) e o pedido num balão em cima da barra
    return (
      <div className="dm dm-novo">
        <h1 className="visualmente-oculto">Demandas</h1>
        {avisosDosQuadros}
        {faixaAvulsos}{faixaApagado}
        {avisos}
        <div className="dn-colunas">{colunasProntas}</div>
        <div className="dn-pe-mac">
          {popMac && <div className="dn-pop" role="dialog" aria-label="Pedido ao Jota" ref={balao} tabIndex={-1}>{painelPedido}</div>}
          <div className="dn-pe-linha">{barraNova}</div>{/* o atualizar do Mac foi para o topo, ao lado do sol (Casca) */}
        </div>
        {leitura}
        {janelaAvulso}
      </div>
    );
  }

  if (!celular && vaga) {
    // Mac com o Jota na lateral: os quadros ocupam a largura toda e o pedido vai para a coluna dele
    return (
      <div className="dm com-jota">
        {avisosDosQuadros}
        {faixaAvulsos}{faixaApagado}
        {avisos}
        <div className="dm-linha topo-dm"><h1 className="titulo-aba">Demandas</h1><span className="suave">Toque nos cards na ordem em que quer editar: o pedido aparece na coluna do Jota.</span><span className="fraco">{lidosAs}</span>{botaoAtualizar("botao")}</div>
        <div className="colunas">{colunasProntas}</div>
        {createPortal(<div className="pedido-no-jota">{painelPedido}</div>, vaga)}
        {leitura}
        {janelaAvulso}
      </div>
    );
  }
  if (!celular) {
    return (
      <div className="dm">
        {avisosDosQuadros}
        {faixaAvulsos}{faixaApagado}
        {avisos}
        <div className="mesa">
          <div className="colunas">{colunasProntas}</div>
          <aside className="cartao lado">
            {painelPedido}
            <div className="dm-linha"><span className="fraco">{lidosAs}</span>{botaoAtualizar("botao")}</div>
          </aside>
        </div>
        {leitura}
        {janelaAvulso}
      </div>
    );
  }

  // ---------------- toque (Celular 2, 05/12/2026) ----------------
  const nSel = selecao.length;
  const pedidoCel = (
    <div className="dm-pedido-tela" role="dialog" aria-modal="true" aria-label="Pedido ao Jota">
      <header className="dm-pedido-topo">
        <button className="tv-redondo leve" onClick={fecharFolha} aria-label="Voltar para os quadros">{Seta("esq", 26)}</button>
        <h2>Pedido ao Jota</h2>
        <span className="fraco">{!nSel ? "sem card" : nSel === 1 ? "1 vídeo" : `${nSel} vídeos`}</span>
      </header>
      <div className="dm-pedido-rola">
        {avisos}
        {nSel > 0 ? (
          <ol className="dm-ped-cards">
            {selecao.map((c, i) => (
              <li key={c.id}><em>{i + 1}</em><span>{c.cli}{c.tit ? <span className="fraco"> · {c.tit}</span> : null}</span>
                <button className="tv-redondo leve" onClick={() => tocar(c)} aria-label={`Tirar ${c.cli} do pedido`} disabled={travaEdicao}>{IconeG("x", 20)}</button></li>
            ))}
          </ol>
        ) : <p className="suave dm-ped-dica">Sem card escolhido: é só falar o que é para fazer (vídeo do WhatsApp, do seu TikTok…) e mandar.</p>}
        <textarea className="dm-fala" aria-label="O que é para fazer" value={fala} disabled={travaEdicao} rows={4}
          onChange={(e) => { if (ditado.ouvindo) ditado.parar(); setFala(e.target.value); }}
          placeholder="Toque no microfone e explique os vídeos: o que tem em cada um, o que é urgente, o estilo…" />
        {ditado.erro && <p className="aviso-erro">{ditado.erro}</p>}
      </div>
      <div className="dm-grande-mic">
        <button className={`dm-mic${ditado.ouvindo ? " ouvindo" : ""}`} onClick={() => (ditado.ouvindo ? ditado.parar() : ditado.comecar(fala))} disabled={travaEdicao} aria-pressed={ditado.ouvindo} aria-label={ditado.ouvindo ? "Parar de ouvir" : "Falar o pedido"}>{IconeG("mic", 40)}</button>
        <b role="status">{ditado.ouvindo ? "Ouvindo… toque para parar" : travaEdicao ? " " : "Toque para falar"}</b>
      </div>
      <div className="dm-pedido-pe">
        {envio ? (
          <div className="contagem" role="status">
            <span>Mandando em {envio.restam} s</span>
            <button className="botao" onClick={desfazer}>Desfazer</button>
            <button className="botao" onClick={() => enviar(envio.pedido)}>Já</button>
            <div className="rv-barra tinta" aria-hidden="true"><span style={{ width: `${(envio.restam / DESFAZER_S) * 100}%` }} /></div>
          </div>
        ) : mandando ? (
          <button className="botao ouro grande" disabled>Mandando…</button>
        ) : parado ? (
          <div className="dupla">
            <button className="botao ouro grande" onClick={() => enviar(parado)}>{IconeG("enviar", 22)}Tentar de novo</button>
            <button className="botao grande" onClick={() => descartar(parado)}>Descartar</button>
          </div>
        ) : (
          <button className="botao ouro grande" onClick={mandar}>{IconeG("enviar", 22)}Mandar ao Jota</button>
        )}
        <p className="fraco pequeno">Depois de mandar, {DESFAZER_S} s para desfazer. {d.filaOk === false ? "Sem contato com a nuvem." : acordado === false ? "O Mac parece dormindo: o pedido espera e chega quando ele acordar." : ""}</p>
      </div>
    </div>
  );
  const bandeja = (
    <div className="bandeja">
      <span className="bandeja-texto">
        <b>{nSel ? `${nSel} ${nSel === 1 ? "escolhido" : "escolhidos"}` : "Nenhum escolhido"}</b>
        <span>{nSel ? "na ordem do toque" : textoUltimo || "toque nos vídeos, ou só fale"}</span>
      </span>
      {nSel > 0 && !travaEdicao && <button className="tv-redondo" onClick={limpar} aria-label="Tirar todos os escolhidos">{IconeG("x", 22)}</button>}
      <button className="botao ouro grande" onClick={abrirFolha}>{IconeG("mic", 22)}{envio ? `Mandando em ${envio.restam} s` : mandando ? "Mandando…" : parado ? "Pedido parado" : "Fazer um pedido"}</button>
    </div>
  );
  const filtrosCel = (
    <div className="filtros-linha">
      <nav className="filtros" aria-label="Agências">
        {[{ ag: "tudo", nome: "Todos", n: colunas.reduce((s, c) => s + contagem(c), 0) }, ...colunas.map((c) => ({ ag: c.ag, nome: c.nome, n: contagem(c) }))].map((a) => (
          <button key={a.ag} className={`chip${filtro === a.ag ? " ativa" : ""}`} onClick={() => setFiltro(a.ag)} aria-pressed={filtro === a.ag} aria-label={`${a.nome}: ${a.n}`}>
            {a.ag === "tudo" ? "Todos" : <span className={`bolinha pequena ag-${a.ag}`} aria-hidden="true">{SIGLAS[a.ag] ?? ""}</span>}<span className="chip-n">{a.n}</span></button>
        ))}
      </nav>
      {botaoAtualizar("tv-redondo so-icone")}
    </div>
  );
  const filtrosNovos = (
    <>
      <nav className="dn-filtros" aria-label="Agências">
        {[...(semTodos ? [] : [{ ag: "tudo", nome: "Todos", n: colunas.reduce((s, c) => s + contagem(c), 0) }]), ...colunas.map((c) => ({ ag: c.ag, nome: c.nome, n: contagem(c) }))].map((a) => (
          <button key={a.ag} className={filtroVale === a.ag ? "ativa" : undefined} onClick={() => setFiltro(a.ag)} aria-pressed={filtroVale === a.ag}>
            {a.ag !== "tudo" && <span className={`dn-ag ag-${a.ag}`} aria-hidden="true">{SIGLAS[a.ag] ?? ""}</span>}{a.nome}<span className="quanto">{a.n}</span></button>
        ))}
      </nav>
      <div className="dn-lidos">{lidosAs && <span><i aria-hidden="true" />{lidosAs}</span>}{botaoAtualizar("dn-redondo papel so-icone")}</div>
    </>
  );
  const quadrosCel = (
    <>
      {DEMANDAS_NOVO ? filtrosNovos : filtrosCel}
      {avisosDosQuadros}
      {faixaAvulsos}{faixaApagado}
      {!folha && avisos}
      <div className="dm-rola">
        {!DEMANDAS_NOVO && lidosAs && <p className="fraco pequeno lidos-as">{lidosAs}</p>}
        {colunasProntas}
      </div>
      {DEMANDAS_NOVO ? barraNova : bandeja}
    </>
  );
  if (largo) {
    return (
      <div className={`dm cel largo${DEMANDAS_NOVO ? " dm-novo" : ""}`}>
        <div className="dm-lado">{quadrosCel}</div>
        <div className="dm-leitura">{leitura || <p className="vazio dm-leitura-vazia">{IconeG("ler", 28)}Toque em {DEMANDAS_NOVO ? "“Ver o que está escrito”" : "“Ler o card”"} para ler aqui, ao lado.</p>}</div>
        {folha && pedidoCel}
        {janelaAvulso}
      </div>
    );
  }
  return (
    <div className={`dm cel${DEMANDAS_NOVO ? " dm-novo" : ""}`}>
      {quadrosCel}
      {folha && pedidoCel}
      {leitura}
      {janelaAvulso}
    </div>
  );
}
