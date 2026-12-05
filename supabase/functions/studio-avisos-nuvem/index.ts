// Avisos que só a NUVEM consegue dar (Joel, 05/12/2026): "Mac sem dar sinal" e "pedido que não chegou ao Mac".
// Todo o resto quem avisa é a ponte do Mac; mas com o Mac desligado ou dormindo, ele não avisa nada.
// Roda a cada 5 min (pg_cron). Só LÊ as linhas do Studio e grava UMA linha própria (`studio-avisos-nuvem-v1`, o que já
// foi avisado: não repete). A chave privada dos avisos NÃO está aqui: a ponte deixa em `studio-avisos-mac-v1` um
// crachá assinado que vale 12 h por serviço de push; sem crachá válido, não manda nada.
// Mesmas regras do app (demandas/logica.js): Mac sem sinal = mais de 5 min sem `visto`; pedido não chegou = mais de
// 2 min sem a ponte pegar (só pedidos dos últimos 3 dias). Cópia de web-push.js = scripts/web-push.mjs do Studio.
import { createClient } from "npm:@supabase/supabase-js@2";
import { mandar, enderecoAceito } from "./web-push.js";

const CINCO_MIN = 5 * 60 * 1000, DOIS_MIN = 2 * 60 * 1000, TRES_DIAS = 3 * 24 * 3600 * 1000;
const hora = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)).replace(":", "h");

Deno.serve(async () => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const ids = ["demandas-mac-v1", "demandas-pedidos-v1", "studio-avisos-v1", "studio-avisos-mac-v1", "studio-avisos-nuvem-v1"];
  const { data: linhas, error } = await db.from("app_data").select("id, data").in("id", ids);
  if (error) return new Response(JSON.stringify({ ok: false, erro: "leitura" }), { status: 500 });
  const l = Object.fromEntries((linhas ?? []).map((x) => [x.id, x.data]));
  const mac = l["demandas-mac-v1"], avMac = l["studio-avisos-mac-v1"];
  const aparelhos = Array.isArray(l["studio-avisos-v1"]?.aparelhos) ? l["studio-avisos-v1"].aparelhos : [];
  const feito = l["studio-avisos-nuvem-v1"] ?? { versao: 1, mac: null, pedidos: {} };
  feito.pedidos ??= {};
  const agora = Date.now();
  if (!mac?.visto || !avMac?.chave || !aparelhos.length) return new Response(JSON.stringify({ ok: true, nada: "sem aparelhos ou sem chave" }));

  const visto = Date.parse(mac.visto);
  const semSinal = Number.isFinite(visto) && agora - visto > CINCO_MIN;
  const naoChegaram = (Array.isArray(l["demandas-pedidos-v1"]?.pedidos) ? l["demandas-pedidos-v1"].pedidos : []).filter((p: any) => {
    const c = Date.parse(p?.criado ?? "");
    return typeof p?.id === "string" && Number.isFinite(c) && agora - c < TRES_DIAS && agora - c > DOIS_MIN && !mac.entregues?.[p.id] && !feito.pedidos[p.id];
  });

  let msg: Record<string, string> | null = null;
  if (semSinal && feito.mac?.visto !== mac.visto) {
    const n = naoChegaram.length;
    msg = { tipo: "travou", titulo: "O Mac parou de dar sinal", tag: "mac", abrir: "./?abrir=demandas",
      texto: `Sem sinal desde ${hora(mac.visto)}: desligado, dormindo ou a ponte parou.${n ? ` ${n === 1 ? "Um pedido espera" : `${n} pedidos esperam`} para entrar quando ele voltar.` : " O que você mandar fica guardado e entra quando ele voltar."}` };
    feito.mac = { visto: mac.visto, quando: new Date(agora).toISOString() };
  } else if (naoChegaram.length) {
    const p = naoChegaram[naoChegaram.length - 1];
    msg = { tipo: "travou", titulo: "Pedido não chegou ao Mac", tag: `travou-${p.id}`, abrir: "./?abrir=demandas",
      texto: `O pedido de ${hora(p.criado)} ainda não chegou no Mac. Ele está guardado e entra quando o Mac pegar.` };
  }
  if (!msg) return new Response(JSON.stringify({ ok: true, nada: "tudo andando" }));
  for (const p of naoChegaram) feito.pedidos[p.id] = new Date(agora).toISOString();
  // grava ANTES de mandar: se a função cair no meio, o pior é um aviso a menos, nunca o mesmo aviso de 5 em 5 min
  const corte = Object.entries(feito.pedidos).sort((a: any, b: any) => String(b[1]).localeCompare(String(a[1]))).slice(0, 60);
  feito.pedidos = Object.fromEntries(corte);
  const quando = new Date(agora).toISOString();
  const { error: e2 } = await db.from("app_data").upsert({ id: "studio-avisos-nuvem-v1", data: { ...feito, versao: 1 }, updated_at: quando });
  if (e2) return new Response(JSON.stringify({ ok: false, erro: "gravar" }), { status: 500 });

  let n = 0;
  for (const a of aparelhos) {
    const s = a?.assinatura;
    if (!s?.endpoint || !s?.keys?.p256dh || !s?.keys?.auth || a?.escolhas?.travou === false || !enderecoAceito(s.endpoint)) continue;
    const cracha = avMac.nuvem?.crachas?.[new URL(s.endpoint).origin];
    if (!cracha || !(Date.parse(avMac.nuvem?.ate ?? "") > agora)) continue; // crachá vencido (Mac desligado há mais de 12 h)
    try { const r = await mandar({ assinatura: s, conteudo: { ...msg, quando }, cracha, publica: avMac.chave, ttl: 6 * 3600, urgencia: "high", topico: msg.tag === "mac" ? "mac" : null }); if (r.ok) n++; } catch { /* esse aparelho fica sem */ }
  }
  return new Response(JSON.stringify({ ok: true, avisou: msg.titulo, aparelhos: n }));
});
