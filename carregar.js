/* Página da prova no site: acha a prova (importada neste aparelho ou publicada, destrancando com a chave),
   põe em window.PROVA e só então carrega o motor (motor.js). Acrescenta o botão de voltar à lista.
   Também monta as listas feitas de várias provas: "_geral" (Revisão geral), "_dia" (Revisão do dia, questões em
   qi-site:dia), "_ass" (Por assunto, questões em qi-site:assunto) e "mos-…" (mosaicos). */
(async function(){
  "use strict";
  const T = window.T || (s => s);   /* idioma.js (vem antes); sem ele, português */
  const pars = new URLSearchParams(location.search), id = pars.get("p");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));
  function falha(msg){
    document.title = T("Prova não encontrada");
    const w = document.querySelector(".wrap") || document.body;
    w.innerHTML = `<div class="falha"><h1>${esc(msg)}</h1>
      <button class="btn primary" type="button" id="falhaVolta">${esc(T("Voltar"))}</button></div>`;
    document.getElementById("falhaVolta").onclick = () => location.href = "./" + (sessionStorage.getItem("qi-site:onde") || "");
  }
  if (!id) return falha(T("Prova não informada"));
  const virtual = id === "_geral" || id === "_dia" || id === "_ass" || id.startsWith("mos-");
  const lsJ = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch(e){ return null; } };

  /* traz da nuvem os resultados antes de abrir (no máximo 4 s; sem internet, abre com os daqui) */
  if (window.QI_NUVEM && QI_NUVEM.configurada){
    try { await Promise.race([QI_NUVEM.sincronizar(virtual ? undefined : ["_org", id]), new Promise(ok => setTimeout(ok, 4000))]); } catch(e){}
  }

  let P = null;
  try {
    const k = await QI.chaveValida();
    if (!virtual){
      P = await QI.provaInteira(id, k);
      if (!P){ if (!k){ location.replace("./"); return; } return falha(T("Removida do site")); }
      P.titulo = QI.org.nome(id, P.titulo);   /* nome que você deu à prova, se deu */
    } else {
      const imp = (await QI.importadas.listar()).map(r => ({id: r.prova.id, titulo: r.prova.titulo, qs: QI.qsDe(r.prova)}));
      const pub = k ? (await QI.catalogoCache(k)) : [];
      const ids = new Set(imp.map(e => e.id)), lista = [...imp, ...pub.filter(e => !ids.has(e.id))];
      const nome = e => QI.org.nome(e.id, e.titulo);
      let partes = [], titulo, disciplina, tipo;
      if (id === "_geral"){
        tipo = "geral"; titulo = T("Revisão geral"); disciplina = {nome: T("Revisão geral"), icone: "camadas", cor: "#14325c"};
        for (const g of QI.geral.questoes(lista)){
          const Po = await QI.provaInteira(g.id, k); if (!Po) continue;
          partes.push({P: Po, qids: g.qids, bloco: nome(lista.find(e => e.id === g.id) || Po)});
        }
        if (!partes.length) return falha(T("Nada para revisar"));
      } else {
        let m;
        if (id === "_dia"){ m = lsJ("qi-site:dia"); if (!m || !Array.isArray(m.refs)) return falha(T("Nada para revisar hoje"));
          tipo = "dia"; titulo = T("Revisão do dia"); }
        else if (id === "_ass"){ m = lsJ("qi-site:assunto"); if (!m || !Array.isArray(m.refs)) return falha(T("Assunto não encontrado"));
          tipo = m.fresca ? "dia" : "mosaico"; titulo = String(m.nome || T("Por assunto")); }
        else { m = QI.mosaicos.ler(id); if (!m) return falha(T("Mosaico não encontrado")); tipo = "mosaico"; titulo = m.nome; }
        const provas = new Map();
        for (const [pid] of m.refs) if (!provas.has(pid)) provas.set(pid, await QI.provaInteira(pid, k).catch(() => null));
        /* referências na ordem do mosaico, agrupadas em partes seguidas da mesma prova */
        for (const [pid, qid] of m.refs){
          const Po = provas.get(pid); if (!Po) continue;
          const ult = partes[partes.length - 1];
          if (ult && ult.P === Po) ult.qids.push(qid); else partes.push({P: Po, qids: [qid]});
        }
        if (!partes.length) return falha(tipo === "dia" ? T("Nada para revisar hoje") : T("Lista vazia"));
        const ds = [...new Set(partes.map(x => JSON.stringify(x.P.disciplina || {})))];
        disciplina = id === "_dia" ? {nome: T("Revisão do dia"), icone: "camadas", cor: "#2f7468"}
          : ds.length === 1 && partes[0].P.disciplina ? partes[0].P.disciplina : {nome: T("Mosaico"), icone: "camadas", cor: "#14325c"};
        if (tipo === "dia") partes.forEach(x => x.bloco = QI.org.nome(x.P.id, x.P.titulo));
        var desde = tipo === "dia" ? +m.desde || 0 : 0;
      }
      const v = QI.montarVirtual({id, titulo, disciplina, tipo, partes, desde});
      P = v.prova; window.QI_ARMAZEM = v.armazem;
    }
  } catch(e){ return falha(e && e.message || String(e)); }

  window.PROVA = P;
  window.QI_IR = pars.get("q");
  document.title = P.titulo;
  if (!id.startsWith("_")) QI.recentes.marcar(id);
  /* botão de início na barra fixa: aparece em qualquer ponto da prova e volta para a pasta de onde veio */
  const barra = document.getElementById("bar");
  if (barra){
    const b = document.createElement("button");
    b.type = "button"; b.className = "tgl casa"; b.title = T("Início"); b.setAttribute("aria-label", T("Início"));
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 11 12 4l8.5 7"/><path d="M5.5 9.5V20h4.5v-5.5h4V20h4.5V9.5"/></svg>';
    b.onclick = () => { let h = ""; try { h = sessionStorage.getItem("qi-site:onde") || ""; } catch(e){} location.href = "./" + h; };
    barra.prepend(b);
  }
  const s = document.createElement("script");
  s.src = "motor.js?v=ac3d814537";
  document.body.appendChild(s);
})();
