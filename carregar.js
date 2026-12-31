/* Página da prova no site: acha a prova (importada neste aparelho ou publicada, destrancando com a chave),
   põe em window.PROVA e só então carrega o motor (motor.js). Acrescenta o botão de voltar à lista.
   Também monta as listas feitas de várias provas: "_geral" (Revisão geral), "_dia" (Revisão do dia, questões em
   qi-site:dia), "_ass" (Por assunto, questões em qi-site:assunto) e "mos-…" (mosaicos). */
(async function(){
  "use strict";
  const T = window.T || (s => s);   /* idioma.js (vem antes); sem ele, português */
  const pars = new URLSearchParams(location.search), id = pars.get("p");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));
  /* esqueleto enquanto a prova chega (2026-12-30): cobre a página ainda vazia; os blocos só aparecem depois de 150 ms */
  const esq = document.createElement("div"); esq.className = "esq-p"; esq.setAttribute("role", "status"); esq.setAttribute("aria-busy", "true");
  esq.innerHTML = `<div class="esq"><span class="lei">${esc(T("Carregando…"))}</span><div class="tp"><i></i><i></i></div><i class="br"></i><i></i><i></i><i style="width:65%"></i>${'<div class="al"><i></i><i></i></div>'.repeat(5)}</div>`;
  { const st = document.createElement("style");
    st.textContent = `.esq-p{position:fixed;inset:0;z-index:16;background:var(--bg);overflow:hidden;padding:calc(18px + env(safe-area-inset-top,0px)) 16px}
.esq{max-width:640px;margin:0 auto;display:grid;gap:12px;animation:esqVem .25s .15s both}
.esq i{display:block;height:14px;border-radius:7px;background:var(--surface-2);animation:esqPulsa 1.1s ease-in-out infinite alternate}
.esq .lei{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.esq .tp{display:grid;grid-template-columns:44px 1fr;gap:12px;align-items:center}.esq .tp i:first-child{height:44px;border-radius:12px}.esq .tp i+i{width:60%}
.esq .br{height:40px;border-radius:10px;margin:4px 0 14px}
.esq .al{display:grid;grid-template-columns:28px 1fr;gap:12px;align-items:center;margin-top:12px}.esq .al i:first-child{height:28px;border-radius:50%}.esq .al:nth-of-type(odd) i+i{width:80%}
@keyframes esqVem{from{opacity:0}} @keyframes esqPulsa{to{opacity:.5}}
@media (prefers-reduced-motion:reduce){.esq{animation-duration:1ms}.esq i{animation:none}}`;
    document.head.appendChild(st); document.body.appendChild(esq); }
  function falha(msg){
    esq.remove();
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

  /* premium (2026-12-24): o motor pergunta aqui. Modo prova no grátis: cota de listas (premium.cota, em nuvem.js) */
  const prem = window.QI_NUVEM && QI_NUVEM.premium;
  if (prem && id === "_geral" && !prem.pode("geral")){ location.replace("./?premium=geral"); return; }
  if (prem) window.QI_PREMIUM = {
    tem(k){ return prem.pode(k) || (k === "prova" && !virtual && prem.cota(k, id).tem); },   /* já é da pessoa: liga sozinho, sem gastar uso */
    pode(k){ return prem.pode(k) || (k === "prova" && !virtual && prem.cota(k, id).livre); },
    usar(k){
      if (k !== "prova" || virtual || this.tem(k)) return; prem.gastar(k, id);
      const c = prem.cota(k, ""), d = document.createElement("div"); d.className = "toast"; d.textContent = c.restam ? T("Grátis: restam {n}", {n: c.restam}) : T("Próximo grátis em {n} dias", {n: c.dias});
      document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
    },
    abrir(k){
      const n = k === "prova" ? prem.cota(k, id).dias : 0;
      const d = caixa(T("Modo prova"), `<p style="margin:0 0 4px">${esc(T("Caderno da banca e tempo oficial"))}</p>${n ? `<p style="margin:6px 0 4px;color:var(--muted);font-size:14px">${esc(n === 1 ? T("Próximo grátis em 1 dia") : T("Próximo grátis em {n} dias", {n}))}</p>` : ""}<div class="erro-pe"><button class="btn" type="button" data-nao>${esc(T("Agora não"))}</button><button class="btn primary" type="button" data-sim>${esc(T("Ver Premium"))}</button></div>`);
      d.querySelector("[data-sim]").onclick = () => { location.href = "./?premium=" + encodeURIComponent(k); }; d.showModal();
    }
  };

  let P = null, origem = null, proprias = new Set();   /* origem: questão da lista montada → [prova, questão]; proprias: listas que a pessoa mesma fez */
  try {
    const k = await QI.chaveValida();
    if (!virtual){
      P = await QI.provaInteira(id, k);
      if (!P){ if (!k){ location.replace("./"); return; } return falha(T("Removida do site")); }
      if (await QI.importadas.ler(id)) proprias.add(id);
      P.titulo = QI.org.nome(id, P.titulo);   /* nome que você deu à prova, se deu */
    } else {
      const imp = (await QI.importadas.listar()).map(r => ({id: r.prova.id, titulo: r.prova.titulo, qs: QI.qsDe(r.prova)}));
      const pub = k ? (await QI.catalogoCache(k)) : [];
      imp.forEach(e => proprias.add(e.id));
      const ids = new Set(imp.map(e => e.id)), lista = [...imp, ...pub.filter(e => !ids.has(e.id))];
      const nome = e => QI.org.nome(e.id, e.titulo);
      let partes = [], titulo, disciplina, tipo, m;
      if (id === "_geral"){
        tipo = "geral"; titulo = T("Revisão geral"); disciplina = {nome: T("Revisão geral"), icone: "camadas", cor: "#14325c"};
        for (const g of QI.geral.questoes(lista)){
          const Po = await QI.provaInteira(g.id, k); if (!Po) continue;
          partes.push({P: Po, qids: g.qids, bloco: esc(nome(lista.find(e => e.id === g.id) || Po))}   /* título é texto; bloco é HTML */);
        }
        if (!partes.length) return falha(T("Nada para revisar"));
      } else {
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
        if (tipo === "dia") partes.forEach(x => x.bloco = esc(QI.org.nome(x.P.id, x.P.titulo)));
        var desde = tipo === "dia" ? +m.desde || 0 : 0;
      }
      const v = QI.montarVirtual({id, titulo, disciplina, tipo, partes, desde});
      P = v.prova; if (id.startsWith("mos-") && m.sim && m.sim.t > 0){ P.simulado = true; P.tempo = m.sim.t; } window.QI_ARMAZEM = v.armazem;
      origem = {};
      for (const [q, [pid, qid]] of Object.entries(v.origem)){ const Po = partes.find(x => x.P.id === pid).P, q0 = Po.questoes.find(x => x.id === qid); origem[q] = {l: pid, q: qid, n: +q0.numero || 0, t: Po.titulo}; }
    }
  } catch(e){ return falha(e && e.message || String(e)); }

  /* ---------- avisar erro numa questão (2026-12-23) ----------
     O motor desenha o botão quando window.QI_ERRO existe. Vale para as listas do site e as recebidas por link (aut-lk-…);
     nas que a pessoa mesma fez, não aparece. Vai para avisos/ na nuvem; só o administrador lê. */
  const daQuestao = q => { if (origem) return origem[q]; const x = P.questoes.find(y => y.id === q); return x && {l: id, q, n: +x.numero || 0, t: P.titulo}; };
  if (window.QI_NUVEM && QI_NUVEM.configurada && QI_NUVEM.avisos) window.QI_ERRO = {
    tem(q){ const o = daQuestao(q); return !!o && (!proprias.has(o.l) || o.l.startsWith("aut-lk-")); },
    abrir(q){
      const o = daQuestao(q); if (!o) return;
      const recado = m => { const d = document.createElement("div"); d.className = "toast"; d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); };
      const d = caixa(T("Avisar erro"), `<div class="erro-tipos">${[["gabarito", "Gabarito"], ["texto", "Texto"], ["imagem", "Imagem"], ["comentario", "Comentário"]].map(([v, t]) =>
          `<label><input type="radio" name="erroT" value="${v}"><span>${esc(T(t))}</span></label>`).join("")}</div>
        <textarea maxlength="200" rows="3" placeholder="${esc(T("Opcional"))}" aria-label="${esc(T("Avisar erro"))}"></textarea>
        <div class="erro-pe"><button class="btn" type="button" data-nao>${esc(T("Cancelar"))}</button><button class="btn primary" type="button" data-sim disabled>${esc(T("Enviar"))}</button></div>`);
      const sim = d.querySelector("[data-sim]"), tipo = () => (d.querySelector("input:checked") || {}).value;
      d.addEventListener("change", () => { sim.disabled = !tipo(); });
      sim.onclick = async () => {
        sim.disabled = true;
        try { const r = await QI_NUVEM.avisos.mandar({...o, tipo: tipo(), txt: d.querySelector("textarea").value}); d.close(); recado(T(r === "ja" ? "Já avisado" : "Enviado")); }
        catch(e){ sim.disabled = false; recado(T(e && e.message === "sem conta" ? "Entre na sua conta" : "Sem conexão")); if (e && e.message === "sem conta") d.close(); }
      };
      d.showModal();
    }
  };
  /* ---------- anotação da pessoa na questão (2026-12-23): fica em qi:_notas (QI.notas), sempre na questão da prova de origem ---------- */
  window.QI_NOTA = {
    tem(q){ const o = daQuestao(q); return !!o && !!QI.notas.ler(o.l, o.q); },
    abrir(q){
      const o = daQuestao(q); if (!o || document.querySelector(".erro-dlg")) return;
      const d = caixa(T("Anotação"), `<textarea maxlength="${QI.notas.MAX}" rows="6" aria-label="${esc(T("Anotação"))}"></textarea>
        <div class="erro-pe"><button class="btn" type="button" data-nao>${esc(T("Cancelar"))}</button><button class="btn primary" type="button" data-sim>${esc(T("Salvar"))}</button></div>`);
      const tx = d.querySelector("textarea"); tx.value = QI.notas.ler(o.l, o.q);
      const salvar = () => { QI.notas.gravar(o.l, o.q, tx.value, o.n, o.t); d.close();
        const b = document.querySelector(`[data-nota="${CSS.escape(q)}"]`); if (b) b.setAttribute("aria-pressed", String(window.QI_NOTA.tem(q))); };
      d.querySelector("[data-sim]").onclick = salvar;
      tx.addEventListener("keydown", ev => { if (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey)){ ev.preventDefault(); salvar(); } });
      d.showModal(); tx.focus(); tx.setSelectionRange(tx.value.length, tx.value.length);
    }
  };
  /* grifos da pessoa (2026-12-23): como as anotações, na questão da prova de origem (QI.grifos); o motor desenha */
  window.QI_GRIFO = {
    ler(ids){ const com = ids.map(q => [q, daQuestao(q)]).filter(x => x[1]), L = QI.grifos.ler(com.map(x => [x[1].l, x[1].q])), r = {}; com.forEach((x, i) => { if (L[i]) r[x[0]] = L[i]; }); return r; },
    gravar(m){ return QI.grifos.gravar(Object.keys(m).map(q => [daQuestao(q), m[q]]).filter(x => x[0]).map(([o, L]) => [o.l, o.q, L])); }
  };
  /* adiar (só na Revisão do dia): a questão volta amanhã */
  if (id === "_dia") window.QI_ADIAR = {
    tem(q){ const o = daQuestao(q); return !!o && QI.srs.adiada(o.l, o.q); },
    mudar(q){ const o = daQuestao(q); return !!o && QI.srs.adiar(o.l, o.q); }
  };
  /* caixa das duas: fecha no Cancelar, no Esc e tocando fora; as letras digitadas não chegam aos atalhos da prova */
  function caixa(titulo, corpo){
    const d = document.createElement("dialog"); d.className = "erro-dlg"; d.setAttribute("aria-label", titulo);
    d.innerHTML = `<h2>${esc(titulo)}</h2>${corpo}`;
    d.addEventListener("keydown", ev => ev.stopPropagation());
    d.addEventListener("mousedown", ev => { d._fora = ev.target === d; });
    d.addEventListener("click", ev => { const t = d.querySelector("textarea"); if (ev.target === d && d._fora && !(t && t.value !== t.defaultValue && t.value.trim())) d.close(); });   /* com texto escrito, tocar fora não perde nada */
    d.addEventListener("close", () => d.remove());
    d.querySelector("[data-nao]").onclick = () => d.close();
    document.body.appendChild(d); return d;
  }
  { const st = document.createElement("style");
    st.textContent = `.erro-dlg{border:1px solid var(--line);border-radius:16px;padding:20px;width:min(400px,calc(100vw - 24px));background:var(--bg);color:var(--ink)}
.erro-dlg::backdrop{background:rgba(0,0,0,.55)}.erro-dlg h2{font-size:18px;margin:0 0 14px}
.erro-tipos{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}
.erro-tipos label{position:relative;cursor:pointer}.erro-tipos input{position:absolute;opacity:0;inset:0;margin:0}
.erro-tipos span{display:grid;place-items:center;min-height:44px;border:1px solid var(--line);border-radius:var(--r);font-size:14.5px}
.erro-tipos input:checked+span{border-color:var(--accent);background:var(--accent);color:var(--accent-ink)}.erro-tipos input:focus-visible+span{outline:2px solid var(--accent);outline-offset:2px}
.erro-dlg textarea{width:100%;box-sizing:border-box;min-height:0;border:1px solid var(--line);border-radius:var(--r);padding:10px 12px;background:var(--surface);color:var(--ink);font:inherit;font-size:16px;resize:vertical}
.erro-pe{display:flex;gap:8px;justify-content:flex-end;margin-top:12px}
html.tec dialog[open]{position:fixed;inset:calc(var(--vvt) + 6px) 0 auto;margin:0 auto;max-height:calc(var(--vvh) - 12px)}`;
    document.head.appendChild(st); }

  /* ---------- estatística de quem usa o Darcy (2026-12-23): o total guardado no aparelho vale na hora; o novo chega por trás ---------- */
  if (window.QI_NUVEM && QI_NUVEM.configurada && QI_NUVEM.estat){
    let dados = QI_NUVEM.estat.guardada(); const cod = {};
    const listas = origem ? [...new Set(Object.values(origem).map(o => o.l))] : [id];
    await Promise.all(listas.map(async l => { cod[l] = await QI_NUVEM.estat.codigo(l).catch(() => null); }));
    const lista = l => (dados && cod[l] && dados[cod[l]]) || null;
    window.QI_ESTAT = {
      de(q, it){ const o = daQuestao(q), L = o && lista(o.l); return (L && L.q && L.q[origem ? it.replace(/^p\d+_/, "") : it]) || null; },
      n(){ const L = origem ? null : lista(id); return (L && L.n) || 0; }
    };
    QI_NUVEM.estat.ler().then(d => { if (d && d !== dados){ dados = d; window.dispatchEvent(new Event("qi-estat")); } }).catch(() => {});
  }

  /* parte à escolha (língua estrangeira…): sem escolha gravada, pergunta; aberta numa questão da outra opção, mostra a dela */
  { const E = virtual ? null : QI.escolha.ops(P);
    if (E){
      const M = new Map(P.questoes.map(q => [q.id, q.itens.map(i => i.id)])), alvo = pars.get("q"), dele = alvo && E.ops.find(o => o[1].includes(alvo));
      let op = dele ? dele[0] : QI.escolha.ler(id, E, q => M.get(q));
      if (!op) op = await new Promise(ok => {
        const d = caixa(T(E.nome || "Escolha"), `<div class="erro-tipos">${E.ops.map((o, i) => `<label><input type="radio" name="escOp" value="${i}"><span>${esc(T(o[0]))}</span></label>`).join("")}</div>
          <div class="erro-pe"><button class="btn" type="button" data-nao>${esc(T("Voltar"))}</button></div>`);
        let v = ""; d.addEventListener("change", ev => { v = E.ops[+ev.target.value][0]; QI.escolha.gravar(id, v); d.close(); });
        d.addEventListener("close", () => ok(v)); d.showModal();
      });
      if (!op){ location.href = "./" + (sessionStorage.getItem("qi-site:onde") || ""); return; }
      QI.escolha.aplicar(P, op);
    } }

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
  s.src = "motor.js?v=bfc395d745"; s.onload = s.onerror = () => esq.remove();
  document.body.appendChild(s);
})();
