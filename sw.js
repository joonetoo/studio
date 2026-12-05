/* ============================================================
   Studio de produção sem internet (nível 1, igual ao do Ritmo)
   ------------------------------------------------------------
   Guarda uma cópia do "esqueleto" do app (página, código, visual, ícones)
   para ele abrir mesmo sem conexão. NUNCA guarda dados: pedidos ao banco
   (Supabase) e aos quadros passam direto, sem cópia nenhuma.
   A pasta ritmo/ fica de fora: o Ritmo que roda aqui dentro tem o
   guarda-esqueleto dele (ritmo/sw.js), com as regras dele.
   ============================================================ */
const VERSAO = 3;
const ESCOPO = new URL(self.registration.scope).pathname;
const PREFIXO = 'studio-esqueleto:' + ESCOPO + ':';
const DO_RITMO = ESCOPO + 'ritmo/';
const CACHE = PREFIXO + VERSAO;
const PAGINA = new URL('./', self.registration.scope).href;
// nos servidores de teste (registrado com ?dev=1, só para os avisos) não guarda nada: o código de teste muda a toda hora
const DEV = new URL(self.location.href).searchParams.has('dev');

// pega os arquivos que a pagina usa (script/css/icones) pra guardar junto
function arquivosDaPagina(html){
  const urls = new Set();
  const re = /(?:src|href)="([^"]+)"/g;
  let m;
  while((m = re.exec(html))){
    const u = new URL(m[1], PAGINA);
    if(u.origin === self.location.origin && u.pathname.startsWith(ESCOPO) && !u.pathname.startsWith(DO_RITMO)) urls.add(u.href);
  }
  return [...urls];
}

// limpar=false: guarda a versao nova mas ainda nao joga fora os arquivos da antiga (quando a copia antiga
// acabou de ser aberta por causa do sinal ruim, ela ainda precisa deles; a limpeza fica para a proxima abertura)
async function guardarPagina(resp, limpar = true){
  const cache = await caches.open(CACHE);
  const html = await resp.clone().text();
  const usados = arquivosDaPagina(html);
  // primeiro os arquivos desta versao; a pagina so e guardada se o codigo e o visual dela vieram inteiros
  // (senao a copia guardada apontaria para arquivos que nao existem no aparelho e o app nao abriria sem internet)
  const vieram = await Promise.all(usados.map(async u => {
    if(await cache.match(u)) return true;
    try{ const r = await fetch(u, { cache: 'no-cache' }); if(r.ok){ await cache.put(u, r); return true; } }catch(e){}
    return !u.includes('/assets/'); // icone pode falhar; codigo e visual nao
  }));
  if(vieram.includes(false)) return; // fica a pagina antiga, com os arquivos dela
  await cache.put(PAGINA, resp.clone());
  // arquivos de versoes antigas que a pagina nao usa mais
  if(!limpar) return;
  for(const req of await cache.keys()){
    const u = new URL(req.url);
    if(u.origin === self.location.origin && u.pathname.startsWith(ESCOPO + 'assets/') && !usados.includes(u.href)) await cache.delete(req);
  }
}

self.addEventListener('install', ev => {
  ev.waitUntil((async () => {
    try{
      const r = await fetch(PAGINA, { cache: 'no-cache' });
      if(r.ok) await guardarPagina(r);
    }catch(e){}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', ev => {
  ev.waitUntil((async () => {
    for(const k of await caches.keys()) if(k.startsWith(PREFIXO) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

/* ============================================================
   Avisos (Web Push, Joel 05/12/2026). Quem manda é a ponte do Mac (ou a
   nuvem, para "Mac sem dar sinal"); o conteúdo chega cifrado e o Chrome
   abre. Aqui só mostra a notificação e, no toque, abre o Studio na tela
   certa. Nenhum dado é guardado.
   ============================================================ */
self.addEventListener('push', ev => {
  let d = {};
  try{ d = ev.data ? ev.data.json() : {}; }catch(e){ d = {}; }
  ev.waitUntil((async () => {
    // com o Studio na frente, nesta tela, o aviso não precisa pular (a tela já mostra); "algo travou" e o teste sempre pulam
    if(d.tipo !== 'travou' && d.tipo !== 'teste'){
      const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if(janelas.some(c => c.focused && c.visibilityState === 'visible' && c.url.startsWith(self.registration.scope))) return;
    }
    await self.registration.showNotification(String(d.titulo || 'Studio de produção').slice(0, 80), {
      body: String(d.texto || '').slice(0, 300),
      tag: String(d.tag || 'studio').slice(0, 60),
      renotify: true,
      icon: new URL('icon-192-v2.png', self.registration.scope).href,
      badge: new URL('icon-192-v2.png', self.registration.scope).href,
      timestamp: Date.parse(d.quando) || Date.now(),
      data: { abrir: typeof d.abrir === 'string' && d.abrir.startsWith('./') ? d.abrir : './' },
    });
  })());
});

self.addEventListener('notificationclick', ev => {
  ev.notification.close();
  const alvo = new URL(ev.notification.data?.abrir || './', self.registration.scope);
  ev.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const minha = janelas.find(c => c.url.startsWith(self.registration.scope) && !new URL(c.url).pathname.startsWith(DO_RITMO));
    if(minha){
      // o Studio já está aberto: traz para a frente e diz para onde ir (sem recarregar nada)
      try{ await minha.focus(); }catch(e){}
      minha.postMessage({ tipo: 'studio-abrir', busca: alvo.search });
      return;
    }
    await self.clients.openWindow(alvo.href);
  })());
});

function ehDeFora(u){
  return u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
}

self.addEventListener('fetch', ev => {
  if(DEV) return;
  const req = ev.request;
  if(req.method !== 'GET') return;
  const u = new URL(req.url);
  // o Ritmo aqui dentro cuida do que e dele
  if(u.origin === self.location.origin && u.pathname.startsWith(DO_RITMO)) return;

  // a pagina: rede primeiro (cada publicacao chega na hora). Com sinal ruim nao fica esperando:
  // passou de 2,5 s sem resposta, abre a copia guardada e a versao nova termina de chegar por tras.
  if(req.mode === 'navigate' && u.origin === self.location.origin && (u.pathname === ESCOPO || u.pathname === ESCOPO + 'index.html')){
    ev.respondWith((async () => {
      // 'no-cache' = sempre confere com o servidor se a pagina mudou (o GitHub deixa o navegador guardar por 10 min)
      const rede = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
      let usouCopia = false;
      // guarda a versao nova quando ela chegar, mesmo que a tela ja tenha aberto pela copia
      ev.waitUntil(rede.then(r => (r.ok ? guardarPagina(r.clone(), !usouCopia) : null)).catch(() => {}));
      const copia = await caches.match(PAGINA, { cacheName: CACHE });
      if(!copia) return rede;
      const lenta = new Promise(res => setTimeout(() => res(null), 2500));
      try{
        const r = await Promise.race([rede, lenta]);
        if(r && r.ok) return r; // resposta de erro do servidor: melhor a copia guardada
      }catch(e){}
      usouCopia = true;
      return copia;
    })());
    return;
  }

  if(u.origin === self.location.origin && u.pathname.endsWith('/sw.js')) return;
  // a conferencia de versao nova (a casca busca o index.html direto) sempre vai a rede, nunca a copia
  if(u.origin === self.location.origin && u.pathname === ESCOPO + 'index.html') return;

  // codigo e visual do app (/assets): o nome muda a cada versao, entao a
  // copia nunca fica velha
  if(u.origin === self.location.origin && u.pathname.startsWith(ESCOPO + 'assets/')){
    ev.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const c = await cache.match(req);
      if(c) return c;
      const r = await fetch(req);
      if(r.ok) cache.put(req, r.clone()).catch(() => {});
      return r;
    })());
    return;
  }

  // icones, manifest e fontes: copia na hora, atualiza por tras
  if((u.origin === self.location.origin && u.pathname.startsWith(ESCOPO)) || ehDeFora(u)){
    ev.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const c = await cache.match(req);
      const rede = fetch(req).then(r => { if(r.ok || r.type === 'opaque') cache.put(req, r.clone()).catch(() => {}); return r; });
      if(c){ ev.waitUntil(rede.catch(() => {})); return c; }
      return rede;
    })());
  }
  // todo o resto (Supabase, dados) passa direto: nada de copia
});
