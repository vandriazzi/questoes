/* Página da prova no site: acha a prova (importada neste aparelho ou publicada, destrancando com a chave),
   põe em window.PROVA e só então carrega o motor (motor.js). Acrescenta o botão de voltar à lista. */
(async function(){
  "use strict";
  const id = new URLSearchParams(location.search).get("p");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));
  function falha(msg){
    document.title = "Prova não encontrada";
    const w = document.querySelector(".wrap") || document.body;
    w.innerHTML = `<div class="falha"><h1>Não deu para abrir a prova</h1><p>${esc(msg)}</p>
      <button class="btn primary" type="button" id="falhaVolta">Voltar à lista</button></div>`;
    document.getElementById("falhaVolta").onclick = () => location.href = "./";
  }
  if (!id) return falha("Faltou dizer qual prova abrir.");
  let P = null;
  try {
    const imp = await QI.importadas.ler(id);
    if (imp) P = imp.prova;
    else {
      const k = await QI.chaveValida();
      if (!k){ location.replace("./"); return; }
      const e = (await QI.catalogo(k)).find(x => x.id === id);
      if (!e) return falha("Essa prova não está mais no site.");
      P = JSON.parse(await QI.lerBin(e.arquivo, k));
    }
  } catch(e){ return falha(e && e.message || String(e)); }

  window.PROVA = P;
  document.title = P.titulo;
  QI.recentes.marcar(id);
  const topo = document.querySelector("header.top");
  if (topo){
    const b = document.createElement("button");
    b.type = "button"; b.className = "btn ghost voltar"; b.textContent = "‹ Todas as provas";
    b.onclick = () => location.href = "./";
    topo.prepend(b);
  }
  const s = document.createElement("script");
  s.src = "motor.js";
  document.body.appendChild(s);
})();
