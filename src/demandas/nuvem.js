// Conversa com a nuvem (Supabase). Duas linhas na tabela app_data, cada uma com UM dono que grava:
//   demandas-pedidos-v1  → só esta tela grava (acrescenta pedidos; nunca apaga um que não foi entregue)
//   demandas-mac-v1      → só o Mac grava (sinal de vida, pedidos entregues, estado dos vídeos na fila do Jota)
// Regras da skill zero-data-loss: leitura em três estados (dado / vazio de verdade / falhou), três tentativas,
// e gravação condicional (só grava se a linha não mudou desde a leitura; senão lê de novo e refaz).
import { supabase } from "../supa.js";
import { LINHA_AVULSOS } from "./avulsos.js";
import { LINHA_VALORES, lerValores } from "../revisao/valores.js";

export const LINHA_PEDIDOS = "demandas-pedidos-v1";
export const LINHA_MAC = "demandas-mac-v1";
const GUARDAR = 60; // pedidos guardados na linha (os mais antigos já entregues saem)

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// { ok: true, valor, carimbo } | { ok: true, valor: null } (não existe) | { ok: false, erro }
export async function lerLinha(id) {
  let ultimo = null;
  for (let t = 0; t < 3; t++) {
    try {
      const { data, error } = await supabase.from("app_data").select("data, updated_at").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!data) return { ok: true, valor: null, carimbo: null };
      return { ok: true, valor: data.data, carimbo: data.updated_at };
    } catch (e) {
      ultimo = e;
      if (t < 2) await espera(800 * (t + 1));
    }
  }
  return { ok: false, erro: ultimo };
}

// Acrescenta um pedido na fila da nuvem. Nunca grava por cima: se outro aparelho mexeu no meio, lê de novo.
export async function acrescentarPedido(pedido) {
  for (let t = 0; t < 5; t++) {
    const l = await lerLinha(LINHA_PEDIDOS);
    if (!l.ok) throw new Error("sem conexão com a nuvem");
    const antes = l.valor && Array.isArray(l.valor.pedidos) ? l.valor.pedidos : [];
    if (l.valor && !Array.isArray(l.valor.pedidos)) throw new Error("a fila na nuvem está num formato estranho");
    if (antes.some((p) => p.id === pedido.id)) return; // já tinha ido (resposta perdida da tentativa anterior)
    const pedidos = [...antes, pedido].slice(-GUARDAR);
    const valor = { versao: 1, pedidos };
    const agora = new Date().toISOString();
    if (l.valor === null) {
      const { error } = await supabase.from("app_data").insert({ id: LINHA_PEDIDOS, data: valor, updated_at: agora });
      if (!error) return;
      if (!/duplicate|conflict|23505/i.test(`${error.code} ${error.message}`)) throw error;
    } else {
      const { data, error } = await supabase.from("app_data").update({ data: valor, updated_at: agora })
        .eq("id", LINHA_PEDIDOS).eq("updated_at", l.carimbo).select("updated_at");
      if (error) throw error;
      if (data && data.length) return;
    }
    await espera(300 + Math.random() * 500); // alguém gravou no meio: tenta de novo com a linha nova
  }
  throw new Error("a fila mudou várias vezes seguidas");
}

// Os três quadros, pelo porteiro na nuvem.
export async function lerQuadros() {
  const { data, error } = await supabase.functions.invoke("demandas-quadros", { method: "GET" });
  if (error) throw error;
  if (!data || !Array.isArray(data.colunas)) throw new Error("resposta estranha do porteiro");
  return data;
}

// Um card inteiro para leitura (descrição com os links, anexos, comentários e movimentos), buscado na hora em que
// o Joel abre a janela. Só leitura: o porteiro não comenta, não move e não marca nada.
export async function lerCard(id) {
  const { data, error } = await supabase.functions.invoke("demandas-quadros", { body: { card: id } });
  if (error) throw error;
  if (!data || !data.card) throw new Error(data?.erro || "resposta estranha do porteiro");
  return data.card;
}

// A hora da última gravação de algumas linhas, sem baixar o conteúdo (para saber se vale a pena ler de novo).
export async function lerCarimbos(ids) {
  const { data, error } = await supabase.from("app_data").select("id, updated_at").in("id", ids);
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((l) => [l.id, l.updated_at]));
}

// O endereço (assinado, vale 1 hora) da cópia leve de um vídeo na gaveta fechada, para o celular tocar.
export async function enderecoDaCopia(arq) {
  const { data, error } = await supabase.storage.from("studio-revisao").createSignedUrl(arq, 3600);
  if (error || !data?.signedUrl) throw error ?? new Error("sem endereço");
  return data.signedUrl;
}

// A revisão feita pelo celular (conferir marcado, notas e a ação final) entra numa fila própria na nuvem; a ponte do
// Mac pega e aplica pelo Studio de revisão. Mesma regra do pedido da Demandas: nunca grava por cima (se outro aparelho
// mexeu no meio, lê de novo), e o mesmo envio mandado duas vezes entra uma vez só.
export const LINHA_REVISOES = "studio-revisao-pedidos-v1";
export async function mandarRevisao(envio) {
  for (let t = 0; t < 5; t++) {
    const l = await lerLinha(LINHA_REVISOES);
    if (!l.ok) throw new Error("sem conexão com a nuvem");
    if (l.valor && !Array.isArray(l.valor.pedidos)) throw new Error("a fila da revisão está num formato estranho");
    const antes = l.valor?.pedidos ?? [];
    if (antes.some((p) => p.id === envio.id)) return;
    const valor = { versao: 1, pedidos: [...antes, envio].slice(-40) };
    const agora = new Date().toISOString();
    if (l.valor === null) {
      const { error } = await supabase.from("app_data").insert({ id: LINHA_REVISOES, data: valor, updated_at: agora });
      if (!error) return;
      if (!/duplicate|conflict|23505/i.test(`${error.code} ${error.message}`)) throw error;
    } else {
      const { data, error } = await supabase.from("app_data").update({ data: valor, updated_at: agora })
        .eq("id", LINHA_REVISOES).eq("updated_at", l.carimbo).select("updated_at");
      if (error) throw error;
      if (data && data.length) return;
    }
    await espera(300 + Math.random() * 500);
  }
  throw new Error("a fila mudou várias vezes seguidas");
}

// Demandas avulsas (05/12/2026): a linha `studio-avulsos-v1`, gravada só pela tela. Toda mudança é feita em cima da
// leitura de AGORA (nunca da cópia da tela) e gravada só se a linha não mudou no meio: dois aparelhos nunca se apagam.
// `mudar(itens)` recebe a lista crua da nuvem e devolve a nova; item que a tela não entende passa intacto.
// Linha num formato estranho: recusa gravar por cima. Sem conexão: dá erro e não grava nada.
export async function mudarAvulsos(mudar) {
  for (let t = 0; t < 5; t++) {
    const l = await lerLinha(LINHA_AVULSOS);
    if (!l.ok) throw new Error("sem conexão com a nuvem");
    if (l.valor && !Array.isArray(l.valor.itens)) throw new Error("a lista de avulsos na nuvem está num formato estranho");
    const antes = l.valor ? l.valor.itens : [];
    const itens = mudar(antes.slice());
    if (!Array.isArray(itens)) throw new Error("mudança inválida");
    if (JSON.stringify(itens) === JSON.stringify(antes)) return { valor: l.valor, carimbo: l.carimbo }; // nada a fazer (já estava assim)
    const valor = { versao: 1, itens };
    const agora = new Date().toISOString();
    if (l.valor === null) {
      const { error } = await supabase.from("app_data").insert({ id: LINHA_AVULSOS, data: valor, updated_at: agora });
      if (!error) return { valor, carimbo: agora };
      if (!/duplicate|conflict|23505/i.test(`${error.code} ${error.message}`)) throw error;
    } else {
      const { data, error } = await supabase.from("app_data").update({ data: valor, updated_at: agora })
        .eq("id", LINHA_AVULSOS).eq("updated_at", l.carimbo).select("updated_at");
      if (error) throw error;
      if (data && data.length) return { valor, carimbo: agora };
    }
    await espera(300 + Math.random() * 500);
  }
  throw new Error("a lista de avulsos mudou várias vezes seguidas");
}

// Interruptor do celular (09/12/2026): a linha `studio-celular-v1`, que só o app grava. Mesmo jeito dos avulsos: lê,
// recusa formato estranho (não grava por cima), aplica a mudança em cima do que está lá e grava condicionado ao carimbo.
// Falha de leitura nunca vira "linha vazia".
export const LINHA_CELULAR = "studio-celular-v1";
export async function mudarCelular(mudar) {
  for (let t = 0; t < 5; t++) {
    const l = await lerLinha(LINHA_CELULAR);
    if (!l.ok) throw new Error("sem conexão com a nuvem");
    if (l.valor && (typeof l.valor !== "object" || Array.isArray(l.valor) || (l.valor.videos && typeof l.valor.videos !== "object"))) throw new Error("o interruptor na nuvem está num formato estranho");
    const valor = mudar(l.valor);
    if (!valor || typeof valor !== "object") throw new Error("mudança inválida");
    const agora = new Date().toISOString();
    if (l.valor === null) {
      const { error } = await supabase.from("app_data").insert({ id: LINHA_CELULAR, data: valor, updated_at: agora });
      if (!error) return { valor, carimbo: agora };
      if (!/duplicate|conflict|23505/i.test(`${error.code} ${error.message}`)) throw error;
    } else {
      const { data, error } = await supabase.from("app_data").update({ data: valor, updated_at: agora })
        .eq("id", LINHA_CELULAR).eq("updated_at", l.carimbo).select("updated_at");
      if (error) throw error;
      if (data && data.length) return { valor, carimbo: agora };
    }
    await espera(300 + Math.random() * 500);
  }
  throw new Error("o interruptor mudou várias vezes seguidas");
}

// Valor fora do padrão (10/12/2026): a linha `studio-valores-v1`, que o app (ficha em Demandas) e a ponte do Mac (pedido
// ao Jota) gravam. Mesmo jeito dos avulsos: lê, recusa formato estranho (não grava por cima), aplica a mudança em cima do
// que está lá agora e grava condicionado ao carimbo. Falha de leitura nunca vira "linha vazia". Nada mudou = não grava.
export async function mudarValores(mudar) {
  for (let t = 0; t < 5; t++) {
    const l = await lerLinha(LINHA_VALORES);
    if (!l.ok) throw new Error("sem conexão com a nuvem");
    if (lerValores(l.valor) === null) throw new Error("os valores na nuvem estão num formato estranho");
    const valor = mudar(l.valor);
    if (valor === l.valor || JSON.stringify(valor) === JSON.stringify(l.valor)) return { valor: l.valor, carimbo: l.carimbo };
    if (!valor || typeof valor !== "object" || lerValores(valor) === null) throw new Error("mudança inválida");
    const agora = new Date().toISOString();
    if (l.valor === null) {
      const { error } = await supabase.from("app_data").insert({ id: LINHA_VALORES, data: valor, updated_at: agora });
      if (!error) return { valor, carimbo: agora };
      if (!/duplicate|conflict|23505/i.test(`${error.code} ${error.message}`)) throw error;
    } else {
      const { data, error } = await supabase.from("app_data").update({ data: valor, updated_at: agora })
        .eq("id", LINHA_VALORES).eq("updated_at", l.carimbo).select("updated_at");
      if (error) throw error;
      if (data && data.length) return { valor, carimbo: agora };
    }
    await espera(300 + Math.random() * 500);
  }
  throw new Error("os valores mudaram várias vezes seguidas");
}
