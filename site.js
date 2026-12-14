/* Darcy — funções comuns do site (lista e página da prova).
   - Provas publicadas: vêm trancadas (AES-GCM) em provas/*.bin; o catálogo também (catalogo.bin).
     A senha vira uma chave (PBKDF2) uma vez por aparelho; a chave fica salva aqui, a senha não.
   - Provas importadas: ficam só neste aparelho (IndexedDB), sem tranca.
   - Resultados: os mesmos do motor (localStorage "qi:<id>" e "qi:<id>:…").
   - Pastas e nomes que você dá às provas: localStorage "qi-site:org", num objeto plano
     ("p:<pasta>" → {nome, pai}, "o:<prova>" → pasta, "n:<prova>" → nome), para a sincronização juntar item a item. */
(function(){
  "use strict";
  const LS_CHAVE = "qi-site:chave", LS_OCULTAS = "qi-site:ocultas", LS_RECENTES = "qi-site:recentes", LS_ORG = "qi-site:org";
  const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const paraB64 = u => { let s = ""; u.forEach(b => s += String.fromCharCode(b)); return btoa(s); };
  const lsLer = (k, padrao) => { try { const v = localStorage.getItem(k); return v === null ? padrao : JSON.parse(v); } catch(e){ return padrao; } };
  const lsGravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };

  /* ---------- tranca ---------- */
  let cofre = null;
  async function lerCofre(){
    if (!cofre){
      const r = await fetch("cofre.json");
      if (!r.ok) throw new Error("Sem conexão");
      cofre = await r.json();
    }
    return cofre;
  }
  const chaveDe = bytes => crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["decrypt"]);
  async function abrir(buf, chave){
    const u = new Uint8Array(buf);
    return crypto.subtle.decrypt({name:"AES-GCM", iv:u.slice(0, 12)}, chave, u.slice(12));
  }
  async function descomprimir(buf){
    const fluxo = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(fluxo).text();
  }
  async function testa(chave){
    const c = await lerCofre();
    try { return new TextDecoder().decode(await abrir(deB64(c.verifica), chave)) === "qi-ok"; } catch(e){ return false; }
  }
  /* chave salva neste aparelho, se ainda servir (a senha pode ter mudado) */
  async function chaveValida(){
    let s = null; try { s = localStorage.getItem(LS_CHAVE); } catch(e){}
    if (!s) return null;
    const k = await chaveDe(deB64(s));
    return (await testa(k)) ? k : null;
  }
  async function entrar(senha){
    const c = await lerCofre();
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(senha), "PBKDF2", false, ["deriveBits"]);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2", hash:"SHA-256", salt:deB64(c.sal), iterations:c.iteracoes}, base, 256));
    if (!(await testa(await chaveDe(bits)))) return false;
    try { localStorage.setItem(LS_CHAVE, paraB64(bits)); } catch(e){}
    return true;
  }
  function esquecerSenha(){ try { localStorage.removeItem(LS_CHAVE); } catch(e){} }
  /* a chave em texto (base64), para guardar na sua conta; e o caminho de volta, conferindo antes */
  function chaveTexto(){ try { return localStorage.getItem(LS_CHAVE); } catch(e){ return null; } }
  async function usarChave(b64){
    try { if (!(await testa(await chaveDe(deB64(b64))))) return false; } catch(e){ return false; }
    try { localStorage.setItem(LS_CHAVE, b64); } catch(e){}
    return true;
  }
  async function lerBin(arquivo, chave){
    const r = await fetch(arquivo);
    if (!r.ok) throw new Error("Sem conexão");
    return descomprimir(await abrir(await r.arrayBuffer(), chave));
  }
  async function catalogo(chave){ return JSON.parse(await lerBin("catalogo.bin", chave)); }

  /* ---------- provas importadas (IndexedDB) ---------- */
  let dbP = null;
  function db(){
    return dbP ||= new Promise((ok, erro) => {
      const r = indexedDB.open("qi-site", 2);
      r.onupgradeneeded = () => { const d = r.result;
        if (!d.objectStoreNames.contains("provas")) d.createObjectStore("provas", {keyPath:"id"});
        if (!d.objectStoreNames.contains("indice")) d.createObjectStore("indice", {keyPath:"id"}); };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
    });
  }
  async function tx(modo, fn, loja = "provas"){
    const d = await db();
    return new Promise((ok, erro) => {
      const t = d.transaction(loja, modo), r = fn(t.objectStore(loja));
      t.oncomplete = () => ok(r ? r.result : undefined);
      t.onerror = () => erro(t.error);
    });
  }
  const importadas = {
    listar: () => tx("readonly", s => s.getAll()),
    ler: id => tx("readonly", s => s.get(id)),
    gravar: reg => tx("readwrite", s => s.put(reg)),
    apagar: id => tx("readwrite", s => s.delete(id))
  };
  /* confere o mínimo para o motor abrir; devolve o texto do problema ou "" */
  function validar(P){
    if (!P || typeof P !== "object" || Array.isArray(P)) return "o arquivo não tem uma prova";
    if (!P.id || typeof P.id !== "string") return "falta o \"id\" da prova";
    if (!P.titulo) return "falta o \"titulo\"";
    if (!Array.isArray(P.questoes) || !P.questoes.length) return "não há questões";
    for (const q of P.questoes){
      if (!q || !q.id || !Array.isArray(q.itens) || !q.itens.length) return `a questão ${q && q.id || "?"} está incompleta`;
      for (const it of q.itens){
        if (!it.id) return `um item da questão ${q.id} está sem "id"`;
        if (it.tipo === "objetiva" && !(it.alternativas || []).some(a => a.id === it.correta)) return `o gabarito do item ${it.id} não é uma das alternativas`;
      }
    }
    return "";
  }

  /* ---------- resultados, ocultas e recentes ---------- */
  const itensDe = P => P.questoes.flatMap(q => q.itens.map(i => i.id));
  function progresso(id, itens){
    const S = lsLer("qi:" + id, {}) || {};
    let feitos = 0, pontos = 0;
    for (const i of itens){
      const st = S[i] && S[i].status;
      if (st){ feitos++; pontos += st === "certa" ? 1 : st === "parcial" ? .5 : 0; }
    }
    return {feitos, total: itens.length, acerto: feitos ? pontos / feitos : null};
  }
  function apagarResultados(id){
    const k = "qi:" + id, apagar = [];
    try {
      for (let i = 0; i < localStorage.length; i++){ const c = localStorage.key(i); if (c === k || c.startsWith(k + ":")) apagar.push(c); }
      apagar.forEach(c => localStorage.removeItem(c));
    } catch(e){}
  }
  const ocultas = {
    lista: () => lsLer(LS_OCULTAS, []),
    ocultar: id => lsGravar(LS_OCULTAS, [...new Set([...ocultas.lista(), id])]),
    mostrar: id => lsGravar(LS_OCULTAS, ocultas.lista().filter(x => x !== id))
  };
  /* recentes: {id: hora da última abertura}; valem 3 dias (o foco fica no que está em uso).
     Objeto, e não lista, para a sincronização juntar prova a prova. Formato antigo (lista) vira objeto. */
  const PRAZO_RECENTE = 3 * 24 * 60 * 60 * 1000;
  const lerRec = () => {
    const v = lsLer(LS_RECENTES, {});
    if (Array.isArray(v)){ const agora = Date.now(), o = {}; v.forEach((id, i) => o[id] = agora - i); lsGravar(LS_RECENTES, o); return o; }
    return v && typeof v === "object" ? v : {};
  };
  const recentes = {
    lista: () => { const o = lerRec(), limite = Date.now() - PRAZO_RECENTE;
      return Object.keys(o).filter(id => +o[id] > limite).sort((a, b) => o[b] - o[a]); },
    marcar: id => { const o = lerRec(), limite = Date.now() - PRAZO_RECENTE;
      for (const k of Object.keys(o)) if (+o[k] <= limite) delete o[k];   /* limpa os vencidos */
      o[id] = Date.now(); lsGravar(LS_RECENTES, o); },
    tirar: id => { const o = lerRec(); delete o[id]; lsGravar(LS_RECENTES, o); }
  };

  /* ---------- pastas e nomes ---------- */
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const org = {
    ler: () => { const o = lsLer(LS_ORG, {}); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; },
    mudar(fn){ const o = org.ler(); fn(o); lsGravar(LS_ORG, o); },
    /* pastas válidas; pai que sumiu ou que forma um ciclo vira "sem pai" */
    pastas(){
      const o = org.ler(), m = new Map();
      for (const k in o) if (k.startsWith("p:") && o[k] && o[k].nome) m.set(k.slice(2), {id: k.slice(2), nome: String(o[k].nome), pai: o[k].pai || null, cor: o[k].cor || ""});
      for (const p of m.values()){
        const vistos = new Set([p.id]); let q = p.pai;
        while (q){ if (!m.has(q) || vistos.has(q)){ p.pai = null; break; } vistos.add(q); q = m.get(q).pai; }
      }
      return [...m.values()];
    },
    pastaDe(id){ const o = org.ler(), p = o["o:" + id]; return p && o["p:" + p] && o["p:" + p].nome ? p : null; },
    nome: (id, padrao) => org.ler()["n:" + id] || padrao,
    renomear: (id, nome) => org.mudar(o => { if (nome) o["n:" + id] = nome; else delete o["n:" + id]; }),
    mover: (id, pasta) => org.mudar(o => { if (pasta) o["o:" + id] = pasta; else delete o["o:" + id]; }),
    criarPasta(nome, pai){ const id = novoId(); org.mudar(o => o["p:" + id] = {nome, pai: pai || null}); return id; },
    renomearPasta: (id, nome) => org.mudar(o => { if (o["p:" + id]) o["p:" + id] = Object.assign({}, o["p:" + id], {nome}); }),
    corPasta: (id, cor) => org.mudar(o => { if (o["p:" + id]){ const p = Object.assign({}, o["p:" + id]); if (cor) p.cor = cor; else delete p.cor; o["p:" + id] = p; } }),
    moverPasta: (id, pai) => org.mudar(o => { if (o["p:" + id]) o["p:" + id] = Object.assign({}, o["p:" + id], {pai: pai || null}); }),
    /* apagar pasta: o que estava dentro sobe um nível */
    apagarPasta(id){
      const pai = (org.pastas().find(p => p.id === id) || {}).pai || null;
      org.mudar(o => {
        for (const k of Object.keys(o)){
          if (k.startsWith("p:") && o[k] && o[k].pai === id) o[k] = Object.assign({}, o[k], {pai});
          if (k.startsWith("o:") && o[k] === id){ if (pai) o[k] = pai; else delete o[k]; }
        }
        delete o["p:" + id];
      });
    },
    esquecerProva: id => org.mudar(o => { delete o["o:" + id]; delete o["n:" + id]; })
  };

  /* ---------- prova inteira (importada neste aparelho ou publicada, destrancada) ---------- */
  let catP = null;
  const catalogoCache = chave => catP ||= catalogo(chave).catch(e => { catP = null; throw e; });
  async function provaInteira(id, chave){
    const imp = await importadas.ler(id);
    if (imp) return imp.prova;
    if (!chave) return null;
    const e = (await catalogoCache(chave)).find(x => x.id === id);
    return e ? JSON.parse(await lerBin(e.arquivo, chave)) : null;
  }
  /* questões e itens de uma prova: [[idDaQuestão, [ids dos itens]], …] */
  const blocosDe = P => { const r = []; for (const q of P.questoes){ const b = q.bloco || ""; const x = r.find(y => y[0] === b); if (x) x[1]++; else if (b) r.push([b, 1]); } return r; };
  const qsDe = P => P.questoes.map(q => q.banca ? [q.id, q.itens.map(i => i.id), q.banca] : [q.id, q.itens.map(i => i.id)]);

  /* ---------- situação de cada questão: vale a resposta mais recente (Questões, Revisão ou última tentativa) ----------
     A hora de cada resposta vem do registro da sincronização (qi-sync:meta). Uma resposta em Questões ou na Revisão
     é sempre mais nova que a última tentativa guardada (Nova tentativa apaga as duas). Empate: vale a da Revisão. */
  function situacao(id, qs){
    const S = lsLer("qi:" + id, {}) || {}, R = lsLer("qi:" + id + ":revisao", {}) || {};
    const meta = lsLer("qi-sync:meta", {}) || {};
    const mS = (meta["qi:" + id] || {}).sub || {}, mR = (meta["qi:" + id + ":revisao"] || {}).sub || {};
    const H = lsLer("qi:" + id + ":tentativas", []), ult = Array.isArray(H) && H.length ? (H[H.length - 1].its || {}) : {};
    const st = i => { const a = S[i] && S[i].status, b = R[i] && R[i].status;
      if (a && b) return (mS[i] || 0) > (mR[i] || 0) ? a : b;
      return b || a || ult[i] || ""; };
    const m = S.__m || {};
    return (qs || []).map(([q, its]) => ({q, marcada: !!m[q], st: its.map(st)}));
  }
  /* Revisão geral: o que entra (erradas, marcadas, parciais) e de quais provas (null = todas) */
  const LS_GERAL = "qi-site:geral";
  const geral = {
    ler: () => Object.assign({err: 1, mar: 1, parc: 0, provas: null}, lsLer(LS_GERAL, {}) || {}),
    gravar: o => lsGravar(LS_GERAL, o),
    entra: (x, f) => (f.mar && x.marcada) || x.st.some(s => (f.err && s === "errada") || (f.parc && s === "parcial")),
    /* questões que entram, prova a prova: [{id, qids}] */
    questoes(lista, f = geral.ler()){
      const ok = f.provas ? new Set(f.provas) : null;
      return lista.filter(e => e.qs && (!ok || ok.has(e.id)))
        .map(e => ({id: e.id, qids: situacao(e.id, e.qs).filter(x => geral.entra(x, f)).map(x => x.q)}))
        .filter(x => x.qids.length);
    }
  };

  /* ---------- prova montada de várias (Revisão geral, mosaicos) ----------
     As questões são copiadas com ids novos (p<n>_<id>); as respostas e marcas ficam na prova de origem:
     - Revisão geral: o que se responde vai para a Revisão da prova de origem (qi:<id>:revisao); não há aba Revisão aqui.
     - Mosaico: aba Questões ↔ Questões da origem, aba Revisão ↔ Revisão da origem.
     - Marcas: sempre as da prova de origem (S.__m). */
  function montarVirtual({id, titulo, disciplina, tipo, partes}){
    const Q = [], mapaI = {}, mapaQ = {}, chaves = new Set(), icones = {};
    const SEP = /\s+[—–]\s+/;
    partes.forEach((pt, k) => {
      const pref = "p" + k + "_", byId = new Map(pt.P.questoes.map(q => [q.id, q]));
      for (const qid of pt.qids){
        const q0 = byId.get(qid); if (!q0) continue;
        const q = JSON.parse(JSON.stringify(q0)), n = Q.length + 1, velho = String(q.numero);
        q.bloco = pt.bloco || q.bloco || String(q.tema || "").split(SEP)[0] || "Geral";
        q.id = pref + q0.id; q.numero = n;
        q.itens.forEach(it => {
          mapaI[pref + it.id] = [pt.P.id, it.id]; it.id = pref + it.id;
          if (q.itens.length === 1) it.rotulo = String(n);
          else if (it.rotulo && String(it.rotulo).startsWith(velho)) it.rotulo = n + String(it.rotulo).slice(velho.length);
        });
        mapaQ[q.id] = [pt.P.id, qid];
        Q.push(q);
      }
      if (pt.bloco){ if (pt.P.disciplina && pt.P.disciplina.icone) icones[pt.bloco] = pt.P.disciplina.icone; }
      else Object.assign(icones, pt.P.icones || {});
      chaves.add("qi:" + pt.P.id); chaves.add("qi:" + pt.P.id + ":revisao");
    });
    const ehGeral = tipo === "geral";
    const armazem = {
      chaves,
      ler(qual){
        const o = {}, cache = {}, L = k => cache[k] ||= (lsLer(k, {}) || {});
        if (qual === "R" && ehGeral) return o;
        for (const [v, [p, i]] of Object.entries(mapaI)){
          const src = L("qi:" + p + (qual === "R" || ehGeral ? ":revisao" : ""));
          if (src[i]) o[v] = src[i];
          if (qual === "R" && src.__fora && src.__fora[i]) (o.__fora ||= {})[v] = 1;
        }
        if (qual === "S") for (const [v, [p, q]] of Object.entries(mapaQ)){ const s = L("qi:" + p); if (s.__m && s.__m[q]) (o.__m ||= {})[v] = 1; }
        return o;
      },
      gravar(S, R){
        const cache = {}, mud = new Set(), L = k => cache[k] ||= (lsLer(k, {}) || {});
        const poe = (k, i, val) => {
          const d = L(k), vazio = !val || !Object.keys(val).length;
          if (vazio && !(i in d)) return;
          if (JSON.stringify(d[i]) === JSON.stringify(val || {})) return;
          d[i] = val || {}; mud.add(k);
        };
        const liga = (k, campo, i, on) => { const d = L(k), tinha = !!(d[campo] && d[campo][i]); if (on === tinha) return;
          d[campo] ||= {}; if (on) d[campo][i] = 1; else delete d[campo][i]; mud.add(k); };
        for (const [v, [p, i]] of Object.entries(mapaI)){
          if (v in S) poe("qi:" + p + (ehGeral ? ":revisao" : ""), i, S[v]);
          if (!ehGeral){ if (v in R) poe("qi:" + p + ":revisao", i, R[v]); liga("qi:" + p + ":revisao", "__fora", i, !!(R.__fora && R.__fora[v])); }
        }
        for (const [v, [p, q]] of Object.entries(mapaQ)) liga("qi:" + p, "__m", q, !!(S.__m && S.__m[v]));
        mud.forEach(k => lsGravar(k, cache[k]));
      }
    };
    return {prova: {id, titulo, disciplina, ordem: "original", virtual: tipo, icones, questoes: Q}, armazem};
  }

  /* ---------- mosaicos: listas montadas com questões de outras (só referências: prova + questão) ----------
     Ficam em qi-site:org como "m:<id>" → {nome, refs: [[prova, questão], …]}, e sincronizam com as pastas. */
  const mosaicos = {
    lista(){ const o = org.ler(); return Object.keys(o).filter(k => k.startsWith("m:") && o[k] && Array.isArray(o[k].refs))
      .map(k => ({id: k.slice(2), nome: String(o[k].nome || "Mosaico"), refs: o[k].refs})); },
    ler: id => mosaicos.lista().find(m => m.id === id) || null,
    gravar(id, nome, refs){ id ||= "mos-" + novoId(); org.mudar(o => o["m:" + id] = {nome, refs}); return id; },
    apagar: id => org.mudar(o => { delete o["m:" + id]; delete o["o:" + id]; })
  };

  /* ---------- índice da busca de questões: texto de cada questão, guardado no aparelho por versão da prova ---------- */
  const semAcento = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const textoDe = h => String(h || "").replace(/<(svg|style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
  function indexar(P){
    return P.questoes.map(q => {
      const corpo = textoDe(q.enunciado) + " " + q.itens.map(i => textoDe(i.enunciado) + " " + (i.alternativas || []).map(a => textoDe(a.texto)).join(" ")).join(" ");
      return {q: q.id, n: q.numero, tema: textoDe(q.tema), prev: corpo.slice(0, 3000), txt: semAcento(textoDe(q.tema) + " " + corpo)};
    });
  }
  async function indiceBusca(lista, chave, aoAvancar){
    const r = [];
    for (const e of lista){
      const v = "2:" + (e.importada ? "imp:" + (e.importadaEm || 0) : e.v || "");   // "2:" = formato do índice
      let reg = null; try { reg = await tx("readonly", s => s.get(e.id), "indice"); } catch(_){}
      if (!reg || reg.v !== v){
        try {
          const P = await provaInteira(e.id, chave); if (!P) continue;
          reg = {id: e.id, v, qs: indexar(P)};
          try { await tx("readwrite", s => s.put(reg), "indice"); } catch(_){}
        } catch(_){ continue; }
      }
      r.push(reg); if (aoAvancar) aoAvancar(r.length);
    }
    return r;
  }

  /* funciona sem internet depois da primeira visita */
  if ("serviceWorker" in navigator && location.protocol !== "file:")
    navigator.serviceWorker.register("sw.js").catch(() => {});

  window.QI = {chaveValida, entrar, esquecerSenha, catalogo, lerBin, importadas, validar, itensDe,
    progresso, apagarResultados, ocultas, recentes, chaveTexto, usarChave, org,
    catalogoCache, provaInteira, qsDe, blocosDe, situacao, geral, montarVirtual, mosaicos, indiceBusca, semAcento};
})();
