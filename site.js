/* Questões Interativas — funções comuns do site (lista e página da prova).
   - Provas publicadas: vêm trancadas (AES-GCM) em provas/*.bin; o catálogo também (catalogo.bin).
     A senha vira uma chave (PBKDF2) uma vez por aparelho; a chave fica salva aqui, a senha não.
   - Provas importadas: ficam só neste aparelho (IndexedDB), sem tranca.
   - Resultados: os mesmos do motor (localStorage "qi:<id>" e "qi:<id>:…"). */
(function(){
  "use strict";
  const LS_CHAVE = "qi-site:chave", LS_OCULTAS = "qi-site:ocultas", LS_RECENTES = "qi-site:recentes";
  const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const paraB64 = u => { let s = ""; u.forEach(b => s += String.fromCharCode(b)); return btoa(s); };
  const lsLer = (k, padrao) => { try { const v = localStorage.getItem(k); return v === null ? padrao : JSON.parse(v); } catch(e){ return padrao; } };
  const lsGravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };

  /* ---------- tranca ---------- */
  let cofre = null;
  async function lerCofre(){
    if (!cofre){
      const r = await fetch("cofre.json");
      if (!r.ok) throw new Error("O site não respondeu. Confira a internet e tente de novo.");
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
  async function lerBin(arquivo, chave){
    const r = await fetch(arquivo);
    if (!r.ok) throw new Error("Não consegui baixar a prova. Confira a internet e tente de novo.");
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
  const recentes = {
    lista: () => lsLer(LS_RECENTES, []),
    marcar: id => lsGravar(LS_RECENTES, [id, ...recentes.lista().filter(x => x !== id)].slice(0, 50)),
    tirar: id => lsGravar(LS_RECENTES, recentes.lista().filter(x => x !== id))
  };

  /* funciona sem internet depois da primeira visita */
  if ("serviceWorker" in navigator && location.protocol !== "file:")
    navigator.serviceWorker.register("sw.js").catch(() => {});

  window.QI = {chaveValida, entrar, esquecerSenha, catalogo, lerBin, importadas, validar, itensDe,
    progresso, apagarResultados, ocultas, recentes};
})();
