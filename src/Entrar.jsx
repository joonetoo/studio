import React, { useEffect, useRef, useState } from "react";
import { supabase, EMAIL_DO_DONO } from "./supa.js";
import { IconeStudio, Marca } from "./marca.jsx";

// Entrada: o mesmo login do Ritmo e do Oink (só o e-mail do Joel), pelo código de 6 números do e-mail.
// Uma vez por aparelho. Nada é lido antes de entrar.

const textoErro = (e) => {
  const m = String(e?.message || e || "").toLowerCase();
  if (!navigator.onLine || m.includes("fetch") || m.includes("network")) return "Sem internet agora. Confira a conexão e tente de novo.";
  if (m.includes("security purposes") || m.includes("rate") || e?.status === 429) return "Muitos pedidos seguidos. Espere um minutinho e tente de novo.";
  if (m.includes("expired") || m.includes("invalid") || m.includes("token")) return "Código errado ou vencido. Confira os números ou peça outro.";
  return "Não deu certo agora. Tente de novo em instantes.";
};

export function Porteiro({ children }) {
  const [sessao, setSessao] = useState(undefined); // undefined = conferindo · "semrede" = não deu para conferir
  useEffect(() => {
    let vivo = true;
    // Sem sinal, a entrada guardada não consegue se renovar e a conferência volta vazia COM erro: isso não é
    // "saiu". Só vai para a tela de entrada quando a resposta é clara (sem sessão e sem erro) ou no "saiu" de verdade.
    const conferir = async () => {
      let r;
      try { r = await supabase.auth.getSession(); } catch (e) { r = { data: null, error: e }; }
      if (!vivo) return;
      const dentro = (a) => a && a !== "semrede"; // já está com o app aberto
      if (r.data?.session) setSessao(r.data.session);
      // quem já está dentro nunca é derrubado por uma conferência que falhou (rede voltando depois do Mac acordar):
      // sair de verdade só pelo aviso "saiu" (SIGNED_OUT), abaixo
      // (se a biblioteca já avisou "saiu" durante a conferência, vale o "saiu": a tela certa é a de entrada)
      else if (r.error || navigator.onLine === false) setSessao((a) => (dentro(a) ? a : a === null ? null : "semrede"));
      else setSessao((a) => (dentro(a) ? a : null));
    };
    conferir();
    // a conferência não pode ficar pendurada em "Abrindo…" para sempre
    const limite = setTimeout(() => vivo && setSessao((a) => (a === undefined ? "semrede" : a)), 9000);
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => {
      if (!vivo) return;
      if (s) setSessao(s);
      else if (evento === "SIGNED_OUT") setSessao(null);
    });
    window.addEventListener("online", conferir);
    return () => { vivo = false; clearTimeout(limite); sub?.subscription?.unsubscribe(); window.removeEventListener("online", conferir); };
  }, []);
  if (sessao === undefined) return <div className="entrada"><IconeStudio tam={76} /><p className="suave">Abrindo…</p></div>;
  if (sessao === "semrede") return (
    <div className="entrada"><IconeStudio tam={76} /><Marca tam={38} />
      <div className="cartao entrada-cartao">
        <h1>Sem internet no momento</h1>
        <p className="suave">Não consegui conferir a sua entrada. Nada foi perdido: o app abre sozinho quando a conexão voltar.</p>
        <button className="botao ouro grande" onClick={() => location.reload()}>Tentar de novo</button>
      </div>
    </div>
  );
  if (!sessao) return <Entrar />;
  return children;
}

function Entrar() {
  const [etapa, setEtapa] = useState("email");
  const [codigo, setCodigo] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const campo = useRef(null);
  useEffect(() => { if (etapa === "codigo") campo.current?.focus(); }, [etapa]);

  const pedir = async () => {
    setAviso(""); setOcupado(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ email: EMAIL_DO_DONO, options: { shouldCreateUser: false } });
      if (error) throw error;
      setEtapa("codigo");
    } catch (e) { setAviso(textoErro(e)); } finally { setOcupado(false); }
  };
  const entrar = async (ev) => {
    ev?.preventDefault();
    const t = codigo.replace(/\D/g, "");
    if (t.length !== 6) { setAviso("Digite os 6 números do e-mail."); return; }
    setAviso(""); setOcupado(true);
    try {
      const { error } = await supabase.auth.verifyOtp({ email: EMAIL_DO_DONO, token: t, type: "email" });
      if (error) throw error;
    } catch (e) { setAviso(textoErro(e)); } finally { setOcupado(false); }
  };

  return (
    <div className="entrada">
      <IconeStudio tam={76} />
      <Marca tam={38} />
      <p className="suave">Demandas, revisão e Ritmo num lugar só</p>
      <div className="cartao entrada-cartao">
        {etapa === "email" ? (
          <>
            <h1>Entrar</h1>
            <p className="suave">É o mesmo e-mail do Ritmo. Vai chegar um código de 6 números.</p>
            <button className="botao ouro grande" onClick={pedir} disabled={ocupado}>{ocupado ? "Mandando…" : "Mandar o código"}</button>
          </>
        ) : (
          <form onSubmit={entrar} style={{ display: "contents" }}>
            <h1>Digite o código</h1>
            <label className="suave" htmlFor="codigo">Mandamos um código de 6 números para o seu e-mail. Ele vale por alguns minutos.</label>
            <input id="codigo" ref={campo} className="codigo" inputMode="numeric" autoComplete="one-time-code"
              value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" />
            {aviso && <p className="aviso-erro" role="alert">{aviso}</p>}
            <button className="botao ouro grande" type="submit" disabled={ocupado}>{ocupado ? "Entrando…" : "Entrar"}</button>
            <button type="button" className="botao liso" onClick={pedir} disabled={ocupado}>Mandar de novo</button>
          </form>
        )}
        {aviso && etapa === "email" && <p className="aviso-erro" role="alert">{aviso}</p>}
      </div>
      <p className="fraco pequeno">Só entra uma vez em cada aparelho. Os mesmos dados do Ritmo de hoje.</p>
      <p className="fraco pequeno">Ícones: Solar, de 480 Design (licença CC BY 4.0).</p>
    </div>
  );
}
