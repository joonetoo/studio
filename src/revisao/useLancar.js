import { useEffect, useRef, useState } from "react";
import { aLancar } from "./lancamento.js";

// Aprovou no Studio de revisão → lança no Ritmo (etapa 3, 04/12/2026). Saiu do Casca.jsx sem mudar nada (auditoria C31,
// 06/12/2026) para ter teste (testes/lancar.test.js). A casca só PEDE; quem lança e grava é o Ritmo, pelo caminho
// protegido dele, e é o livro dele que diz o que já foi lançado. Devolve `recusados` (chave → motivo), que a tela usa.
// `r`: a lista espelhada (useEspelho) · `av`: os avulsos (useAvulsos) · `ritmo`: { livro, pronto, pedir } (useRitmo).
// `valores`: { vals, ok, usarCard } (useValores, 10/12/2026): cliente fixo só lança sozinho com os valores anotados lidos
// agora; lançado com o valor de um card, o card sai da linha (vale uma vez).
export function useLancarNoRitmo({ r, av, ritmo, ritmoAberto, setRitmoAberto, versaoConferida, versaoNova, valores = null }) {
  const recusados = useRef(new Map()); // pedidos que o Ritmo recusou nesta abertura (não fica insistindo)
  const lancando = useRef(false);
  // chegou vídeo novo para lançar enquanto outro lançamento estava a caminho: ao terminar, olha de novo (antes, a
  // resposta de 20 em 20 s do Ritmo trazia sempre um livro novo e isso refazia a conta; desde o C24 o livro só vem
  // quando muda, então sem isto um vídeo recusado no meio podia deixar o seguinte parado por horas)
  const perdeuVez = useRef(false);
  const [volta, setVolta] = useState(0);
  // a resposta do Ritmo (lançou ou recusou) precisa redesenhar a tela ("Não lancei: …" mora em `recusados`, um ref);
  // fica fora das dependências do efeito, senão toda resposta faria outra conta (revisão do C31)
  const [, setRespondeu] = useState(0);
  const [tentativa, setTentativa] = useState(0); // o Ritmo respondeu "depois" (não conferiu a nuvem): tenta de novo
  useEffect(() => {
    // só com a lista lida AGORA (não a guardada no aparelho) e, para avulso, os avulsos lidos agora: a lista guardada
    // pode ter uma aprovação que já caiu ou um valor que outro aparelho corrigiu (auditoria 06/12/2026, C06)
    if (r.ok !== true) return;
    const ps = aLancar(r.lista, ritmo.livro ?? {}, undefined, av.itens, valores?.vals ?? null)
      .filter((p) => !recusados.current.has(p.chave) && (p.cliente !== "avulso" || av.ok === true) && (p.cliente === "avulso" || !valores || valores.ok === true));
    if (!ps.length) return;
    // só com este app na versão publicada (um app antigo guardado no aparelho lançaria com as regras velhas)
    if (!versaoConferida || versaoNova) return;
    if (!ritmoAberto) { setRitmoAberto(true); return; } // tem vídeo aprovado para lançar: acorda o Ritmo
    if (!ritmo.pronto || !ritmo.livro) return;
    if (lancando.current) { perdeuVez.current = true; return; }
    lancando.current = true;
    let depois = null;
    ritmo.pedir("lancar", { pedidos: ps }).then((res) => {
      for (const f of res.falhas ?? []) recusados.current.set(f.chave, f.motivo);
      // o valor de um card vale uma vez: lançado, o card sai da linha (se falhar, tenta de novo no próximo lançamento)
      if (res.ok !== false) {
        const falhou = new Set((res.falhas ?? []).map((f) => f.chave));
        for (const p of ps) if (p.valorDe === "card" && !falhou.has(p.chave)) valores?.usarCard?.(p.valorChave).catch(() => {});
      }
      // o Ritmo não conseguiu conferir a nuvem (sinal ruim, edição subindo): nada foi lançado; tenta de novo em 20 s
      if (res.ok === false) depois = setTimeout(() => setTentativa((n) => n + 1), 20000);
    }).finally(() => {
      lancando.current = false;
      setRespondeu((n) => n + 1);
      if (perdeuVez.current) { perdeuVez.current = false; setVolta((n) => n + 1); }
    });
    return () => { if (depois) clearTimeout(depois); };
  }, [r.lista, r.ok, ritmo.livro, ritmo.pronto, ritmo.pedir, ritmoAberto, versaoConferida, versaoNova, tentativa, volta, av.itens, av.ok, valores?.vals, valores?.ok]);
  return recusados;
}
