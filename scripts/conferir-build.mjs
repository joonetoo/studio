// Trava de segurança antes de publicar: o que foi montado é o de verdade e não leva nada de teste.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist");
const erros = [];
const js = (pasta) => (existsSync(pasta) ? readdirSync(pasta).filter((f) => f.endsWith(".js")).map((f) => readFileSync(path.join(pasta, f), "utf8")).join("\n") : "");

for (const f of ["index.html", "sw.js", "manifest.json", "ritmo/index.html", "ritmo/sw.js"]) if (!existsSync(path.join(DIST, f))) erros.push(`falta ${f}`);

const studio = js(path.join(DIST, "assets"));
if (!studio) erros.push("o Studio saiu sem código");
// ("Juliana Prado" é um card inventado da nuvem de mentira: se aparecer, ela veio junto)
for (const proibido of ["falsa", "localhost:5197", "Juliana Prado"]) if (studio.includes(proibido)) erros.push(`o Studio levou coisa de teste: "${proibido}"`);
if (!studio.includes("ritmo-auth")) erros.push("o Studio não está usando a entrada do Ritmo");

const ritmo = js(path.join(DIST, "ritmo/assets"));
if (!ritmo.includes("jnf-financeiro-v1")) erros.push("o Ritmo não aponta para a linha de verdade");
for (const proibido of ["jnf-financeiro-teste", "criarNuvemFalsa", "ritmo-previa-falsa", "mei-beta", "localhost:5196"]) if (ritmo.includes(proibido)) erros.push(`o Ritmo levou coisa de teste: "${proibido}"`);
// o lançamento automático (etapa 3): o Ritmo montado tem que saber atender o pedido do Studio
if (!ritmo.includes("ritmo-studio")) erros.push("o Ritmo montado não tem a porta do lançamento automático");
if (!readFileSync(path.join(DIST, "ritmo/index.html"), "utf8").includes("no-studio")) erros.push("o Ritmo montado não tem o modo dentro do Studio");

if (erros.length) { console.error("NÃO PUBLICAR:\n- " + erros.join("\n- ")); process.exit(1); }
console.log("Conferido: Studio e Ritmo de verdade, sem nada de teste.");
