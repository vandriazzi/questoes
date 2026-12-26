/* Darcy — funções comuns do site (lista e página da prova).
   - Provas publicadas: vêm trancadas (AES-GCM) em provas/*.bin; o catálogo também (catalogo.bin).
     A senha vira uma chave (PBKDF2) uma vez por aparelho; a chave fica salva aqui, a senha não.
   - Provas importadas ou criadas: ficam no aparelho (IndexedDB), sem tranca, e com conta também na nuvem (nuvem.js, listas).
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
    try { localStorage.setItem(LS_CHAVE, paraB64(bits)); localStorage.setItem("qi-site:digitou", "1"); localStorage.removeItem("qi-sync:chaveDe"); } catch(e){}   /* digitada aqui: nuvem.js (trocarChave) */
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
  async function capas(chave){ return JSON.parse(await lerBin("capas.bin", chave)); }

  /* ---------- provas importadas (IndexedDB) ---------- */
  let dbP = null;
  function db(){
    return dbP ||= new Promise((ok, erro) => {
      const r = indexedDB.open("qi-site", 2);
      r.onupgradeneeded = () => { const d = r.result;
        if (!d.objectStoreNames.contains("provas")) d.createObjectStore("provas", {keyPath:"id"});
        if (!d.objectStoreNames.contains("indice")) d.createObjectStore("indice", {keyPath:"id"}); };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => erro(r.error);
    });
  }
  async function tx(modo, fn, loja = "provas"){
    const d = await db();
    return new Promise((ok, erro) => {
      const t = d.transaction(loja, modo), r = fn(t.objectStore(loja));
      t.oncomplete = () => ok(r ? r.result : undefined);
      t.onerror = () => erro(t.error);
    });
  }
  const importadas = {
    listar: () => tx("readonly", s => s.getAll()),
    ler: id => tx("readonly", s => s.get(id)),
    ids: () => tx("readonly", s => s.getAllKeys()),
    /* sem o campo link (Editar, upload de novo): mantém o link de compartilhar que a lista já tinha */
    gravar: async reg => {
      if (!("link" in reg)){ const a = await importadas.ler(reg.id); if (a && a.link) reg = Object.assign({}, reg, {link: a.link}); }
      return tx("readwrite", s => s.put(reg));
    },
    apagar: id => tx("readwrite", s => s.delete(id)),
    esquecerIndice: () => tx("readwrite", s => s.clear(), "indice")   /* índice da busca (apagar a conta) */
  };
  /* limpeza de lista que vem de outra pessoa (link, Explorar), antes de chegar ao motor (auditoria de 2026-12-19).
     HTML: só tags de texto, tabela e imagem; atributos só alt/class/colspan/rowspan e src de imagem (data: ou https:); script, style,
     svg e iframe saem inteiros. Campos que o motor põe dentro de atributos (id, correta, cor, img, vídeo) só com caracteres seguros. */
  const TAGS_OK = new Set(["P", "BR", "B", "I", "STRONG", "EM", "U", "S", "SUB", "SUP", "UL", "OL", "LI", "TABLE", "THEAD", "TBODY", "TFOOT", "TR", "TH", "TD",
    "IMG", "SPAN", "DIV", "FIGURE", "FIGCAPTION", "SMALL", "MARK", "H3", "H4", "H5", "BLOCKQUOTE", "CODE", "PRE", "HR", "CAPTION"]);
  const TAGS_FORA = new Set(["SCRIPT", "STYLE", "SVG", "MATH", "IFRAME", "OBJECT", "EMBED", "TEMPLATE", "NOSCRIPT", "LINK", "META", "BASE", "FORM", "INPUT", "BUTTON", "TEXTAREA", "SELECT"]);
  const imgOk = s => /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=\s]+$/.test(s) || /^https:\/\/[^\s"'<>`]+$/.test(s);
  function limparHTML(t){
    t = String(t ?? ""); if (!/[<>]/.test(t)) return t;
    const doc = new DOMParser().parseFromString("<body>" + t, "text/html");
    (function anda(n){
      for (const e of [...n.children]){
        const tag = e.tagName.toUpperCase();
        if (TAGS_FORA.has(tag)){ e.remove(); continue; }
        anda(e);
        if (!TAGS_OK.has(tag)){ e.replaceWith(...e.childNodes); continue; }
        for (const a of [...e.attributes]){
          const nome = a.name.toLowerCase();
          if (!((nome === "src" && tag === "IMG" && imgOk(a.value)) || ["alt", "class", "colspan", "rowspan"].includes(nome))) e.removeAttribute(a.name);
        }
      }
    })(doc.body);
    return doc.body.innerHTML;
  }
  function limpar(P){
    const anda = (v, k) => {
      if (Array.isArray(v)) return v.map(x => anda(x, k));
      if (v && typeof v === "object"){ const o = {}; for (const [kk, vv] of Object.entries(v)) o[kk] = anda(vv, kk); return o; }
      if (typeof v !== "string") return v;
      if (k === "id" || k === "correta") return v.replace(/[^\w.-]/g, "");
      if (k === "img" || k === "src") return imgOk(v) ? v : "";
      if (k === "cor") return /^#[0-9a-f]{3,8}$/i.test(v) ? v : "";
      if (k === "video") return /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\/[\w?=&/.-]+$/.test(v) ? v : "";
      return limparHTML(v);
    };
    const R = {};
    for (const [k, v] of Object.entries(P || {})) R[k] = typeof v === "string" && k !== "id" ? v : anda(v, k);
    return R;
  }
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

  /* ---------- formato simples (Criar e prompt de importação) ----------
     {darcy: 1, titulo, descricao?, feitaComIA?, questoes: [{id?, tema?, enunciado, alternativas: [..] , correta: "B",
      comentario?, comentarios?: [..], imagem?} | {id?, tema?, enunciado, resposta, imagem?}]}
     Vira o formato do motor (questões com itens). Os ids das questões ficam fixos, para as respostas continuarem ligadas. */
  const PROMPT_IA = "Organize as questões que vou enviar no fim desta mensagem num arquivo JSON para importar no app Darcy.\n\nRegras:\n- Não invente nem mude o conteúdo: só organize o que eu enviar, com o mesmo texto e na mesma ordem.\n- \"correta\" é a letra da alternativa certa (A, B, C...). Se faltar o gabarito de uma questão, deixe \"correta\" vazio e me avise no fim.\n- Questão sem alternativas é discursiva: use \"resposta\" com a resposta esperada, em vez de \"alternativas\" e \"correta\".\n- \"tema\", \"comentario\" e \"comentarios\" (um por alternativa, na mesma ordem) são opcionais: preencha só se eu tiver enviado.\n- Também opcionais, só se eu tiver enviado: \"banca\", \"ano\", \"finalidade\" (\"Residência\", \"Enamed\", \"Revalida\", \"Concurso\" ou \"Faculdade\"), \"disciplina\" e \"semestre\" da lista, e \"provaAntiga\": true se as questões vierem de uma prova antiga; em cada questão, \"dificuldade\" (\"facil\", \"media\" ou \"dificil\"), \"passos\" (lista com a resolução passo a passo), \"video\" (link do YouTube), \"siglas\" ({\"PA\": \"pressão arterial\"}), \"fontes\" (lista) e \"anulada\": true.\n- Questões de medicina: classifique cada uma com \"area\" (Clínica Médica, Cirurgia, Ginecologia e Obstetrícia, Pediatria ou Medicina Preventiva) e \"assunto\" no formato \"Especialidade › Tema › Subtema\" (ex.: \"Cardiologia › Insuficiência cardíaca › Tratamento da insuficiência cardíaca crônica\"; o subtema pode faltar). Use \"outros\" (lista, no mesmo formato, até 2) só se a questão cobrar outro assunto de verdade.\n- Separe parágrafos com uma linha em branco (\\n\\n).\n- \"feitaComIA\": true se as questões foram escritas por uma IA; false se foram escritas por pessoas.\n- Responda só com o JSON, num bloco de código, e salve como arquivo .json.\n\nFormato:\n{\n  \"darcy\": 1,\n  \"titulo\": \"Título curto da lista\",\n  \"descricao\": \"Uma frase sobre a lista\",\n  \"feitaComIA\": false,\n  \"questoes\": [\n    {\n      \"tema\": \"Assunto\",\n      \"enunciado\": \"Texto da questão objetiva.\",\n      \"alternativas\": [\"Texto da A\", \"Texto da B\", \"Texto da C\", \"Texto da D\"],\n      \"correta\": \"B\",\n      \"comentario\": \"Explicação da resposta.\"\n    },\n    {\n      \"tema\": \"Assunto\",\n      \"enunciado\": \"Texto da questão discursiva.\",\n      \"resposta\": \"Resposta esperada.\"\n    }\n  ]\n}\n\nMinhas questões:";
  /* prova completa (Premium, 2026-12-24): o prompt vem de prompt-prova-completa.md na publicação. Lista com modoProva traz também modelo do
     caderno, tempo oficial (min), capa e o número original de cada questão; e o enunciado aceita **negrito**, *itálico* e tabela com barras */
  const PROMPT_PROVA = "Vou enviar no fim desta mensagem uma prova (de preferência o PDF do caderno e o do gabarito). Transforme a prova inteira num arquivo JSON para importar no app Darcy, que vai mostrá-la com a cara do caderno original.\n\nRegras da transcrição:\n- A prova toda: todas as questões, de todas as matérias, na ordem do caderno. Não resuma, não corrija, não invente.\n- \"numero\" é o número da questão no caderno. \"tema\" é a matéria ou parte do caderno (ex.: \"Língua Portuguesa\", \"Clínica Médica\").\n- \"correta\" é a letra do gabarito oficial definitivo do mesmo tipo de caderno. Se só houver o preliminar, use-o e ponha \"preliminar\": true na lista (e \"definitivoEm\": \"AAAA-MM-DD\", se a data do definitivo já saiu). Se faltar, deixe vazio e me avise no fim. Questão anulada: \"anulada\": true, com a letra que a prova dava antes, ou a mais defensável.\n- Certo ou errado: \"alternativas\": [\"Certo\", \"Errado\"] e \"correta\" \"A\" (certo) ou \"B\" (errado).\n- Texto-base usado por várias questões: repita o texto inteiro, idêntico, no começo do \"enunciado\" de cada uma. No certo ou errado, o último parágrafo é só o item a julgar.\n- Separe parágrafos com uma linha em branco (\\n\\n). Use **negrito** e *itálico* só onde o caderno usa. Tabela: uma linha por linha, com barras (| Exame | Valor |), e a primeira linha é o cabeçalho.\n- Não faz parte da questão: cabeçalho, rodapé, número de página, \"rascunho\", marca d'água.\n\nO que faz a cara da prova:\n- \"modoProva\": 1 (obrigatório).\n- \"banca\" (quem aplicou ou o órgão, com a banca entre parênteses, ex.: \"TJRJ (FGV)\"), \"ano\" e \"finalidade\" (\"Residência\", \"Enamed\", \"Revalida\", \"Concurso\", \"Enem\" ou \"Faculdade\").\n- \"modelo\": o caderno mais parecido. \"usp-sp\" (duas colunas, número grande), \"inep\" (faixa colorida em cada questão), \"iades\" (\"Questão 1\" com uma linha ao lado), \"aocp\", \"cebraspe\" (itens de certo ou errado), \"ibest\" ou \"fgv\" (número simples; use este na dúvida).\n- \"tempo\": duração oficial da prova, em minutos, como está na capa do caderno. Se não achar, não coloque.\n- \"capa\": imagem da primeira página do caderno oficial. Nunca use capa de cursinho.\n- \"escolha\": só se o candidato faz uma de duas ou mais partes (ex.: inglês ou espanhol). {\"nome\": \"Língua estrangeira\", \"opcoes\": [\"Inglês\", \"Espanhol\"]}, com os mesmos nomes usados em \"tema\". Transcreva todas as partes, mesmo com números repetidos.\n- \"anexo\": só se o caderno trouxer uma folha de consulta (valores normais de exames, fórmulas, constantes, tabela periódica). Transcreva tudo em \"texto\", com tabelas de barras, e um título em **negrito**, sozinho na linha, para cada grupo. O que não couber em tabela vai em \"imagem\", recortado.\n\nImagens (figuras das questões e capa):\n- Se você consegue executar código, recorte cada figura do PDF e coloque em \"imagem\" (ou \"imagens\", lista) como texto \"data:image/webp;base64,...\". Figura com até 1000 px de largura e uns 120 KB; capa com 900 px de largura e até 250 KB. Olhe cada recorte antes de usar.\n- Se não consegue, não invente imagem: deixe sem e me diga no fim os números das questões que têm figura. Eu ponho pelo app.\n- O arquivo inteiro deve ficar abaixo de 8 MB.\n\nOpcionais em cada questão:\n- \"comentario\" e \"comentarios\" (um por alternativa, na mesma ordem), só se eu tiver enviado ou pedido.\n- Questões de medicina: \"area\" (Clínica Médica, Cirurgia, Ginecologia e Obstetrícia, Pediatria ou Medicina Preventiva) e \"assunto\" no formato \"Especialidade › Tema › Subtema\" (o subtema pode faltar).\n- \"feitaComIA\" fica false: as questões são da prova, não suas.\n\nAntes de entregar, confira: quantidade de questões igual à do caderno, todas as letras contra o gabarito, nenhuma questão repetida.\nEntregue como arquivo .json (se não puder criar arquivo, num bloco de código; se for grande demais, avise antes e não corte questões).\n\nFormato:\n{\n  \"darcy\": 1,\n  \"modoProva\": 1,\n  \"titulo\": \"TJRJ 2026 · Médico\",\n  \"descricao\": \"Uma frase: órgão, cargo, banca e ano\",\n  \"banca\": \"TJRJ (FGV)\",\n  \"ano\": 2026,\n  \"finalidade\": \"Concurso\",\n  \"modelo\": \"fgv\",\n  \"tempo\": 240,\n  \"capa\": \"data:image/webp;base64,...\",\n  \"anexo\": {\"titulo\": \"Valores de referência\", \"texto\": \"**Hemograma**\\n\\n| Exame | Valor |\\n| Hemoglobina | 12 a 16 g/dL |\"},\n  \"feitaComIA\": false,\n  \"questoes\": [\n    {\n      \"numero\": 1,\n      \"tema\": \"Língua Portuguesa\",\n      \"enunciado\": \"Texto da questão.\\n\\n| Coluna 1 | Coluna 2 |\\n| a | b |\",\n      \"imagem\": \"data:image/webp;base64,...\",\n      \"alternativas\": [\"Texto da A\", \"Texto da B\", \"Texto da C\", \"Texto da D\", \"Texto da E\"],\n      \"correta\": \"B\"\n    }\n  ]\n}\n\nMinha prova:\n", MODELOS = ["usp-sp", "inep", "iades", "aocp", "cebraspe", "ibest", "fgv"];
  const ehSimples = o => !!o && typeof o === "object" && (o.darcy === 1 || (Array.isArray(o.questoes) && o.questoes.length > 0 && o.questoes.every(q => q && !q.itens)));
  /* árvore das grandes áreas e subáreas: cópia de ferramentas/areas.json (montar.js avisa se divergir) */
  const AREAS = {"Clínica Médica":["Cardiologia","Pneumologia","Gastroenterologia","Hepatologia","Nefrologia","Endocrinologia","Reumatologia","Hematologia","Oncologia","Infectologia","Neurologia","Psiquiatria","Dermatologia","Geriatria","Emergência","Terapia intensiva","Alergia e imunologia","Distúrbios hidroeletrolíticos e acidobásicos","Clínica geral"],"Cirurgia":["Trauma","Cirurgia geral","Aparelho digestivo","Coloproctologia","Vascular","Urologia","Cirurgia pediátrica","Torácica","Plástica e queimados","Ortopedia","Otorrinolaringologia","Oftalmologia","Neurocirurgia","Cabeça e pescoço","Anestesiologia","Perioperatório"],"Ginecologia e Obstetrícia":["Obstetrícia","Ginecologia","Mastologia","Reprodução humana"],"Pediatria":["Neonatologia","Puericultura","Desenvolvimento","Imunizações","Infectologia pediátrica","Emergência pediátrica","Pneumologia pediátrica","Gastroenterologia pediátrica","Nefrologia pediátrica","Cardiologia pediátrica","Endocrinologia pediátrica","Neurologia pediátrica","Hematologia e oncologia pediátrica","Psiquiatria da infância","Adolescência","Proteção da criança"],"Medicina Preventiva":["Epidemiologia","Bioestatística","Medicina baseada em evidências","Vigilância em saúde","SUS e políticas de saúde","Atenção primária","Saúde do trabalhador","Ética médica","Medicina legal","Rastreamento"],"Linguagens":["Língua Portuguesa","Língua Inglesa","Língua Espanhola","Literatura","Artes","Educação física","Tecnologias da comunicação"],"Ciências Humanas":["História do Brasil","História geral","Geografia","Filosofia","Sociologia"],"Ciências da Natureza":["Biologia","Física","Química"],"Direito":["Direito Constitucional","Direito Administrativo","Direito Penal","Direito Previdenciário","Direito do Trabalho","Direito Eleitoral","Direitos humanos e inclusão","Legislação institucional","Direito digital","Direito Civil","Direito Processual Civil","Direito Processual Penal","Direito Empresarial","Direito Tributário","Direito Financeiro","Direito do Consumidor","Direito da Criança e do Adolescente","Direito Ambiental","Direito Internacional","Ética e Estatuto da OAB","Filosofia do Direito"],"Exatas e Tecnologia":["Raciocínio lógico","Matemática","Informática"],"Administração e Sociedade":["Administração pública","Ética no serviço público","Sustentabilidade","Atualidades","Segurança institucional"]};
  /* grupos das grandes áreas (2026-12-26): o nível mais geral dos filtros. Só organiza a tela; a questão continua guardando a área.
     Nos filtros o grupo vira a chave "@Medicina"; grupo de uma área só aparece como a própria área. Área fora daqui fica sozinha. */
  const GRUPOS = {"Medicina": ["Clínica Médica", "Cirurgia", "Ginecologia e Obstetrícia", "Pediatria", "Medicina Preventiva"], "Ensino médio": ["Linguagens", "Ciências Humanas", "Ciências da Natureza", "Exatas e Tecnologia"]};
  const grupoDe = a => Object.keys(GRUPOS).find(g => GRUPOS[g].includes(a)) || "";
  /* [[grupo ou "", [áreas]]], na ordem dos grupos e, dentro deles, da árvore */
  const agrupar = L => { const S = new Set(L), r = Object.entries(GRUPOS).map(([g, as]) => [g, as.filter(a => S.has(a))]).filter(x => x[1].length); for (const a of Object.keys(AREAS)) if (S.has(a) && !grupoDe(a)) r.push(["", [a]]); for (const a of S) if (!AREAS[a]) r.push(["", [a]]); return r; };
  const naArea = (a, v) => !v || (v[0] === "@" ? grupoDe(a) === v.slice(1) : a === v);
  /* árvore fixa de assuntos (ferramentas/assuntos.json, posta aqui pelo publicar.js): área › especialidade › tema › [subtemas] */
  const ASSUNTOS = {"Clínica Médica":{"Cardiologia":{"Hipertensão arterial":["Diagnóstico e metas na hipertensão arterial","Tratamento da hipertensão arterial","Hipertensão secundária","Hipertensão resistente"],"Insuficiência cardíaca":["Diagnóstico da insuficiência cardíaca","Tratamento da insuficiência cardíaca crônica","Insuficiência cardíaca descompensada","Síndrome cardiorrenal","Insuficiência cardíaca avançada e transplante"],"Síndrome coronariana aguda":["Dor torácica na emergência","Síndrome coronariana sem supra de ST","Infarto com supra de ST","Complicações do infarto agudo do miocárdio"],"Doença coronariana crônica":[],"Dislipidemia":[],"Fibrilação atrial":[],"Taquiarritmias":[],"Bradiarritmias":[],"Eletrocardiograma":[],"Parada cardiorrespiratória":[],"Valvopatias":["Estenose aórtica","Insuficiência aórtica","Estenose mitral","Insuficiência mitral","Próteses valvares e anticoagulação"],"Doenças do pericárdio":[],"Miocardiopatias e miocardites":["Miocardite","Síndrome de Takotsubo","Amiloidose cardíaca"],"Doenças da aorta":[],"Síncope":[]},"Pneumologia":{"Asma":["Diagnóstico e classificação da asma","Tratamento de manutenção da asma","Crise de asma no adulto"],"DPOC":["Diagnóstico e estadiamento da DPOC","Tratamento da DPOC estável","Exacerbação da DPOC","Deficiência de alfa-1 antitripsina"],"Tabagismo":[],"Pneumonia adquirida na comunidade":[],"Pneumonia hospitalar e associada à ventilação":[],"Tromboembolismo pulmonar":[],"Derrame pleural":[],"Doenças pulmonares intersticiais":["Fibrose pulmonar idiopática","Pneumonite de hipersensibilidade","Sarcoidose","Pneumoconioses"],"Provas de função pulmonar":[],"Câncer de pulmão":[],"Bronquiectasias e fibrose cística":[],"Apneia obstrutiva do sono":[],"Hipertensão pulmonar":[],"Hemoptise":[]},"Gastroenterologia":{"Doença do refluxo gastroesofágico":[],"Dispepsia e úlcera péptica":[],"Hemorragia digestiva":[],"Diarreia crônica e má absorção":[],"Doença inflamatória intestinal":[],"Síndrome do intestino irritável":[],"Constipação intestinal no adulto":[],"Pancreatite crônica":[],"Distúrbios motores do esôfago":[],"Gastrite atrófica e autoimune":[]},"Hepatologia":{"Hepatites virais":["Hepatite A","Hepatite B","Hepatite C","Interpretação de marcadores das hepatites","Hepatite D"],"Cirrose hepática":["Hipertensão portal","Varizes esofágicas e hemorragia varicosa","Ascite","Peritonite bacteriana espontânea","Encefalopatia hepática","Síndrome hepatorrenal"],"Doença hepática alcoólica":[],"Doença hepática gordurosa metabólica":[],"Doenças colestáticas":[],"Hepatite autoimune":[],"Doenças hepáticas metabólicas":[],"Insuficiência hepática aguda":[],"Icterícia e hiperbilirrubinemias":[],"Nódulos hepáticos e carcinoma hepatocelular":[],"Transplante hepático":[],"Doenças vasculares do fígado":[]},"Nefrologia":{"Lesão renal aguda":[],"Doença renal crônica":[],"Terapia renal substitutiva":[],"Síndromes glomerulares":["Síndrome nefrítica","Síndrome nefrótica","Glomerulonefrite rapidamente progressiva","Nefropatia por IgA"],"Nefrite lúpica":[],"Infecção do trato urinário no adulto":[],"Doenças tubulointersticiais":[],"Doença renal policística":[],"Nefrolitíase":[]},"Endocrinologia":{"Diabetes mellitus":["Diagnóstico do diabetes mellitus","Tratamento do diabetes tipo 2","Insulinoterapia","Técnica de aplicação de insulina","Complicações crônicas do diabetes","Hipoglicemia"],"Emergências do diabetes":[],"Obesidade e síndrome metabólica":[],"Hipotireoidismo":[],"Hipertireoidismo":[],"Tireoidites":[],"Nódulos e câncer de tireoide":[],"Doenças das suprarrenais":["Insuficiência adrenal","Síndrome de Cushing","Hiperaldosteronismo primário","Feocromocitoma","Incidentaloma adrenal"],"Doenças da hipófise":["Prolactinoma","Acromegalia","Hipopituitarismo","Diabetes insípido","Síndrome de Nelson"],"Doenças das paratireoides e do cálcio":[],"Tumores neuroendócrinos do pâncreas":[],"Neoplasia endócrina múltipla":[]},"Reumatologia":{"Artrite reumatoide":[],"Lúpus eritematoso sistêmico":[],"Síndrome antifosfolípide":[],"Esclerose sistêmica":[],"Miopatias inflamatórias":[],"Síndrome de Sjögren":[],"Espondiloartrites":[],"Vasculites":["Arterite de células gigantes","Arterite de Takayasu","Poliarterite nodosa","Vasculites associadas ao ANCA","Doença de Behçet","Vasculite crioglobulinêmica"],"Artrites microcristalinas":[],"Monoartrite aguda":[],"Osteoartrite":[],"Osteoporose":[],"Dor crônica e fibromialgia":[],"Lombalgia":[],"Farmacologia reumatológica":[],"Artrite idiopática juvenil":[],"Doença de Still do adulto":[],"Síndrome autoinflamatória por adjuvantes":[]},"Hematologia":{"Anemias":["Abordagem do paciente anêmico","Anemia ferropriva","Anemias megaloblásticas","Anemia da doença crônica","Anemia no câncer"],"Anemias hemolíticas":["Doença falciforme","Talassemias","Anemia hemolítica autoimune","Esferocitose hereditária"],"Plaquetopenias":[],"Distúrbios da coagulação":["Hemofilias","Doença de von Willebrand","Coagulação intravascular disseminada","Anticoagulantes e reversão"],"Trombofilias e profilaxia de tromboembolismo":[],"Leucemias agudas":[],"Neoplasias mieloproliferativas e leucemia mieloide crônica":[],"Leucemia linfocítica crônica":[],"Linfomas":[],"Gamopatias monoclonais":[],"Aplasia de medula e pancitopenia":[],"Hemoterapia":[],"Linfo-histiocitose hemofagocítica":[]},"Oncologia":{"Emergências oncológicas":["Compressão medular metastática","Síndrome da veia cava superior","Síndrome de lise tumoral no adulto","Hipercalcemia da malignidade","Neutropenia febril no adulto"],"Toxicidades do tratamento oncológico":["Toxicidade da quimioterapia","Extravasamento de quimioterápico","Toxicidade da imunoterapia","Toxicidade da radioterapia"],"Cuidados paliativos":[],"Dor oncológica":[],"Síndromes paraneoplásicas":[],"Marcadores tumorais":[],"Prevenção e fatores de risco para câncer":[]},"Infectologia":{"HIV e aids":["Diagnóstico da infecção pelo HIV","Terapia antirretroviral","Infecções oportunistas na aids","Profilaxia pré-exposição ao HIV","Profilaxia pós-exposição ao HIV","Transmissão vertical do HIV"],"Tuberculose":["Diagnóstico da tuberculose","Tratamento da tuberculose","Infecção latente por tuberculose","Tuberculose extrapulmonar"],"Sepse":[],"Infecções relacionadas à assistência":[],"Arboviroses":["Dengue","Chikungunya","Zika","Febre amarela"],"COVID-19 e influenza":[],"Infecções sexualmente transmissíveis":[],"Meningites e encefalites":[],"Diarreia aguda no adulto":[],"Endocardite infecciosa":[],"Doenças tropicais e parasitárias":["Leishmaniose visceral","Leishmaniose tegumentar","Malária","Esquistossomose","Doença de Chagas","Parasitoses intestinais","Leptospirose"],"Micoses sistêmicas":[],"Raiva e acidentes por animais":[],"Infecção no imunossuprimido":[],"Antimicrobianos":[],"Diagnóstico laboratorial das doenças infecciosas":[],"Bartonelose":[],"Infecções necrosantes de partes moles":[],"Tétano":[]},"Neurologia":{"Acidente vascular cerebral":["AVC isquêmico agudo","Prevenção secundária do AVC","AVC hemorrágico","Hemorragia subaracnoide","Ataque isquêmico transitório","Dissecção de artéria cervical","Trombose venosa cerebral"],"Cefaleias":["Migrânea","Cefaleia tensional","Cefaleia em salvas","Sinais de alarme na cefaleia"],"Epilepsia":["Classificação das crises epilépticas","Tratamento da epilepsia","Estado de mal epiléptico"],"Demências":["Doença de Alzheimer","Demência vascular","Demência com corpos de Lewy","Demência frontotemporal","Causas reversíveis de demência"],"Coma e alterações da consciência":["Encefalopatia de Wernicke"],"Doença de Parkinson e parkinsonismos":[],"Doenças desmielinizantes":[],"Neuropatias periféricas":["Síndrome do túnel do carpo"],"Doenças da junção neuromuscular e do neurônio motor":[],"Mielopatias":[],"Transtornos do sono":[],"Vertigem e tontura":[],"Hipertensão intracraniana":[],"Encefalites autoimunes":[],"Morte encefálica":[]},"Psiquiatria":{"Depressão":[],"Transtorno bipolar":[],"Comportamento suicida":[],"Transtornos de ansiedade":["Transtorno de ansiedade generalizada","Transtorno de pânico","Fobias","Transtorno obsessivo-compulsivo"],"Trauma e estresse":[],"Esquizofrenia e psicoses":[],"Transtornos por uso de substâncias":["Transtorno por uso de álcool","Abstinência alcoólica e delirium tremens","Transtornos por uso de outras substâncias","Intoxicação por substâncias psicoativas"],"Transtornos de personalidade":[],"Sintomas somáticos e transtornos relacionados":[],"Transtornos alimentares":[],"Delirium":[],"TDAH no adulto":[],"Psicopatologia e exame psíquico":[],"Psicofarmacologia":[],"Emergências psiquiátricas":[],"Sexualidade e identidade de gênero":[],"Saúde mental em crises e pandemias":[],"Transtornos dissociativos":[],"Catatonia":[]},"Dermatologia":{"Câncer de pele":["Carcinoma basocelular","Carcinoma espinocelular","Melanoma","Ceratose actínica"],"Hanseníase":["Diagnóstico e classificação da hanseníase","Tratamento da hanseníase","Reações hansênicas"],"Micoses superficiais":[],"Micoses subcutâneas":[],"Piodermites":["Erisipela e celulite"],"Dermatozoonoses":[],"Dermatoses virais":["Herpes simples","Herpes-zóster"],"Dermatoses inflamatórias":["Psoríase","Dermatite atópica","Dermatite de contato","Dermatite seborreica"],"Farmacodermias":[],"Doenças bolhosas autoimunes":[],"Acne e rosácea":[],"Hidradenite supurativa":[],"Úlceras de perna":[],"Prurido":[]},"Geriatria":{"Avaliação geriátrica ampla":[],"Síndromes geriátricas":["Quedas","Fragilidade","Incontinência urinária no idoso","Imobilidade e lesão por pressão","Sarcopenia"],"Iatrogenia e polifarmácia":[],"Prevenção e rastreamento no idoso":[]},"Emergência":{"Intoxicações exógenas":["Abordagem do paciente intoxicado","Intoxicação por paracetamol","Intoxicação por organofosforados e carbamatos","Intoxicação por benzodiazepínicos e opioides","Intoxicação por antidepressivos tricíclicos","Intoxicação por lítio","Intoxicação por cianeto","Intoxicação por álcoois tóxicos"],"Crise hipertensiva":[],"Insuficiência respiratória aguda":[],"Rabdomiólise":[],"Ultrassom à beira do leito":[],"Acidentes ambientais":["Afogamento"]},"Terapia intensiva":{"Choque":[],"Via aérea e intubação":[],"Ventilação mecânica":["Modos de ventilação mecânica","Ventilação na síndrome do desconforto respiratório agudo","Desmame da ventilação mecânica","Monitorização ventilatória e capnografia"],"Síndrome do desconforto respiratório agudo":[],"Sedação e analgesia na UTI":[],"Monitorização hemodinâmica":[],"Nutrição do paciente crítico":[],"Escores prognósticos na UTI":[],"Transporte do paciente crítico":[]},"Alergia e imunologia":{"Anafilaxia":[],"Urticária e angioedema":[],"Alergia a medicamentos":[],"Alergia ocupacional":[],"Imunodeficiências primárias":[],"Rinite alérgica":[]},"Distúrbios hidroeletrolíticos e acidobásicos":{"Distúrbios do sódio":[],"Distúrbios do potássio":[],"Distúrbios do cálcio":[],"Distúrbios do magnésio e do fósforo":[],"Distúrbios acidobásicos":["Interpretação da gasometria arterial","Acidose metabólica","Alcalose metabólica","Distúrbios respiratórios do equilíbrio acidobásico"],"Hidratação venosa no adulto":[]},"Clínica geral":{"Método clínico":[],"Raciocínio diagnóstico e uso racional de exames":[],"Dor aguda e analgesia":[],"Polifarmácia e interações medicamentosas":[],"Febre de origem indeterminada":[],"Perda de peso involuntária":[],"Linfonodomegalia":[],"Dor neuropática e síndrome dolorosa complexa regional":[]}},"Cirurgia":{"Trauma":{"Atendimento inicial ao politraumatizado":[],"Choque hemorrágico":[],"Trauma torácico":["Pneumotórax hipertensivo","Hemotórax","Tamponamento cardíaco traumático","Lesão de aorta torácica","Tórax instável e contusão pulmonar"],"Trauma abdominal":["Avaliação do trauma abdominal fechado","Trauma abdominal penetrante","Trauma hepático e esplênico","Cirurgia de controle de danos","Síndrome compartimental abdominal"],"Trauma toracoabdominal":[],"Trauma pélvico":[],"Trauma renal":[],"Trauma cranioencefálico":["Classificação do trauma cranioencefálico","Hematomas intracranianos traumáticos","Manejo da hipertensão intracraniana no trauma"],"Trauma raquimedular":[],"Trauma cervical":[],"Trauma vascular de extremidades":[],"Trauma na gestante":[],"Resposta metabólica ao trauma":[],"Trauma de bexiga e uretra":[],"Embolia gordurosa":[]},"Cirurgia geral":{"Abdome agudo":[],"Apendicite aguda":[],"Obstrução intestinal":[],"Hérnias da parede abdominal":["Hérnia inguinal","Hérnia femoral","Hérnia umbilical e epigástrica","Hérnia incisional","Hérnia encarcerada e estrangulada","Hérnia de Spiegel"],"Pequenos procedimentos e lesões de pele":[],"Cicatrização de feridas":[],"Tumores de partes moles":[]},"Aparelho digestivo":{"Doenças do esôfago":["Hérnia de hiato","Acalásia e megaesôfago","Ingestão de cáusticos","Perfuração esofágica"],"Câncer de esôfago":[],"Doenças do estômago e do duodeno":[],"Câncer gástrico":[],"Cirurgia bariátrica":[],"Doenças das vias biliares":["Colelitíase","Colecistite aguda","Colecistite aguda alitiásica","Coledocolitíase","Colangite aguda","Complicações da colecistectomia"],"Tumores das vias biliares":[],"Pancreatite aguda":[],"Câncer de pâncreas e periampular":[],"Cirurgia do fígado":["Abscesso hepático","Nódulo hepático benigno","Carcinoma hepatocelular","Metástases hepáticas"],"Isquemia mesentérica":[]},"Coloproctologia":{"Doença diverticular":["Diverticulite aguda não complicada","Diverticulite complicada","Hemorragia diverticular"],"Câncer colorretal":["Diagnóstico e estadiamento do câncer colorretal","Tratamento do câncer colorretal","Obstrução intestinal por câncer colorretal"],"Tratamento cirúrgico da doença inflamatória intestinal":[],"Volvo de sigmoide":[],"Pseudo-obstrução colônica aguda":[],"Tumores do apêndice":[],"Doenças anorretais benignas":["Doença hemorroidária","Fissura anal","Abscesso e fístula anorretal","Prolapso retal"],"Câncer de canal anal":[],"Doença pilonidal":[],"Incontinência fecal":[]},"Vascular":{"Doença arterial obstrutiva periférica":[],"Oclusão arterial aguda":["Ateroembolismo por colesterol"],"Aneurismas arteriais":[],"Doença cerebrovascular extracraniana":[],"Trombose venosa profunda":[],"Varizes e insuficiência venosa":[],"Pé diabético":[],"Acesso vascular para hemodiálise":[],"Trauma vascular":[]},"Urologia":{"Litíase urinária cirúrgica":[],"Hiperplasia prostática benigna":[],"Câncer de próstata":[],"Tumores de testículo":[],"Câncer de bexiga e de rim":[],"Câncer de pênis e lesões por HPV":[],"Escroto agudo":[],"Afecções do pênis":[],"Gangrena de Fournier":[],"Retenção urinária":[]},"Cirurgia pediátrica":{"Malformações do trato digestivo":[],"Estenose hipertrófica do piloro":[],"Doença de Hirschsprung":[],"Invaginação intestinal":[],"Atresia de vias biliares":[],"Defeitos da parede abdominal":[],"Hérnias na infância":[],"Hérnia diafragmática congênita":[],"Afecções do canal inguinoescrotal":[],"Abdome agudo na criança":[],"Massas mediastinais na criança":[]},"Torácica":{"Pneumotórax":[],"Drenagem pleural":[],"Empiema pleural":[],"Tumores do mediastino":[]},"Plástica e queimados":{"Queimaduras":["Classificação das queimaduras","Reposição volêmica no queimado","Lesão inalatória","Tratamento local da queimadura","Queimaduras elétricas e químicas"],"Ferimento descolante":[]},"Ortopedia":{"Fraturas":[],"Fraturas na criança":[],"Afecções do quadril na infância":["Displasia do desenvolvimento do quadril","Doença de Legg-Calvé-Perthes","Epifisiólise","Sinovite transitória do quadril"],"Pé torto congênito":[],"Lesões do joelho":[],"Lesões do ombro":[],"Hérnia de disco lombar":[],"Infecções osteoarticulares":[],"Tumores ósseos":[]},"Otorrinolaringologia":{"Rinossinusites":[],"Otites":[],"Epistaxe":[],"Corpo estranho em otorrinolaringologia":[],"Hipertrofia de adenoide e amígdalas":[],"Complicações das infecções de vias aéreas":[],"Perda auditiva":[],"Paralisia facial periférica":[],"Rouquidão e lesões de laringe":[]},"Oftalmologia":{"Olho vermelho":["Conjuntivites","Ceratites","Uveítes","Glaucoma agudo"],"Urgências oftalmológicas":[],"Glaucoma":[],"Retinopatia diabética e hipertensiva":[],"Catarata":[],"Erros de refração e estrabismo":[],"Leucocoria":[],"Oclusões vasculares da retina":[]},"Neurocirurgia":{"Síndrome da cauda equina":[],"Hidrocefalia":[],"Tumores do sistema nervoso central":[],"Hemorragias intracranianas cirúrgicas":[],"Malformações do tubo neural":[]},"Cabeça e pescoço":{"Tireoidectomia":[],"Câncer de boca e orofaringe":[],"Câncer de laringe":[],"Massas cervicais congênitas":[],"Massas cervicais no adulto":[]},"Anestesiologia":{"Anestésicos locais":[],"Anestesia geral":[],"Bloqueios do neuroeixo":[],"Avaliação pré-anestésica":[],"Hipertermia maligna":[],"Bloqueadores neuromusculares":[],"Analgesia pós-operatória":[]},"Perioperatório":{"Avaliação pré-operatória":[],"Medicamentos no perioperatório":[],"Jejum pré-operatório":[],"Antibioticoprofilaxia cirúrgica":[],"Infecção de sítio cirúrgico":[],"Infecção intra-abdominal":[],"Complicações pós-operatórias":["Íleo pós-operatório","Febre no pós-operatório","Deiscência de anastomose","Náuseas e vômitos pós-operatórios","Fístulas digestivas"],"Tromboembolismo venoso no perioperatório":[],"Terapia nutricional":[],"Drenos, fios e materiais cirúrgicos":[],"Acesso venoso central":[]}},"Ginecologia e Obstetrícia":{"Obstetrícia":{"Fisiologia e modificações da gravidez":[],"Pré-natal":[],"Rastreamento e medicina fetal":[],"Sangramentos da primeira metade":["Abortamento","Gestação ectópica","Doença trofoblástica gestacional"],"Sangramentos da segunda metade":["Placenta prévia","Descolamento prematuro de placenta","Rotura uterina","Vasa prévia"],"Síndromes hipertensivas da gestação":["Pré-eclâmpsia","Eclâmpsia","Síndrome HELLP","Hipertensão crônica na gestação","Prevenção da pré-eclâmpsia"],"Diabetes na gestação":["Rastreamento do diabetes gestacional","Tratamento do diabetes na gestação","Macrossomia fetal"],"Infecções na gestação":["Sífilis na gestação","HIV na gestação","Toxoplasmose na gestação","Infecção urinária na gestação","Estreptococo do grupo B","Hepatites e outras infecções na gestação","Arboviroses na gestação"],"Doenças clínicas na gestação":["Anemia na gestação","Cardiopatia na gestação","Tromboembolismo na gestação","Doenças da tireoide na gestação","Hiperêmese gravídica"],"Aloimunização Rh":[],"Gestação gemelar":[],"Prematuridade":[],"Rotura prematura de membranas":[],"Gestação prolongada":[],"Restrição de crescimento fetal":[],"Vitalidade fetal":["Cardiotocografia","Perfil biofísico fetal","Dopplervelocimetria obstétrica","Vitalidade fetal intraparto"],"Líquido amniótico":[],"Assistência ao parto":["Mecanismo de parto e bacia obstétrica","Fases clínicas do parto e partograma","Analgesia de parto","Parto operatório vaginal","Plano de parto e boas práticas","Lacerações perineais e episiotomia"],"Indução do parto":[],"Cesárea":[],"Distocias":[],"Hemorragia pós-parto":[],"Puerpério":["Puerpério fisiológico","Infecção puerperal","Lactação e suas complicações","Transtornos mentais no puerpério","Contracepção no puerpério"],"Violência na gestação":[]},"Ginecologia":{"Anatomia e embriologia do trato genital":[],"Ciclo menstrual e amenorreias":[],"Síndrome dos ovários policísticos":[],"Hiperandrogenismo":[],"Sangramento uterino anormal":["Sangramento pós-menopausa"],"Miomatose uterina":[],"Endometriose e adenomiose":[],"Dor pélvica":[],"Contracepção":["Contracepção hormonal combinada","Contracepção só de progestagênio","Dispositivo intrauterino","Contracepção de emergência","Esterilização cirúrgica","Critérios de elegibilidade para contraceptivos"],"Climatério":[],"Vulvovaginites":["Vaginose bacteriana","Candidíase vulvovaginal","Tricomoníase","Vaginite atrófica"],"Infecções sexualmente transmissíveis na mulher":[],"Doença inflamatória pélvica":[],"Rastreamento e lesões precursoras do colo":[],"Câncer de colo do útero":[],"Câncer de endométrio":[],"Massa anexial e câncer de ovário":[],"Doenças da vulva":[],"Uroginecologia":[],"Cirurgia ginecológica":[],"Violência sexual":[],"Síndrome pré-menstrual":[]},"Mastologia":{"Exame clínico das mamas":[],"Rastreamento do câncer de mama":[],"Nódulo mamário":[],"Mastalgia":[],"Derrame papilar":[],"Mastites":[],"Câncer de mama":["Fatores de risco e câncer de mama hereditário","Tipos histológicos e estadiamento do câncer de mama","Tratamento do câncer de mama","Hormonioterapia adjuvante"],"Lesões precursoras da mama":[]},"Reprodução humana":{"Fisiologia ovariana e do eixo reprodutivo":[],"Investigação do casal infértil":[],"Infertilidade feminina":[],"Infertilidade masculina":[],"Técnicas de reprodução assistida":[],"Preservação da fertilidade":[]}},"Pediatria":{"Neonatologia":{"Atendimento ao recém-nascido":[],"Triagem neonatal":["Teste do pezinho","Triagem auditiva neonatal","Triagem de cardiopatia congênita crítica","Teste do reflexo vermelho"],"Desconforto respiratório neonatal":["Taquipneia transitória do recém-nascido","Síndrome do desconforto respiratório neonatal","Síndrome de aspiração meconial","Hipertensão pulmonar persistente neonatal"],"Icterícia neonatal":["Icterícia fisiológica e do aleitamento","Doença hemolítica perinatal","Icterícia colestática neonatal"],"Infecções congênitas e perinatais":["Sífilis congênita","Toxoplasmose congênita","Citomegalovírus congênito","Exposição perinatal ao HIV e hepatite B"],"Sepse neonatal":[],"Distúrbios metabólicos neonatais":[],"Doença hemorrágica do recém-nascido":[],"Prematuridade e suas complicações":["Enterocolite necrosante","Displasia broncopulmonar","Retinopatia da prematuridade","Hemorragia peri-intraventricular"],"Recém-nascido de mãe diabética":[],"Perda de peso e hidratação do recém-nascido":[],"Dor no recém-nascido":[],"Síndromes por exposição intrauterina":[],"Tocotraumatismos":[]},"Puericultura":{"Consulta de puericultura":[],"Crescimento":[],"Aleitamento materno":[],"Alimentação no primeiro ano":[],"Suplementação de vitaminas e ferro":[],"Prevenção de acidentes na infância":[],"Síndrome da morte súbita do lactente":[],"Saúde ocular na infância":[],"Saúde bucal na infância":[],"Dermatoses comuns da infância":[],"Dor musculoesquelética na criança":[],"Distúrbios nutricionais":[]},"Desenvolvimento":{"Vigilância do desenvolvimento":[],"Reflexos primitivos":[],"Atraso do desenvolvimento e deficiência intelectual":[],"Síndromes genéticas":[],"Distúrbios da linguagem e da audição":[],"Paralisia cerebral":[],"Controle esfincteriano":[]},"Imunizações":{"Calendário vacinal":[],"Vacinas do calendário":[],"Eventos adversos pós-vacinação":[],"Contraindicações e situações especiais":[],"Imunização passiva":[],"Hesitação vacinal":[]},"Infectologia pediátrica":{"Febre sem sinais localizatórios":[],"Doenças exantemáticas":["Sarampo","Rubéola","Varicela","Escarlatina","Exantema súbito e eritema infeccioso","Doença mão-pé-boca"],"Faringoamigdalite":[],"Coqueluche":[],"Meningite bacteriana na criança":[],"Encefalite na criança":[],"Mononucleose infecciosa":[],"Tuberculose na infância":[],"Infecções de pele e partes moles na criança":[],"Infecção urinária na criança":[],"Arboviroses na criança":[],"Síndrome inflamatória multissistêmica pediátrica":[],"Infecções relacionadas à assistência em pediatria":[],"HIV na infância":[]},"Emergência pediátrica":{"Parada cardiorrespiratória pediátrica":[],"Via aérea na criança":[],"Insuficiência respiratória na criança":[],"Obstrução de via aérea superior":[],"Crise de asma na criança":[],"Choque na criança":[],"Desidratação e hidratação venosa":[],"Estado de mal epiléptico na criança":[],"Trauma na criança":[],"Intoxicações na criança":[],"Anafilaxia na criança":[],"Corpo estranho digestivo":[]},"Pneumologia pediátrica":{"Bronquiolite viral aguda":[],"Pneumonia na criança":[],"Asma na criança":[],"Sibilância recorrente do lactente":[],"Fibrose cística":[],"Atelectasia":[],"Ultrassom pulmonar na criança":[],"Tosse crônica na criança":[]},"Gastroenterologia pediátrica":{"Diarreia aguda":[],"Diarreia persistente e crônica":[],"Refluxo gastroesofágico na criança":[],"Constipação intestinal na criança":[],"Dor abdominal crônica na criança":[],"Hipertensão portal na criança":[],"Hemorragia digestiva na criança":[],"Alergia à proteína do leite de vaca":[]},"Nefrologia pediátrica":{"Glomerulonefrite pós-estreptocócica":[],"Síndrome nefrótica na criança":[],"Vasculite por IgA":[],"Síndrome hemolítico-urêmica":[],"Hipertensão arterial na infância":[],"Uropatias e refluxo vesicoureteral":[],"Distúrbios tubulares":[],"Enurese":[],"Lesão renal aguda na criança":[]},"Cardiologia pediátrica":{"Cardiopatias congênitas":[],"Sopro cardíaco na criança":[],"Febre reumática":[],"Doença de Kawasaki":[],"Miocardite na criança":[],"Insuficiência cardíaca na criança":[],"Arritmias na criança":[]},"Endocrinologia pediátrica":{"Baixa estatura":[],"Puberdade normal e distúrbios puberais":[],"Diabetes tipo 1 na criança":[],"Hiperplasia adrenal congênita":[],"Hipotireoidismo congênito e adquirido na criança":[],"Obesidade e dislipidemia na infância":[],"Raquitismo e distúrbios do cálcio na criança":[]},"Neurologia pediátrica":{"Crise febril":[],"Epilepsias da infância":[],"Cefaleia na criança":[],"Hipertensão intracraniana e hidrocefalia na criança":[],"Doenças neurocutâneas":[],"Doenças neuromusculares da infância":[],"Distúrbios do sono na infância":[],"Cuidados ao neuropata crônico":[],"Cuidados paliativos pediátricos":[]},"Hematologia e oncologia pediátrica":{"Anemias na infância":[],"Doença falciforme na criança":[],"Púrpura trombocitopênica imune na criança":[],"Distúrbios da coagulação na criança":[],"Câncer infantil":[],"Leucemias na infância":[],"Linfomas na infância":[],"Tumores sólidos na infância":[],"Emergências oncológicas pediátricas":[]},"Psiquiatria da infância":{"Transtorno do espectro autista":[],"TDAH":[],"Transtornos de comportamento disruptivo":[],"Depressão e ansiedade na infância":[],"Transtornos alimentares na infância e adolescência":[],"Transtornos de aprendizagem":[]},"Adolescência":{"Consulta do adolescente":[],"Puberdade e crescimento na adolescência":[],"Sexualidade e contracepção na adolescência":[],"Gravidez na adolescência":[],"Uso de substâncias na adolescência":[],"Saúde mental do adolescente":[]},"Proteção da criança":{"Maus-tratos":["Abuso físico","Abuso sexual","Negligência","Violência psicológica"],"Notificação e rede de proteção à criança":[],"Estatuto da Criança e do Adolescente":[]}},"Medicina Preventiva":{"Epidemiologia":{"Indicadores de saúde":["Indicadores de mortalidade","Indicadores de morbidade","Esperança de vida e carga de doença","Transição demográfica e epidemiológica"],"Medidas de frequência":[],"Desenhos de estudo":["Estudos ecológicos e transversais","Estudo de coorte","Estudo caso-controle","Ensaio clínico"],"Medidas de associação e de impacto":[],"Testes diagnósticos":["Sensibilidade e especificidade","Valores preditivos","Razão de verossimilhança e curva ROC"],"Validade e vieses":["Vieses de seleção e de informação","Confusão e interação","Validade interna e externa"],"Causalidade":[],"Epidemiologia das doenças crônicas não transmissíveis":[],"Epidemiologia do câncer":[],"Avaliação de serviços de saúde":[]},"Bioestatística":{"Estatística descritiva":[],"Amostragem":[],"Testes de hipótese e valor de p":[],"Intervalo de confiança":[],"Correlação e regressão":[],"Erros tipo I e tipo II e poder do estudo":[]},"Medicina baseada em evidências":{"Medidas de efeito em ensaios clínicos":[],"Revisão sistemática e metanálise":[],"Níveis de evidência e graus de recomendação":[],"Leitura crítica de artigos":[],"Análise por intenção de tratar":[]},"Vigilância em saúde":{"Vigilância epidemiológica":[],"Vigilância de doenças transmissíveis":[],"Vigilância das violências":[],"Imunização e cobertura vacinal":[],"Vigilância sanitária":[],"Vigilância ambiental":[],"Sistemas de informação em saúde":[],"Mudanças climáticas, desastres e emergências em saúde pública":[],"Segurança do paciente":[]},"SUS e políticas de saúde":{"Princípios e diretrizes do SUS":[],"História e legislação do SUS":[],"Controle social":[],"Gestão e financiamento do SUS":["Financiamento do SUS","Financiamento da atenção primária","Gestão do SUS e pactuação","Participação privada no SUS"],"Saúde suplementar":[],"Redes de atenção à saúde":["Rede de urgência e emergência","Rede de atenção psicossocial","Tratamento Fora do Domicílio","Telessaúde"],"Incorporação de tecnologias e assistência farmacêutica":[],"Determinantes sociais e equidade":[],"Promoção da saúde e níveis de prevenção":[],"Políticas para populações específicas":[],"Direitos dos usuários da saúde":[],"Política Nacional de Humanização":[]},"Atenção primária":{"Atributos da atenção primária":[],"Política Nacional de Atenção Básica":[],"Acesso e acolhimento":[],"Abordagem centrada na pessoa e comunicação":[],"Abordagem familiar e comunitária":[],"Trabalho em equipe e coordenação do cuidado":[],"Registro clínico orientado por problemas":[],"Planejamento e territorialização":[],"Educação em saúde":[],"Doenças crônicas na atenção primária":[],"Problemas comuns na atenção primária":[],"Ciclos de vida na atenção primária":[],"Cuidados paliativos na atenção primária":[],"Exercício físico e medicina do esporte":[]},"Saúde do trabalhador":{"Vigilância em saúde do trabalhador":[],"Acidente com material biológico":[],"Doenças ocupacionais":["LER/DORT"],"Saúde mental e organização do trabalho":[],"Normas regulamentadoras":[],"Nexo causal e afastamento do trabalho":[]},"Ética médica":{"Código de Ética Médica":[],"Sigilo médico":[],"Autonomia e consentimento":[],"Documentos médicos":[],"Comunicação de más notícias":[],"Responsabilidade médica":[],"Terminalidade da vida":[],"Ética em pesquisa":[],"Doação e transplante de órgãos":[]},"Medicina legal":{"Declaração de óbito":[],"Morte e tanatologia":[],"Traumatologia forense":[],"Perícia médica":[],"Sexologia forense":[]},"Rastreamento":{"Princípios do rastreamento":[],"Rastreamento de câncer":[],"Rastreamento de doenças cardiometabólicas":[],"Rastreamento no adulto":[]}},"Linguagens":{"Língua Portuguesa":{"Interpretação de texto":["Ideia central e informações explícitas","Inferência e sentidos implícitos","Tipos e gêneros textuais","Argumentação","Funções da linguagem"],"Coesão e coerência":["Referência e pronomes","Conectivos","Ambiguidade"],"Reescrita de trechos":[],"Significação das palavras":["Sinônimos e antônimos","Linguagem figurada"],"Classes de palavras":["Verbos: tempos, modos e vozes","Emprego de pronomes"],"Sintaxe da oração e do período":[],"Pontuação":["Uso da vírgula"],"Concordância verbal e nominal":[],"Regência e crase":[],"Ortografia e acentuação":[],"Variação linguística e níveis de linguagem":[],"Redação oficial":[],"Gêneros e tipos textuais":[],"Funções da linguagem":[],"Argumentação e intertextualidade":[],"Figuras de linguagem":[]},"Língua Inglesa":{"Interpretação de texto em inglês":[],"Vocabulário em inglês":[],"Gramática inglesa":[]},"Língua Espanhola":{"Interpretação de texto em espanhol":[],"Vocabulário em espanhol":[],"Gramática espanhola":[]},"Literatura":{"Escolas literárias":["Barroco e Arcadismo","Romantismo","Realismo e Naturalismo","Parnasianismo e Simbolismo","Pré-Modernismo","Modernismo"],"Literatura contemporânea":[],"Literatura africana e indígena":[],"Teoria e gêneros literários":[]},"Artes":{"Artes visuais":[],"Música":[],"Teatro, dança e cinema":[],"Patrimônio e cultura popular":[]},"Educação física":{"Esporte, jogo e lazer":[],"Corpo, saúde e estética":[],"Dança, lutas e ginástica":[]},"Tecnologias da comunicação":{"Mídias e redes sociais":[],"Publicidade e propaganda":[],"Linguagem digital":[]}},"Ciências Humanas":{"História do Brasil":{"Brasil Colônia":["Povos indígenas e conquista","Escravidão e resistência"],"Brasil Império":[],"Primeira República":[],"Era Vargas":[],"República de 1946 a 1964":[],"Ditadura militar":[],"Redemocratização e Brasil atual":[],"Cultura e memória afro-brasileira e indígena":[]},"História geral":{"Antiguidade":[],"Idade Média":[],"Idade Moderna":["Renascimento e reformas","Absolutismo e expansão marítima"],"Iluminismo e revoluções":[],"Século XIX e imperialismo":[],"Guerras mundiais e entreguerras":[],"Guerra Fria":[],"Mundo contemporâneo":[],"História da África e da América Latina":[]},"Geografia":{"Cartografia":[],"Lugar, paisagem e território":[],"Geografia física":["Clima e vegetação","Relevo e solos","Hidrografia"],"Meio ambiente e impactos":[],"População e migrações":[],"Urbanização":[],"Agropecuária e questão agrária":[],"Indústria e energia":[],"Globalização e geopolítica":[],"Transportes e redes":[]},"Filosofia":{"Filosofia antiga":[],"Filosofia medieval":[],"Filosofia moderna":[],"Filosofia contemporânea":[],"Ética e política":[],"Teoria do conhecimento":[]},"Sociologia":{"Teoria sociológica clássica":[],"Cultura e identidade":[],"Patrimônio cultural":[],"Religião e sociedade":[],"Trabalho e desigualdade":[],"Movimentos sociais e cidadania":[],"Estado, poder e democracia":[],"Indústria cultural e consumo":[]}},"Ciências da Natureza":{"Biologia":{"Ecologia":["Cadeias, ciclos e relações","Biomas e conservação","Sucessão ecológica","Poluição e impactos"],"Citologia e bioquímica":[],"Genética":["Herança e genealogias","Biotecnologia"],"Evolução":[],"Fisiologia humana":[],"Imunologia":[],"Botânica":[],"Zoologia":[],"Microbiologia, parasitoses e saúde":[],"Reprodução e embriologia":[]},"Física":{"Cinemática":[],"Dinâmica":[],"Energia, trabalho e potência":[],"Hidrostática e hidrodinâmica":[],"Gravitação":[],"Termologia e termodinâmica":[],"Óptica":[],"Ondulatória e acústica":[],"Eletricidade":["Circuitos","Eletrostática"],"Magnetismo e eletromagnetismo":[],"Física moderna":[]},"Química":{"Estrutura atômica e tabela periódica":[],"Ligações e interações moleculares":[],"Estados físicos e mudanças de fase":[],"Funções inorgânicas":[],"Reações e estequiometria":[],"Soluções":[],"Termoquímica":[],"Cinética química":[],"Equilíbrio químico e pH":[],"Eletroquímica":[],"Radioatividade":[],"Química orgânica":["Funções e isomeria","Reações orgânicas e polímeros"],"Separação de misturas e materiais":[],"Química ambiental":[]}},"Direito":{"Direito Constitucional":{"Princípios fundamentais da República":[],"Direitos e garantias fundamentais":["Direitos individuais e coletivos","Direitos sociais","Nacionalidade","Direitos políticos e partidos"],"Aplicabilidade das normas constitucionais":[],"Organização do Estado":["Competências dos entes federativos","Intervenção federal"],"Administração Pública na Constituição":[],"Poder Legislativo":["Processo legislativo","Fiscalização contábil e tribunais de contas"],"Poder Executivo":[],"Poder Judiciário":[],"Funções essenciais à Justiça":[],"Controle de constitucionalidade":[],"Remédios constitucionais":[],"Ordem social na Constituição":[],"Estado de defesa e estado de sítio":[],"Teoria e classificação das constituições":[]},"Direito Administrativo":{"Princípios da Administração Pública":[],"Organização administrativa":["Administração direta e indireta","Terceiro setor"],"Atos administrativos":[],"Poderes administrativos":[],"Agentes públicos":["Regime jurídico dos servidores federais","Processo administrativo disciplinar","Regime jurídico dos servidores estaduais"],"Licitações e contratos":[],"Serviços públicos":[],"Bens públicos e intervenção na propriedade":[],"Responsabilidade civil do Estado":[],"Improbidade administrativa":[],"Processo administrativo federal":[],"Controle da Administração Pública":[],"Lei de Introdução às Normas do Direito Brasileiro":[],"Lei Anticorrupção":[]},"Direito Penal":{"Aplicação da lei penal":[],"Teoria do crime":["Tentativa, consumação e concurso de pessoas","Ilicitude e culpabilidade"],"Penas e extinção da punibilidade":[],"Crimes contra a Administração Pública":[],"Crimes contra a pessoa":[],"Crimes contra o patrimônio":[],"Crimes contra a dignidade sexual":[],"Crimes contra a fé pública":[],"Outros crimes e leis penais":[],"Crimes contra a administração da Justiça":[]},"Direito Previdenciário":{"Seguridade social":[],"Segurados e dependentes":[],"Benefícios da previdência":[],"Custeio da seguridade social":[],"Previdência complementar do servidor":[]},"Direito do Trabalho":{"Contrato e relação de trabalho":[],"Jornada, férias e descanso":[],"Direito coletivo do trabalho":[],"Remuneração e salário":[],"Alteração, suspensão e fim do contrato":[],"Saúde e segurança do trabalho":[],"Processo do trabalho":["Competência e partes na Justiça do Trabalho","Audiência e provas trabalhistas","Recursos trabalhistas","Execução trabalhista"]},"Direito Eleitoral":{"Justiça Eleitoral":[],"Alistamento e elegibilidade":[],"Partidos, eleições e propaganda":[]},"Direitos humanos e inclusão":{"Sistemas de proteção dos direitos humanos":[],"Direitos da pessoa com deficiência":["Acessibilidade"],"Igualdade racial e de gênero":[],"Direitos da criança, do adolescente e do idoso":[]},"Legislação institucional":{"Regimentos internos":["Regimento da Câmara dos Deputados","Regimentos dos tribunais","Regimentos das assembleias legislativas"],"Ministério Público da União":[],"Conselho Nacional de Justiça e normas do Judiciário":[],"Conselhos profissionais":[],"Conselho Nacional do Ministério Público":[],"Ebserh":[],"Código de conduta dos tribunais":[],"Organização judiciária estadual":[],"Normas da Corregedoria":[]},"Direito digital":{"Lei Geral de Proteção de Dados":[],"Lei de Acesso à Informação":[],"Marco Civil da Internet":[]},"Direito Civil":{"Parte geral":["Pessoas e capacidade","Negócio jurídico","Prescrição e decadência"],"Obrigações":[],"Contratos":["Teoria geral dos contratos","Contratos em espécie"],"Responsabilidade civil":[],"Direitos reais":["Posse e propriedade","Direitos reais sobre coisa alheia e garantias"],"Direito de família":[],"Sucessões":[]},"Direito Processual Civil":{"Normas fundamentais, jurisdição e competência":[],"Partes, procuradores e intervenção de terceiros":[],"Atos processuais e prazos":[],"Tutela provisória":[],"Procedimento comum":["Petição inicial e defesa","Provas","Sentença e coisa julgada"],"Procedimentos especiais":[],"Recursos e precedentes":[],"Cumprimento de sentença e execução":[],"Juizados especiais":[],"Ações constitucionais e coletivas":[]},"Direito Processual Penal":{"Inquérito policial e investigação":[],"Ação penal":[],"Competência penal":[],"Provas no processo penal":[],"Prisão, liberdade e medidas cautelares":[],"Procedimentos penais e tribunal do júri":[],"Nulidades e recursos penais":[],"Execução penal":[],"Acordos penais e juizado especial criminal":[]},"Direito Empresarial":{"Empresário e estabelecimento":[],"Sociedades":["Sociedade limitada","Sociedade anônima"],"Títulos de crédito":[],"Falência e recuperação de empresas":[],"Contratos empresariais":[],"Propriedade industrial":[]},"Direito Tributário":{"Competência e limitações ao poder de tributar":[],"Obrigação e responsabilidade tributária":[],"Crédito tributário":["Lançamento","Suspensão, extinção e exclusão"],"Impostos em espécie":["Impostos federais","Impostos estaduais","Impostos municipais"],"Taxas, contribuições e empréstimos compulsórios":[],"Processo tributário":[],"Reforma tributária":[]},"Direito Financeiro":{"Orçamento público":[],"Receita, despesa e responsabilidade fiscal":[]},"Direito do Consumidor":{"Relação de consumo e direitos básicos":[],"Responsabilidade por fato e vício":[],"Práticas e cláusulas abusivas":[],"Defesa do consumidor em juízo":[]},"Direito da Criança e do Adolescente":{"Direitos fundamentais no ECA":[],"Família natural e substituta":[],"Medidas de proteção e conselho tutelar":[],"Ato infracional e medidas socioeducativas":[]},"Direito Ambiental":{"Princípios e competências ambientais":[],"Licenciamento e estudo de impacto":[],"Áreas protegidas e Código Florestal":[],"Responsabilidade ambiental":[]},"Direito Internacional":{"Direito internacional público":["Tratados internacionais","Estrangeiros e nacionalidade"],"Direito internacional privado":[]},"Ética e Estatuto da OAB":{"Atividade e inscrição na advocacia":[],"Direitos e prerrogativas do advogado":[],"Sociedade de advogados e advogado empregado":[],"Honorários advocatícios":[],"Incompatibilidades e impedimentos":[],"Infrações, sanções e processo disciplinar":[],"Órgãos e eleições da OAB":[],"Deveres éticos e publicidade":[]},"Filosofia do Direito":{"Teorias da justiça e do direito":[],"Interpretação e hermenêutica jurídica":[]}},"Exatas e Tecnologia":{"Raciocínio lógico":{"Lógica proposicional":["Tabelas-verdade e conectivos","Negação e equivalência"],"Argumentos e silogismos":["Falácias"],"Sequências e padrões":[],"Problemas de lógica e associação":[]},"Matemática":{"Conjuntos":[],"Razão, proporção e porcentagem":[],"Contagem e probabilidade":[],"Equações e funções":[],"Geometria e medidas":[],"Matemática financeira":[],"Médias":[],"Aritmética e operações":[],"Escalas, unidades e grandezas":[],"Gráficos e tabelas":[],"Estatística":[],"Função afim e quadrática":[],"Exponenciais e logaritmos":[],"Trigonometria":[],"Geometria plana":[],"Geometria espacial":[],"Geometria analítica":[],"Progressões":[],"Matrizes e sistemas":[]},"Informática":{"Sistemas operacionais e arquivos":[],"Editores de texto, planilhas e apresentações":["Planilhas eletrônicas"],"Internet, navegadores e correio eletrônico":[],"Redes e computação em nuvem":[],"Segurança da informação":["Malware e golpes digitais","Cópia de segurança"],"Hardware e software":[],"Dados e inteligência artificial":["Power BI"],"Sistemas de processo eletrônico":[]}},"Administração e Sociedade":{"Administração pública":{"Modelos de administração pública":[],"Governança e gestão por resultados":["Planejamento estratégico","Indicadores de desempenho"],"Gestão de pessoas":[],"Gestão de processos e projetos":[],"Políticas públicas":[],"Orçamento público":[],"Comportamento e atendimento no trabalho":[],"Teorias da administração e liderança":[],"Estrutura organizacional":[],"Gestão de riscos":[],"Cerimonial e precedência":[]},"Ética no serviço público":{"Código de ética do servidor":[],"Conflito de interesses e integridade":[],"Assédio e discriminação no trabalho":[],"Ética, moral e filosofia":[]},"Sustentabilidade":{"Desenvolvimento sustentável":["Objetivos de Desenvolvimento Sustentável"],"Gestão ambiental no setor público":["Compras e contratações sustentáveis","Resíduos sólidos"],"Legislação ambiental":[]},"Atualidades":{"Brasil contemporâneo":[],"Mundo contemporâneo":[],"Distrito Federal e entorno":[]},"Segurança institucional":{"Gerenciamento de crises":[],"Proteção de autoridades":[],"Armamento e tiro":[],"Segurança patrimonial e controle de acesso":[],"Prevenção e combate a incêndio":[]}}} || {};
  const FINALIDADES = ["Residência", "Enamed", "Revalida", "Concurso", "Enem", "Faculdade", "Outra"];
  /* bancas conhecidas ({nome com UF: [outros nomes]}); acharBanca encaixa "SES DF", "Einstein" ou o nome sem a UF, ou devolve null */
  const BANCAS = {"Enamed (INEP)":["Enamed"],"Revalida (INEP)":["Revalida"],"ENARE":[],"ENEM (INEP)":["Enem"],"ENADE (INEP)":["Enade"],"OAB (FGV)":["OAB","Exame de Ordem"],"AC – UFAC":[],"AL – PSU":["PSU AL"],"AL – SCMM":["Santa Casa de Maceió"],"AL – UFAL":[],"AM – CERMAM":[],"AM – UFAM":[],"AM – UEA":[],"AP – UNIFAP":[],"BA – SUS Bahia":["SUS BA"],"BA – UFBA":[],"BA – UNEB":[],"BA – Bahiana":["Escola Bahiana de Medicina"],"CE – SURCE":[],"CE – UFC":[],"CE – UECE":[],"DF – SES-DF":["SES DF"],"DF – UnB":["Universidade de Brasília"],"DF – ESCS":[],"DF – UCB":["Universidade Católica de Brasília"],"RS – TJRS (FGV)":["TJRS","TJ-RS","Tribunal de Justiça do Rio Grande do Sul"],"DF – TJDFT (FGV)":["TJDFT","Tribunal de Justiça do Distrito Federal e dos Territórios"],"CE – TJCE (FCC)":["TJCE","TJ-CE","Tribunal de Justiça do Ceará"],"CNU (FGV)":["CNU","CPNU","Concurso Nacional Unificado","Concurso Público Nacional Unificado"],"ENAM (FGV)":["ENAM","Exame Nacional da Magistratura"],"DF – STJ (Cebraspe)":["STJ","Superior Tribunal de Justiça"],"DF – TSE (Cebraspe)":["TSE","Justiça Eleitoral"],"DF – MPU (FGV)":["MPU","Ministério Público da União"],"DF – Câmara dos Deputados (FGV)":["Câmara dos Deputados"],"DF – TRF1 (FGV)":["TRF1","Tribunal Regional Federal da 1ª Região"],"RJ – TJRJ (FGV)":["TJRJ","TJ-RJ","Tribunal de Justiça do Rio de Janeiro"],"AM – ALEAM (FGV)":["ALEAM","Assembleia Legislativa do Amazonas"],"MS – TJMS (FGV)":["TJMS","TJ-MS","Tribunal de Justiça de Mato Grosso do Sul"],"MS – TRT-24 (FGV)":["TRT-24","TRT24","Tribunal Regional do Trabalho da 24ª Região"],"SE – TJSE (FGV)":["TJSE","TJ-SE","Tribunal de Justiça de Sergipe"],"DF – TST (Cebraspe)":["TST","Tribunal Superior do Trabalho"],"DF – Rede SARAH":["SARAH","Rede SARAH de Hospitais de Reabilitação"],"Nacional – EBSERH (FGV)":["EBSERH","HU Brasil"],"DF – CRM-DF (Ibest)":["CRM-DF","Conselho Regional de Medicina do Distrito Federal"],"Nacional – Perícia Médica Federal (Cebraspe)":["Perícia Médica Federal","PMF","Perito Médico INSS"],"MG – TRF6 (Cebraspe)":["TRF6","Tribunal Regional Federal da 6ª Região"],"ES – HEJSN":[],"ES – HEVV":[],"ES – Hospital Santa Rita de Cássia":[],"ES – UFES":[],"ES – UNESC":[],"ES – EMESCAM":[],"GO – PSU GO":[],"GO – SES GO":[],"GO – UFG":[],"GO – PUC Goiás":["PUC GO"],"MA – UFMA":[],"MG – IPSEMG":[],"MG – PSU MG":[],"MG – SCMBH":["Santa Casa BH"],"MG – UFMG":[],"MG – UFU":[],"MG – UFJF":[],"MG – UFTM":[],"MS – UFMS":[],"MT – UFMT":[],"PA – UEPA Belém":["UEPA"],"PA – UFPA":[],"PB – FAMENE":[],"PB – UFPB":[],"PB – UFCG":[],"PE – SES PE":[],"PE – UPE":[],"PE – UFPE":[],"PE – IMIP":[],"PI – UFPI":[],"PR – AMP":[],"PR – SMS":["SMS Curitiba"],"PR – UEL":[],"PR – UFPR":[],"PR – UEM":[],"PR – PUC PR":[],"RJ – HNMD":[],"RJ – Instituto Dor de Pesquisa e Ensino":["IDOR"],"RJ – SES RJ":[],"RJ – SMS RJ":[],"RJ – UFRJ":[],"RJ – UERJ":[],"RJ – UFF":[],"RJ – UNIRIO":[],"RN – UFRN":[],"RO – UNIR":[],"RR – UFRR":[],"RS – AMRIGS":[],"RS – UFCSPA":[],"RS – UFRGS":[],"RS – HCPA":[],"RS – PUCRS":["PUC RS"],"RS – UFSM":[],"RS – UFPel":[],"SC – SMS":[],"SC – UFSC":[],"SC – ACM":[],"SE – UFS":[],"SP – CMC":[],"SP – FMJ":[],"SP – Faculdade São Leopoldo Mandic":["São Leopoldo Mandic"],"SP – Faculdade de Medicina do ABC":["FMABC"],"SP – Famema":[],"SP – FAMERP":[],"SP – Guarujá":[],"SP – HASP":[],"SP – HIAE":["Einstein","Hospital Israelita Albert Einstein"],"SP – HIS":[],"SP – HOS":[],"SP – HPEV":[],"SP – HRAC USP":[],"SP – IAMSPE":[],"SP – Instituto de Cardiologia do Estado de São Paulo":[],"SP – PUC Sorocaba":[],"SP – SCML":[],"SP – SCMRP":[],"SP – SUS SP":[],"SP – UNAERP":[],"SP – USP-SP":["USP","USP SP"],"SP – USP-RP":["USP RP","USP Ribeirão Preto"],"SP – UNICAMP":[],"SP – UNIFESP":["Escola Paulista de Medicina"],"SP – UNESP":[],"SP – Santa Casa SP":["Santa Casa de São Paulo"],"SP – Hospital Sírio-Libanês":["Sírio-Libanês"],"TO – Centro Universitário UNIRG":["UNIRG"],"TO – UFT":[]} || {};
  let idxBan = null;
  function acharBanca(txt){
    const k = t => semAc(t).replace(/[–—-]/g, " ").replace(/\s+/g, " ").trim();
    if (!idxBan){
      idxBan = new Map(); const curto = new Map();
      for (const [n, ap] of Object.entries(BANCAS)){
        for (const x of [n, ...ap]) idxBan.set(k(x), n);
        const s = k(n.replace(/^[A-Z]{2} – /, "")); curto.set(s, curto.has(s) ? null : n);   /* o mesmo nome em dois estados não decide */
      }
      for (const [s, n] of curto) if (n && !idxBan.has(s)) idxBan.set(s, n);
    }
    return idxBan.get(k(txt)) || null;
  }
  /* caminhos da árvore como texto ("Especialidade › Tema › Subtema") e busca por nome, sem acento nem maiúscula */
  const semAc = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  let idxAss = null;
  function indiceAssuntos(){
    if (idxAss) return idxAss;
    const nome = new Map(), todos = [];
    const pos = (k, c) => { k = semAc(k); if (!nome.has(k)) nome.set(k, c); };
    for (const [ar, E] of Object.entries(ASSUNTOS)) if (ar !== "_leia" && E && typeof E === "object") for (const [es, Tm] of Object.entries(E)) for (const [te, sts] of Object.entries(Tm || {})){
      const c = [ar, es, te]; todos.push(c); pos(te, c); pos(es + " › " + te, c);
      for (const st of (Array.isArray(sts) ? sts : [])){ const c2 = [ar, es, te, st]; todos.push(c2); pos(st, c2); pos(te + " › " + st, c2); pos(es + " › " + te + " › " + st, c2); }
    }
    return idxAss = {nome, todos};
  }
  const textoCaminho = c => c.slice(1).join(" › ");
  /* "Cardiologia › Insuficiência cardíaca", "Insuficiência cardíaca" ou só o subtema → [área, especialidade, tema, subtema?] da árvore, ou null */
  function acharCaminho(txt){
    const t = String(txt || "").split(/\s*[›>|]\s*/).map(x => x.trim()).filter(Boolean); if (!t.length) return null;
    const {nome} = indiceAssuntos();
    if (AREAS[t[0]]) t.shift();
    for (let k = 0; k < t.length; k++){ const c = nome.get(semAc(t.slice(k).join(" › "))); if (c) return c.slice(); }
    return nome.get(semAc(t[t.length - 1])) ? nome.get(semAc(t[t.length - 1])).slice() : null;
  }
  function deSimples(S){
    const L = "ABCDEFGH", h = t => String(t ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
    const rico = !!S.modoProva, est = t => rico ? h(t).replace(/\*\*(\S(?:[^*]*\S)?)\*\*/g, "<b>$1</b>").replace(/(^|[^*\w])\*(\S(?:[^*\n]*\S)?)\*(?![*\w])/g, "$1<i>$2</i>") : h(t);
    const tabela = p => { const L = p.split("\n").map(l => l.trim()); if (!rico || L.length < 2 || !L.every(l => /^\|.*\|$/.test(l))) return "";
      const linhas = L.filter(l => !/^\|[\s|:-]+\|$/.test(l)).map(l => l.slice(1, -1).split("|").map(c => est(c.trim())));
      return "<div class='tbl'><table><thead><tr>" + linhas[0].map(c => "<th>" + c + "</th>").join("") + "</tr></thead><tbody>" + linhas.slice(1).map(r => "<tr>" + r.map(c => "<td>" + c + "</td>").join("") + "</tr>").join("") + "</tbody></table></div>"; };
    const par = t => String(t ?? "").trim() ? String(t).trim().split(/\n\s*\n/).map(p => tabela(p.trim()) || "<p>" + est(p.trim()).replace(/\n/g, "<br>") + "</p>").join("") : "";
    const okImg = imgOk;
    const imgTag = s => `<img src="${h(s)}" alt="Imagem da alternativa" style="max-width:100%;height:auto;border-radius:6px">`;
    const lista = v => (Array.isArray(v) ? v : String(v ?? "").split("\n")).map(x => String(x ?? "").trim()).filter(Boolean);
    const titulo = String(S.titulo || "").trim();
    if (!titulo) throw new Error("falta o título");
    if (!Array.isArray(S.questoes) || !S.questoes.length) throw new Error("não há questões");
    const usados = new Set();
    const questoes = S.questoes.map((q, i) => {
      const n = i + 1;
      if (!q || !String(q.enunciado || "").trim()) throw new Error(`questão ${n} sem enunciado`);
      let id = typeof q.id === "string" && /^[\w-]{1,40}$/.test(q.id) ? q.id : "q" + n;
      while (usados.has(id)) id += "x";
      usados.add(id);
      const bloco = h(String(q.tema || "").trim().slice(0, 60)) || "Geral";
      let alts = Array.isArray(q.alternativas) ? q.alternativas : q.alternativas && typeof q.alternativas === "object" ? Object.keys(q.alternativas).sort().map(k => q.alternativas[k]) : [];
      alts = alts.map(a => a && typeof a === "object" ? {texto: String(a.texto ?? "").trim(), imagem: okImg(String(a.imagem || "")) ? String(a.imagem) : ""} : {texto: String(a ?? "").trim(), imagem: ""})
        .filter(a => a.texto || a.imagem);
      const dif = ["facil", "media", "dificil"].includes(q.dificuldade) ? q.dificuldade : "media";
      const passos = lista(q.passos).slice(0, 12);
      const resolucao = (passos.length ? "<ol class='passos'>" + passos.map(p => { const m = p.match(/^([^:]{1,40}):\s+(.+)$/); return "<li>" + (m ? "<b>" + h(m[1]) + ":</b> " + h(m[2]) : h(p)) + "</li>"; }).join("") + "</ol>" : "");
      let item;
      if (alts.length){
        if (alts.length < 2) throw new Error(`questão ${n} com uma alternativa só`);
        if (alts.length > L.length) throw new Error(`questão ${n} com alternativas demais`);
        let c = String(q.correta ?? "").trim().toUpperCase();
        if (/^\d+$/.test(c)) c = L[+c - 1] || "";
        if (!c || L.indexOf(c) < 0 || L.indexOf(c) >= alts.length) throw new Error(`questão ${n} sem gabarito`);
        const cs = Array.isArray(q.comentarios) ? q.comentarios : q.comentarios && typeof q.comentarios === "object" ? alts.map((_, j) => q.comentarios[L[j]]) : [];
        item = {id: id + "-a", rotulo: "", pontos: 1, tipo: "objetiva", dificuldade: dif,
          tema: bloco, ideia: "", enunciado: "", alternativas: alts.map((a, j) => ({id: L[j], texto: est(a.texto) + (a.imagem ? (a.texto ? "<br>" : "") + imgTag(a.imagem) : ""), comentario: h(cs[j] || "")})), correta: c, resposta: resolucao + par(q.comentario)};
      } else {
        if (!String(q.resposta || "").trim()) throw new Error(`questão ${n} sem alternativas nem resposta`);
        item = {id: id + "-a", rotulo: "", pontos: 1, tipo: "discursiva", dificuldade: dif,
          tema: bloco, ideia: "", enunciado: "", resposta: resolucao + par(q.resposta), pontosChave: []};
      }
      /* assunto: pela árvore quando o nome bate ("Especialidade › Tema › Subtema", só o tema ou só o subtema); se não, fica como veio */
      const cam = acharCaminho([q.subarea, q.assunto, q.subtema].filter(x => String(x || "").trim()).join(" › "));
      let area = AREAS[q.area] ? q.area : "", etiq;
      if (cam && (!area || cam[0] === area)){ area = cam[0]; etiq = cam.slice(1); }
      else { const sub = String(q.subarea || "").trim().slice(0, 60), ass = String(q.assunto || "").trim().slice(0, 60);
        etiq = [area && AREAS[area].includes(sub) ? sub : (area ? "" : sub), ass, String(q.subtema || "").trim().slice(0, 60)].filter(Boolean); }
      const outros = lista(q.outros).map(acharCaminho).filter(Boolean).filter(c => c.join("|") !== [area, ...etiq].join("|")).slice(0, 2);
      const Q = {id, numero: rico && Number.isInteger(+q.numero) && +q.numero > 0 && +q.numero < 1000 ? +q.numero : n, pontos: 1, bloco, tema: bloco, ...(area ? {area} : {}), etiquetas: etiq.length ? etiq : [bloco], ...(outros.length ? {caminhos: outros} : {}), enunciado: par(q.enunciado),
        fontes: lista(q.fontes).slice(0, 10).map(h), itens: [item]};
      if (q.anulada) Q.anulada = q.anulada === "excluida" ? "excluida" : "anulada";
      const sg = {}; (q.siglas && typeof q.siglas === "object" && !Array.isArray(q.siglas) ? Object.entries(q.siglas) : lista(q.siglas).map(l => { const m = l.match(/^(.+?)\s*[:=]\s*(.+)$/) || l.match(/^(\S+)\s+[–-]\s+(.+)$/); return m ? [m[1], m[2]] : []; }))
        .forEach(([k, v]) => { k = String(k || "").trim(); v = String(v || "").trim(); if (k && v && k.length <= 20) sg[h(k)] = h(v); });
      if (Object.keys(sg).length) Q.siglas = sg;
      const vid = lista(q.video).filter(u => /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//.test(u)).slice(0, 3);
      if (vid.length) Q.video = vid.length > 1 ? vid : vid[0];
      /* uma imagem ou várias (imagens: [...]); várias vão empilhadas na mesma figura */
      const imgs = (Array.isArray(q.imagens) ? q.imagens : [q.imagem]).map(s => String(s || "")).filter(okImg).slice(0, 6);
      if (imgs.length === 1) Q.figura = {legenda: "", nota: "", img: h(imgs[0]), alt: "Imagem da questão"};
      else if (imgs.length > 1) Q.figura = {legenda: "", nota: "", svg: '<div style="display:grid;gap:10px">' + imgs.map((s, k) => `<img src="${h(s)}" alt="Imagem ${k + 1} da questão">`).join("") + "</div>"};
      return Q;
    });
    const ids = questoes.map(q => q.id), sorteio = ids.slice();
    for (let i = sorteio.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [sorteio[i], sorteio[j]] = [sorteio[j], sorteio[i]]; }
    const id = typeof S.id === "string" && /^aut-[\w-]{3,40}$/.test(S.id) ? S.id : "aut-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    /* parte à escolha: {nome, opcoes: ["Inglês", "Espanhol"]}, com os temas como estão nas questões */
    const esc = S.escolha && typeof S.escolha === "object" ? {nome: String(S.escolha.nome || "").trim().slice(0, 40), opcoes: [...new Set(lista(S.escolha.opcoes).map(b => h(b.slice(0, 60))))].filter(b => questoes.some(q => q.bloco === b)).slice(0, 6)} : null;
    const em = /^\d{4}-\d{2}-\d{2}$/.test(String(S.definitivoEm || "")) ? String(S.definitivoEm) : "";
    return {id, ...(S.preliminar === true ? {pendente: {gabarito: "preliminar", ...(em ? {em} : {})}} : {}), ...(esc && esc.opcoes.length > 1 ? {escolha: esc} : {}), titulo: titulo.slice(0, 100), descricao: String(S.descricao || "").trim().slice(0, 300), origem: S.feitaComIA ? "Feita com IA" : S.provaAntiga ? "Prova antiga" : "Autorais",
      ...(String(S.semestre || "").trim() ? {semestre: String(S.semestre).trim().slice(0, 20)} : {}),
      ...(String(S.banca || "").trim() ? {banca: acharBanca(S.banca) || String(S.banca).trim().slice(0, 60)} : {}), ...(/^\d{4}$/.test(String(S.ano || "").trim()) ? {ano: +S.ano} : {}),
      ...(FINALIDADES.includes(S.finalidade) ? {finalidade: S.finalidade} : {}),
      ...(rico && MODELOS.includes(S.modelo) ? {modelo: S.modelo} : {}), ...(rico && +S.tempo >= 10 && +S.tempo <= 720 ? {tempo: Math.round(+S.tempo)} : {}),
      ...(okImg(String(S.capa || "")) && String(S.capa).length <= 700000 ? {capa: String(S.capa)} : {}),
      /* folha de consulta do caderno: {titulo, texto (com tabelas), imagem ou imagens} */
      ...(rico && S.anexo && typeof S.anexo === "object" ? (x => { const im = (Array.isArray(x.imagens) ? x.imagens : [x.imagem]).map(s => String(s || "")).filter(okImg).slice(0, 4);
        const html = par(String(x.texto || "").slice(0, 30000)).replace(/<p><b>([^<]+)<\/b><\/p>/g, "<h4>$1</h4>") + im.map(s => `<img src="${h(s)}" alt="">`).join("");
        return html ? {anexo: {titulo: String(x.titulo || "").trim().slice(0, 80) || "Anexo", html}} : {}; })(S.anexo) : {}),
      disciplina: {nome: String(S.disciplina || "").trim().slice(0, 40) || "Autoral", icone: "caneta", cor: "#26705b"}, ordem: "original", sorteio, icones: {}, questoes};
  }

  /* ---------- resultados, ocultas e recentes ---------- */
  const itensDe = P => P.questoes.flatMap(q => q.itens.map(i => i.id));
  function progresso(id, itens){
    const S = lsLer("qi:" + id, {}) || {};
    let feitos = 0, pontos = 0, validos = 0;   /* "anulada": questão anulada pela banca; conta como feita, fora do percentual */
    for (const i of itens){
      const st = S[i] && (S[i].p1 || S[i].status);   /* p1: 1ª resposta guardada ao refazer (motor v5.23) */
      if (st){ feitos++; if (st !== "anulada"){ validos++; pontos += st === "certa" ? 1 : st === "parcial" ? .5 : 0; } }
    }
    return {feitos, total: itens.length, acerto: validos ? pontos / validos : null};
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
  /* Minha lista: as listas publicadas que a pessoa adicionou (Explorar → "+ Minha lista"). Sincroniza (grupo "_minhas").
     {id: hora em que entrou, ou 0 se saiu}: sair grava 0 em vez de apagar, para a sincronização saber que saiu.
     Primeira vez (sem a chave): entram as publicadas que não estavam ocultas, para ninguém perder o que já tinha. */
  const LS_MINHAS = "qi:_minhas";
  const minhas = {
    existe: () => { try { return localStorage.getItem(LS_MINHAS) !== null; } catch(e){ return false; } },
    ler: () => { const o = lsLer(LS_MINHAS, {}); return o && typeof o === "object" ? o : {}; },
    tem: id => !!+minhas.ler()[id],
    ids: () => Object.entries(minhas.ler()).filter(([, t]) => +t).map(([id]) => id),
    por: id => { const o = minhas.ler(); o[id] = Date.now(); lsGravar(LS_MINHAS, o); ocultas.mostrar(id); },
    tirar: id => { const o = minhas.ler(); if (id in o){ o[id] = 0; lsGravar(LS_MINHAS, o); } },
    iniciar(publicadas){
      if (minhas.existe() || !publicadas.length) return;
      const oc = new Set(ocultas.lista()), o = {}, t = Date.now();
      publicadas.forEach((e, i) => { if (!oc.has(e.id)) o[e.id] = t - i; });
      lsGravar(LS_MINHAS, o);
    }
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
      for (const k in o) if (k.startsWith("p:") && o[k] && o[k].nome) m.set(k.slice(2), {id: k.slice(2), nome: String(o[k].nome), pai: o[k].pai || null, cor: o[k].cor || ""});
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
    corPasta: (id, cor) => org.mudar(o => { if (o["p:" + id]){ const p = Object.assign({}, o["p:" + id]); if (cor) p.cor = cor; else delete p.cor; o["p:" + id] = p; } }),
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
    esquecerProva: id => org.mudar(o => { delete o["o:" + id]; delete o["n:" + id]; delete o["e:" + id]; delete o["l:" + id]; })
  };

  /* ---------- dados que ainda vão sair (2026-12-25): gabarito definitivo, microdados ----------
     PROVA.pendente = {gabarito: "preliminar" | "nao-oficial", microdados: true, em: "AAAA-MM-DD" (quando sai, se já se sabe)}. Quem é dono da
     lista é lembrado no Início: da véspera da data em diante, a cada 3 dias; sem data, a cada 7 dias (gabarito) ou 15 (microdados).
     "Depois" grava a próxima vez em "l:<prova>" (qi:_org, sincronizada). Sai sozinho quando a lista deixa de ter o campo. */
  const DIA_L = 864e5;
  const pendente = {
    cada: x => (x.em ? 3 : x.gabarito ? 7 : 15) * DIA_L,
    vence(e){ const x = e.pendente, l = +org.ler()["l:" + e.id] || 0, em = x.em ? new Date(x.em + "T00:00:00").getTime() - DIA_L || 0 : 0;
      return Math.max(l, em || (e.importadaEm ? +e.importadaEm + pendente.cada(x) : 0)) <= Date.now(); },
    depois: e => org.mudar(o => { o["l:" + e.id] = Date.now() + pendente.cada(e.pendente); }),
    texto: x => x.gabarito === "nao-oficial" ? "Gabarito não oficial" : x.gabarito ? "Gabarito preliminar" : x.microdados ? "Faltam os microdados" : ""
  };

  /* ---------- prova em que se escolhe uma parte (2026-12-25): língua estrangeira do Enem, matéria optativa de vestibular ----------
     PROVA.escolha = {nome, opcoes: [blocos]}: a pessoa faz um dos blocos e os outros não aparecem. A opção fica em "e:<prova>" (qi:_org,
     sincronizada). No catálogo: escolha = {nome, ops: [[bloco, [questões]]]}. As respostas de outra opção continuam guardadas. */
  const escolha = {
    ops(P){
      const x = P && P.escolha; if (!x || !Array.isArray(x.opcoes)) return null;
      const ops = [...new Set(x.opcoes.map(String))].map(b => [b, P.questoes.filter(q => q.bloco === b).map(q => q.id)]).filter(o => o[1].length);
      return ops.length > 1 ? {nome: String(x.nome || ""), ops} : null;
    },
    /* a opção da pessoa; sem escolha gravada, vale a única em que ela já respondeu (quem começou antes de existir a escolha) */
    ler(id, E, itensDaQ){
      if (!E) return ""; const v = org.ler()["e:" + id]; if (E.ops.some(o => o[0] === v)) return v;
      const S = lsLer("qi:" + id, {}) || {}, com = E.ops.filter(o => o[1].some(q => (itensDaQ(q) || []).some(i => S[i] && S[i].status)));
      return com.length === 1 ? com[0][0] : "";
    },
    gravar: (id, op) => org.mudar(o => { o["e:" + id] = op; }),
    /* entrada do catálogo: quantidade, itens e temas só do que a pessoa vai fazer */
    ver(e){
      if (!e.escolha) return ""; const b = e._b ||= {itens: e.itens, blocos: e.blocos}, M = new Map(e.qs.map(q => [q[0], q[1]]));
      const op = escolha.ler(e.id, e.escolha, q => M.get(q)), O = e.escolha.ops, fora = new Set(O.filter(o => o[0] !== op).flatMap(o => o[1]));
      const todas = new Set(O.flatMap(o => o[1])), uma = (O.find(o => o[0] === op) || O[0])[1].length;
      e.n = e.qs.length - todas.size + uma;
      if (!op){ e.itens = b.itens; e.blocos = [[e.escolha.nome || O.map(o => o[0]).join(" / "), uma], ...(b.blocos || []).filter(x => !O.some(o => o[0] === x[0]))]; return ""; }
      const sai = new Set([...fora].flatMap(q => M.get(q) || [])); e.itens = b.itens.filter(i => !sai.has(i));
      e.blocos = (b.blocos || []).filter(x => x[0] === op || !O.some(o => o[0] === x[0])); return op;
    },
    aplicar(P, op){
      const E = escolha.ops(P); if (!E || !E.ops.some(o => o[0] === op)) return P;
      const fora = new Set(E.ops.filter(o => o[0] !== op).flatMap(o => o[1]));
      P.questoes = P.questoes.filter(q => !fora.has(q.id)); if (Array.isArray(P.sorteio)) P.sorteio = P.sorteio.filter(q => !fora.has(q)); return P;
    }
  };

  /* ---------- prova inteira (importada neste aparelho ou publicada, destrancada) ---------- */
  let catP = null;
  const catalogoCache = chave => catP ||= catalogo(chave).catch(e => { catP = null; throw e; });
  async function provaInteira(id, chave){
    const imp = await importadas.ler(id);
    if (imp) return imp.prova;
    if (!chave) return null;
    const e = (await catalogoCache(chave)).find(x => x.id === id);
    return e ? JSON.parse(await lerBin(e.arquivo, chave)) : null;
  }
  /* questões e itens de uma prova: [[idDaQuestão, [ids dos itens]], …] */
  const blocosDe = P => { const r = []; for (const q of P.questoes){ const b = q.bloco || ""; const x = r.find(y => y[0] === b); if (x) x[1]++; else if (b) r.push([b, 1]); } return r; };
  const qsDe = P => P.questoes.map(q => { const r = [q.id, q.itens.map(i => i.id), q.banca || 0, q.area || 0, q.etiquetas && q.etiquetas.length ? q.etiquetas : 0, ({facil: "f", media: "m", dificil: "d"})[(q.itens[0] || {}).dificuldade] || 0, q.caminhos && q.caminhos.length ? q.caminhos : 0, q.anulada ? 1 : 0, q.ano || 0]; while (r.length > 2 && !r[r.length - 1]) r.pop(); return r; });

  /* ---------- questões repetidas (2026-12-26) ----------
     A mesma questão em listas diferentes conta como uma só na revisão, nos treinos e nos mosaicos. Igual = mesmas palavras no enunciado e nas
     alternativas (sem acento, pontuação, maiúscula, fonte entre parênteses nem ordem das alternativas). Parecida não é igual.
     IGUAIS (do publicar.js) = [["prova|questão", …], …] das provas do site; listas do aparelho entram por vincular(), que compara a marca de cada
     questão (48 bits do texto) com marcas.json e guarda os pares em qi-site:gemeas. O texto entre as marcas abaixo é lido por ferramentas/iguais.js. */
  /*<igual>*/
  const igLimpa = h => String(h || "").replace(/<img[^>]*>/gi, " ").replace(/<\/?(sub|sup|b|i|u|em|strong|span|small)\b[^>]*>/gi, "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\([^()]*(\b20\d\d\b|repetida|modelo \d)[^()]*\)/gi, " ").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/(\d)[.,](\d)/g, "$1p$2").replace(/[^a-z0-9<>]+/g, " ").trim();
  /* texto da questão para comparar; vazio = curta demais para decidir (com figura, o texto precisa ser maior: "Veja a imagem" repete muito) */
  const igTexto = q => { const fig = !!(q.figura && (q.figura.img || q.figura.svg)) || /<img/i.test(q.enunciado || ""), it = (q.itens || []).map(i => igLimpa(i.pergunta || i.enunciado) + "#" + (i.alternativas || []).map(a => igLimpa(a.texto) + (/<img/i.test(a.texto || "") ? "@" : "")).sort().join("|"));
    const t = igLimpa(q.enunciado) + "#" + it.join("#"); return t.length < (fig ? 220 : 60) || /@/.test(t) ? "" : t + (fig ? "#f" : ""); };
  /* "" ou 8 letras: dois FNV-1a de 32 bits, com 24 bits de cada um */
  const igMarca = q => { const t = igTexto(q); if (!t) return ""; let a = 0x811c9dc5, b = 0x1234567; for (let i = 0; i < t.length; i++){ const c = t.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ (c + i % 7), 0x01000193); }
    const L = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"; let r = ""; for (const x of [(a ^ a >>> 15) >>> 0, (b ^ b >>> 13) >>> 0]) for (let k = 0; k < 4; k++) r += L[x >>> k * 6 & 63]; return r; };
  /*</igual>*/
  const IGUAIS = [["camara-2023-cardiologia|m1","camara-2023-medico|m1"],["camara-2023-cardiologia|m2","camara-2023-medico|m2"],["camara-2023-cardiologia|m3","camara-2023-medico|m3"],["camara-2023-cardiologia|m4","camara-2023-medico|m4"],["camara-2023-cardiologia|m5","camara-2023-medico|m5"],["camara-2023-cardiologia|m6","camara-2023-medico|m6"],["camara-2023-cardiologia|m7","camara-2023-medico|m7"],["camara-2023-cardiologia|m8","camara-2023-medico|m8"],["camara-2023-cardiologia|m9","camara-2023-medico|m9"],["camara-2023-cardiologia|m10","camara-2023-medico|m10"],["camara-2023-cardiologia|m11","camara-2023-medico|m11"],["camara-2023-cardiologia|m12","camara-2023-medico|m12"],["camara-2023-cardiologia|m13","camara-2023-medico|m13"],["camara-2023-cardiologia|m14","camara-2023-medico|m14"],["camara-2023-cardiologia|m15","camara-2023-medico|m15"],["camara-2023-cardiologia|m16","camara-2023-medico|m16"],["camara-2023-cardiologia|m17","camara-2023-medico|m17"],["camara-2023-cardiologia|m18","camara-2023-medico|m18"],["camara-2023-cardiologia|m19","camara-2023-medico|m19"],["camara-2023-cardiologia|m20","camara-2023-medico|m20"],["camara-2023-cardiologia|m21","camara-2023-medico|m21"],["camara-2023-cardiologia|m22","camara-2023-medico|m22"],["camara-2023-cardiologia|m23","camara-2023-medico|m23"],["camara-2023-cardiologia|m24","camara-2023-medico|m24"],["camara-2023-cardiologia|m25","camara-2023-medico|m25"],["camara-2023-cardiologia|m26","camara-2023-medico|m26"],["camara-2023-cardiologia|m27","camara-2023-medico|m27"],["camara-2023-cardiologia|m28","camara-2023-medico|m28"],["camara-2023-cardiologia|m29","camara-2023-medico|m29"],["camara-2023-cardiologia|m30","camara-2023-medico|m30"],["camara-2023-cardiologia|m31","camara-2023-medico|m31"],["camara-2023-cardiologia|m32","camara-2023-medico|m32"],["camara-2023-cardiologia|m33","camara-2023-medico|m33"],["camara-2023-cardiologia|m34","camara-2023-medico|m34"],["camara-2023-cardiologia|m35","camara-2023-medico|m35"],["camara-2023-cardiologia|m36","camara-2023-medico|m36"],["camara-2023-cardiologia|m37","camara-2023-medico|m37"],["camara-2023-cardiologia|m38","camara-2023-medico|m38"],["camara-2023-cardiologia|m39","camara-2023-medico|m39"],["camara-2023-cardiologia|m40","camara-2023-medico|m40"],["camara-2023-cardiologia|m41","camara-2023-medico|m41"],["camara-2023-cardiologia|m42","camara-2023-medico|m42"],["camara-2023-cardiologia|m43","camara-2023-medico|m43"],["camara-2023-cardiologia|m44","camara-2023-medico|m44"],["camara-2023-cardiologia|m45","camara-2023-medico|m45"],["camara-2023-cardiologia|m46","camara-2023-medico|m46"],["camara-2023-cardiologia|m47","camara-2023-medico|m47"],["camara-2023-cardiologia|m48","camara-2023-medico|m48"],["camara-2023-cardiologia|m49","camara-2023-medico|m49"],["camara-2023-cardiologia|m50","camara-2023-medico|m50"],["camara-2023-cardiologia|m51","camara-2023-medico|m51"],["camara-2023-cardiologia|m52","camara-2023-medico|m52"],["camara-2023-cardiologia|m53","camara-2023-medico|m53"],["camara-2023-cardiologia|m54","camara-2023-medico|m54"],["camara-2023-cardiologia|m55","camara-2023-medico|m55"],["camara-2023-cardiologia|m56","camara-2023-medico|m56"],["camara-2023-cardiologia|m57","camara-2023-medico|m57"],["camara-2023-cardiologia|m58","camara-2023-medico|m58"],["camara-2023-cardiologia|m59","camara-2023-medico|m59"],["camara-2023-cardiologia|m60","camara-2023-medico|m60"],["cnu-2025-bloco-1|q1","cnu-2025-bloco-5|q1","cnu-2025-bloco-7|q1"],["cnu-2025-bloco-1|q2","cnu-2025-bloco-5|q2","cnu-2025-bloco-7|q2"],["cnu-2025-bloco-1|q3","cnu-2025-bloco-5|q3","cnu-2025-bloco-7|q3"],["cnu-2025-bloco-1|q4","cnu-2025-bloco-5|q4","cnu-2025-bloco-7|q4"],["cnu-2025-bloco-1|q5","cnu-2025-bloco-5|q5","cnu-2025-bloco-7|q5"],["cnu-2025-bloco-1|q6","cnu-2025-bloco-5|q6","cnu-2025-bloco-7|q6"],["cnu-2025-bloco-1|q7","cnu-2025-bloco-5|q7","cnu-2025-bloco-7|q7"],["cnu-2025-bloco-1|q8","cnu-2025-bloco-5|q8","cnu-2025-bloco-7|q8"],["cnu-2025-bloco-1|q9","cnu-2025-bloco-5|q9","cnu-2025-bloco-7|q9"],["cnu-2025-bloco-1|q10","cnu-2025-bloco-5|q10","cnu-2025-bloco-7|q10"],["cnu-2025-bloco-1|q11","cnu-2025-bloco-5|q11","cnu-2025-bloco-7|q11"],["cnu-2025-bloco-1|q12","cnu-2025-bloco-5|q12","cnu-2025-bloco-7|q12"],["cnu-2025-bloco-1|q13","cnu-2025-bloco-5|q13","cnu-2025-bloco-7|q13"],["cnu-2025-bloco-1|q14","cnu-2025-bloco-5|q14","cnu-2025-bloco-7|q14"],["cnu-2025-bloco-1|q15","cnu-2025-bloco-5|q15","cnu-2025-bloco-7|q15"],["cnu-2025-bloco-1|q16","cnu-2025-bloco-5|q16","cnu-2025-bloco-7|q16"],["cnu-2025-bloco-1|q17","cnu-2025-bloco-5|q17","cnu-2025-bloco-7|q17"],["cnu-2025-bloco-1|q18","cnu-2025-bloco-5|q18","cnu-2025-bloco-7|q18"],["cnu-2025-bloco-1|q19","cnu-2025-bloco-5|q19","cnu-2025-bloco-7|q19"],["cnu-2025-bloco-1|q20","cnu-2025-bloco-5|q20","cnu-2025-bloco-7|q20"],["cnu-2025-bloco-1|q21","cnu-2025-bloco-5|q21","cnu-2025-bloco-7|q21"],["cnu-2025-bloco-1|q22","cnu-2025-bloco-5|q22","cnu-2025-bloco-7|q22"],["cnu-2025-bloco-1|q23","cnu-2025-bloco-5|q23","cnu-2025-bloco-7|q23"],["cnu-2025-bloco-1|q24","cnu-2025-bloco-5|q24","cnu-2025-bloco-7|q24"],["cnu-2025-bloco-1|q25","cnu-2025-bloco-5|q25","cnu-2025-bloco-7|q25"],["cnu-2025-bloco-1|q26","cnu-2025-bloco-5|q26","cnu-2025-bloco-7|q26"],["cnu-2025-bloco-1|q27","cnu-2025-bloco-5|q27","cnu-2025-bloco-7|q27"],["cnu-2025-bloco-1|q28","cnu-2025-bloco-5|q28","cnu-2025-bloco-7|q28"],["cnu-2025-bloco-1|q29","cnu-2025-bloco-5|q29","cnu-2025-bloco-7|q29"],["cnu-2025-bloco-1|q30","cnu-2025-bloco-5|q30","cnu-2025-bloco-7|q30"],["enamed-2026|q91","residencia-psicologia-medica-vi-v1|q85"],["p1-cm2-saude-adulto-ii-banco-v1|q71","p2-cm2-saude-adulto-ii-antigas-v1|a11"],["p1-cm2-saude-adulto-ii-banco-v1|q72","p2-cm2-saude-adulto-ii-antigas-v1|a12"],["p1-cm2-saude-adulto-ii-banco-v1|q73","p2-cm2-saude-adulto-ii-antigas-v1|a13"],["p1-cm2-saude-adulto-ii-banco-v1|q74","p2-cm2-saude-adulto-ii-antigas-v1|a14"],["p1-cm2-saude-adulto-ii-banco-v1|q75","p2-cm2-saude-adulto-ii-antigas-v1|a15"],["p1-cm2-saude-adulto-ii-banco-v1|q76","p2-cm2-saude-adulto-ii-antigas-v1|a16"],["p1-cm2-saude-adulto-ii-banco-v1|q77","p2-cm2-saude-adulto-ii-antigas-v1|a17"],["stj-2024-inspetor|q1","stj-2024-medico|q1"],["stj-2024-inspetor|q2","stj-2024-medico|q2"],["stj-2024-inspetor|q3","stj-2024-medico|q3"],["stj-2024-inspetor|q4","stj-2024-medico|q4"],["stj-2024-inspetor|q5","stj-2024-medico|q5"],["stj-2024-inspetor|q6","stj-2024-medico|q6"],["stj-2024-inspetor|q7","stj-2024-medico|q7"],["stj-2024-inspetor|q8","stj-2024-medico|q8"],["stj-2024-inspetor|q9","stj-2024-medico|q9"],["stj-2024-inspetor|q10","stj-2024-medico|q10"],["stj-2024-inspetor|q11","stj-2024-medico|q11"],["stj-2024-inspetor|q12","stj-2024-medico|q12"],["stj-2024-inspetor|q13","stj-2024-medico|q13"],["stj-2024-inspetor|q14","stj-2024-medico|q14"],["stj-2024-inspetor|q15","stj-2024-medico|q15"],["stj-2024-inspetor|q16","stj-2024-medico|q16"],["stj-2024-inspetor|q17","stj-2024-medico|q17"],["stj-2024-inspetor|q18","stj-2024-medico|q18"],["stj-2024-inspetor|q19","stj-2024-medico|q19"],["stj-2024-inspetor|q20","stj-2024-medico|q20"],["stj-2024-inspetor|q21","stj-2024-medico|q21"],["stj-2024-inspetor|q22","stj-2024-medico|q22"],["stj-2024-inspetor|q23","stj-2024-medico|q23"],["stj-2024-inspetor|q24","stj-2024-medico|q24"],["stj-2024-inspetor|q25","stj-2024-medico|q25"],["stj-2024-inspetor|q26","stj-2024-medico|q26"],["stj-2024-inspetor|q27","stj-2024-medico|q27"],["stj-2024-inspetor|q28","stj-2024-medico|q28"],["stj-2024-inspetor|q29","stj-2024-medico|q29"],["stj-2024-inspetor|q30","stj-2024-medico|q30"],["stj-2024-inspetor|q31","stj-2024-medico|q31"],["stj-2024-inspetor|q32","stj-2024-medico|q32"],["stj-2024-inspetor|q33","stj-2024-medico|q33"],["stj-2024-inspetor|q34","stj-2024-medico|q34"],["stj-2024-inspetor|q35","stj-2024-medico|q35"],["stj-2024-inspetor|q36","stj-2024-medico|q36"],["stj-2024-inspetor|q37","stj-2024-medico|q37"],["stj-2024-inspetor|q38","stj-2024-medico|q38"],["stj-2024-inspetor|q39","stj-2024-medico|q39"],["stj-2024-inspetor|q40","stj-2024-medico|q40"],["stj-2024-inspetor|q41","stj-2024-medico|q41"],["stj-2024-inspetor|q42","stj-2024-medico|q42"],["stj-2024-inspetor|q43","stj-2024-medico|q43"],["stj-2024-inspetor|q44","stj-2024-medico|q44"],["stj-2024-inspetor|q45","stj-2024-medico|q45"],["stj-2024-inspetor|q46","stj-2024-medico|q46"],["stj-2024-inspetor|q47","stj-2024-medico|q47"],["stj-2024-inspetor|q48","stj-2024-medico|q48"],["stj-2024-inspetor|q49","stj-2024-medico|q49"],["stj-2024-inspetor|q50","stj-2024-medico|q50"],["residencia-psicologia-medica-vi-v1|q90","revalida-2025-1|q60"],["p1-cm2-saude-adulto-ii-banco-v1|q5","p2-cm2-saude-adulto-ii-antigas-v1|a07"],["p1-cm2-saude-adulto-ii-banco-v1|q14","p2-cm2-saude-adulto-ii-antigas-v1|a40"],["enamed-2025|q35","residencia-psicologia-medica-vi-v1|q40"],["enamed-2026-reaplicacao|q57","residencia-psicologia-medica-vi-v1|q157"],["p1-cm2-saude-adulto-ii-banco-v1|q3","p2-cm2-saude-adulto-ii-antigas-v1|a03"],["p1-cm2-saude-adulto-ii-banco-v1|q47","p2-cm2-saude-adulto-ii-antigas-v1|a43"],["enamed-2026|q76","residencia-psicologia-medica-vi-v1|q116"],["enamed-2026-reaplicacao|q100","residencia-psicologia-medica-vi-v1|q27"],["enamed-2026|q45","residencia-psicologia-medica-vi-v1|q80"],["p1-cm2-saude-adulto-ii-banco-v1|q4","p2-cm2-saude-adulto-ii-antigas-v1|a06"],["p1-cm2-saude-adulto-ii-banco-v1|q49","p2-cm2-saude-adulto-ii-antigas-v1|a57"],["enamed-2025|q64","residencia-psicologia-medica-vi-v1|q127"],["p1-cm2-saude-adulto-ii-banco-v1|q1","p2-cm2-saude-adulto-ii-antigas-v1|a01"],["p1-cm2-saude-adulto-ii-banco-v1|q2","p2-cm2-saude-adulto-ii-antigas-v1|a02"],["p1-cm2-saude-adulto-ii-banco-v1|q53","p2-cm2-saude-adulto-ii-antigas-v1|a58"],["enamed-2025|q57","residencia-psicologia-medica-vi-v1|q118"],["p1-cm2-saude-adulto-ii-banco-v1|q48","p2-cm2-saude-adulto-ii-antigas-v1|a56"],["p1-cm2-saude-adulto-ii-banco-v1|q54","p2-cm2-saude-adulto-ii-antigas-v1|a59"],["p1-cm2-saude-adulto-ii-banco-v1|q92","p2-cm2-saude-adulto-ii-antigas-v1|a46"],["enamed-2025|q20","p2-cm2-saude-adulto-ii-antigas-v1|a09"],["enamed-2026|q28","residencia-psicologia-medica-vi-v1|q150"],["p1-cm2-saude-adulto-ii-banco-v1|q15","p2-cm2-saude-adulto-ii-antigas-v1|a41"],["residencia-psicologia-medica-vi-v1|q87","revalida-2026-1|q37"],["p1-cm2-saude-adulto-ii-banco-v1|q6","p2-cm2-saude-adulto-ii-antigas-v1|a05"],["residencia-psicologia-medica-vi-v1|q4","revalida-2026-1|q3"],["residencia-psicologia-medica-vi-v1|q137","usp-sp-2026-ad|q47"],["enamed-2026-reaplicacao|q71","residencia-psicologia-medica-vi-v1|q2"]] || [], LS_GEM = "qi-site:gemeas";
  let gemM = null;
  const gemeas = {
    /* "prova|questão" → número do grupo */
    mapa(){ if (gemM) return gemM; gemM = new Map(); IGUAIS.forEach((g, i) => g.forEach(r => gemM.set(r, i)));
      const x = lsLer(LS_GEM, []) || []; let n = IGUAIS.length; for (const g of Array.isArray(x) ? x : []){ const k = g.map(r => gemM.get(r)).find(v => v !== undefined) ?? n++; g.forEach(r => gemM.set(r, k)); } return gemM; },
    marcas: P => P.questoes.map(q => [P.id + "|" + q.id, igMarca(q)]).filter(x => x[1]),
    /* marca → ["prova|questão", …] das provas do site */
    async doSite(){ const M = new Map(), S = await (await fetch("marcas.json")).json();
      for (const [p, [ids, ms]] of Object.entries(S)) ids.forEach((q, i) => { const m = ms.slice(i * 8, i * 8 + 8); if (m[0] !== ".") (M.get(m) || M.set(m, []).get(m)).push(p + "|" + q); });
      return M; },
    /* antes de importar P: {n: questões que já existem nas provas do site ou nas listas do aparelho, lista: a que tem mais delas, q: quantas}. A própria lista não conta */
    async existem(P, outras){ const M = await gemeas.doSite(), N = new Map(); let n = 0;
      for (const o of outras) for (const [r, m] of gemeas.marcas(o)) (M.get(m) || M.set(m, []).get(m)).push(r);
      for (const [, m] of gemeas.marcas(P)){ const L = new Set((M.get(m) || []).map(r => r.split("|")[0]).filter(p => p !== P.id)); if (L.size) n++; for (const p of L) N.set(p, (N.get(p) || 0) + 1); }
      const m = [...N].sort((a, b) => b[1] - a[1])[0]; return {n, lista: m ? m[0] : null, q: m ? m[1] : 0}; },
    /* listas do aparelho: L = [[ref, marca], …]; só busca marcas.json quando elas mudaram */
    async vincular(L){
      const sel = L.map(x => x.join()).join(";"); let h = 5381; for (let i = 0; i < sel.length; i++) h = (h * 33 ^ sel.charCodeAt(i)) >>> 0;
      const k = "3711fab1" + "." + h; if ((lsLer(LS_GEM + ":k", "") || "") === k) return;
      const M = L.length ? await gemeas.doSite() : new Map();
      const G = new Map(); for (const [r, m] of L) (G.get(m) || G.set(m, []).get(m)).push(r);
      const out = []; for (const [m, rs] of G){ const g = [...new Set([...rs, ...(M.get(m) || [])])]; if (g.length > 1) out.push(g); }
      lsGravar(LS_GEM, out); lsGravar(LS_GEM + ":k", k); gemM = null;
    },
    /* tira as repetidas: de cada grupo fica uma, a respondida por último (ou a primeira). chave(x) → "prova|questão"; hora(x) → quando foi respondida */
    unicas(L, chave = r => r[0] + "|" + r[1], hora = null){
      const M = gemeas.mapa(); if (!M.size) return L; const meta = {};
      const H = hora || (() => 1);
      const melhor = new Map(); for (const x of L){ const g = M.get(chave(x)); if (g === undefined) continue; const h = H(x), a = melhor.get(g); if (!a || h > a[1]) melhor.set(g, [x, h]); }
      return L.filter(x => { const g = M.get(chave(x)); return g === undefined || melhor.get(g)[0] === x; });
    },
    /* a lista que já tem quase todas as questões desta: [prova, quantas] ou null */
    copia(refs){ const M = gemeas.mapa(), de = refs[0] && refs[0].split("|")[0], N = new Map(), G = new Map(); for (const [r, g] of M) (G.get(g) || G.set(g, []).get(g)).push(r);
      for (const r of refs){ const g = M.get(r); if (g !== undefined) for (const p of new Set(G.get(g).map(x => x.split("|")[0]))) if (p !== de) N.set(p, (N.get(p) || 0) + 1); }
      const m = [...N].sort((a, b) => b[1] - a[1])[0]; return m && m[1] >= refs.length * .8 ? m : null; }
  };

  /* ---------- situação de cada questão: vale a resposta mais recente (Questões, Revisão ou última tentativa) ----------
     A hora de cada resposta vem do registro da sincronização (qi-sync:meta). Uma resposta em Questões ou na Revisão
     é sempre mais nova que a última tentativa guardada (Nova tentativa apaga as duas). Empate: vale a da Revisão. */
  function situacao(id, qs){
    const S = lsLer("qi:" + id, {}) || {}, R = lsLer("qi:" + id + ":revisao", {}) || {};
    const meta = lsLer("qi-sync:meta", {}) || {};
    const mS = (meta["qi:" + id] || {}).sub || {}, mR = (meta["qi:" + id + ":revisao"] || {}).sub || {};
    const H = lsLer("qi:" + id + ":tentativas", []), ult = Array.isArray(H) && H.length ? (H[H.length - 1].its || {}) : {};
    const st = i => { const a = S[i] && (S[i].p1 || S[i].status), b = R[i] && R[i].status;   /* refazer na aba Questões não troca a 1ª resposta (p1) */
      if (a && b) return (mS[i] || 0) > (mR[i] || 0) ? a : b;
      return b || a || ult[i] || ""; };
    const m = S.__m || {};
    return (qs || []).map(([q, its]) => ({q, marcada: !!m[q], st: its.map(st)}));
  }
  /* Revisão geral: o que entra (erradas, marcadas, parciais) e de quais provas (null = todas) */
  const LS_GERAL = "qi-site:geral";
  const geral = {
    ler: () => Object.assign({err: 1, mar: 1, parc: 0, provas: null}, lsLer(LS_GERAL, {}) || {}),
    gravar: o => lsGravar(LS_GERAL, o),
    entra: (x, f) => (f.mar && x.marcada) || x.st.some(s => (f.err && s === "errada") || (f.parc && s === "parcial")),
    /* questões que entram, prova a prova: [{id, qids}] */
    questoes(lista, f = geral.ler()){
      const ok = f.provas ? new Set(f.provas) : null;
      /* repetida em duas listas: vale a respondida por último */
      const T_ = []; for (const e of lista) if (e.qs && (!ok || ok.has(e.id))) situacao(e.id, e.qs).forEach((x, i) => { if (x.marcada || x.st.some(Boolean)) T_.push([e.id, x.q, x, srs.hora(e.id, e.qs[i][1]) || 1]); });
      const fica = new Map(); for (const [p, q, x] of gemeas.unicas(T_, undefined, x => x[3])) if (geral.entra(x, f)) (fica.get(p) || fica.set(p, []).get(p)).push(q);
      return lista.filter(e => fica.has(e.id)).map(e => ({id: e.id, qids: fica.get(e.id)}));
    }
  };

  /* ---------- revisão automática (espaçada, como no Anki) ----------
     Um cartão por questão já respondida, em qi:_srs (sincroniza como um grupo próprio): {i: intervalo em dias,
     d: quando vence, t: hora da resposta que gerou o cartão, r: último resultado (c, p, e)}. A hora vem do registro da sincronização (qi-sync:meta).
     Ajustes em qi:_revaj (sincroniza): ligada (desligada por padrão), limite por dia (padrão 30, como uma sessão curta; 0 = sem limite, e a Revisão geral é que traz tudo), o que entra
     (erradas, parciais, certas, marcadas), 1º intervalo por dificuldade, multiplicador ao acertar, máximo e ordem.
     Primeira vez: o intervalo depende da dificuldade (padrão: fácil 7 dias, média 3, difícil 1); errou, 1 dia.
     Respondeu de novo (em qualquer lugar): acertou, o intervalo cresce (×2,5); parcial, ×1,2; errou, volta a 1 dia. */
  /* anotações da pessoa, uma por questão: qi:_notas = {"prova|questão": {x: texto, n: número, t: título da lista, em}}. Grupo próprio
     na sincronização (só sobe quando muda) e fora de qi:<prova>, para "Nova tentativa" e "Apagar respostas" não levarem a anotação */
  const LS_NOTAS = "qi:_notas";
  const notas = {
    MAX: 1000,
    todas(){ const o = lsLer(LS_NOTAS, {}) || {}; return Object.keys(o).filter(k => o[k] && o[k].x && k.includes("|")).map(k => { const i = k.indexOf("|"); return Object.assign({p: k.slice(0, i), q: k.slice(i + 1)}, o[k]); }); },
    ler: (p, q) => ((lsLer(LS_NOTAS, {}) || {})[p + "|" + q] || {}).x || "",
    gravar(p, q, texto, n, t){ const o = lsLer(LS_NOTAS, {}) || {}, k = p + "|" + q, x = String(texto || "").trim().slice(0, notas.MAX);
      if (x === ((o[k] || {}).x || "")) return;
      if (x) o[k] = {x, n: +n || 0, t: String(t || "").slice(0, 120), em: Date.now()}; else delete o[k];
      lsGravar(LS_NOTAS, o); }
  };
  /* grifos da pessoa (2026-12-23): qi:_notas:grifos = {"prova|questão": [[lugar, início, fim, começo, resumo], …]} (formato no motor, "grifar").
     A chave é do grupo _notas: vai no mesmo documento das anotações, na mesma gravação. MAX protege o documento (1 MB no Firestore) */
  const LS_GRIFOS = "qi:_notas:grifos";
  const grifos = {
    MAX: 350000,
    ler(pares){ const o = lsLer(LS_GRIFOS, {}) || {}; return pares.map(([p, q]) => o[p + "|" + q] || null); },
    gravar(lista){ const o = lsLer(LS_GRIFOS, {}) || {}; let mais = false;   /* [[prova, questão, grifos]] */
      for (const [p, q, L] of lista){ const k = p + "|" + q; if (L.length){ mais = mais || L.length > (o[k] || []).length; o[k] = L; } else delete o[k]; }
      if (mais && JSON.stringify(o).length > grifos.MAX) return false;
      lsGravar(LS_GRIFOS, o); return true; }
  };
  const LS_SRS = "qi:_srs", LS_REVAJ = "qi:_revaj", DIA = 864e5;
  const REVAJ = {on: 0, lim: 30, e: 1, p: 1, c: 1, m: 1, f1: 7, m1: 3, d1: 1, mult: 2.5, max: 365, ordem: "atraso"};
  const srs = {
    PADRAO: REVAJ,
    ajustes: () => Object.assign({}, REVAJ, lsLer(LS_REVAJ, {}) || {}),
    gravarAjustes(a){ const o = {}; for (const k of Object.keys(REVAJ)) if (a[k] !== undefined) o[k] = a[k]; lsGravar(LS_REVAJ, o); },
    ligada: () => !!+srs.ajustes().on,
    ler: () => lsLer(LS_SRS, {}) || {},
    hora(id, its){
      const meta = lsLer("qi-sync:meta", {}) || {}, a = (meta["qi:" + id] || {}).sub || {}, b = (meta["qi:" + id + ":revisao"] || {}).sub || {};
      return Math.max(0, ...its.map(i => Math.max(a[i] || 0, b[i] || 0)));
    },
    atualizar(lista){
      const C = srs.ler(), A = srs.ajustes(), PRIMEIRO = {f: +A.f1 || 7, m: +A.m1 || 3, d: +A.d1 || 1};
      const mult = Math.max(1.1, +A.mult || 2.5), max = Math.max(1, +A.max || 365);
      let mudou = false;
      for (const e of lista){
        if (!e.qs) continue;
        situacao(e.id, e.qs).forEach((x, k) => {
          if (x.st.some(s => !s)) return;   /* só questão respondida inteira */
          const st = x.st.filter(s => s !== "anulada"); if (!st.length) return;   /* anulada não vira cartão */
          const res = st.includes("errada") ? "errada" : st.every(s => s === "certa") ? "certa" : "parcial";
          const key = e.id + "|" + x.q, c = C[key], t = srs.hora(e.id, e.qs[k][1]) || (c ? c.t : Date.now());
          let i;
          if (!c) i = res === "errada" ? 1 : Math.min(max, PRIMEIRO[e.qs[k][5]] || PRIMEIRO.m);
          else if (t > c.t) i = res === "errada" ? 1 : res === "certa" ? Math.min(max, Math.max(2, Math.round(c.i * mult))) : Math.min(max, Math.max(1, Math.round(c.i * 1.2)));
          else return;
          C[key] = {i, d: t + i * DIA, t, r: res[0]}; mudou = true;
        });
      }
      if (mudou) lsGravar(LS_SRS, C);
      return C;
    },
    /* adiar (Revisão do dia): o cartão volta amanhã; de novo, desfaz. O intervalo e o resultado não mudam */
    adiada: (p, q) => { const c = srs.ler()[p + "|" + q]; return !!(c && c.a && c.d > Date.now()); },
    adiar(p, q){
      const C = srs.ler(), c = C[p + "|" + q]; if (!c) return false;
      if (c.a && c.d > Date.now()){ c.d = c.a; delete c.a; }
      else { const am = new Date(); am.setDate(am.getDate() + 1); am.setHours(12, 0, 0, 0); c.a = c.d; c.d = am.getTime(); }
      lsGravar(LS_SRS, C); return !!c.a;
    },
    /* cartões que entram, conforme "o que entra" dos ajustes (marcadas: a marca da questão na prova de origem) */
    filtrar(C, lista){
      const A = srs.ajustes(), ok = new Set(), marcas = {};
      for (const e of lista) if (e.qs){ for (const x of e.qs) ok.add(e.id + "|" + x[0]); marcas[e.id] = (lsLer("qi:" + e.id, {}) || {}).__m || {}; }
      return gemeas.unicas(Object.entries(C).filter(([k]) => ok.has(k)), x => x[0], x => x[1].t || 1).filter(([k, c]) => {
        const j = k.indexOf("|"), m = !!marcas[k.slice(0, j)][k.slice(j + 1)];
        return (+A.m && m) || (+A.e && c.r === "e") || (+A.p && c.r === "p") || (+A.c && c.r === "c");
      });
    },
    /* acerto no tema de cada questão (o pior, se ela tem mais de um), puxado para 60% enquanto há poucas respostas: 1 erro em 1 não vira o tema mais fraco */
    fraqueza(lista){
      const M = new Map(), Q = [];
      for (const e of lista) if (e.qs) situacao(e.id, e.qs).forEach((x, i) => {
        const ks = [...new Set(caminhos(e.qs[i]).filter(c => c[2]).map(c => c.slice(0, 3).join("|")))]; Q.push([e.id + "|" + x.q, ks]);
        for (const s of x.st) if (s && s !== "anulada") for (const k of ks){ const o = M.get(k) || M.set(k, {f: 0, c: 0}).get(k); o.f++; o.c += s === "certa" ? 1 : s === "parcial" ? .5 : 0; }
      });
      const ac = k => { const o = M.get(k) || {f: 0, c: 0}; return (o.c + 3) / (o.f + 5); };
      return new Map(Q.filter(([, ks]) => ks.length).map(([q, ks]) => [q, Math.min(...ks.map(ac))]));
    },
    /* o que vence até o fim de hoje: [[prova, questão]], mais atrasado primeiro (ou tema mais fraco primeiro, ou em ordem aleatória); limite dos ajustes (0 = todas) */
    vencidas(lista){
      const C = srs.atualizar(lista), A = srs.ajustes(), fim = new Date(); fim.setHours(23, 59, 59, 999);
      const v = srs.filtrar(C, lista).filter(([, c]) => c.d <= fim.getTime()).sort((a, b) => a[1].d - b[1].d);
      if (A.ordem === "aleatoria") for (let i = v.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
      if (A.ordem === "fracos"){ const F = srs.fraqueza(lista); v.sort((a, b) => (F.get(a[0]) ?? 1) - (F.get(b[0]) ?? 1) || a[1].d - b[1].d); }
      const lim = +A.lim > 0 ? +A.lim : v.length;
      return {total: v.length, refs: v.slice(0, lim).map(([k]) => { const j = k.indexOf("|"); return [k.slice(0, j), k.slice(j + 1)]; })};
    },
    /* próximos dias: quantas vencem em cada um (0 = hoje, com as atrasadas) */
    agenda(lista, dias = 7){
      const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
      const r = Array(dias).fill(0);
      for (const [, c] of srs.filtrar(srs.ler(), lista)){ const n = Math.max(0, Math.floor((c.d - hoje) / DIA)); if (n < dias) r[n]++; }
      return r;
    }
  };

  /* ---------- assuntos: área › especialidade › tema (› subtema), com as questões de cada um ----------
     Cada questão do catálogo tem o caminho principal (x[3] área, x[4] = [especialidade, tema, subtema?]) e até 2 extras (x[6]).
     O Map do tema guarda todas as questões dele (com as dos subtemas); a lista do tema traz .subs = Map subtema → questões. */
  function caminhos(x){
    const r = [], et = Array.isArray(x[4]) ? x[4] : [];
    if (x[3]) r.push([x[3], ...et]);
    if (Array.isArray(x[6])) for (const c of x[6]) if (Array.isArray(c) && c[0]) r.push(c);
    return r;
  }
  function assuntos(lista){
    const A = new Map();
    for (const e of lista) for (const x of (e.qs || [])){
      const vistos = new Set();
      for (const [area, sub0, tema0, st] of caminhos(x)){
        const sub = sub0 || "Outros", ass = tema0 || sub;
        const a = A.get(area) || A.set(area, new Map()).get(area), s = a.get(sub) || a.set(sub, new Map()).get(sub);
        let t = s.get(ass); if (!t){ t = []; t.subs = new Map(); s.set(ass, t); }
        const k = area + "|" + sub + "|" + ass;
        if (!vistos.has(k)){ vistos.add(k); t.push([e.id, x[0]]); }
        if (st && !vistos.has(k + "|" + st)){ vistos.add(k + "|" + st); (t.subs.get(st) || t.subs.set(st, []).get(st)).push([e.id, x[0]]); }
      }
    }
    return A;
  }

  /* ---------- prova montada de várias (Revisão geral, mosaicos) ----------
     As questões são copiadas com ids novos (p<n>_<id>); as respostas e marcas ficam na prova de origem:
     - Revisão geral: o que se responde vai para a Revisão da prova de origem (qi:<id>:revisao); não há aba Revisão aqui.
     - Mosaico: aba Questões ↔ Questões da origem, aba Revisão ↔ Revisão da origem.
     - Marcas: sempre as da prova de origem (S.__m). */
  function montarVirtual({id, titulo, disciplina, tipo, partes, desde = 0}){
    const Q = [], mapaI = {}, mapaQ = {}, chaves = new Set(), icones = {};
    const SEP = /\s+[—–]\s+/;
    partes.forEach((pt, k) => {
      const pref = "p" + k + "_", byId = new Map(pt.P.questoes.map(q => [q.id, q]));
      for (const qid of pt.qids){
        const q0 = byId.get(qid); if (!q0) continue;
        const q = JSON.parse(JSON.stringify(q0)), n = Q.length + 1, velho = String(q.numero);
        q.bloco = pt.bloco || q.bloco || String(q.tema || "").split(SEP)[0] || "Geral";
        q.id = pref + q0.id; q.numero = n;
        q.itens.forEach(it => {
          mapaI[pref + it.id] = [pt.P.id, it.id]; it.id = pref + it.id;
          if (q.itens.length === 1) it.rotulo = String(n);
          else if (it.rotulo && String(it.rotulo).startsWith(velho)) it.rotulo = n + String(it.rotulo).slice(velho.length);
        });
        mapaQ[q.id] = [pt.P.id, qid];
        Q.push(q);
      }
      if (pt.bloco){ if (pt.P.disciplina && pt.P.disciplina.icone) icones[pt.bloco] = pt.P.disciplina.icone; }
      else Object.assign(icones, pt.P.icones || {});
      chaves.add("qi:" + pt.P.id); chaves.add("qi:" + pt.P.id + ":revisao");
    });
    /* "dia" (Revisão do dia) grava como a Revisão geral, mas só mostra respostas dadas depois de abrir (desde) */
    const ehGeral = tipo === "geral" || tipo === "dia", meta = tipo === "dia" ? (lsLer("qi-sync:meta", {}) || {}) : null;
    const recente = (k, i) => !meta || (((meta[k] || {}).sub || {})[i] || 0) >= desde;
    const armazem = {
      chaves,
      ler(qual){
        const o = {}, cache = {}, L = k => cache[k] ||= (lsLer(k, {}) || {});
        if (qual === "R" && ehGeral) return o;
        for (const [v, [p, i]] of Object.entries(mapaI)){
          const k = "qi:" + p + (qual === "R" || ehGeral ? ":revisao" : ""), src = L(k);
          if (src[i] && recente(k, i)) o[v] = src[i];
          if (qual === "R" && src.__fora && src.__fora[i]) (o.__fora ||= {})[v] = 1;
        }
        if (qual === "S") for (const [v, [p, q]] of Object.entries(mapaQ)){ const s = L("qi:" + p); if (s.__m && s.__m[q]) (o.__m ||= {})[v] = 1; }
        return o;
      },
      gravar(S, R){
        const cache = {}, mud = new Set(), L = k => cache[k] ||= (lsLer(k, {}) || {});
        const poe = (k, i, val) => {
          const d = L(k), vazio = !val || !Object.keys(val).length;
          if (vazio && !(i in d)) return;
          if (JSON.stringify(d[i]) === JSON.stringify(val || {})) return;
          d[i] = val || {}; mud.add(k);
        };
        const liga = (k, campo, i, on) => { const d = L(k), tinha = !!(d[campo] && d[campo][i]); if (on === tinha) return;
          d[campo] ||= {}; if (on) d[campo][i] = 1; else delete d[campo][i]; mud.add(k); };
        for (const [v, [p, i]] of Object.entries(mapaI)){
          if (v in S) poe("qi:" + p + (ehGeral ? ":revisao" : ""), i, S[v]);
          if (!ehGeral){ if (v in R) poe("qi:" + p + ":revisao", i, R[v]); liga("qi:" + p + ":revisao", "__fora", i, !!(R.__fora && R.__fora[v])); }
        }
        for (const [v, [p, q]] of Object.entries(mapaQ)) liga("qi:" + p, "__m", q, !!(S.__m && S.__m[v]));
        mud.forEach(k => lsGravar(k, cache[k]));
      }
    };
    return {prova: {id, titulo, disciplina, ordem: "original", virtual: tipo, icones, questoes: Q}, armazem, origem: mapaQ};
  }

  /* ---------- mosaicos: listas montadas com questões de outras (só referências: prova + questão) ----------
     Ficam em qi-site:org como "m:<id>" → {nome, refs: [[prova, questão], …]}, e sincronizam com as pastas. */
  const mosaicos = {
    lista(){ const o = org.ler(); return Object.keys(o).filter(k => k.startsWith("m:") && o[k] && Array.isArray(o[k].refs))
      .map(k => ({id: k.slice(2), nome: String(o[k].nome || "Mosaico"), refs: o[k].refs, f: o[k].f || null, fora: Array.isArray(o[k].fora) ? o[k].fora : [], sim: o[k].sim || null, link: o[k].link || null, de: o[k].de || null})); },
    ler: id => mosaicos.lista().find(m => m.id === id) || null,
    gravar(id, nome, refs, extra){ id ||= "mos-" + novoId(); org.mudar(o => { const a = o["m:" + id] || {}; o["m:" + id] = {nome, refs, ...(a.link ? {link: a.link} : {}), ...(a.de ? {de: a.de} : {}), ...(extra || {})}; }); return id; },   /* extra: f (filtro usado), fora (questões tiradas à mão) e sim ({t: minutos, b: banca}, no Simulado) */
    apagar: id => org.mudar(o => { delete o["m:" + id]; delete o["o:" + id]; }),
    /* link: {c, n, v, h, pub} do mosaico compartilhado; de: {c, v, autor} do que veio de outra pessoa */
    ligar: (id, link) => org.mudar(o => { const m = o["m:" + id]; if (!m) return; if (link) m.link = link; else delete m.link; }),
    /* o que vai para a nuvem: só questões do catálogo do Darcy (as de listas próprias não abririam para os outros) */
    async registro(id){
      const m = mosaicos.ler(id); if (!m || m.sim) return null;
      const chave = await chaveValida(), cat = new Map((chave ? await catalogoCache(chave) : []).map(e => [e.id, [e, new Map((e.qs || []).map(q => [q[0], q]))]]));
      const refs = m.refs.filter(([p, q]) => cat.has(p) && cat.get(p)[1].has(q));
      if (!refs.length && !m.link) throw Object.assign(new Error("sem questão do catálogo"), {code: "sem-catalogo"});
      const questoes = refs.map(([p, q]) => { const [e, Q] = cat.get(p), x = Q.get(q); return {id: q, area: x[3] || "", etiquetas: x[4] || [], caminhos: x[6] || [], banca: x[2] || e.banca || "", ano: x[8] || e.ano || ""}; });
      return {id, link: m.link, origemLink: m.de, mosaico: {id, nome: m.nome, refs}, prova: {id, titulo: m.nome, disciplina: {nome: "Mosaico"}, questoes}};
    }
  };

  /* ---------- índice da busca de questões: texto de cada questão, guardado no aparelho por versão da prova ---------- */
  const semAcento = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const textoDe = h => String(h || "").replace(/<(svg|style|script)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
  function indexar(P){
    return P.questoes.map(q => {
      const corpo = textoDe(q.enunciado) + " " + q.itens.map(i => textoDe(i.enunciado) + " " + (i.alternativas || []).map(a => textoDe(a.texto)).join(" ")).join(" ");
      return {q: q.id, n: q.numero, tema: textoDe(q.tema), prev: corpo.slice(0, 3000), txt: semAcento(textoDe(q.tema) + " " + corpo)};
    });
  }
  async function indiceBusca(lista, chave, aoAvancar){
    const r = [];
    for (const e of lista){
      const v = "2:" + (e.importada ? "imp:" + (e.importadaEm || 0) : e.v || "");   // "2:" = formato do índice
      let reg = null; try { reg = await tx("readonly", s => s.get(e.id), "indice"); } catch(_){}
      if (!reg || reg.v !== v){
        try {
          const P = await provaInteira(e.id, chave); if (!P) continue;
          reg = {id: e.id, v, qs: indexar(P)};
          try { await tx("readwrite", s => s.put(reg), "indice"); } catch(_){}
        } catch(_){ continue; }
      }
      r.push(reg); if (aoAvancar) aoAvancar(r.length);
    }
    return r;
  }

  /* funciona sem internet depois da primeira visita */
  if ("serviceWorker" in navigator && location.protocol !== "file:")
    navigator.serviceWorker.register("sw.js").catch(() => {});

  window.QI = {letras: "letras/", chaveValida, entrar, esquecerSenha, catalogo, capas, lerBin, importadas, validar, limpar, ehSimples, deSimples, PROMPT_IA, PROMPT_PROVA, AREAS, GRUPOS, grupoDe, agrupar, naArea, ASSUNTOS, FINALIDADES, BANCAS, acharBanca, acharCaminho, textoCaminho, indiceAssuntos, itensDe,
    progresso, apagarResultados, ocultas, minhas, recentes, chaveTexto, usarChave, org,
    catalogoCache, provaInteira, escolha, pendente, qsDe, blocosDe, situacao, geral, montarVirtual, mosaicos, indiceBusca, semAcento, srs, notas, grifos, assuntos, caminhos, gemeas};
})();
