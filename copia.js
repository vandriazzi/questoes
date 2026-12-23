/* Darcy — cópia de segurança (2026-12-23). A nuvem sincroniza: se algo se perde ou é apagado por engano nela, some também nos aparelhos.
   A cópia fica fora desse caminho:
   - sozinha, neste aparelho: uma por semana, as 3 últimas, no banco "qi-copias" (não sincroniza; some ao sair ou apagar a conta);
   - em arquivo: Ajustes › Cópia de segurança › Baixar. O do administrador leva também as listas do Explorar.
   Restaurar só devolve o que falta: resposta, pasta ou lista que existe hoje nunca é trocada nem apagada.
   Fica de fora: a chave das provas, o e-mail, as preferências do aparelho e a escolha da estatística. Não gasta leitura do Firebase
   (sai do que já está no aparelho), menos a parte do Explorar. */
(function(){
  "use strict";
  const N = () => window.QI_NUVEM || {}, ls = window.localStorage, SEMANA = 7 * 864e5, QUANTAS = 3, FORA = new Set(["qi:_cont"]);
  const plano = o => !!o && typeof o === "object" && !Array.isArray(o);
  const vazio = x => x == null || x === "" || (typeof x === "object" && !Object.keys(x).length);
  const ler = t => { try { return JSON.parse(t); } catch(e){ return undefined; } };
  const vai = k => typeof k === "string" && !FORA.has(k) && !!N()._grupoDe(k);
  const conta = () => { const u = N().usuario && N().usuario(); return u ? u.uid : ""; };

  async function montar(){
    const chaves = {}, imp = window.QI.importadas, listas = [];
    for (let i = 0; i < ls.length; i++){ const k = ls.key(i); if (vai(k)){ const v = ls.getItem(k); if (!vazio(ler(v) === undefined ? v : ler(v))) chaves[k] = v; } }
    for (const id of await imp.ids()){ const r = await imp.ler(id); if (r) listas.push(r); }
    return {tipo: "darcy-copia", v: 1, em: Date.now(), conta: conta(), n: contar(chaves), chaves, listas};
  }
  /* respostas dadas (item com conteúdo nas chaves "qi:<lista>") */
  const contar = chaves => Object.entries(chaves).reduce((s, [k, v]) => { const o = /^qi:[a-z0-9][A-Za-z0-9-]*$/.test(k) ? ler(v) : null;
    return s + (plano(o) ? Object.entries(o).filter(([i, x]) => !i.startsWith("__") && !vazio(x)).length : 0); }, 0);

  /* devolve o que falta; na organização (pastas, nomes), também dentro de cada parte */
  function preencher(atual, copia, fundo){
    let n = 0;
    for (const [k, v] of Object.entries(copia)){
      if (k === "__proto__" || vazio(v)) continue;
      if (vazio(atual[k])){ atual[k] = v; n++; }
      else if (fundo && plano(atual[k]) && plano(v)) n += preencher(atual[k], v, fundo - 1);
    }
    return n;
  }
  function conferir(c){
    if (!plano(c) || c.tipo !== "darcy-copia" || c.v !== 1 || !plano(c.chaves) || !Array.isArray(c.listas)) throw new Error("Não é uma cópia do Darcy");
    return c;
  }
  /* devolve {itens, listas}: quanto voltou */
  async function restaurar(c){
    conferir(c);
    const r = {itens: 0, listas: 0}, imp = window.QI.importadas, tem = new Set(await imp.ids());
    /* a primeira resposta (":c1") antes da lista, para não ser refeita a partir das respostas de agora */
    for (const k of Object.keys(c.chaves).sort((a, b) => /:c1$/.test(b) - /:c1$/.test(a))){
      const v = c.chaves[k]; if (!vai(k) || typeof v !== "string") continue;
      const t = ls.getItem(k), a = t == null ? null : ler(t), n = ler(v);
      if (t == null || vazio(a === undefined ? t : a)){ ls.setItem(k, v); r.itens += plano(n) ? Object.keys(n).length : 1; continue; }
      if (!plano(a) || !plano(n)) continue;
      const q = preencher(a, n, k === "qi-site:org" ? 2 : 0);
      if (q){ ls.setItem(k, JSON.stringify(a)); r.itens += q; }
    }
    for (const x of c.listas){
      if (!plano(x) || typeof x.id !== "string" || tem.has(x.id) || !plano(x.prova)) continue;
      /* o arquivo pode ter vindo de qualquer lugar: mesma conferência e limpeza da lista de outra pessoa */
      if (window.QI.validar(x.prova) || x.prova.id !== x.id) continue;
      const reg = {id: x.id, prova: window.QI.limpar(x.prova), importadaEm: Number(x.importadaEm) || Date.now()};
      if (plano(x.fonte)) reg.fonte = window.QI.limpar(x.fonte);
      if (typeof x.link === "string" && /^[a-z0-9]{12}$/.test(x.link)) reg.link = x.link;
      await imp.gravar(reg); r.listas++;
      if (N().listaMudou) N().listaMudou(x.id);
    }
    return r;
  }

  /* ---------- cópias guardadas no aparelho ---------- */
  let dbP = null;
  const db = () => dbP ||= new Promise((ok, erro) => { const r = indexedDB.open("qi-copias", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("copias", {keyPath: "em"}); r.onsuccess = () => ok(r.result); r.onerror = () => { dbP = null; erro(r.error); }; });
  const tx = async (modo, f) => { const d = await db(); return new Promise((ok, erro) => { const t = d.transaction("copias", modo), r = f(t.objectStore("copias")); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => erro(t.error); }); };
  const loja = {listar: () => tx("readonly", s => s.getAll()), gravar: c => tx("readwrite", s => s.put(c)), apagar: em => tx("readwrite", s => s.delete(em)), limpar: () => tx("readwrite", s => s.clear())};
  /* só as desta conta (as feitas antes de entrar em qualquer conta também valem) */
  const guardadas = async () => { try { return (await copia.loja.listar()).filter(c => !c.conta || c.conta === conta()).sort((a, b) => b.em - a.em); } catch(e){ return []; } };
  /* uma por semana. Se de repente há menos da metade das respostas da última, algo se perdeu: não faz, para a cópia boa não sair da fila */
  async function sozinha(){
    try {
      const velhas = await guardadas(), u = velhas[0];
      if (u && Date.now() - u.em < SEMANA) return false;
      const c = await montar(); if (!c.n && !c.listas.length) return false;
      if (u && c.n < u.n / 2) return false;
      await copia.loja.gravar(c);
      for (const v of velhas.slice(QUANTAS - 1)) await copia.loja.apagar(v.em);
      return true;
    } catch(e){ return false; }   /* sem espaço ou sem banco: o app segue */
  }
  async function arquivo(){
    try { if (conta()) await N().sincronizar(); } catch(e){}   /* sem internet: vale o que está aqui */
    const c = await montar();
    if (conta() && N().explorar.admin()) c.comunidade = await N().explorar.copiar();
    const d = new Date(), nome = "darcy-" + d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") + ".json";
    return {nome, texto: JSON.stringify(c), n: c.n};
  }
  const copia = window.QI_COPIA = {montar, conferir, restaurar, arquivo, guardadas, sozinha, loja, conta, esquecer: () => copia.loja.limpar().catch(() => {})};
})();
