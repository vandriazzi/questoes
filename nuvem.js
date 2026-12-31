/* Darcy — login com Google e sincronização dos resultados entre aparelhos (Firebase).
   - Sem configuração (nuvem-config.js com null), nada vai para a nuvem; o site funciona igual.
   - O que sincroniza: os resultados de cada prova (localStorage "qi:<id>" e "qi:<id>:…") e as pastas,
     nomes e recentes (qi-site:org, qi-site:recentes). Preferências do aparelho (tema, layout, paleta…) e a ordem embaralhada das questões e
     alternativas ficam só no aparelho.
   - Como junta: cada gravação no localStorage é anotada com a hora, item por item (registro em
     "qi-sync:meta"). Ao sincronizar, para cada item vale a versão mais recente, deste aparelho ou da
     nuvem; o que foi apagado também conta (fica a hora em que foi apagado). Assim, responder questões
     diferentes no celular e no notebook, mesmo sem internet, não faz um apagar o outro.
   - Na nuvem: usuarios/{uid} guarda o índice do que mudou (só a sua conta lê, pelas regras do Firestore);
     usuarios/{uid}/grupos/{id da prova ou "_org"} guarda os resultados; usuarios/{uid}/listas, as listas criadas ou importadas.
   - Dado novo que a conta grave na nuvem tem de entrar em apagarConta, nas regras e em privacidade.html. */
(function(){
  "use strict";
  const CFG = window.GABARITO_FIREBASE || null;
  const SDK = "https://www.gstatic.com/firebasejs/11.0.2/";
  const LS_META = "qi-sync:meta";
  const SO_DO_APARELHO = new Set(["layout", "tema", "paleta", "relogio", "rev", "nav", "tutorial", "ordem", "_geral"]);
  const ORG = "qi-site:org";

  /* ---------- a que grupo pertence uma chave do localStorage ---------- */
  function grupoDe(k){
    if (k === ORG || k === "qi-site:recentes") return "_org";   // pastas, nomes e recentes andam juntos
    const m = /^qi:([^:]+)(?::|$)/.exec(k);
    if (/:(alts|altsRev|seq)$/.test(k)) return null;   // embaralhamento de cada aparelho: não muda de lugar no meio de uma revisão
    return m && !SO_DO_APARELHO.has(m[1]) ? m[1] : null;
  }

  /* ---------- registro das gravações (hora de cada item) ---------- */
  const ls = window.localStorage;
  const proto = Object.getPrototypeOf(ls);
  const setOrig = proto.setItem, remOrig = proto.removeItem, getOrig = proto.getItem;
  const lerMeta = () => { try { return JSON.parse(getOrig.call(ls, LS_META) || "{}") || {}; } catch(e){ return {}; } };
  const gravarMeta = m => { try { setOrig.call(ls, LS_META, JSON.stringify(m)); } catch(e){} };
  const objeto = v => { try { const o = JSON.parse(v); return o && typeof o === "object" && !Array.isArray(o) ? o : undefined; } catch(e){ return undefined; } };
  /* compara pelo conteúdo, sem ligar para a ordem das chaves */
  const canon = x => Array.isArray(x) ? x.map(canon) : x && typeof x === "object" ? Object.keys(x).sort().reduce((o, k) => (o[k] = canon(x[k]), o), {}) : x;
  const igual = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
  /* item sem conteúdo ({} de questão não respondida): o motor cria ao abrir a prova; não é informação sua */
  const vazio = x => x == null || x === "" || (typeof x === "object" && !Object.keys(x).length);
  /* grupos mudados aqui e ainda não enviados: ficam guardados no aparelho (sobrevivem a fechar o app) */
  const lerPend = () => { try { return JSON.parse(getOrig.call(ls, "qi-sync:pend") || "[]") || []; } catch(e){ return []; } };
  const gravarPend = () => { try { setOrig.call(ls, "qi-sync:pend", JSON.stringify([...sujos])); } catch(e){} };
  let sujos = new Set(lerPend()), aoSujar = null;
  const geracao = new Map();   // conta cada mudança: o envio só tira da lista de pendentes o que não mudou enquanto enviava
  const marcar = g => { geracao.set(g, (geracao.get(g) || 0) + 1); if (!sujos.has(g)){ sujos.add(g); gravarPend(); } };
  const limpar = g => { if (sujos.delete(g)) gravarPend(); };

  /* hora "agora", sempre crescente (dois registros no mesmo milissegundo não empatam) */
  let ultimo = 0;
  const agora = () => (ultimo = Math.max(Date.now(), ultimo + 1));

  function anotar(k, antes, depois){
    const g = grupoDe(k); if (!g) return;
    const meta = lerMeta(), t = agora();
    const reg = meta[k] || {t: 0, sub: {}};
    const oA = antes == null ? {} : objeto(antes), oD = depois == null ? {} : objeto(depois);
    if (oA !== undefined && oD !== undefined){
      let mudou = false;
      for (const s of new Set([...Object.keys(oA), ...Object.keys(oD)]))
        if (!igual(oA[s], oD[s])){
          mudou = true;
          if (!(s in oA) && vazio(oD[s])) continue;   // item vazio recém-criado: sem hora, não passa na frente de respostas de outro aparelho
          reg.sub[s] = t;
        }
      if (!mudou && (antes == null) === (depois == null)) return;
    } else if (antes === depois) return;
    reg.t = t;
    meta[k] = reg; gravarMeta(meta);
    marcar(g); if (aoSujar) aoSujar(g);
  }
  proto.setItem = function(k, v){
    if (this !== ls) return setOrig.call(this, k, v);
    const antes = getOrig.call(ls, k);
    setOrig.call(ls, k, v);
    anotar(String(k), antes, String(v));
    primeiraVez(String(k), antes, String(v));
  };
  /* primeira resposta de cada questão objetiva (2026-12-23), para a estatística "No Darcy": qi:<lista>:c1 = {item: letra}. Nunca muda
     depois de gravada (refazer e nova tentativa não contam) e sincroniza com a lista. Aqui, e não no motor, para valer também nos mosaicos */
  const LETRA_OK = /^[A-J]$/;
  const primeiraDe = s => s && typeof s === "object" && s.confirmado && !s.p1 && LETRA_OK.test(s.escolha || "") ? s.escolha : null;
  function primeiraVez(k, antes, depois){
    const m = /^qi:([a-z0-9][A-Za-z0-9-]*)$/.exec(k); if (!m) return;
    const c = objeto(getOrig.call(ls, k + ":c1") || "{}") || {}; let n = 0;
    for (const t of [antes, depois]){ const o = t == null ? null : objeto(t); if (!o) continue;
      for (const [i, s] of Object.entries(o)){ const l = c[i] ? null : primeiraDe(s); if (l){ c[i] = l; n++; } } }
    if (!n) return;
    ls.setItem(k + ":c1", JSON.stringify(c));
    const p = lerJ(LS_CPEND, {}); if (!p[m[1]]){ p[m[1]] = 1; gravarJ(LS_CPEND, p); }
  }
  proto.removeItem = function(k){
    if (this !== ls) return remOrig.call(this, k);
    const antes = getOrig.call(ls, k);
    remOrig.call(ls, k);
    if (antes !== null) anotar(String(k), antes, null);
  };

  /* ---------- juntar duas versões de uma chave: {v: texto|null, t, sub:{item: hora}} ---------- */
  function fundir(L, N){
    if (!N) return L; if (!L) return N;
    const oL = L.v == null ? {} : objeto(L.v), oN = N.v == null ? {} : objeto(N.v);
    if (oL === undefined || oN === undefined || (L.v == null && N.v == null))
      return N.t >= L.t ? N : L;                                  // texto ou lista: vale o mais recente (empate: a nuvem)
    const sL = L.sub || {}, sN = N.sub || {}, sub = {}, res = {};
    /* em ordem alfabética: os dois aparelhos chegam ao mesmo texto (sem isso, a ordem diferente parecia mudança e um regravava o do outro a cada volta) */
    for (const s of [...new Set([...Object.keys(oL), ...Object.keys(oN), ...Object.keys(sL), ...Object.keys(sN)])].sort()){
      const tL = sL[s] || 0, tN = sN[s] || 0;
      /* empate: vale a que tem conteúdo; se as duas têm (ou nenhuma), a nuvem, para todos chegarem ao mesmo */
      const fonte = tN > tL ? oN : tL > tN ? oL : vazio(oN[s]) && !vazio(oL[s]) ? oL : (s in oN ? oN : oL);
      if (s in fonte) res[s] = fonte[s];
      sub[s] = Math.max(tL, tN);
    }
    const apagada = !Object.keys(res).length && (L.v == null || N.v == null);
    return {v: apagada ? null : JSON.stringify(res), t: Math.max(L.t || 0, N.t || 0), sub};
  }

  /* o que este aparelho tem de um grupo (inclui o que foi apagado aqui) */
  function local(g){
    const meta = lerMeta(), r = {};
    const ks = new Set(Object.keys(meta).filter(k => grupoDe(k) === g));
    for (let i = 0; i < ls.length; i++){ const k = ls.key(i); if (grupoDe(k) === g) ks.add(k); }
    for (const k of ks){
      const v = getOrig.call(ls, k), m = meta[k] || {t: 0, sub: {}};
      r[k] = {v, t: m.t || 0, sub: m.sub || {}};
    }
    return r;
  }
  function aplicar(g, juntos){
    const meta = lerMeta(), mudados = [];
    for (const [k, e] of Object.entries(juntos)){
      const antes = getOrig.call(ls, k);
      try { if (e.v == null) remOrig.call(ls, k); else if (antes !== e.v) setOrig.call(ls, k, e.v); } catch(_){}
      if (antes !== getOrig.call(ls, k)) mudados.push([k, antes]);
      meta[k] = {t: e.t, sub: e.sub};
    }
    gravarMeta(meta);
    /* a prova aberta guarda as respostas na memória e regrava tudo a cada clique: sem este aviso,
       ela regravaria a versão velha por cima do que veio de outro aparelho (e com hora nova, que vence) */
    for (const [k, antes] of mudados){
      try { window.dispatchEvent(new StorageEvent("storage", {key: k, oldValue: antes, newValue: getOrig.call(ls, k), storageArea: ls, url: location.href})); } catch(_){}
    }
  }
  function juntarGrupo(g, remoto){
    const loc = local(g), rem = {};
    for (const e of (remoto || [])) rem[e.k] = {v: e.v, t: e.t, sub: e.sub || {}};
    const juntos = {};
    for (const k of new Set([...Object.keys(loc), ...Object.keys(rem)])) juntos[k] = fundir(loc[k], rem[k]);
    aplicar(g, juntos);
    return {juntos, mudouNuvem: !igual(juntos, rem)};
  }
  const paraNuvem = juntos => Object.entries(juntos).map(([k, e]) => ({k, v: e.v, t: e.t, sub: e.sub}));

  /* ---------- Firebase (carregado só quando há configuração) ---------- */
  let fb = null, usuario = null, prontoP = null;
  const ouvintes = new Set();
  const avisar = () => ouvintes.forEach(f => { try { f(usuario); } catch(e){} });

  function carregar(){
    if (!CFG) return Promise.resolve(null);
    return prontoP ||= (async () => {
      const [app, auth, fs] = await Promise.all([
        import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-firestore-lite.js")]);
      const a = app.initializeApp(CFG);
      /* App Check (2026-12-23): desligado enquanto DARCY_APPCHECK (nuvem-config.js) estiver vazio. Passo a passo em documentos/app-check.md */
      if (window.DARCY_APPCHECK) try {
        const ac = await import(SDK + "firebase-app-check.js");
        ac.initializeAppCheck(a, {provider: new ac.ReCaptchaEnterpriseProvider(window.DARCY_APPCHECK), isTokenAutoRefreshEnabled: true});
      } catch(e){ console.warn("App Check:", e); }
      fb = {auth, fs, app: a, A: auth.getAuth(a), D: fs.getFirestore(a)};
      fb.A.languageCode = "pt";
      await new Promise(ok => auth.onAuthStateChanged(fb.A, u => receber(u).then(ok, ok)));
      return fb;
    })().catch(e => { prontoP = null; throw e; });
  }
  /* ---------- só para convidados (2026-12-23): a lista de e-mails fica nas regras. Conta nova neste aparelho: antes de valer, lê o
     documento dela (a mesma leitura que a sincronização faria em seguida). Negado = não é convidada: sai da conta, e nada mais é
     pedido à nuvem; o uso no aparelho continua. Sem internet, vale (a próxima leitura confere). */
  const LS_CONV = "qi-sync:convidado", negado = e => /permission/i.test((e && (e.code || e.message)) || "");
  let chegando = null, motivo = null, escolheu = false, apagando = false, avisou = false;
  function receber(u){
    const uid = u ? u.uid : null;
    if (chegando && uid && chegando.uid === uid) return chegando.p;
    const eu = chegando = {uid};
    const valer = () => { if (chegando !== eu) return; const mudou = usuario !== u; usuario = u; if (mudou || !avisou){ avisou = true; avisar(); } };
    if (!u || getOrig.call(ls, LS_CONV) === uid){ valer(); return eu.p = Promise.resolve(); }
    return eu.p = lerUsuario(uid).then(() => { setOrig.call(ls, LS_CONV, uid); }, e => { if (motivo) throw e; }).then(valer);
  }
  /* tira a conta deste aparelho sem apagar as respostas. m: "convidado" (as regras negaram) ou "apagada" (conta apagada em outro aparelho) */
  async function barrar(m){
    motivo = m; chegando = usuario = null; esquecerU(); trancar(); if (m === "apagada") esquecerSocial(); try { remOrig.call(ls, LS_CONV); } catch(_){}
    avisou = true; avisar();
    try { await fb.auth.signOut(fb.A); } catch(_){}
    const e = new Error(m); e.code = m; throw e;
  }
  const docGrupo = g => fb.fs.doc(fb.D, "usuarios", usuario.uid, "grupos", g);

  async function entrar(){
    await carregar(); if (!fb) throw new Error("A nuvem ainda não foi configurada.");
    const prov = new fb.auth.GoogleAuthProvider();
    prov.setCustomParameters({prompt: "select_account"});
    motivo = null; escolheu = true;
    try { const r = await fb.auth.signInWithPopup(fb.A, prov); await receber(r.user).catch(() => {}); }
    catch(e){
      if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(e.code || "")) return fb.auth.signInWithRedirect(fb.A, prov);
      if (/popup-closed|cancelled-popup/.test(e.code || "")) return null;
      throw e;
    }
    return usuario;
  }
  /* sair: envia o que falta e, se deu certo, tira os dados da conta deste aparelho (respostas, pastas e listas são da conta).
     Se não deu (sem internet), perguntar() decide: true = apaga daqui assim mesmo, e o que não subiu se perde */
  async function sair(perguntar){
    await carregar(); if (!fb) return;
    let enviou = false;
    contaJa = true;
    if (usuario) try { await sincronizar(); enviou = !sujos.size && !Object.keys(lerJ(LS_LPEND, {})).length; } catch(e){}
    contaJa = false; trancar(); await fb.auth.signOut(fb.A);
    if (enviou || (perguntar && await perguntar())){ await esvaziarAparelho(); try { remOrig.call(ls, LS_DONO); } catch(_){} recarregar(); }
  }

  /* ---------- chave das provas (2026-12-23): o convidado entra com Google e as provas abrem sem senha.
     acesso/chave = {k, em}: só convidado lê, só o administrador grava. Quem grava é o app dele, com a chave que a senha destrancou no
     aparelho, e só quando ela muda: se já há outra na nuvem, só troca quem acabou de digitar a senha (LS_DIGITOU; assim um aparelho
     com o site velho guardado não põe a chave velha de volta). O convidado lê uma vez e guarda no aparelho; relê só se ela não servir
     mais (senha trocada). LS_CHV = conta que trouxe a chave: ao sair, a chave sai junto; a digitada fica.
     usuarios/{uid}.chave é o jeito antigo: ainda serve de reserva, e só é gravada se acesso/ falhar. A chave nunca vai para o console. */
  const LS_CHV = "qi-sync:chaveDe", LS_CHP = "qi-sync:chaveNaNuvem", LS_DIGITOU = "qi-site:digitou";
  const docChave = () => fb.fs.doc(fb.D, "acesso", "chave");
  function trancar(){ if (getOrig.call(ls, LS_CHV) === null) return; try { remOrig.call(ls, LS_CHV); } catch(_){} window.QI.esquecerSenha(); }
  async function trocarChave(){
    if (!usuario) return false;
    const uid = usuario.uid, adm = explorar.admin(), QI = window.QI, U = await lerUsuario();
    const aqui = (await QI.chaveValida()) ? QI.chaveTexto() : null, de = getOrig.call(ls, LS_CHV);
    if (aqui){
      if (adm){ if (de !== null) remOrig.call(ls, LS_CHV); await publicarChave(aqui, U); }
      else if (de !== null && de !== uid) setOrig.call(ls, LS_CHV, uid);
      return false;
    }
    let k = null;
    try { const d = await fb.fs.getDoc(docChave()); usar(1, 0); k = d.exists() ? d.data().k : null; } catch(e){ if (!negado(e)) throw e; }
    if (!(k && await QI.usarChave(k)) && !(U.chave && await QI.usarChave(U.chave))) return false;
    if (!adm) setOrig.call(ls, LS_CHV, uid);
    return true;
  }
  async function publicarChave(k, U){
    const h = resumo(k), digitou = getOrig.call(ls, LS_DIGITOU) !== null;
    if (!digitou && getOrig.call(ls, LS_CHP) === h) return;
    try {
      const d = await fb.fs.getDoc(docChave()); usar(1, 0);
      if (!d.exists() || (digitou && d.data().k !== k)){ await fb.fs.setDoc(docChave(), {k, em: Date.now()}); usar(0, 1); }
      setOrig.call(ls, LS_CHP, h); remOrig.call(ls, LS_DIGITOU);
    } catch(e){
      if (!negado(e)) throw e;
      if (U.chave !== k){ await fb.fs.setDoc(fb.fs.doc(fb.D, "usuarios", usuario.uid), {chave: k}, {merge: true}); usar(0, 1); U.chave = k; guardarU(); }
    }
  }

  /* ---------- gasto: leituras e gravações do dia neste aparelho (para medir; aparece no Sincronizar) ---------- */
  const LS_CPEND = "qi-sync:contPend";   /* listas com resposta nova, ainda não enviada para a estatística */
  const LS_USO = "qi-sync:uso", LS_VISTO = "qi-sync:visto", LS_PEND = "qi-sync:pend", LS_CHEIA = "qi-sync:cheia";
  const lerJ = (k, pad) => { try { const v = JSON.parse(getOrig.call(ls, k) || "null"); return v == null ? pad : v; } catch(e){ return pad; } };
  const gravarJ = (k, v) => { try { setOrig.call(ls, k, JSON.stringify(v)); } catch(e){} };
  function usar(l, g){
    const d = new Date().toLocaleDateString("sv"), u = lerJ(LS_USO, null);
    const n = u && u.d === d ? u : {d, l: 0, g: 0};
    n.l += l; n.g += g; gravarJ(LS_USO, n);
  }
  /* documento da conta (usuarios/{uid}): chave das provas e índice de mudanças. Lido uma vez e reaproveitado por 5 s
     (abrir o app pede a chave e logo depois sincroniza: uma leitura só) */
  let docU = null;
  /* economia: também guardado na aba (sessionStorage) por 2 min, para ir da página inicial à lista e voltar sem reler.
     Voltar ao app (outra aba, celular desbloqueado) e a internet voltar sempre releem (esquecerU) */
  const SS = (() => { try { return window.sessionStorage || null; } catch(_){ return null; } })(), SS_U = "qi-sync:docU", U_VALE = 120000;
  const guardarU = () => { if (SS && docU) try { SS.setItem(SS_U, JSON.stringify(docU)); } catch(_){} };
  const esquecerU = () => { docU = null; if (SS) try { SS.removeItem(SS_U); } catch(_){} };
  async function lerUsuario(uid = usuario.uid){
    if (docU && docU.uid === uid && Date.now() - docU.em < 5000) return docU.dados;
    if (!docU && SS) try { const c = JSON.parse(SS.getItem(SS_U) || "null"); if (c && c.uid === uid && Date.now() - c.em < U_VALE){ docU = c; return c.dados; } } catch(_){}
    let s; try { s = await fb.fs.getDoc(fb.fs.doc(fb.D, "usuarios", uid)); usar(1, 0); }
    catch(e){ if (negado(e)) await barrar("convidado"); throw e; }
    if (!s.exists()){
      /* este aparelho já sincronizou a conta e o documento sumiu: ela foi apagada em outro aparelho. Sai, sem mandar tudo de novo
         para a nuvem; se a pessoa entrar de propósito outra vez, começa do que está aqui */
      const vt = lerJ(LS_VISTO, {});
      if (Object.keys(vt[uid] || {}).length){ if (!escolheu) await barrar("apagada"); delete vt[uid]; gravarJ(LS_VISTO, vt); }
    }
    docU = {uid, em: Date.now(), dados: s.exists() ? s.data() : {}};
    guardarU();
    return docU.dados;
  }

  /* ---------- perfil público (como no Instagram): perfis/{uid} = {usuario, nome, bio, foto, em};
     nomes/{usuario} = {uid} reserva o @ (único; as regras só deixam criar se estiver livre). O e-mail nunca vai para o perfil. */
  const USUARIO = /^[a-z0-9._]{3,30}$/, ZAP = /^https:\/\/wa\.me\/([1-9][0-9]{7,14}|message\/[A-Za-z0-9]{6,30})$/;
  const fotosG = new Map();
  const perfil = {
    formato: u => USUARIO.test(u) && !/^[.]|[.]$|\.\./.test(u),
    async ler(uid){
      await carregar(); if (!fb || !usuario) return null;
      const d = await fb.fs.getDoc(fb.fs.doc(fb.D, "perfis", uid || usuario.uid)); usar(1, 0);
      return d.exists() ? d.data() : null;
    },
    /* perfil de outra pessoa (2026-12-17): pelo @ (nomes/{u} → perfis/{uid}, 2 leituras) ou pelo uid (1 leitura); volta com uid */
    async porNome(u){
      await carregar(); if (!fb || !usuario || !perfil.formato(u || "")) return null;
      const va = autoresVitrine(), daVit = Object.keys(va).find(d => va[d].usuario === u);   /* @ que está na vitrine: pula nomes/ */
      if (daVit){ const p = await perfil.deUid(daVit); if (p && p.usuario === u) return p; }
      const n = await fb.fs.getDoc(fb.fs.doc(fb.D, "nomes", u)); usar(1, 0);
      return n.exists() ? perfil.deUid(n.data().uid) : null;
    },
    async deUid(uid){
      await carregar(); if (!fb || !usuario || !uid) return null;
      const d = await fb.fs.getDoc(fb.fs.doc(fb.D, "perfis", uid)); usar(1, 0);
      return d.exists() ? Object.assign(d.data(), {uid}) : null;
    },
    /* foto grande (2026-12-25): 1 leitura, só quando alguém abre a foto; guardada enquanto a página está aberta. "" = só tem a pequena */
    async fotoGrande(uid){
      await carregar(); if (!fb || !usuario || !uid) return ""; if (fotosG.has(uid)) return fotosG.get(uid);
      const d = await fb.fs.getDoc(fb.fs.doc(fb.D, "fotos", uid)); usar(1, 0);
      const f = d.exists() ? String(d.data().f || "") : "", ok = /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(f) ? f : ""; fotosG.set(uid, ok); return ok;
    },
    async gravarFoto(f){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      await emLote([b => b.set(fb.fs.doc(fb.D, "fotos", usuario.uid), {f, em: Date.now()})]); fotosG.set(usuario.uid, f);
    },
    /* livre: true, "meu" (já é seu) ou false */
    async livre(u){
      await carregar(); if (!fb || !usuario) return false;
      const d = await fb.fs.getDoc(fb.fs.doc(fb.D, "nomes", u));
      return !d.exists() ? true : d.data().uid === usuario.uid ? "meu" : false;
    },
    /* grava nome, bio e foto; troca o @ numa transação (reserva o novo e libera o antigo) */
    async gravar(p, antigo){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      const uid = usuario.uid, dados = {usuario: p.usuario || "", nome: String(p.nome || "").slice(0, 40), bio: String(p.bio || "").slice(0, 150), foto: p.foto || "", em: Date.now(),
        links: (Array.isArray(p.links) ? p.links : []).filter(l => typeof l === "string" && /^https:\/\//.test(l) && l.length <= 200).slice(0, 3)};
      /* WhatsApp (opcional): só vai se a pessoa já ligou alguma vez; "" = desligado */
      if (typeof p.whats === "string") dados.whats = ZAP.test(p.whats) ? p.whats : "";
      const refP = fb.fs.doc(fb.D, "perfis", uid);
      /* mesmo @: grava por cima mantendo a hora da última troca (usuarioEm) */
      if ((dados.usuario || "") === (antigo || "")) return fb.fs.setDoc(refP, dados, {merge: true});
      /* trocar o @ (2026-12-16): no máximo uma vez a cada 15 dias; as regras do Firestore conferem pela hora do servidor */
      return fb.fs.runTransaction(fb.D, async tx => {
        const a = await tx.get(refP), ant = a.exists() ? a.data() : {};
        const em = ant.usuarioEm && ant.usuarioEm.toMillis ? ant.usuarioEm.toMillis() : 0;
        if (ant.usuario && em && Date.now() - em < 15 * 864e5){ const e = new Error("cedo"); e.code = "cedo"; e.libera = em + 15 * 864e5; throw e; }
        dados.usuarioEm = fb.fs.serverTimestamp();
        if (!("whats" in dados) && "whats" in ant) dados.whats = ant.whats;   /* aqui não há merge: não perder o que outro aparelho ligou */
        if (!dados.usuario){ if (antigo) tx.delete(fb.fs.doc(fb.D, "nomes", antigo)); tx.set(refP, dados); return; }
        const refN = fb.fs.doc(fb.D, "nomes", dados.usuario), n = await tx.get(refN);
        if (n.exists() && n.data().uid !== uid){ const e = new Error("ocupado"); e.code = "ocupado"; throw e; }
        if (!n.exists()) tx.set(refN, {uid, em: Date.now()});
        if (antigo) tx.delete(fb.fs.doc(fb.D, "nomes", antigo));
        tx.set(refP, dados);
      });
    }
  };

  /* texto para a nuvem: acentos viram \uXXXX (1 caractere = 1 byte) */
  const codificar = o => JSON.stringify(o).replace(/[\u0080-\uffff]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  const resumo = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++){ h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36) + t.length.toString(36); };

  /* ---------- compartilhar por link (2026-12-16): compartilhadas/{c} = {dono, titulo, n, v, em, autor} e pedaços
     compartilhadas/{c}~{k} = {t, v, k, dono}, no mesmo esquema das listas. Lê quem tem o código e está logado (as regras não
     deixam listar); só o dono grava. O código fica na lista do dono (rec.link = {c, n, v, h}), que vai junto para a nuvem da conta:
     outro aparelho dele atualiza o mesmo link. h = resumo do conteúdo: só reenvia quando a lista mudou. */
  const docC = (c, k) => fb.fs.doc(fb.D, "compartilhadas", k == null ? c : c + "~" + k);
  const CODIGO = /^[a-z0-9]{12}$/;
  const novoCodigo = () => { const a = "abcdefghijkmnpqrstuvwxyz23456789", r = crypto.getRandomValues(new Uint8Array(12)); return Array.from(r, x => a[x % 32]).join(""); };
  async function emLote(ops, por = POR_LOTE){
    for (let i = 0; i < ops.length; i += por){
      const l = fb.fs.writeBatch(fb.D), parte = ops.slice(i, i + por); parte.forEach(f => f(l)); await l.commit(); usar(0, parte.length);
    }
  }
  /* limite de links (2026-12-23): limites/{uid} = {cs: [códigos], c: o que entrou ou saiu}. As regras só aceitam link novo com o código
     em cs (até 20), e um código só sai quando o link dele não existe mais. Links de antes entram na primeira vez (linksDaqui) ou ao editar.
     1 leitura e 1 gravação por link novo; 1 leitura ao editar ou desligar. No limite, confere quais códigos ainda têm link (até 20 leituras). */
  const LIM_LINKS = 20, docLim = () => fb.fs.doc(fb.D, "limites", usuario.uid);
  async function linksDaqui(){
    const imp = window.QI.importadas, r = new Set();
    for (const id of await imp.ids()){ const x = await imp.ler(id); if (x && x.link && CODIGO.test(x.link.c || "")) r.add(x.link.c); }
    return [...r];
  }
  async function reservarLink(c, novo){
    const d = await fb.fs.getDoc(docLim()); usar(1, 0);
    let cs = d.exists() ? d.data().cs || [] : (await linksDaqui()).filter(x => x !== c);
    if (cs.includes(c)) return [];
    if (novo && cs.length >= LIM_LINKS) for (const x of [...cs]){
      const m = await fb.fs.getDoc(docC(x)); usar(1, 0); if (m.exists()) continue;
      cs = cs.filter(y => y !== x);
      if (d.exists()){ const resto = cs; await emLote([l => l.set(docLim(), {cs: resto, c: x})]); }
    }
    if (cs.length >= LIM_LINKS){ if (!novo) return []; const e = new Error("limite"); e.code = "limite"; throw e; }
    const lista = [...cs, c]; return [l => l.set(docLim(), {cs: lista, c})];
  }
  /* tira o código do limite: sempre depois (ou na mesma gravação) de apagar o link */
  async function soltarLink(c){
    const d = await fb.fs.getDoc(docLim()); usar(1, 0); const cs = d.exists() ? d.data().cs || [] : [];
    return cs.includes(c) ? [l => l.set(docLim(), {cs: cs.filter(x => x !== c), c})] : [];
  }
  /* mosaico compartilhado (2026-12-24): o link leva só {id, nome, refs: [[prova do catálogo, questão]]}; quem abre monta com as provas dele.
     Nas regras é uma lista como as outras; no cartão, disciplina "Mosaico". O registro vem de QI.mosaicos (site.js), não do IndexedDB */
  const ehMos = id => /^mos-/.test(id || "");
  const lerRec = id => ehMos(id) ? window.QI.mosaicos.registro(id) : window.QI.importadas.ler(id);
  const gravarRec = async rec => { if (rec.mosaico) window.QI.mosaicos.ligar(rec.id, rec.link); else { await window.QI.importadas.gravar(rec); listaMudou(rec.id); } };
  async function enviarLink(rec){
    const uid = usuario.uid, ant = rec.link || {};
    const txt = codificar(rec.mosaico ? {mosaico: rec.mosaico} : rec.fonte ? {fonte: rec.fonte} : {prova: rec.prova}), h = resumo(txt);
    if (ant.c && ant.h === h) return rec.link;
    const c = ant.c || novoCodigo(), v = novaVersao(), n = Math.max(1, Math.ceil(txt.length / PEDACO)), ops = await reservarLink(c, !ant.c);
    for (let k = 0; k < n; k++){ const t = txt.slice(k * PEDACO, (k + 1) * PEDACO); ops.push(l => l.set(docC(c, k), {t, v, k, dono: uid})); }
    for (let k = n; k < (ant.n || 0); k++) ops.push(l => l.delete(docC(c, k)));
    const autor = await autorAtual();
    /* publicada no Explorar: volta para a fila ANTES do conteúdo novo (as regras negam mudar o conteúdo de uma lista aprovada,
       a não ser de autor de confiança); merge mantém estrelas e adições */
    if (ant.pub){ const direto = await souConfiavel(), capa = await miniCapa(rec.prova && rec.prova.capa); await emLote([l => l.set(docE(c), metaExp(rec, autor, direto, capa), {merge: true})]); }
    /* o documento principal vai por último, sozinho: quem abrir no meio do envio ainda vê a versão velha inteira */
    await emLote(ops, 3);   /* 3 por vez: as regras consultam outros documentos, e um lote pode consultar no máximo 20 */
    await emLote([l => l.set(docC(c), {dono: uid, titulo: String((rec.prova && rec.prova.titulo) || "").slice(0, 120), n, v, em: Date.now(), autor})]);
    return ant.pub ? {c, n, v, h, pub: true} : {c, n, v, h};
  }
  const autorAtual = async () => { try { const p = await perfil.ler(); return (p && p.usuario) || ""; } catch(_){ return ""; } };

  /* ---------- Explorar da comunidade (2026-12-17): explorar/{c} (c = código do link da lista) = resumo para o cartão +
     status: "fila" (esperando), "ok" (aparece no Explorar) ou "nao" (recusada). O dono só grava com status "fila" (as regras
     exigem): publicar e editar uma lista publicada pedem aprovação. Só os administradores (DARCY_ADMINS) aprovam ou recusam.
     Na lista do dono, rec.link.pub = true marca que ela está publicada. denuncias/{auto} = {c, uid, motivo, em}. */
  const ADMINS = Array.isArray(window.DARCY_ADMINS) ? window.DARCY_ADMINS : [];
  const docE = c => fb.fs.doc(fb.D, "explorar", c);
  const MOTIVOS = ["gabarito", "improprio", "autoral", "outro"], RECUSAS = [...MOTIVOS, "incompleta", "repetida", "categoria"];   /* denúncia; recusa (explorar/{c}.motivo, só com status "nao") */
  /* autores de confiança (2026-12-19): confiaveis/{uid} existe = publica direto, sem fila. Só o administrador grava;
     a pessoa só lê o próprio (1 leitura por visita). */
  let confio = null;
  async function souConfiavel(){
    if (!usuario) return false;
    if (confio && confio.uid === usuario.uid) return confio.v;
    let v = false;
    try { const d = await fb.fs.getDoc(fb.fs.doc(fb.D, "confiaveis", usuario.uid)); usar(1, 0); v = d.exists(); } catch(_){}
    confio = {uid: usuario.uid, v}; return v;
  }
  /* selos (2026-12-24): publico/selos = {em, s: {uid: "c" verificado (azul, autor de confiança) | "p" premium (amarelo) | "cp"}}.
     Um documento só, 1 leitura a cada 12 h por aparelho. O administrador tem sempre o "a" (roxo), que vem de DARCY_ADMINS, nunca do documento. Só enfeite: não libera nada (isso é das regras) */
  const LS_SELOS = "qi-sync:selos", SELO_VALE = 12 * 36e5, docSelos = () => fb.fs.doc(fb.D, "publico", "selos");
  const selosAqui = () => { const c = lerJ(LS_SELOS, null); return (c && c.d) || {}; };
  /* muda uma letra de uma pessoa; junto = o que grava no mesmo lote */
  async function mudarSelo(uid, letra, sim, junto, g){
    const d = await fb.fs.getDoc(docSelos()); usar(1, 0);
    const s = Object.assign({}, d.exists() ? d.data().s : {}), v = String(s[uid] || "").replace(letra, "").replace(letra === "p" ? "g" : "", "") + (sim ? letra : "") + (g || "");
    if (v) s[uid] = [...v].sort().join(""); else delete s[uid];
    await emLote([...(junto || []), b => b.set(docSelos(), {em: Date.now(), s})]);
    gravarJ(LS_SELOS, {lida: Date.now(), d: s});
  }
  const selos = {
    /* "", "c", "p" ou "cp" (administrador: "a" ou "ap"), do que está no aparelho */
    de(uid){ const v = String((uid && selosAqui()[uid]) || "").replace(/a/g, ""); if (!uid) return ""; if (ADMINS.includes(uid)) return "a" + v.replace("c", ""); return padraoP() && !/[pg]/.test(v) ? v + "p" : v; },
    /* true = mudou */
    async ler(){
      await carregar(); if (!fb || !usuario) return false;
      const c = lerJ(LS_SELOS, null); if (c && Date.now() - (c.lida || 0) < SELO_VALE) return false;
      const d = await fb.fs.getDoc(docSelos()); usar(1, 0); const s = (d.exists() && d.data().s) || {};
      gravarJ(LS_SELOS, {lida: Date.now(), d: s}); return !igual(s, (c && c.d) || {});
    },
  };
  /* estrelas das listas do Darcy (2026-12-24): publico/estrelas = {n: {lista: total}, u} (1 leitura a cada 12 h por aparelho) e
     estrelasd/{uid} = {l: {lista: true}, u}. No app, o código é "d~<lista>"; a sua estrela já está em qi:_ativ, que sincroniza */
  const LS_ESTD = "qi-sync:estrelasd", docEstD = () => fb.fs.doc(fb.D, "publico", "estrelas"), docMinhasD = () => fb.fs.doc(fb.D, "estrelasd", usuario.uid);
  const totaisD = () => ((lerJ(LS_ESTD, null) || {}).d) || {}, ehD = c => /^d~[a-z0-9-]{3,80}$/.test(c || "");
  async function mudarEstD(id, dar){
    for (let tentativa = 0; ; tentativa++){
      const [m, t] = await Promise.all([fb.fs.getDoc(docMinhasD()), fb.fs.getDoc(docEstD())]); usar(2, 0);
      const tot = Object.assign({}, t.exists() ? t.data().n : {}), ja = m.exists() && id in (m.data().l || {});
      if (ja !== !!dar){
        const n = (tot[id] || 0) + (dar ? 1 : -1);
        try { await emLote([b => b.set(docMinhasD(), {l: {[id]: dar ? true : fb.fs.deleteField()}, u: id}, {merge: true}), b => b.set(docEstD(), {n: {[id]: n}, u: id}, {merge: true})]); }
        catch(e){ if (tentativa >= 2) throw e; continue; }   /* outra pessoa mexeu ao mesmo tempo */
        tot[id] = n;
      }
      gravarJ(LS_ESTD, {lida: Date.now(), d: tot}); return tot[id] || 0;
    }
  }
  const estrelasD = {
    n: id => Math.max(0, totaisD()[id] || 0),
    /* true = mudou */
    async ler(){
      await carregar(); if (!fb || !usuario) return false;
      const c = lerJ(LS_ESTD, null); if (c && Date.now() - (c.lida || 0) < SELO_VALE) return false;
      const d = await fb.fs.getDoc(docEstD()); usar(1, 0); const n = (d.exists() && d.data().n) || {};
      gravarJ(LS_ESTD, {lida: Date.now(), d: n}); return !igual(n, (c && c.d) || {});
    }
  };
  /* ---------- premium (2026-12-24) ----------
     planos/{uid} = {p, x: {recurso: true | false}, em}: p abre todos os recursos; x muda um por um (vale mais que p). Só o administrador grava
     (o pagamento, quando houver, grava por fora, no servidor). Sem documento = grátis. O administrador tem tudo; em "Ver como" ele vê o grátis.
     A conta fica guardada no aparelho para valer sem internet. Os recursos rodam no aparelho: isto separa a experiência, não é cofre. */
  const LS_PLANO = "qi-sync:plano", LS_PEDIDO = "qi-sync:pedido", LS_VER = "qi-site:verComo", RECURSOS = ["simulado", "prova", "desemp", "geral", "treinos", "mosaicos", "completo"];
  const padraoP = () => window.DARCY_TESTE_PREMIUM === true;   /* sem documento: Premium no teste fechado, grátis depois */
  const normPlano = d => { const x = {}, y = (d && d.x) || {}; for (const k of RECURSOS) if (typeof y[k] === "boolean") x[k] = y[k]; return {p: d ? !!d.p : padraoP(), x}; };
  const planoC = () => { const c = lerJ(LS_PLANO, null); return c && (!usuario || c.uid === usuario.uid) ? c : null; };   /* sem usuario: o login ainda não carregou (ou sem internet) */
  function guardarPlano(d){
    const antes = planoC(), n = normPlano(d); gravarJ(LS_PLANO, {uid: usuario.uid, lida: Date.now(), d: n});
    if (!antes || !igual(antes.d, n)) try { window.dispatchEvent(new Event("qi-plano")); } catch(_){}
  }
  const premium = {
    RECURSOS,
    pode(k){
      if (!CFG) return true;
      const c = planoC(), u = usuario ? usuario.uid : c && c.uid;
      if (u && ADMINS.includes(u)) return getOrig.call(ls, LS_VER) !== "g";
      const d = (c && c.d) || normPlano(null); return d.x && typeof d.x[k] === "boolean" ? d.x[k] : !!d.p;
    },
    tudo: () => RECURSOS.every(k => premium.pode(k)),
    /* usos do grátis: 3 no começo; depois, 1 a cada tantos dias contados do último uso, sem acumular (decisão do Vítor, 2026-12-24).
       qi:_degusta = {"prova~<lista>" | "mosaicos~<id>": hora}, sincroniza. Lista já aberta no modo prova continua aberta.
       ja = quantos a pessoa já tem (mosaicos de antes do registro). {livre, tem, restam, dias: até o próximo} */
    /* mosexp (2026-12-24): mosaico feito por outra pessoa; 1 por semana. Quem tem o recurso "mosaicos" abre à vontade */
    COTA: {prova: {n: 3, dias: 10}, mosaicos: {n: 3, dias: 5}, mosexp: {n: 1, dias: 7}},
    cota(k, id, ja){
      const C = premium.COTA[k], o = lerJ("qi:_degusta", {}) || {}, L = Object.keys(o).filter(x => x.startsWith(k + "~"));
      if (id && (k + "~" + id) in o) return {livre: true, tem: true, restam: 0, dias: 0};
      const n = Math.max(L.length, ja || 0); if (n < C.n) return {livre: true, tem: false, restam: C.n - n, dias: 0};
      const f = Math.max(0, ...L.map(x => +o[x] || 0)) + C.dias * 864e5 - Date.now();
      return {livre: f <= 0, tem: false, restam: f <= 0 ? 1 : 0, dias: Math.max(0, Math.ceil(f / 864e5))};
    },
    gastar(k, id){ if (premium.pode(k)) return; const o = lerJ("qi:_degusta", {}) || {}, c = k + "~" + id; if (!o[c]){ o[c] = Date.now(); ls.setItem("qi:_degusta", JSON.stringify(o)); } },
    async ler(){
      await carregar(); if (!fb || !usuario) return;
      const c = planoC(); if (c && Date.now() - (c.lida || 0) < 12 * 36e5) return;
      const s = await fb.fs.getDoc(fb.fs.doc(fb.D, "planos", usuario.uid)); usar(1, 0); guardarPlano(s.exists() ? s.data() : null);
    },
    /* administrador: ver e mudar o acesso de alguém; o selo amarelo anda junto com p, e o pedido da pessoa sai da fila */
    async de(uid){ await carregar(); if (!explorar.admin()) throw new Error("sem permissão"); const s = await fb.fs.getDoc(fb.fs.doc(fb.D, "planos", uid)); usar(1, 0); return normPlano(s.exists() ? s.data() : null); },
    async gravar(uid, d){
      await carregar(); if (!explorar.admin() || !uid) throw new Error("sem permissão");
      const n = normPlano(d), ref = fb.fs.doc(fb.D, "planos", uid), nada = n.p === padraoP() && !Object.keys(n.x).length, junto = [b => nada ? b.delete(ref) : b.set(ref, {p: n.p, x: n.x, em: Date.now()})];
      if (n.p) junto.push(b => b.delete(fb.fs.doc(fb.D, "pedidos", uid)));
      /* no teste, todos têm o selo amarelo, menos quem foi posto no grátis ("g") */
      await mudarSelo(uid, "p", n.p && !padraoP(), junto, padraoP() && !n.p ? "g" : "");   /* relê os selos: a cópia do aparelho pode ser velha */
    },
    /* "Quero Premium": enquanto não há pagamento, avisa o administrador. Vale por 7 dias */
    pedido: () => { const c = lerJ(LS_PEDIDO, null); return !!(c && usuario && c.uid === usuario.uid && Date.now() - c.em < 7 * 864e5); },
    async pedir(de){
      await comConta(); const u = await meuArroba(), em = Date.now();
      await emLote([b => b.set(fb.fs.doc(fb.D, "pedidos", usuario.uid), {uid: usuario.uid, u, de: RECURSOS.includes(de) ? de : "", em})]);
      gravarJ(LS_PEDIDO, {uid: usuario.uid, em});
    },
    async pedidos(){ await carregar(); if (!explorar.admin()) return []; const r = await fb.fs.getDocs(fb.fs.query(fb.fs.collection(fb.D, "pedidos"), fb.fs.limit(100))); usar(Math.max(1, r.size || 0), 0); return emLista(r, "uid"); },
    async recusar(uid){ await carregar(); if (!explorar.admin()) return; await emLote([b => b.delete(fb.fs.doc(fb.D, "pedidos", uid))]); },
    verComo(v){ if (v !== undefined){ if (v) setOrig.call(ls, LS_VER, v); else remOrig.call(ls, LS_VER); } return getOrig.call(ls, LS_VER) || ""; }
  };
  function metaExp(rec, autor, direto, capa){
    const P = rec.prova || {}, qs = P.questoes || [], conta = {}, s = (x, m) => String(x || "").slice(0, m);
    for (const q of qs){ const a = q && (q.area || q.bloco); if (a) conta[a] = (conta[a] || 0) + 1; }
    const maisVistos = c => Object.entries(c).sort((a, b) => b[1] - a[1]).map(x => x[0]), area = maisVistos(conta);
    /* campos do filtro do Explorar (2026-12-23): tipo, assuntos até o tema (só os da árvore; os 20 mais frequentes, até 1.200 letras
       para a vitrine caber em 1 documento), bancas e anos */
    const QI = window.QI || {}, A = QI.ASSUNTOS || {}, cA = {}, cB = {}, cAno = {}, um = (c, k) => { if (k) c[k] = (c[k] || 0) + 1; };
    for (const q of qs){
      if (!q) continue;
      for (const [a, e, t] of [[q.area, ...(q.etiquetas || [])], ...(q.caminhos || [])]) if (A[a]) um(cA, A[a][e] && A[a][e][t] ? [a, e, t].join("|") : a);
      const b = String(q.banca || P.banca || "").trim(); um(cB, b && ((QI.acharBanca && QI.acharBanca(b)) || b).slice(0, 60));
      const ano = String(q.ano || P.ano || ""); if (/^\d{4}$/.test(ano)) um(cAno, ano);
    }
    const assuntos = []; let letras = 0;
    for (const k of maisVistos(cA)){ if (assuntos.length >= 20 || letras + k.length > 1200) break; assuntos.push(k); letras += k.length; }
    return {capa: capa || "", dono: usuario.uid, titulo: s(P.titulo, 120), autor: s(autor, 30), n: qs.length, area: s(area[0], 40),
      disciplina: s((P.disciplina || {}).nome, 40), banca: s(P.banca, 40), idioma: ["pt", "en", "es"].includes(P.idioma) ? P.idioma : "pt",
      fin: (QI.FINALIDADES || []).includes(P.finalidade) ? P.finalidade : "",
      assuntos, bancas: maisVistos(cB).slice(0, 8), anos: maisVistos(cAno).slice(0, 10),
      ...(Array.isArray(rec.cats) ? {cats: rec.cats.map(x => s(x, 30)).slice(0, 3)} : {}),   /* sem escolha neste aparelho: a gravação junta e mantém a que está na nuvem */
      em: Date.now(), status: direto ? "ok" : "fila", motivo: "", semc: []};   /* mandar de novo limpa o motivo da recusa */
  }
  const emLista = (docs, chave) => { const r = []; docs.forEach(d => r.push(Object.assign(d.data(), {[chave]: d.id}))); return r; };
  /* vitrine do Explorar (economia): publico/vitrine = {em, itens: [cartões aprovados], autores: {uid: {usuario, nome, foto de 64 px}}}.
     Montada só pelo administrador (ao aprovar, recusar ou confiar, e ao abrir o Explorar com ela velha); os outros leem 1 documento,
     guardado no aparelho por 1 h (qi-sync:vitrine). Sem vitrine (ainda não montada ou sem permissão), cai na consulta antiga. */
  const LS_VIT = "qi-sync:vitrine", LS_VITSUJA = "qi-sync:vitSuja", VIT_VALE = 36e5, VIT_VELHA = 6 * 36e5;
  const CAMPOS_VIT = ["c", "dono", "titulo", "autor", "n", "area", "disciplina", "banca", "idioma", "em", "estrelas", "adicoes", "fin", "assuntos", "bancas", "anos", "cats", "capa", "semc"];
  function vitrineGuardada(){ const c = lerJ(LS_VIT, null); return c && c.d && Date.now() - (c.lida || 0) < VIT_VALE ? c.d : null; }
  async function lerVitrine(){
    const c = vitrineGuardada(); if (c) return c;
    const d = await fb.fs.getDoc(fb.fs.doc(fb.D, "publico", "vitrine")); usar(1, 0);
    const v = d.exists() ? d.data() : null;
    if (v) gravarJ(LS_VIT, {lida: Date.now(), d: v});
    return v;
  }
  /* foto do perfil (até ~80 KB) reduzida a 64 px (~3 KB) para caber na vitrine; sem tela (testes), sem foto */
  function miniFoto(src){
    return new Promise(ok => {
      if (!src || typeof document === "undefined" || !document.createElement || typeof Image === "undefined") return ok("");
      const im = new Image(); im.onerror = () => ok("");
      im.onload = () => { try { const cv = document.createElement("canvas"), s = 64, r = Math.max(s / im.width, s / im.height);
        cv.width = cv.height = s; cv.getContext("2d").drawImage(im, (s - im.width * r) / 2, (s - im.height * r) / 2, im.width * r, im.height * r);
        ok(cv.toDataURL("image/jpeg", 0.7)); } catch(_){ ok(""); } };
      im.src = src;
    });
  }
  /* capa da lista reduzida para o cartão do Explorar (2026-12-25): 210 x 280, até 16 mil letras. Sem tela (testes), sem capa */
  const CAPA_OK = /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+\/=]+$/, CAPA_MAX = 16000, CAPAS_VIT = 500000;
  function miniCapa(src){
    return new Promise(ok => {
      if (!/^data:image\//.test(src || "") || typeof document === "undefined" || !document.createElement || typeof Image === "undefined") return ok("");
      const im = new Image(); im.onerror = () => ok("");
      im.onload = () => { try { const cv = document.createElement("canvas"), L = 210, A = 280, r = Math.max(L / im.width, A / im.height), g = cv.getContext("2d");
        cv.width = L; cv.height = A; g.fillStyle = "#fff"; g.fillRect(0, 0, L, A); g.imageSmoothingQuality = "high"; g.drawImage(im, (L - im.width * r) / 2, 0, im.width * r, im.height * r);
        for (let q = .75; q > .15; q -= .1){ let d = cv.toDataURL("image/webp", q); if (!d.startsWith("data:image/webp")) d = cv.toDataURL("image/jpeg", q); if (d.length <= CAPA_MAX && CAPA_OK.test(d)) return ok(d); }
        ok(""); } catch(_){ ok(""); } };
      im.src = src;
    });
  }
  async function montarVitrine(){
    const q = fb.fs.query(fb.fs.collection(fb.D, "explorar"), fb.fs.where("status", "==", "ok"), fb.fs.limit(300));
    const r = await fb.fs.getDocs(q); usar(Math.max(1, r.size || 0), 0);
    const itens = emLista(r, "c").map(x => CAMPOS_VIT.reduce((o, k) => (x[k] !== undefined && (o[k] = x[k]), o), {}));
    /* capas: as mais novas primeiro, até o limite (a vitrine é 1 documento de até 1 MB); as outras ficam com a capa desenhada */
    let cb = CAPAS_VIT; for (const x of itens.slice().sort((a, b) => (b.em || 0) - (a.em || 0))) if (x.capa){ if (CAPA_OK.test(x.capa) && x.capa.length <= Math.min(cb, CAPA_MAX)) cb -= x.capa.length; else delete x.capa; } else delete x.capa;
    const antes = (lerJ(LS_VIT, null) || {}).d || {}, autores = {};
    for (const uid of [...new Set([...ADMINS, ...itens.map(x => x.dono)])].slice(0, 60)){   /* o administrador é o autor das listas do Darcy */
      let p = null; try { p = await perfil.deUid(uid); } catch(_){}
      if (!p || !p.usuario) continue;
      const velho = (antes.autores || {})[uid];
      autores[uid] = {usuario: p.usuario, nome: String(p.nome || "").slice(0, 40), pe: p.em || 0,
        foto: velho && velho.pe === (p.em || 0) && velho.foto ? velho.foto : await miniFoto(p.foto)};
    }
    const dados = {em: Date.now(), itens, autores};
    await fb.fs.setDoc(fb.fs.doc(fb.D, "publico", "vitrine"), dados); usar(0, 1);
    gravarJ(LS_VIT, {lida: Date.now(), d: dados}); try { remOrig.call(ls, LS_VITSUJA); } catch(_){}
    return dados;
  }
  /* o administrador mexeu no Explorar: remonta daqui a 10 s (várias decisões seguidas = uma remontagem) */
  let vitT = null;
  function vitrineSuja(){ gravarJ(LS_VITSUJA, 1); clearTimeout(vitT); vitT = setTimeout(() => { montarVitrine().catch(e => console.warn("vitrine:", e)); }, 10000); }
  const LS_EST = "qi-sync:estrelas";   /* {uid:código: {tem, n, em}}: a sua estrela em cada lista, guardada no aparelho */
  const autoresVitrine = () => (((lerJ(LS_VIT, null) || {}).d || {}).autores) || {};
  const explorar = {
    admin: () => !!usuario && ADMINS.includes(usuario.uid),
    autores: () => autoresVitrine(),
    /* administrador, cópia de segurança em arquivo: o Explorar inteiro (cartões e conteúdo). 1 leitura por cartão + 1 por pedaço */
    async copiar(){
      const r = {explorar: {}, compartilhadas: {}}, S = await fb.fs.getDocs(fb.fs.query(fb.fs.collection(fb.D, "explorar"), fb.fs.limit(1000)));
      usar(Math.max(1, S.size), 0); S.forEach(d => { r.explorar[d.id] = d.data(); });
      for (const c of Object.keys(r.explorar)){
        const d = await fb.fs.getDoc(docC(c)); usar(1, 0); if (!d.exists()) continue;
        r.compartilhadas[c] = d.data();
        for (let k = 0; k < (d.data().n || 0); k++){ const p = await fb.fs.getDoc(docC(c, k)); usar(1, 0); if (p.exists()) r.compartilhadas[c + "~" + k] = p.data(); }
      }
      return r;
    },
    confiavel: async () => { await carregar(); return fb ? souConfiavel() : false; },
    /* administrador: ver e mudar se alguém é autor de confiança */
    async ehConfiavel(uid){
      await carregar(); if (!fb || !usuario || !uid) return false;
      const d = await fb.fs.getDoc(fb.fs.doc(fb.D, "confiaveis", uid)); usar(1, 0); return d.exists();
    },
    async confiar(uid, sim){
      await carregar(); if (!fb || !usuario || !uid) throw new Error("sem conta");
      const ref = fb.fs.doc(fb.D, "confiaveis", uid);
      await mudarSelo(uid, "c", sim, [b => sim ? b.set(ref, {em: Date.now()}) : b.delete(ref)]);
      vitrineSuja();
    },
    /* manda a lista id para a fila (liga o link, se ainda não tiver) */
    /* cats: até 3 categorias do Explorar (CATS, em index.html) */
    async publicar(id, cats){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      const rec = await lerRec(id); if (!rec) throw new Error("lista não encontrada");
      if (rec.origemLink) throw new Error("lista de outra pessoa");
      if (Array.isArray(cats)) rec.cats = cats;
      const l = await enviarLink(rec), autor = await autorAtual();
      const direto = await souConfiavel(), capa = await miniCapa(rec.prova && rec.prova.capa);
      await emLote([b => b.set(docE(l.c), metaExp(rec, autor, direto, capa), {merge: true})]);
      rec.link = Object.assign({}, l, {pub: true}); await gravarRec(rec);
      return l.c;
    },
    /* tira do Explorar (o link continua) */
    async retirar(id){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      const rec = await lerRec(id); if (!rec || !rec.link) return;
      await emLote([b => b.delete(docE(rec.link.c))]);
      const l = Object.assign({}, rec.link); delete l.pub; rec.link = l; await gravarRec(rec); if (explorar.admin()) vitrineSuja();   /* o cartão some logo; de outra pessoa, some quando o administrador refizer a vitrine */
    },
    /* {status, …} da lista publicada, ou null (1 leitura) */
    async estado(c){
      await carregar(); if (!fb || !usuario || !CODIGO.test(c || "")) return null;
      const d = await fb.fs.getDoc(docE(c)); usar(1, 0);
      return d.exists() ? d.data() : null;
    },
    /* listas aprovadas (ou, para o administrador, a fila) */
    async listar(status = "ok"){
      await carregar(); if (!fb || !usuario) return [];
      if (status === "ok"){
        let v = null; try { v = await lerVitrine(); } catch(_){}
        if (explorar.admin() && (!v || getOrig.call(ls, LS_VITSUJA) || Date.now() - (v.em || 0) > VIT_VELHA))
          try { v = await montarVitrine(); } catch(e){ console.warn("vitrine:", e); }
        if (v && Array.isArray(v.itens)) return v.itens.map(x => Object.assign({}, x));
      }
      const q = fb.fs.query(fb.fs.collection(fb.D, "explorar"), fb.fs.where("status", "==", status), fb.fs.limit(200));
      const r = await fb.fs.getDocs(q); usar(Math.max(1, r.size || 0), 0);
      return emLista(r, "c");
    },
    /* listas aprovadas de uma pessoa (página do perfil) */
    async doAutor(uid){
      await carregar(); if (!fb || !usuario || !uid) return [];
      const v = vitrineGuardada();   /* autor que já está na vitrine guardada: 0 leituras */
      if (v && v.autores && v.autores[uid] && Array.isArray(v.itens)) return v.itens.filter(x => x.dono === uid).map(x => Object.assign({}, x));
      const q = fb.fs.query(fb.fs.collection(fb.D, "explorar"), fb.fs.where("dono", "==", uid), fb.fs.where("status", "==", "ok"), fb.fs.limit(100));
      const r = await fb.fs.getDocs(q); usar(Math.max(1, r.size || 0), 0);
      return emLista(r, "c");
    },
    /* motivo: por que foi recusada (RECUSAS); o autor vê no aviso e no menu da lista */
    /* semc (2026-12-28): aprovação por partes, o que o moderador não conferiu: "gabarito", "arvore" */
    async decidir(c, status, motivo, semc){
      await carregar(); if (!explorar.admin() || !["ok", "nao"].includes(status)) throw new Error("sem permissão");
      await emLote([b => b.update(docE(c), {status, motivo: status === "nao" && RECUSAS.includes(motivo) ? motivo : "", semc: status === "ok" ? ["gabarito", "arvore"].filter(x => (semc || []).includes(x)) : []})]);
      vitrineSuja();
    },
    async denunciar(c, motivo, titulo){
      await carregar(); if (!fb || !usuario || !CODIGO.test(c || "") || !MOTIVOS.includes(motivo)) throw new Error("denúncia inválida");
      /* uma por conta por lista (id = código_uid); denunciar de novo a mesma é negado pelas regras e conta como já enviada */
      try { await emLote([b => b.set(fb.fs.doc(fb.D, "denuncias", c + "_" + usuario.uid), {c, uid: usuario.uid, motivo, em: Date.now()})]); }
      catch(e){ if (!/permission/i.test(e.code || e.message || "")) throw e; return; }
      anotarAtiv("d~" + c, {t: titulo || tituloVit(c), m: motivo});
    },
    async denuncias(){
      await carregar(); if (!explorar.admin()) return [];
      const r = await fb.fs.getDocs(fb.fs.query(fb.fs.collection(fb.D, "denuncias"), fb.fs.limit(200))); usar(Math.max(1, r.size || 0), 0);
      return emLista(r, "id");
    },
    async ignorar(id){ await carregar(); if (!explorar.admin()) return; await emLote([b => b.delete(fb.fs.doc(fb.D, "denuncias", id))]); },
    /* estrela, como no GitHub (2026-12-17): explorar/{c}/estrelas/{uid} e o contador "estrelas" da lista mudam na mesma gravação;
       as regras conferem que o contador sobe ou desce exatamente 1 junto com o documento da pessoa. {tem, n, meu} ou null (2 leituras) */
    async estrela(c){
      await carregar(); if (!fb || !usuario) return null;
      if (ehD(c)){ const tem = ("e~" + c.replace("~", ".")) in (lerJ(LS_ATIV, {}) || {}); return {tem, n: Math.max(estrelasD.n(c.slice(2)), tem ? 1 : 0), meu: explorar.admin()}; }
      if (!CODIGO.test(c || "")) return null;
      /* economia: lista que está na vitrine guardada: o total vem dela e a sua estrela fica guardada no aparelho (0 ou 1 leitura) */
      const v = vitrineGuardada(), it = v && Array.isArray(v.itens) && v.itens.find(x => x.c === c);
      if (it){
        const g = lerJ(LS_EST, {}), mk = usuario.uid + ":" + c, x = g[mk], meu = it.dono === usuario.uid;
        if (x && x.em >= (v.em || 0)) return {tem: x.tem, n: x.n, meu};
        if (meu) return {tem: false, n: it.estrelas || 0, meu};
        const e = await fb.fs.getDoc(fb.fs.doc(fb.D, "explorar", c, "estrelas", usuario.uid)); usar(1, 0);
        const r = {tem: e.exists(), n: Math.max(it.estrelas || 0, e.exists() ? 1 : 0), meu};
        g[mk] = {tem: r.tem, n: r.n, em: Date.now()}; gravarJ(LS_EST, g); acertarEstrela(c, r.tem, it.titulo);
        return r;
      }
      let m; try { m = await fb.fs.getDoc(docE(c)); } catch(_){ return null; } usar(1, 0);
      if (!m.exists() || m.data().status !== "ok") return null;
      const e = await fb.fs.getDoc(fb.fs.doc(fb.D, "explorar", c, "estrelas", usuario.uid)); usar(1, 0);
      acertarEstrela(c, e.exists(), m.data().titulo);
      return {tem: e.exists(), n: m.data().estrelas || 0, meu: m.data().dono === usuario.uid};
    },
    /* dá (dar = true) ou tira a estrela; devolve o novo total. Se outra pessoa mexeu ao mesmo tempo, relê e tenta de novo */
    async estrelar(c, dar, titulo){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      if (ehD(c)){ const n = await mudarEstD(c.slice(2), dar); const k = "e~" + c.replace("~", "."); anotarAtiv(k, dar ? {t: titulo || ((lerJ(LS_ATIV, {}) || {})[k] || {}).t} : null); return n; }
      if (!CODIGO.test(c || "")) throw new Error("sem conta");
      const n = await contar(c, "estrelas", dar ? 1 : -1);
      const g = lerJ(LS_EST, {}); g[usuario.uid + ":" + c] = {tem: !!dar, n, em: Date.now()}; gravarJ(LS_EST, g); if (dar) lembrar(c);
      anotarAtiv("e~" + c, dar ? {t: titulo || tituloVit(c)} : null);
      return n;
    },
    /* "quantos adicionaram": cada conta conta uma vez (explorar/{c}/adicoes/{uid}); só para listas aprovadas. Sem erro se já contou */
    async adicionei(c){
      try {
        await carregar(); if (!fb || !usuario || !CODIGO.test(c || "")) return;
        const ja = await fb.fs.getDoc(fb.fs.doc(fb.D, "explorar", c, "adicoes", usuario.uid)); usar(1, 0);
        if (!ja.exists()) await contar(c, "adicoes", 1);
        lembrar(c);
      } catch(_){}
    }
  };
  /* Minha atividade (2026-12-24): o que a pessoa fez, só para ela ver. qi:_ativ = {chave: {t: título, em, …}}, sincroniza como as respostas.
     Chaves: e~<código> estrela (e~d.<lista> nas do Darcy); m~<código>~<uid> lista mandada (u: @); a~<lista>~<questão> aviso de erro (n, m: tipo); d~<código> denúncia (m: motivo).
     Até 300 itens: as estrelas ficam, sai o mais antigo do resto */
  const LS_ATIV = "qi:_ativ", ATIV_MAX = 300;
  function anotarAtiv(k, x){
    try {
      const o = lerJ(LS_ATIV, {}) || {}; if (x) o[k] = Object.assign({}, x, {t: String(x.t || "").slice(0, 120), em: x.em || Date.now()}); else if (k in o) delete o[k]; else return;
      const ks = Object.keys(o), velhas = ks.filter(y => !y.startsWith("e~")).sort((a, b) => (o[a].em || 0) - (o[b].em || 0));
      for (let n = ks.length - ATIV_MAX; n > 0 && velhas.length; n--) delete o[velhas.shift()];
      ls.setItem(LS_ATIV, JSON.stringify(o));
    } catch(_){}
  }
  const tituloVit = c => { const v = vitrineGuardada(), x = v && Array.isArray(v.itens) && v.itens.find(y => y.c === c); return x ? x.titulo : ""; };
  /* a estrela pode ser de antes deste registro ou ter mudado em outro aparelho: acerta quando a lista é aberta */
  function acertarEstrela(c, tem, t){ const o = lerJ(LS_ATIV, {}) || {}, k = "e~" + c; if (tem !== (k in o)) anotarAtiv(k, tem ? {t: t || tituloVit(c)} : null); }
  /* as estrelas que este aparelho já conhecia entram uma vez */
  function atividade(){
    if (usuario) try { const K = "qi-sync:ativ0"; if (getOrig.call(ls, K) !== usuario.uid){ const p = usuario.uid + ":";
      for (const [k, x] of Object.entries(lerJ(LS_EST, {}))) if (k.startsWith(p) && x && x.tem) acertarEstrela(k.slice(p.length), true);
      setOrig.call(ls, K, usuario.uid); } } catch(_){}
    return Object.entries(lerJ(LS_ATIV, {}) || {}).filter(([, x]) => x && typeof x === "object").map(([k, x]) => { const p = k.split("~"); return Object.assign({}, x, {k, tipo: p[0], p: p.slice(1)}); })
      .sort((a, b) => (b.em || 0) - (a.em || 0));
  }
  /* listas com estrela ou adição da pessoa, em qualquer aparelho: sem isto, apagar a conta não teria como achá-las (sincroniza como as outras) */
  const LS_MARCAS = "qi:_estrelas";
  function lembrar(c){ const o = lerJ(LS_MARCAS, {}); if (!o[c]){ o[c] = 1; ls.setItem(LS_MARCAS, JSON.stringify(o)); } }
  async function contar(c, campo, d){
    const ref = fb.fs.doc(fb.D, "explorar", c, campo, usuario.uid);
    for (let tentativa = 0; ; tentativa++){
      const m = await fb.fs.getDoc(docE(c)); usar(1, 0);
      if (!m.exists() || m.data().status !== "ok") throw new Error("lista fora do Explorar");
      const n = (m.data()[campo] || 0) + d;
      if (n < 0){ await emLote([b => b.delete(ref)]); return 0; }   /* marca que sobrou de antes de a lista ser publicada de novo */
      try { await emLote([b => d > 0 ? b.set(ref, {em: Date.now()}) : b.delete(ref), b => b.update(docE(c), {[campo]: n})]); return n; }
      catch(e){ if (tentativa >= 2) throw e; }
    }
  }
  /* avisos de erro numa questão (2026-12-23): avisos/{lista~questão_uid} = {l, q, n, t, tipo, txt, uid, em}. Um por conta por questão;
     só o administrador lê e apaga (ao resolver). 1 gravação por aviso */
  const TIPOS_AV = ["gabarito", "texto", "imagem", "comentario"];
  /* anotações dos testadores (2026-12-24, botão de anotar.js): anotacoes/{uid_hora} = {uid, u: @, txt, onde, ap: aparelho, em}. 1 gravação cada; só o administrador lê e resolve (apaga) */
  const anotacoes = {
    async mandar({txt, onde, ap}){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      const t = String(txt || "").trim().slice(0, 2000), em = Date.now(); if (!t) throw new Error("vazia");
      const u = await autorAtual();
      await emLote([b => b.set(fb.fs.doc(fb.D, "anotacoes", usuario.uid + "_" + em), {uid: usuario.uid, u, txt: t, onde: String(onde || "").slice(0, 160), ap: String(ap || "").slice(0, 40), em})]);
    },
    async listar(){
      await carregar(); if (!explorar.admin()) return [];
      const r = await fb.fs.getDocs(fb.fs.query(fb.fs.collection(fb.D, "anotacoes"), fb.fs.limit(300))); usar(Math.max(1, r.size || 0), 0);
      return emLista(r, "id").sort((a, b) => b.em - a.em);
    },
    async resolver(id){ await carregar(); if (!explorar.admin()) return; await emLote([b => b.delete(fb.fs.doc(fb.D, "anotacoes", id))]); }
  };
  const avisos = {
    async mandar({l, q, n, t, tipo, txt}){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      if (!TIPOS_AV.includes(tipo)) throw new Error("aviso inválido");
      const ref = fb.fs.doc(fb.D, "avisos", l + "~" + q + "_" + usuario.uid);
      try { await emLote([b => b.set(ref, {l, q, n: Math.max(0, Math.round(+n) || 0), t: String(t || "").slice(0, 120), tipo, txt: String(txt || "").trim().slice(0, 200), uid: usuario.uid, em: Date.now()})]);
        anotarAtiv("a~" + l + "~" + q, {t, n: Math.max(0, Math.round(+n) || 0), m: tipo}); return "ok"; }
      catch(e){   /* as regras não deixam trocar um aviso já mandado: confere se é isso mesmo */
        if (!/permission/i.test(e.code || e.message || "")) throw e;
        const d = await fb.fs.getDoc(ref); usar(1, 0); if (d.exists()) return "ja"; throw e;
      }
    },
    async listar(){
      await carregar(); if (!explorar.admin()) return [];
      const r = await fb.fs.getDocs(fb.fs.query(fb.fs.collection(fb.D, "avisos"), fb.fs.limit(200))); usar(Math.max(1, r.size || 0), 0);
      return emLista(r, "id");
    },
    async resolver(ids){ await carregar(); if (!explorar.admin()) return; await emLote(ids.map(id => b => b.delete(fb.fs.doc(fb.D, "avisos", id)))); }
  };
  /* ---------- estatística de quem usa o Darcy (2026-12-23) ----------
     contagens/{lista~uid} = {l, uid, r: "item:letra|item:letra", em}: as primeiras respostas de uma conta numa lista. Só a própria conta e o
     administrador leem. publico/estat = {em, t}: o total, sem conta nenhuma, montado pelo administrador (1 vez por dia, ao abrir o app);
     t = JSON {lista: {n: fizeram, q: {item: [A, B, C…]}}}. Questão com menos de 10 respostas e lista com menos de 5 pessoas não entram.
     Lista do Darcy: o id; da comunidade: o código do link. Ligada para todos; qi:_cont = "0" (Ajustes) desliga e apaga o que foi enviado.
     Gasto: 1 gravação por lista a cada 10 min de uso, no máximo, e 1 ao sair; 1 leitura a cada 12 h para mostrar. */
  const LS_CONT = "qi-sync:cont", LS_ESTAT = "qi-sync:estat", EST_VALE = 12 * 36e5, EST_VELHA = 24 * 36e5, MIN_Q = 10, MIN_L = 5;
  let contaJa = false;   /* saindo da conta: manda sem esperar os 10 min */
  const contaLigada = () => getOrig.call(ls, "qi:_cont") !== "0";
  /* lista daqui → nome na estatística; null = não conta (autoral que não está no Explorar, mosaico, apagada) */
  async function codigoEst(id){
    if (!/^[a-z0-9]/.test(id) || /^mos-/.test(id)) return null;
    const imp = window.QI && window.QI.importadas, rec = imp ? await imp.ler(id) : null;
    if (rec) return rec.origemLink ? rec.origemLink.c : rec.link && rec.link.pub ? rec.link.c : null;
    return /^(aut|imp)-/.test(id) ? null : id;
  }
  function primeirasDe(id){
    const S0 = objeto(getOrig.call(ls, "qi:" + id) || "{}") || {}, r = {};
    for (const [i, s] of Object.entries(S0)){ const l = primeiraDe(s); if (l) r[i] = l; }
    return Object.assign(r, objeto(getOrig.call(ls, "qi:" + id + ":c1") || "{}") || {});
  }
  const docCont = l => fb.fs.doc(fb.D, "contagens", l + "~" + usuario.uid);
  async function contarRespostas(U){
    const uid = usuario.uid, todos = lerJ(LS_CONT, {}), meu = todos[uid];
    /* a escolha pode ter mudado em outro aparelho e ainda não ter descido: espera a próxima volta */
    const i = (U.indice || {})._cont; if (i && i !== ((lerJ(LS_VISTO, {})[uid]) || {})._cont) return;
    if (!contaLigada()){
      if (meu === 0) return;
      const r = await fb.fs.getDocs(fb.fs.query(fb.fs.collection(fb.D, "contagens"), fb.fs.where("uid", "==", uid))); usar(Math.max(1, r.size || 0), 0);
      const ids = []; r.forEach(d => ids.push(d.id));
      await emLote(ids.map(x => b => b.delete(fb.fs.doc(fb.D, "contagens", x))));
      todos[uid] = 0; gravarJ(LS_CONT, todos); return;
    }
    const feito = meu || {}, pend = lerJ(LS_CPEND, {}), saindo = contaJa || document.visibilityState === "hidden", ag = Date.now();
    /* primeira vez nesta conta (ou religou): tudo o que já foi respondido */
    const ids = meu ? Object.keys(pend) : [...meusGrupos()].filter(g => /^[a-z0-9]/.test(g));
    const ops = [], prontos = [];
    for (const id of ids){
      const l = await codigoEst(id); if (!l){ prontos.push(id); continue; }
      if (meu && !saindo && feito[l] && ag - feito[l].em < 6e5) continue;
      const r = Object.entries(primeirasDe(id)).filter(([k, v]) => /^[A-Za-z0-9_.-]{1,40}$/.test(k) && LETRA_OK.test(v)).sort((a, b) => a[0] < b[0] ? -1 : 1).map(x => x.join(":")).join("|").slice(0, 20000);
      prontos.push(id); if (!r || (feito[l] && feito[l].r === r.length)) continue;
      ops.push(b => b.set(docCont(l), {l, uid, r, em: ag})); feito[l] = {em: ag, r: r.length};
    }
    if (ops.length) await emLote(ops);
    todos[uid] = feito; gravarJ(LS_CONT, todos);
    const p2 = lerJ(LS_CPEND, {}); prontos.forEach(x => delete p2[x]); gravarJ(LS_CPEND, p2);
  }
  let estP = null;
  const lerTexto = t => { try { return JSON.parse(t) || {}; } catch(_){ return {}; } };
  async function montarEstat(){
    const r = await fb.fs.getDocs(fb.fs.query(fb.fs.collection(fb.D, "contagens"), fb.fs.limit(5000))); usar(Math.max(1, r.size || 0), 0);
    const vit = await lerVitrine().catch(() => null), QI = window.QI, ch = QI.chaveValida ? await QI.chaveValida() : null;
    const cat = ch ? await QI.catalogoCache(ch) : [], tam = {}, valem = {};
    if (!cat.length) return null;   /* sem a chave não dá para conferir as listas */
    cat.forEach(e => { tam[e.id] = e.n; valem[e.id] = new Set(e.itens); });
    ((vit && vit.itens) || []).forEach(x => { tam[x.c] = x.n || 0; });
    const T = {};
    r.forEach(d => { const x = d.data(); if (!(x.l in tam) || typeof x.r !== "string") return;
      const L = T[x.l] ||= {n: 0, q: {}}, vistos = new Set();
      for (const par of x.r.split("|")){ const [i, a] = par.split(":"); if (!LETRA_OK.test(a || "") || !/^[A-Za-z0-9_.-]{1,40}$/.test(i) || i === "__proto__" || vistos.has(i) || (valem[x.l] && !valem[x.l].has(i))) continue;
        vistos.add(i); const c = L.q[i] ||= []; const k = a.charCodeAt(0) - 65; while (c.length <= k) c.push(0); c[k]++; }
      if (vistos.size >= Math.max(1, tam[x.l] / 2)) L.n++; });
    const sai = {};
    for (const [l, L] of Object.entries(T)){
      const q = Object.fromEntries(Object.entries(L.q).filter(([, c]) => c.reduce((a, b) => a + b, 0) >= MIN_Q)), o = {};
      if (L.n >= MIN_L) o.n = L.n; if (Object.keys(q).length) o.q = q; if (Object.keys(o).length) sai[l] = o;
    }
    const t = JSON.stringify(sai); if (t.length > 900000) throw new Error("estatística grande demais");
    await fb.fs.setDoc(fb.fs.doc(fb.D, "publico", "estat"), {em: Date.now(), t}); usar(0, 1);
    gravarJ(LS_ESTAT, {lida: Date.now(), em: Date.now(), t}); return t;
  }
  const estat = {
    ligada: contaLigada, codigo: codigoEst,
    guardada(){ const c = lerJ(LS_ESTAT, null); return c && c.t ? lerTexto(c.t) : null; },
    /* o total ({lista: {n, q}}) ou null; 1 leitura a cada 12 h. O administrador remonta quando passa de 1 dia */
    ler(){
      return estP ||= (async () => {
        await carregar(); if (!fb || !usuario) return null;
        const c = lerJ(LS_ESTAT, null), adm = ADMINS.includes(usuario.uid); let t = c && c.t, em = (c && c.em) || 0;
        if (!c || Date.now() - (c.lida || 0) > EST_VALE){
          const d = await fb.fs.getDoc(fb.fs.doc(fb.D, "publico", "estat")); usar(1, 0);
          t = d.exists() ? d.data().t : ""; em = d.exists() ? d.data().em || 0 : 0; gravarJ(LS_ESTAT, {lida: Date.now(), em, t});
        }
        if (adm && Date.now() - em > EST_VELHA) try { t = (await montarEstat()) || t; } catch(e){ console.warn("estatística:", e); }
        return t ? lerTexto(t) : null;
      })().finally(() => { estP = null; });
    },
    montar: montarEstat,
    /* mudou a opção nos Ajustes: manda (ou apaga) logo */
    mudou(){ return sincronizar(["_cont"]); }
  };
  const link = {
    codigo: c => CODIGO.test(c || ""),
    /* liga (ou atualiza) o link da lista id; devolve o código */
    async ligar(id){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      const rec = await lerRec(id); if (!rec) throw new Error("lista não encontrada");
      const l = await enviarLink(rec);
      if (l !== rec.link){ rec.link = l; await gravarRec(rec); }
      return l.c;
    },
    /* desliga: apaga o link na nuvem (quem abrir vê "Link desativado") */
    async desligar(id){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      const rec = await lerRec(id); if (!rec || !rec.link) return;
      const {c, n} = rec.link, ops = [l => l.delete(docE(c)), l => l.delete(docC(c))];
      for (let k = 0; k < (n || 0); k++) ops.push(l => l.delete(docC(c, k)));
      ops.push(...await soltarLink(c));
      await emLote(ops);
      rec.link = null; await gravarRec(rec);
    },
    /* só o resumo (1 leitura): para ver se a lista do link mudou desde a cópia */
    async meta(c){
      await carregar(); if (!fb || !usuario || !CODIGO.test(c || "")) return null;
      const m = await fb.fs.getDoc(docC(c)); usar(1, 0);
      return m.exists() ? m.data() : null;
    },
    /* abre o link: {meta, dados} ou null (desativado) */
    async abrir(c){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      if (!CODIGO.test(c)) return null;
      for (let tentativa = 0; tentativa < 2; tentativa++){
        const m = await fb.fs.getDoc(docC(c)); usar(1, 0);
        if (!m.exists()) return null;
        const meta = m.data(), partes = [];
        let ok = true;
        for (let k = 0; k < (meta.n || 1); k++){
          const d = await fb.fs.getDoc(docC(c, k)); usar(1, 0);
          if (!d.exists() || d.data().v !== meta.v){ ok = false; break; }
          partes.push(d.data().t || "");
        }
        if (ok) return {meta, dados: JSON.parse(partes.join("")), meu: meta.dono === usuario.uid};
      }
      throw new Error("Tente de novo");
    }
  };

  /* ---------- listas criadas ou importadas (2026-12-16): ficam no IndexedDB do aparelho e, com conta, também na nuvem,
     para aparecer em todos os aparelhos. O Firestore aceita até 1 MB por documento e as imagens vão dentro da lista: o texto
     da lista vai em pedaços, usuarios/{uid}/listas/{id}~{k}. Índice no documento da conta: listas = {id: {v, n, em}}
     (versão e número de pedaços), lido junto com o resto (voltar ao app continua custando 1 leitura).
     Este aparelho guarda a versão que viu de cada lista (qi-sync:listas) e o que mudou aqui e falta enviar (qi-sync:listasPend). */
  const LS_LVISTO = "qi-sync:listas", LS_LPEND = "qi-sync:listasPend", PEDACO = 700000, POR_LOTE = 6;
  const lerLPend = () => lerJ(LS_LPEND, {});
  function listaMudou(id, apagada){
    if (!id) return;
    const p = lerLPend(); p[id] = {o: apagada ? "x" : "g", t: agora()}; gravarJ(LS_LPEND, p);
    if (aoSujar) aoSujar();
  }
  async function sincListas(uid, U, tudo){
    const imp = window.QI && window.QI.importadas; if (!imp || !imp.ids) return 0;
    const idx = Object.assign({}, U.listas || {}), vt = lerJ(LS_LVISTO, {}), visto = vt[uid] || {}, pend = lerLPend();
    /* listas que outra conta já viu neste aparelho são dela: não sobem para esta conta (trocar de conta no mesmo aparelho) */
    const deOutra = new Set();
    for (const [u, x] of Object.entries(vt)) if (u !== uid) Object.keys(x || {}).forEach(id => { if (!(id in visto) && !(id in idx)) deOutra.add(id); });
    const fila = new Map(Object.entries(pend).filter(([id]) => !deOutra.has(id)));
    const baixar = [];
    let mudou = 0;
    if (tudo){
      const locais = new Set(await imp.ids());
      for (const id of locais){
        if (fila.has(id) || id in idx) continue;
        if (id in visto){ await imp.apagar(id); delete visto[id]; mudou++; }   // apagada em outro aparelho
        else if (deOutra.has(id)){ if (!(id in pend)){ await imp.apagar(id); mudou++; } }   // da outra conta: sai daqui (continua na nuvem dela)
        else fila.set(id, {o: "g", t: 0});                                      // criada antes de entrar na conta
      }
      for (const [id, e] of Object.entries(idx)) if (!fila.has(id) && (e.v !== visto[id] || !locais.has(id))) baixar.push(id);
    }
    if (!fila.size && !baixar.length){ vt[uid] = visto; gravarJ(LS_LVISTO, vt); return mudou; }
    const docL = (id, k) => fb.fs.doc(fb.D, "usuarios", uid, "listas", id + "~" + k);
    const refU = fb.fs.doc(fb.D, "usuarios", uid);
    /* envia: pedaços primeiro, índice por último (quem baixar no meio do envio ainda vê a versão velha inteira) */
    for (const [id, x] of fila){
      const antigo = idx[id], rec = x.o === "g" ? await imp.ler(id) : null;
      let ops = [];
      const enviar = async () => { if (!ops.length) return; const l = fb.fs.writeBatch(fb.D); ops.forEach(f => f(l)); await l.commit(); usar(0, ops.length); ops = []; };
      if (rec){
        if (rec.link) try { const l = await enviarLink(rec); if (l !== rec.link){ rec.link = l; await imp.gravar(rec); } } catch(e){ console.warn("link:", e); }
        /* acentos e outros caracteres fora do ASCII viram \uXXXX: 1 caractere = 1 byte, e cada pedaço cabe no limite de 1 MB */
        const txt = codificar(rec.fonte ? {fonte: rec.fonte, importadaEm: rec.importadaEm, link: rec.link || null, origemLink: rec.origemLink || null} : {prova: rec.prova, importadaEm: rec.importadaEm, link: rec.link || null, origemLink: rec.origemLink || null});
        const n = Math.max(1, Math.ceil(txt.length / PEDACO)), v = novaVersao();
        for (let k = 0; k < n; k++){
          const t = txt.slice(k * PEDACO, (k + 1) * PEDACO);
          ops.push(l => l.set(docL(id, k), {t, v, k}));
          if (ops.length >= POR_LOTE) await enviar();
        }
        for (let k = n; antigo && k < (antigo.n || 0); k++) ops.push(l => l.delete(docL(id, k)));
        const e = {v, n, em: Date.now()};
        ops.push(l => l.set(refU, {listas: {[id]: e}}, {merge: true}));
        await enviar();
        idx[id] = e; visto[id] = v;
      } else if (antigo){
        for (let k = 0; k < (antigo.n || 0); k++) ops.push(l => l.delete(docL(id, k)));
        ops.push(l => l.update(refU, new fb.fs.FieldPath("listas", id), fb.fs.deleteField()));
        await enviar();
        delete idx[id]; delete visto[id];
      } else delete visto[id];
      const agoraP = lerLPend();
      if (agoraP[id] && agoraP[id].t === x.t){ delete agoraP[id]; gravarJ(LS_LPEND, agoraP); }   // mudou de novo durante o envio: fica pendente
    }
    /* baixa as que mudaram em outro aparelho */
    for (const id of baixar){
      const e = idx[id], partes = [];
      for (let k = 0; k < (e.n || 1); k++){ const d = await fb.fs.getDoc(docL(id, k)); usar(1, 0); partes.push(d.exists() ? d.data().t || "" : ""); }
      let dados; try { dados = JSON.parse(partes.join("")); } catch(_){ continue; }   // pedaço de outra versão (envio no meio): tenta na próxima
      let rec;
      if (dados.fonte){ const P = window.QI.deSimples(Object.assign({}, dados.fonte, {id})); rec = {id, prova: P, importadaEm: dados.importadaEm || Date.now(), fonte: Object.assign({}, dados.fonte, {id})}; }
      else if (dados.prova) rec = {id, prova: dados.prova, importadaEm: dados.importadaEm || Date.now()};
      else continue;
      rec.link = dados.link || null;
      if (dados.origemLink) rec.origemLink = dados.origemLink;
      await imp.gravar(rec); visto[id] = e.v; mudou++;
    }
    U.listas = idx;
    vt[uid] = visto; gravarJ(LS_LVISTO, vt);
    if (mudou) try { window.dispatchEvent(new Event("qi-listas")); } catch(_){}
    return mudou;
  }

  /* ---------- de quem são os dados deste aparelho (2026-12-16): respostas, acertos, pastas e listas são da conta.
     qi-sync:dono = conta que usou o aparelho por último. Entrou outra conta: o aparelho é esvaziado antes de sincronizar
     e recebe só o que é dela (uma conta sem nada começa zerada). Sem dono (usado antes de entrar em qualquer conta):
     o que já estava aqui vai para a primeira conta que entrar. */
  const LS_DONO = "qi-sync:dono";
  const recarregar = () => { try { setTimeout(() => window.location.reload(), 50); } catch(_){} };
  async function esvaziarAparelho(){
    const ks = []; for (let i = 0; i < ls.length; i++){ const k = ls.key(i); if (grupoDe(k)) ks.push(k); }
    ks.forEach(k => { try { remOrig.call(ls, k); } catch(_){} });
    gravarMeta({}); sujos = new Set(); gravarPend(); geracao.clear(); gravarJ(LS_LPEND, {}); gravarJ(LS_CPEND, {}); esquecerSocial();
    const imp = window.QI && window.QI.importadas;
    if (imp && imp.ids) for (const id of await imp.ids()) await imp.apagar(id);
    if (window.QI_COPIA) await window.QI_COPIA.esquecer();   /* cópias de segurança guardadas aqui são da conta que saiu */
  }

  let correndo = Promise.resolve();
  /* sincroniza os grupos pedidos (ou, sem argumento, tudo o que mudou); devolve quantos grupos mudaram aqui.
     Índice de mudanças (2026-12-15, para gastar menos leituras): usuarios/{uid}.indice = {grupo: versão}. Cada envio
     de um grupo troca a versão dele no índice, na mesma gravação em lote. Este aparelho guarda a última versão que viu
     (qi-sync:visto); ao voltar para o app, lê só o documento da conta e baixa apenas os grupos com versão diferente.
     Sem índice (conta antiga) ou uma vez por dia, faz a varredura completa, que também refaz o índice. */
  const novaVersao = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const meusGrupos = () => {
    const s = new Set();
    for (let i = 0; i < ls.length; i++){ const g = grupoDe(ls.key(i)); if (g) s.add(g); }
    Object.keys(lerMeta()).forEach(k => { const g = grupoDe(k); if (g) s.add(g); });
    return s;
  };
  function sincronizar(grupos){
    const tarefa = correndo.then(async () => {
      await carregar(); if (!fb || !usuario || apagando) return 0;
      const dono = getOrig.call(ls, LS_DONO);
      let trocou = false;
      if (dono && dono !== usuario.uid){                    // outra conta usava este aparelho: começa do zero
        await esvaziarAparelho(); trocou = true; grupos = undefined;
        for (const k of [LS_VISTO, LS_LVISTO, LS_CHEIA]){ const o = lerJ(k, {}); delete o[usuario.uid]; gravarJ(k, o); }
      }
      if (dono !== usuario.uid) try { setOrig.call(ls, LS_DONO, usuario.uid); } catch(_){}
      const gerIni = new Map(geracao);
      const uid = usuario.uid, U = await lerUsuario(), indice = U.indice || null;
      const vistoTodos = lerJ(LS_VISTO, {}), visto = vistoTodos[uid] || {};
      const cheia = lerJ(LS_CHEIA, {});
      /* varredura completa (lê todos os grupos): sem índice, ou uma vez por semana como garantia (antes: por dia; economia) */
      const completa = !indice || (!grupos && Date.now() - (cheia[uid] || 0) > 7 * 864e5);
      const remotos = new Map();
      let lista;
      if (completa){
        const q = await fb.fs.getDocs(fb.fs.collection(fb.D, "usuarios", uid, "grupos")); usar(Math.max(1, q.size || 0), 0);
        q.forEach(d => { const x = d.data(); remotos.set(d.id, {chaves: x.chaves || [], v: x.v || "e" + (x.em || 0)}); });
        lista = grupos ? [...grupos] : [...new Set([...remotos.keys(), ...meusGrupos()])];
      } else if (grupos) lista = [...grupos];
      else {
        const s = new Set(sujos);
        for (const [g, v] of Object.entries(indice)) if (v !== visto[g]) s.add(g);   // mudou em outro aparelho
        for (const g of meusGrupos()) if (!(g in indice)) s.add(g);                 // nunca subiu
        lista = [...s];
      }
      let mudaram = 0;
      const lote = fb.fs.writeBatch(fb.D), novo = {}, enviados = [];
      for (const g of lista){
        const antes = JSON.stringify(local(g));
        let juntos, mudouNuvem;
        if (completa) ({juntos, mudouNuvem} = juntarGrupo(g, remotos.has(g) ? remotos.get(g).chaves : []));
        else if (g in indice && indice[g] !== visto[g]){                          // a nuvem mudou: baixa e junta
          const d = await fb.fs.getDoc(docGrupo(g)); usar(1, 0);
          ({juntos, mudouNuvem} = juntarGrupo(g, d.exists() ? d.data().chaves || [] : []));
          if (!mudouNuvem) novo[g] = indice[g];
        }
        else if (!(g in indice)) ({juntos, mudouNuvem} = juntarGrupo(g, []));     // a nuvem não tem
        else if (sujos.has(g)){ juntos = local(g); mudouNuvem = true; }           // a nuvem está como na última vez: vale o daqui
        else continue;
        if (mudouNuvem && Object.keys(juntos).length){
          const v = novaVersao();
          lote.set(docGrupo(g), {chaves: paraNuvem(juntos), em: Date.now(), v}); novo[g] = v; enviados.push(g);
        } else if (completa && remotos.has(g)) novo[g] = remotos.get(g).v;
        if (JSON.stringify(local(g)) !== antes) mudaram++;
      }
      const precisaIndice = Object.entries(novo).some(([g, v]) => !indice || indice[g] !== v);
      if (enviados.length || precisaIndice){
        lote.set(fb.fs.doc(fb.D, "usuarios", uid), {indice: novo}, {merge: true});
        await lote.commit(); usar(0, enviados.length + 1);
        U.indice = Object.assign(U.indice || {}, novo);
      }
      for (const g of lista) if ((geracao.get(g) || 0) === (gerIni.get(g) || 0)) limpar(g);   // mudou de novo durante o envio: fica pendente
      if (completa) remotos.forEach((r, g) => { visto[g] = r.v; });
      Object.assign(visto, novo);
      vistoTodos[uid] = visto; gravarJ(LS_VISTO, vistoTodos);
      if (completa && !grupos){ cheia[uid] = Date.now(); gravarJ(LS_CHEIA, cheia); }
      try { mudaram += await sincListas(uid, U, !grupos); } catch(e){ console.warn("listas na nuvem:", e); }
      try { await contarRespostas(U); } catch(e){ console.warn("estatística:", e); }
      guardarU();   /* índice e listas atualizados por este envio */
      if (trocou) recarregar();                             // a tela ainda mostra a conta anterior
      return mudaram;
    });
    correndo = tarefa.catch(() => {});
    return tarefa;
  }

  /* ---------- apagar a conta (2026-12-23): tudo o que a conta gravou na nuvem, o login e os dados deste aparelho.
     Pode ser repetido: se a internet cair no meio, começar de novo termina o que faltou. Devolve true, null (desistiu) ou "login"
     (dados apagados, mas o login do Firebase ficou). Erro "reentrar": o Google pede login recente e a janela não abriu.
     Fica de fora, até o administrador remontar: o cartão em publico/vitrine e os totais sem nome em publico/estat. */
  async function apagarConta(){
    await carregar(); if (!fb || !usuario) throw new Error("sem conta");
    const {fs, auth, D} = fb, u = usuario, uid = u.uid, um = async ref => { const d = await fs.getDoc(ref); usar(1, 0); return d; };
    if (!(Date.now() - Date.parse((u.metadata || {}).lastSignInTime || 0) < 24e4)) try {
      const prov = new auth.GoogleAuthProvider(); prov.setCustomParameters({login_hint: u.email || ""});
      await auth.reauthenticateWithPopup(u, prov);
    } catch(e){
      if (/popup-closed|cancelled-popup/.test(e.code || "")) return null;
      if (/network/.test(e.code || "")) throw e;
      const x = new Error("reentrar"); x.code = "reentrar"; throw x;
    }
    await sincronizar();                       /* traz as listas e as marcas dos outros aparelhos */
    if (!usuario) throw new Error("sem conta");
    apagando = true; clearTimeout(espera); await correndo;
    if (conexao.url()) try { await conexao.chamar("apagar", {}); } catch(_){}   /* cópias no servidor da conexão; se ele não responder, elas vencem sozinhas */
    try {
      /* estrelas e adições nas listas dos outros */
      const imp = window.QI.importadas, alvos = new Set(Object.keys(lerJ(LS_MARCAS, {})));
      Object.keys(lerJ(LS_EST, {})).forEach(k => { if (k.startsWith(uid + ":")) alvos.add(k.slice(uid.length + 1)); });
      for (const id of await imp.ids()){ const x = await imp.ler(id); if (x && x.origemLink) alvos.add(x.origemLink.c); }
      const vit = await lerVitrine(); ((vit && vit.itens) || []).forEach(x => { if (x.dono !== uid) alvos.add(x.c); });
      for (const c of alvos) if (CODIGO.test(c || "")) for (const campo of ["estrelas", "adicoes"]){
        const ref = fs.doc(D, "explorar", c, campo, uid); if (!(await um(ref)).exists()) continue;
        try { await contar(c, campo, -1); } catch(_){ await emLote([b => b.delete(ref)]); }   /* fora do Explorar: sem contador */
      }
      { const d = await um(docMinhasD()); if (d.exists()){ for (const id of Object.keys(d.data().l || {})) await mudarEstD(id, false); await emLote([b => b.delete(docMinhasD())]); } }
      /* links e Explorar */
      const lim = await um(docLim()), cs = lim.exists() ? lim.data().cs || [] : [];
      for (const c of new Set([...cs, ...await linksDaqui()])){
        const m = await um(docC(c)); if (m.exists() && m.data().dono !== uid) continue;
        let n = m.exists() ? m.data().n || 0 : 0; while (n < 100 && (await um(docC(c, n))).exists()) n++;
        const ops = [b => b.delete(docE(c)), b => b.delete(docC(c))];
        for (let k = 0; k < n; k++) ops.push(b => b.delete(docC(c, k)));
        await emLote([...ops, ...await soltarLink(c)]);
      }
      if ((await um(docLim())).exists()) await emLote([b => b.delete(docLim())]);
      /* em nome da conta: contagens, avisos de erro e denúncias */
      const varrer = async (q, ref, por) => { for (;;){
        const r = await fs.getDocs(q), ids = []; usar(Math.max(1, r.size || 0), 0); r.forEach(d => ids.push(d.id));
        if (!ids.length) return; await emLote(ids.map(x => b => b.delete(ref(x))), 20); if (ids.length < por) return; } };
      for (const col of ["contagens", "avisos", "denuncias", "anotacoes"])
        await varrer(fs.query(fs.collection(D, col), fs.where("uid", "==", uid), fs.limit(100)), x => fs.doc(D, col, x), 100);
      await emLote([b => b.delete(fs.doc(D, "planos", uid)), b => b.delete(fs.doc(D, "pedidos", uid)), b => b.delete(fs.doc(D, "fotos", uid))]);
      if ((await um(fs.doc(D, "confiaveis", uid))).exists()) await emLote([b => b.delete(fs.doc(D, "confiaveis", uid))]);
      { const se = await um(docSelos()); if (se.exists() && uid in (se.data().s || {})) await emLote([b => b.set(docSelos(), {s: {[uid]: fs.deleteField()}}, {merge: true})]); }
      /* perfil e @ */
      const p = await perfil.ler();
      if (p){
        const ops = [b => b.delete(fs.doc(D, "perfis", uid))], nome = p.usuario && await um(fs.doc(D, "nomes", p.usuario));
        if (nome && nome.exists() && nome.data().uid === uid) ops.push(b => b.delete(fs.doc(D, "nomes", p.usuario)));
        await emLote(ops);
      }
      /* seguidores, escolhas, resumo público, caixa e envios: só depois do perfil (as regras pedem) */
      await social.apagarConta();
      /* respostas e listas; o documento da conta por último */
      for (const [col, por] of [["grupos", 50], ["listas", 5]])
        await varrer(fs.query(fs.collection(D, "usuarios", uid, col), fs.limit(por)), x => fs.doc(D, "usuarios", uid, col, x), por);
      await emLote([b => b.delete(fs.doc(D, "usuarios", uid))]);
    } catch(e){ apagando = false; throw e; }
    /* este aparelho: só ficam idioma, tema, tela e a senha das provas, se foi digitada aqui */
    trancar(); await esvaziarAparelho();
    if (window.QI.importadas.esquecerIndice) try { await window.QI.importadas.esquecerIndice(); } catch(_){}
    const FICA = new Set(["qi-site:idioma", "qi-site:boasvindas", "qi:tema", "qi:layout", "qi-site:chave"]);
    for (const a of [ls, SS]) if (a){ const ks = []; for (let i = 0; i < a.length; i++) ks.push(a.key(i));
      ks.forEach(k => { if (/^qi[-:]/.test(k) && !FICA.has(k)) remOrig.call(a, k); }); }
    docU = null;
    let fim = true;
    try { await auth.deleteUser(u); } catch(e){ console.warn("login:", e); fim = "login"; try { await auth.signOut(fb.A); } catch(_){} }
    usuario = null; return fim;
  }

  /* depois de mexer: espera 60 s sem mudanças (antes 20 s; economia) e envia tudo de uma vez (quem responde várias questões seguidas faz
     poucos envios); ao sair da página ou trocar de aba, envia na hora */
  /* teto (2026-12-19): com o cronômetro ligado a prova grava a cada 5 s e a espera nunca terminava (só enviava ao sair);
     agora envia no máximo 3 min depois da primeira mudança pendente */
  let espera = null, sujoDesde = 0;
  aoSujar = () => {
    if (!usuario || apagando) return; clearTimeout(espera);
    const agora = Date.now(); if (!sujoDesde) sujoDesde = agora;
    espera = setTimeout(() => { sujoDesde = 0; sincronizar([...sujos]).catch(() => {}); }, Math.max(0, Math.min(60000, sujoDesde + 180000 - agora)));
  };
  /* ao sair: envia na hora. Ao voltar (outra aba, outro app, celular desbloqueado) e quando a internet
     volta: envia e traz, para continuar de onde parou no outro aparelho.
     Ouvido na janela (depois da página): a prova grava o que estava pendente antes de enviar. */
  let saiuEm = 0;
  const trazer = () => { if (!usuario) return; clearTimeout(espera); sujoDesde = 0; esquecerU(); sincronizar().then(n => { if (n) window.dispatchEvent(new Event("qi-nuvem")); }).catch(() => {}); };
  window.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden"){
      saiuEm = Date.now();
      if (usuario && (sujos.size || Object.keys(lerLPend()).length || (contaLigada() && Object.keys(lerJ(LS_CPEND, {})).length))){ clearTimeout(espera); sujoDesde = 0; sincronizar([...sujos]).catch(() => {}); }
    } else if (Date.now() - saiuEm > 3000) trazer();
  });
  window.addEventListener("online", trazer);
  window.addEventListener("pageshow", ev => { if (ev.persisted) trazer(); });

  /* ===== SOCIAL (2026-12-23): seguidores, privacidade do perfil e "mandar lista" =====
     rede/{uid} = {para: {uid: @}, de: {uid: @}, u} (quem eu sigo, quem me segue); social/{uid} = escolhas da conta (só ela lê);
     resumos/{uid} = o que ela escolheu mostrar; caixa/{uid} = {l: {quem: {código: {t, a, em}}}} (listas recebidas);
     envios/{uid} = {ini, n, para, c, em, q: {uid: true}} (limite por dia e quem já recebeu). As regras garantem tudo; aqui só se monta a gravação.
     Gasto: rede e caixa, 1 leitura a cada 30 min no máximo; social, 1 a cada 12 h; resumo, 1 gravação a cada 12 h e só se mudou. */
  const LS_REDE = "qi-sync:rede", LS_SOC = "qi-sync:social", LS_CAIXA = "qi-sync:caixa", LS_ENV = "qi-sync:envios", LS_RES = "qi-sync:resumo", LS_SEGUE = "qi-site:seguindo";
  const MEIA_HORA = 18e5, MEIO_DIA = 12 * 36e5, DIA_ENV = 20, SOC_PAD = {seg: true, num: false, des: false, rev: false, ls: true, so: false};
  const docS = (col, uid) => fb.fs.doc(fb.D, col, uid), negada = negado;
  const erro = c => { const e = new Error(c); e.code = c; return e; };
  const emMs = t => typeof t === "number" ? t : t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : 0;
  const mapa = o => o && typeof o === "object" && !Array.isArray(o) ? o : {};
  /* cache por conta: {uid, lida, d} */
  const doCache = (k, vale) => { const c = lerJ(k, null); return c && usuario && c.uid === usuario.uid && Date.now() - (c.lida || 0) < (vale || Infinity) ? c.d : null; };
  const noCache = (k, d, lida) => gravarJ(k, {uid: usuario.uid, lida: lida || Date.now(), d});
  const mudaCache = (k, f) => { const c = lerJ(k, null); if (c && usuario && c.uid === usuario.uid){ f(c.d); gravarJ(k, c); } };
  function esquecerSocial(){ pararCaixa(); for (const k of [LS_SELOS, LS_ESTD, LS_PLANO, LS_PEDIDO, LS_VER, LS_REDE, LS_SOC, LS_CAIXA, LS_ENV, LS_RES, LS_SEGUE]) try { remOrig.call(ls, k); } catch(_){} }
  /* Recebidas ao vivo (2026-12-24, pedido do Vítor): o Firebase avisa quando a caixa muda, em vez de o app perguntar. 1 leitura ao abrir o app
     e 1 por lista que chega. O pacote completo do Firestore (o resto do app usa o "lite", que não ouve) só é baixado aqui. */
  let ouve = null;   /* {uid, vivo, parar} */
  function pararCaixa(){ const o = ouve; ouve = null; if (o) for (const f of [o.parar, o.parar2]) if (f) try { f(); } catch(_){} }
  function lerCaixa(s){
    const d = {};
    for (const [q, l] of Object.entries(mapa(s && s.l))) for (const [c, i] of Object.entries(mapa(l)))
      if (i && (CODIGO.test(c) || /^d~[a-z0-9-]{3,80}$/.test(c))) (d[q] ||= {})[c] = {t: String(i.t || "").slice(0, 120), a: String(i.a || ""), em: emMs(i.em)};
    return d;
  }
  const comConta = async () => { await carregar(); if (!fb || !usuario || apagando) throw erro("sem conta"); };
  /* documento da própria conta: se as regras negarem (site novo com regras velhas), não pede de novo por 10 min */
  let negouEm = 0;
  async function lerMeuS(col){
    if (Date.now() - negouEm < 6e5) throw erro("permission-denied");
    try { const s = await fb.fs.getDoc(docS(col, usuario.uid)); usar(1, 0); return s.exists() ? s.data() : null; }
    catch(e){ if (negada(e)) negouEm = Date.now(); throw e; }
  }
  /* o meu @ (exigido para seguir e mandar): o do aparelho, se já está na nuvem; senão, 1 leitura */
  async function meuArroba(){
    const eu = lerJ("qi-site:eu", null), u = eu && !eu.pend && eu.usuario || await autorAtual();
    if (!u) throw erro("sem usuario"); return u;
  }
  const uidPorNome = new Map();   /* @ → uid ou null, durante a visita */
  /* de volta ao normal: {seg, num, des, rev, ls, so, bl}; novo = a conta ainda não escolheu nada */
  const normSoc = d => { const r = {bl: mapa(d && d.bl), novo: !d}; for (const k of Object.keys(SOC_PAD)) r[k] = d && typeof d[k] === "boolean" ? d[k] : SOC_PAD[k]; return r; };
  /* resumo público só com o que A deixa; null = nada a mostrar além do padrão */
  function montarResumo(A, D){
    const r = {}, int = x => Math.max(0, Math.round(+x) || 0), pct = x => Math.min(100, int(x));
    if (A.num && D && D.num) r.num = {f: int(D.num.f), ac: pct(D.num.ac)};
    if (A.des && D && D.des) r.des = String(D.des).slice(0, 600);
    if (A.rev && D && D.rev) r.rev = {n: int(D.rev.n), ok: pct(D.rev.ok)};
    if (!A.ls) r.ls = false;
    return Object.keys(r).length ? r : null;
  }
  const opResumo = r => b => r ? b.set(docS("resumos", usuario.uid), Object.assign({em: Date.now()}, r)) : b.delete(docS("resumos", usuario.uid));
  const social = {
    /* quem eu sigo e quem me segue: {para, de} */
    async minha(vale = MEIA_HORA){
      await comConta(); const c = doCache(LS_REDE, vale); if (c) return c;
      const x = await lerMeuS("rede") || {}, d = {para: mapa(x.para), de: mapa(x.de)};
      noCache(LS_REDE, d); return d;
    },
    minhaGuardada: () => doCache(LS_REDE),
    /* de outra pessoa; null = ela deixou privado */
    async deQuem(uid){
      await comConta();
      try { const s = await fb.fs.getDoc(docS("rede", uid)); usar(1, 0); const x = s.exists() ? s.data() : {}; return {para: mapa(x.para), de: mapa(x.de)}; }
      catch(e){ if (negada(e)) return null; throw e; }
    },
    /* seguir (sim) ou deixar de seguir: 2 gravações juntas */
    async seguir(uid, us, sim){
      await comConta(); const eu = usuario.uid, del = fb.fs.deleteField(); if (!uid || uid === eu) throw erro("invalido");
      const meu = sim ? await meuArroba() : "";
      await emLote([b => b.set(docS("rede", eu), {para: {[uid]: sim ? us : del}, u: uid}, {merge: true}),
        b => b.set(docS("rede", uid), Object.assign({de: {[eu]: sim ? meu : del}}, sim ? {} : {u: ""}), {merge: true})]);
      mudaCache(LS_REDE, d => { if (sim) d.para[uid] = us; else delete d.para[uid]; });
    },
    async removerSeguidor(uid){
      await comConta(); const eu = usuario.uid, del = fb.fs.deleteField();
      await emLote([b => b.set(docS("rede", eu), {de: {[uid]: del}, u: uid}, {merge: true}),
        b => b.set(docS("rede", uid), {para: {[eu]: del}, u: ""}, {merge: true})]);
      mudaCache(LS_REDE, d => { delete d.de[uid]; });
    },
    /* antes "Seguir" ficava só no aparelho (lista de @): passa para a nuvem uma vez. Precisa do meu @; o que falhar por falta de
       internet fica para a próxima. 1 ou 2 leituras e 2 gravações por pessoa */
    async migrar(){
      await comConta(); const L = lerJ(LS_SEGUE, null); if (!Array.isArray(L) || !L.length) return 0;
      try { await meuArroba(); } catch(_){ return 0; }
      const R = await social.minha(), falta = []; let n = 0;
      for (const u of L.slice(0, 100)){
        try { const uid = await social.uidDe(u); if (!uid || uid === usuario.uid || R.para[uid]) continue; await social.seguir(uid, u, true); n++; }
        catch(e){ if (!negada(e)) falta.push(u); }
      }
      if (falta.length) gravarJ(LS_SEGUE, falta); else try { remOrig.call(ls, LS_SEGUE); } catch(_){}
      return n;
    },
    /* @ exato → uid ou null: 0 leituras se é autor da vitrine ou já foi procurado; senão 1 (nomes/{@}) */
    async uidDe(u){
      await comConta(); if (!perfil.formato(u || "")) return null;
      if (uidPorNome.has(u)) return uidPorNome.get(u);
      const va = autoresVitrine(); let uid = Object.keys(va).find(d => va[d].usuario === u) || null;
      if (!uid){ const n = await fb.fs.getDoc(fb.fs.doc(fb.D, "nomes", u)); usar(1, 0); uid = n.exists() ? n.data().uid : null; }
      uidPorNome.set(u, uid); return uid;
    },
    /* ---------- privacidade ---------- */
    async ajustes(vale = MEIO_DIA){
      await comConta(); const c = doCache(LS_SOC, vale); if (c) return c;
      const A = normSoc(await lerMeuS("social")); noCache(LS_SOC, A); return A;
    },
    /* muda = {seg|num|des|rev|ls|so: true/false}; D = números de agora. Escolha e resumo mudam na mesma gravação (2) */
    async escolher(muda, D){
      const A = Object.assign({}, await social.ajustes(-1), muda), r = montarResumo(A, D), m = {};
      for (const k of Object.keys(SOC_PAD)) if (k in muda) m[k] = !!muda[k];
      const ops = [b => b.set(docS("social", usuario.uid), m, {merge: true})];
      if (["num", "des", "rev", "ls"].some(k => k in m)) ops.push(opResumo(r));
      await emLote(ops);
      A.novo = false; noCache(LS_SOC, A); noCache(LS_RES, resumo(JSON.stringify(r))); return A;
    },
    /* atualiza o resumo público com os números de agora: no máximo a cada 12 h e só se mudou */
    async publicarResumo(D){
      await comConta(); if (doCache(LS_RES, MEIO_DIA)) return false;
      for (let k = 0; k < 2; k++){
        const A = await social.ajustes(k ? -1 : MEIO_DIA), r = montarResumo(A, D), h = resumo(JSON.stringify(r));
        if (!(A.num || A.des || A.rev) || doCache(LS_RES) === h){ noCache(LS_RES, h); return false; }
        try { await emLote([opResumo(r)]); noCache(LS_RES, h); return true; }
        catch(e){ if (!negada(e) || k) throw e; }   /* a escolha mudou em outro aparelho: relê e refaz */
      }
    },
    async resumo(uid){ await comConta(); const s = await fb.fs.getDoc(docS("resumos", uid)); usar(1, 0); return s.exists() ? s.data() : null; },
    /* bloquear: sai da caixa, dos seguidores e de quem eu sigo; não segue nem manda mais */
    async bloquear(uid, us){
      await comConta(); const eu = usuario.uid, del = fb.fs.deleteField(), R = await social.minha(-1), cx = await social.caixa();
      const ops = [b => b.set(docS("social", eu), {bl: {[uid]: String(us || "").slice(0, 30)}}, {merge: true})], meu = {}, dele = {u: ""};
      if (R.de[uid]){ meu.de = {[uid]: del}; dele.para = {[eu]: del}; }
      if (R.para[uid]){ meu.para = {[uid]: del}; dele.de = {[eu]: del}; }
      if (meu.de || meu.para) ops.push(b => b.set(docS("rede", eu), Object.assign({u: uid}, meu), {merge: true}), b => b.set(docS("rede", uid), dele, {merge: true}));
      if (cx.some(x => x.de === uid)) ops.push(b => b.set(docS("caixa", eu), {l: {[uid]: del}}, {merge: true}));
      await emLote(ops);
      mudaCache(LS_REDE, d => { delete d.de[uid]; delete d.para[uid]; }); mudaCache(LS_SOC, d => { d.bl[uid] = us; d.novo = false; });
      mudaCache(LS_CAIXA, d => { delete d[uid]; });
    },
    async desbloquear(uid){
      await comConta(); await emLote([b => b.set(docS("social", usuario.uid), {bl: {[uid]: fb.fs.deleteField()}}, {merge: true})]);
      mudaCache(LS_SOC, d => { delete d.bl[uid]; });
    },
    /* ---------- mandar e receber listas ----------
       c = código do link, ou "d~<id>" de uma lista do Darcy. 1 ou 2 leituras e 2 gravações. Erros: limite (20 em 24 h), link (desligado),
       sem usuario, negado (bloqueado, só de quem segue, caixa cheia ou 5 sem abrir) */
    async mandar(c, uid, us){
      await comConta(); const eu = usuario.uid, daqui = /^d~[a-z0-9-]{3,80}$/.test(c); if (!uid || uid === eu || !(daqui || CODIGO.test(c))) throw erro("invalido");
      const a = await meuArroba(), m = daqui ? null : await link.meta(c); if (!daqui && !m) throw erro("link");
      const hora = fb.fs.serverTimestamp();
      for (let k = 0; ; k++){
        let E = k ? null : doCache(LS_ENV);
        if (!E){ const s = await fb.fs.getDoc(docS("envios", eu)); usar(1, 0); const x = s.exists() ? s.data() : null; E = {ini: x ? emMs(x.ini) : 0, n: x ? x.n || 0 : 0}; noCache(LS_ENV, E); }
        const novo = Date.now() > E.ini + 864e5 + 5000; if (!novo && E.n >= DIA_ENV) throw erro("limite");
        const n = novo ? 1 : E.n + 1, env = {n, para: uid, c, em: hora, q: {[uid]: true}}; if (novo) env.ini = hora;
        try {
          await emLote([b => b.set(docS("envios", eu), env, {merge: true}),
            b => b.set(docS("caixa", uid), {l: {[eu]: {[c]: {t: daqui ? "" : m.titulo, a, em: hora}}}}, {merge: true})]);
          noCache(LS_ENV, {ini: novo ? Date.now() : E.ini, n}); anotarAtiv("m~" + c.replace("~", ".") + "~" + uid, {t: daqui ? "" : m.titulo, u: us || ""}); return n;
        } catch(e){ if (!negada(e)) throw e; if (k) throw erro("negado"); }   /* pode ser o contador guardado, velho: relê uma vez */
      }
    },
    /* listas recebidas, as mais novas primeiro: [{de, a, c, t, em}] */
    async caixa(vale = MEIA_HORA){
      await comConta(); let d = doCache(LS_CAIXA, vale);
      if (!d) noCache(LS_CAIXA, lerCaixa(await lerMeuS("caixa")));
      return social.caixaGuardada();
    },
    /* chama f([itens novos]) quando a caixa muda; na primeira vez, f([]). Sem conexão: o próprio Firebase religa quando ela volta */
    async ouvirCaixa(f){
      await comConta(); const eu = usuario.uid; if (ouve && ouve.uid === eu) return;
      pararCaixa(); const o = ouve = {uid: eu, vivo: false, parar: null};
      try {
        const v = await import(SDK + "firebase-firestore.js"); if (ouve !== o) return;
        o.parar = v.onSnapshot(v.doc(v.getFirestore(fb.app), "caixa", eu), s => {
          if (ouve !== o || !usuario || usuario.uid !== eu || (s.metadata && s.metadata.fromCache)) return;   /* fromCache: sem conexão, não é a caixa de verdade */
          usar(1, 0); const antes = new Set(social.caixaGuardada().map(x => x.de + x.c + x.em)), jaVivo = o.vivo;
          noCache(LS_CAIXA, lerCaixa(s.exists() ? s.data() : null)); o.vivo = true;
          f(jaVivo ? social.caixaGuardada().filter(x => !antes.has(x.de + x.c + x.em)) : []);
        }, () => { if (ouve === o) pararCaixa(); });
        /* o plano também chega na hora: dar ou tirar o premium vale com o app aberto (1 leitura ao abrir) */
        o.parar2 = v.onSnapshot(v.doc(v.getFirestore(fb.app), "planos", eu), s => {
          if (ouve !== o || !usuario || usuario.uid !== eu || (s.metadata && s.metadata.fromCache)) return; usar(1, 0); guardarPlano(s.exists() ? s.data() : null);
        }, () => {});
      } catch(e){ if (ouve === o) ouve = null; throw e; }
    },
    pararCaixa, caixaViva: () => !!(ouve && ouve.vivo),
    caixaGuardada(){ const d = doCache(LS_CAIXA) || {}, r = []; for (const q in d) for (const c in d[q]) r.push(Object.assign({de: q, c}, d[q][c])); return r.sort((a, b) => b.em - a.em); },
    async apagarItem(de, c){
      await comConta(); const d = doCache(LS_CAIXA) || {}, so = Object.keys(d[de] || {}).every(x => x === c), del = fb.fs.deleteField();
      await emLote([b => b.set(docS("caixa", usuario.uid), {l: {[de]: so ? del : {[c]: del}}}, {merge: true})]);
      mudaCache(LS_CAIXA, x => { if (x[de]) delete x[de][c]; if (so) delete x[de]; });
    },
    /* parte do apagarConta de cima: tira a pessoa dos dois lados de cada relação (2 gravações por pessoa) e o que ela mandou das caixas
       dos outros (1 por pessoa), e apaga rede, social, resumos, caixa e envios. Pode ser repetido se cair no meio: rede e envios, que dizem
       onde procurar, saem no fim. Chamar DEPOIS de apagar perfis/{uid}: antes disso as regras seguram envios/ e as caixas.
       Fica, onde só a outra pessoa lê: o @ nos bloqueados de quem a bloqueou e o código da conta (sem @) em envios/ de quem
       mandou algo a ela; em rede/ de quem mexeu por último com ela e já não a segue, também só o código */
    async apagarConta(){
      await carregar(); if (!fb || !usuario) throw erro("sem conta");
      const eu = usuario.uid, del = fb.fs.deleteField(), ler = async col => { const s = await fb.fs.getDoc(docS(col, eu)); usar(1, 0); return s.exists() ? s.data() : {}; };
      const x = await ler("rede"), R = {para: mapa(x.para), de: mapa(x.de)}, E = mapa((await ler("envios")).q);
      for (const k of Object.keys(E))
        try { await emLote([b => b.set(docS("caixa", k), {l: {[eu]: del}}, {merge: true})]); } catch(e){ if (!negada(e)) throw e; }   /* negada = a caixa não existe mais */
      for (const k of new Set([...Object.keys(R.para), ...Object.keys(R.de)])){
        const meu = {u: k}, dele = {u: ""}; if (k in R.para){ meu.para = {[k]: del}; dele.de = {[eu]: del}; } if (k in R.de){ meu.de = {[k]: del}; dele.para = {[eu]: del}; }
        await emLote([b => b.set(docS("rede", eu), meu, {merge: true}), b => b.set(docS("rede", k), dele, {merge: true})]);
      }
      await emLote(["resumos", "social", "rede", "caixa", "envios"].map(x => b => b.delete(docS(x, eu))));
      esquecerSocial();
    }
  };
  /* ===== fim do SOCIAL ===== */

  /* ---------- conexão externa (2026-12-28): o servidor em conexao/ confere o login da pessoa a cada chamada; ele não entra na conta ---------- */
  const conexao = {
    url: () => { const u = String((window.DARCY_CONEXAO || {}).url || ""); return /^https:\/\/[a-z0-9.-]+$|^http:\/\/localhost:\d+$/.test(u) ? u : ""; },
    pode: () => !!(conexao.url() && window.QI_NUVEM.usuario() && (window.DARCY_CONEXAO.todos || explorar.admin())),
    async chamar(rota, corpo){
      const u = window.QI_NUVEM.usuario(); if (!u || !conexao.url()) throw new Error("sem conta");
      const r = await fetch(conexao.url() + "/app/" + rota, {method: corpo === undefined ? "GET" : "POST", credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20000),
        headers: {Authorization: "Bearer " + await u.getIdToken(), ...(corpo === undefined ? {} : {"Content-Type": "application/json"})}, ...(corpo === undefined ? {} : {body: JSON.stringify(corpo)})});
      const j = await r.json().catch(() => null);
      if (!r.ok) throw Object.assign(new Error((j && j.erro) || "Sem conexão"), {status: r.status});
      return j;
    }
  };
  window.QI_NUVEM = {
    configurada: !!CFG,
    carregar, entrar, sair, sincronizar, trocarChave, perfil, listaMudou, link, avisos, explorar, estat, social,
    usuario: () => usuario, apagarConta, conexao,
    atividade, selos, estrelasD, premium, anotacoes,
    barrado: () => motivo,   /* "convidado", "apagada" ou null */
    chaveDaConta: () => getOrig.call(ls, LS_CHV) !== null,
    uso: () => { const u = lerJ(LS_USO, null); return u && u.d === new Date().toLocaleDateString("sv") ? u : {l: 0, g: 0}; },
    aoMudarUsuario: f => { ouvintes.add(f); return () => ouvintes.delete(f); },
    _fundir: fundir, _grupoDe: grupoDe, _juntar: (g, rem) => { const r = juntarGrupo(g, rem); return r.mudouNuvem ? paraNuvem(r.juntos) : rem; }   // para testes
  };
})();
