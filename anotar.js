/* Darcy — anotações dos testadores (2026-12-24, pedido do Vítor). Botão sempre visível, na página inicial e dentro das listas, para quem
   entrou com a conta enquanto DARCY_TESTE = true (nuvem-config.js). O rascunho fica no aparelho até enviar; vai para anotacoes/ na nuvem,
   com o lugar em que a pessoa estava. No aparelho do administrador, o mesmo botão abre o que chegou: copiar tudo e tirar as resolvidas.
   Ditar: o reconhecimento de voz do próprio navegador (grátis; o áudio vai para o Google ou a Apple, nunca para o Darcy). Navegador sem ele: sem botão. */
(function(){
  "use strict";
  const T = window.T || (s => s), N = window.QI_NUVEM, LS = "qi-site:notaTeste";
  if (!window.DARCY_TESTE || !N || !N.configurada || !N.anotacoes) return;
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
  const ico = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const LAPIS = '<path d="M5 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-7l-5 4v-4H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M8 8.500h8M8 12h5"/>', EDITA = '<path d="M4 20h4L19 9l-4-4L4 16z"/>', CERTO = '<path d="m5 12.500 4.500 4.500L19 7.500"/>', MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>', COPIAR = '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>';
  const st = document.createElement("style");
  st.textContent = `#anBt{position:fixed;right:14px;bottom:calc(74px + env(safe-area-inset-bottom,0px));z-index:17;width:46px;height:46px;border-radius:50%;border:2px solid var(--bg);background:var(--ink);color:var(--bg);display:grid;place-items:center;cursor:pointer;padding:0}
@media (min-width:900px){#anBt{right:20px;bottom:20px}}
@media print{#anBt{display:none}}
.an-dlg{width:min(520px,calc(100vw - 24px));max-height:calc(100dvh - 40px);box-sizing:border-box;border:1px solid var(--line);border-radius:14px;background:var(--bg);color:var(--ink);padding:18px;font-size:15px}
.an-dlg::backdrop{background:rgba(0,0,0,.45)}
.an-topo{display:flex;align-items:center;gap:8px;margin-bottom:12px}.an-topo h2{font-size:18px;margin:0;flex:1}
.an-dlg textarea{width:100%;box-sizing:border-box;min-height:150px;resize:vertical;font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:10px;padding:10px}
.an-tela{margin-bottom:10px;display:grid;gap:6px}.an-tela input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;color:var(--ink);background:var(--bg);border:1px solid var(--accent);border-radius:9px;padding:8px 10px}
.an-lg,.an-op{font:inherit;font-size:13.5px;text-align:left;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:9px;padding:8px 10px;cursor:pointer;display:flex;align-items:center;gap:8px;overflow-wrap:anywhere}.an-lg span{flex:1}.an-lg svg{width:16px;height:16px;flex:none;color:var(--muted)}.an-op{background:none;color:var(--muted)}
#anBt.com-t{width:auto;padding:0 15px 0 12px;border-radius:99px;display:flex;align-items:center;gap:7px;font:inherit;font-size:14px;font-weight:650}
.an-pe{display:flex;justify-content:flex-end;align-items:center;gap:8px;margin-top:12px}
.an-m{font-size:12.5px;color:var(--muted)}.an-pe .an-m{flex:1}
.an-l{display:flex;gap:10px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line)}.an-l p{margin:0 0 4px;white-space:pre-wrap;overflow-wrap:anywhere}.an-l>div{flex:1;min-width:0}
.an-ic{width:40px;height:40px;display:grid;place-items:center;border:1px solid var(--line);border-radius:10px;background:none;color:var(--ink);cursor:pointer;padding:0;flex:none}
.an-ic[aria-pressed="true"]{background:#b3261e;border-color:#b3261e;color:#fff;animation:anMic 1.4s ease-in-out infinite}
@keyframes anMic{50%{box-shadow:0 0 0 6px rgba(179,38,30,.25)}}
.an-av{position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:9px 15px;border-radius:9px;font-size:14px;z-index:80}`;
  document.head.appendChild(st);
  const recado = m => { const d = document.createElement("div"); d.className = "an-av"; d.setAttribute("role", "status"); d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); };
  /* onde a pessoa está: a lista e a questão no meio da tela, ou a aba */
  function onde(){
    const P = window.PROVA;
    if (P && P.titulo){
      const meio = innerHeight / 2, qs = [...document.querySelectorAll("section.q")].map(s => [s, s.getBoundingClientRect()]).filter(([, r]) => r.height && r.bottom > 0 && r.top < innerHeight), q = (qs.find(([, r]) => r.top <= meio && r.bottom >= meio) || qs[0] || [])[0], n = q && q.querySelector("[data-qn]");
      const d = document.createElement("div"), B = document.body.classList; d.innerHTML = P.titulo;
      const modo = B.contains("v-cad") ? "Revisão" : B.contains("pg-res") ? "Resultado" : B.contains("caderno") ? "Modo prova" : "Modo normal";
      return [d.textContent.slice(0, 100), T(modo), n && modo !== "Resultado" ? T("Questão") + " " + n.textContent.trim().replace(/\D+/g, "") : ""].filter(Boolean).join(" · ").slice(0, 160);
    }
    const a = document.querySelector('.nav [aria-current="page"]'), u = /^#u=(.+)$/.exec(location.hash); return ((a ? (a.getAttribute("aria-label") || a.textContent).trim() : "Início") + (u ? " · @" + decodeURIComponent(u[1]) : "")).slice(0, 160);
  }
  /* telas por onde a pessoa passou nesta visita (só no aparelho), para trocar a da anotação: uma linha por lista ou aba, com a última questão vista */
  const LS_TELAS = "qi-site:telas", telas = () => { try { const v = JSON.parse(sessionStorage.getItem(LS_TELAS)); return Array.isArray(v) ? v.filter(x => typeof x === "string") : []; } catch(e){ return []; } };
  const chaveT = s => s.split(" · " + T("Questão") + " ")[0];
  function passou(){ if (document.hidden || document.querySelector(".an-dlg")) return; const o = onde(), L = telas(); if (L[0] === o) return; try { sessionStorage.setItem(LS_TELAS, JSON.stringify([o, ...L.filter(x => chaveT(x) !== chaveT(o))].slice(0, 6))); } catch(e){} }
  const aparelho = () => (matchMedia("(hover:none)").matches ? "celular" : "computador") + " " + innerWidth + "×" + innerHeight + (matchMedia("(display-mode: standalone)").matches ? " app" : "");
  function janela(titulo, extra, corpo){
    const d = document.createElement("dialog"); d.className = "an-dlg"; d.setAttribute("aria-label", titulo);
    d.innerHTML = `<div class="an-topo"><h2>${esc(titulo)}</h2>${extra}</div>${corpo}`;
    d.addEventListener("keydown", ev => ev.stopPropagation()); d.addEventListener("close", () => { d.remove(); bt.focus(); });
    d.addEventListener("click", ev => { if (ev.target === d || ev.target.closest("[data-fechar]")) d.close(); });
    document.body.appendChild(d); d.showModal(); return d;
  }
  /* fala → texto no campo. Uma frase por vez, religando sozinho até a pessoa parar: no Android o modo contínuo repete palavras */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function ditar(t, bt, mudou){
    let r = null, ligado = false, base = "", vazias = 0;
    const junta = x => { x = x.trim(); if (!x) return base; const novo = !base.trim() || /[.!?\n]\s*$/.test(base); return (base + (base && !/\s$/.test(base) ? " " : "") + (novo ? x.charAt(0).toUpperCase() + x.slice(1) : x)).slice(0, t.maxLength); };
    const pinta = () => { const n = T(ligado ? "Parar" : "Ditar"); bt.setAttribute("aria-pressed", String(ligado)); bt.title = n; bt.setAttribute("aria-label", n); };
    const para = () => { if (!ligado) return; ligado = false; pinta(); try { r && r.stop(); } catch(e){} };
    function liga(){
      const s = r = new SR(); let ouviu = false; s.lang = ({en: "en-US", es: "es-ES"})[T.idioma ? T.idioma() : "pt"] || "pt-BR"; s.interimResults = true; s.continuous = false;
      base = t.value;
      s.onresult = ev => { if (s !== r) return; ouviu = true; t.value = junta([...ev.results].map(x => x[0].transcript).join("")); t.scrollTop = t.scrollHeight; mudou(); };
      s.onerror = ev => { if (s !== r || ["no-speech", "aborted"].includes(ev.error)) return; para(); recado(T(ev.error === "network" ? "Sem conexão" : ev.error === "not-allowed" ? "Microfone bloqueado" : "Use o microfone do teclado")); };
      s.onend = () => { if (s !== r || !ligado) return; vazias = ouviu ? 0 : vazias + 1; if (vazias >= 3 || t.value.length >= t.maxLength) return para(); try { liga(); } catch(e){ para(); } };
      s.start();
    }
    bt.onclick = () => { if (ligado) return para(); ligado = true; vazias = 0; pinta(); try { liga(); } catch(e){ para(); recado(T("Use o microfone do teclado")); } };
    pinta(); return {para, solta: () => { para(); r = null; }};
  }
  function escrever(){
    passou(); let lugar = onde(), r = ""; try { r = localStorage.getItem(LS) || ""; } catch(e){}
    const d = janela(T("Anotação para o Darcy"), "", `<div class="an-tela" data-tela></div><textarea maxlength="2000" placeholder="${esc(T("Erro, ideia ou o que achou"))}" aria-label="${esc(T("Anotação para o Darcy"))}"></textarea>
      <div class="an-pe">${SR ? `<button class="an-ic" type="button" data-mic>${ico(MIC)}</button>` : ""}<span class="an-m"></span><button class="btn" type="button" data-fechar>${esc(T("Fechar"))}</button><button class="btn primary" type="button" data-ok>${esc(T("Enviar"))}</button></div>`);
    const t = d.querySelector("textarea"), ok = d.querySelector("[data-ok]"); t.value = r; ok.disabled = !r.trim(); const mudou = () => { ok.disabled = !t.value.trim(); try { localStorage.setItem(LS, t.value); } catch(e){} };
    const mic = SR ? ditar(t, d.querySelector("[data-mic]"), mudou) : null; if (!mic || !matchMedia("(hover:none)").matches) t.focus();   /* no celular com microfone, o teclado não sobe sozinho */
    t.oninput = () => { if (mic) mic.solta(); mudou(); };   /* digitou: o ditado para */
    if (mic) d.addEventListener("close", mic.solta);
    /* tela da anotação: a do momento em que a pessoa abriu; tocar troca por uma das últimas ou escreve outra */
    const cx = d.querySelector("[data-tela]");
    function pintaTela(abre){
      cx.innerHTML = abre ? `<input type="text" maxlength="160" aria-label="${esc(T("Tela"))}">${telas().filter(x => x !== lugar).map(x => `<button class="an-op" type="button" data-t="${esc(x)}">${esc(x)}</button>`).join("")}`
        : `<button class="an-lg" type="button" title="${esc(T("Trocar a tela"))}"><span>${esc(lugar)}</span>${ico(EDITA)}</button>`;
      const i = cx.querySelector("input"); if (i){ i.value = lugar; i.focus(); i.oninput = () => { lugar = i.value.trim(); }; i.onkeydown = ev => { if (ev.key === "Enter"){ ev.preventDefault(); fechaTela(); t.focus(); } }; }
    }
    const doc = lugar, fechaTela = () => { if (!lugar) lugar = doc; pintaTela(false); };
    cx.onclick = ev => { const b = ev.target.closest("[data-t]"); if (b){ lugar = b.dataset.t; fechaTela(); return; } if (ev.target.closest(".an-lg")) pintaTela(true); };
    t.addEventListener("focus", () => { if (cx.querySelector("input")) fechaTela(); });
    pintaTela(false);
    ok.onclick = async () => {
      if (!lugar) lugar = doc;
      if (mic) mic.solta(); ok.disabled = true;
      try { await N.anotacoes.mandar({txt: t.value, onde: lugar, ap: aparelho()}); try { localStorage.removeItem(LS); } catch(e){} d.close(); recado(T("Enviado")); }
      catch(e){ ok.disabled = false; recado(T(e && e.message === "sem conta" ? "Entre na sua conta" : "Sem conexão")); }
    };
  }
  async function verTodas(){
    const d = janela(T("Anotações dos testadores"), `<button class="an-ic" type="button" data-cop title="${esc(T("Copiar tudo"))}" aria-label="${esc(T("Copiar tudo"))}" disabled>${ico(COPIAR)}</button><button class="btn" type="button" data-fechar>${esc(T("Fechar"))}</button>`, `<div data-l class="an-m">…</div>`), l = d.querySelector("[data-l]"), cop = d.querySelector("[data-cop]");
    let L; try { L = await N.anotacoes.listar(); } catch(e){ l.textContent = T("Sem conexão"); return; }
    const quando = x => new Date(x.em).toLocaleString(T.locale ? T.locale() : "pt-BR", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}), meta = (x, sem) => [x.u && !sem ? "@" + x.u : "", x.onde, x.ap, quando(x)].filter(Boolean).join(" · ");
    const pinta = () => { l.className = L.length ? "" : "an-m"; cop.disabled = !L.length; l.innerHTML = L.map(x => `<div class="an-l"><div><p>${esc(x.txt)}</p><span class="an-m">${x.u ? "@" + esc(x.u) + (window.QI_SELO ? QI_SELO(x.uid) : "") + " · " : ""}${esc(meta(x, 1))}</span></div><button class="an-ic" type="button" data-res="${esc(x.id)}" title="${esc(T("Resolvido"))}" aria-label="${esc(T("Resolvido"))}">${ico(CERTO)}</button></div>`).join("") || esc(T("Nada ainda")); };
    pinta();
    cop.onclick = async () => { try { await navigator.clipboard.writeText(L.map(x => "- " + x.txt.trim() + "\n  (" + meta(x) + ")").join("\n")); recado(T("Copiado")); } catch(e){ recado(T("Não deu para copiar")); } };
    l.onclick = async ev => { const b = ev.target.closest("[data-res]"); if (!b) return; b.disabled = true; try { await N.anotacoes.resolver(b.dataset.res); L = L.filter(x => x.id !== b.dataset.res); pinta(); } catch(e){ b.disabled = false; recado(T("Sem conexão")); } };
  }
  const bt = document.createElement("button"); bt.id = "anBt"; bt.type = "button"; bt.innerHTML = ico(LAPIS); bt.hidden = true; bt.style.display = "none";
  bt.onclick = () => N.explorar.admin() ? verTodas() : escrever();
  document.body.appendChild(bt);
  /* só com conta: entrou ou saiu sem recarregar a página */
  const pinta = () => { const u = !!N.usuario(); bt.hidden = !u; bt.style.display = u ? "" : "none"; if (!u) return; if (u){ const n = T(N.explorar.admin() ? "Anotações dos testadores" : "Anotar"); bt.title = n; bt.setAttribute("aria-label", n);
    const te = !N.explorar.admin(); if (te !== bt.classList.contains("com-t")){ bt.classList.toggle("com-t", te); bt.innerHTML = ico(LAPIS) + (te ? "<span>" + esc(T("Anotar")) + "</span>" : ""); }   /* testador: com o nome, para achar */
    if (te) passou(); } };
  N.carregar().then(pinta, () => {}); window.addEventListener("qi-nuvem", pinta); setInterval(pinta, 4000);
})();
