// Espiar as conversas do Jota (Joel, 05/12/2026): "quero ver a conversa filha de cada demanda e o que ela está fazendo,
// só para olhar". Contas puras, com testes. Três linhas na nuvem:
//   studio-jota-espiar-v1 → SÓ o app grava: { versao, aparelhos: { <aparelho>: { sessao, ate } } }. Cada aparelho mexe só
//                           na própria entrada (gravação condicional). `ate` vence sozinho: app fechado sem avisar = para.
//   studio-jota-filha-v1  → SÓ a ponte do Mac grava: { versao, filhas: { <sessao>: { titulo, trabalhando, agora, etapas,
//                           itens: [{ id, q, t, texto, tipo?, n?, de? }] } } }. O app só lê.
//   studio-jota-agora-v1  → SÓ a ponte: { versao, conversas: { <id>: { agora, passo, t, trabalhando } } } (linha "agora:").
// O que a ponte põe nos passos é só uma frase curta (nunca comando, saída, conteúdo de arquivo ou raciocínio).
export const LINHA_ESPIAR = "studio-jota-espiar-v1";
export const LINHA_FILHA = "studio-jota-filha-v1";
export const LINHA_AGORA = "studio-jota-agora-v1";
export const VALE_MS = 120000; // o pedido de espiar vale 2 min; o app renova a cada 60 s com a janela aberta
export const RENOVA_MS = 60000;
const ID_CONVERSA = /^(local_)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const podeEspiar = (id) => typeof id === "string" && ID_CONVERSA.test(id);

// A linha dos pedidos, conferida. Não existe = vazia; formato estranho = erro (e nada é gravado por cima).
export function aparelhosDoEspiar(valor) {
  if (valor === null || valor === undefined) return {};
  if (typeof valor !== "object" || Array.isArray(valor) || !valor.aparelhos || typeof valor.aparelhos !== "object" || Array.isArray(valor.aparelhos)) {
    throw new Error("a linha de espiar está num formato estranho");
  }
  return { ...valor.aparelhos };
}
// só a entrada deste aparelho muda; as dos outros passam intactas
export function comMeuPedido(aps, aparelho, sessao, agora = Date.now()) {
  return { ...aps, [aparelho]: { sessao, ate: new Date(agora + VALE_MS).toISOString() } };
}
export function semMeuPedido(aps, aparelho) {
  const n = { ...aps };
  delete n[aparelho];
  return n;
}

// O fio da conversa: falas uma a uma; passos em seguida viram um bloco. O último bloco fica aberto; os de antes, dobrados.
export function fioDaFilha(itens) {
  const out = [];
  for (const x of Array.isArray(itens) ? itens : []) {
    if (!x || typeof x.texto !== "string") continue;
    if (x.q === "p") {
      const a = out[out.length - 1];
      if (a?.tipo === "passos") { a.itens.push(x); a.ate = x.t ?? a.ate; continue; }
      out.push({ tipo: "passos", id: `g-${x.id}`, itens: [x], de: x.t ?? null, ate: x.t ?? null });
      continue;
    }
    out.push({ tipo: "fala", id: x.id, m: x });
  }
  const ultimo = out.map((b) => b.tipo).lastIndexOf("passos");
  return out.map((b, i) => (b.tipo === "passos" ? { ...b, aberto: i === ultimo } : b));
}

// "Leu 3 arquivos, 4 comandos, olhou 2 imagens, editou 1": para o bloco dobrado
export function resumoDosPassos(itens) {
  const c = {};
  let total = 0;
  for (const x of itens ?? []) { const n = x?.n ?? 1; total += n; c[x?.tipo] = (c[x?.tipo] ?? 0) + n; }
  const partes = [];
  const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  if (c.cmd) partes.push(pl(c.cmd, "comando", "comandos"));
  if (c.ler) partes.push(`leu ${pl(c.ler, "arquivo", "arquivos")}`);
  if (c.editar) partes.push(`editou ${pl(c.editar, "arquivo", "arquivos")}`);
  if (c.img) partes.push(`olhou ${pl(c.img, "imagem", "imagens")}`);
  if (c.recado) partes.push(pl(c.recado, "recado", "recados"));
  const resto = total - (c.cmd ?? 0) - (c.ler ?? 0) - (c.editar ?? 0) - (c.img ?? 0) - (c.recado ?? 0);
  if (resto > 0) partes.push(pl(resto, "outro passo", "outros passos"));
  const t = partes.join(", ");
  return { total, texto: t ? t[0].toUpperCase() + t.slice(1) : "Nenhum passo" };
}

// A conversa do Jota com os passos dele no meio, pela hora. A mensagem que o Joel mandou e ainda não voltou espelhada
// fica no fim, como sempre ficou (o relógio do celular pode estar diferente do do Mac). Passo mais velho que a primeira fala mostrada não entra (a conversa começa nela).
export function conversaComPassos(falas, passos) {
  const fs = Array.isArray(falas) ? falas : [];
  const ps = (Array.isArray(passos) ? passos : []).filter((p) => p && typeof p.texto === "string" && Date.parse(p.t));
  if (!ps.length) return fs;
  // a que ainda não voltou espelhada (tem `situacao`: saindo, a caminho, entregue…) ou sem hora fica no fim, como antes
  const fim = (m) => !Date.parse(m.t) || !!m.situacao;
  const comHora = fs.filter((m) => !fim(m)), semHora = fs.filter(fim);
  const inicio = comHora.length ? Math.min(...comHora.map((m) => Date.parse(m.t))) : 0;
  const juntos = [...comHora.map((m, i) => ({ m, k: Date.parse(m.t), o: i })), ...ps.filter((p) => Date.parse(p.t) >= inicio).map((p, i) => ({ m: { ...p, q: "p" }, k: Date.parse(p.t), o: 10000 + i }))]
    .sort((a, b) => a.k - b.k || a.o - b.o).map((x) => x.m);
  // a mensagem minha que já tem hora mas ainda não chegou ao Jota fica no fim, depois dos passos dele
  return [...juntos, ...semHora];
}

// "agora", "há 8 s", "há 3 min", "há 2 h"
export function haQuanto(iso, agora = Date.now()) {
  const t = Date.parse(iso);
  if (!t) return "";
  const s = Math.max(0, Math.round((agora - t) / 1000));
  if (s < 5) return "agora";
  if (s < 60) return `há ${s} s`;
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  return `há ${Math.floor(s / 3600)} h`;
}

// A frase do "agora:" de uma conversa na lista (da linha studio-jota-agora-v1). Só com novidade da última hora.
export function agoraNaLista(linha, id, agora = Date.now()) {
  const c = linha?.conversas?.[id];
  if (!c) return null;
  if (c.agora) return c.agora === "pensando" ? "pensando" : c.agora;
  if (c.passo && agora - (Date.parse(c.t) || 0) < 3600 * 1000) return `último passo: ${c.passo}`;
  return null;
}

// O que a janela mostra no topo: a etapa e a frase de agora
export function estadoDaFilha(f, agora = Date.now()) {
  if (!f) return { tom: "nao-sei", texto: "pedindo ao Mac…" };
  if (f.naoAchei) return { tom: "fora", texto: "o Mac não achou esta conversa" };
  if (f.trabalhando) return { tom: "trabalhando", texto: "trabalhando agora" };
  if (typeof f.agora === "string" && f.agora.startsWith("esperando")) return { tom: "esperando", texto: f.agora };
  const ult = f.ultimo ? haQuanto(f.ultimo, agora) : "";
  return { tom: "livre", texto: ult ? `parada · última novidade ${ult}` : "parada" };
}

// A agência pelo começo do título ("WAD · João Cunha…"): a cor e a sigla da bolinha
export function agenciaDoTitulo(titulo) {
  const t = String(titulo ?? "").replace(/^[^\p{L}\p{N}]+/u, "").toUpperCase();
  if (t.startsWith("WIDE")) return { classe: "wide", sigla: "WI" };
  if (t.startsWith("FÁBIO") || t.startsWith("FABIO")) return { classe: "fabio", sigla: "FA" };
  if (t.startsWith("WAD")) return { classe: "wad", sigla: "WA" };
  if (t.startsWith("AVULSO")) return { classe: "avulso", sigla: "AV" };
  return { classe: "outra", sigla: "··" };
}

// Os blocos do fio da conversa do Jota (falas + passos). `ultimas`: quantas FALAS mostrar (os passos depois da mais
// antiga delas vêm junto); sem `ultimas`, tudo.
export function blocosDoFio(itens, ultimas) {
  const bs = fioDaFilha(itens);
  if (!ultimas) return bs;
  let falas = 0, i = bs.length;
  while (i > 0 && falas < ultimas) { i--; if (bs[i].tipo === "fala") falas++; }
  // menos falas que o pedido: começa do primeiro bloco; senão, da fala achada
  return bs.slice(falas < ultimas ? 0 : i);
}

// "Rodou: Confere o fim do render" → { antes: "Rodou:", forte: "Confere o fim do render" }; sem dois-pontos, tudo normal
export function partesDoPasso(texto) {
  const t = String(texto ?? "");
  const k = t.indexOf(": ");
  if (k < 1 || k > 40) return { antes: t, forte: "" };
  return { antes: t.slice(0, k + 1), forte: t.slice(k + 2) };
}

// O passo que está acontecendo agora aparece uma vez só: na linha viva (com os pontinhos), não repetido no fim do fio
export function semOPassoDeAgora(blocos, agora) {
  // o último bloco de passos, se depois dele só vêm mensagens minhas ainda a caminho
  let k = blocos.length - 1;
  while (k >= 0 && blocos[k].tipo === "fala" && blocos[k].m?.situacao) k--;
  const b = blocos[k];
  if (!agora || b?.tipo !== "passos" || b.itens[b.itens.length - 1]?.texto !== agora) return blocos;
  const resto = b.itens.slice(0, -1);
  const novo = resto.length ? [{ ...b, itens: resto, ate: resto[resto.length - 1].t ?? b.ate }] : [];
  return [...blocos.slice(0, k), ...novo, ...blocos.slice(k + 1)];
}
