// A linha dos avisos na nuvem. Mesmas regras de demandas/nuvem.js (zero-data-loss): leitura em três estados,
// gravação SÓ condicional ao carimbo (se outro aparelho gravou no meio, lê de novo e refaz a mudança em cima do novo),
// formato estranho = não grava, sem conexão = erro (nada é gravado).
import { supabase } from "../supa.js";
import { lerLinha } from "../demandas/nuvem.js";
import { LINHA_AVISOS, aparelhosDaLinha } from "./logica.js";

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export async function mudarAvisos(mudar) {
  for (let t = 0; t < 5; t++) {
    const l = await lerLinha(LINHA_AVISOS);
    if (!l.ok) throw new Error("sem conexão com a nuvem");
    const antes = aparelhosDaLinha(l.valor); // formato estranho: dá erro aqui e não grava
    const aparelhos = mudar(antes.slice());
    if (!Array.isArray(aparelhos)) throw new Error("mudança inválida");
    if (JSON.stringify(aparelhos) === JSON.stringify(antes)) return { valor: l.valor, carimbo: l.carimbo };
    const valor = { versao: 1, aparelhos };
    const agora = new Date().toISOString();
    if (l.valor === null) {
      const { error } = await supabase.from("app_data").insert({ id: LINHA_AVISOS, data: valor, updated_at: agora });
      if (!error) return { valor, carimbo: agora };
      if (!/duplicate|conflict|23505/i.test(`${error.code} ${error.message}`)) throw error;
    } else {
      const { data, error } = await supabase.from("app_data").update({ data: valor, updated_at: agora })
        .eq("id", LINHA_AVISOS).eq("updated_at", l.carimbo).select("updated_at");
      if (error) throw error;
      if (data && data.length) return { valor, carimbo: agora };
    }
    await espera(300 + Math.random() * 500);
  }
  throw new Error("a linha dos avisos mudou várias vezes seguidas");
}
