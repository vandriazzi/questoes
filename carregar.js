/* Página da prova no site: acha a prova (importada neste aparelho ou publicada, destrancando com a chave),
   põe em window.PROVA e só então carrega o motor (motor.js). Acrescenta o botão de voltar à lista. */
(async function(){
  "use strict";
  const id = new URLSearchParams(location.search).get("p");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));
  function falha(msg){
    document.title = "Prova não encontrada";
    const w = document.querySelector(".wrap") || document.body;
    w.innerHTML = `<div class="falha"><h1>Prova indisponível</h1><p>${esc(msg)}</p>
      <button class="btn primary" type="button" id="falhaVolta">Voltar</button></div>`;
    document.getElementById("falhaVolta").onclick = () => location.href = "./";
  }
  if (!id) return falha("Prova não informada");
  let P = null;
  try {
    const imp = await QI.importadas.ler(id);
    if (imp) P = imp.prova;
    else {
      const k = await QI.chaveValida();
      if (!k){ location.replace("./"); return; }
      const e = (await QI.catalogo(k)).find(x => x.id === id);
      if (!e) return falha("Removida do site");
      P = JSON.parse(await QI.lerBin(e.arquivo, k));
    }
  } catch(e){ return falha(e && e.message || String(e)); }

  /* traz da nuvem os resultados desta prova antes de abrir (no máximo 4 s; sem internet, abre com os daqui) */
  if (window.QI_NUVEM && QI_NUVEM.configurada){
    try { await Promise.race([QI_NUVEM.sincronizar(["_org", id]), new Promise(ok => setTimeout(ok, 4000))]); } catch(e){}
  }

  P.titulo = QI.org.nome(id, P.titulo);   /* nome que você deu à prova, se deu */
  window.PROVA = P;
  document.title = P.titulo;
  QI.recentes.marcar(id);
  const topo = document.querySelector("header.top");
  if (topo){
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn ghost voltar"; b.textContent = "‹"; b.setAttribute("aria-label", "Voltar");
    b.onclick = () => { let h = ""; try { h = sessionStorage.getItem("qi-site:onde") || ""; } catch(e){} location.href = "./" + h; };   /* volta para a pasta de onde veio */
    topo.prepend(b);
  }
  const s = document.createElement("script");
  s.src = "motor.js";
  document.body.appendChild(s);
})();
