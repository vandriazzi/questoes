/* Darcy — anotações dos testadores (2026-12-24, pedido do Vítor). Botão sempre visível, na página inicial e dentro das listas, para quem
   entrou com a conta enquanto DARCY_TESTE = true (nuvem-config.js). O rascunho fica no aparelho até enviar; vai para anotacoes/ na nuvem,
   com o lugar em que a pessoa estava. No aparelho do administrador, o mesmo botão abre o que chegou: copiar tudo e tirar as resolvidas. */
(function(){
  "use strict";
  const T = window.T || (s => s), N = window.QI_NUVEM, LS = "qi-site:notaTeste";
  if (!window.DARCY_TESTE || !N || !N.configurada || !N.anotacoes) return;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const ico = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const LAPIS = '<path d="M5 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-7l-5 4v-4H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M8 8.500h8M8 12h5"/>', CERTO = '<path d="m5 12.500 4.500 4.500L19 7.500"/>', COPIAR = '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>';
  const st = document.createElement("style");
  st.textContent = `#anBt{position:fixed;right:14px;bottom:calc(74px + env(safe-area-inset-bottom,0px));z-index:17;width:46px;height:46px;border-radius:50%;border:2px solid var(--bg);background:var(--ink);color:var(--bg);display:grid;place-items:center;cursor:pointer;padding:0}
@media (min-width:900px){#anBt{right:20px;bottom:20px}}
@media print{#anBt{display:none}}
.an-dlg{width:min(520px,calc(100vw - 24px));max-height:calc(100dvh - 40px);box-sizing:border-box;border:1px solid var(--line);border-radius:14px;background:var(--bg);color:var(--ink);padding:18px;font-size:15px}
.an-dlg::backdrop{background:rgba(0,0,0,.45)}
.an-topo{display:flex;align-items:center;gap:8px;margin-bottom:12px}.an-topo h2{font-size:18px;margin:0;flex:1}
.an-dlg textarea{width:100%;box-sizing:border-box;min-height:150px;resize:vertical;font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px}
.an-pe{display:flex;justify-content:flex-end;align-items:center;gap:8px;margin-top:12px}
.an-m{font-size:12.5px;color:var(--muted)}.an-pe .an-m{flex:1}
.an-l{display:flex;gap:10px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line)}.an-l p{margin:0 0 4px;white-space:pre-wrap;overflow-wrap:anywhere}.an-l>div{flex:1;min-width:0}
.an-ic{width:40px;height:40px;display:grid;place-items:center;border:1px solid var(--line);border-radius:10px;background:none;color:var(--ink);cursor:pointer;padding:0;flex:none}
.an-av{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:9px 15px;border-radius:9px;font-size:14px;z-index:80}`;
  document.head.appendChild(st);
  const recado = m => { const d = document.createElement("div"); d.className = "an-av"; d.setAttribute("role", "status"); d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); };
  /* onde a pessoa está: a lista e a questão no meio da tela, ou a aba */
  function onde(){
    const P = window.PROVA;
    if (P && P.titulo){
      const meio = innerHeight / 2, qs = [...document.querySelectorAll("section.q")].map(s => [s, s.getBoundingClientRect()]).filter(([, r]) => r.height && r.bottom > 0 && r.top < innerHeight), q = (qs.find(([, r]) => r.top <= meio && r.bottom >= meio) || qs[0] || [])[0], n = q && q.querySelector("[data-qn]");
      const d = document.createElement("div"); d.innerHTML = P.titulo; return (d.textContent + (n ? " · Q" + n.textContent.trim().replace(/\D+/g, "") : "") + (document.body.classList.contains("caderno") ? " · caderno" : "")).slice(0, 160);
    }
    const a = document.querySelector('.nav [aria-current="page"]'), u = /^#u=(.+)$/.exec(location.hash); return ((a ? (a.getAttribute("aria-label") || a.textContent).trim() : "Início") + (u ? " · @" + decodeURIComponent(u[1]) : "")).slice(0, 160);
  }
  const aparelho = () => (matchMedia("(hover:none)").matches ? "celular" : "computador") + " " + innerWidth + "×" + innerHeight + (matchMedia("(display-mode: standalone)").matches ? " app" : "");
  function janela(titulo, extra, corpo){
    const d = document.createElement("dialog"); d.className = "an-dlg"; d.setAttribute("aria-label", titulo);
    d.innerHTML = `<div class="an-topo"><h2>${esc(titulo)}</h2>${extra}</div>${corpo}`;
    d.addEventListener("keydown", ev => ev.stopPropagation()); d.addEventListener("close", () => { d.remove(); bt.focus(); });
    d.addEventListener("click", ev => { if (ev.target === d || ev.target.closest("[data-fechar]")) d.close(); });
    document.body.appendChild(d); d.showModal(); return d;
  }
  function escrever(){
    const lugar = onde(); let r = ""; try { r = localStorage.getItem(LS) || ""; } catch(e){}
    const d = janela(T("Anotação para o Darcy"), "", `<textarea maxlength="2000" placeholder="${esc(T("Erro, ideia ou o que achou"))}" aria-label="${esc(T("Anotação para o Darcy"))}"></textarea>
      <div class="an-pe"><span class="an-m">${esc(lugar)}</span><button class="btn" type="button" data-fechar>${esc(T("Fechar"))}</button><button class="btn primary" type="button" data-ok>${esc(T("Enviar"))}</button></div>`);
    const t = d.querySelector("textarea"), ok = d.querySelector("[data-ok]"); t.value = r; ok.disabled = !r.trim(); t.focus();
    t.oninput = () => { ok.disabled = !t.value.trim(); try { localStorage.setItem(LS, t.value); } catch(e){} };
    ok.onclick = async () => {
      ok.disabled = true;
      try { await N.anotacoes.mandar({txt: t.value, onde: lugar, ap: aparelho()}); try { localStorage.removeItem(LS); } catch(e){} d.close(); recado(T("Enviado")); }
      catch(e){ ok.disabled = false; recado(T(e && e.message === "sem conta" ? "Entre na sua conta" : "Sem conexão")); }
    };
  }
  async function verTodas(){
    const d = janela(T("Anotações dos testadores"), `<button class="an-ic" type="button" data-cop title="${esc(T("Copiar tudo"))}" aria-label="${esc(T("Copiar tudo"))}" disabled>${ico(COPIAR)}</button><button class="btn" type="button" data-fechar>${esc(T("Fechar"))}</button>`, `<div data-l class="an-m">…</div>`), l = d.querySelector("[data-l]"), cop = d.querySelector("[data-cop]");
    let L; try { L = await N.anotacoes.listar(); } catch(e){ l.textContent = T("Sem conexão"); return; }
    const quando = x => new Date(x.em).toLocaleString(T.locale ? T.locale() : "pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}), meta = x => [x.u ? "@" + x.u : "", x.onde, x.ap, quando(x)].filter(Boolean).join(" · ");
    const pinta = () => { l.className = L.length ? "" : "an-m"; cop.disabled = !L.length; l.innerHTML = L.map(x => `<div class="an-l"><div><p>${esc(x.txt)}</p><span class="an-m">${esc(meta(x))}</span></div><button class="an-ic" type="button" data-res="${esc(x.id)}" title="${esc(T("Resolvido"))}" aria-label="${esc(T("Resolvido"))}">${ico(CERTO)}</button></div>`).join("") || esc(T("Nada ainda")); };
    pinta();
    cop.onclick = async () => { try { await navigator.clipboard.writeText(L.map(x => "- " + x.txt.trim() + "\n  (" + meta(x) + ")").join("\n")); recado(T("Copiado")); } catch(e){ recado(T("Não deu para copiar")); } };
    l.onclick = async ev => { const b = ev.target.closest("[data-res]"); if (!b) return; b.disabled = true; try { await N.anotacoes.resolver(b.dataset.res); L = L.filter(x => x.id !== b.dataset.res); pinta(); } catch(e){ b.disabled = false; recado(T("Sem conexão")); } };
  }
  const bt = document.createElement("button"); bt.id = "anBt"; bt.type = "button"; bt.innerHTML = ico(LAPIS); bt.hidden = true; bt.style.display = "none";
  bt.onclick = () => N.explorar.admin() ? verTodas() : escrever();
  document.body.appendChild(bt);
  /* só com conta: entrou ou saiu sem recarregar a página */
  const pinta = () => { const u = !!N.usuario(); bt.hidden = !u; bt.style.display = u ? "" : "none"; if (u){ const n = T(N.explorar.admin() ? "Anotações dos testadores" : "Anotar"); bt.title = n; bt.setAttribute("aria-label", n); } };
  N.carregar().then(pinta, () => {}); window.addEventListener("qi-nuvem", pinta); setInterval(pinta, 4000);
})();
