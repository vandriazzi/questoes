/* Darcy — login com Google e sincronização dos resultados entre aparelhos (Firebase).
   - Sem configuração (nuvem-config.js com null), nada vai para a nuvem; o site funciona igual.
   - O que sincroniza: os resultados de cada prova (localStorage "qi:<id>" e "qi:<id>:…") e as pastas,
     nomes e recentes (qi-site:org, qi-site:recentes). Preferências do aparelho (tema, layout, paleta…) e a ordem embaralhada das questões e
     alternativas ficam só no aparelho.
   - Como junta: cada gravação no localStorage é anotada com a hora, item por item (registro em
     "qi-sync:meta"). Ao sincronizar, para cada item vale a versão mais recente, deste aparelho ou da
     nuvem; o que foi apagado também conta (fica a hora em que foi apagado). Assim, responder questões
     diferentes no celular e no notebook, mesmo sem internet, não faz um apagar o outro.
   - Na nuvem: usuarios/{uid} guarda a chave das provas (só a sua conta lê, pelas regras do Firestore);
     usuarios/{uid}/grupos/{id da prova ou "_org"} guarda os resultados; usuarios/{uid}/listas, as listas criadas ou importadas. */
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
      fb = {auth, fs, A: auth.getAuth(a), D: fs.getFirestore(a)};
      fb.A.languageCode = "pt";
      await new Promise(ok => { let primeiro = true; auth.onAuthStateChanged(fb.A, u => { usuario = u; avisar(); if (primeiro){ primeiro = false; ok(); } }); });
      return fb;
    })().catch(e => { prontoP = null; throw e; });
  }
  const docGrupo = g => fb.fs.doc(fb.D, "usuarios", usuario.uid, "grupos", g);

  async function entrar(){
    await carregar(); if (!fb) throw new Error("A nuvem ainda não foi configurada.");
    const prov = new fb.auth.GoogleAuthProvider();
    prov.setCustomParameters({prompt: "select_account"});
    try { await fb.auth.signInWithPopup(fb.A, prov); }
    catch(e){
      if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(e.code || "")) return fb.auth.signInWithRedirect(fb.A, prov);
      if (/popup-closed|cancelled-popup/.test(e.code || "")) return null;
      throw e;
    }
    return usuario;
  }
  /* sair: envia o que falta e, se deu certo, tira os dados da conta deste aparelho (respostas, pastas e listas são da conta) */
  async function sair(){
    await carregar(); if (!fb) return;
    let enviou = false;
    contaJa = true;
    if (usuario) try { await sincronizar(); enviou = !sujos.size && !Object.keys(lerJ(LS_LPEND, {})).length; } catch(e){}
    contaJa = false; await fb.auth.signOut(fb.A);
    if (enviou){ await esvaziarAparelho(); try { remOrig.call(ls, LS_DONO); } catch(_){} recarregar(); }
  }

  /* chave das provas: sobe a deste aparelho; num aparelho novo, desce a da conta */
  async function trocarChave(){
    if (!usuario) return false;
    const ref = fb.fs.doc(fb.D, "usuarios", usuario.uid);
    const U = await lerUsuario();
    const naNuvem = U.chave || null, aqui = QI.chaveTexto();
    if (aqui && (await QI.chaveValida())){
      if (naNuvem !== aqui){ await fb.fs.setDoc(ref, {chave: aqui}, {merge: true}); usar(0, 1); U.chave = aqui; guardarU(); }
      return false;
    }
    return naNuvem ? QI.usarChave(naNuvem) : false;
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
  async function lerUsuario(){
    if (docU && docU.uid === usuario.uid && Date.now() - docU.em < 5000) return docU.dados;
    if (!docU && SS) try { const c = JSON.parse(SS.getItem(SS_U) || "null"); if (c && c.uid === usuario.uid && Date.now() - c.em < U_VALE){ docU = c; return c.dados; } } catch(_){}
    const s = await fb.fs.getDoc(fb.fs.doc(fb.D, "usuarios", usuario.uid)); usar(1, 0);
    docU = {uid: usuario.uid, em: Date.now(), dados: s.exists() ? s.data() : {}};
    guardarU();
    return docU.dados;
  }

  /* ---------- perfil público (como no Instagram): perfis/{uid} = {usuario, nome, bio, foto, em};
     nomes/{usuario} = {uid} reserva o @ (único; as regras só deixam criar se estiver livre). O e-mail nunca vai para o perfil. */
  const USUARIO = /^[a-z0-9._]{3,30}$/;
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
      const refP = fb.fs.doc(fb.D, "perfis", uid);
      /* mesmo @: grava por cima mantendo a hora da última troca (usuarioEm) */
      if ((dados.usuario || "") === (antigo || "")) return fb.fs.setDoc(refP, dados, {merge: true});
      /* trocar o @ (2026-12-16): no máximo uma vez a cada 15 dias; as regras do Firestore conferem pela hora do servidor */
      return fb.fs.runTransaction(fb.D, async tx => {
        const a = await tx.get(refP), ant = a.exists() ? a.data() : {};
        const em = ant.usuarioEm && ant.usuarioEm.toMillis ? ant.usuarioEm.toMillis() : 0;
        if (ant.usuario && em && Date.now() - em < 15 * 864e5){ const e = new Error("cedo"); e.code = "cedo"; e.libera = em + 15 * 864e5; throw e; }
        dados.usuarioEm = fb.fs.serverTimestamp();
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
  async function emLote(ops){
    for (let i = 0; i < ops.length; i += POR_LOTE){
      const l = fb.fs.writeBatch(fb.D), parte = ops.slice(i, i + POR_LOTE); parte.forEach(f => f(l)); await l.commit(); usar(0, parte.length);
    }
  }
  async function enviarLink(rec){
    const uid = usuario.uid, ant = rec.link || {};
    const txt = codificar(rec.fonte ? {fonte: rec.fonte} : {prova: rec.prova}), h = resumo(txt);
    if (ant.c && ant.h === h) return rec.link;
    const c = ant.c || novoCodigo(), v = novaVersao(), n = Math.max(1, Math.ceil(txt.length / PEDACO)), ops = [];
    for (let k = 0; k < n; k++){ const t = txt.slice(k * PEDACO, (k + 1) * PEDACO); ops.push(l => l.set(docC(c, k), {t, v, k, dono: uid})); }
    for (let k = n; k < (ant.n || 0); k++) ops.push(l => l.delete(docC(c, k)));
    const autor = await autorAtual();
    /* publicada no Explorar: volta para a fila ANTES do conteúdo novo (as regras negam mudar o conteúdo de uma lista aprovada,
       a não ser de autor de confiança); merge mantém estrelas e adições */
    if (ant.pub){ const direto = await souConfiavel(); await emLote([l => l.set(docE(c), metaExp(rec, autor, direto), {merge: true})]); }
    /* o documento principal vai por último, sozinho: quem abrir no meio do envio ainda vê a versão velha inteira */
    await emLote(ops);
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
  const MOTIVOS = ["gabarito", "improprio", "autoral", "outro"];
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
  function metaExp(rec, autor, direto){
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
    return {dono: usuario.uid, titulo: s(P.titulo, 120), autor: s(autor, 30), n: qs.length, area: s(area[0], 40),
      disciplina: s((P.disciplina || {}).nome, 40), banca: s(P.banca, 40), idioma: ["pt", "en", "es"].includes(P.idioma) ? P.idioma : "pt",
      fin: (QI.FINALIDADES || []).includes(P.finalidade) ? P.finalidade : "", assuntos, bancas: maisVistos(cB).slice(0, 8), anos: maisVistos(cAno).slice(0, 10),
      em: Date.now(), status: direto ? "ok" : "fila"};
  }
  const emLista = (docs, chave) => { const r = []; docs.forEach(d => r.push(Object.assign(d.data(), {[chave]: d.id}))); return r; };
  /* vitrine do Explorar (economia): publico/vitrine = {em, itens: [cartões aprovados], autores: {uid: {usuario, nome, foto de 64 px}}}.
     Montada só pelo administrador (ao aprovar, recusar ou confiar, e ao abrir o Explorar com ela velha); os outros leem 1 documento,
     guardado no aparelho por 1 h (qi-sync:vitrine). Sem vitrine (ainda não montada ou sem permissão), cai na consulta antiga. */
  const LS_VIT = "qi-sync:vitrine", LS_VITSUJA = "qi-sync:vitSuja", VIT_VALE = 36e5, VIT_VELHA = 6 * 36e5;
  const CAMPOS_VIT = ["c", "dono", "titulo", "autor", "n", "area", "disciplina", "banca", "idioma", "em", "estrelas", "adicoes", "fin", "assuntos", "bancas", "anos"];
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
  async function montarVitrine(){
    const q = fb.fs.query(fb.fs.collection(fb.D, "explorar"), fb.fs.where("status", "==", "ok"), fb.fs.limit(300));
    const r = await fb.fs.getDocs(q); usar(Math.max(1, r.size || 0), 0);
    const itens = emLista(r, "c").map(x => CAMPOS_VIT.reduce((o, k) => (x[k] !== undefined && (o[k] = x[k]), o), {}));
    const antes = (lerJ(LS_VIT, null) || {}).d || {}, autores = {};
    for (const uid of [...new Set(itens.map(x => x.dono))].slice(0, 60)){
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
    confiavel: async () => { await carregar(); return fb ? souConfiavel() : false; },
    /* administrador: ver e mudar se alguém é autor de confiança */
    async ehConfiavel(uid){
      await carregar(); if (!fb || !usuario || !uid) return false;
      const d = await fb.fs.getDoc(fb.fs.doc(fb.D, "confiaveis", uid)); usar(1, 0); return d.exists();
    },
    async confiar(uid, sim){
      await carregar(); if (!fb || !usuario || !uid) throw new Error("sem conta");
      const ref = fb.fs.doc(fb.D, "confiaveis", uid);
      await emLote([b => sim ? b.set(ref, {em: Date.now()}) : b.delete(ref)]);
      vitrineSuja();
    },
    /* manda a lista id para a fila (liga o link, se ainda não tiver) */
    async publicar(id){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      const imp = window.QI.importadas, rec = await imp.ler(id); if (!rec) throw new Error("lista não encontrada");
      if (rec.origemLink) throw new Error("lista de outra pessoa");
      const l = await enviarLink(rec), autor = await autorAtual();
      const direto = await souConfiavel();
      await emLote([b => b.set(docE(l.c), metaExp(rec, autor, direto), {merge: true})]);
      rec.link = Object.assign({}, l, {pub: true}); await imp.gravar(rec); listaMudou(id);
      return l.c;
    },
    /* tira do Explorar (o link continua) */
    async retirar(id){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      const imp = window.QI.importadas, rec = await imp.ler(id); if (!rec || !rec.link) return;
      await emLote([b => b.delete(docE(rec.link.c))]);
      const l = Object.assign({}, rec.link); delete l.pub; rec.link = l; await imp.gravar(rec); listaMudou(id);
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
    async decidir(c, status){
      await carregar(); if (!explorar.admin() || !["ok", "nao"].includes(status)) throw new Error("sem permissão");
      await emLote([b => b.update(docE(c), {status})]);
      vitrineSuja();
    },
    async denunciar(c, motivo){
      await carregar(); if (!fb || !usuario || !CODIGO.test(c || "") || !MOTIVOS.includes(motivo)) throw new Error("denúncia inválida");
      /* uma por conta por lista (id = código_uid); denunciar de novo a mesma é negado pelas regras e conta como já enviada */
      try { await emLote([b => b.set(fb.fs.doc(fb.D, "denuncias", c + "_" + usuario.uid), {c, uid: usuario.uid, motivo, em: Date.now()})]); }
      catch(e){ if (!/permission/i.test(e.code || e.message || "")) throw e; }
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
      await carregar(); if (!fb || !usuario || !CODIGO.test(c || "")) return null;
      /* economia: lista que está na vitrine guardada: o total vem dela e a sua estrela fica guardada no aparelho (0 ou 1 leitura) */
      const v = vitrineGuardada(), it = v && Array.isArray(v.itens) && v.itens.find(x => x.c === c);
      if (it){
        const g = lerJ(LS_EST, {}), mk = usuario.uid + ":" + c, x = g[mk], meu = it.dono === usuario.uid;
        if (x && x.em >= (v.em || 0)) return {tem: x.tem, n: x.n, meu};
        if (meu) return {tem: false, n: it.estrelas || 0, meu};
        const e = await fb.fs.getDoc(fb.fs.doc(fb.D, "explorar", c, "estrelas", usuario.uid)); usar(1, 0);
        const r = {tem: e.exists(), n: Math.max(it.estrelas || 0, e.exists() ? 1 : 0), meu};
        g[mk] = {tem: r.tem, n: r.n, em: Date.now()}; gravarJ(LS_EST, g);
        return r;
      }
      let m; try { m = await fb.fs.getDoc(docE(c)); } catch(_){ return null; } usar(1, 0);
      if (!m.exists() || m.data().status !== "ok") return null;
      const e = await fb.fs.getDoc(fb.fs.doc(fb.D, "explorar", c, "estrelas", usuario.uid)); usar(1, 0);
      return {tem: e.exists(), n: m.data().estrelas || 0, meu: m.data().dono === usuario.uid};
    },
    /* dá (dar = true) ou tira a estrela; devolve o novo total. Se outra pessoa mexeu ao mesmo tempo, relê e tenta de novo */
    async estrelar(c, dar){
      await carregar(); if (!fb || !usuario || !CODIGO.test(c || "")) throw new Error("sem conta");
      const n = await contar(c, "estrelas", dar ? 1 : -1);
      const g = lerJ(LS_EST, {}); g[usuario.uid + ":" + c] = {tem: !!dar, n, em: Date.now()}; gravarJ(LS_EST, g);
      return n;
    },
    /* "quantos adicionaram": cada conta conta uma vez (explorar/{c}/adicoes/{uid}); só para listas aprovadas. Sem erro se já contou */
    async adicionei(c){
      try {
        await carregar(); if (!fb || !usuario || !CODIGO.test(c || "")) return;
        const ja = await fb.fs.getDoc(fb.fs.doc(fb.D, "explorar", c, "adicoes", usuario.uid)); usar(1, 0);
        if (!ja.exists()) await contar(c, "adicoes", 1);
      } catch(_){}
    }
  };
  async function contar(c, campo, d){
    const ref = fb.fs.doc(fb.D, "explorar", c, campo, usuario.uid);
    for (let tentativa = 0; ; tentativa++){
      const m = await fb.fs.getDoc(docE(c)); usar(1, 0);
      if (!m.exists() || m.data().status !== "ok") throw new Error("lista fora do Explorar");
      const n = (m.data()[campo] || 0) + d;
      try { await emLote([b => d > 0 ? b.set(ref, {em: Date.now()}) : b.delete(ref), b => b.update(docE(c), {[campo]: n})]); return n; }
      catch(e){ if (tentativa >= 2) throw e; }
    }
  }
  /* avisos de erro numa questão (2026-12-23): avisos/{lista~questão_uid} = {l, q, n, t, tipo, txt, uid, em}. Um por conta por questão;
     só o administrador lê e apaga (ao resolver). 1 gravação por aviso */
  const TIPOS_AV = ["gabarito", "texto", "imagem", "comentario"];
  const avisos = {
    async mandar({l, q, n, t, tipo, txt}){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      if (!TIPOS_AV.includes(tipo)) throw new Error("aviso inválido");
      const ref = fb.fs.doc(fb.D, "avisos", l + "~" + q + "_" + usuario.uid);
      try { await emLote([b => b.set(ref, {l, q, n: Math.max(0, Math.round(+n) || 0), t: String(t || "").slice(0, 120), tipo, txt: String(txt || "").trim().slice(0, 200), uid: usuario.uid, em: Date.now()})]); return "ok"; }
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
      const imp = window.QI.importadas, rec = await imp.ler(id); if (!rec) throw new Error("lista não encontrada");
      const l = await enviarLink(rec);
      if (l !== rec.link){ rec.link = l; await imp.gravar(rec); listaMudou(id); }
      return l.c;
    },
    /* desliga: apaga o link na nuvem (quem abrir vê "Link desativado") */
    async desligar(id){
      await carregar(); if (!fb || !usuario) throw new Error("sem conta");
      const imp = window.QI.importadas, rec = await imp.ler(id); if (!rec || !rec.link) return;
      const {c, n} = rec.link, ops = [l => l.delete(docE(c)), l => l.delete(docC(c))];
      for (let k = 0; k < (n || 0); k++) ops.push(l => l.delete(docC(c, k)));
      await emLote(ops);
      rec.link = null; await imp.gravar(rec); listaMudou(id);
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
    gravarMeta({}); sujos = new Set(); gravarPend(); geracao.clear(); gravarJ(LS_LPEND, {}); gravarJ(LS_CPEND, {});
    const imp = window.QI && window.QI.importadas;
    if (imp && imp.ids) for (const id of await imp.ids()) await imp.apagar(id);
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
      await carregar(); if (!fb || !usuario) return 0;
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

  /* depois de mexer: espera 60 s sem mudanças (antes 20 s; economia) e envia tudo de uma vez (quem responde várias questões seguidas faz
     poucos envios); ao sair da página ou trocar de aba, envia na hora */
  /* teto (2026-12-19): com o cronômetro ligado a prova grava a cada 5 s e a espera nunca terminava (só enviava ao sair);
     agora envia no máximo 3 min depois da primeira mudança pendente */
  let espera = null, sujoDesde = 0;
  aoSujar = () => {
    if (!usuario) return; clearTimeout(espera);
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

  window.QI_NUVEM = {
    configurada: !!CFG,
    carregar, entrar, sair, sincronizar, trocarChave, perfil, listaMudou, link, avisos, explorar, estat,
    usuario: () => usuario,
    uso: () => { const u = lerJ(LS_USO, null); return u && u.d === new Date().toLocaleDateString("sv") ? u : {l: 0, g: 0}; },
    aoMudarUsuario: f => { ouvintes.add(f); return () => ouvintes.delete(f); },
    _fundir: fundir, _grupoDe: grupoDe, _juntar: (g, rem) => { const r = juntarGrupo(g, rem); return r.mudouNuvem ? paraNuvem(r.juntos) : rem; }   // para testes
  };
})();
