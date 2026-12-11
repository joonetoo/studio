import { describe, it, expect } from "vitest";
import { agenciaDe, aprovadosHoje, detalhe, emEdicao, estadoDaCopia, etiqueta, nomeUnico, numeroETitulo, paraRevisar, porMes, quando, rendersAgora, soDaAgencia } from "../src/revisao/logica.js";

const v = (extra) => ({ slug: "x", cliente: "Lívia Prates", video: "353 · jan S02 · Título (Wide)", comp: "Livia353", travado: false, aprovado: null, notas: 0, conferir: null, emoji: "👀", titulo: "👀 WIDE · Lívia Prates (jan S02)", desde: "2026-12-04T03:00:00-03:00", criado: "2026-12-03T10:00:00Z", ...extra });

describe("Studio de revisão: um nome só para cada vídeo", () => {
  it("o nome é o da conversa de edição, sem o emoji; a agência sai dele", () => {
    expect(nomeUnico(v())).toBe("WIDE · Lívia Prates (jan S02)");
    expect(agenciaDe(v())).toBe("wide");
    expect(agenciaDe(v({ titulo: "✅ FÁBIO · Alice (alteração)" }))).toBe("fabio");
    expect(agenciaDe(v({ titulo: "✂️ WAD · Dr. Pedro" }))).toBe("wad");
    expect(nomeUnico(v({ titulo: "" }))).toBe("Lívia Prates"); // vídeo sem conversa ligada: fica o cliente
    expect(agenciaDe(v({ titulo: "", video: "10 · x" }))).toBe(null);
  });
  it("número e título saem do texto do vídeo, em todos os formatos que existem hoje", () => {
    expect(numeroETitulo("351 · dez S04 · Duas pacientes, resultados diferentes (Wide)")).toEqual({ num: "351", titulo: "Duas pacientes, resultados diferentes" });
    expect(numeroETitulo("359 · Teste de DNA-HPV (jan S03)")).toEqual({ num: "359", titulo: "Teste de DNA-HPV" });
    expect(numeroETitulo("358 · jan S04 (que parte desse ritual você dividiria com alguém?)")).toEqual({ num: "358", titulo: "que parte desse ritual você dividiria com alguém?" });
    expect(numeroETitulo("307 · Botox para as festas")).toEqual({ num: "307", titulo: "Botox para as festas" });
    expect(numeroETitulo("Teste do painel (material 295)")).toEqual({ num: "", titulo: "Teste do painel (material 295)" });
    expect(detalhe(v())).toBe("353 · Título");
  });
});

describe("Studio de revisão: listas", () => {
  const lista = { videos: [
    v({ slug: "a", desde: "2026-12-03T20:00:00-03:00" }),
    v({ slug: "b", desde: "2026-12-04T03:00:00-03:00" }),
    v({ slug: "aprovado", aprovado: "2026-12-04T12:00:00-03:00", emoji: "✅" }),
    v({ slug: "travado", travado: true }),
    v({ slug: "editando", emoji: "✂️" }),
  ], conversas: [
    { titulo: "✂️ WIDE · Spa (jan S03)", emoji: "✂️", desde: "2026-12-04T11:00:00-03:00" },
    { titulo: "👀 WIDE · Outro", emoji: "👀", desde: "2026-12-04T10:00:00-03:00" },
    { titulo: "✅ WAD · Pronto", emoji: "✅", desde: "2026-12-04T09:00:00-03:00" },
    { titulo: "⏸ WAD · Na fila", emoji: "⏸", desde: "2026-12-04T12:00:00-03:00" },
  ] };
  it("para revisar: só os 👀 que não foram aprovados nem travados, do mais novo para o mais antigo", () => {
    expect(paraRevisar(lista).map((x) => x.slug)).toEqual(["b", "a"]);
    expect(paraRevisar(null)).toEqual([]);
  });
  it("em edição: as conversas que o Jota ainda está mexendo (não as 👀 nem as ✅)", () => {
    expect(emEdicao(lista).map((c) => [c.nome, c.texto, c.ag])).toEqual([["WAD · Na fila", "na fila", "wad"], ["WIDE · Spa (jan S03)", "Jota editando", "wide"]]);
  });
  it("aprovados hoje e todos por mês", () => {
    expect(aprovadosHoje(lista, "2026-12-04").map((x) => x.slug)).toEqual(["aprovado"]);
    expect(aprovadosHoje(lista, "2026-12-05")).toEqual([]);
    expect(porMes(lista)[0]).toMatchObject({ mes: "dezembro de 2026" });
    expect(porMes(lista)[0].videos).toHaveLength(5);
  });
  it("a etiqueta é a mesma no Mac e no celular", () => {
    expect(etiqueta(v())).toEqual({ texto: "1ª revisão", tom: "nota" });
    expect(etiqueta(v({ conferir: { itens: 3, pendentes: 2, rodada: 2 } })).texto).toBe("conferir · 2 itens");
    expect(etiqueta(v({ conferir: { itens: 3, pendentes: 1, rodada: 2 } })).texto).toBe("conferir · 1 item");
    expect(etiqueta(v({ conferir: { itens: 3, pendentes: 0, rodada: 2 } })).texto).toBe("conferido");
  });
  it("quando: hoje, ontem e data", () => {
    const agora = new Date(2026, 11, 4, 13, 0);
    expect(quando(new Date(2026, 11, 4, 3, 46).toISOString(), agora)).toBe("hoje 03:46");
    expect(quando(new Date(2026, 11, 3, 20, 35).toISOString(), agora)).toBe("ontem 20:35");
    expect(quando(new Date(2026, 11, 1, 9, 0).toISOString(), agora)).toBe("01/12");
    expect(quando(null, agora)).toBe("");
  });
});

describe("Studio de revisão: renders rodando", () => {
  const videos = [v()];
  it("barrinha: um item por render rodando (as duas pistas), com % e quadros", () => {
    const r = rendersAgora({ rodando: [{ comp: "Livia353", pista: "normal", pct: 62.4, feito: 1248, total: 2000, restanteMs: 70000 }, { comp: "Outra", pista: "rapida", urgente: true }], espera: 0 }, videos);
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ nome: "353 · Lívia Prates (jan S02)", pct: 62.4, rapida: false, linha: "1.248 de 2.000 quadros · pista normal · falta ~1 min" });
    expect(r[1]).toMatchObject({ nome: "Outra", pct: null, rapida: true, linha: "preparando · pista rápida · urgente" });
    expect(rendersAgora({ agora: { comp: "Outra", pista: "normal" } }, videos)).toHaveLength(1); // ponte antiga
    expect(rendersAgora({ agora: null, rodando: [] }, videos)).toEqual([]);
  });
});

import { aLancar, proposta, textoDoLivro } from "../src/revisao/lancamento.js";

describe("Lançar no Ritmo ao aprovar: o texto segue o padrão do Joel", () => {
  const ap = "2026-12-04T15:00:00-03:00";
  it("Wide: o nome do Studio com o mês do lote (jan S02, dez S01 V2) + cliente final", () => {
    // "V2" é versão (Joel, 06/12/2026): o texto fica, mas não lança sozinho, nem com o V2 só no nome do vídeo
    expect(proposta(v({ aprovado: ap, video: "340 · dez S01 V2 (uma tarde só de vocês)", titulo: "✅ WIDE · OM Medical Spa (dez S01 · ajustes)" }))).toMatchObject({ headline: "dez S01 V2", semAuto: expect.stringMatching(/alteração/) });
    expect(proposta(v({ aprovado: ap, video: "357 · jan S03 (o avesso de um dia)", titulo: "✅ WIDE · OM Medical Spa (jan S03 · ajustes)" })).headline).toBe("jan S03");
    expect(proposta(v({ aprovado: ap, video: "360 · Janeiro Roxo", titulo: "✅ WIDE · Clínica Aurora (jan S04)" })).headline).toBe("jan S04");
    expect(proposta(v({ aprovado: ap, video: "361 · institucional", titulo: "✅ WIDE · Clínica Aurora (S05)" })).headline).toBe("semana 05");
    // o nome do vídeo no Studio vai junto, sem o emoji, para o Histórico de lançamentos do Ritmo
    expect(proposta(v({ aprovado: ap, video: "361 · institucional", titulo: "✅ WIDE · Clínica Aurora (S05)" })).titulo).toBe("WIDE · Clínica Aurora (S05)");
    expect(proposta(v({ slug: "w", aprovado: ap, dur: 68 }))).toMatchObject({ chave: "w", cliente: "wide", headline: "jan S02", subcliente: "Lívia Prates", data: "2026-12-04", longo: false, semAuto: null });
  });
  it("Wide com mais de 2 minutos: avisa no texto e marca como longo; sem duração conhecida, lança normal e avisa", () => {
    expect(proposta(v({ aprovado: ap, dur: 121 }))).toMatchObject({ headline: "vídeo maior de 2 minutos · jan S02", longo: true });
    expect(proposta(v({ aprovado: ap, dur: 120 }))).toMatchObject({ headline: "jan S02", longo: false });
    expect(proposta(v({ aprovado: ap }))).toMatchObject({ headline: "jan S02", longo: false, semDuracao: true });
  });
  it("Fábio: dia e mês do prazo (do nome) ou do dia da aprovação, e o cliente sem o número do card", () => {
    expect(proposta(v({ aprovado: ap, titulo: "✅ FÁBIO · Marcela Couto 3 (07/12)", video: "351 · rotina" }))).toMatchObject({ cliente: "fabio", headline: "07 12", subcliente: "Marcela Couto" });
    expect(proposta(v({ aprovado: ap, titulo: "✅ FÁBIO · Alice Moura 1", video: "334 · x" }))).toMatchObject({ headline: "04 12", subcliente: "Alice Moura" });
  });
  it("WAD: nome curto do vídeo + cliente final", () => {
    expect(proposta(v({ aprovado: ap, titulo: "✅ WAD · Clínica Sorriso (vídeo momentos)", video: "338 · institucional" }))).toMatchObject({ cliente: "wad", headline: "vídeo momentos", subcliente: "Clínica Sorriso" });
    expect(proposta(v({ aprovado: ap, titulo: "✅ WAD · Isabella Vaz (ajustes)", video: "364 · VIDEO 4 · Transporte de canetas (WAD)" }))).toMatchObject({ headline: "Vídeo 04", subcliente: "Isabella Vaz" });
    expect(proposta(v({ aprovado: ap, titulo: "✅ WAD · Isabella Vaz (vídeo 9 · ajustes)", video: "365 · VIDEO 9 · Dicas (WAD)" })).headline).toBe("Vídeo 09");
    expect(proposta(v({ aprovado: ap, titulo: "✅ WAD · Isabella Vaz (vídeo 12)", video: "366 · Dicas (WAD)" })).headline).toBe("Vídeo 12");
    expect(proposta(v({ aprovado: ap, titulo: "✅ WAD · Ferlin (Momentos · ajustes)", video: "367 · institucional" })).headline).toBe("Momentos");
    expect(proposta(v({ aprovado: ap, titulo: "✅ WAD · Dr. Pedro", video: "340 · Tv clínica" }))).toMatchObject({ headline: "Tv clínica", subcliente: "Dr. Pedro" });
  });
  it("regra de nomes de 06/12/2026: vid01/vid02 = dois vídeos na mesma semana (lança, com o vid no texto); V2/v02 = versão", () => {
    const w = (video, par) => proposta(v({ aprovado: ap, video, titulo: `✅ WIDE · OM Medical Spa (${par})` }));
    expect(w("362 · jan S03 vid02 (o outro lado)", "jan S03 vid02")).toMatchObject({ headline: "jan S03 vid02", semAuto: null });
    expect(w("361 · jan S03 vid1 (um lado)", "jan S03 · ajustes")).toMatchObject({ headline: "jan S03 vid01", semAuto: null });
    expect(w("363 · institucional", "S05 vid02")).toMatchObject({ headline: "semana 05 vid02", semAuto: null });
    expect(w("364 · jan S03vid02", "jan S03")).toMatchObject({ headline: "jan S03 vid02", semAuto: null });
    expect(w("365 · jan S03 vid02", "jan S03 vid02 v02").semAuto).toMatch(/alteração/); // versão 2 do vid02
    expect(w("366 · jan S03 V2", "jan S03").semAuto).toMatch(/alteração/);
    expect(proposta(v({ aprovado: ap, titulo: "✅ FÁBIO · Alice Moura 1 (03/12 vid02)" }))).toMatchObject({ headline: "03 12 vid02", subcliente: "Alice Moura", semAuto: null });
    expect(proposta(v({ aprovado: ap, titulo: "✅ WAD · João Cunha (vídeo 4)", video: "364 · VIDEO 4 · x" }))).toMatchObject({ headline: "Vídeo 04", semAuto: null });
    expect(proposta(v({ aprovado: ap, titulo: "✅ WAD · João Cunha (vídeo 4 vid02)", video: "364 · VIDEO 4 · x" }))).toMatchObject({ headline: "Vídeo 04 vid02", semAuto: null });
    // "vídeo" e "vid" não se confundem: "Vídeo 04" sozinho não ganha vid
    expect(proposta(v({ aprovado: ap, titulo: "✅ WAD · X (Vídeo 02)" })).headline).toBe("Vídeo 02");
  });
  it("alteração de vídeo já entregue e agência desconhecida não lançam sozinhas", () => {
    expect(proposta(v({ aprovado: ap, titulo: "✅ FÁBIO · Alice Moura 1 (v02)" })).semAuto).toMatch(/alteração/);
    expect(proposta(v({ aprovado: ap, titulo: "✅ WIDE · Spa Jardim (dez S03 · ajustes)" })).semAuto).toBeNull(); // ajuste antes da 1ª aprovação: lança
    expect(proposta(v({ aprovado: ap, titulo: "✅ WIDE · Spa Jardim (dez S03 · ajustes)" })).headline).toBe("jan S02");
    expect(proposta(v({ aprovado: ap, titulo: "✅ FÁBIO · Aline Azambuja (alteração 2)" })).semAuto).toMatch(/alteração/);
    expect(proposta(v({ aprovado: ap, titulo: "✅ WAD · Dr. Pedro (alteracao)" })).semAuto).toMatch(/alteração/);
    expect(proposta(v({ aprovado: ap, titulo: "", video: "10 · x" })).semAuto).toMatch(/agência/);
  });
  it("05/12/2026: 'alterações' (plural) não lança sozinho; o vídeo depois do cliente vira o nome, não o parêntese", () => {
    const joao = (n) => v({ aprovado: ap, criado: "2026-11-27T22:18:06.690Z", titulo: `✅ WAD · João Cunha · Vídeo ${n} (alterações do Blight)`, video: "João Cunha · 319 5 sinais de mastopexia com silicone" });
    expect(proposta(joao("08"))).toMatchObject({ headline: "Vídeo 08", subcliente: "João Cunha", criado: "2026-11-27T22:18:06.690Z" });
    expect(proposta(joao("16")).semAuto).toMatch(/alteração/);
    for (const t of ["alterações", "alteracoes", "Alteração 2", "versão 2", "v2"]) expect(proposta(v({ aprovado: ap, titulo: `✅ WAD · X (${t})` })).semAuto, t).toMatch(/alteração/);
    const rodrigo = proposta(v({ aprovado: ap, criado: "2026-12-03T14:21:35.177Z", titulo: "⏸️ WAD · Rodrigo Prata Rocha · Vídeo telão (aprovado, aguardando QR)", video: "338 · vídeo telão (WAD)" }));
    expect(rodrigo).toMatchObject({ headline: "Vídeo telão", subcliente: "Rodrigo Prata Rocha", semAuto: null }); // quem barra este é o Ritmo (já lançado à mão)
    // os de antes continuam iguais
    expect(proposta(v({ aprovado: ap, titulo: "✅ WAD · Isabella Vaz (vídeo 9 · ajustes)", video: "365 · Dicas (WAD)" })).headline).toBe("Vídeo 09");
    expect(proposta(v({ aprovado: ap, titulo: "✅ WIDE · OM Medical Spa (jan S04 · ajustes)", video: "358 · jan S04 (x)" })).semAuto).toBeNull();
  });
  it("só lança sozinho o que foi aprovado depois de ligado, e nunca o que já está no livro do Ritmo", () => {
    const lista = { videos: [v({ slug: "antes", aprovado: "2026-12-04T10:00:00Z" }), v({ slug: "novo", aprovado: "2026-12-05T10:00:00Z" }), v({ slug: "ja", aprovado: "2026-12-05T11:00:00Z" }), v({ slug: "sem" }), v({ slug: "alt", aprovado: "2026-12-05T12:00:00Z", titulo: "✅ FÁBIO · X (alteração 2)" }), v({ slug: "aj", aprovado: "2026-12-05T13:00:00Z", titulo: "✅ WIDE · X (jan S03 · ajustes)" })] };
    expect(aLancar(lista, { ja: { quando: "x" } }, "2026-12-04T18:30:00Z").map((p) => p.chave)).toEqual(["novo", "aj"]);
    expect(aLancar(null, {})).toEqual([]);
  });
  it("o texto de 'Aprovados hoje' diz onde e por quanto entrou", () => {
    expect(textoDoLivro({ cliente: "wide", ym: "2026-12", headline: "semana 03", valor: 50 }).replace(/ /g, " ")).toBe("Wide, aba dezembro · “semana 03” · R$ 50,00");
  });
});

describe("filtro por agência", () => {
  const videos = [{ slug: "a", titulo: "WAD · Bella" }, { slug: "b", titulo: "🎬 WIDE · OM" }, { slug: "c", titulo: "Fábio · Thiago" }, { slug: "d", titulo: "Convite 35 anos" }];
  it("sem agência escolhida devolve tudo, até o que não é de agência", () => {
    expect(soDaAgencia(videos, "").map((v) => v.slug)).toEqual(["a", "b", "c", "d"]);
    expect(soDaAgencia(undefined, "")).toEqual([]);
  });
  it("com agência, só os dela", () => {
    expect(soDaAgencia(videos, "wad").map((v) => v.slug)).toEqual(["a"]);
    expect(soDaAgencia(videos, "wide").map((v) => v.slug)).toEqual(["b"]);
    expect(soDaAgencia(undefined, "wad")).toEqual([]);
  });
  it("as conversas em edição já trazem a agência (ou nenhuma)", () => {
    const edicao = [{ nome: "x", ag: "wad" }, { nome: "y", ag: null }, { nome: "z", ag: "fabio" }];
    expect(soDaAgencia(edicao, "wad").map((c) => c.nome)).toEqual(["x"]);
    expect(soDaAgencia(edicao, "").length).toBe(3);
  });
});

describe("celularzinho do cartão (cópia leve)", () => {
  it("verde só com a cópia na nuvem e em dia; cinza subindo ou de antes do último ajuste", () => {
    expect(estadoDaCopia({ arq: "x/v-1.mp4" })).toEqual({ pronta: true, dica: "Cópia no celular pronta" });
    expect(estadoDaCopia({ arq: "x/v-1.mp4", velha: true }).pronta).toBe(false);
    expect(estadoDaCopia({ arq: "x/v-1.mp4", velha: true }).dica).toMatch(/antes do último ajuste/);
    expect(estadoDaCopia(null)).toEqual({ pronta: false, dica: "Cópia ainda subindo" });
    expect(estadoDaCopia({ fazendo: true }).pronta).toBe(false);
  });
});

import { lancadoNoDia, somaLancadaHoje } from "../src/revisao/lancamento.js";
describe("soma do que entrou no Ritmo hoje (10/12/2026)", () => {
  const agora = new Date(2026, 11, 10, 11, 40); // 10/12 11h40 no relógio do aparelho
  // o caso real: andressa-384 lançada em 09/12 e aprovada de novo hoje (alteração); kelen-389 lançada hoje
  const livro = {
    "andressa-384": { cliente: "fabio", valor: 70, lancadoEm: [new Date(2026, 11, 9, 17, 35).toISOString()] },
    "kelen-389": { cliente: "wide", valor: 50, lancadoEm: [new Date(2026, 11, 10, 8, 25).toISOString()] },
    "sem-data": { cliente: "wide", valor: 40 },
    "desfeito": { cliente: "wide", valor: 30, desfeito: true, lancadoEm: [new Date(2026, 11, 10, 9, 0).toISOString()] },
  };
  const aprovados = ["andressa-384", "kelen-389", "sem-data", "desfeito"].map((slug) => ({ slug }));
  it("só soma o lançado hoje", () => {
    expect(somaLancadaHoje(livro, agora)).toBe(50);
    expect(somaLancadaHoje(null, agora)).toBe(0);
  });
  it("o dia é o do aparelho, não o UTC", () => {
    expect(lancadoNoDia({ lancadoEm: [new Date(2026, 11, 9, 23, 30).toISOString()] }, agora)).toBe(false); // 09/12 23h30 no aparelho (já é 10/12 no UTC)
    expect(lancadoNoDia({ lancadoEm: [new Date(2026, 11, 9, 17, 0).toISOString(), new Date(2026, 11, 10, 10, 0).toISOString()] }, agora)).toBe(true);
    expect(lancadoNoDia({}, agora)).toBe(false);
  });
});

import { quandoLancado } from "../src/revisao/lancamento.js";
describe("quando o vídeo entrou no Ritmo (10/12/2026)", () => {
  const agora = new Date(2026, 11, 10, 11, 40);
  it("hoje ganha a hora; outro dia ganha data e hora", () => {
    expect(quandoLancado({ lancadoEm: [new Date(2026, 11, 10, 8, 25).toISOString()] }, agora)).toEqual({ hoje: true, texto: "hoje às 08:25" });
    expect(quandoLancado({ lancadoEm: [new Date(2026, 11, 9, 17, 35).toISOString()] }, agora)).toEqual({ hoje: false, texto: "em 09/12 às 17:35" });
  });
  it("sem data não é de hoje (não ganha Desfazer)", () => {
    expect(quandoLancado({}, agora)).toEqual({ hoje: false, texto: "" });
    expect(quandoLancado(null, agora)).toEqual({ hoje: false, texto: "" });
    expect(quandoLancado({ lancadoEm: ["lixo"] }, agora)).toEqual({ hoje: false, texto: "" });
  });
});

import { lancadosHoje, totalDeHoje } from "../src/revisao/lancamento.js";
// (Joel, 11/12/2026) "o Ritmo diz R$ 400 e a Revisão mostrou R$ 400 e de repente R$ 300": as duas Marcelle lançadas hoje
// voltaram para ajuste, saíram dos aprovados e levavam R$ 100 junto
describe("total de hoje sai do livro, não da lista", () => {
  const agora = new Date(2026, 11, 11, 16, 30);
  const hoje = (h) => [new Date(2026, 11, 11, h, 0).toISOString()];
  const livro = {
    "ana-dez-s02": { cliente: "wide", valor: 50, lancadoEm: hoje(13) },
    "marcelle-dez-s02": { cliente: "wide", valor: 50, lancadoEm: hoje(14) },
    "marcelle-dez-s03": { cliente: "wide", valor: 50, lancadoEm: hoje(14) },
    "andressa-393": { cliente: "fabio", valor: 70, lancadoEm: hoje(15) },
    "nathalia-dez-18": { cliente: "wad", valor: 40, lancadoEm: [new Date(2026, 11, 10, 15, 55).toISOString()] },
  };
  const aprovados = [{ slug: "ana-dez-s02" }, { slug: "andressa-393" }, { slug: "nathalia-dez-18" }];
  it("o reaberto continua no total e aparece em 'fora'", () => {
    const r = lancadosHoje(livro, aprovados, agora);
    expect(r.total).toBe(220);
    expect(r.fora.map((x) => x.slug).sort()).toEqual(["marcelle-dez-s02", "marcelle-dez-s03"]);
  });
  it("com o filtro de agência, só aquela", () => {
    expect(lancadosHoje(livro, aprovados, agora, "fabio")).toEqual({ total: 70, fora: [] });
    expect(lancadosHoje(livro, aprovados, agora, "wad").total).toBe(0); // o 18 entrou ontem
  });
});

// (Joel, 11/12/2026) "o Ritmo não pode falhar de jeito nenhum": leitura que não veio nunca vira um total menor
describe("total de hoje nunca mostra número sem o livro", () => {
  const agora = new Date(2026, 11, 11, 16, 40);
  const livro = { a: { cliente: "wide", valor: 50, lancadoEm: [new Date(2026, 11, 11, 13, 0).toISOString()] } };
  it("sem livro ou com o Ritmo carregando: conferindo, sem número", () => {
    expect(totalDeHoje({ livro: null, agora })).toEqual({ estado: "conferindo", total: null, fora: [] });
    expect(totalDeHoje({ livro, pronto: false, agora }).estado).toBe("conferindo");
  });
  it("com o livro: o total dele, mesmo com a lista vazia ou cortada", () => {
    expect(totalDeHoje({ livro, pronto: true, aprovados: [], agora })).toMatchObject({ estado: "valor", total: 50 });
    expect(totalDeHoje({ livro: {}, pronto: true, agora }).estado).toBe("nada");
  });
});
