import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// VITE_NUVEM_FALSA=1 (só no servidor de teste) troca a nuvem de verdade por uma de mentira,
// com quadros inventados: dá para testar sem login e sem tocar em nada real. Nunca entra no build.
export default defineConfig(({ command }) => ({
  base: "./",
  // carimbo de cada montagem: a casca chama o Ritmo de dentro com ele (./ritmo/?v=…), para o navegador nunca
  // segurar um Ritmo de uma publicação anterior junto com uma casca nova
  define: { __CARIMBO__: JSON.stringify(Date.now().toString(36)) },
  plugins: [react()],
  resolve: {
    alias: command === "serve" && process.env.VITE_NUVEM_FALSA === "1"
      ? [{ find: /^(\.\.?\/)+supa\.js$/, replacement: path.resolve("src/dev/supaFalso.js") }]
      : [],
  },
  test: { environment: "jsdom" },
}));
