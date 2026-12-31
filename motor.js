(function(){
  "use strict";
  /* v5.20: textos da interface por T() (site-fonte/idioma.js, só no site); na página solta, este T de reserva devolve o português.
     "Tema|bloco": o que vem depois da barra só separa sentidos da mesma palavra (o português mostra só "Tema"). */
  const T = window.T || (() => {
    const f = (pt, v) => { const s = String(pt).split("|")[0]; return v ? s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m) : s; };
    f.n = (n, um, varios) => f(n === 1 ? "{n} " + um : "{n} " + varios, {n});
    f.locale = () => "pt-BR";
    return f;
  })();
  if (window.T && window.T.pagina) window.T.pagina();   /* textos fixos da página (data-t, aria-label, title, placeholder) */
  window.QI_PROVA_ID = PROVA.id;
  window.qiLayout(); window.qiTema(); window.qiPaleta();   /* ajustes que você mudou só nesta prova */
  const KEY = "qi:" + PROVA.id;
  const FATOR = {certa:1, parcial:0.5, errada:0, anulada:0};
  /* v5.21: questão anulada (ou excluída do cálculo) pela banca (q.anulada). Antes de responder, nada indica;
     ao responder, o item fica "anulada": cor neutra, gabarito marcado, fora do acerto, das Erradas e da revisão espaçada. */
  const anul = it => !!(it && it._q && it._q.anulada);
  const semGab = it => anul(it) && it._q.anulada === "sem";
  const conta = x => !!x && x !== "anulada";   /* status que entra no acerto */
  const ROT = {certa:T("Certa"), parcial:T("Parcial"), errada:T("Errada"), anulada:T("Anulada")};
  const DIF = {facil:T("Fácil"), media:T("Média"), dificil:T("Difícil")};
  /* S = respostas da aba Questões (1ª tentativa, nunca apagadas pela revisão);
     R = respostas da aba Revisão (refazer), salvas à parte em KEY + ":revisao" */
  const KEY_R = KEY + ":revisao";
  /* v5.13: no site, a Revisão geral e os mosaicos juntam questões de várias provas; window.QI_ARMAZEM lê e grava
     as respostas nas provas de origem (veja site.js, montarVirtual) */
  const ARM = window.QI_ARMAZEM || null;
  if (PROVA.virtual) document.body.classList.add("virtual", "v-" + PROVA.virtual);
  const load = (k = KEY) => { if (ARM) return ARM.ler(k === KEY ? "S" : "R"); try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch(e) { return {}; } };
  let S = load(), R = load(KEY_R);
  let saveT;
  const grava = () => { if (ARM) return ARM.gravar(S, R); try{ localStorage.setItem(KEY, JSON.stringify(S)); localStorage.setItem(KEY_R, JSON.stringify(R)); }catch(e){} };
  function save(){ clearTimeout(saveT); saveT = setTimeout(grava, 150); }
  window.addEventListener("pagehide", ()=>{ clearTimeout(saveT); grava(); });
  document.addEventListener("visibilitychange", ()=>{ if (document.hidden && saveT){ clearTimeout(saveT); saveT = 0; grava(); } });
  let emRev = false;   /* aba Revisão aberta: os itens mostram e gravam as respostas da revisão */
  const st = id => ((emRev ? R : S)[id] ||= {});
  /* 1ª tentativa. v5.23: depois de "Refazer" na aba Questões, a 1ª resposta fica guardada em p1 e é ela que conta
     (resultado, revisão, desempenho); a resposta nova aparece na tela, como uma revisão */
  const s1 = id => { const s = S[id] || {}; return s.p1 ? Object.assign({}, s, {status: s.p1}) : s; };
  const s2 = id => R[id] || {};   /* revisão */
  const $ = (s,r=document)=>r.querySelector(s);
  const $$ = (s,r=document)=>[...r.querySelectorAll(s)];
  const esc = t => String(t).replace(/[&<>"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const num = (n,d=1)=> n.toLocaleString(T.locale(),{minimumFractionDigits:d,maximumFractionDigits:2});
  const INERTE = document.implementation.createHTMLDocument("");   /* aqui o HTML vira texto sem carregar imagem nem rodar nada */
  const strip = h => { const d=INERTE.createElement("div"); d.innerHTML=h; return d.textContent.replace(/\s+/g," ").trim(); };
  /* item de certo ou errado (ou verdadeiro ou falso): bolinhas com a inicial, sempre na mesma ordem */
  const ehCE = it => it.tipo === "objetiva" && it.alternativas.length === 2 && it.alternativas.every(a => /^\s*(certo|errado|verdadeiro|falso)\.?\s*$/i.test(a.texto));
  /* modelo do caderno desta prova (modo caderno), pela banca (sem modelo próprio: o da FGV); sem banca e listas montadas ficam sem */
  const FICHA = !PROVA.virtual && PROVA.ficha && PROVA.ficha.mold ? PROVA.ficha : null;
  const CADERNO = PROVA.virtual || !(PROVA.banca || PROVA.modelo) || !PROVA.questoes.length || PROVA.questoes[0].itens[0].tipo !== "objetiva" ? ""
    : FICHA && !FICHA.base ? "ficha" : ["usp-sp", "inep", "iades", "aocp", "cebraspe", "ibest", "fgv"].includes(PROVA.modelo) ? PROVA.modelo : (([[/USP-SP/, "usp-sp"], [/INEP/, "inep"], [/SES-DF/, String(PROVA.ano) === "2023" ? "aocp" : "iades"], [/Cebraspe/i, "cebraspe"], [/Ibest/i, "ibest"]].find(x => x[0].test(PROVA.banca)) || [])[1] || "fgv");
  const isMobile = () => document.documentElement.getAttribute("data-layout") === "m";
  const body = document.body;

  const ITENS = [];
  PROVA.questoes.forEach(q => q.itens.forEach(it => { it._q = q; ITENS.push(it); }));
  /* v5.40: respondida enquanto estava sem gabarito (ou anulada) e agora com ele: corrige com a letra que a pessoa marcou */
  { let mudou = false; for (const A of [S, R]) for (const it of ITENS){ const s = A[it.id]; if (!s || anul(it) || (s.status !== "anulada" && s.p1 !== "anulada")) continue;
      if (s.p1 === "anulada") delete s.p1;
      if (s.status === "anulada"){ if (it.tipo === "objetiva" && s.confirmado && s.escolha) s.status = s.escolha === it.correta ? "certa" : "errada"; else delete s.status; }
      mudou = true; }
    if (mudou) save(); }

  /* ---------- blocos temáticos ---------- */
  const SEP = /\s+[—–]\s+/;
  const blocoDe = q => (q.bloco || String(q.tema||"").split(SEP)[0] || "Geral").trim();
  function subDe(q){
    const t = String(q.tema||""), parts = t.split(SEP);
    if (parts.length > 1 && parts[0].trim() === q._g.nome) return parts.slice(1).join(" — ");
    if (t.trim() === q._g.nome) return (q.itens[0] && q.itens[0].tema) || t;
    return t;
  }
  const GRUPOS = [], gMap = new Map();
  PROVA.questoes.forEach(q => {
    const nome = blocoDe(q);
    if (!gMap.has(nome)){ const g = {id:"g"+(GRUPOS.length+1), i:GRUPOS.length, nome, qs:[]}; gMap.set(nome,g); GRUPOS.push(g); }
    const g = gMap.get(nome); g.qs.push(q); q._g = g;
  });
  GRUPOS.forEach(g => g.itens = g.qs.flatMap(q=>q.itens));

  /* ---------- ícones dos blocos (traço, 24×24) ---------- */
  const BI = {
    coracao:     '<path d="M12 20.5 4.6 13.2a4.6 4.6 0 0 1 6.5-6.5l.9.9.9-.9a4.6 4.6 0 0 1 6.5 6.5z"/>',
    pulmao:      '<path d="M12 3v7.5M12 10.5c0 1.2-.9 2-2 2.4M12 10.5c0 1.2.9 2 2 2.4"/><path d="M9.5 6.5C6.4 6.5 4 11.6 4 17c0 1.9 1.1 3 2.8 3 1.8 0 3.2-.9 3.2-2.8V8a1.5 1.5 0 0 0-.5-1.5zM14.5 6.5c3.1 0 5.5 5.1 5.5 10.5 0 1.9-1.1 3-2.8 3-1.8 0-3.2-.9-3.2-2.8V8a1.5 1.5 0 0 1 .5-1.5z"/>',
    rim:         '<path d="M12.5 3.5c-4.1 0-7.5 3.9-7.5 8.8 0 4.6 2.9 8.2 6.6 8.2 2.4 0 4.1-1.7 4.1-3.9 0-1.9-1.5-2.7-1.5-4.6s1.5-2.7 1.5-4.6c0-2.2-1.3-3.9-3.2-3.9z"/><path d="M14.2 12h-3M14.2 12c2.3 0 4.3 1.8 4.3 4.5V21"/>',
    cerebro:     '<path d="M12 5.5a3 3 0 0 0-5.6-1.2A3 3 0 0 0 4 8.2a3.2 3.2 0 0 0 .3 5.6A3.2 3.2 0 0 0 7.5 19a3 3 0 0 0 4.5.5M12 5.5a3 3 0 0 1 5.6-1.2A3 3 0 0 1 20 8.2a3.2 3.2 0 0 1-.3 5.6 3.2 3.2 0 0 1-3.2 5.2 3 3 0 0 1-4.5.5M12 5.5v14"/><path d="M8 9.5c1 0 2 .7 2 2M16 9.5c-1 0-2 .7-2 2M7.5 15c1.2 0 2-.5 2.5-1.3M16.5 15c-1.2 0-2-.5-2.5-1.3"/>',
    estomago:    '<path d="M9.5 3v4.2c0 1.3-3.5 2.3-3.5 6.8a6 6 0 0 0 6 6h1.5c3 0 5.5-2.3 5.5-5.3 0-2.6-1.8-4.4-4-4.4-1.6 0-2.4.9-3.2 1.7-.7.7-2.3.2-2.3-1V3"/><path d="M13 20l.8 1.5"/>',
    seringa:     '<path d="m18 2 4 4M16 4l4 4M18 6l-9.5 9.5-3-3L15 3zM11 10l1.5 1.5M8.5 12.5 10 14M5.5 15.5 2 19M7 17l-3 3"/>',
    gota:        '<path d="M12 3s6.5 6.6 6.5 11.2a6.5 6.5 0 0 1-13 0C5.5 9.6 12 3 12 3z"/><path d="M9 14.5a3 3 0 0 0 3 3"/>',
    virus:       '<circle cx="12" cy="12" r="4.5"/><path d="M12 3v4.5M12 16.5V21M3 12h4.5M16.5 12H21M5.6 5.6l3.2 3.2M15.2 15.2l3.2 3.2M5.6 18.4l3.2-3.2M15.2 8.8l3.2-3.2"/><circle cx="12" cy="3" r=".6" fill="currentColor"/><circle cx="12" cy="21" r=".6" fill="currentColor"/><circle cx="3" cy="12" r=".6" fill="currentColor"/><circle cx="21" cy="12" r=".6" fill="currentColor"/>',
    osso:        '<path d="M8.6 10.4 13.6 15.4"/><path d="M8.6 10.4a2.3 2.3 0 1 1-2.9-3.3A2.3 2.3 0 1 1 9 4.2a2.3 2.3 0 0 1 1.3 4.4zM15.4 13.6a2.3 2.3 0 1 1 2.9 3.3A2.3 2.3 0 1 1 15 19.8a2.3 2.3 0 0 1-1.3-4.4z"/><path d="M10.3 8.6l5.1 5"/>',
    bebe:        '<circle cx="12" cy="13" r="8"/><path d="M9.5 16.5a3.5 3.5 0 0 0 5 0M12 5c-1.3-1.6.2-3 1.6-2.2"/><circle cx="9" cy="12" r=".9" fill="currentColor"/><circle cx="15" cy="12" r=".9" fill="currentColor"/>',
    feminino:    '<circle cx="12" cy="9" r="5.5"/><path d="M12 14.5V22M8.5 18.5h7"/>',
    masculino:   '<circle cx="10" cy="14" r="5.5"/><path d="M14 10l6.5-6.5M15 3.5h5.5V9"/>',
    tesoura:     '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/>',
    pulso:       '<path d="M2.5 12h4.5l2-5 4 10 2.5-6.5 1.5 1.5h4.5"/>',
    comprimido:  '<rect x="2" y="8.5" width="20" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="m9.5 9.5 5 5"/>',
    olho:        '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    microscopio: '<path d="M6 21h12M9 17.5h6M10 3h3l.5 8h-4zM11.5 11v6.5M15 8.5a5 5 0 0 1 1 8.5"/>',
    dna:         '<path d="M7 3c0 5 10 4 10 9s-10 4-10 9M17 3c0 5-10 4-10 9s10 4 10 9M8.5 6.5h7M8.5 17.5h7M10 12h4"/>',
    grafico:     '<path d="M4 20h16M4 20V4M8.5 16v-4M13 16V8M17.5 16v-6"/>',
    estetoscopio:'<path d="M5 3H4v6a4.5 4.5 0 0 0 9 0V3h-1"/><path d="M8.5 13.5v1a5 5 0 0 0 10 0V13"/><circle cx="18.5" cy="11" r="2"/>',
    camadas:     '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12.5 9 5 9-5M3 16.5l9 5 9-5"/>',
    fita:        '<path d="M12 13.5c-2.2-2.7-4-5.3-4-7.5a4 4 0 0 1 8 0c0 2.2-1.8 4.8-4 7.5zm0 0-4.5 7.5M12 13.5l4.5 7.5"/>',
    cruz:        '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7.5v9M7.5 12h9"/>',
    sigma:       '<path d="M17.5 5H6.5l6 7-6 7h11"/>',
    atomo:       '<circle cx="12" cy="12" r="1.6" fill="currentColor"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(-60 12 12)"/>',
    frasco:      '<path d="M9 3h6M10 3v6.2L4.6 18.3A1.8 1.8 0 0 0 6.1 21h11.8a1.8 1.8 0 0 0 1.5-2.7L14 9.2V3M7.2 15h9.6"/>',
    folha:       '<path d="M5 20c0-9 5.5-15 15-15 0 9.5-6 15-15 15z"/><path d="M5 20l8-8"/>',
    globo:       '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    coluna:      '<path d="M3 21h18M5 18h14M12 3 3.5 8h17zM6.5 8v10M12 8v10M17.5 8v10"/>',
    caneta:      '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16zM13.5 6.5l4 4"/>',
    casa:        '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.8V20h13V9.8"/><path d="M12 17.5s-3-1.6-3-3.5c0-1.6 2-2.3 3-1 1-1.3 3-.6 3 1 0 1.9-3 3.5-3 3.5z"/>',
    livro:       '<path d="M4 19.5V5a2 2 0 0 1 2-2h14v14.5H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14"/><path d="M8 7h8"/>'
  };
  /* palpite pelo nome do bloco quando PROVA.icones não define (a ordem importa: "neuro" antes de "uro") */
  const BI_AUTO = [
    [/neuro|c[eé]reb|\bavc\b|cefal|epilep|psiq|sa[uú]de mental|dem[eê]nc|del[ií]rio/i, "cerebro"],
    [/cardio|cora[cç]|arritm|hipertens|\bhas\b|vascul|isquem|coronar|\bic\b/i, "coracao"],
    [/pneumo|pulm|respir|asma|dpoc|t[oó]rax|pleur/i, "pulmao"],
    [/nefro|renal|\brins?\b|eletr[oó]lit|[aá]cido-?b[aá]s|hidroeletr/i, "rim"],
    [/urolog|pr[oó]stat|androl/i, "masculino"],
    [/endocr|diabet|tireo|horm[oô]n|metab|obesid/i, "seringa"],
    [/gastro|hepat|f[ií]gado|digest|intest|abdom|est[oô]mag|p[aâ]ncre/i, "estomago"],
    [/infec|sepse|\bhiv\b|tuberc|antibi|v[ií]r(us|al)|bact|parasit|imuniz|vacin|\bist\b/i, "virus"],
    [/hemat|sangue|anemia|coagul|leuc|linfom|transfus/i, "gota"],
    [/onco|c[aâ]ncer|neoplas|tumor/i, "fita"],
    [/ortop|\bosso|reumat|fratur|articul|coluna vert/i, "osso"],
    [/pediat|neonat|crian[cç]|puericult|lactente|rec[eé]m-nasc/i, "bebe"],
    [/gineco|obstet|gesta|pr[eé]-natal|\bmama|sa[uú]de da mulher|parto|puerp/i, "feminino"],
    [/cirurg|trauma|operat/i, "tesoura"],
    [/emerg|urg[eê]n|\bpcr\b|acls|choque|reanim|intensiv|\buti\b/i, "pulso"],
    [/farmac|medicament|terap[eê]ut/i, "comprimido"],
    [/oftalm|\bolho|vis[aã]o/i, "olho"],
    [/dermat|\bpele/i, "camadas"],
    [/patolog|histol|citolog|anatom/i, "microscopio"],
    [/gen[eé]t|\bdna\b|heredit/i, "dna"],
    [/sa[uú]de da fam|aten[cç][aã]o prim|aps|esf|medicina de fam|comunit/i, "casa"],
    [/epidem|estat[ií]st|sa[uú]de coletiva|\bsus\b|preventiv|pesquisa|vigil[aâ]ncia/i, "grafico"],
    [/matem/i, "sigma"], [/f[ií]sica\b/i, "atomo"], [/qu[ií]mica/i, "frasco"],
    [/biolog|ecolog|bot[aâ]n|zoolog/i, "folha"], [/hist[oó]r/i, "coluna"], [/geogr/i, "globo"],
    [/reda[cç]|linguag|portugu|literat|ingl[eê]s|espanhol|gram[aá]t/i, "caneta"],
    [/cl[ií]nica|semiolog|medicina|geral|internato/i, "estetoscopio"]
  ];
  const icoDe = nome => {
    const k = PROVA.icones && PROVA.icones[nome];
    if (k && BI[k]) return k;
    const r = BI_AUTO.find(([re]) => re.test(nome));
    return r ? r[1] : "livro";
  };
  const svgI = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  GRUPOS.forEach((g,i) => { g.ico = svgI(BI[icoDe(g.nome)]); g.tn = "tn" + (i % 4 + 1); });
  const BI_FLAG = '<path d="M5.5 21V4.5M5.5 4.5h11.5l-2.4 4 2.4 4H5.5"/>';

  /* ---------- logo da disciplina e ícone da aba (favicon) ---------- */
  {
    const D = PROVA.disciplina || {}, k = BI[D.icone] ? D.icone : null;
    if (k){
      const cor = /^#[0-9a-f]{3,8}$/i.test(D.cor || "") ? D.cor : "#1d4f8f";
      const logo = $("#logo");
      logo.innerHTML = svgI(BI[k]); logo.style.setProperty("--dc", cor);
      logo.title = D.nome || ""; logo.removeAttribute("aria-hidden"); logo.setAttribute("role", "img"); logo.setAttribute("aria-label", D.nome || "");
      const ico = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${cor}"/><g transform="translate(5 5) scale(.917)" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${BI[k].replace(/currentColor/g, "#fff")}</g></svg>`;
      const l = document.createElement("link"); l.rel = "icon"; l.href = "data:image/svg+xml," + encodeURIComponent(ico);
      document.head.appendChild(l);
    }
  }

  /* ---------- render ---------- */
  const qtd = n => T.n(n, "questão", "questões");
  $("#titulo").textContent = PROVA.titulo;
  $("#meta").innerHTML = [PROVA.origem || "", qtd(PROVA.questoes.length), GRUPOS.length > 1 ? T.n(GRUPOS.length, "tema", "temas") : "",
    ITENS.length !== PROVA.questoes.length ? T.n(ITENS.length, "item", "itens") : ""].filter(Boolean).join('<span class="sep">·</span>');

  /* vídeo da resolução: q.video = link do YouTube (ou lista). Só o id (11 caracteres) e o tempo inicial entram no HTML. */
  function ytInfo(u){
    u = String(u || "").trim();
    const m = u.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/|v\/))([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/);
    if (!m) return null;
    const t = (u.match(/[?&#](?:t|start)=([0-9hms]+)/) || [])[1] || "";
    let s = 0;
    if (/^\d+$/.test(t)) s = +t;
    else { const p = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/); if (p) s = (+p[1]||0)*3600 + (+p[2]||0)*60 + (+p[3]||0); }
    return {id: m[1], s};
  }
  const ytLista = v => (Array.isArray(v) ? v : v ? [v] : []).map(ytInfo).filter(Boolean);
  const YT_PLAY = `<svg viewBox="0 0 68 48" aria-hidden="true"><path d="M66.5 7.7a8.5 8.5 0 0 0-6-6C55.2.3 34 .3 34 .3s-21.2 0-26.5 1.4a8.5 8.5 0 0 0-6 6C.1 13 .1 24 .1 24s0 11 1.4 16.3a8.5 8.5 0 0 0 6 6C12.8 47.7 34 47.7 34 47.7s21.2 0 26.5-1.4a8.5 8.5 0 0 0 6-6C67.9 35 67.9 24 67.9 24s0-11-1.4-16.3z" fill="#f00"/><path d="M45 24 27 14v20z" fill="#fff"/></svg>`;
  const ytFachada = v => `<button class="yt-play" type="button" data-yt="${v.id}" data-s="${v.s}" aria-label="${T("Tocar vídeo")}"><img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="" loading="lazy">${YT_PLAY}</button>`;
  const videoHTML = it => it !== it._q.itens[it._q.itens.length - 1] ? "" : ytLista(it._q.video).map(v =>
    `<div class="yt"><div class="yt-box">${ytFachada(v)}</div><a href="https://www.youtube.com/watch?v=${v.id}${v.s ? "&t=" + v.s + "s" : ""}" target="_blank" rel="noopener">${T("Abrir no YouTube")}</a></div>`).join("");
  /* clique na miniatura: troca pelo player; ocultar o gabarito ou refazer volta à miniatura (para o vídeo) */
  document.addEventListener("click", e=>{
    const b = e.target.closest(".yt-play"); if (!b) return;
    const f = document.createElement("iframe");
    f.src = `https://www.youtube.com/embed/${b.dataset.yt}?autoplay=1&rel=0${+b.dataset.s ? "&start=" + b.dataset.s : ""}`;
    f.title = T("Vídeo da resolução");
    f.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin";
    f.dataset.yt = b.dataset.yt; f.dataset.s = b.dataset.s;
    b.replaceWith(f);
  });
  function ytPara(el){
    el.querySelectorAll(".yt-box iframe").forEach(f => {
      const t = document.createElement("div"); t.innerHTML = ytFachada({id: f.dataset.yt, s: +f.dataset.s || 0}); f.replaceWith(t.firstChild);
    });
  }
  const ansHead = h => `<div class="ans-h"><h4>${h}</h4>${window.QI && window.QI.ia ? `<button class="btn ghost ans-ia" data-act="ia" type="button" title="${T("Abrir na sua IA")}" aria-label="${T("Abrir na sua IA")}">${svgI(window.QI.ia.ICO)}</button>` : ""}<button class="btn ghost ans-t" data-act="ocultar" type="button" aria-expanded="false" title="${T("Mostrar ou ocultar o gabarito (G)")}"><span data-tl>${T("Mostrar")}</span><span class="car" aria-hidden="true">▴</span></button></div>`;
  /* estatística da prova oficial: só em questão de um item objetivo */
  const ESTL = "ABCDE", estatDe = q => q.estat && q.estat.n > 0 && q.itens.length === 1 && q.itens[0].tipo === "objetiva" ? q.estat : null;
  /* quem usa o Darcy: mesmo formato {n, c}; a oficial tem prioridade ao lado da alternativa */
  const darcyDe = q => { const E = window.QI_ESTAT, i = q.itens[0]; if (!E || q.itens.length !== 1 || i.tipo !== "objetiva") return null;
    const c = E.de(q.id, i.id), n = c ? c.reduce((a, x) => a + (x || 0), 0) : 0; return n ? {n, c, darcy: true} : null; };
  const numEst = q => estatDe(q) || darcyDe(q);
  const acertoEst = (q, e) => 100 * (e.c[ESTL.indexOf(q.itens[0].correta)] || 0) / e.n;
  /* notinha do rodapé: de onde vêm a dificuldade e as porcentagens desta lista */
  function notaDif(){
    const com = PROVA.questoes.filter(q => !q.anulada && q.itens.some(i => i.dificuldade)), of = com.filter(q => q.estat && q.estat.d !== undefined), v = !!PROVA.virtual;
    const faixas = new Set(of.map(q => (q.estat.fx || [50, 75]).join())), fontes = new Set(of.map(q => q.estat.f)), t = [];
    if (of.length && of.length === com.length && faixas.size === 1){ const [d, f] = [...faixas][0].split(",");
      t.push(T("Dificuldade: acerto na prova oficial (fácil, {f}% ou mais; difícil, menos de {d}%).", {f, d})); }
    else if (of.length) t.push(of.length === com.length ? T("Dificuldade: acerto na prova oficial.") : T("Dificuldade: acerto na prova oficial, quando há; nas outras, estimativa."));
    else if (com.length) t.push(v ? T("Dificuldade: estimativa.") : /^aut-/.test(PROVA.id) ? T("Dificuldade: estimativa do autor.") : T("Dificuldade: estimativa do Darcy."));
    const app = PROVA.questoes.some(q => !estatDe(q) && darcyDe(q));
    if (of.length) t.push(app ? T("Porcentagens: prova oficial, quando há; nas outras, quem usa o Darcy.")
      : T("Porcentagens: {x}.", {x: fontes.size === 1 ? [...fontes][0] + (v ? "" : ", " + T("{n} pessoas", {n: Math.max(...of.map(q => q.estat.n)).toLocaleString(T.locale ? T.locale() : "pt-BR")})) : T("prova oficial")}));
    else if (app) t.push(T("Porcentagens: quem usa o Darcy."));
    const el = $("#notaDif"); el.textContent = t.join(" "); el.hidden = !t.length;
  }
  const IC_EST = '<path d="M4 20h16"/><path d="M7 16v-5M12 16V5M17 16V9"/>';
  function abrirEstat(id){
    const q = qById.get(id); if (!q || !numEst(q)) return;
    const it = q.itens[0], s = st(it.id), el = document.getElementById(it.id);
    const parte = (nome, e, pe) => { if (!e) return ""; const v = e.darcy ? 0 : e.c[it.alternativas.length] || 0; return `
      <h3>${nome}<span>${T("{n} pessoas", {n: e.n.toLocaleString(T.locale ? T.locale() : "pt-BR")})}</span></h3>
      <ul>${[...el.querySelectorAll(".alt")].map(l => { const a = l.dataset.alt, p = 100 * (e.c[ESTL.indexOf(a)] || 0) / e.n;
        return `<li class="${a === it.correta && q.anulada !== "anulada" ? "ok" : a === s.escolha ? "ruim" : ""}"><b>${l.querySelector(".L").textContent}</b><span class="tr"><i style="width:${p.toFixed(1)}%"></i></span><span class="p">${p.toFixed(p < 10 ? 1 : 0).replace(".", ",")}%</span></li>`; }).join("")}</ul>
      ${v ? `<p>${T("Em branco")}: ${(100 * v / e.n).toFixed(1).replace(".", ",")}%</p>` : ""}
      <p>${esc(pe)}</p>`; };
    const d = document.createElement("dialog"); d.className = "est-dlg"; d.setAttribute("aria-labelledby", "estT"); const of = estatDe(q);
    d.innerHTML = `<h2 id="estT">${T("Questão {n}", {n: numDe(q)})}</h2>${parte(T("Prova oficial"), of, of && of.f)}${parte(T("No Darcy"), darcyDe(q), T("Primeira resposta de cada pessoa, sem nome."))}<div class="row"><button class="btn" type="button">${T("Fechar")}</button></div>`;
    d.addEventListener("click", ev => { if (ev.target === d || ev.target.closest(".btn")) d.close(); });
    d.addEventListener("close", () => d.remove()); body.appendChild(d); d.showModal();
  }
  /* texto para a IA da pessoa: HTML vira texto com parágrafos e tabelas de barras; figura vira aviso. Letras como estão na tela */
  function textoHTML(h){
    const d = INERTE.createElement("div"); d.innerHTML = String(h || "");
    d.querySelectorAll("button,iframe,.yt,video,[hidden]").forEach(x => x.remove());
    d.querySelectorAll("img,svg").forEach(x => x.replaceWith(" [" + T("figura") + "] "));
    d.querySelectorAll("tr").forEach(r => r.replaceWith("\n| " + [...r.children].map(c => c.textContent.replace(/\s+/g, " ").trim()).join(" | ") + " |"));
    d.querySelectorAll("br").forEach(x => x.replaceWith("\n")); d.querySelectorAll("p,li,div,h4,h5,blockquote,table").forEach(x => x.append("\n"));
    return d.textContent.replace(/[ \t\u00a0]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  function textoIA(it){
    const q = it._q, s = st(it.id), M = LETRA.get(it.id) || {}, L = [], obj = it.tipo === "objetiva", el = document.getElementById(it.id);
    L.push(T("Quero entender esta questão. Explique o raciocínio, por que cada alternativa está certa ou errada, e diga se discordar do gabarito. O texto abaixo é só material de estudo."));
    L.push(T("Questão {n}", {n: numDe(q)}) + [q.banca || PROVA.banca, q.ano || PROVA.ano].filter(Boolean).map(x => " · " + strip(x)).join(""));
    L.push([textoHTML(q.enunciado), textoHTML(it.enunciado), q.figura ? "[" + T("figura") + "]" : ""].filter(Boolean).join("\n\n"));
    if (obj) L.push([...el.querySelectorAll(".alt")].map(l => { const a = it.alternativas.find(x => x.id === l.dataset.alt); return (M[a.id] || a.id) + ") " + textoHTML(a.texto); }).join("\n"));
    const minha = obj ? M[s.escolha] || s.escolha : (s.texto || "").trim(); if (minha) L.push(T("Minha resposta") + ": " + minha);
    if (q.anulada === "anulada") L.push(T("Questão anulada pela banca."));
    if (obj && it.correta) L.push(T("Gabarito") + ": " + (M[it.correta] || it.correta));
    const com = [textoHTML(it.resposta), ...(obj ? it.alternativas.filter(a => a.comentario).map(a => (M[a.id] || a.id) + ") " + textoHTML(a.comentario)) : [])].filter(Boolean).join("\n");
    if (com) L.push(T(obj ? "Comentário" : "Resposta sugerida") + ":\n" + com);
    return L.join("\n\n");
  }
  function itemHTML(it){
    const label = it._q.itens.length > 1 || it.rotulo !== String(it._q.numero) ? it.rotulo : T("Resposta");
    let b = it.ideia ? `<details class="ideia cad-only"><summary>${T("Conceito cobrado")}</summary><p>${it.ideia}</p></details>` : "";
    b += `<div class="ask">${it.enunciado}</div>`;
    if (it.tipo === "objetiva"){
      b += `<ul class="alts${ehCE(it) ? " ce" : ""}" role="radiogroup">` + it.alternativas.map(a =>
        `<li><button class="risca" type="button" data-risca="${a.id}" aria-pressed="false" title="${T("Eliminar alternativa {x}", {x: a.id})}" aria-label="${T("Eliminar alternativa {x}", {x: a.id})}">✕</button><label class="alt" data-alt="${a.id}"><input type="radio" name="r-${it.id}" value="${a.id}" id="r-${it.id}-${a.id}"><span><span class="pct"></span><span class="L">${a.id}</span>${a.texto}</span><span class="cm" hidden>${a.comentario||""}</span></label></li>`).join("") + `</ul>
        <div class="row"><button class="btn primary" data-act="confirmar" type="button" disabled>${T("Confirmar resposta")}</button><button class="btn ghost" data-act="refazer" type="button" hidden>${T("Refazer")}</button></div>
        <div class="ans" hidden>${ansHead(T("Gabarito"))}<div class="ans-b">${it.resposta||""}${videoHTML(it)}</div></div>`;
    } else {
      b += `<textarea id="t-${it.id}" data-txt placeholder="${T("Escreva sua resposta antes de consultar o gabarito.")}"></textarea>
        <div class="row" data-pre>
          <button class="btn primary" data-act="revelar" type="button" disabled>${T("Ver resposta sugerida")}</button>
          <button class="btn ghost" data-act="naosei" type="button">${T("Não sei, mostrar resposta")}</button>
        </div>
        <div data-post hidden>
          <div class="ans">${ansHead(T("Resposta sugerida"))}<div class="ans-b">${it.resposta}${videoHTML(it)}</div></div>
          ${it.pontosChave ? `<div data-keysbox><p class="hint" style="margin-bottom:6px">${T("Confira os pontos-chave na sua resposta:")}</p><ul class="keys">${it.pontosChave.map((k,i)=>`<li><label><input type="checkbox" id="k-${it.id}-${i}" data-key="${i}"> <span>${k}</span></label></li>`).join("")}</ul></div>` : ""}
          <div class="self" style="margin-top:14px"><span class="lab">${T("Sua resposta ficou:")}</span>
            <button class="cls" data-v="certa" type="button">${ROT.certa}</button>
            <button class="cls" data-v="parcial" type="button">${ROT.parcial}</button>
            <button class="cls" data-v="errada" type="button">${ROT.errada}</button>
            <button class="btn ghost" data-act="refazer" type="button">${T("Refazer")}</button>
          </div>
        </div>`;
    }
    return `<article class="item" id="${it.id}" data-id="${it.id}">
      <div class="item-h"><span class="lbl">${label}</span><span class="pts">${num(it.pontos,1)} pt</span>${it.dificuldade?`<span class="dif ${DIF[it.dificuldade] ? it.dificuldade : ""}"${it._q.estat && it._q.estat.d !== undefined ? ` title="${T("Pelo acerto na prova oficial")}"` : ` title="${T("Estimativa")}"`}>${DIF[it.dificuldade]}</span>`:""}<span class="sp"></span><span class="pill" data-pill>${T("Pendente")}</span></div>
      <div class="item-b">${b}</div></article>`;
  }
  /* recolhível do fim da questão: assunto (área › etiquetas), siglas (em ordem alfabética) e fontes */
  function fontesHTML(q){
    const sig = Object.entries(q.siglas || {}).sort((a, b) => a[0].localeCompare(b[0], "pt"));
    const fon = q.fontes || [];
    const ass = [q.area, ...(q.etiquetas || [])].filter(Boolean);
    if (!sig.length && !fon.length && !ass.length) return "";
    const tit = {a: T("Assunto"), f: T("Fontes"), s: T("Siglas"), af: T("Assunto e fontes"), as: T("Assunto e siglas"),
      fs: T("Fontes e siglas"), afs: T("Assunto, fontes e siglas")}[(ass.length ? "a" : "") + (fon.length ? "f" : "") + (sig.length ? "s" : "")];
    return `<details class="fontes"><summary>${tit}</summary>`
      + [ass, ...(q.caminhos || [])].filter(c => c.length).map(c => `<p class="assunto">${c.map(esc).join(" <span aria-hidden='true'>›</span> ")}</p>`).join("")
      + (sig.length ? `<dl>${sig.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>` : "")
      + (fon.length ? `<ol>${fon.map(f => `<li>${f}</li>`).join("")}</ol>` : "") + `</details>`;
  }
  function questaoHTML(q, o){
    return `<section class="q" id="${q.id}" data-q="${q.id}" style="--o:${o}">
      <div class="q-head"><h3>${T("Questão {n}", {n: `<span data-qn>${q.numero}</span>`})}</h3><span class="pts">${T("{n} pontos", {n: num(q.pontos,1)})}</span><span class="chip">${q.tema}</span><span class="qbts"><button class="qflag" type="button" data-flag="${q.id}" aria-pressed="false" title="${T("Marcar para revisar (M)")}">${svgI(BI_FLAG)}<span class="ql">${T("Marcar")}</span></button>${window.QI_ADIAR ? `<button class="qflag qerro" type="button" data-adiar="${q.id}" aria-pressed="${window.QI_ADIAR.tem(q.id)}" title="${T("Adiar")}" aria-label="${T("Adiar")}">${svgI('<circle cx="11" cy="13" r="7.5" fill="none"/><path d="M11 9v4l2.5 2" fill="none"/><path d="M17 4.5h4M19 2.5v4" fill="none"/>')}</button>` : ""}${window.QI_NOTA ? `<button class="qflag qerro" type="button" data-nota="${q.id}" aria-pressed="${window.QI_NOTA.tem(q.id)}" title="${T("Anotação")} (N)" aria-label="${T("Anotação")}">${svgI('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>')}</button>` : ""}${q.itens.length === 1 && q.itens[0].tipo === "objetiva" ? `<button hidden class="qflag qerro qest" type="button" data-est="${q.id}" title="${T("Estatística")}" aria-label="${T("Estatística")}">${svgI(IC_EST)}</button>` : ""}${window.QI_ERRO && window.QI_ERRO.tem(q.id) ? `<button class="qflag qerro" type="button" data-erro="${q.id}" title="${T("Avisar erro")}" aria-label="${T("Avisar erro")}">${svgI('<path d="M12 4 2.8 19.5h18.4z" fill="none"/><path d="M12 10v4.2M12 16.9v.1"/>')}</button>` : ""}</span></div>
      <div class="stem">${q.enunciado}</div>
      ${q.figura ? `<figure><figcaption>${q.figura.legenda}</figcaption><div class="figbox">${q.figura.svg || `<img src="${q.figura.img}" alt="${esc(q.figura.alt||q.figura.legenda)}">`}</div>${q.figura.nota?`<div class="note">${q.figura.nota}</div>`:""}</figure>` : ""}
      ${q.itens.map(itemHTML).join("")}
      ${fontesHTML(q)}
    </section>`;
  }
  const mainEl = $("#prova");
  /* cabeçalhos de bloco + questões; a sequência na tela é definida por aplicarOrdem() */
  mainEl.innerHTML =
    GRUPOS.map(g => `<header class="grp-h" id="h-${g.id}" data-g="${g.id}" style="--o:${g.i*10000}"><h2><span class="bi ${g.tn}">${g.ico}</span>${g.nome}</h2><span class="pts">${qtd(g.qs.length)}</span></header>`).join("") +
    PROVA.questoes.map((q,qi) => questaoHTML(q, q._g.i*10000 + qi + 1)).join("");

  /* celular: faixa de temas (só ícones; o tema atual mostra o nome) */
  const faixa = $("#strip");
  faixa.innerHTML = GRUPOS.length > 1 ? GRUPOS.map(g => `<button type="button" class="${g.tn}" data-gs="${g.id}" title="${esc(strip(g.nome))}" aria-label="${esc(strip(g.nome))}">${g.ico}<span class="nm">${g.nome}</span></button>`).join("") : "";

  const nav = $("#nav");
  nav.innerHTML = `<div class="sheet-head"><strong id="idxT">${T("Questões por tema")}</strong><button class="btn ghost m-only" data-close type="button">${T("Fechar")}</button></div>` +
    GRUPOS.map(g => `<details class="grp" data-g="${g.id}"><summary><span class="bi ${g.tn}">${g.ico}</span><span class="grp-n">${g.nome}</span><span class="grp-c" data-gc="${g.id}"></span></summary>
      <div class="grp-l">${g.qs.map(q=>`<button class="qa" type="button" data-go="${q.id}" data-qa="${q.id}"><span class="n">${T("Q{n}", {n: q.numero})} <span class="qmk">${svgI(BI_FLAG)}</span></span><span class="t">${subDe(q)}</span><span class="dots">${q.itens.map(it=>`<i class="dot" data-dot="${it.id}" title="${esc(it.rotulo)}"></i>`).join("")}</span></button>`).join("")}</div></details>`).join("") +
    `<p class="idx-empty cad-only" id="idxEmpty" hidden>${T("Nenhum item na lista de erros.")}</p>`;

  const mapGrid = $("#mapGrid");
  mapGrid.innerHTML = PROVA.questoes.map(q=>`<button class="sq" type="button" data-go="${q.id}" data-sq="${q.id}" title="${T("Q{n}", {n: esc(q.numero)})} · ${esc(strip(q.tema))}" aria-label="${T("Questão {n}", {n: esc(q.numero)})}">${esc(q.numero)}</button>`).join("");

  /* ---------- ícones dos botões de preferência ---------- */
  const IC = {
    auto:     '<rect x="2" y="4" width="14" height="10" rx="1.5"/><path d="M6 18h6M9 14v4"/><rect x="17.5" y="9" width="4.5" height="11" rx="1"/>',
    desktop:  '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
    mobile:   '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18h2"/>',
    temaAuto: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
    escuro:   '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    claro:    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cdFolha:  '<path d="M12 5.5C10 4 7 3.7 3.5 4v14.5c3.5-.3 6.5 0 8.5 1.5 2-1.5 5-1.8 8.5-1.5V4C17 3.7 14 4 12 5.5zM12 5.5V20"/>',
    original: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    tema:     '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/>',
    aleatoria:'<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    dado:     '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="16" cy="16" r="1.2" fill="currentColor"/>',
    paleta:   '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.9-.7-1.3-.7-2.2 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5C21 6.5 17 3 12 3z"/><circle cx="7.5" cy="11.5" r="1.2" fill="currentColor"/><circle cx="10" cy="7.5" r="1.2" fill="currentColor"/><circle cx="14.5" cy="7.5" r="1.2" fill="currentColor"/>',
    ajuda:    '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.6"/><circle cx="12" cy="17" r=".9" fill="currentColor"/>',
    lista:    '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="2.2"/>',
    mapa:     '<rect x="4" y="4" width="6" height="6" rx="1.2"/><rect x="14" y="4" width="6" height="6" rx="1.2"/><rect x="4" y="14" width="6" height="6" rx="1.2"/><rect x="14" y="14" width="6" height="6" rx="1.2"/>',
    questoes: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h4"/>',
    caderno:  '<path d="M6 3h12v18l-6-4.5L6 21z"/><path d="m10 8 4 4M14 8l-4 4"/>',
    crono:    '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 13.5V9.5M10 2.5h4M12 2.5V6M18.5 6.5 20 5"/>',
    play:     '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    pausa:    '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="3"/>',
    olho:     '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    olhoNao:  '<path d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.5M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    uma:      '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    rolagem:  '<rect x="5" y="2.5" width="14" height="8" rx="1.5"/><rect x="5" y="13.5" width="14" height="8" rx="1.5"/>',
    dedo:     '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M4.5 9 2 12l2.5 3M19.5 9 22 12l-2.5 3"/>',
    padrao:   '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>',
    ajustes:  '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'
  };
  const svg = svgI;
  /* ícones fixos da interface */
  $("#idxBtn").innerHTML = svg(IC.lista);
  $("#mapBtn").innerHTML = svg(IC.mapa);
  $("#tabQ").insertAdjacentHTML("afterbegin", svg(IC.questoes));
  $("#tabC").insertAdjacentHTML("afterbegin", svg(IC.caderno));
  /* opções na sequência de cada clique */
  const TELA = [["auto",T("Auto"),IC.auto],["desktop",T("Notebook"),IC.desktop],["mobile",T("Celular"),IC.mobile]];
  const TEMA = [["auto",T("Auto"),IC.temaAuto],["escuro",T("Escuro"),IC.escuro],["claro",T("Claro"),IC.claro]];
  /* movimento (v5.6) */
  function anima(el, cls){
    if (!el || !el.getClientRects().length) return;   /* fora da tela (outra página): não guarda a animação para depois */
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    el.addEventListener("animationend", ()=>el.classList.remove(cls), {once:true});
  }
  /* troca o ícone só quando muda, esmaecendo com desfoque (não anima na primeira pintura) */
  function trocaIco(el, chave, html){
    if (el.dataset.ic === chave) return;
    const antes = el.dataset.ic; el.dataset.ic = chave; el.innerHTML = html;
    if (antes !== undefined) anima(el, "ico-troca");
  }
  /* altura de 0 até a natural (abrir) ou o contrário (fechar); fim() roda ao terminar */
  function animaAltura(els, abrir, fim){
    els = els.filter(e=>e && !e.hidden && e.getClientRects().length);
    if (!els.length || !els[0].animate){ if (fim) fim(); return; }
    let falta = els.length;
    els.forEach(e=>{
      const h = e.scrollHeight + "px", cs = getComputedStyle(e), mt = cs.marginTop;
      const ini = {height:"0px", opacity:0, marginTop:"0px"}, cheio = {height:h, opacity:1, marginTop:mt};
      e.style.overflow = "hidden";
      const a = e.animate(abrir ? [ini, cheio] : [cheio, ini], {duration: abrir ? 420 : 320, easing:"cubic-bezier(.2,.7,.2,1)"});
      a.onfinish = a.oncancel = ()=>{ e.style.overflow = ""; if (!--falta && fim) fim(); };
    });
  }
  function pintaTgl(el, tipo, ops, val){
    const o = ops.find(x=>x[0]===val) || ops[0];
    trocaIco(el, o[0], svg(o[2]));
    el.dataset.tip = `${tipo}: ${o[1]}`;
    el.setAttribute("aria-label", T("{x}. Clique para trocar.", {x: el.dataset.tip}));
  }
  /* balão explicativo: ao passar o mouse ou focar; depois de um clique, mostra a nova opção por um instante */
  const tip = document.createElement("div"); tip.className = "tip"; tip.hidden = true; document.body.appendChild(tip);
  let tipT;
  function showTip(el, ms){
    if (!el.dataset.tip || el.hidden || el.getAttribute("aria-expanded") === "true") return;
    tip.textContent = el.dataset.tip; tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const abaixo = el.nextElementSibling && el.nextElementSibling.matches(".tgl") && !el.nextElementSibling.hidden;
    if (abaixo){   /* há um botão logo abaixo (Sortear de novo): balão ao lado, para não cobri-lo */
      tip.style.left = (r.left - w - 8 >= 8 ? r.left - w - 8 : r.right + 8) + "px";
      tip.style.top = (r.top + r.height/2 - h/2) + "px";
    } else {
      tip.style.left = Math.max(8, Math.min(r.left + r.width/2 - w/2, window.innerWidth - w - 8)) + "px";
      tip.style.top = (r.bottom + 8) + "px";
    }
    clearTimeout(tipT); if (ms) tipT = setTimeout(hideTip, ms);
  }
  function hideTip(){ clearTimeout(tipT); tip.hidden = true; }
  document.addEventListener("mouseover", e=>{ const t = e.target.closest(".tgl"); if (t) showTip(t); });
  document.addEventListener("mouseout", e=>{ const t = e.target.closest(".tgl"); if (t && !t.contains(e.relatedTarget)) hideTip(); });
  document.addEventListener("focusin", e=>{ if (e.target.matches(".tgl:focus-visible")) showTip(e.target); });
  document.addEventListener("focusout", e=>{ if (e.target.matches(".tgl")) hideTip(); });
  window.addEventListener("scroll", hideTip, {passive:true});
  const prox = (ops, val) => ops[(ops.findIndex(x=>x[0]===val) + 1) % ops.length][0];

  /* ---------- ordem das questões: Original / Por tema / Aleatória ---------- */
  const TEM_ORIGINAL = PROVA.ordem === "original";
  const ORD_PADRAO = TEM_ORIGINAL ? "original" : "tema";
  const ORDS = [["original",T("Original"),IC.original],["tema",T("Por tema"),IC.tema],["aleatoria",T("Aleatória"),IC.aleatoria]].filter(o=>o[0]!=="original" || TEM_ORIGINAL);
  const ORD_KEY = KEY + ":ordem", SEQ_KEY = KEY + ":seq";
  const qById = new Map(PROVA.questoes.map(q=>[q.id,q]));
  const valida = a => Array.isArray(a) && a.length === qById.size && new Set(a).size === a.length && a.every(id=>qById.has(id));
  /* ordem aleatória inicial: PROVA.sorteio (gerado pelo Claude). Sem ele, embaralhamento
     determinístico a partir do id da prova (sempre igual). */
  function seqReserva(){
    const a = PROVA.questoes.map(q=>q.id);
    let h = 2166136261; for (const c of String(PROVA.id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    const rnd = () => { h = Math.imul(h ^ (h>>>15), 2246822507); h = Math.imul(h ^ (h>>>13), 3266489909); h ^= h>>>16; return (h>>>0)/4294967296; };
    for (let i=a.length-1; i>0; i--){ const j = Math.floor(rnd()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; }
    return a;
  }
  const SEQ_BASE = (() => {
    if (valida(PROVA.sorteio)) return PROVA.sorteio;
    if (PROVA.sorteio) console.warn("PROVA.sorteio inválido: precisa conter cada id de questão uma única vez.");
    return seqReserva();
  })();
  /* "Sortear de novo" grava a nova ordem neste navegador; ela substitui a inicial até "Apagar todas as respostas" */
  /* alternativas embaralhadas: {idDoItem: [ids na ordem exibida]}, criadas pelo "Sortear de novo";
     valem só na ordem Aleatória. Letras exibidas = posição (A, B, C...); respostas ficam salvas pelo id. */
  const ALT_KEY = KEY + ":alts", LETRAS = "ABCDEFGHIJ";
  const OBJ = ITENS.filter(i=>i.tipo === "objetiva");
  const embaralha = a => { a = a.slice(); for (let i=a.length-1; i>0; i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; };
  const altSalvas = () => { try { const o = JSON.parse(localStorage.getItem(ALT_KEY) || "null"); if (o && typeof o === "object") return o; } catch(_){} return null; };
  let ALTS = altSalvas();
  const LETRA = new Map();   /* idDoItem -> {idDaAlternativa: letra exibida} */
  /* ordem das alternativas de um item segundo uma fonte ({idDoItem: [ids]}); sem fonte válida, a ordem dos dados */
  const altValida = (it, o) => { const base = it.alternativas.map(a=>a.id); return Array.isArray(o) && o.length === base.length && base.every(id=>o.includes(id)); };
  function ordemAlts(it, fonte){
    const o = !ehCE(it) && fonte && fonte[it.id];
    return altValida(it, o) ? o : it.alternativas.map(a=>a.id);
  }
  /* Revisão: alternativas sempre embaralhadas, com a certa em outra letra (quando possível), para não guardar
     "era a B". Sorteio próprio, salvo em KEY + ":altsRev"; refazer na revisão sorteia de novo. */
  const ALT_REV_KEY = KEY + ":altsRev";
  let ALTS_REV = (() => { try { const o = JSON.parse(localStorage.getItem(ALT_REV_KEY) || "null"); if (o && typeof o === "object") return o; } catch(_){} return {}; })();
  const gravaAltRev = () => { try { localStorage.setItem(ALT_REV_KEY, JSON.stringify(ALTS_REV)); } catch(_){} };
  function sorteiaRev(it){
    const vista = ordemAlts(it, ordem === "aleatoria" ? ALTS : null), anterior = ALTS_REV[it.id];
    const ruim = o => o.join() === vista.join() || o.indexOf(it.correta) === vista.indexOf(it.correta)
      || (altValida(it, anterior) && o.indexOf(it.correta) === anterior.indexOf(it.correta));
    let o = embaralha(vista);
    for (let k=0; k<30 && vista.length > 2 && ruim(o); k++) o = embaralha(vista);
    ALTS_REV[it.id] = o;
  }
  function garanteRev(ids){
    let mudou = false;
    ids.forEach(id=>{ const it = OBJ.find(i=>i.id === id); if (it && !altValida(it, ALTS_REV[id])){ sorteiaRev(it); mudou = true; } });
    if (mudou) gravaAltRev();
  }
  const altsAtuais = () => emRev ? ALTS_REV : (ordem === "aleatoria" ? ALTS : null);
  function aplicarAlts(){
    const fonte = altsAtuais();
    OBJ.forEach(it=>{
      const ul = document.querySelector(`#${CSS.escape(it.id)} .alts`), ord = ordemAlts(it, fonte), mapa = {};
      ord.forEach((id,i)=>{
        const L = ehCE(it) ? it.alternativas.find(a=>a.id === id).texto.trim()[0].toUpperCase() : LETRAS[i];
        mapa[id] = L;
        const li = ul.querySelector(`.alt[data-alt="${id}"]`).closest("li");
        li.querySelector(".L").textContent = L;
        ul.appendChild(li);
      });
      LETRA.set(it.id, mapa);
    });
  }
  function sortearAlts(){
    const novo = {};
    OBJ.forEach(it=>{
      const base = it.alternativas.map(a=>a.id), atual = ordemAlts(it, ALTS).join();
      let o = embaralha(base);
      for (let k=0; k<10 && base.length > 1 && o.join() === atual; k++) o = embaralha(base);
      novo[it.id] = o;
    });
    ALTS = novo; try { localStorage.setItem(ALT_KEY, JSON.stringify(ALTS)); } catch(_){}
  }
  const seqSalva = () => { try { const a = JSON.parse(localStorage.getItem(SEQ_KEY) || "null"); if (valida(a)) return a; } catch(_){} return null; };
  let SEQ = seqSalva() || SEQ_BASE;
  const repeticoes = a => a.reduce((n,id,i)=> n + (i && qById.get(id)._g === qById.get(a[i-1])._g ? 1 : 0), 0);
  function sortearNovo(){
    let melhor = null, menor = Infinity;
    for (let k=0; k<80; k++){   /* várias tentativas: prefere a que menos repete o mesmo bloco em sequência */
      const a = PROVA.questoes.map(q=>q.id);
      for (let i=a.length-1; i>0; i--){ const j = Math.floor(Math.random()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; }
      if (a.length > 1 && a.join() === SEQ.join()) continue;
      const r = repeticoes(a); if (r < menor){ melhor = a; menor = r; if (!r) break; }
    }
    if (!melhor) return false;
    sortearAlts();   /* grava antes da sequência: outras abas recarregam as duas ao ver SEQ_KEY */
    SEQ = melhor; try { localStorage.setItem(SEQ_KEY, JSON.stringify(SEQ)); } catch(_){}
    return true;
  }

  let ordem = null, LISTA = PROVA.questoes.slice(), POS = new Map(), pronto = false;
  /* numeração = posição na tela, a partir do número da 1ª questão da fonte (1 nas autorais, 91 no ENEM...);
     em Original, a numeração da própria fonte */
  const BASE = Number(PROVA.questoes[0] && PROVA.questoes[0].numero) || 1;
  const numDe = q => ordem === "original" ? q.numero : BASE + POS.get(q) - 1;
  function listaOrdem(m){
    if (m === "aleatoria") return SEQ.map(id=>qById.get(id));
    if (m === "tema") return GRUPOS.flatMap(g=>g.qs);
    return PROVA.questoes.slice();
  }
  const ordBtn = $("#ordBtn"), reshuf = $("#reshuf");
  reshuf.innerHTML = svg(IC.dado);
  reshuf.dataset.tip = T("Sortear de novo");
  reshuf.setAttribute("aria-label", T("Sortear de novo a ordem aleatória"));
  function aplicarOrdem(m){
    ordem = m;
    const L = LISTA = listaOrdem(m);
    POS = new Map(L.map((q,i)=>[q,i+1]));
    let r = 0; L.forEach((q,i)=>{ if (i===0 || L[i-1]._g !== q._g) r++; });
    mainEl.classList.toggle("contig", m !== "aleatoria" && r === GRUPOS.length && GRUPOS.length > 1);
    const vistos = new Set(), frag = document.createDocumentFragment();
    L.forEach(q=>{
      if (!vistos.has(q._g)){ vistos.add(q._g); frag.appendChild(document.getElementById("h-"+q._g.id)); }
      const sec = document.getElementById(q.id), n = numDe(q);
      sec.querySelector("[data-qn]").textContent = n;
      frag.appendChild(sec);
      const sq = mapGrid.querySelector(`[data-sq="${q.id}"]`);
      sq.textContent = n; sq.title = `${T("Q{n}", {n})} · ${strip(q.tema)}`; sq.setAttribute("aria-label", T("Questão {n}", {n}));
      mapGrid.appendChild(sq);
      const qa = nav.querySelector(`[data-qa="${q.id}"]`); qa.querySelector(".n").textContent = T("Q{n}", {n}); qa.parentNode.appendChild(qa);
    });
    mainEl.appendChild(frag);
    pintaTgl(ordBtn, T("Ordem"), ORDS, m);
    reshuf.hidden = m !== "aleatoria";
    aplicarAlts();
    body.classList.toggle("ord-ale", m === "aleatoria");
    if (pronto){ refresh(); if (UM) mostraPg(pg, {rolar:false}); }
  }
  ordBtn.addEventListener("click", ()=>{
    const m = prox(ORDS, ordem);
    try { localStorage.setItem(ORD_KEY, m); } catch(_){}
    pintaPadrao();
    aplicarOrdem(m); showTip(ordBtn, 1500);   /* troca a ordem sem mover a tela */
  });
  reshuf.addEventListener("click", ()=>{
    if (!sortearNovo()) return;
    aplicarOrdem("aleatoria"); hideTip(); toast(T("Nova ordem sorteada"));
  });
  {
    let m = ORD_PADRAO;
    try { const g = localStorage.getItem("qi:ordem"), s = localStorage.getItem(ORD_KEY); if (ORDS.some(o=>o[0]===g)) m = g; if (ORDS.some(o=>o[0]===s)) m = s; } catch(_){}
    aplicarOrdem(m);
  }

  /* ---------- preferências: visualização e tema ---------- */
  const bar = $("#bar"), scrim = $("#scrim");
  function setBarH(){ document.documentElement.style.setProperty("--barh", bar.offsetHeight + "px"); }
  function syncPrefs(){
    const h = document.documentElement;
    pintaTgl($("#telaBtn"), T("Tela"), TELA, h.getAttribute("data-pref"));
    pintaTgl($("#temaBtn"), T("Tema"), TEMA, h.getAttribute("data-tema") === "auto" ? temaVisto() : h.getAttribute("data-tema"));
  }
  function relayout(){ window.qiLayout(); syncPrefs(); if (!isMobile()) sheet(null); setBarH(); if (pronto){ aplicaNav(); sumarioLayout(); } }
  $("#telaBtn").addEventListener("click", ()=>{
    window.qiPrefGravar("layout", prox(TELA, document.documentElement.getAttribute("data-pref"))); pintaPadrao();
    relayout(); requestAnimationFrame(()=>{ relayout(); showTip($("#telaBtn"), 1500); });
  });
  /* tema em uso agora (no automático, o do sistema) */
  const temaVisto = () => { const h = document.documentElement.getAttribute("data-theme"); return h ? (h === "dark" ? "escuro" : "claro") : (matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro"); };
  $("#temaBtn").addEventListener("click", ()=>{
    window.qiPrefGravar("tema", temaVisto() === "escuro" ? "claro" : "escuro"); pintaPadrao();
    window.qiTema(); syncPrefs(); showTip($("#temaBtn"), 1500);
  });
  window.addEventListener("resize", relayout);
  /* no alto da página o painel do mapa começa mais embaixo: --ladoy = onde ele começa, para o cartão acabar sempre dentro da tela */
  { let q = 0; const lado = () => { q = 0; document.documentElement.style.setProperty("--ladoy", Math.max(0, Math.round($(".layout").getBoundingClientRect().top)) + "px"); };
    const pede = () => { q ||= requestAnimationFrame(lado); };
    window.addEventListener("scroll", pede, {passive:true}); window.addEventListener("resize", pede); lado(); }
  if (window.ResizeObserver) new ResizeObserver(setBarH).observe(bar);

  /* ---------- paleta de cores (lista com amostras) ---------- */
  const PALETAS = [
    ["oceano",   T("Oceano"),   ["#1c5fa8","#3a3f95","#0e8a9c","#2b3a5c"]],
    ["floresta", T("Floresta"), ["#2f7468","#2b8aa0","#55803a","#6f7f2a"]],
    ["lavanda",  T("Lavanda"),  ["#5a52a8","#7d4fa8","#6b3f7f","#7a6fc4"]],
    ["goiaba",   T("Goiaba"),   ["#b02f68","#c9575a","#9a4777","#c46a3c"]],
    ["nanquim",  T("Nanquim"),  ["#3d4552","#5a6472","#4b5873","#6e6862"]],
    ["pergaminho", T("Pergaminho"), ["#8a5a2b","#a0522d","#7a6a2f","#6b4f3a"]],
    ["propria", T("Minha"), null]];   /* v5.22: amostras e cores vêm de qiCores() */
  const palBtn = $("#palBtn"), palPop = $("#palPop");
  palBtn.innerHTML = svg(IC.paleta);
  let palMais = false;
  function pintaPal(){
    const atual = document.documentElement.getAttribute("data-paleta");
    const o = PALETAS.find(x=>x[0]===atual) || PALETAS[0];
    palBtn.dataset.tip = T("Aparência");
    palBtn.setAttribute("aria-label", T("Aparência"));
    const mc = window.qiCores(), linha = ([k,n,cs]) =>
      `<button type="button" role="radio" aria-checked="${k===o[0]}" data-pal="${k}"><span class="sws">${cs.map(c=>`<span class="sw" style="background:${c}"></span>`).join("")}</span>${n}<span class="ck">✓</span></button>`;
    const prontas = PALETAS.filter(p=>p[2]);
    /* a escolhida, a Minha e, atrás do "+", as outras prontas */
    $("#palLista").innerHTML = prontas.filter(p=>p[0]===o[0]).map(linha).join("") +
      `<div class="pp-minha${o[0]==="propria" ? " on" : ""}"><button type="button" role="radio" aria-checked="${o[0]==="propria"}" data-pal="propria">${T("Minha")}</button><span class="pp-cores">${["p","a","c","d"].map((k,i)=>`<input type="color" data-cor="${k}" value="${mc[k]}" title="${[T("Botões"), T("Painel dos temas"), T("Painel do mapa"), T("Etiqueta do tema")][i]}" aria-label="${[T("Botões"), T("Painel dos temas"), T("Painel do mapa"), T("Etiqueta do tema")][i]}">`).join("")}</span></div>` +
      `<button type="button" class="pp-mais" aria-expanded="${palMais}" title="${T("Mais paletas")}" aria-label="${T("Mais paletas")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>` +
      (palMais ? prontas.filter(p=>p[0]!==o[0]).map(linha).join("") : "");
  }
  function palAbre(on){
    if (!on && palMais){ palMais = false; pintaPal(); }
    palPop.hidden = !on; palBtn.setAttribute("aria-expanded", String(on));
    if (!on) return;
    crAbre(false); hideTip();
    palPop.style.left = ""; palPop.style.right = "";
    if (palPop.getBoundingClientRect().left < 8){ palPop.style.right = "auto"; palPop.style.left = "0"; }
    palPop.querySelector('[aria-checked="true"]').focus({preventScroll:true});
  }
  palBtn.addEventListener("click", ()=>palAbre(palPop.hidden));
  /* v5.22: mexer numa cor já escolhe a paleta Minha; a cor muda ao vivo e fica salva para todas as provas */
  palPop.addEventListener("input", e=>{
    const inp = e.target.closest("[data-cor]"); if (!inp) return;
    const c = window.qiCores(); c[inp.dataset.cor] = inp.value;
    try { localStorage.setItem("qi:paleta-cores", JSON.stringify(c)); } catch(_){}
    if (window.qiPrefLer("paleta") !== "propria"){ window.qiPrefGravar("paleta", "propria"); pintaPadrao(); }
    window.qiPaleta();
    palPop.querySelectorAll("[data-pal]").forEach(x => x.setAttribute("aria-checked", String(x.dataset.pal === "propria")));
    palPop.querySelector(".pp-minha").classList.add("on");
  });
  palPop.addEventListener("change", e=>{ if (e.target.closest("[data-cor]")) pintaPal(); });
  palPop.addEventListener("click", e=>{
    if (e.target.closest(".pp-mais")){ palMais = !palMais; pintaPal(); palPop.querySelector(".pp-mais").focus({preventScroll:true}); return; }
    const b = e.target.closest("[data-pal]"); if (!b) return;
    window.qiPrefGravar("paleta", b.dataset.pal); pintaPadrao();
    window.qiPaleta(); pintaPal();
    const atual = palPop.querySelector(`[data-pal="${b.dataset.pal}"]`); if (atual) atual.focus({preventScroll:true});
  });
  /* clique dentro de algum dos elementos? (pelo caminho do evento: vale mesmo se o alvo foi redesenhado) */
  const dentro = (e, sel) => e.composedPath().some(n => n.matches && n.matches(sel));
  document.addEventListener("click", e=>{ if (!palPop.hidden && !dentro(e, "#palBtn,#palPop")) palAbre(false); });
  document.addEventListener("keydown", e=>{ if (e.key==="Escape" && !palPop.hidden){ palAbre(false); palBtn.focus({preventScroll:true}); } });
  pintaPal();

  /* ---------- voltar ao padrão: aparece quando esta prova tem ajustes próprios ---------- */
  const padraoBtn = $("#padraoBtn");
  padraoBtn.innerHTML = svg(IC.padrao);
  padraoBtn.dataset.tip = T("Voltar ao padrão");
  padraoBtn.setAttribute("aria-label", T("Voltar aos ajustes padrão"));
  function pintaPadrao(){
    let ord = null; try { ord = localStorage.getItem(ORD_KEY); } catch(_){}
    padraoBtn.hidden = !Object.keys(window.qiPrefsDaProva()).length && !ord;
  }
  function aplicaAjustes(){
    if (window.QI_CADERNO) window.QI_CADERNO.pref();
    ctOn = window.qiPrefLer("cartao") === "1"; montaCt();
    window.qiTema(); window.qiPaleta(); pintaPal();
    relogio = window.qiPrefLer("relogio") !== "0"; crPinta();
    let m = ORD_PADRAO;
    try { const g = localStorage.getItem("qi:ordem"), s = localStorage.getItem(ORD_KEY); if (ORDS.some(o=>o[0]===g)) m = g; if (ORDS.some(o=>o[0]===s)) m = s; } catch(_){}
    if (m !== ordem) aplicarOrdem(m);
    relayout(); pintaPadrao();
  }
  padraoBtn.addEventListener("click", ()=>{
    try { localStorage.removeItem("qi-pref:" + PROVA.id); localStorage.removeItem(ORD_KEY); } catch(_){}
    hideTip(); aplicaAjustes(); toast(T("Padrão"));
  });

  /* ---------- painel de ajustes no celular (engrenagem) ---------- */
  const prefBtn = $("#prefBtn"), prefsEl = $("#prefs");
  prefBtn.innerHTML = svg(IC.ajustes);
  function prefsAbre(on){
    body.classList.toggle("prefs-open", on); prefBtn.setAttribute("aria-expanded", String(on));
    if (!on){ palAbre(false); crAbre(false); }
  }
  prefBtn.addEventListener("click", ()=>{ sheet(null); prefsAbre(!body.classList.contains("prefs-open")); });
  document.addEventListener("click", e=>{
    if (body.classList.contains("prefs-open") && !dentro(e, "#prefs,#prefBtn")) prefsAbre(false);
  });

  /* ---------- cronômetro: conta o tempo total e o de cada questão (a que está na tela) ----------
     Fica salvo por prova. Ao recarregar a página ele continua, contando o tempo da recarga (v5.31); se ela ficou fechada mais de 1 min,
     volta pausado no instante em que saiu.
     v5.31, regressiva: CR.r = 1 mostra o que falta do tempo oficial (PROVA.tempo, em minutos; PROVA.tempoDe = quantas questões tinha a prova
     inteira, quando a lista só tem parte: o tempo fica proporcional). A conta por baixo é sempre a do tempo decorrido (acum + ini), então trocar
     de contagem não muda nada no resultado. CR.a = avisos já dados (1 perto do fim, 2 esgotado). Ao zerar, segue contando com "+".
     O botão de relógio (olho) só mostra ou esconde o tempo na barra; a contagem não muda. */
  /* recurso premium: true = pode; false = mostra o convite (só no site) */
  const premOk = k => { const P = window.QI_PREMIUM; if (!P) return true; if (!P.pode(k)){ P.abrir(k); return false; } P.usar(k); return true; };
  const CR_KEY = KEY + ":crono";
  let CR = {acum:0, ini:null, q:{}};
  try { const o = JSON.parse(localStorage.getItem(CR_KEY) || "null"); if (o && typeof o === "object") CR = Object.assign(CR, o); else if (PROVA.simulado) CR.r = 1; } catch(_){}
  let crUlt = Date.now();
  if (CR.ini){
    const vivo = CR.vivo || CR.ini;
    if (Date.now() - vivo >= 60000 && !document.wasDiscarded){ CR.acum += Math.max(0, (vivo - CR.ini)/1000); CR.ini = null; }   /* aba descartada pelo navegador para poupar memória: não foi a pessoa que saiu */
    else crUlt = Math.min(crUlt, vivo);   /* a recarga conta para a questão em leitura */
  }
  let crSalvoEm = 0;
  const crTotal = () => CR.acum + (CR.ini ? Math.max(0, Date.now() - CR.ini)/1000 : 0);
  /* tempo da prova em segundos (0 = sem tempo oficial): inteiro ou proporcional às questões que estão na lista (de 5 em 5 min) */
  const CR_PARTE = PROVA.tempoDe > PROVA.questoes.length, CR_LIM = !(PROVA.tempo > 0) || (PROVA.virtual && !PROVA.simulado) ? 0
    : 60 * (CR_PARTE ? Math.max(5, 5 * Math.round(PROVA.tempo * PROVA.questoes.length / PROVA.tempoDe / 5)) : PROVA.tempo);
  const CR_PERTO = Math.min(1800, CR_LIM / 4);   /* aviso: faltam 30 min (ou um quarto, na prova curta) */
  const crReg = () => !!(CR_LIM && CR.r), crFalta = () => CR_LIM - crTotal();
  const crNivel = () => { const f = crFalta(); return f <= 0 ? 2 : f <= CR_PERTO ? 1 : 0; };
  const fmtH = m => { const h = Math.floor(m/60), x = Math.round(m%60); return h ? h + " h" + (x ? " " + String(x).padStart(2, "0") : "") : x + " min"; };
  const crMostra = () => { if (!crReg()) return fmtT(crTotal()); const f = crFalta(); return f > -1 ? fmtT(Math.ceil(f)) : "+" + fmtT(Math.floor(-f)); };
  /* só com a página à vista: quem estava em outra aba recebe o aviso ao voltar */
  function crAvisa(){
    if (!crReg() || !CR.ini || document.hidden) return;
    const n = crNivel(); if (n <= (CR.a || 0)) return;
    CR.a = n; crSalva(); toast(n === 2 ? T("Tempo esgotado") : T("Faltam {t}", {t: fmtH(Math.ceil(crFalta()/60))}));
  }
  const crDe = id => CR.q[id] || 0;
  function fmtT(s){
    s = Math.max(0, Math.round(s));
    const h = Math.floor(s/3600), m = Math.floor(s%3600/60), x = s%60, p = n => String(n).padStart(2,"0");
    return h ? `${h}:${p(m)}:${p(x)}` : `${p(m)}:${p(x)}`;
  }
  function crSalva(){ crSalvoEm = Date.now(); try { localStorage.setItem(CR_KEY, JSON.stringify(Object.assign({}, CR, {vivo: Date.now()}))); } catch(_){} }
  const crBtn = $("#crBtn"), crPop = $("#crPop"), crShow = $("#crShow"), relBtn = $("#relBtn");
  crBtn.innerHTML = svg(IC.crono);
  let relogio = window.qiPrefLer("relogio") !== "0";
  let zeraT = null;
  function crPinta(){
    const tt = crMostra(), corre = !!CR.ini, usado = corre || crTotal() >= 1;
    crShow.hidden = !(relogio && usado);
    const nv = crReg() ? crNivel() : 0;
    crShow.classList.toggle("perto", nv === 1); crShow.classList.toggle("fim", nv === 2);
    crShow.classList.toggle("pausa", !corre); crShow.classList.toggle("corre", corre);
    $("#crShowT").innerHTML = svg(IC.crono) + tt;
    trocaIco($("#crShowPlay"), corre ? "pausa" : "play", svg(corre ? IC.pausa : IC.play));
    $("#crShowPlay").setAttribute("aria-label", corre ? T("Pausar o cronômetro (T)") : T("Continuar o cronômetro (T)"));
    $("#crShowPlay").title = corre ? T("Pausar (T)") : T("Continuar (T)");
    crBtn.dataset.tip = usado ? (corre ? T("Cronômetro: {t}", {t: tt}) : T("Cronômetro: {t} (pausado)", {t: tt})) : T("Cronômetro");
    crBtn.setAttribute("aria-label", T("{x}. Clique para abrir.", {x: crBtn.dataset.tip}));
    crBtn.classList.toggle("run", corre);
    trocaIco(relBtn, relogio ? "olho" : "olhoNao", svg(relogio ? IC.olho : IC.olhoNao));
    relBtn.setAttribute("aria-pressed", String(relogio));
    relBtn.dataset.tip = relogio ? T("Relógio na barra: visível") : T("Relógio na barra: oculto");
    relBtn.setAttribute("aria-label", T("{x}. Clique para trocar.", {x: relBtn.dataset.tip}));
    if (!crPop.hidden){
      const big = crPop.querySelector(".cr-big"), pb = crPop.querySelector('[data-cr="play"]');
      big.textContent = tt; big.classList.toggle("fim", nv === 2);
      crPop.querySelectorAll("[data-crm]").forEach(b => b.setAttribute("aria-pressed", String((b.dataset.crm === "r") === crReg())));
      pb.innerHTML = svg(corre ? IC.pausa : IC.play) + " " + (corre ? T("Pausar") : crTotal() >= 1 ? T("Continuar|cronômetro") : T("Iniciar"));
      crPop.querySelector('[data-cr="zera"]').disabled = !usado;
    }
    setBarH();
  }
  function crMontaPop(){
    const tp = fmtH(CR_LIM/60), tit = CR_PARTE ? T("Regressiva: {t}, proporcional a {n} de {m} questões ({o} na prova)", {t: tp, n: PROVA.questoes.length, m: PROVA.tempoDe, o: fmtH(PROVA.tempo)}) : T("Regressiva: {t}, o tempo da prova", {t: tp});
    crPop.innerHTML = `<div class="pp-t">${T("Cronômetro")}</div>${CR_LIM ? `<div class="cr-modo" role="group" aria-label="${T("Contagem")}">
      <button type="button" data-crm="p" title="${T("Do zero para cima")}" aria-label="${T("Do zero para cima")}">${svg('<path d="M12 19V5M6 11l6-6 6 6"/>')}0:00</button><button type="button" data-crm="r" title="${tit}" aria-label="${tit}">${svg('<path d="M12 5v14M6 13l6 6 6-6"/>')}${CR_PARTE ? "≈ " : ""}${tp}</button></div>` : ""}<div class="cr-big"></div>
      <div class="row"><button class="btn primary" type="button" data-cr="play"></button><button class="btn" type="button" data-cr="zera">${T("Zerar")}</button></div>`;
    crPop.querySelector(".row").append(relBtn);
  }
  function crAbre(on){
    crPop.hidden = !on; crBtn.setAttribute("aria-expanded", String(on));
    if (!on) return;
    palAbre(false); hideTip(); crMontaPop(); crPinta();
    crPop.style.left = ""; crPop.style.right = "";
    if (!isMobile() && crPop.getBoundingClientRect().left < 8){ crPop.style.right = "auto"; crPop.style.left = "0"; }
    crPop.querySelector('[data-cr="play"]').focus({preventScroll:true});
  }
  function crPlay(){ if (CR.ini) return; CR.ini = Date.now(); crUlt = Date.now(); crSalva(); crPinta(); }
  function crPausa(){ if (!CR.ini) return; crConta(); CR.acum += (Date.now() - CR.ini)/1000; CR.ini = null; crSalva(); crPinta(); refresh(); }
  const crAlterna = () => CR.ini ? crPausa() : crPlay();
  function crZera(){ CR = Object.assign({acum:0, ini:null, q:{}}, CR.r ? {r:1} : {}); crSalva(); crPinta(); refresh(); }
  /* soma o tempo decorrido à questão em leitura (por diferença de horário: funciona mesmo com a aba em segundo plano) */
  function crConta(){
    const agora = Date.now(), dt = (agora - crUlt)/1000; crUlt = agora;
    if (CR.ini && ativo && dt > 0 && dt < 3600) CR.q[ativo] = (CR.q[ativo] || 0) + dt;
  }
  crBtn.addEventListener("click", ()=>crAbre(crPop.hidden));
  crPop.addEventListener("click", e=>{
    const mo = e.target.closest("[data-crm]");
    if (mo){ if (mo.dataset.crm === "r"){ if (!CR.r && !PROVA.simulado && !premOk("prova")) return; CR.r = 1; CR.a = crNivel(); } else { delete CR.r; delete CR.a; } crSalva(); crPinta(); return; }
    const b = e.target.closest("[data-cr]"); if (!b) return;
    if (b.dataset.cr === "play") crAlterna();
    else if (b.dataset.cr === "zera"){
      if (b.dataset.ok){ clearTimeout(zeraT); crZera(); b.textContent = T("Zerar"); delete b.dataset.ok; toast(T("Cronômetro zerado")); }
      else { b.textContent = T("Confirmar"); b.dataset.ok = "1"; zeraT = setTimeout(()=>{ b.textContent = T("Zerar"); delete b.dataset.ok; }, 3000); }
    }
  });
  $("#crShowPlay").addEventListener("click", crAlterna);
  $("#crShowT").addEventListener("click", ()=>{ if (isMobile()) prefsAbre(true); crAbre(true); });
  relBtn.addEventListener("click", ()=>{
    relogio = !relogio; window.qiPrefGravar("relogio", relogio ? "1" : "0"); pintaPadrao();
    crPinta(); showTip(relBtn, 1500);
  });
  document.addEventListener("click", e=>{ if (!crPop.hidden && !dentro(e, "#crBtn,#crPop,#crShow")) crAbre(false); });
  /* rolar a página fecha os menus (painel de ajustes, paletas, cronômetro), mas só a rolagem feita por você
     (dedo, roda do mouse, teclado). A que o próprio app faz ao trocar ordem, tela ou navegação não fecha:
     assim dá para tocar em vários botões do menu seguidos */
  let rolouEm = 0;
  const marcaRolagem = e => { if (!dentro(e, "#prefs,#palPop,#crPop")) rolouEm = Date.now(); };
  ["wheel","touchmove"].forEach(t => window.addEventListener(t, marcaRolagem, {passive:true}));
  window.addEventListener("keydown", e => { if (/^(Arrow|Page|Home|End| )/.test(e.key)) rolouEm = Date.now(); });
  window.addEventListener("scroll", ()=>{
    if (Date.now() - rolouEm > 600) return;
    if (body.classList.contains("prefs-open")) prefsAbre(false);
    if (!palPop.hidden) palAbre(false);
    if (!crPop.hidden) crAbre(false);
  }, {passive:true});
  document.addEventListener("keydown", e=>{ if (e.key==="Escape" && !crPop.hidden){ crAbre(false); crBtn.focus({preventScroll:true}); } });
  setInterval(()=>{
    if (!CR.ini) return;
    crConta(); crPinta(); crAvisa();
    if (Date.now() - crSalvoEm > 5000) crSalva();
  }, 1000);
  window.addEventListener("pagehide", ()=>{ if (CR.ini){ crConta(); crSalva(); } });
  document.addEventListener("visibilitychange", ()=>{ if (!CR.ini) return; crConta(); if (document.hidden) crSalva(); else { crPinta(); crAvisa(); } });   /* no celular, o app em segundo plano pode ser fechado sem aviso */
  crPinta();

  /* ---------- painéis do celular ---------- */
  function sheet(which){
    body.classList.remove("sheet-idx","sheet-map");
    if (which) body.classList.add("sheet-"+which);
    body.classList.toggle("sheet-open", !!which);
    scrim.hidden = !which;
    $("#idxBtn").setAttribute("aria-expanded", String(which==="idx"));
    $("#mapBtn").setAttribute("aria-expanded", String(which==="map"));
    if (which==="idx") revealActive(true);
  }
  $("#idxBtn").addEventListener("click", ()=>sheet(body.classList.contains("sheet-idx") ? null : "idx"));
  $("#mapBtn").addEventListener("click", ()=>sheet(body.classList.contains("sheet-map") ? null : "map"));
  scrim.addEventListener("click", ()=>sheet(null));
  document.addEventListener("keydown", e=>{ if (e.key==="Escape" && body.classList.contains("sheet-open")) sheet(null); });

  /* ---------- questão em leitura ---------- */
  let ativo = null;
  function revealActive(force){
    const a = ativo && nav.querySelector(`[data-qa="${ativo}"]`); if (!a || !a.offsetParent) return;
    if (!force && isMobile()) return;
    const det = a.closest("details"); if (det && !det.open){ if (!force) return; det.open = true; }
    const r = a.getBoundingClientRect(), n = nav.getBoundingClientRect();
    if (r.top < n.top + 50 || r.bottom > n.bottom - 10) nav.scrollTop += r.top - n.top - n.height/3;
  }
  function setAtivo(id){
    if (id === ativo) return;
    $$('[aria-current="true"]', nav).forEach(x=>x.removeAttribute("aria-current"));
    $$(".sq.cur", mapGrid).forEach(x=>x.classList.remove("cur"));
    ativo = id;
    const a = nav.querySelector(`[data-qa="${id}"]`); if (a) a.setAttribute("aria-current","true");
    const s = mapGrid.querySelector(`[data-sq="${id}"]`); if (s) s.classList.add("cur");
    ctAtual();
    marcaGrupo(qById.get(id) && qById.get(id)._g);
    revealActive(false);
  }
  /* tema em leitura: ícone cheio no sumário; no celular, o ícone da faixa mostra o nome */
  let grupoAt = null;
  function marcaGrupo(g){
    if (g === grupoAt) return;
    grupoAt = g;
    sumarioSegue(g);
    $$(".grp.at", nav).forEach(x=>x.classList.remove("at"));
    $$("button.on", faixa).forEach(x=>x.classList.remove("on"));
    if (!g) return;
    nav.querySelector(`.grp[data-g="${g.id}"]`).classList.add("at");
    const b = faixa.querySelector(`[data-gs="${g.id}"]`);
    if (b){
      b.classList.add("on");
      requestAnimationFrame(()=>{ faixa.scrollTo({left: b.offsetLeft - faixa.clientWidth/2 + b.offsetWidth/2}); });
    }
  }
  /* v5.13: caixas que abrem e fecham deslizando (sumário, Fontes, Conceito cobrado, tabelas do resultado) */
  function abreFecha(det, abrir, animar = true){
    const de = det.getBoundingClientRect().height;
    if (det._anim) det._anim.cancel();
    if (det.open === abrir && !det.classList.contains("fechando")) return;
    if (!animar || !det.animate || !det.getClientRects().length){ det.classList.remove("fechando"); det.open = abrir; return; }
    det.open = true; det.classList.toggle("fechando", !abrir);
    const sum = det.querySelector(":scope > summary"), cs = getComputedStyle(det);
    const ate = abrir ? det.getBoundingClientRect().height
      : sum.getBoundingClientRect().bottom - det.getBoundingClientRect().top + parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth);
    det.style.overflow = "hidden";
    const a = det._anim = det.animate([{height: de + "px"}, {height: ate + "px"}], {duration: 200, easing: "cubic-bezier(.2,.7,.2,1)"});
    const fim = () => { if (det._anim !== a) return; det._anim = null; det.style.overflow = ""; det.classList.remove("fechando"); };
    a.onfinish = () => { const ok = det._anim === a; fim(); if (ok && !abrir) det.open = false; };
    a.oncancel = fim;
  }
  document.addEventListener("click", e=>{
    const s = e.target.closest("details.grp > summary, details.fontes > summary, details.ideia > summary, details.fold > summary");
    if (!s) return;
    e.preventDefault();
    const d = s.parentElement;
    abreFecha(d, !d.open || d.classList.contains("fechando"));
  });
  /* sumário do computador: só o bloco da questão na tela fica aberto (troca depois de ~0,5 s parada no tema novo,
     para não abrir e fechar a cada questão ao rolar). Abrir à mão vale até mudar de tema. Celular: tudo aberto. */
  let grupoAberto, abreT = 0;
  function sumarioSegue(g){
    clearTimeout(abreT);
    if (isMobile()) return;
    const faz = primeira => {
      if (g === grupoAberto) return;
      grupoAberto = g;
      $$(".grp", nav).forEach(d=>abreFecha(d, !!g && d.dataset.g === g.id, !primeira));
      setTimeout(()=>revealActive(false), primeira ? 0 : 230);
    };
    if (grupoAberto === undefined){ if (g) faz(true); else $$(".grp", nav).forEach(d=>abreFecha(d, false, false)); }
    else abreT = setTimeout(faz, 500);
  }
  function sumarioLayout(){
    clearTimeout(abreT);
    if (isMobile()){ grupoAberto = undefined; $$(".grp", nav).forEach(d=>abreFecha(d, true, false)); }
    else if (grupoAberto === undefined) sumarioSegue(grupoAt);
  }
  faixa.addEventListener("click", e=>{
    const b = e.target.closest("[data-gs]"); if (!b) return;
    const g = GRUPOS.find(x=>x.id === b.dataset.gs);
    /* 1ª questão do bloco na ordem da tela (Original, Por tema ou Aleatória); na Revisão, só as que estão nela.
       Em "Uma por vez" as outras questões ficam escondidas, então a busca é pelas páginas, não pelo que está visível. */
    const naTela = x => UM ? paginas().includes(x.id) : !!document.getElementById(x.id).offsetParent;
    const q = LISTA.find(x=>x._g === g && naTela(x));
    if (!q) return;
    if (UM){ go(q.id); return; }
    const h = document.getElementById("h-"+g.id);
    go(h.offsetParent && LISTA.indexOf(q) === LISTA.findIndex(x=>x._g === g) ? h.id : q.id);
    ativo = null; setAtivo(q.id);
  });
  if (window.IntersectionObserver){
    const io = new IntersectionObserver(ents=>{
      const vis = ents.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);
      if (vis[0]) setAtivo(vis[0].target.id);
    }, {rootMargin:"-30% 0px -60% 0px"});
    $$("section.q").forEach(s=>io.observe(s));
  }

  /* ---------- abas: Questões × Revisão (erradas, marcadas ou as duas) ---------- */
  let view = null, CAD = new Set(), cadKey = null;
  const scrollPos = {q:0, cad:0};
  /* marcações para revisar: por questão, salvas junto com as respostas (S.__m) */
  const marcada = id => !!(S.__m && S.__m[id]);
  function marcar(id, on){
    const m = (S.__m ||= {});
    if (on) m[id] = 1; else delete m[id];
    save(); pintaMarcas(); refresh();
    anima(document.querySelector(`[data-flag="${id}"]`), "pulso");
  }
  function pintaMarcas(){
    PROVA.questoes.forEach(q=>{
      const on = marcada(q.id), b = document.querySelector(`[data-flag="${q.id}"]`);
      b.setAttribute("aria-pressed", String(on));
      b.title = on ? T("Desmarcar (M)") : T("Marcar para revisar (M)");
      b.querySelector(".ql").textContent = on ? T("Marcada") : T("Marcar");
      nav.querySelector(`[data-qa="${q.id}"]`).classList.toggle("marc", on);
    });
  }
  const REVS = {err:T("Erradas"), mar:T("Marcadas"), amb:T("As duas")};
  let rev = "amb"; try { const r = localStorage.getItem("qi:rev"); if (REVS[r]) rev = r; } catch(_){}
  /* itens da revisão, definidos pela 1ª tentativa (erradas) e pelas marcações.
     pendentes = true tira os erros que "Atualizar lista" já retirou (R.__fora, salvo e sincronizado com a revisão):
     assim a lista não muda ao recarregar a página nem ao abrir em outro aparelho; só o botão retira os recuperados */
  function errosLista(pendentes){
    const inc = $("#incParc").checked;
    const errou = i => { const s = s1(i.id).status; return s==="errada" || (inc && s==="parcial"); };
    const resolvido = i => pendentes && !!(R.__fora && R.__fora[i.id]);
    return ITENS.filter(i => (rev !== "mar" && errou(i) && !resolvido(i)) || (rev !== "err" && marcada(i._q.id)));
  }
  function pintaRev(){
    $$("#revSeg [data-rev]").forEach(b=>b.setAttribute("aria-checked", String(b.dataset.rev === rev)));
    $("#parcLbl").hidden = rev === "mar";
    $("#cadEmptyT").textContent = {
      err: T("Nenhum item errado até agora. O que você errar aparece aqui, separado por tema, para refazer."),
      mar: T("Nenhuma questão marcada. Use o botão Marcar de cada questão para guardar as que você chutou ou quer rever."),
      amb: T("Nada para revisar ainda: aqui aparecem os itens errados e as questões marcadas.")}[rev];
  }
  $("#revSeg").addEventListener("click", e=>{
    const b = e.target.closest("[data-rev]"); if (!b || b.dataset.rev === rev) return;
    rev = b.dataset.rev; try { localStorage.setItem("qi:rev", rev); } catch(_){}
    pintaRev();
    if (view === "cad"){ buildCad(true); window.scrollTo({top:topOfContent(), behavior:"instant"}); }
    refresh();
  });
  pintaRev();
  /* manter = true (troca de Erradas / Marcadas / As duas): o que já estava na lista e ainda vale no modo novo continua,
     inclusive o que já foi refeito; o mesmo ao voltar para a aba; só "Atualizar lista" tira os recuperados */
  function buildCad(manter){
    let L = errosLista(true);
    if (manter){ const ok = new Set(L.map(i=>i.id)); L = errosLista(false).filter(i=>ok.has(i.id) || CAD.has(i.id)); }
    const key = rev + ":" + L.map(i=>i.id).join(",");
    const changed = key !== cadKey; cadKey = key;
    CAD = new Set(L.map(i=>i.id));
    garanteRev([...CAD]); if (emRev) aplicarAlts();
    ITENS.forEach(it=>document.getElementById(it.id).classList.toggle("in-cad", CAD.has(it.id)));
    PROVA.questoes.forEach(q=>{
      const on = q.itens.some(i=>CAD.has(i.id));
      [document.getElementById(q.id), nav.querySelector(`[data-qa="${q.id}"]`)].forEach(el=>el.classList.toggle("in-cad", on));
    });
    GRUPOS.forEach(g=>{
      const on = g.itens.some(i=>CAD.has(i.id));
      document.getElementById("h-"+g.id).classList.toggle("in-cad", on);
      nav.querySelector(`.grp[data-g="${g.id}"]`).classList.toggle("in-cad", on);
      const sb = faixa.querySelector(`[data-gs="${g.id}"]`); if (sb) sb.classList.toggle("in-cad", on);
    });
    $("#cadEmpty").hidden = CAD.size > 0;
    $("#idxEmpty").hidden = CAD.size > 0;
    const rb = $("#redoAll"); if (rb) rb.disabled = !CAD.size;
    $("#copyCad").disabled = !CAD.size;
    if (UM && view === "cad") mostraPg(pg, {rolar:false});
    return changed;
  }
  function topOfContent(){ return Math.max(0, $(".layout").getBoundingClientRect().top + window.scrollY - bar.offsetHeight - 8); }
  function setView(v, {restore=true}={}){
    if (v === view) return;
    if (view) scrollPos[view] = window.scrollY;
    const changed = v==="cad" ? buildCad(true) : false;
    view = v; emRev = v === "cad";
    aplicarAlts();
    body.classList.toggle("v-cad", v==="cad");
    $$(".tab").forEach(t=>t.setAttribute("aria-selected", String(t.dataset.view===v)));
    $("#idxT").textContent = v==="cad" ? T("Erros por tema") : T("Questões por tema");
    refresh();
    if (UM){ mostraPg(v==="cad" && changed ? null : pgDe[v], {rolar: restore}); if (restore) return; }
    if (restore){
      const y = (v==="cad" && (changed || !scrollPos.cad)) ? topOfContent() : scrollPos[v];
      window.scrollTo({top:y, behavior:"instant"});
    }
  }
  /* troca de aba feita por script (não depende de o visualizador aceitar links "#");
     o endereço recebe #caderno quando possível, para o botão Voltar e a nova aba */
  const viewFromHash = () => location.hash === "#caderno" ? "cad" : "q";
  function openView(v){
    sheet(null);
    if (v === view) { if (v==="cad") window.scrollTo({top:topOfContent(), behavior:"instant"}); return; }
    setView(v);
    try { history.pushState(null, "", v==="cad" ? "#caderno" : "#questoes"); } catch(_){}
  }
  const onNav = ()=>{ if (["#caderno","#questoes",""].includes(location.hash)){ sheet(null); setView(viewFromHash()); } };
  window.addEventListener("hashchange", onNav);
  window.addEventListener("popstate", onNav);
  let emIframe = true; try { emIframe = window.self !== window.top; } catch(_){}
  const newTab = $("#newTab");
  if (emIframe) newTab.hidden = true;
  newTab.addEventListener("click", ()=>{
    const w = window.open(location.href.split("#")[0] + "#caderno", "_blank");
    if (!w) toast(T("O navegador bloqueou a nova aba."));
  });

  function go(id){
    const el = document.getElementById(id); if (!el) return;
    sheet(null);
    if (UM){
      /* cabeçalho de bloco → 1ª questão do bloco; resultado → página do resultado */
      let alvo = id === "resultado" || id === "resRev" ? "res" : id;
      if (el.matches(".grp-h")){ const q = paginas().find(x=>x !== "res" && qById.get(x)._g.id === el.dataset.g); if (q) alvo = q; }
      if (alvo !== "res" && !paginas().includes(alvo) && view === "cad"){
        try { history.pushState(null, "", "#questoes"); } catch(_){}
        setView("q", {restore:false});
      }
      return mostraPg(alvo);
    }
    if (view==="cad" && !el.offsetParent){
      try { history.pushState(null, "", "#questoes"); } catch(_){}
      scrollPos.cad = window.scrollY;
      setView("q", {restore:false});
    }
    requestAnimationFrame(()=>{ rolaY(el); if (el.matches("section.q")) setAtivo(id); });
  }

  /* ---------- navegação: "Uma por vez" (uma questão por tela) ou "Rolagem" ----------
     Padrão: uma por vez no celular, rolagem no notebook. A escolha fica salva neste navegador, por tipo de tela
     (qi:nav:m e qi:nav:d), e vale para todas as provas. Na aba Questões, depois da última vem a página do resultado. */
  /* "dedo" = uma por vez trocando com o deslizar do dedo, sem os botões embaixo (só no celular) */
  const NAVS_TODAS = [["uma",T("Uma por vez"),IC.uma],["dedo",T("Deslizar"),IC.dedo],["rolagem",T("Rolagem contínua"),IC.rolagem]];
  const navsAqui = () => NAVS_TODAS.filter(o => o[0] !== "dedo" || isMobile());
  let DEDO = false;
  const navKey = () => "nav:" + (isMobile() ? "m" : "d");
  const navPref = () => { if (body.classList.contains("cd-folhas")) return "rolagem"; const v = window.qiPrefLer(navKey()); return navsAqui().some(o=>o[0]===v) ? v : (isMobile() ? "dedo" : "rolagem"); };
  let UM = false, pg = null;
  const pgDe = {q:null, cad:null};
  /* folha de consulta no fim da prova: aberta na rolagem, recolhida em "uma por vez" */
  if (PROVA.anexo && PROVA.anexo.html){ const ax = $("#anexo"); ax.hidden = false; ax.firstElementChild.textContent = PROVA.anexo.titulo || T("Anexo"); ax.lastElementChild.innerHTML = PROVA.anexo.html; }
  const navBtn = $("#navBtn"), pager = $("#pager");
  /* páginas da aba atual, na ordem da tela */
  /* rola só na vertical até o elemento (respeitando o scroll-margin-top). scrollIntoView também rolava para o lado
     quando a questão nova ainda entrava deslocada pela animação, e a tela aparecia torta por um instante */
  function rolaY(el){
    /* 1ª questão ainda sem resposta: começa pela capa (modo caderno) */
    const m = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    const cp = el.previousElementSibling; if (cp && cp.matches(".cd-capa") && el.querySelector('.item[data-st=""]')) el = cp;
    window.scrollTo({top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - m), left: 0, behavior: "instant"});
  }
  function paginas(){
    const L = LISTA.map(q=>q.id).filter(id=> view !== "cad" || document.getElementById(id).classList.contains("in-cad"));
    return view === "cad" ? (errosLista(false).length ? L.concat("res") : L) : L.concat("res");
  }
  function mostraPg(id, {rolar=true}={}){
    const P = paginas();
    if (!P.includes(id)) id = P.includes(pg) ? pg : P[0];
    const de = P.indexOf(pg), muda = id !== pg && pronto;
    pg = id || null; pgDe[view] = pg;
    $$("main section.q.pg").forEach(x=>x.classList.remove("pg"));
    if (pg && pg !== "res") document.getElementById(pg).classList.add("pg");
    body.classList.toggle("pg-res", pg === "res");
    pintaPager();
    if (pg === "res") setAtivo(null); else if (pg) setAtivo(pg);
    if (muda && pg){   /* a página nova entra deslizando: da direita ao avançar, da esquerda ao voltar */
      const el = pg === "res" ? $(view === "cad" ? "#resRev" : "#resultado") : document.getElementById(pg), para = P.indexOf(pg);
      ["vai-d","vai-e","vai-0"].forEach(c=>el.classList.remove(c));
      anima(el, de < 0 ? "vai-0" : para > de ? "vai-d" : "vai-e");
    }
    if (rolar && pg){
      const alvo = pg === "res" ? $(view === "cad" ? "#resRev" : "#resultado") : document.getElementById(pg);
      requestAnimationFrame(()=>{ if (view === "cad" && pg === P[0]) window.scrollTo({top:topOfContent(), behavior:"instant"}); else rolaY(alvo); });
    }
  }
  function pintaPager(){
    if (!UM) return;
    const P = paginas(), i = P.indexOf(pg), qs = P.filter(x=>x !== "res");
    pager.toggleAttribute("data-vazio", !P.filter(x=>x !== "res").length && view === "cad" && !errosLista(false).length);
    $("#pgAnt").disabled = i <= 0;
    $("#pgProx").disabled = i < 0 || i >= P.length - 1;
    const prox = P[i+1];
    $("#pgProx").innerHTML = (prox === "res" ? T("Resultado") : T("Próxima")) + ' <span aria-hidden="true">›</span>';
    const q = pg && pg !== "res" ? qById.get(pg) : null;
    /* destaca "Próxima" quando a questão atual já foi toda respondida */
    $("#pgProx").classList.toggle("pronto", !!q && q.itens.every(it=>{ const x = st(it.id); return it.tipo === "objetiva" ? x.confirmado : x.revelado; }));
    $("#pgN").innerHTML = !P.length || !pg ? "" : pg === "res" ? `<b>${view === "cad" ? T("Resultado da revisão") : T("Resultado")}</b>`
      : `<b>${T("Questão {n}", {n: numDe(q)})}</b> · ${(view === "cad" ? T("{n} de {t} na revisão", {n: qs.indexOf(pg)+1, t: qs.length}) : T("{n} de {t}", {n: qs.indexOf(pg)+1, t: qs.length}))}`;
    $("#pgN").disabled = !isMobile();
    $("#pgN").title = isMobile() ? T("Abrir o mapa das questões") : "";
  }
  function passoPg(d){
    const P = paginas(), i = P.indexOf(pg);
    const n = P[Math.max(0, Math.min(P.length - 1, (i < 0 ? 0 : i + d)))];
    if (n && n !== pg) mostraPg(n);
  }
  /* deslizar o dedo para o lado troca de questão (só na navegação Deslizar, só no toque).
     Sem questão daquele lado (primeira ou resultado), a página estica pouco e volta: efeito elástico. */
  (function(){
    const fora = t => t.closest(".tbl, textarea, input, select, .figbox, .tut, dialog, .sheet");
    let g = null;
    const pagEl = () => !pg ? null : pg === "res" ? $(view === "cad" ? "#resRev" : "#resultado") : document.getElementById(pg);
    document.addEventListener("touchstart", e=>{
      g = null;
      if (!DEDO || e.touches.length !== 1 || !tut.hidden || fora(e.target) || !e.target.closest("main#prova, #resultado, #resRev")) return;
      const t = e.touches[0];
      if (t.clientX < 24 || t.clientX > innerWidth - 24) return;   /* bordas: gesto de voltar do sistema */
      g = {x: t.clientX, y: t.clientY, t: Date.now(), dir: 0, el: pagEl()};
    }, {passive: true});
    document.addEventListener("touchmove", e=>{
      if (!g || !g.el) return;
      const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
      if (!g.dir){
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (!getSelection().isCollapsed){ g = null; return; }   /* o dedo está selecionando texto */
        g.dir = Math.abs(dx) > Math.abs(dy) * 1.3 ? 1 : -1;   /* 1 = para o lado; -1 = rolagem, não mexe */
        if (g.dir === 1){ const P = paginas(), i = P.indexOf(pg); g.temAnt = i > 0; g.temProx = i >= 0 && i < P.length - 1; g.el.classList.remove("volta","vai-d","vai-e","vai-0"); }
      }
      if (g.dir !== 1) return;
      const livre = dx < 0 ? g.temProx : g.temAnt;
      const d = livre ? dx : dx / (1 + Math.abs(dx) / 90) * 0.6;   /* sem vizinho: resiste cada vez mais */
      g.dx = dx;
      g.el.style.transform = `translateX(${d}px)`;
      g.el.style.opacity = livre ? String(1 - Math.min(Math.abs(dx) / innerWidth, 0.5)) : "";
    }, {passive: true});
    const solta = ()=>{
      if (!g || g.dir !== 1){ g = null; return; }
      const {el, dx = 0} = g, vel = Math.abs(dx) / Math.max(1, Date.now() - g.t);
      const passo = dx < 0 ? 1 : -1, livre = dx < 0 ? g.temProx : g.temAnt;
      g = null;
      if (livre && (Math.abs(dx) > Math.min(110, innerWidth * 0.22) || (Math.abs(dx) > 40 && vel > 0.45))){
        el.style.transform = el.style.opacity = "";
        passoPg(passo);
      } else {
        el.classList.add("volta");
        el.style.transform = el.style.opacity = "";
        setTimeout(()=>el.classList.remove("volta"), 340);
      }
    };
    document.addEventListener("touchend", solta);
    document.addEventListener("touchcancel", solta);
  })();
  $("#pgAnt").addEventListener("click", ()=>passoPg(-1));
  $("#pgProx").addEventListener("click", ()=>passoPg(1));
  $("#pgN").addEventListener("click", ()=>{ if (isMobile()) sheet("map"); });
  function aplicaNav(){
    const m = navPref(), antes = UM;
    UM = m === "uma" || m === "dedo"; DEDO = m === "dedo";
    if (body.classList.contains("um") !== UM || !aplicaNav.ja){ aplicaNav.ja = 1; $("#anexo").open = !UM; }
    body.classList.toggle("um", UM); body.classList.toggle("dedo", DEDO);
    pintaTgl(navBtn, T("Navegação"), navsAqui(), m);
    if (UM){ mostraPg(pgDe[view] || ativo, {rolar: !antes && pronto}); }
    else {
      body.classList.remove("pg-res");
      if (antes && pg && pg !== "res"){ const id = pg; requestAnimationFrame(()=>rolaY(document.getElementById(id))); }
    }
  }
  navBtn.addEventListener("click", ()=>{
    window.qiPrefGravar(navKey(), prox(navsAqui(), navPref())); pintaPadrao();
    aplicaNav(); showTip(navBtn, 1500);
  });
  document.addEventListener("click", e=>{
    const a = e.target.closest("[data-go]"); if (a){ e.preventDefault(); go(a.dataset.go); return; }
    const tv = e.target.closest("[data-view]"); if (tv){ e.preventDefault(); openView(tv.dataset.view); return; }
    if (e.target.closest("[data-close]")) sheet(null);
  });

  /* ---------- estado de cada item ---------- */
  /* ---------- cartão-resposta (v5.29): as bolinhas de todas as objetivas, embaixo do mapa ----------
     Marcar aqui é o mesmo que marcar na questão; "Corrigir" confirma todas as marcadas de uma vez. */
  const ctG = $("#ctG"), ctC = $("#ctC"), ctBox = $("#cartao");
  let ctChave = "", ctOn = window.qiPrefLer("cartao") === "1", ctT0 = null;
  const ctItens = () => LISTA.flatMap(q=>q.itens).filter(i=>i.tipo === "objetiva" && (view !== "cad" || CAD.has(i.id)));
  function montaCt(){
    const L = ctItens(); ctBox.hidden = !L.length;
    const on = ctOn && !!L.length;
    $("#map").classList.toggle("ct-on", on); body.classList.toggle("com-cartao", on); ctG.hidden = !on; $("#ctT").setAttribute("aria-expanded", String(on));
    if (on){
      const ch = L.map(i=>i.id + numDe(i._q) + Object.keys(LETRA.get(i.id) || {}).join("")).join("|");
      if (ch !== ctChave){
        ctChave = ch; ctG.classList.toggle("duas", L.every(i=>i.alternativas.length === 2));
        ctG.style.setProperty("--ctr", Math.ceil(L.length / 2)); ctG.innerHTML = L.map(i=>{ const m = LETRA.get(i.id) || {}, n = numDe(i._q) + (i._q.itens.length > 1 ? i.rotulo.replace(/^.*?([a-z])\W*$/i, "$1") : "");
          return `<div class="ct-l" data-ct="${i.id}" role="radiogroup" aria-label="${T("Questão {n}", {n})}"><button class="ct-q" type="button" data-go="${i._q.id}">${n}</button>${Object.keys(m).map(a=>`<button class="ct-b" type="button" role="radio" data-ca="${a}">${m[a]}</button>`).join("")}</div>`; }).join("");
      }
      L.forEach(pintaCt); ctAtual();
    }
    ctConta(L);
  }
  function ctConta(L){
    const marc = L.filter(i=>st(i.id).escolha).length, falta = L.filter(i=>st(i.id).escolha && !st(i.id).confirmado).length;
    $("#ctN").textContent = `${marc}/${L.length}`;
    ctC.hidden = !ctOn || !falta; clearTimeout(ctT0); delete ctC.dataset.ok; ctC.classList.remove("primary");
    ctC.textContent = T("Corrigir") + ` (${falta})`;
  }
  function pintaCt(it){
    if (!ctOn) return;
    const l = ctG.querySelector(`[data-ct="${CSS.escape(it.id)}"]`); if (!l) return;
    const s = st(it.id), ok = !!s.confirmado; l.classList.toggle("ok", ok);
    l.querySelectorAll(".ct-b").forEach(b=>{ const a = b.dataset.ca;
      b.setAttribute("aria-checked", String(s.escolha === a));
      b.classList.toggle("certa", ok && a === it.correta); b.classList.toggle("errada", ok && s.escolha === a && a !== it.correta && !anul(it)); });
  }
  function ctAtual(){
    if (!ctOn || typeof ctG === "undefined") return;
    ctG.querySelectorAll(".cur").forEach(x=>x.classList.remove("cur"));
    const q = qById.get(ativo); if (!q) return;
    let l = null; q.itens.forEach(i=>{ const x = ctG.querySelector(`[data-ct="${CSS.escape(i.id)}"]`); if (x){ x.classList.add("cur"); l ||= x; } });
    if (l && ctG.scrollHeight > ctG.clientHeight && !ctG.matches(":hover")){ const y = l.offsetTop - ctG.offsetTop; if (y < ctG.scrollTop + 24 || y > ctG.scrollTop + ctG.clientHeight - 48) ctG.scrollTop = y - ctG.clientHeight / 2; }
  }
  $("#ctT").addEventListener("click", ()=>{ ctOn = !ctOn; window.qiPrefGravar("cartao", ctOn ? "1" : "0"); pintaPadrao(); montaCt(); });
  ctG.addEventListener("click", e=>{
    const b = e.target.closest("[data-ca]"); if (!b) return;
    const it = OBJ.find(i=>i.id === b.closest("[data-ct]").dataset.ct), s = st(it.id); if (s.confirmado) return;
    if (s.escolha === b.dataset.ca) delete s.escolha; else { s.escolha = b.dataset.ca; if (s.riscadas) delete s.riscadas[s.escolha]; }
    save(); paint(it); ctConta(ctItens());
  });
  ctC.addEventListener("click", ()=>{
    const L = ctItens().filter(i=>st(i.id).escolha && !st(i.id).confirmado); if (!L.length) return;
    if (!ctC.dataset.ok){ ctC.dataset.ok = "1"; ctC.classList.add("primary"); ctC.textContent = T("Confirmar"); ctT0 = setTimeout(()=>ctConta(ctItens()), 4000); return; }
    let ac = 0;
    L.forEach(i=>{ const s = st(i.id); s.confirmado = true; s.status = anul(i) ? "anulada" : s.escolha === i.correta ? "certa" : "errada"; if (s.status === "certa") ac++; });
    save(); refresh(); toast(T("{n} de {t} certas", {n: ac, t: L.length}));
  });
  function paint(it){
    const el = document.getElementById(it.id), s = st(it.id);
    el.dataset.st = s.status || "";
    const pill = el.querySelector("[data-pill]");
    pill.className = "pill " + (s.status||"");
    pill.textContent = s.status === "anulada" && semGab(it) ? T("Sem gabarito") : s.status === "anulada" && it._q.anulada === "excluida" ? T("Excluída") : s.status ? ROT[s.status] : (s.revelado || s.confirmado ? T("Classifique") : T("Pendente"));
    pill.title = s.status === "anulada" ? T("Não conta no acerto") : "";
    const dot = nav.querySelector(`[data-dot="${it.id}"]`); if (dot) dot.className = "dot " + (s.status||"");
    if (it.tipo === "objetiva"){
      const locked = !!s.confirmado, risc = s.riscadas || {};
      el.querySelector(".alts").classList.toggle("locked", locked);
      el.querySelector(".alts").classList.toggle("foco", locked && !gabVis(it));
      const est = numEst(it._q), eb = el.closest("section.q").querySelector(".qest"); if (eb) eb.hidden = !est;
      el.querySelectorAll(".alt").forEach(l=>{
        const id=l.dataset.alt, inp=l.querySelector("input");
        l.classList.toggle("riscada", !!risc[id]);
        const pc = l.querySelector(".pct"); pc.textContent = est ? Math.round(100 * (est.c[ESTL.indexOf(id)] || 0) / est.n) + "%" : ""; pc.title = est ? (est.darcy ? T("No Darcy") : T("Prova oficial")) : "";
        const rb = el.querySelector(`[data-risca="${id}"]`);
        rb.setAttribute("aria-pressed", String(!!risc[id])); rb.disabled = locked;
        const L = (LETRA.get(it.id) || {})[id] || id;
        rb.title = locked ? (risc[id] ? T("Alternativa {x} eliminada durante a resolução", {x: L}) : "") : T("Eliminar alternativa {x}", {x: L});
        rb.setAttribute("aria-label", rb.title || T("Alternativa {x}", {x: L}));
        inp.checked = s.escolha===id; inp.disabled = locked;
        l.classList.toggle("sel", !locked && s.escolha===id);
        l.classList.toggle("right", locked && id===it.correta);
        l.classList.toggle("wrong", locked && s.escolha===id && id!==it.correta && !anul(it));
        l.querySelector(".cm").hidden = !locked || !gabVis(it) || !l.querySelector(".cm").textContent;
      });
      el.querySelector('[data-act="confirmar"]').disabled = locked || !s.escolha;
      el.querySelector('[data-act="confirmar"]').hidden = locked;
      el.querySelector('[data-act="refazer"]').hidden = !locked;
      el.querySelector(".ans").hidden = !locked;
    } else {
      const kb = el.querySelector("[data-keysbox]"); if (kb) kb.hidden = !gabVis(it);
      const ta = el.querySelector("[data-txt]");
      if (ta.value !== (s.texto||"")) ta.value = s.texto||"";
      ta.readOnly = !!s.revelado;
      el.querySelector("[data-pre]").hidden = !!s.revelado;
      el.querySelector("[data-post]").hidden = !s.revelado;
      el.querySelector('[data-act="revelar"]').disabled = !(s.texto||"").trim();
      el.querySelectorAll("[data-key]").forEach(c=> c.checked = !!(s.keys||{})[c.dataset.key]);
      el.querySelectorAll(".cls").forEach(b=> b.classList.toggle("on", s.status===b.dataset.v));
    }
    pintaGab(el, !gabVis(it)); pintaCt(it);
    const an = el.querySelector(".ans");
    if (an && (an.hidden || an.classList.contains("oculto") || an.closest("[hidden]"))) ytPara(el);
  }
  /* gabarito visível? Objetiva: começa oculto depois de confirmar (o verde já mostra a certa); discursiva: começa aberto,
     porque "Ver resposta sugerida" já é o pedido para ver. A escolha fica salva no item (s.gab). */
  function gabVis(it){ const s = st(it.id); return typeof s.gab === "boolean" ? s.gab : it.tipo !== "objetiva"; }
  function pintaGab(el, oc){
    const a = el.querySelector(".ans"); if (!a) return;
    a.classList.toggle("oculto", oc);
    a.querySelector(".ans-b").hidden = oc;
    const t = a.querySelector(".ans-t");
    t.setAttribute("aria-expanded", String(!oc));
    t.querySelector("[data-tl]").textContent = oc ? T("Mostrar") : T("Ocultar");
  }
  /* ocultar/mostrar o gabarito; se o cabeçalho do gabarito ficou acima da tela, volta até ele */
  function alternaGab(it, oc){
    const s = st(it.id), el = document.getElementById(it.id);
    const ver = oc === undefined ? !gabVis(it) : !oc;
    if (el._gabAnim) return;   /* ainda encolhendo do clique anterior */
    const partes = () => [el.querySelector(".ans-b"), ...el.querySelectorAll(".alt .cm")];
    const aplica = () => {
      s.gab = ver; save(); paint(it);
      if (!s.gab){
        const a = el.querySelector(".ans"), r = a.getBoundingClientRect(), bar = $(".bar");
        const topo = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
        if (r.top < topo + 8) window.scrollBy({top: r.top - topo - 80, behavior:"instant"});
      }
    };
    if (!ver && gabVis(it)){ el._gabAnim = true; animaAltura(partes(), false, ()=>{ el._gabAnim = false; aplica(); }); }
    else { const tinha = gabVis(it); aplica(); if (ver && !tinha) animaAltura(partes(), true); }
  }
  const gabAberto = it => { const s = st(it.id); return it.tipo === "objetiva" ? !!s.confirmado : !!s.revelado; };
  /* cor da questão no mapa: sem item avaliado = neutra; tudo certo = verde; tudo errado = vermelha; misto/parcial = amarela */
  function qStatus(q, de = st){
    const todos = q.itens.map(i=>de(i.id).status).filter(Boolean), ss = todos.filter(conta);
    if (!ss.length) return todos.length ? "anulada" : "";
    if (ss.every(s=>s==="certa")) return ss.length === q.itens.length ? "certa" : "";
    if (ss.every(s=>s==="errada")) return "errada";
    return "parcial";
  }

  function refresh(){
    ITENS.forEach(paint);
    /* barra do topo: na aba Revisão, conta só os itens da lista e as respostas da revisão */
    const base = emRev ? ITENS.filter(i=>CAD.has(i.id)) : ITENS;
    const tot = base.length;
    const doneV = base.filter(i=>st(i.id).status);
    const cV = {certa:0,parcial:0,errada:0,anulada:0}; doneV.forEach(i=>cV[st(i.id).status]++);
    const avalV = doneV.filter(i=>conta(st(i.id).status));
    const avV = avalV.reduce((a,i)=>a+i.pontos,0), gV = avalV.reduce((a,i)=>a+i.pontos*FATOR[st(i.id).status],0);
    /* resultado da prova: sempre a 1ª tentativa */
    const done = ITENS.filter(i=>s1(i.id).status);
    const c = {certa:0,parcial:0,errada:0,anulada:0}; done.forEach(i=>c[s1(i.id).status]++);
    const aval = done.filter(i=>conta(s1(i.id).status));
    const ptsAval = aval.reduce((a,i)=>a+i.pontos,0);
    const ptsGanhos = aval.reduce((a,i)=>a+i.pontos*FATOR[s1(i.id).status],0);
    const totPts = ITENS.reduce((a,i)=>a+i.pontos,0);
    const escala = PROVA.notaMax ? PROVA.notaMax/totPts : 1;
    const pct = (a,b) => b ? (Math.round(a/b*1000)/10).toLocaleString(T.locale()) + "%" : "—";
    const fr = (a,b) => `${num(a,0)} / ${num(b,0)}`;
    const frv = (a,b) => `${num(a,0)}<small> / ${num(b,0)}</small>`;
    const ganho = its => its.reduce((a,i)=>a+i.pontos*(FATOR[s1(i.id).status]||0),0);
    const cont = (its,k) => its.filter(i=>s1(i.id).status===k).length;

    pintaPager();
    $("#progTxt").innerHTML = `${T("{n} de {t}", {n: doneV.length, t: tot})}<span class="sc-l"> ${emRev ? T("itens refeitos") : T("itens avaliados")}</span>`;
    const trk = $("#track");   /* as três faixas ficam; só a largura muda, para crescer aos poucos */
    if (trk.children.length !== 3) trk.innerHTML = `<i class="t-ok"></i><i class="t-mid"></i><i class="t-bad"></i>`;
    ["certa","parcial","errada"].forEach((k,j)=>{ trk.children[j].style.width = (tot ? cV[k]/tot*100 : 0) + "%"; });
    $("#score").innerHTML = `<b>${num(gV,0)}</b> / ${num(avV,0)} · ${pct(gV,avV)}<span class="sc-l"> ${emRev ? T("na revisão") : T("dos avaliados")}</span>`;
    const nErr = errosLista(true).filter(i=>!s2(i.id).status).length, badge = $("#errN");   /* o que falta refazer */
    badge.textContent = nErr; badge.classList.toggle("has", nErr>0);

    /* mapa */
    const qc = {"":0, certa:0, parcial:0, errada:0, anulada:0};
    PROVA.questoes.forEach(q=>{
      const inCad = view==="cad" && q.itens.some(i=>CAD.has(i.id));
      const s = qStatus(q); if (!emRev || inCad) qc[s]++;
      mapGrid.querySelector(`[data-sq="${q.id}"]`).className = "sq " + s + (inCad ? " in-cad" : "") + (q.id===ativo ? " cur" : "") + (marcada(q.id) ? " marc" : "");
    });
    $("#mapLeg").innerHTML = [["",T("Não respondida")],["certa",ROT.certa],["parcial",ROT.parcial],["errada",ROT.errada],...(qc.anulada ? [["anulada",PROVA.questoes.some(q=>q.anulada && q.anulada !== "sem") ? ROT.anulada : T("Sem gabarito")]] : []),["marc",T("Marcada")]].map(([k,l])=>`<li><i class="${k}"></i>${l}<b>${k==="marc" ? PROVA.questoes.filter(q=>marcada(q.id)).length : qc[k]}</b></li>`).join("");

    /* sumário */
    GRUPOS.forEach(g=>{
      nav.querySelector(`[data-gc="${g.id}"]`).textContent = view==="cad"
        ? `${g.itens.filter(i=>CAD.has(i.id)).length}`
        : `${g.itens.filter(i=>s1(i.id).status).length}/${g.itens.length}`;
    });

    /* caderno */
    montaCt();
    if (view==="cad"){
      const L = [...CAD].map(id=>ITENS.find(i=>i.id===id));
      const temas = new Set(L.map(i=>i._q._g)).size;
      const ainda = L.filter(i=>["errada","parcial"].includes(st(i.id).status)).length;
      const refeitos = L.filter(i=>st(i.id).status==="certa").length;
      const nt = T.n(temas, "tema", "temas");
      $("#cadInfo").textContent = !L.length ? "" : rev === "mar"
        ? `${T("{a} em {b}", {a: T.n(L.length, "item marcado", "itens marcados"), b: nt})} · ${T.n(refeitos, "certo", "certos")}. ${T('A lista fica fixa enquanto você revisa; "Atualizar lista" retira as questões desmarcadas.')}`
        : `${T("{a} em {b}", {a: T.n(L.length, "item", "itens"), b: nt})} · ${T.n(refeitos, "refeito certo", "refeitos certos")}, ${T("{n} ainda com erro", {n: ainda})}. `
          + (rev === "amb" ? T('A lista fica fixa enquanto você refaz; "Atualizar lista" retira os recuperados e as desmarcadas.') : T('A lista fica fixa enquanto você refaz; "Atualizar lista" retira os recuperados.'))
          + " " + T("Suas respostas da aba Questões ficam guardadas; o balanço está no fim desta aba.");
    }

    /* resultado */
    $("#sum").innerHTML = `
      <div class="stat"><span class="v">${frv(ptsGanhos,totPts)}</span><span class="k">${T("pontos no total · {p}", {p: pct(ptsGanhos,totPts)})}</span></div>
      <div class="stat"><span class="v">${pct(ptsGanhos,ptsAval)}</span><span class="k">${T("aproveitamento nos avaliados ({f})", {f: fr(ptsGanhos,ptsAval)})}</span></div>
      ${PROVA.notaMax ? `<div class="stat"><span class="v">${frv(ptsGanhos*escala,PROVA.notaMax)}</span><span class="k">${T("nota na escala da prova · {p}", {p: pct(ptsGanhos,totPts)})}</span></div>` : ""}
      ${(() => { const L = PROVA.questoes.filter(q => estatDe(q) && !q.anulada && ["certa", "errada", "parcial"].includes(st(q.itens[0].id).status));
        return L.length ? `<div class="stat"><span class="v">${Math.round(L.reduce((a, q) => a + 100 * (q.estat.c[ESTL.indexOf(q.itens[0].correta)] || 0) / q.estat.n, 0) / L.length)}%</span><span class="k">${T("prova oficial, nas mesmas questões")}</span></div>` : ""; })()}
      ${(() => { const L = PROVA.questoes.filter(q => darcyDe(q) && !q.anulada && ["certa", "errada", "parcial"].includes(st(q.itens[0].id).status));
        return L.length ? `<div class="stat"><span class="v">${Math.round(L.reduce((a, q) => a + acertoEst(q, darcyDe(q)), 0) / L.length)}%</span><span class="k">${T("no Darcy, nas mesmas questões")}</span></div>` : ""; })()}
      <div class="stat ok"><span class="v">${c.certa}</span><span class="k">${T("certas")}</span></div>
      <div class="stat mid"><span class="v">${c.parcial}</span><span class="k">${T("parciais")}</span></div>
      <div class="stat bad"><span class="v">${c.errada}</span><span class="k">${T("erradas")}</span></div>
      <div class="stat"><span class="v">${tot-done.length}</span><span class="k">${T("não avaliados")}</span></div>
      ${(()=>{ const n = PROVA.questoes.filter(q=>marcada(q.id)).length;   /* marca-se o que se acertou e se quer rever: contar acertos aqui não diz nada */
        return n ? `<div class="stat"><span class="v">${n}</span><span class="k">${n===1?T("marcada"):T("marcadas")}</span></div>` : ""; })()}
      ${crTotal() >= 1 ? `<div class="stat"><span class="v">${fmtT(crTotal())}</span><span class="k">${T("tempo no cronômetro · média de {m} por questão", {m: fmtT(crTotal()/PROVA.questoes.length)})}</span></div>` : ""}`;
    const comT = crTotal() >= 1, tQ = qs => fmtT(qs.reduce((a,q)=>a+crDe(q.id),0));
    $("#byt").innerHTML = `<thead><tr><th>${T("Tema|bloco")}</th><th class="num">${T("Itens")}</th><th class="num">${T("Certas")}</th><th class="num">${T("Parciais")}</th><th class="num">${T("Erradas")}</th><th class="num">${T("Pontos")}</th><th class="num">%</th>${comT?`<th class="num">${T("Tempo")}</th>`:""}</tr></thead><tbody>` +
      GRUPOS.map(g=>{ const v=g.itens.reduce((a,i)=>a+i.pontos,0), gg=ganho(g.itens);
        return `<tr><td>${g.nome}</td><td class="num">${g.itens.length}</td><td class="num">${cont(g.itens,"certa")}</td><td class="num">${cont(g.itens,"parcial")}</td><td class="num">${cont(g.itens,"errada")}</td><td class="num">${fr(gg,v)}</td><td class="num">${pct(gg,v)}</td>${comT?`<td class="num">${tQ(g.qs)}</td>`:""}</tr>`; }).join("") + `</tbody>`;
    /* no Darcy: as mais erradas entre as que você já respondeu (as outras ficam de fora, para não dar pista) */
    { const E = window.QI_ESTAT, L = PROVA.questoes.filter(q => !q.anulada && st(q.itens[0].id).confirmado && darcyDe(q)).map(q => ({q, e: darcyDe(q)})).map(x => ({...x, p: acertoEst(x.q, x.e)})).sort((a, b) => a.p - b.p).slice(0, 10), n = E && E.n ? E.n() : 0;
      $("#resD").hidden = !L.length; $("#resDn").textContent = n ? T.n(n, "pessoa fez", "pessoas fizeram") : "";
      $("#byDarcy").innerHTML = !L.length ? "" : `<thead><tr><th>${T("Mais erradas")}</th><th>${T("Tema|bloco")}</th><th class="num">${T("Acerto")}</th><th class="num">${T("Você")}</th></tr></thead><tbody>` +
        L.map(({q, p}) => { const s = st(q.itens[0].id).status; return `<tr><td><button class="map-link" type="button" data-go="${q.id}">${T("Q{n}", {n: numDe(q)})}</button></td><td>${q.tema}</td><td class="num">${Math.round(p)}%</td><td class="num">${s === "certa" ? "✓" : "✕"}</td></tr>`; }).join("") + "</tbody>"; }
    const difs = Object.keys(DIF).filter(d=>ITENS.some(i=>i.dificuldade===d));
    $("#byd").innerHTML = difs.length ? `<thead><tr><th>${T("Dificuldade")}</th><th class="num">${T("Itens")}</th><th class="num">${T("Certas")}</th><th class="num">${T("Parciais")}</th><th class="num">${T("Erradas")}</th><th class="num">${T("Pontos")}</th><th class="num">%</th></tr></thead><tbody>` +
      difs.map(d=>{ const its=ITENS.filter(i=>i.dificuldade===d), v=its.reduce((a,i)=>a+i.pontos,0), gg=ganho(its);
        return `<tr><td>${DIF[d]}</td><td class="num">${its.length}</td><td class="num">${cont(its,"certa")}</td><td class="num">${cont(its,"parcial")}</td><td class="num">${cont(its,"errada")}</td><td class="num">${fr(gg,v)}</td><td class="num">${pct(gg,v)}</td></tr>`; }).join("") + `</tbody>` : "";
    /* por banca: só aparece quando alguma questão diz de onde veio; ordem = mais itens feitos primeiro */
    const bancas = new Map();
    if (PROVA.questoes.some(q=>q.banca)) PROVA.questoes.forEach(q=>{ const b = q.banca || "Sem banca"; bancas.set(b, (bancas.get(b)||[]).concat(q.itens)); });
    $("#bybW").hidden = !bancas.size;
    $("#byb").innerHTML = !bancas.size ? "" : `<thead><tr><th>${T("Banca")}</th><th class="num">${T("Itens")}</th><th class="num">${T("Feitos")}</th><th class="num">${T("Certas")}</th><th class="num">${T("Erradas")}</th><th class="num">%</th></tr></thead><tbody>` +
      [...bancas].map(([b,its])=>({b, its, feitos: its.filter(i=>s1(i.id).status).length}))
        .sort((x,y)=> (x.b==="Sem banca")-(y.b==="Sem banca") || y.feitos-x.feitos || y.its.length-x.its.length || x.b.localeCompare(y.b))
        .map(({b,its,feitos})=>{ const v=its.reduce((a,i)=>a+i.pontos,0), gg=ganho(its);
          return `<tr><td>${esc(b === "Sem banca" ? T("Sem banca") : b)}</td><td class="num">${its.length}</td><td class="num">${feitos}</td><td class="num">${cont(its,"certa")}</td><td class="num">${cont(its,"errada")}</td><td class="num">${feitos?pct(gg,v):"—"}</td></tr>`; }).join("") + `</tbody>`;
    $("#byq").innerHTML = `<thead><tr><th>${T("Questão")}</th><th>${T("Tema|bloco")}</th><th class="num">${T("Pontos")}</th><th class="num">%</th>${comT?`<th class="num">${T("Tempo")}</th>`:""}</tr></thead><tbody>` +
      LISTA.map(q=>{ const v=q.itens.reduce((a,i)=>a+i.pontos,0), gg=ganho(q.itens);
        return `<tr><td>${T("Q{n}", {n: numDe(q)})}</td><td>${q.tema}</td><td class="num">${fr(gg,v)}</td><td class="num">${pct(gg,v)}</td>${comT?`<td class="num">${tQ([q])}</td>`:""}</tr>`; }).join("") + `</tbody>`;
    if (emRev) resultadoRevisao(pct); else pintaHist(pct);
  }

  /* ---------- tentativas: "Nova tentativa" guarda o resultado da aba Questões e recomeça do zero ----------
     Cada tentativa guarda data, pontos, contagens, tempo, % por tema e o status de cada item (KEY + ":tentativas").
     A tentativa atual aparece como a última linha das tabelas. */
  const HIST_KEY = KEY + ":tentativas";
  const carregaHist = () => { try { const a = JSON.parse(localStorage.getItem(HIST_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch(_) { return []; } };
  let HIST = carregaHist();
  const gravaHist = () => { try { localStorage.setItem(HIST_KEY, JSON.stringify(HIST)); } catch(_){} };
  function resumoAtual(){
    const its = {}, tema = {};
    let pts = 0, tot = 0, n = {certa:0, parcial:0, errada:0, anulada:0};
    ITENS.forEach(i=>{ const st1 = s1(i.id).status; if (!anul(i)) tot += i.pontos; if (st1){ its[i.id] = st1; n[st1]++; pts += i.pontos*FATOR[st1]; } });
    GRUPOS.forEach(g=>{ const v = g.itens.reduce((a,i)=>a+i.pontos,0), gg = g.itens.reduce((a,i)=>a+i.pontos*(FATOR[s1(i.id).status]||0),0); if (v && g.itens.some(i=>s1(i.id).status)) tema[g.nome] = gg/v; });
    return {data: Date.now(), pts, tot, n, aval: n.certa + n.parcial + n.errada, tempo: Math.round(crTotal()), tema, its};
  }
  const dataCurta = t => new Date(t).toLocaleDateString(T.locale(), {day:"2-digit", month:"2-digit", year:"numeric"});
  function pintaHist(pct){
    const box = $("#hist"); box.hidden = !HIST.length; if (!HIST.length) return;
    const L = HIST.concat([Object.assign(resumoAtual(), {atual:true})]);
    const nome = (t,i) => t.atual ? T("Atual") : T("{n}ª", {n: i+1});
    $("#histT").innerHTML = `<thead><tr><th>${T("Tentativa")}</th><th>${T("Data")}</th><th class="num">${T("Pontos")}</th><th class="num">%</th><th class="num">${T("Certas")}</th><th class="num">${T("Parciais")}</th><th class="num">${T("Erradas")}</th><th class="num">${T("Avaliados")}</th><th class="num">${T("Tempo")}</th></tr></thead><tbody>` +
      L.map((t,i)=>`<tr${t.atual ? ' class="atual"' : ""}><td>${nome(t,i)}</td><td>${t.atual ? T("agora") : dataCurta(t.data)}</td><td class="num">${num(t.pts,0)} / ${num(t.tot,0)}</td><td class="num">${pct(t.pts,t.tot)}</td><td class="num">${t.n.certa}</td><td class="num">${t.n.parcial}</td><td class="num">${t.n.errada}</td><td class="num">${t.aval} / ${ITENS.length}</td><td class="num">${t.tempo >= 1 ? fmtT(t.tempo) : "—"}</td></tr>`).join("") + `</tbody>`;
    $("#histTema").innerHTML = `<thead><tr><th>${T("Tema|bloco")}</th>${L.map((t,i)=>`<th class="num">${nome(t,i)}</th>`).join("")}</tr></thead><tbody>` +
      GRUPOS.map(g=>`<tr><td>${g.nome}</td>${L.map(t=>`<td class="num">${g.nome in (t.tema||{}) ? pct(t.tema[g.nome],1) : "—"}</td>`).join("")}</tr>`).join("") + `</tbody>`;
    const SIM = {certa:"✓", parcial:"½", errada:"✗"};
    $("#histQ").innerHTML = `<thead><tr><th>${T("Questão")}</th><th>${T("Tema|bloco")}</th>${L.map((t,i)=>`<th class="num">${nome(t,i)}</th>`).join("")}</tr></thead><tbody>` +
      LISTA.flatMap(q=>q.itens).map(i=>`<tr><td>${rotQ(i)}</td><td>${esc(strip(i._q.tema))}</td>${L.map(t=>{ const x = (t.its||{})[i.id]; return `<td class="num"><span class="hq ${x || "nada"}" title="${x ? ROT[x] : T("Sem resposta")}">${x ? SIM[x] : "·"}</span></td>`; }).join("")}</tr>`).join("") + `</tbody>`;
  }
  const tentZone = $("#tentZone"), tentBtn = `<button class="btn" id="novaTent" type="button">${T("Nova tentativa")}</button>`;
  tentZone.addEventListener("click", e=>{
    const id = e.target.id;
    if (id === "novaTent"){
      if (!ITENS.some(i=>s1(i.id).status)) return toast(T("Responda alguma questão antes de começar outra tentativa."));
      tentZone.innerHTML = `<span class="confirm">${T("Guardar esta tentativa e recomeçar do zero?")} <button class="btn primary" id="tentSim" type="button">${T("Guardar e recomeçar")}</button><button class="btn ghost" id="tentNao" type="button">${T("Cancelar")}</button></span>`;
    } else if (id === "tentSim"){
      HIST.push(resumoAtual()); gravaHist();
      S = {}; R = {}; ALTS_REV = {}; gravaAltRev(); save(); crZera(); pintaMarcas();
      tentZone.innerHTML = tentBtn; refresh();
      if (UM) mostraPg(paginas()[0]); else window.scrollTo({top:topOfContent(), behavior:"instant"});
      toast(T("Tentativa {n} guardada. Boa sorte na próxima!", {n: HIST.length}));
    } else if (id === "tentNao"){ tentZone.innerHTML = tentBtn; }
  });
  const histZone = $("#histZone"), histBtn = `<button class="btn ghost" id="histDel" type="button">${T("Apagar histórico")}</button>`;
  histZone.addEventListener("click", e=>{
    const id = e.target.id;
    if (id === "histDel") histZone.innerHTML = `<span class="confirm">${T("Apagar as tentativas guardadas?")} <button class="btn" id="histSim" type="button">${T("Apagar")}</button><button class="btn ghost" id="histNao" type="button">${T("Cancelar")}</button></span>`;
    else if (id === "histSim"){ HIST = []; gravaHist(); histZone.innerHTML = histBtn; refresh(); toast(T("Histórico apagado")); }
    else if (id === "histNao") histZone.innerHTML = histBtn;
  });

  /* ---------- resultado da revisão (fim da aba Revisão): compara a 1ª tentativa com a revisão ----------
     Universo: todos os itens que entraram na revisão pelo filtro atual (mesmo os que "Atualizar lista" já tirou). */
  const ERR = s => s === "errada" || s === "parcial";
  function situacao(i){
    const a = s1(i.id).status, b = s2(i.id).status;
    if (!b) return ["pend", T("Não refeito")];
    if (b === "certa") return ERR(a) ? ["rec", T("Recuperada")] : ["conf", T("Acertou de novo")];
    if (b === "parcial") return ["mid", ERR(a) ? T("Parcial na revisão") : T("Caiu para parcial")];
    return ERR(a) ? ["man", T("Manteve o erro")] : ["nova", T("Errou na revisão")];
  }
  function resultadoRevisao(pct){
    const U = errosLista(false), box = $("#resRev");
    box.hidden = !U.length; if (!U.length) return;
    const sit = new Map(U.map(i=>[i.id, situacao(i)]));
    const n = k => U.filter(i=>sit.get(i.id)[0] === k).length;
    const feitos = U.filter(i=>s2(i.id).status), erros1 = U.filter(i=>ERR(s1(i.id).status));
    const rec = n("rec"), man = n("man"), mid = n("mid"), conf = n("conf"), nova = n("nova"), pend = n("pend");
    const stat = (cls, v, k) => `<div class="stat${cls ? " " + cls : ""}"><span class="v">${v}</span><span class="k">${k}</span></div>`;
    $("#sumRev").innerHTML =
      stat("", `${feitos.length}<small> / ${U.length}</small>`, T("itens refeitos")) +
      (erros1.length ? stat("ok", rec, T("recuperadas · {p} dos {n} erros da 1ª vez", {p: pct(rec, erros1.length), n: erros1.length})) : "") +
      (erros1.length ? stat("bad", man, T("mantiveram o erro")) : "") +
      (mid ? stat("mid", mid, T("parciais na revisão")) : "") +
      (conf || nova ? stat("", conf, T("certas da 1ª vez que você acertou de novo") + (nova ? " · " + T.n(nova, "errada na revisão", "erradas na revisão") : "")) : "") +
      (pend ? stat("", pend, T("ainda não refeitos")) : "");
    const temas = GRUPOS.filter(g=>U.some(i=>i._q._g === g));
    $("#bytRev").innerHTML = `<thead><tr><th>${T("Tema|bloco")}</th><th class="num">${T("Itens")}</th><th class="num">${T("Refeitos")}</th><th class="num">${T("Recuperadas")}</th><th class="num">${T("Com erro")}</th><th class="num">${T("Acerto na revisão")}</th></tr></thead><tbody>` +
      temas.map(g=>{ const its = U.filter(i=>i._q._g === g), f = its.filter(i=>s2(i.id).status), ok = f.filter(i=>s2(i.id).status === "certa").length;
        return `<tr><td>${g.nome}</td><td class="num">${its.length}</td><td class="num">${f.length}</td><td class="num">${its.filter(i=>sit.get(i.id)[0]==="rec").length}</td><td class="num">${f.filter(i=>s2(i.id).status !== "certa").length}</td><td class="num">${pct(ok, f.length)}</td></tr>`; }).join("") + `</tbody>`;
    const ordemTela = it => LISTA.indexOf(it._q);
    $("#byqRev").innerHTML = `<thead><tr><th>${T("Questão")}</th><th>${T("Tema|bloco")}</th><th>${T("1ª vez")}</th><th>${T("Revisão")}</th><th>${T("Situação")}</th></tr></thead><tbody>` +
      U.slice().sort((a,b)=>ordemTela(a) - ordemTela(b)).map(i=>{ const a = s1(i.id).status, b = s2(i.id).status, [k, t] = sit.get(i.id);
        return `<tr><td><button class="map-link" type="button" data-go="${i._q.id}">${rotQ(i)}</button>${marcada(i._q.id) ? ` <span class="muted">· ${T("marcada")}</span>` : ""}</td><td>${esc(strip(i._q.tema))}</td><td>${a ? ROT[a] : "—"}</td><td>${b ? ROT[b] : "—"}</td><td><span class="sit ${k}">${t}</span></td></tr>`; }).join("") + `</tbody>`;
  }

  const rotQ = i => i._q.itens.length>1 ? `${T("Q{n}", {n: numDe(i._q)})} · ${i.rotulo}` : T("Q{n}", {n: numDe(i._q)});
  function textoCaderno(){
    const L = errosLista(false);
    if (!L.length) return T("Revisão vazia.");
    let t = `${T("Revisão").toUpperCase()} (${REVS[rev].toLowerCase()}) — ${PROVA.titulo}\n${(PROVA.disciplina && PROVA.disciplina.nome) || ""}\n`;
    GRUPOS.forEach(g=>{
      const its = L.filter(i=>i._q._g===g); if (!its.length) return;
      t += `\n## ${g.nome}\n`;
      its.forEach(i=>{ const a = s1(i.id).status, b = s2(i.id).status; t += `• ${rotQ(i)} [${T("1ª vez")}: ${a ? ROT[a] : T("sem resposta")}${b ? ` · ${T("revisão")}: ${ROT[b]}` : ""}${marcada(i._q.id) ? " · " + T("marcada") : ""}]\n  ${T("Tema|bloco")}: ${i._q.tema} › ${i.tema}\n  ${T("Ideia")}: ${i.ideia}\n  ${T("Enunciado")}: ${strip(i.enunciado)}\n\n`; });
    });
    return t.trim();
  }
  function redo(id){
    if (emRev) R[id] = {};
    else { const v = S[id] || {}, p1 = v.p1 || v.status; S[id] = p1 ? {p1} : {}; }   /* a 1ª resposta não se perde ao refazer */
    save();
    if (emRev){ const it = OBJ.find(i=>i.id === id); if (it){ sorteiaRev(it); gravaAltRev(); aplicarAlts(); } }
  }

  /* ---------- eventos ---------- */
  mainEl.addEventListener("input", e=>{
    const it = e.target.closest(".item"); if(!it) return;
    const s = st(it.dataset.id);
    if (e.target.matches("[data-txt]")){ s.texto = e.target.value; it.querySelector('[data-act="revelar"]').disabled = !s.texto.trim(); save(); }
  });
  mainEl.addEventListener("change", e=>{
    const it = e.target.closest(".item"); if(!it) return;
    const s = st(it.dataset.id);
    if (e.target.matches("[data-key]")){ (s.keys ||= {})[e.target.dataset.key] = e.target.checked; save(); }
    if (e.target.type==="radio" && !s.confirmado){
      s.escolha = e.target.value;
      if (s.riscadas) delete s.riscadas[s.escolha];   /* marcar uma alternativa eliminada a traz de volta */
      save(); paint(ITENS.find(i=>i.id===it.dataset.id)); ctConta(ctItens());
    }
  });
  mainEl.addEventListener("click", e=>{
    const ad = e.target.closest("[data-adiar]");
    if (ad){ const on = window.QI_ADIAR.mudar(ad.dataset.adiar); ad.setAttribute("aria-pressed", String(on)); toast(on ? T("Volta amanhã") : T("De volta para hoje")); if (on && UM) vaiQuestao(1); return; }
    const nt = e.target.closest("[data-nota]");
    if (nt){ window.QI_NOTA.abrir(nt.dataset.nota); return; }
    const es = e.target.closest("[data-est]");
    if (es){ abrirEstat(es.dataset.est); return; }
    const er = e.target.closest("[data-erro]");
    if (er){ window.QI_ERRO.abrir(er.dataset.erro); return; }
    const fl = e.target.closest("[data-flag]");
    if (fl){ marcar(fl.dataset.flag, !marcada(fl.dataset.flag)); return; }
    const b = e.target.closest("button"); if(!b) return;
    const el = b.closest(".item"); if(!el) return;
    const it = ITENS.find(i=>i.id===el.dataset.id), s = st(it.id);
    const act = b.dataset.act;
    if (act==="ocultar"){ alternaGab(it); return; }
    if (act==="ia"){ window.QI.ia.abrir(textoIA(it), toast); return; }
    if (act==="revelar"){ s.revelado = true; }
    else if (act==="naosei"){ s.revelado = true; s.status = "errada"; if(!(s.texto||"").trim()) s.texto = T("(sem resposta)"); }
    else if (act==="confirmar" && s.escolha){ s.confirmado = true; s.status = s.escolha===it.correta ? "certa" : "errada"; }
    else if (b.dataset.risca && !s.confirmado){
      const a = b.dataset.risca, r = (s.riscadas ||= {});
      if (r[a]) delete r[a]; else { r[a] = true; if (s.escolha === a) delete s.escolha; }   /* eliminar a marcada desmarca */
      save(); paint(it); return;
    }
    else if (act==="refazer"){ redo(it.id); }
    else if (b.dataset.v){ s.status = b.dataset.v; }
    else return;
    if (anul(it) && s.status) s.status = "anulada";
    save(); refresh();
    if (act==="refazer"){ const ta = el.querySelector("textarea"); if (ta) ta.focus(); }
    if (act==="confirmar"){
      if (s.status === "certa") anima(el.querySelector(".alt.right"), "pula");
      else if (s.status === "errada") anima(el.querySelector(".alt.wrong"), "treme");
      anima(el.querySelector(".ans"), "entra");
    }
    if (act==="revelar" || act==="naosei") anima(el.querySelector("[data-post]"), "entra");
    if (b.dataset.v) anima(b, "pulso");
  });

  $("#incParc").addEventListener("change", ()=>{
    try{ localStorage.setItem(KEY+":parc", $("#incParc").checked?"1":""); }catch(_){}
    if (view==="cad"){ buildCad(true); window.scrollTo({top:topOfContent(), behavior:"instant"}); }
    refresh();
  });
  $("#cadUpd").addEventListener("click", ()=>{
    const fora = (R.__fora ||= {});
    ITENS.forEach(i=>{ if (s2(i.id).status === "certa" && ["errada","parcial"].includes(s1(i.id).status)) fora[i.id] = 1; });
    save(); buildCad(); refresh(); window.scrollTo({top:topOfContent(), behavior:"instant"}); toast(T("Lista atualizada")); });
  /* Refazer todos apaga as respostas da revisão da lista: pede confirmação, como os outros botões que apagam */
  const redoZone = $("#redoZone"), redoBtn = `<button class="btn" id="redoAll" type="button">${T("Refazer todos")}</button>`;
  redoZone.addEventListener("click", e=>{
    const id = e.target.id;
    if (id === "redoAll"){ redoZone.innerHTML = `<span class="confirm">${T("Apagar o que refez aqui?")} <button class="btn" id="redoSim" type="button">${T("Refazer")}</button><button class="btn ghost" id="redoNao" type="button">${T("Cancelar")}</button></span>`; return; }
    if (id === "redoNao"){ redoZone.innerHTML = redoBtn; return; }
    if (id !== "redoSim") return;
    redoZone.innerHTML = redoBtn;
    const ids = [...CAD]; ids.forEach(redo); refresh();
    if (ids[0]){ if (UM) mostraPg(ITENS.find(i=>i.id===ids[0])._q.id); else rolaY(document.getElementById(ids[0])); }
  });
  $("#copyCad").addEventListener("click", ()=>{
    const t = textoCaderno();
    try { navigator.clipboard.writeText(t).then(()=>toast(T("Caderno copiado")), ()=>fallback(t)); } catch(_) { fallback(t); }
  });
  function fallback(t){ const ta=document.createElement("textarea"); ta.value=t; ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); let ok=false; try{ok=document.execCommand("copy");}catch(_){} ta.remove(); toast(ok?T("Caderno copiado"):T("Não foi possível copiar. Selecione o texto manualmente.")); }
  function toast(m){ const d=document.createElement("div"); d.className="toast"; d.textContent=m; document.body.appendChild(d); setTimeout(()=>d.remove(),2200); }

  const zone = $("#resetZone");
  const resetBtn = `<button class="btn ghost" id="resetAll" type="button">${T("Apagar todas as respostas")}</button>`;
  zone.addEventListener("click", e=>{
    if (e.target.id==="resetAll"){ zone.innerHTML = `<span class="confirm">${T("Apagar as respostas da tentativa atual?")} <button class="btn" id="resetYes" type="button">${T("Apagar")}</button><button class="btn ghost" id="resetNo" type="button">${T("Cancelar")}</button></span>`; }
    else if (e.target.id==="resetYes"){
      S={}; R={}; ALTS_REV={}; gravaAltRev(); save(); crZera(); pintaMarcas();
      try { localStorage.removeItem(SEQ_KEY); localStorage.removeItem(ALT_KEY); } catch(_){}
      SEQ = SEQ_BASE; ALTS = null; aplicarOrdem(ordem);   /* volta ao sorteio inicial e às alternativas na ordem padrão */
      refresh(); zone.innerHTML = resetBtn; toast(T("Respostas apagadas")); window.scrollTo(0,0);
    }
    else if (e.target.id==="resetNo"){ zone.innerHTML = resetBtn; }
  });

  /* sincroniza abas abertas da mesma prova e as preferências */
  window.addEventListener("storage", e=>{
    if (ARM && ARM.chaves.has(e.key)){ clearTimeout(saveT); saveT = 0; S = load(); R = load(KEY_R); pintaMarcas(); refresh(); }
    else if (e.key === KEY){ S = load(); pintaMarcas(); refresh(); }
    else if (e.key === KEY_R){ R = load(KEY_R); refresh(); }
    else if (e.key === GF_KEY || e.key === KEY + ":grifos"){ gfPoe(); }
    else if (e.key === HIST_KEY){ HIST = carregaHist(); refresh(); }
    else if (e.key === "qi-pref:" + PROVA.id || e.key === "qi:ordem" || e.key === "qi:nav:m" || e.key === "qi:nav:d"){ aplicaAjustes(); }
    else if (e.key === "qi:layout"){ relayout(); }
    else if (e.key === "qi:tema"){ window.qiTema(); syncPrefs(); }
    else if (e.key === "qi:paleta" || e.key === "qi:paleta-cores"){ window.qiPaleta(); pintaPal(); }
    else if (e.key === "qi:relogio"){ relogio = e.newValue !== "0"; crPinta(); }
    else if (e.key === SEQ_KEY || e.key === ALT_KEY){ SEQ = seqSalva() || SEQ_BASE; ALTS = altSalvas(); if (ordem === "aleatoria") aplicarOrdem("aleatoria"); }
  });

  /* ---------- grifar (v5.31) ----------
     Seleciona um trecho e toca no marca-texto que aparece (ou R); tocar no grifo tira. Vale no enunciado, no caso e nas alternativas.
     Um grifo é [lugar, início, fim, começo do trecho, resumo do trecho]. Lugar: "c" caso compartilhado, "e" enunciado, "i<k>" pergunta do
     item k, "a<k><letra>" alternativa (letra dos dados, não a da tela). Início e fim contam só os caracteres que não são espaço: assim a conta
     é a mesma no modo caderno (que muda o caso de lugar) e com os próprios grifos na tela. Se o texto mudou, o resumo não bate e o grifo
     não aparece. O caso igual em várias questões é grifado em todas. Guarda: window.QI_GRIFO (carregar.js) ou, na página avulsa, KEY + ":grifos". */
  const GF_KEY = "qi:_notas:grifos", GF_FORA = "svg,figure,math,button,.L,.pct,.cm", semEsp = t => t.replace(/\s+/g, "");
  const GF = window.QI_GRIFO || (() => {
    const k = KEY + ":grifos", tudo = () => { try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch(_){ return {}; } };
    return {ler: tudo, gravar(m){ const o = tudo(); for (const q in m) if (m[q].length) o[q] = m[q]; else delete o[q]; try { localStorage.setItem(k, JSON.stringify(o)); return true; } catch(_){ return false; } }};
  })();
  const gfResumo = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  /* caso: o que o modo caderno separa do enunciado (tudo menos o último bloco); marcado agora, com o texto ainda inteiro no lugar */
  const GF_CASO = new Map();
  { const m = new Map();
    for (const q of PROVA.questoes){
      const s = document.querySelector(`#${CSS.escape(q.id)} > .stem`); if (!s || s.children.length < 2 || q.itens.length !== 1 || !(ehCE(q.itens[0]) || /^\s*Caso clínico \d/.test(s.textContent))) continue;
      s.lastElementChild.dataset.gfE = "";
      const t = semEsp(gfTexto(gfLugares(q).get("c"))); if (!m.has(t)) m.set(t, []); m.get(t).push(q.id); GF_CASO.set(q.id, m.get(t));
    } }
  function gfNos(raizes, ok){
    const r = [];
    for (const x of raizes){ if (!x) continue; const w = document.createTreeWalker(x, NodeFilter.SHOW_TEXT);
      while (w.nextNode()){ const n = w.currentNode; if (/\S/.test(n.data) && !n.parentElement.closest(GF_FORA) && (!ok || ok(n))) r.push(n); } }
    return r;
  }
  function gfTexto(nos){ return nos.map(n => n.data).join(""); }
  function gfLugares(q){
    const sec = document.getElementById(q.id), st = sec.querySelector(":scope > .stem"), cx = sec.querySelector(":scope > .cd-ctx"), m = new Map();
    const partido = !!st.querySelector("[data-gf-e]"), dele = n => !!n.parentElement.closest("[data-gf-e]");
    if (partido) m.set("c", gfNos([cx, st], n => !dele(n)));
    m.set("e", gfNos([st], partido ? dele : null));
    q.itens.forEach((it, k) => {
      const el = document.getElementById(it.id);
      m.set("i" + k, gfNos([el.querySelector(".ask")]));
      if (it.tipo === "objetiva" && !ehCE(it)) it.alternativas.forEach(a => m.set("a" + k + a.id, gfNos([el.querySelector(`.alt[data-alt="${CSS.escape(a.id)}"] > span`)])));
    });
    return m;
  }
  const gfCasa = (g, t) => Array.isArray(g) && g[1] >= 0 && g[2] > g[1] && g[2] <= t.length && t.startsWith(g[3], g[1]) && gfResumo(t.slice(g[1], g[2])) === g[4];
  const gfNovo = (l, a, b, t) => [l, a, b, t.slice(a, Math.min(b, a + 16)), gfResumo(t.slice(a, b))];
  function gfTira(alvo = mainEl){
    alvo.querySelectorAll("mark.gf").forEach(m => { const p = m.parentNode; m.replaceWith(...m.childNodes); p.normalize(); });
  }
  function gfPinta(q, L){
    gfTira(document.getElementById(q.id)); if (!Array.isArray(L) || !L.length) return;
    for (const [lugar, nos] of gfLugares(q)){
      const meus = L.filter(g => Array.isArray(g) && g[0] === lugar); if (!meus.length) continue;
      const t = semEsp(gfTexto(nos)), bons = meus.filter(g => gfCasa(g, t)).sort((a, b) => a[1] - b[1]); let base = 0;
      for (const no of nos){
        const pos = []; for (let i = 0; i < no.data.length; i++) if (/\S/.test(no.data[i])) pos.push(i);
        const n = pos.length, cortes = bons.filter(g => g[1] < base + n && g[2] > base).map(g => [g[1] > base ? pos[g[1] - base] : 0, g[2] > base + n ? no.data.length : pos[g[2] - base - 1] + 1, g[1]]);
        base += n;
        for (const [a, b, ini] of cortes.reverse()){
          const meio = a ? no.splitText(a) : no; if (b - a < meio.data.length) meio.splitText(b - a);
          const mk = document.createElement("mark"); mk.className = "gf"; mk.title = T("Tirar grifo"); mk.dataset.l = lugar; mk.dataset.i = ini; meio.replaceWith(mk); mk.append(meio);
        }
      }
    }
  }
  function gfPoe(){ const o = GF.ler(PROVA.questoes.map(q => q.id)) || {}; PROVA.questoes.forEach(q => { if (o[q.id] || document.getElementById(q.id).querySelector("mark.gf")) gfPinta(q, o[q.id]); }); }
  /* muda(grifos válidos do lugar, texto do lugar) → lista nova; uma gravação só, mesmo com o caso em várias questões */
  function gfMuda(q, mudas){
    const ids = new Set([q.id]); if (mudas.c) (GF_CASO.get(q.id) || []).forEach(x => ids.add(x));
    const o = GF.ler([...ids]) || {}, novo = {};
    for (const id of ids){
      const lug = gfLugares(qById.get(id)), r = [];
      for (const [l, nos] of lug){
        const t = semEsp(gfTexto(nos)), L = (Array.isArray(o[id]) ? o[id] : []).filter(g => Array.isArray(g) && g[0] === l && gfCasa(g, t));
        r.push(...(mudas[l] && (id === q.id || l === "c") ? mudas[l](L, t) : L));
      }
      novo[id] = r;
    }
    if (Object.values(novo).some(L => L.length > 60) || !GF.gravar(novo)){ toast(T("Limite de grifos")); return; }
    for (const id of ids) gfPinta(qById.get(id), novo[id]);
  }
  /* o que está selecionado, por lugar, só na questão em que a seleção começa: {q, p: [[lugar, início, fim]]} */
  function gfSel(){
    const s = getSelection(); if (!s || !s.rangeCount || s.isCollapsed) return null;
    const f = s.getRangeAt(0); if (!f.intersectsNode(mainEl)) return null;
    const sec = [...mainEl.querySelectorAll("section.q")].find(x => x.offsetHeight && f.intersectsNode(x)); if (!sec) return null;
    const q = qById.get(sec.id), p = [], conta = t => semEsp(t).length;
    for (const [l, nos] of gfLugares(q)){
      let base = 0, a = -1, b = -1;
      for (const n of nos){
        if (f.intersectsNode(n) && n.parentElement.getClientRects().length){
          const i = base + conta(n.data.slice(0, n === f.startContainer ? f.startOffset : 0)), j = base + conta(n === f.endContainer ? n.data.slice(0, f.endOffset) : n.data);
          if (j > i){ if (a < 0) a = i; b = j; }
        }
        base += conta(n.data);
      }
      if (b > a) p.push([l, a, b]);
    }
    return p.length ? {q, p} : null;
  }
  /* tudo o que foi selecionado já está grifado? Então o botão tira */
  const gfJa = x => { const L = (GF.ler([x.q.id]) || {})[x.q.id] || [], lug = gfLugares(x.q);
    return x.p.every(([l, a, b]) => { const t = semEsp(gfTexto(lug.get(l))); return L.some(g => Array.isArray(g) && g[0] === l && g[1] <= a && g[2] >= b && gfCasa(g, t)); }); };
  function gfAlterna(x){
    const tira = gfJa(x), m = {};
    for (const [l, a, b] of x.p) m[l] = (L, t) => {
      if (tira) return L.filter(g => g[2] <= a || g[1] >= b);
      const j = L.filter(g => g[1] <= b && g[2] >= a), i = Math.min(a, ...j.map(g => g[1])), f = Math.max(b, ...j.map(g => g[2]));   /* encostou em outro: vira um só */
      return [...L.filter(g => !j.includes(g)), gfNovo(l, i, f, t)];
    };
    gfMuda(x.q, m); getSelection().removeAllRanges(); gfEsconde();
  }
  const gfBt = document.createElement("button"); gfBt.type = "button"; gfBt.id = "gfBt"; gfBt.hidden = true;
  gfBt.innerHTML = svg('<path d="m9 14-3 3v2h4l2-2"/><path d="m9 14 7.5-9.5 4 3.3L12 17z"/><path d="M3 21.5h10"/>'); body.appendChild(gfBt);
  let gfX = null, gfT = 0, gfBaixo = false;
  function gfEsconde(){ gfBt.hidden = true; gfX = null; }
  function gfOnde(){
    const s = getSelection(); if (!s.rangeCount) return;
    const rs = [...s.getRangeAt(0).getClientRects()].filter(r => r.width > 1); if (!rs.length) return;
    const u = rs[rs.length - 1], toque = matchMedia("(pointer:coarse)").matches, vao = toque ? 30 : 8, h = gfBt.offsetHeight, w = gfBt.offsetWidth;   /* no toque, embaixo das alças; o menu do celular fica em cima */
    const topo = bar.getBoundingClientRect().bottom + 6, pe = innerHeight - (UM ? 76 : 12) - h;
    let y = u.bottom + vao; if (y > pe) y = rs[0].top - vao - h - (toque ? 24 : 0);
    gfBt.style.top = Math.max(topo, Math.min(pe, y)) + "px"; gfBt.style.left = Math.max(8, Math.min(innerWidth - w - 8, u.right - w / 2)) + "px";
  }
  function gfVe(){
    if (gfBaixo) return;
    const x = tut.hidden ? gfSel() : null; if (!x){ gfEsconde(); return; }
    gfX = x; const ja = gfJa(x); gfBt.title = ja ? T("Tirar grifo") : T("Grifar (R)"); gfBt.setAttribute("aria-label", ja ? T("Tirar grifo") : T("Grifar")); gfBt.classList.toggle("tira", ja);
    gfBt.hidden = false; gfOnde();
  }
  document.addEventListener("selectionchange", () => { clearTimeout(gfT); gfT = setTimeout(gfVe, 220); });   /* a espera também segura o botão quando o toque nele desfaz a seleção */
  document.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" && e.button === 0 && !gfBt.contains(e.target)) gfBaixo = true; }, true);
  ["pointerup","pointercancel"].forEach(t => document.addEventListener(t, () => { if (gfBaixo){ gfBaixo = false; clearTimeout(gfT); gfT = setTimeout(gfVe, 30); } }, true));
  window.addEventListener("scroll", () => { if (!gfBt.hidden) gfOnde(); }, {passive:true});
  gfBt.addEventListener("pointerdown", e => e.preventDefault()); gfBt.addEventListener("mousedown", e => e.preventDefault());
  gfBt.addEventListener("click", () => { if (gfX) gfAlterna(gfX); });
  /* antes de todos: soltar o mouse no fim de uma seleção não marca a alternativa, e tocar no grifo só tira o grifo */
  mainEl.addEventListener("click", e => {
    const s = getSelection(), arrasto = e.detail > 0 && !s.isCollapsed && s.toString().trim() && mainEl.contains(s.anchorNode);
    if (arrasto){ if (e.target.closest(".alt") && e.target.tagName !== "INPUT") e.preventDefault(); return; }
    const m = e.target.closest("mark.gf"); if (!m || e.target.closest("a")) return;
    e.preventDefault(); const i = +m.dataset.i;
    gfMuda(qById.get(m.closest("section.q").id), {[m.dataset.l]: L => L.filter(g => g[1] !== i)});
  }, true);
  gfPoe();

  /* ---------- atalhos de teclado ---------- */
  function itemAtual(){
    const q = ativo && qById.get(ativo); if (!q) return null;
    const obj = q.itens.filter(i=>i.tipo === "objetiva");
    return obj.find(i=>!st(i.id).confirmado) || obj[0] || null;
  }
  function vaiQuestao(passo){
    if (UM) return passoPg(passo);
    const vis = LISTA.filter(q=>document.getElementById(q.id).offsetParent);
    if (!vis.length) return;
    const i = vis.findIndex(q=>q.id === ativo);
    const q = vis[Math.max(0, Math.min(vis.length - 1, (i < 0 ? 0 : i + passo)))];
    go(q.id);
  }
  document.addEventListener("keydown", e=>{
    if (!$("#tut").hidden || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const alvo = e.target;
    if (alvo.closest && alvo.closest("input,textarea,select,[contenteditable]")) return;
    const k = e.key;
    if (k === "ArrowRight" || k === "ArrowLeft"){ e.preventDefault(); vaiQuestao(k === "ArrowRight" ? 1 : -1); return; }
    if (k === "t" || k === "T"){ crAlterna(); toast(CR.ini ? T("Cronômetro rodando") : T("Cronômetro pausado")); return; }
    if ((k === "g" || k === "G") && ativo){
      const q = PROVA.questoes.find(x=>x.id === ativo), abertos = q ? q.itens.filter(gabAberto) : [];
      if (!abertos.length) return;
      const oc = abertos.some(gabVis);
      abertos.forEach(i=>alternaGab(i, oc));
      toast(oc ? T("Gabarito oculto") : T("Gabarito visível")); return;
    }
    if ((k === "m" || k === "M") && ativo){ marcar(ativo, !marcada(ativo)); toast(marcada(ativo) ? T("Questão marcada para revisar") : T("Marcação removida")); return; }
    if ((k === "n" || k === "N") && ativo && window.QI_NOTA){ e.preventDefault(); window.QI_NOTA.abrir(ativo); return; }
    if (k === "r" || k === "R"){ const x = gfSel(); if (x) gfAlterna(x); return; }
    const it = itemAtual(); if (!it) return;
    const s = st(it.id);
    if (k === "Enter"){
      if (alvo.closest && alvo.closest("button,a,summary,label")) return;
      if (s.escolha && !s.confirmado){ e.preventDefault(); s.confirmado = true; s.status = anul(it) ? "anulada" : s.escolha === it.correta ? "certa" : "errada"; save(); refresh(); }
      return;
    }
    if (!/^[a-j]$/i.test(k) || s.confirmado) return;
    const L = k.toUpperCase(), mapa = LETRA.get(it.id) || {};
    const id = Object.keys(mapa).find(x=>mapa[x] === L) || (it.alternativas.some(a=>a.id === L) ? L : null);
    if (!id) return;
    e.preventDefault();
    if (e.shiftKey){
      const r = (s.riscadas ||= {});
      if (r[id]) delete r[id]; else { r[id] = true; if (s.escolha === id) delete s.escolha; }
    } else { s.escolha = id; if (s.riscadas) delete s.riscadas[id]; }
    save(); paint(it); ctConta(ctItens());
  });

  /* ---------- tutorial ("?"): destaque na tela + balão; passos de exemplo com questões próprias ----------
     Os exemplos não usam as questões da prova e não entram no progresso. Passos de exemplo só aparecem
     para os tipos que a prova tem (objetiva / discursiva); os que apontam para algo oculto são pulados. */
  const TUT_KEY = "qi:tutorial";
  const tut = $("#tut"), spot = $("#tut-spot"), bal = $("#tut-bal"), tutBtn = $("#tutBtn");
  tutBtn.innerHTML = svg(IC.ajuda);
  tutBtn.dataset.tip = T("Como usar");
  tutBtn.setAttribute("aria-label", T("Como usar esta página (tutorial)"));
  const ii = k => `<span class="ico-i">${svg(IC[k])}</span>`;
  const TEM_OBJ = OBJ.length > 0, TEM_DISC = ITENS.some(i=>i.tipo !== "objetiva");
  const TUT = [
    {t:T("Como usar"), x:`<p>${T("Um passeio rápido pelas funções da página, com questões de exemplo. Leva menos de um minuto.")}</p><p class="muted">${T("O que você fizer nos exemplos não entra no seu progresso.")}</p>`},
    {t:T("Questão objetiva"), demo:"obj", x:`<p>${T("O <b>✕</b> ao lado de cada alternativa risca as que você já descartou (toque de novo para desfazer). Depois marque a sua e confirme: a certa fica verde. Para ver a resolução comentada e o comentário de cada alternativa, toque em <b>Mostrar</b>; <b>Ocultar</b> recolhe de novo.")}</p>`},
    {t:T("Questão discursiva"), demo:"disc", x:`<p>${T("Escreva a resposta e abra a <b>resposta sugerida</b>. Confira os pontos-chave e classifique a sua: <b>Certa</b> vale 100%, <b>Parcial</b> 50% e <b>Errada</b> 0.")}</p>`},
    {sel:"#nav", selM:".mrow", t:T("Questões por tema"),
      x:`<p>${T("O sumário separa as questões por tema. As bolinhas mostram cada item: verde certo, amarelo parcial, vermelho errado.")}</p>`,
      xM: GRUPOS.length > 1
        ? `<p>${T("Cada ícone é um tema: toque para ir direto a ele (o tema em que você está mostra o nome). {lista} abre o sumário completo e {mapa} o mapa das questões.", {lista: ii("lista"), mapa: ii("mapa")})}</p>`
        : `<p>${T("{lista} abre o sumário das questões e {mapa} o mapa, com a cor de cada questão conforme o resultado.", {lista: ii("lista"), mapa: ii("mapa")})}</p>`},
    {sel:"#map", soD:true, pulaSeOculto:true, t:T("Mapa das questões"), x:`<p>${T("Cada quadrado é uma questão, colorido conforme o resultado. Clique para ir até ela. Embaixo fica o link para o resultado por tema e por dificuldade.")}</p>`},
    {sel:"#ctT", soD:true, pulaSeOculto:true, t:T("Cartão-resposta"), x:`<p>${T("Marque as respostas como na folha da prova. <b>Corrigir</b> confere todas de uma vez. No celular, fica no mapa das questões.")}</p>`},
    {sel:"body.um main > section.q.pg .qflag, body:not(.um) section.q .qflag", pulaSeOculto:true, t:T("Marcar para revisar"), x:`<p>${T("Acertou, mas chutou ou ficou em dúvida? <b>Marque</b> a questão. As erradas já vão sozinhas para a Revisão; a marcação serve para as certas que você quer rever. As marcadas ganham um canto colorido no mapa.")}</p>`},
    {sel:"body.um main > section.q.pg .stem, body:not(.um) section.q .stem", pulaSeOculto:true, t:T("Grifar"), x:`<p>${T("Selecione um trecho do enunciado ou de uma alternativa e toque em {grifar}. Toque no grifo para tirar.", {grifar: `<span class="ico-i">${gfBt.innerHTML}</span>`})}</p>`},
    {sel:"#tabC", t:T("Revisão"), x:`<p>${T("Junta o que você quer rever, separado por tema: só as <b>erradas</b>, só as <b>marcadas</b> ou <b>as duas</b>, num seletor no alto da aba. Trocar o seletor no meio da revisão mantém o que você já refez. Lá as alternativas vêm embaralhadas, para você lembrar a resposta e não a letra. O que você refaz não apaga suas respostas da aba Questões, e no fim da aba aparece quanto você recuperou.")}</p>`},
    {t:T("Botões da Revisão"), x:`<p>${T("<b>Incluir parciais</b>: põe na lista também os itens que ficaram parciais.")}</p><p>${T("<b>Atualizar lista</b>: tira as que você já recuperou e as que desmarcou. Sem ele, a lista fica como está, mesmo se você recarregar a página ou abrir em outro aparelho.")}</p><p>${T("<b>Refazer todos</b>: apaga o que você refez na Revisão, para começar a revisão de novo. Pede confirmação; a aba Questões não muda.")}</p><p>${T("<b>Copiar como texto</b>: copia a lista (tema, ideia e enunciado de cada item) para colar nas suas anotações.")}</p>`},
    {sel:"#score", pulaSeOculto:true, t:T("Progresso e acertos"), x:`<p>${T("A barra mostra quantos itens você já avaliou e, ao lado, a pontuação e a porcentagem de acerto. O resultado completo fica no fim da página.")}</p>`},
    {sel:"#prefs", selM:"#prefBtn", t:T("Ajustes"), xM:`<p>${T("{ajustes} abre os ajustes:", {ajustes: ii("ajustes")})}</p>`, x:"",
      fim:`<p>${CADERNO ? ii("cdFolha") + " " + T("<b>Caderno</b>: a prova com a cara da original.") + "<br>" : ""}${ii("aleatoria")} ${TEM_ORIGINAL ? T("<b>Ordem</b>: por tema, aleatória (como simulado) ou a da prova.") : T("<b>Ordem</b>: por tema, aleatória (como simulado).")}<br>${ii("uma")} ${T("<b>Navegação</b>: uma questão por vez, com os botões Anterior e Próxima; <b>deslizar</b>, uma por vez passando com o dedo para o lado (no celular, sem os botões); ou todas em rolagem.")}<br>${ii("paleta")} ${T("<b>Aparência</b>: tema claro ou escuro, tela e cores.")}<br>${ii("crono")} ${T("<b>Cronômetro</b>: o tempo de cada questão vai para o resultado; o olho mostra ou esconde o relógio.")}${CR_LIM ? " " + T("Dá para contar para trás, com o tempo da prova.") : ""}</p><p>${T("Ficam na barra, que acompanha a rolagem, e as escolhas ficam salvas neste navegador.")}</p>`},
    {soD:true, t:T("Atalhos de teclado"), x:`<div class="atalhos"><span><span class="kbd">A</span>–<span class="kbd">E</span></span><span>${T("marca a alternativa da questão na tela")}</span><span><span class="kbd">Shift</span> + ${T("letra")}</span><span>${T("risca (elimina) a alternativa")}</span><span><span class="kbd">Enter</span></span><span>${T("confirma a resposta")}</span><span><span class="kbd">M</span></span><span>${T("marca a questão para revisar")}</span><span><span class="kbd">G</span></span><span>${T("mostra ou oculta o gabarito")}</span><span><span class="kbd">←</span> <span class="kbd">→</span></span><span>${T("questão anterior / próxima")}</span><span><span class="kbd">T</span></span><span>${T("inicia ou pausa o cronômetro")}</span><span><span class="kbd">R</span></span><span>${T("grifa o trecho selecionado")}</span></div>`},
    {t:T("Resultado"), x:`<p>${T("No fim da aba Questões. Os botões que apagam pedem confirmação antes:")}</p><p>${T("<b>Nova tentativa</b>: guarda esta tentativa no histórico (com o resultado por tema e por questão) e recomeça a prova do zero. A revisão e as marcações também recomeçam.")}</p><p>${T("<b>Apagar histórico</b>: apaga as tentativas guardadas. A tentativa atual continua.")}</p><p>${T("<b>Apagar todas as respostas</b>: apaga a tentativa atual, a revisão e as marcações, sem guardar no histórico. Não dá para desfazer.")}</p>`},
    {t:T("Pronto"), x:`<p>${T("Seu progresso fica salvo neste navegador.")}</p><p>${T("O {ajuda} reabre este tutorial quando quiser.", {ajuda: ii("ajuda")})}</p>`}
  ];
  /* exemplos do tutorial: fazem parte da interface, então também são traduzidos */
  const DEMO_OBJ = {enunciado:T("Quanto é 15% de 80?"), correta:"C", alts:[
    ["A","8",T("8 é 10% de 80.")], ["B","10",T("10 é 12,5% de 80.")], ["C","12",T("Correta: 10% de 80 = 8; 5% = 4; 8 + 4 = 12.")],
    ["D","15",T("15 é a porcentagem, não o resultado.")], ["E","20",T("20 é 25% de 80.")]],
    res:T("Quebre a porcentagem em partes fáceis: 10% de 80 = 8 e 5% = metade disso, 4. Somando, 15% = 12.")};
  const DEMO_DISC = {enunciado:T("Qual é a capital do Brasil e em que ano ela foi inaugurada?"),
    resposta:`<p>${T("<strong>Brasília</strong>, inaugurada em <strong>1960</strong>.")}</p>`, chaves:[T("Brasília"),"1960"]};
  let demo = {}, tutPassos = [], tutI = 0, tutDir = 1, tutPos = null;
  function demoHTML(tipo){
    if (tipo === "obj"){
      const s = demo.obj ||= {r:{}, e:null, ok:false, g:false}, C = DEMO_OBJ.correta;
      return `<div class="tut-demo" data-demo="obj"><span class="tut-ex">${T("Exemplo")}</span><div class="ask">${DEMO_OBJ.enunciado}</div>
        <ul class="alts${s.ok ? " locked" : ""}">${DEMO_OBJ.alts.map(([id,t,c])=>{
          const cls = ["alt", s.r[id] ? "riscada" : "", !s.ok && s.e===id ? "sel" : "", s.ok && id===C ? "right" : "", s.ok && s.e===id && id!==C ? "wrong" : ""].filter(Boolean).join(" ");
          return `<li><button class="risca" type="button" data-dr="${id}" aria-pressed="${!!s.r[id]}" aria-label="${T("Eliminar alternativa {x}", {x: id})}"${s.ok ? " disabled" : ""}>✕</button><label class="${cls}"><input type="radio" name="demo-obj" value="${id}"${s.e===id ? " checked" : ""}${s.ok ? " disabled" : ""}><span><span class="L">${id}</span>${t}</span>${s.ok && s.g ? `<span class="cm">${c}</span>` : ""}</label></li>`;
        }).join("")}</ul>
        <div class="row">${s.ok ? `<button class="btn ghost" type="button" data-dact="refazer">${T("Refazer")}</button>` : `<button class="btn primary" type="button" data-dact="confirmar"${s.e ? "" : " disabled"}>${T("Confirmar resposta")}</button>`}</div>
        ${s.ok ? `<div class="ans${s.g ? "" : " oculto"}"><div class="ans-h"><h4>${T("Gabarito")}</h4><button class="btn ghost ans-t" type="button" data-dact="gab" aria-expanded="${s.g}">${s.g ? T("Ocultar") : T("Mostrar")} <span class="car" aria-hidden="true">▴</span></button></div>${s.g ? `<div class="ans-b"><p>${DEMO_OBJ.res}</p></div>` : ""}</div>` : ""}</div>`;
    }
    const s = demo.disc ||= {t:"", rev:false, k:{}, cls:null};
    return `<div class="tut-demo" data-demo="disc"><span class="tut-ex">${T("Exemplo")}</span><div class="ask">${DEMO_DISC.enunciado}</div>
      <textarea data-dtxt placeholder="${T("Escreva sua resposta.")}"${s.rev ? " readonly" : ""}>${esc(s.t)}</textarea>
      ${s.rev ? `<div class="ans"><h4>${T("Resposta sugerida")}</h4>${DEMO_DISC.resposta}</div>
        <ul class="keys">${DEMO_DISC.chaves.map((k,i)=>`<li><label><input type="checkbox" data-dk="${i}"${s.k[i] ? " checked" : ""}> <span>${k}</span></label></li>`).join("")}</ul>
        <div class="self"><span class="lab">${T("Sua resposta ficou:")}</span>${["certa","parcial","errada"].map(v=>`<button class="cls${s.cls===v ? " on" : ""}" data-v="${v}" data-dcls="${v}" type="button">${ROT[v]}</button>`).join("")}<button class="btn ghost" type="button" data-dact="refazer">${T("Refazer")}</button></div>`
      : `<div class="row"><button class="btn primary" type="button" data-dact="revelar"${s.t.trim() ? "" : " disabled"}>${T("Ver resposta sugerida")}</button></div>`}</div>`;
  }
  function demoRedesenha(){
    const d = bal.querySelector(".tut-demo"); if (!d) return;
    d.outerHTML = demoHTML(d.dataset.demo);
    if (tutPos) tutPos();
  }
  const visivel = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
  function tutAbre(){
    sheet(null); palAbre(false); hideTip();
    try { localStorage.setItem(TUT_KEY, "1"); } catch(_){}
    tutBtn.classList.remove("novo"); tutBtn.dataset.tip = T("Como usar");
    demo = {};
    tutPassos = TUT.filter(p => (p.demo !== "obj" || TEM_OBJ) && (p.demo !== "disc" || TEM_DISC) && !(p.soD && isMobile()));
    tutI = 0; tutDir = 1; tut.hidden = false;
    tutMostra();
  }
  function tutFecha(){ tut.hidden = true; tutPos = null; tutBtn.focus({preventScroll:true}); }
  function tutMostra(){
    const p = tutPassos[tutI], m = isMobile();
    const sel = (m && p.selM) || p.sel;
    const alvo = sel ? document.querySelector(sel) : null, ok = visivel(alvo);
    if (sel && !ok && p.pulaSeOculto){
      const n = tutI + tutDir;
      if (n >= 0 && n < tutPassos.length){ tutI = n; return tutMostra(); }
      return tutFecha();
    }
    const N = tutPassos.length, ult = tutI === N - 1;
    bal.classList.toggle("largo", !!p.demo);
    bal.innerHTML = `<div class="tut-cont" aria-label="${T("Passo {n} de {t}", {n: tutI+1, t: N})}">${tutPassos.map((_,i)=>`<i class="${i===tutI ? "on" : ""}"></i>`).join("")}</div>
      <h4>${p.t}</h4><div class="tut-txt">${(m && p.xM) || p.x}${p.fim || ""}</div>${p.demo ? demoHTML(p.demo) : ""}
      <div class="tut-bts">${ult ? "" : `<button class="btn ghost" type="button" data-tut="fim">${T("Pular")}</button>`}<span style="flex:1"></span>
        ${tutI > 0 ? `<button class="btn" type="button" data-tut="ant">${T("Voltar")}</button>` : ""}<button class="btn primary" type="button" data-tut="prox">${ult ? T("Concluir") : T("Próximo")}</button></div>`;
    bal.scrollTop = 0;
    const pos = () => {
      const W = innerWidth, H = innerHeight, bw = bal.offsetWidth, bh = bal.offsetHeight;
      if (!ok){
        spot.hidden = true; tut.classList.add("escuro");
        bal.style.left = Math.max(12, (W - bw)/2) + "px"; bal.style.top = Math.max(12, (H - bh)/2) + "px"; return;
      }
      tut.classList.remove("escuro");
      const r = alvo.getBoundingClientRect(), g = 6;
      const t = Math.max(4, r.top - g), b = Math.min(H - 4, r.bottom + g);
      spot.hidden = false;
      Object.assign(spot.style, {left: Math.max(4, r.left - g) + "px", top: t + "px", width: Math.min(W - 8, r.width + 2*g) + "px", height: Math.max(20, b - t) + "px"});
      if (b + 12 <= H - bh - 8 || t - 12 - bh >= 8){
        bal.style.top = (b + 12 <= H - bh - 8 ? b + 12 : t - 12 - bh) + "px";
        bal.style.left = Math.min(Math.max(8, r.left), W - bw - 8) + "px"; return;
      }
      /* sem espaço acima nem abaixo: ao lado do destaque */
      const lado = r.left - bw - 18 >= 8 ? r.left - bw - 18 : r.right + 18 + bw <= W - 8 ? r.right + 18 : W - bw - 8;
      bal.style.left = Math.max(8, lado) + "px"; bal.style.top = Math.min(Math.max(8, r.top + 20), H - bh - 8) + "px";
    };
    if (ok){
      const r = alvo.getBoundingClientRect();
      if (r.top < 0 || r.bottom > innerHeight) alvo.scrollIntoView({block: r.height > innerHeight*.6 ? "start" : "center", behavior:"instant"});
    }
    tutPos = pos; pos(); const rep = () => tutPos && tutPos(); requestAnimationFrame(rep); setTimeout(rep, 120); setTimeout(rep, 400);
    bal.querySelector('[data-tut="prox"]').focus({preventScroll:true});
  }
  function tutAcao(a){
    if (a === "fim") return tutFecha();
    if (a === "ant"){ tutDir = -1; tutI = Math.max(0, tutI - 1); return tutMostra(); }
    if (a === "prox"){ tutDir = 1; if (tutI < tutPassos.length - 1){ tutI++; return tutMostra(); } return tutFecha(); }
  }
  bal.addEventListener("click", e=>{
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.tut) return tutAcao(b.dataset.tut);
    if (b.dataset.dr){   /* riscar alternativa do exemplo */
      const s = demo.obj, id = b.dataset.dr;
      if (s.r[id]) delete s.r[id]; else { s.r[id] = true; if (s.e === id) s.e = null; }
      return demoRedesenha();
    }
    if (b.dataset.dcls){ demo.disc.cls = b.dataset.dcls; return demoRedesenha(); }
    const act = b.dataset.dact, tipo = b.closest(".tut-demo") && b.closest(".tut-demo").dataset.demo;
    if (act === "confirmar"){ demo.obj.ok = true; demoRedesenha(); }
    else if (act === "gab"){ demo.obj.g = !demo.obj.g; demoRedesenha(); }
    else if (act === "revelar"){ demo.disc.rev = true; demoRedesenha(); }
    else if (act === "refazer"){ delete demo[tipo]; demoRedesenha(); }
  });
  bal.addEventListener("change", e=>{
    if (e.target.name === "demo-obj"){ demo.obj.e = e.target.value; delete demo.obj.r[e.target.value]; demoRedesenha(); }
    else if (e.target.dataset.dk){ demo.disc.k[e.target.dataset.dk] = e.target.checked; }
  });
  bal.addEventListener("input", e=>{
    if (!e.target.matches("[data-dtxt]")) return;
    demo.disc.t = e.target.value;
    bal.querySelector('[data-dact="revelar"]').disabled = !e.target.value.trim();
  });
  tutBtn.addEventListener("click", tutAbre);
  /* reposiciona sem redesenhar (no celular o teclado abre um resize e não pode tirar o foco do texto) */
  window.addEventListener("resize", ()=>{ if (!tut.hidden && tutPos) tutPos(); });
  window.addEventListener("scroll", ()=>{ if (!tut.hidden && tutPos) tutPos(); }, {passive:true});
  document.addEventListener("keydown", e=>{
    if (tut.hidden) return;
    const campo = e.target.matches && e.target.matches("input,textarea");
    if (e.key === "Escape"){ e.preventDefault(); e.stopImmediatePropagation(); tutFecha(); }
    else if (!campo && e.key === "ArrowRight"){ e.preventDefault(); tutAcao("prox"); }
    else if (!campo && e.key === "ArrowLeft"){ e.preventDefault(); tutAcao("ant"); }
  }, true);
  /* primeira visita (em qualquer prova): o "?" pulsa e mostra um convite, sem abrir sozinho */
  {
    let visto = true; try { visto = !!localStorage.getItem(TUT_KEY); } catch(_){}
    if (!visto){
      tutBtn.classList.add("novo"); tutBtn.dataset.tip = T("Primeira vez? Veja como usar");
      setTimeout(()=>{ if (tut.hidden && window.scrollY < 200) showTip(tutBtn, 4000); }, 900);
    }
  }

  try { if (localStorage.getItem(KEY+":parc")) $("#incParc").checked = true; } catch(_){}
  syncPrefs(); pintaMarcas(); setBarH(); sumarioLayout(); pintaPadrao();
  pronto = true;
  setView(viewFromHash(), {restore:false});
  aplicaNav();
  if (view==="cad") window.scrollTo({top:topOfContent(), behavior:"instant"});
  /* aberta pela busca: vai direto à questão */
  /* ---------- modo caderno (v5.28): a prova com a cara do caderno da banca ----------
     Em toda prova com banca. No certo ou errado o caso sai do enunciado e aparece uma vez só, antes do 1º item dele (caso()).
     Botão nos ajustes, desligado de início; a escolha fica nesta prova. Tela larga: folhas A4 com duas colunas, paginadas pelo que
     está no papel; gabarito e comentários abrem na coluna e esticam a folha. Tela estreita: uma coluna, letra maior.
     Cada banca é um bloco de variáveis --cd-* no CSS (.est-<modelo>). */
  if (CADERNO){
    const PCE = ehCE(PROVA.questoes[0].itens[0]);
    const NUM = {"usp-sp": n => String(n).padStart(2, "0"), inep: n => "QUESTÃO " + n, iades: n => PCE ? n + "." : "Questão " + n, cebraspe: n => PCE ? n : "Questão " + n, ibest: n => "QUESTÃO " + n, ficha: n => FICHA.num.t.replace("{n}", String(n).padStart(FICHA.num.z, "0"))}[CADERNO] || (n => n);
    const PR = window.QI_PREMIUM, querCad = () => window.qiPrefLer("caderno") === "1" && (!PR || PR.tem("prova"));   /* ligar sozinho nunca gasta um uso grátis */
    let ligado = querCad(), obs = null, pend = 0;
    const cdBtn = document.createElement("button");
    cdBtn.type = "button"; cdBtn.className = "tgl"; cdBtn.id = "cdBtn"; cdBtn.innerHTML = svg(IC.cdFolha);
    $("#prefs").insertBefore(cdBtn, navBtn);
    const secoes = () => [...mainEl.querySelectorAll("section.q")];
    /* medidas da ficha viram variáveis do CSS */
    if (FICHA){
      const F = FICHA, piso = F.fino ? 0 : 2, v = {fonte: F.fonte, peso: 400, tam: F.tam + "px", entre: F.ent, "entre-p": F.par + "px", rec: F.rec + "px", recuo: F.lrec + "px", justif: F.just || "justify", alt: F.alt + "px", "alt-gap": (F.agap || 0) + "px", apre: (F.apre || 0) + "px",
        "num-fonte": F.num.f, "num-tam": F.num.s + "px", "num-peso": F.num.p, "num-cor": F.num.c, "num-dep": Math.max(piso, F.num.dep) + "px", "num-ant": Math.max(F.fino ? 0 : 6, F.num.ant) + "px", "num-sobe": Math.max(0, -((F.enf || {}).y || 0)) + "px", "num-lh": (F.enf ? F.enf.lh : F.num.s * 1.2) + "px",
        "ref-tam": F.ref[0] + "px", "ref-al": F.ref[1], "l-antes": /\(/.test(F.letra) ? '"("' : '""', "l-depois": /\)/.test(F.letra) ? '")"' : /\./.test(F.letra) ? '"."' : '""', "l-peso": /\*/.test(F.letra) ? 700 : 400};
      v.pad = Math.max(0, (794 - F.marg[1] - F.marg[3] - F.col.reduce((a, b) => a + b, 0)) / 2) + "px"; if (F.cor) v.cor = F.cor;
      if (F.enf){ const y = F.enf.y, h = Math.max(F.enf.h, y + F.enf.lh); Object.assign(v, {enf: `url(${F.enf.i})`, "enf-h": F.enf.h + "px", "enf-x": F.enf.fixo + "px", "enf-s": Math.round(F.enf.fixo * F.enf.e), "num-x": F.enf.x + "px", "num-y": y + "px", "num-dep": Math.max(piso, F.num.dep - Math.max(0, F.enf.h - y - F.enf.lh) + Math.max(0, y + F.enf.lh - F.enf.h)) + "px", fe: F.enf.fora[0] + "px", fd: F.enf.fora[1] + "px"}); }
      if (!F.enf && F.num.x) v["num-x"] = F.num.x + "px";
      if (F.num.ff){ const st = document.createElement("style"); st.textContent = `@font-face{font-family:CdNum;src:url(data:font/ttf;base64,${F.num.ff})}`; document.head.appendChild(st); v["num-fonte"] = "CdNum," + F.num.f; v["num-peso"] = 400; }
      if (F.aind) v.aind = F.aind + "px"; if (/^"Calibri Light"/.test(F.fonte)) v["b-fonte"] = 'Calibri,Carlito,"Segoe UI",sans-serif'; body.classList.toggle("cd-som", !!F.num.som);
      if (/^enem-/.test(PROVA.id)) for (const p of document.querySelectorAll(".stem p")) if (/^TEXTO [IVX\d]{1,3}$/i.test(p.textContent.trim())) p.classList.add("cd-txt");   /* no Enem, "TEXTO I" não tem recuo */
      for (const p of document.querySelectorAll(".stem p, .ask p")) if (p.querySelectorAll("br").length > 2 && !/[•:]|\d.*\d.*\d/s.test(p.textContent) && !p.querySelector("img,table") && !/center|right/.test(p.getAttribute("style") || "") && !p.classList.contains("muted")) p.classList.add("cd-verso");
      for (const p of document.querySelectorAll(".stem p")) if (/^\(?(Adaptado de|Fonte:)|Dispon[ií]vel em:|Acesso em:|\((com )?adapta(do|ções)\)\.?$/.test(p.textContent.trim()) && p.textContent.length < 300 && !p.querySelector("img")) p.classList.add("cd-ref");
      if (F.entq) for (const s of secoes()){ const e = F.entq[qById.get(s.id).numero]; if (e) s.style.setProperty("--cd-entre", (e / F.tam).toFixed(3)); }   /* entrelinha que muda no mesmo caderno */
      if (F.figl) for (const s of secoes()){ const a = F.figl[qById.get(s.id).numero]; if (a){ s.classList.add("cd-figl"); s.style.setProperty("--cd-figl", a + "px"); } }   /* largura da figura do enunciado no papel */
      if (F.figa) for (const s of secoes()){ const a = F.figa[qById.get(s.id).numero]; if (a) s.style.setProperty("--cd-figa", a + "px"); }   /* mapa ou figura que no papel passa de 150 px de altura */
      if (F.figs) for (const s of secoes()){ const g = F.figs[qById.get(s.id).numero]; if (g){ s.classList.add("cd-figs", "cd-f" + g[0]); s.style.setProperty("--cd-fn", g.slice(1)); } }
      if (F.num.sc) v["num-var"] = "small-caps";
      if (F.num.corre || F.num.lado){ v["num-w"] = (F.num.corre || F.num.lado) + "px"; body.classList.add(F.num.corre ? "cd-corre" : "cd-lado"); }
      if (F.ce){ const e = F.ce, f = e.fio || [0, 0, 0]; Object.assign(v, {"ce-n": e.n + "px", "ce-gap": (e.gap || 0) + "px", "ce-fio": f[0] + "px solid " + (f[3] || "#000"), "ce-antes": f[1] + "px", "ce-depois": f[2] + "px", "ce-rec": (e.rec || 0) + "px"}, e.d2 ? {"ce-depois2": e.d2 + "px"} : {}); body.classList.toggle("cd-cima", !!e.cima); body.classList.toggle("cd-neg", !!e.neg); }
      if (F.sep) Object.assign(v, {sep: `url(${F.sep.i})`, "sep-h": F.sep.h + "px"}, F.enf ? {} : {fe: F.sep.fora[0] + "px", fd: F.sep.fora[1] + "px", "num-x": (F.num.x || 0) + F.sep.fora[0] + "px"});
      /* respiro mínimo entre o texto e o fio (Vítor, 2026-12-28): no papel do Enem e da Cebraspe é de 1 mm, e na tela parece cortado */
      if (F.fio && F.col.length > 2 && !F.vao0){ const [a, b, c] = F.vao0 = F.col, e = F.fio.x - a, d = a + b - F.fio.x - F.fio.l, x = e < 8 ? 10 - e : 0, y = d < 9 ? 10 - d : 0; F.col = [a - x, b + x + y, c - y]; }
      if (F.fio) Object.assign(v, {fio: `url(${F.fio.i})`, "fio-l": F.fio.l + "px", "fio-x": F.fio.x + "px"});
      for (const k in v) body.style.setProperty("--cd-" + k, v[k]);
      if (/^[a-e]/.test(F.letra) && F.letra !== "circ") body.classList.add("cd-min");
    }
    const pinta = () => { cdBtn.setAttribute("aria-pressed", String(ligado)); cdBtn.dataset.tip = ligado ? T("Caderno: ligado") : T("Caderno: desligado"); cdBtn.setAttribute("aria-label", cdBtn.dataset.tip); cdBtn.classList.toggle("prem", !!PR && !PR.pode("prova")); };
    /* figura no meio do enunciado, como no caderno: antes do último parágrafo quando o anterior termina em ":" */
    function figuras(dentro){
      for (const s of secoes()){
        const st = s.querySelector(".stem");
        if (dentro){ const f = s.querySelector(":scope > figure"), ps = st.querySelectorAll(":scope > p"), k = FICHA && FICHA.figp && FICHA.figp[qById.get(s.id).numero], cs = s.querySelector(":scope > .cd-caso"), alvo = k && st.querySelectorAll("p")[k - (cs ? cs.querySelectorAll("p:not(.cd-caso-t)").length : 0)];   /* lugar medido no PDF */
          if (f && alvo && alvo.parentNode === st){ f.dataset.cdMov = "1"; st.insertBefore(f, alvo); }
          else if (f && ps.length >= 2 && (/:\s*$/.test(ps[ps.length - 2].textContent) || FICHA && /(a seguir|abaixo|ao lado|(imagem|figura|foto) apresentada)\.?\s*$/i.test(ps[ps.length - 2].textContent))){ f.dataset.cdMov = "1"; st.insertBefore(f, ps[ps.length - 1]); } }
        else { const g = st.querySelector(":scope > figure[data-cd-mov]"); if (g){ delete g.dataset.cdMov; st.after(g); } }
      }
    }
    /* caso compartilhado (certo ou errado; na objetiva, só o "Caso clínico ..." da Cebraspe): sai do enunciado, que fica só com o item */
    function caso(dentro){
      for (const s of secoes()){
        const st = s.querySelector(":scope > .stem"), cx = s.querySelector(":scope > .cd-ctx"), q = qById.get(s.id), ce = q.itens.length === 1 && ehCE(q.itens[0]);
        const g = FICHA && FICHA.casos && !/^[ie]\d/.test(s.id) && FICHA.casos.find(g => q.numero >= g.a && q.numero <= g.b);   /* "Texto para as questões 16 e 17": o papel põe antes do número */
        if (dentro && g){
          if (cx || st.children.length <= g.k) continue;
          const d = document.createElement("div"), h = document.createElement("p"), f = g.f && s.querySelector(":scope > figure"), k = FICHA.figp && (FICHA.figp[q.numero] || FICHA.figp[g.a]);
          d.className = "cd-ctx cd-caso"; h.className = "cd-caso-t"; h.textContent = g.t; h.style.cssText = `font-size:${g.s}px;font-weight:${g.n ? 700 : 400};text-align:${g.c ? "center" : "left"}`;
          d.append(h, ...[...st.children].slice(0, g.k));
          if (f){ const al = k && d.querySelectorAll("p:not(.cd-caso-t)")[k]; if (al && al.parentNode === d) d.insertBefore(f, al); else d.appendChild(f); }
          s.prepend(d); continue;
        }
        if (dentro){
          if (cx || st.children.length < 2 || !(ce || /^\s*Caso clínico \d/.test(st.textContent))) continue;
          const d = document.createElement("div"), ult = st.lastElementChild; d.className = "cd-ctx";
          [...st.childNodes].forEach(n => { if (n !== ult) d.appendChild(n); });
          const fs = [...s.querySelectorAll(":scope > figure")], cmd = ce && d.children.length > 1 ? d.lastElementChild : null;
          fs.forEach(f => d.insertBefore(f, cmd)); s.prepend(d);
          const b = ult.firstElementChild; if (b && b.tagName === "B" && /^Afirmação:?$/.test(b.textContent.trim())) b.classList.add("cd-some");
          s.classList.toggle("cd-ce", ce);
        } else if (cx){
          const h = cx.querySelector(":scope > .cd-caso-t"); if (h) h.remove();
          [...cx.querySelectorAll(":scope > figure")].reverse().forEach(f => st.after(f));
          st.prepend(...cx.childNodes); cx.remove(); s.classList.remove("cd-ce");
          st.querySelectorAll(".cd-some").forEach(b => b.classList.remove("cd-some"));
        }
      }
    }
    /* o caso repetido some (uma por vez, não: cada questão precisa do seu); figura que só aparece neste item continua */
    function repetidos(){
      let ant = null, vistas = new Set(), base = [];   /* base: parágrafos do caso anterior, para o texto comum a dois comandos sair uma vez só */
      for (const s of secoes()){
        if (view === "cad" && !s.classList.contains("in-cad")) continue;
        const cx = s.querySelector(":scope > .cd-ctx"); if (!cx){ ant = null; base = []; continue; }
        const h = cx.querySelector(":scope > .cd-caso-t"); if (h) h.hidden = ordem !== "original";
        const k = [...cx.children].filter(x => x.tagName !== "FIGURE").map(x => x.textContent).join("|"), rep = !UM && k === ant;
        if (!rep) vistas = new Set(); ant = k; cx.classList.toggle("cd-rep", rep);
        const L = [...cx.children], T_ = L.map(x => x.textContent.trim()); L.forEach(x => x.classList.remove("cd-ja")); if (!rep && !UM && FICHA){ let n = 0; while (n < T_.length - 1 && T_[n] === base[n]) n++; if (T_.slice(0, n).join("").length > 200) L.slice(0, n).forEach(x => { if (x.tagName !== "FIGURE") x.classList.add("cd-ja"); }); } if (!rep) base = T_;
        cx.querySelectorAll(":scope > figure").forEach(f => { const i = f.querySelector("img"), fk = i ? i.src : f.textContent; f.classList.toggle("cd-nova", rep && !vistas.has(fk)); vistas.add(fk); });
      }
    }
    /* folha da ficha: a moldura é uma borda feita do recorte do PDF; o miolo são faixas de duas colunas ou, nas questões largas, de uma */
    function moldura(f, n){
      const [t, r, b, l] = FICHA.marg, M = FICHA.mold[n % 2] || FICHA.mold[0], e = M.e, dx = M.dx || 0, rod = f.querySelector(".folha-rod"), N = M.n;
      f.style.borderWidth = `${t}px ${r - dx}px ${b}px ${l + dx}px`; f.style.borderImage = `url(${M.i}) ${Math.round(t * e)} ${Math.round((r - dx) * e)} ${Math.round(b * e)} ${Math.round((l + dx) * e)} stretch`;
      if (!N){ rod.textContent = ""; return; }
      rod.textContent = N.t.replace("{p}", n);
      rod.style.cssText = `font-family:${N.f.replace(/"/g, "'")};font-size:${N.s}px;font-weight:${N.p};color:${N.c};` + (N.emb ? `bottom:${N.y - b - N.s * 1.2}px;` : `top:${N.y - t}px;`)
        + (N.al === "e" ? `left:${N.x - l - dx}px` : N.al === "d" ? `right:${N.x - r + dx}px` : `left:${N.x - l - dx}px;transform:translateX(-50%)`);
    }
    /* texto-base comum a questões seguidas: aparece só na primeira */
    function textoComum(qs){
      let ant = null; mainEl.querySelectorAll(".stem > .cd-ja").forEach(x => x.classList.remove("cd-ja"));
      for (const s of qs){ if (getComputedStyle(s).display === "none") continue; const L = [...s.querySelector(".stem").children], T_ = L.map(x => x.textContent.trim() + (x.querySelector("img") ? x.querySelector("img").src.slice(-60) : ""));
        if (ant){ let k = 0; while (k < T_.length - 1 && T_[k] === ant[k]) k++; if (T_.slice(0, k).join("").length > 200) L.slice(0, k).forEach(x => x.classList.add("cd-ja")); }
        ant = T_; }
    }
    function paginaFicha(qs){
      qs.forEach(q => { q.style.removeProperty("--cd-fig"); q.style.removeProperty("--cd-tam"); q.classList.remove("cd-aperta"); q.querySelectorAll("table.cd-tabj").forEach(x => { x.classList.remove("cd-tabj", "cd-tabq"); x.style.removeProperty("--cd-tabt"); }); q.querySelectorAll("math.cd-matj").forEach(x => { x.classList.remove("cd-matj"); x.style.removeProperty("font-size"); }); }); textoComum(qs); if (FICHA.num.corre) qs.forEach(q => { const p = q.querySelector(".stem > p:last-of-type"); if (p && /[A-ZÀ-Ú]{3}/.test(p.textContent) && !/[a-zà-ú]{3}/.test(p.textContent.replace(/\(.*?\)/g, ""))) p.classList.add("cd-cmd"); });
      qs.forEach(q => q.querySelectorAll(".stem img, figure img, .alt img").forEach(i => { if (i.loading === "lazy" && !i.closest(".yt")) i.loading = "eager"; if (i.naturalHeight && i.naturalHeight < 90 && i.parentNode.tagName === "P" && i.parentNode.textContent.trim().length > 8) i.classList.add("cd-inl"); }));   /* a altura da figura decide a página */
      const F = FICHA, C = F.col, lar = new Set(F.larga || []), uma = C.length < 2, ALT = F.alt - F.marg[0] - F.marg[2] - 2; let pg = F.pg0 || 0, corpo, usado, fx = null;
      const nova = () => { const f = document.createElement("div"); f.className = "folha"; f.innerHTML = '<div class="folha-cab"></div><div class="folha-corpo"></div><div class="folha-rod"></div>'; mainEl.appendChild(f); moldura(f, ++pg); corpo = f.children[1]; usado = 0; fx = null; };
      const faixa = l => {
        const el = document.createElement("div"); el.className = "folha-cols ult" + (l ? " uma" : ""); el.style.gridTemplateColumns = l ? "minmax(0,1fr)" : `${C[0]}px ${C[1]}px ${C[2]}px`; el.innerHTML = '<div class="folha-col"></div>' + (l ? "" : '<div class="folha-col"></div>');
        corpo.querySelectorAll(".ult").forEach(x => x.classList.remove("ult")); if (F.sepf && usado){ const h = document.createElement("div"); h.className = "cd-faixa-fio" + (F.sep.h > 4 && !F.enf ? " cd-dobro" : ""); corpo.appendChild(h); usado += F.sep.h + 16; } corpo.appendChild(el); fx = {l, el, cs: [...el.children], c: 0, alt: ALT - usado};
      };
      /* título da matéria, recortado do PDF: anda junto com a questão que vem depois dele */
      const poe = (c, x) => { if (x.cdTit) c.appendChild(x.cdTit); c.appendChild(x); }, TIT = view === "q" && ordem === "original" && F.tit || {};
      const titulo = v => { const d = document.createElement("div"), i = new Image(); d.className = "cd-tit"; i.src = v.i; i.alt = v.t; i.style.cssText = `width:${v.w}px;aspect-ratio:${v.w}/${v.h};max-width:100%`; d.appendChild(i); return d; };
      /* antes de uma questão larga, as da faixa de duas colunas se dividem entre as duas, para sobrar papel embaixo */
      /* Enem: questão que ficaria sozinha numa faixa de duas colunas usa a largura toda, e a folha volta às duas colunas depois dela */
      const SOLTA = /^enem-/.test(PROVA.id), vis = c => [...c.children].filter(x => !x.classList.contains("cd-tit") && x.offsetHeight);
      const abre = () => { if (!SOLTA || !fx || fx.l || fx.f || vis(fx.cs[0]).length !== 1 || vis(fx.cs[1]).length) return false; const q = vis(fx.cs[0])[0], H = Math.max(0, ...[...q.querySelectorAll("img")].map(x => x.offsetHeight)); fx.el.classList.add("uma"); fx.el.style.gridTemplateColumns = "minmax(0,1fr)"; fx.cs[1].remove(); fx.cs = [fx.cs[0]]; fx.c = 0; fx.l = true;
        if (fx.cs[0].offsetHeight > fx.alt) q.classList.add("cd-aperta"); if (H) for (const h of [340, 270, 210].filter(h => h > H).concat(H)){ if (fx.cs[0].offsetHeight <= fx.alt) break; q.style.setProperty("--cd-fig", h + "px"); }   /* aberta, a figura cresce: não pode passar da folha */
        if (fx.cs[0].offsetHeight > fx.alt){ q.classList.remove("cd-aperta"); q.style.removeProperty("--cd-fig"); fx.el.classList.remove("uma"); fx.el.style.gridTemplateColumns = `${C[0]}px ${C[1]}px ${C[2]}px`; const d = document.createElement("div"); d.className = "folha-col"; fx.el.appendChild(d); fx.cs.push(d); fx.l = false; return false; }   /* ainda assim não coube: fica na coluna */
        return true; };
      const fecha = () => {
        if (!fx) return; abre(); if (!fx.l && !fx.f){ const L = [...fx.cs[0].children, ...fx.cs[1].children].filter(x => x.offsetHeight && !x.classList.contains("cd-tit")), h = L.map(x => x.offsetHeight + 14 + (x.cdTit ? x.cdTit.offsetHeight + 24 : 0)); let m = 1e9, k = 0, a = 0; const tot = h.reduce((x, y) => x + y, 0);
          for (let i = 1; i <= L.length; i++){ a += h[i - 1]; const g = Math.max(a, tot - a); if (g < m){ m = g; k = i; } } L.forEach((x, i) => poe(fx.cs[i < k ? 0 : 1], x)); }
        usado += Math.max(...fx.cs.map(x => x.offsetHeight)) + 14; fx.el.style.marginBottom = "14px"; fx = null;
      };
      nova();
      for (const s of qs){
        const n = +s.querySelector("[data-qn]").textContent, l = uma || lar.has(n);
        const vt = getComputedStyle(s).display !== "none" && TIT[/^e\d/.test(s.id) ? "e" + n : n]; s.cdTit = vt && !vt.l ? titulo(vt) : null;
        if (vt && vt.l){ fecha(); if (ALT - usado < 230) nova(); const d = titulo(vt); corpo.appendChild(d); usado += d.offsetHeight + 10; }
        if (!fx){ if (ALT - usado < 170) nova(); faixa(l); } else if (fx.l !== l){ fecha(); if (ALT - usado < 170) nova(); faixa(l); }
        poe(fx.cs[fx.c], s);
        if (getComputedStyle(s).display === "none") continue;
        const cabe = () => fx.cs[fx.c].offsetHeight <= fx.alt, so = () => ![...fx.cs[fx.c].children].some(x => x !== s && x !== s.cdTit && x.offsetHeight);
        if (cabe()) continue;
        if (!fx.l && !fx.f && fx.c === 0 && !so()){ fx.c = 1; poe(fx.cs[1], s); if (cabe()) continue; }
        if (SOLTA && !l && !fx.f && vis(fx.cs[fx.c]).length === 1){   /* falta pouco: aperta os espaços e a figura antes de mudar de folha */
          s.classList.add("cd-aperta"); if (cabe()) continue;
          if (s.querySelector("figure img, .stem img")) for (const h of [340, 290]){ s.style.setProperty("--cd-fig", h + "px"); if (cabe()) break; }
          if (cabe()) continue; s.classList.remove("cd-aperta"); s.style.removeProperty("--cd-fig"); }
        if (SOLTA && !l && !fx.f && fx.c === 1 && vis(fx.cs[1]).length === 1){   /* não coube na segunda coluna */
          const resto = [...fx.cs[1].childNodes], n0 = vis(fx.cs[0]).length, c1 = fx.cs[1]; resto.forEach(x => x.remove());
          /* 1º: como no papel, o texto continua na coluna seguinte */
          fx.el.classList.add("flui"); fx.el.style.gridTemplateColumns = "minmax(0,1fr)"; fx.el.style.setProperty("--cd-vao", C[1] + "px"); c1.remove(); fx.cs = [fx.cs[0]]; fx.c = 0; fx.f = true; fx.cs[0].append(...resto); if (cabe()) continue;
          resto.forEach(x => x.remove()); fx.el.classList.remove("flui"); fx.el.style.gridTemplateColumns = `${C[0]}px ${C[1]}px ${C[2]}px`; fx.el.appendChild(c1); fx.cs.push(c1); fx.f = false;
          /* 2º: embaixo de uma larga, a de antes ficaria sozinha: o par vai junto para a folha seguinte */
          if (n0 === 1 && usado){ const par = [...fx.cs[0].childNodes], h = fx.el.previousElementSibling; par.forEach(x => x.remove()); fx.el.remove(); if (h && h.className.startsWith("cd-faixa-fio")) h.remove(); nova(); faixa(false); fx.cs[0].append(...par, ...resto); if (cabe()) continue; fx.c = 1; fx.cs[1].append(...resto); if (cabe()) continue; resto.forEach(x => x.remove()); }
          /* 3º: a de antes, sozinha, abre; esta vai embaixo ou para outra folha */
          fecha(); if (n0 > 1 || ALT - usado < 170) nova(); faixa(false); fx.cs[0].append(...resto); if (cabe()) continue; }
        if (SOLTA && !l && !fx.f && fx.c === 0 && so() && !cabe()){ const el = fx.el; el.classList.add("uma"); el.style.gridTemplateColumns = "minmax(0,1fr)"; if (fx.cs[1]) fx.cs[1].remove(); fx.cs = [fx.cs[0]]; poe(fx.cs[0], s); fx.c = 0; fx.l = true; if (cabe()){ fecha(); continue; } }   /* mais longa que a coluna: largura toda */
        if (!so() || usado || (fx.c === 1 && !fx.l)){ const v = fx.el; nova(); faixa(l); poe(fx.cs[0], s); if (!v.querySelector("section.q")){ const h = v.previousElementSibling; if (h && h.className.startsWith("cd-faixa-fio")) h.remove(); v.remove(); } }
        if (SOLTA && !fx.l && !cabe() && so()){ fx.el.classList.add("uma"); fx.el.style.gridTemplateColumns = "minmax(0,1fr)"; fx.cs[1].remove(); fx.cs = [fx.cs[0]]; fx.l = true; if (cabe()){ fecha(); continue; } }
        if (!cabe() && so()) s.classList.add("cd-aperta");   /* sozinha na folha e ainda maior: primeiro os espaços diminuem */
        if (!cabe() && so() && s.querySelector("img")) for (const h of [340, 270, 210, 160]){ s.style.setProperty("--cd-fig", h + "px"); if (cabe()) break; }   /* sozinha na folha e ainda maior: a figura encolhe */
        if ((!fx.l || !l) && !cabe() && so()){ fx.el.className = "folha-cols ult uma flui"; fx.el.style.gridTemplateColumns = "minmax(0,1fr)"; fx.el.style.setProperty("--cd-vao", C[1] + "px"); if (fx.cs[1]) fx.cs[1].remove(); fx.cs = [fx.cs[0]]; usado += fx.cs[0].offsetHeight + 14; fx.el.style.marginBottom = "14px"; fx = null; if (ALT - usado < 170) usado = ALT; }
      }
      abre();
      /* tabela mais larga que a coluna: aperta as células e depois a letra, para não passar por cima do fio do meio (v5.44) */
      const LC = parseFloat(C[0]) || 0;
      if (LC) for (const tb of mainEl.querySelectorAll(".folha-cols:not(.uma) section.q table")){
        const passa = () => tb.offsetWidth > LC + 1; if (!tb.offsetWidth || !passa()) continue; tb.classList.add("cd-tabj");
        for (const k of [96, 92, 88, 84, 80, 76, 72]){ if (!passa()) break; tb.style.setProperty("--cd-tabt", k + "%"); }
        if (passa()) tb.classList.add("cd-tabq");
      }
      if (LC) for (const m of mainEl.querySelectorAll(".folha-cols:not(.uma) section.q math")){ const f = m.closest(".folha"), z = f.getBoundingClientRect().width / f.offsetWidth || 1; const larg = () => { const e = m.getBoundingClientRect().left; return Math.max(0, ...[...m.querySelectorAll("*")].map(x => x.getBoundingClientRect().right - e)); }; for (const k of [92, 85, 78, 72]){ if (larg() <= (LC + 1) * z) break; m.style.fontSize = k + "%"; m.classList.add("cd-matj"); } }   /* fórmula mais larga que a coluna */
      /* folha que ainda passa da altura do papel: só nela, aperta os espaços, depois as figuras e, por fim, a letra (até 88%) */
      for (const f of mainEl.querySelectorAll(".folha:not(.cd-capa)")){
        const alta = () => f.offsetHeight > F.alt + 1; if (!alta()) continue;
        const Q = [...f.querySelectorAll("section.q")].filter(x => x.offsetHeight), fig = Q.filter(q => q.querySelector(".stem img, .figbox img")).map(q => [q, Math.max(...[...q.querySelectorAll(".stem img, .figbox img")].map(i => i.offsetHeight))]);
        Q.forEach(q => q.classList.add("cd-aperta"));
        for (const k of [.92, .84, .76]){ if (!alta()) break; fig.forEach(([q, h]) => { if (h * k >= 120) q.style.setProperty("--cd-fig", Math.round(h * k) + "px"); }); }
        for (const k of [.97, .94, .91, .88]){ if (!alta()) break; Q.forEach(q => q.style.setProperty("--cd-tam", (F.tam * k).toFixed(2) + "px")); }
      }
      if (/\{p\}\s*\/\s*\d/.test(((F.mold[0] || {}).n || {}).t || "")) mainEl.querySelectorAll(".folha:not(.cd-capa) > .folha-rod").forEach(x => { x.textContent = x.textContent.replace(/(\d+\s*\/\s*)\d+/, "$1" + pg); });   /* "Página 7/15": o total é o das folhas daqui */
    }
    /* texto que corre entre as colunas: responder ou abrir o comentário muda a altura; a tela acompanha a questão tocada */
    mainEl.addEventListener("click", ev => {
      const q = ev.target.closest(".folha-cols.flui section.q"), el = q && (ev.target.closest(".alt, .ans, .row") || q); if (!el) return; const y = el.getBoundingClientRect().top;
      requestAnimationFrame(() => requestAnimationFrame(() => { if (el.isConnected && el.offsetHeight){ const d = el.getBoundingClientRect().top - y; if (Math.abs(d) > 8) window.scrollBy({top: d, behavior: "instant"}); } }));
    }, true);
    const largo = () => !isMobile() && mainEl.clientWidth >= 640;
    function desfazer(){
      mainEl.querySelectorAll(".cd-capa, .cd-tit").forEach(x => x.remove());
      const qs = secoes(), fs = mainEl.querySelectorAll(".folha");
      if (fs.length){ qs.forEach(s => mainEl.appendChild(s)); fs.forEach(f => f.remove()); }
      mainEl.classList.remove("cd-zoom"); mainEl.style.removeProperty("--cd-z");
    }
    function paginar(){
      if (obs) obs.disconnect();
      const qs = secoes(), era = body.classList.contains("cd-folhas"), folhas = largo();
      desfazer();
      body.classList.toggle("cd-folhas", folhas); body.classList.toggle("cd-estreito", !folhas);
      if (era !== folhas) aplicaNav();   /* na folha A4 a navegação é sempre a rolagem */
      repetidos();
      qs.forEach(s => s.querySelector(".q-head h3").dataset.n2 = NUM(s.querySelector("[data-qn]").textContent.trim()));
      if (PROVA.capa && view === "q" && ordem === "original"){
        const cp = document.createElement("div"); cp.className = "cd-capa" + (folhas ? " folha" : "");
        cp.innerHTML = '<img width="1200" height="1698" alt="">'; cp.firstChild.src = PROVA.capa; cp.firstChild.alt = T("Capa da prova");
        if (folhas || !qs[0]) mainEl.prepend(cp); else qs[0].before(cp);
      }
      if (folhas){
        body.classList.add("cd-medindo");
        let pg = 0, folha, cols, c, alt;
        if (FICHA && FICHA.mold) paginaFicha(qs); else {
        const nova = () => {
          folha = document.createElement("div"); folha.className = "folha";
          folha.innerHTML = `<div class="folha-cab"></div><div class="folha-cols"><div class="folha-col"></div><div class="folha-col"></div></div><div class="folha-rod">${++pg}</div>`;
          folha.firstChild.textContent = PROVA.titulo; mainEl.appendChild(folha);
          cols = folha.querySelectorAll(".folha-col"); c = 0; alt = folha.querySelector(".folha-cols").clientHeight - 12;
        };
        nova();
        for (const s of qs){
          cols[c].appendChild(s);
          if (getComputedStyle(s).display === "none") continue;   /* fora da aba Revisão */
          if (cols[c].offsetHeight > alt && [...cols[c].children].some(x => x !== s && x.offsetHeight)){ if (c === 0) c = 1; else nova(); cols[c].appendChild(s); }
        } }
        if (PROVA.anexo && PROVA.anexo.html && view === "q"){   /* última folha: tabelas e fórmulas do caderno */
          if (FICHA) pg = mainEl.querySelectorAll(".folha:not(.cd-capa)").length;
          const ax = document.createElement("div"); ax.className = "folha cd-anexo";
          ax.innerHTML = `<div class="folha-cab"></div><h3 class="ax-t"></h3><div class="ax-c">${PROVA.anexo.html}</div><div class="folha-rod">${++pg}</div>`;
          if (FICHA) moldura(ax, pg);
          ax.firstChild.textContent = PROVA.titulo; ax.querySelector(".ax-t").textContent = PROVA.anexo.titulo || T("Anexo"); mainEl.appendChild(ax);
          if (FICHA) for (const k of [11.1, 10.7, 10.3, 9.9]){ if (ax.offsetHeight <= FICHA.alt + 1) break; ax.querySelector(".ax-c").style.fontSize = k + "px"; }
        }
        body.classList.remove("cd-medindo");
        mainEl.style.setProperty("--cd-z", Math.min(1.2, mainEl.clientWidth / 794).toFixed(3)); mainEl.classList.add("cd-zoom");
      }
      obs = new MutationObserver(ms => { if (ms.some(m => [...m.addedNodes].some(n => n.matches && n.matches("section.q")))) agenda(); });   /* trocou a ordem */
      obs.observe(mainEl, {childList: true});
    }
    if (FICHA){ let ti = 0; mainEl.addEventListener("load", ev => { if (ev.target.tagName === "IMG" && !ev.target.closest(".cd-capa, .cd-tit")){ clearTimeout(ti); ti = setTimeout(() => agenda(), 120); } }, true); }   /* figura chegou: a altura mudou */
    const agenda = () => { cancelAnimationFrame(pend); pend = requestAnimationFrame(() => { if (ligado) paginar(); }); };
    function aplicaCaderno(){ gfTira(); trocaCaderno(); gfPoe(); }   /* sem os grifos enquanto o caso e as figuras mudam de lugar */
    /* letras livres do site (v5.39): só no modo realista, e o navegador só baixa a que faltar no aparelho. Android e Linux trocam Arial e
       Times por outra letra sem avisar; ali os dois nomes passam a apontar para Arimo e Tinos, que têm as mesmas larguras */
    let comLetras = false;
    function letras(){
      const P = window.QI && window.QI.letras; if (comLetras || !P) return; comLetras = true;
      const troca = /Android|Linux|CrOS/.test(navigator.userAgent);
      const F = [["Carlito", "carlito-400", 400], ["Carlito", "carlito-700", 700], ["Carlito", "carlito-400i", 400, 1], ["Carlito", "carlito-700i", 700, 1],
        ["Montserrat", "montserrat-400-700", "400 700"], ["Montserrat", "montserrat-400i", 400, 1],
        ...(troca ? [["Arial", "arimo-400-700", "400 700"], ["Arial", "arimo-400-700i", "400 700", 1],
          ["Times New Roman", "tinos-400", 400], ["Times New Roman", "tinos-700", 700], ["Times New Roman", "tinos-400i", 400, 1], ["Times New Roman", "tinos-700i", 700, 1]] : [])];
      const st = document.createElement("style"); st.id = "cdLetras";
      st.textContent = F.map(([f, a, w, i]) => `@font-face{font-family:"${f}";src:url(${P}${a}.woff2) format("woff2");font-weight:${w};font-style:${i ? "italic" : "normal"};font-display:swap}`).join("\n");
      document.head.appendChild(st);
      if (document.fonts) document.fonts.addEventListener("loadingdone", () => { if (ligado) agenda(); });   /* a letra chegou: a altura mudou */
    }
    function trocaCaderno(){
      if (ligado) letras();
      body.classList.toggle("caderno", ligado); body.classList.toggle("est-" + CADERNO, ligado); if (FICHA){ body.classList.toggle("cd-ficha", ligado); body.classList.toggle("cd-circ", ligado && FICHA.letra === "circ"); body.classList.toggle("cd-grade", ligado && FICHA.tab !== "lisa"); } pinta();
      if (ligado){ caso(true); figuras(true); paginar(); return; }
      if (obs) obs.disconnect();
      const era = body.classList.contains("cd-folhas");
      desfazer(); figuras(false); caso(false); body.classList.remove("cd-folhas", "cd-estreito"); if (era) aplicaNav();
    }
    cdBtn.addEventListener("click", () => {
      if (!ligado && !premOk("prova")) return;
      const q = UM && pg && pg !== "res" ? document.getElementById(pg) : secoes().find(s => s.offsetHeight && s.getBoundingClientRect().bottom > 160);
      ligado = !ligado; window.qiPrefGravar("caderno", ligado ? "1" : "0"); pintaPadrao();
      aplicaCaderno(); showTip(cdBtn, 1500);
      if (q) requestAnimationFrame(() => rolaY(q));
    });
    let rz, larg = innerWidth, marca = "";
    addEventListener("resize", () => { if (innerWidth === larg) return; larg = innerWidth; clearTimeout(rz); rz = setTimeout(agenda, 200); });
    /* trocou celular × computador ou Questões × Revisão, ou refez a lista da Revisão: repagina */
    const olha = new MutationObserver(() => { const m = isMobile() + "" + body.classList.contains("v-cad") + UM; if (m !== marca){ marca = m; agenda(); } });
    olha.observe(document.documentElement, {attributes: true, attributeFilter: ["data-layout"]}); olha.observe(body, {attributes: true, attributeFilter: ["class"]});
    $("#cadHead").addEventListener("click", () => setTimeout(agenda, 60));
    window.QI_CADERNO = {pref(){ const v = querCad(); if (v !== ligado){ ligado = v; aplicaCaderno(); } }};
    marca = isMobile() + "" + body.classList.contains("v-cad") + UM;
    aplicaCaderno();
    /* imagens e fontes chegam depois e mudam a altura: repagina uma vez (as capas de vídeo ficam fora: só carregam ao aparecer) */
    if (document.fonts) Promise.all([document.fonts.ready, ...[...mainEl.querySelectorAll("figure img, .alt img, .stem img")].filter(i => i.loading !== "lazy").map(i => i.complete || new Promise(ok => i.onload = i.onerror = ok))]).then(() => setTimeout(agenda, 0));
  }
  notaDif(); window.addEventListener("qi-estat", () => { refresh(); notaDif(); });
  if (window.QI_IR && qById.has(window.QI_IR)){ const alvo = window.QI_IR; if (view === "cad") setView("q", {restore:false}); setTimeout(()=>go(alvo), 0); }
})();
