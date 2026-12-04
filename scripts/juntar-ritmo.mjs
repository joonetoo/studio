// Monta o Ritmo de verdade (o código da pasta dele, sem mudar nada) dentro do Studio, em dist/ritmo/.
// O Ritmo continua tendo o repositório, os testes e o link dele; aqui entra a mesma montagem de produção.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RITMO = process.env.RITMO_DIR || path.resolve(AQUI, "../../../Ritmo - sua produção no ritmo certo");
const SAIDA = path.resolve(AQUI, "../dist/ritmo");
const vite = path.join(RITMO, "node_modules/vite/bin/vite.js");
if (!existsSync(vite)) { console.error(`Não achei o Ritmo em ${RITMO} (ou falta npm install lá).`); process.exit(1); }

console.log("Rodando os testes do Ritmo…");
execFileSync(process.execPath, ["--test", "testes/*.test.js"], { cwd: RITMO, stdio: "inherit", shell: false });
// Montagem de produção, sem herdar nada do terminal que possa virar chave de teste (VITE_*) ou modo de desenvolvimento.
const ambiente = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("VITE_")));
ambiente.NODE_ENV = "production";
try {
  const sujo = execFileSync("git", ["status", "--porcelain"], { cwd: RITMO, encoding: "utf8" }).trim();
  if (sujo) console.warn("ATENÇÃO: a pasta do Ritmo tem mudanças sem foto (commit). Elas entram nesta montagem:\n" + sujo);
} catch { /* sem git: segue */ }
console.log("Montando o Ritmo dentro do Studio…");
execFileSync(process.execPath, [vite, "build", "--mode", "production", "--outDir", SAIDA, "--emptyOutDir"], { cwd: RITMO, stdio: "inherit", env: ambiente });
