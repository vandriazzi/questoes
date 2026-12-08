/* Gabarito — funções comuns do site (lista e página da prova).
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
      const r = indexedDB.open("qi-site", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("provas", {keyPath:"id"});
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
    });
  }
  async function tx(modo, fn){
    const d = await db();
    return new Promise((ok, erro) => {
      const t = d.transaction("provas", modo), r = fn(t.objectStore("provas"));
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
      for (const k in o) if (k.startsWith("p:") && o[k] && o[k].nome) m.set(k.slice(2), {id: k.slice(2), nome: String(o[k].nome), pai: o[k].pai || null});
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

  /* funciona sem internet depois da primeira visita */
  if ("serviceWorker" in navigator && location.protocol !== "file:")
    navigator.serviceWorker.register("sw.js").catch(() => {});

  window.QI = {chaveValida, entrar, esquecerSenha, catalogo, lerBin, importadas, validar, itensDe,
    progresso, apagarResultados, ocultas, recentes, chaveTexto, usarChave, org};
})();
