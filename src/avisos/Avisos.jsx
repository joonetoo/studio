import React from "react";
import { useAvisos } from "./useAvisos.js";
import { TIPOS, escolhido, estadoDosAvisos } from "./logica.js";

// "Avisos neste aparelho" dentro das Configurações (Joel, 05/12/2026; desenho em design/desenho-avisos.png).
// Uma chave grande liga ou desliga os avisos DESTE aparelho; embaixo, uma chave por tipo de aviso. Cada aparelho
// guarda só a própria entrada na linha `studio-avisos-v1`; quem manda os avisos é a ponte do Mac.
function Chave({ ligada, onClick, rotulo, ocupada, desativada }) {
  return (
    <button type="button" className={`chave${ocupada ? " ocupada" : ""}`} role="switch" aria-checked={!!ligada} aria-label={rotulo}
      disabled={desativada || ocupada} onClick={onClick} />
  );
}

export function AvisosAqui({ aberto }) {
  const a = useAvisos(aberto);
  const est = estadoDosAvisos({ suporte: a.suporte, permissao: a.permissao, eu: a.eu, doMac: a.doMac, ligando: a.ligando });
  const ligado = !!a.eu;
  const bloqueado = !a.suporte || a.permissao === "denied" || a.estranho;
  const meu = a.eu?.teste;
  const testeFeito = meu && a.doMac?.teste === meu;
  const testeEsperando = meu && !testeFeito && Date.now() - Date.parse(meu) < 15 * 60 * 1000;
  return (
    <>
      <div className="cfg-sep" />
      <div className="avi-cab">
        <div>
          <h4>Avisos neste aparelho</h4>
          <span className={`avi-estado ${est.tom}`}><i />{a.estranho ? "A lista de avisos está num formato estranho; não mexi nela." : est.texto}</span>
        </div>
        <Chave ligada={ligado || a.ligando} rotulo="Avisos neste aparelho" ocupada={a.ligando} desativada={bloqueado || (a.ok === false && !a.lido)}
          onClick={() => (ligado ? a.desligar() : a.ligar())} />
      </div>
      <div className={`avi-lista${ligado ? "" : " apagada"}`}>
        {TIPOS.map((t) => (
          <div className="avi-item" key={t.id}>
            <span><b>{t.nome}</b><small>{t.explica}</small></span>
            <Chave ligada={ligado ? escolhido(a.eu, t.id) : true} rotulo={t.nome} ocupada={a.ocupado === t.id} desativada={!ligado || bloqueado}
              onClick={() => a.escolher(t.id, !escolhido(a.eu, t.id))} />
          </div>
        ))}
      </div>
      {ligado ? (
        <>
          <div className="avi-acoes">
            <button className="botao" disabled={a.ocupado === "teste" || testeEsperando} onClick={a.testar}>
              {a.ocupado === "teste" || testeEsperando ? "Pedindo o teste ao Mac…" : "Mandar um aviso de teste"}
            </button>
          </div>
          <p className="fraco pequeno">
            {testeFeito ? "O Mac mandou o teste. Se não apareceu, confira as notificações do Chrome neste aparelho." : "Cada aparelho escolhe os seus."}
          </p>
        </>
      ) : !bloqueado && (
        <p className="fraco pequeno">Ao ligar, o Chrome pergunta se o Studio pode mandar notificações: escolha <b>Permitir</b>.</p>
      )}
      {a.erro && <p className="avi-erro pequeno" role="alert">{a.erro}</p>}
      {a.ok === false && !a.erro && <p className="avi-erro pequeno">Sem conexão com a nuvem agora. Tento de novo sozinho.</p>}
      <div className="cfg-sep" />
    </>
  );
}
