/* Guarda o site e as provas no aparelho: abre na hora e funciona sem internet.
   A cada publicação muda a VERSAO; o aparelho baixa a versão nova em segundo plano e passa a usá-la
   na próxima vez que o site for aberto.
   Só baixa o que mudou (2026-12-23): ARQUIVOS = {nome: SHA-256 do conteúdo}. O que já está guardado com a mesma
   impressão é copiado; o resto vem do servidor e é conferido. Se um arquivo não conferir (servidor ainda com a versão
   velha), a instalação falha, a versão antiga segue valendo e o navegador tenta de novo na próxima abertura. */
const VERSAO = "e1e1c9a2180c";
const ARQUIVOS = {
 "./": "27c3f84ef1eefb95c46408142f4bf271f5a3f659a3576770295151cf8c47c31d",
 "provas/9eb08a64faf99f174758.bin": "2271fc387b8bd05c0ab2f98cd335aaf8be1f90f4560675c7638754af04d3a066",
 "provas/8696a5c40abad4e71484.bin": "b541f930c8f1ec1e7f34d9f236f3940939d9ec93a503eef770e8a043e5a8f614",
 "provas/63658174f421b37341de.bin": "6d78f19cebbbe3a2140d44c29d460fe14edba1096f0793436ae968574b558cd8",
 "provas/a60fdc209358ebede978.bin": "2c9cf6da2409e901cffef5f303a7954b77de27061e0e5af6b844d8e317258f69",
 "provas/9ec9d21e2ab436be4b29.bin": "d469b76f7b715d643d02cc31e42f35a6886ad87a81a03e29338c10f9fbe76115",
 "provas/f7b9adfb1d1bf28ffc28.bin": "dd02c8af360ee244c7cd3ed514e291050adee21b8570fb92f37605ee5315780d",
 "provas/1964f1a8e7fc93908fc0.bin": "43547640e0019bda472ffa7d00edfa88907348a29f0c1f9aae15db46b0c6c808",
 "provas/61575c51b55848303e69.bin": "8dab6b3a133363f312bf8a8228e9f299113801a80fdc74b7b3e6a231cdfeaefb",
 "provas/10979fb3cef926f24ff5.bin": "15649d6c4daef9d7310ebcc5591ff848c65af30aced661e263ca0beb8fe357c2",
 "provas/12e42209d702b97a9992.bin": "6ba41570ad858223c78271c994d78179f5cd932a23704f659ee90b481cbb7e28",
 "provas/86b78d0698ca11bfea93.bin": "029e5d02197ffc0ab4e4b573bf1b7c1818e43bd974f4f6401ec95dbb46aac172",
 "provas/0c6a447ac2aa25a90bfa.bin": "f497bd967b5f751dfff85592a51b4314ffac8ef62cc19c0cc606ad165cfde31f",
 "provas/bf5f8d1f4464e68e5505.bin": "c9b6eb7fd3ee0579414c9a1bcea60235d9ebd6c02dcc8877085f0282a54e58ee",
 "provas/3f7c5f64b5dc8b549c24.bin": "4ec5d4f3a17f254efd37f7985fc97c9abeb763ab6e4ddfea508b016a15ea8644",
 "provas/1f0e7b5c0536f301de6f.bin": "378b634379588204eb63c1716d4b37696dc4f11d5fe83b3041022107815e367d",
 "provas/c93d532088e57f6cb98f.bin": "309d2b7a1d499afe6df4e20020f7986cecd61f303496dc36cc9f009677d95f73",
 "provas/0cccdd37ef0420a20e1e.bin": "08bf2c71288cd0b4478d9b569ad3f0aa8986a8b1291ef73193a22da528b76a66",
 "provas/a4ef1698452de271bb91.bin": "092279ac7c0802b7e15f5f3d94d5d72c80bf0518c0535c00d66103868d774282",
 "provas/ec184dbecc02b38f46b8.bin": "3edf0987a24fda673d130379d5482addd0c81e8dc82a3a2b81a9dcb3d4f8b266",
 "provas/ec8676c1486b98a17f78.bin": "fb4e23a43d5bda4fa34dbc01f45c8fda748168fcdad3cdd223dcd04d28c76594",
 "provas/17bb91031648d3d808d8.bin": "b82b8ccd88627a8b786730be12f81bbab6438d415ecc742a7374de480b005b3d",
 "provas/65cafec678caace67b68.bin": "edca44a497e3031d5da61a7406adc2849e398c458c1484d900c1734326564e12",
 "provas/1e7e0dd61fc8f47a8acb.bin": "5cefe716447c8e92edce5898352cca6aea250962ea4c44d029c938a1c79eef00",
 "provas/fedd8d0314e0593c8c5d.bin": "301a6f4f81b41e5db4ccd6e47dc844b99e4a8e3933c453262e076c7e6d22b5b1",
 "provas/09511673f48d4c197409.bin": "ffb8761c4ec3feac640496cad1512bb9775ac1fa302e1fa5dd55e99a73f457ae",
 "provas/9b06fe93bde75cee3fac.bin": "09bc6c28d1cecbf84e31781547fdb0348f1a0de7e5451f4728e79368a147cd5c",
 "provas/20ba7e9656191d17a3bd.bin": "fc5b0a81cf503e0898036c61024345d62436ae8bed24f16d992a8625bff52f77",
 "provas/2323f79b854a7fbce5c0.bin": "553b2d8b5ed1196d0a1039d874e6ff597dd16df100c85d470a841c3780e87cfe",
 "provas/ff43a25eeebd3b758ea8.bin": "04daf5be3353f5743bceed20952553cb5b4f44962510147ae394c68cccb7c8d5",
 "provas/ac90697132448afdc6c9.bin": "350fa1acf63dc27cedb43abecc7faf8d0df874947b352f4798613794b537a820",
 "provas/6ab6b5482a7c2af08ed7.bin": "0b7232b5544385822d2afd6c3d72ad909d6cea596f5c0abc14c7b2e3be514205",
 "provas/319ab05993bff87fc251.bin": "ce0201ce14755ba063478b64fd1235234a296d897510ab3e7fc192fb23cd980d",
 "provas/faf6000eb08e409a3c65.bin": "00d763a0bb7a797f6d74668f8b94a7d93a30305495886976bada492e7bdb8e60",
 "provas/61499c15b98d9881cc17.bin": "7bbd9024c7fc47c10a08323d48925b912c2c013eb5d2ee2c7f2a7946807ccad5",
 "provas/4f78e2a0e7e00356fd2e.bin": "63d38e37a8a70a48c59d8194d047673d98b021cbb2721aaea22574cba5ed13d3",
 "provas/8d8cd68f8e1384a73a0b.bin": "ada7d4cf5c5008a8c4536f05b5e6cd316ce10b13a6302c3abac15175a5a5b08e",
 "provas/8292a58679947cf715ce.bin": "51266059d6767890bceaa54e1bca2fe9e8a04137b2dcd2a45bd31badbe3c96fa",
 "provas/7f3a79a193ca7096160b.bin": "fa611676a70a629df2d431c52caa93785fee07af5a1bea4f3c0084e19a1e5113",
 "provas/b2f05cbc37658a7fe532.bin": "5a0bf2ca28313dd0f376b55ca33ecb17537050a7d4207e9a3b8710e323e732f2",
 "provas/5ffcf133fd1ff67f14ce.bin": "0742e6ba93031c4b2a80a0a3894b524f4349efe95267a4cf8443bc3a696b5d07",
 "provas/8006c3fb1aa980c92f45.bin": "88c51f0f02b7e662f7e50cce609ded2704b940a1dbf018bdb6c22a62f42966d7",
 "provas/c289cb3287c8d3ad6cb4.bin": "23c83182a890ca3410fe4cb8cdffeb0d33ce9ff1b7412025039f46e1d26fcbc1",
 "provas/3fbcbbc66ec4a521840b.bin": "bd673f71532b8eda9082d4fdb901d70519c261b1147e482de921bd895e48d96a",
 "provas/c2a66adbc6bb3b25e2a8.bin": "b504ede744d8306b7b131e40561824e6b469ff2c79de2a743f9e4510452520c0",
 "provas/ff255c553a5ae122d113.bin": "988eaab397801810a51b12e1457319d82dddc4828d130e48c4fb547452dbf982",
 "provas/bb915230a6e1d69dfee8.bin": "f29b3bb3fef02e6bfc17fa5a318ba77c95cd32e2107670b8d0b8465552133154",
 "provas/e745308dc5cfaf156ef4.bin": "3b05a61b5b9294b6f9b50c4ff212c7441de1a325b737d8bfaef0121d436a931e",
 "provas/c9b025c4ddb18cc136ca.bin": "fa9031dc092db4faa412aee5f0ffdd68dd0d43fea06cd5e34f8b6b284f946e66",
 "provas/ddfdfb944e8c48c96209.bin": "f135cc1e31866eadda37635f8ea78c7a7d0146c04efdf7c3da2c503a73047e34",
 "provas/a1a1a0393088a91f8741.bin": "4fbae3156e3cf78a41222c2813640f8e6bb8426c2e9ce0a25bd7d9819ba14d74",
 "provas/2989893eaa71ff85b41d.bin": "1855e50ff98bc5e8d26b2105e458d79d2d6f736da85747ca61d26a9185605447",
 "provas/b45763c05a22d22c4c97.bin": "d437b4519e9a0a7e7e835b76a3061dd7391e9a1844fbb7c3dee44640578dd1be",
 "provas/2ba4beaa775c7d0746ef.bin": "0dd6bbfe669e84230f9464ec15ceeed6c53afea6c45ff939dc8ab5298cd99dce",
 "provas/92b0b73ac031e6473015.bin": "049f15422dd76729c24f1f547cca3bc8e69831445c184d3319e0c6f944ab5516",
 "catalogo.bin": "55e99fafd197ba471536a58082b46ba831016f30ac8e83d031339e652954f12d",
 "capas.bin": "d6c61540f60ac7164f95052ebf07dc97078994e09c461d1f7aa74aa41c34d3be",
 "cofre.json": "c79e1d23b18e62386cd41a6c925e1b9dfee6b88aa79c49024c810947570dde82",
 "index.html": "27c3f84ef1eefb95c46408142f4bf271f5a3f659a3576770295151cf8c47c31d",
 "privacidade.html": "70dae8dc1af4a27153a212f0541512e839a1c056cb995d2a751d57d8cce31f2a",
 "prova.html": "584458cfa5ac834dcc1ae8c0d891c58b17a5afa55f1926b7b3a29df82e4e7c92",
 "motor.js": "6db1d554127fb4a38fce42e43fdbe465247a99955f845254ab2fc75294170bee",
 "idioma.js": "43ea9fe724ef0037521288e1c217199339452a1b99ec5295bf0a90f57a929375",
 "site.js": "8769f8ff4915be8d2ddb7c182426a41ce3ae080b559131cfe1405237c77d6e7b",
 "carregar.js": "90e291c0d6c2d2073e7b786e214c080f0aa339b31aa795b5a3ad83ea927bdd88",
 "nuvem.js": "1ca7bac948fc589a1e4a8d200a1082437693197c488de3db833bf8a9e85b9618",
 "copia.js": "ce427527828ae29c8a32f66f41778c5f571a9636517c01ce494eecc8c95646ed",
 "anotar.js": "1a61cd207f498691ac813e6c0c09d5a885c6fc878519908071697629769d4864",
 "nuvem-config.js": "bb7a2fd694a0856b4a8384e60f3e8ee5956b490e579af1955d66383206d9e7dd",
 "icone-192.png": "696b9cc48ed2ebfdcd6fc67700a5be4bc1a6929a3f6f53b31d3a6449f048fc43",
 "icone-512.png": "a08600667f0bbd30a38b4c23c0c170a77f845a908e618a6bee1fb15d9b7aa990",
 "icone-maskable-512.png": "04d7eecd5ff4541e9b5fe1c8c850e90829ca483997004e6285c6bd1e4a3f1d53",
 "apple-touch-icon.png": "af680e39bbf9710671cf2befe6a55698fd51f82d74b936a1f257fe8d0c189574",
 "marca.svg": "33c1963a761d8cc8ee5884eadd9ba87baf1fcc36847f2668b45f42a506814e1b",
 "manifest.webmanifest": "92512f17c9c6eb953159130d858cdc02ff70e079e9ef7976d626a39f772478c1"
};
const CACHE = "qi-" + VERSAO, LISTA = "__lista.json";

const impressao = async b => [...new Uint8Array(await crypto.subtle.digest("SHA-256", b))].map(x => x.toString(16).padStart(2, "0")).join("");
/* versões já guardadas neste aparelho, com a lista de impressões de cada uma (a versão anterior a isto não tem lista) */
async function guardadas(){
  const r = [];
  for (const k of await caches.keys()) if (k.startsWith("qi-")){
    const c = await caches.open(k), l = await c.match(LISTA);
    if (l) try { r.push([c, await l.json()]); } catch(e){}
  }
  return r;
}
async function guardar(c, velhas, nome){
  for (const [v, l] of velhas) if (l[nome] === ARQUIVOS[nome]){
    const r = await v.match(nome); if (r) return c.put(nome, r);
  }
  /* cache: "reload" baixa do servidor de novo; sem isso, a versão nova podia guardar arquivos velhos do cache do navegador (ex.: títulos antigos) */
  const r = await fetch(new Request(nome, {cache: "reload"}));
  if (!r.ok) throw new Error(nome + ": " + r.status);
  if (await impressao(await r.clone().arrayBuffer()) !== ARQUIVOS[nome]) throw new Error(nome + ": outra versão no servidor");
  return c.put(nome, r);
}
async function instalar(){
  const velhas = await guardadas(), c = await caches.open(CACHE), fila = Object.keys(ARQUIVOS);
  try {
    await Promise.all(Array.from({length: 6}, async () => { for (let n; (n = fila.shift()) !== undefined;) await guardar(c, velhas, n); }));
    await c.put(LISTA, new Response(JSON.stringify(ARQUIVOS), {headers: {"content-type": "application/json"}}));
  } catch(e){ fila.length = 0; throw e; }
}
self.addEventListener("install", ev => { ev.waitUntil(instalar().then(() => self.skipWaiting())); });
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("qi-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const req = ev.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  ev.respondWith(
    caches.open(CACHE).then(c => c.match(req, {ignoreSearch: true}).then(r => r || fetch(req)))
  );
});
