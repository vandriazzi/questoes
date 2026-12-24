/* Guarda o site e as provas no aparelho: abre na hora e funciona sem internet.
   A cada publicação muda a VERSAO; o aparelho baixa a versão nova em segundo plano e passa a usá-la
   na próxima vez que o site for aberto.
   Só baixa o que mudou (2026-12-23): ARQUIVOS = {nome: SHA-256 do conteúdo}. O que já está guardado com a mesma
   impressão é copiado; o resto vem do servidor e é conferido. Se um arquivo não conferir (servidor ainda com a versão
   velha), a instalação falha, a versão antiga segue valendo e o navegador tenta de novo na próxima abertura. */
const VERSAO = "e06b8cfe6e8a";
const ARQUIVOS = {
 "./": "cce4433a23d9fa386b207ff1a333b00a6307f2c5f2a4b3f94f94ce1330560aa4",
 "provas/9eb08a64faf99f174758.bin": "2271fc387b8bd05c0ab2f98cd335aaf8be1f90f4560675c7638754af04d3a066",
 "provas/8696a5c40abad4e71484.bin": "b541f930c8f1ec1e7f34d9f236f3940939d9ec93a503eef770e8a043e5a8f614",
 "provas/63658174f421b37341de.bin": "6d78f19cebbbe3a2140d44c29d460fe14edba1096f0793436ae968574b558cd8",
 "provas/a60fdc209358ebede978.bin": "af0c8b851267ec30aef7c1f92e2dc1b53b240be67da4609a012b5adadc0cc132",
 "provas/9ec9d21e2ab436be4b29.bin": "d469b76f7b715d643d02cc31e42f35a6886ad87a81a03e29338c10f9fbe76115",
 "provas/f7b9adfb1d1bf28ffc28.bin": "dd02c8af360ee244c7cd3ed514e291050adee21b8570fb92f37605ee5315780d",
 "provas/1964f1a8e7fc93908fc0.bin": "43547640e0019bda472ffa7d00edfa88907348a29f0c1f9aae15db46b0c6c808",
 "provas/61575c51b55848303e69.bin": "83ce4f6a6067a574bb3e86a3954b197f89b562916197a4c714e93fa99da59109",
 "provas/10979fb3cef926f24ff5.bin": "07e4dca8113d953c4db36e5683884781ec4a465caa7bc9af7fb8fbe33632ef59",
 "provas/12e42209d702b97a9992.bin": "6ba41570ad858223c78271c994d78179f5cd932a23704f659ee90b481cbb7e28",
 "provas/86b78d0698ca11bfea93.bin": "029e5d02197ffc0ab4e4b573bf1b7c1818e43bd974f4f6401ec95dbb46aac172",
 "provas/0c6a447ac2aa25a90bfa.bin": "f497bd967b5f751dfff85592a51b4314ffac8ef62cc19c0cc606ad165cfde31f",
 "provas/f2288a4aa7d149c8f058.bin": "40ef86d93198f697362ffc8d3c042f443a0ea31b2acb409666fa34cd0282f70a",
 "provas/95182fe7148801cda82a.bin": "bf64f883249ea5c0c3fbb6ea12ca6fb9a285e95dcf78c25085a1f6c206bd0ab6",
 "provas/9ef6bca1d217b1344a05.bin": "abe1062ac17a8f6f553d81d84d41cbcb344f1807fc67acaa85009c2f9f70c9a9",
 "provas/607f1241a8157cd474ba.bin": "7d211c75113fb42e46f4e9de16829dae52fa292b52618507f9d363728ebd1a0c",
 "provas/85959f1370340f7c9231.bin": "b9a247607ef8fbfca0434721b7a3840d2e0aff8ff9e019c00e218006017544c4",
 "provas/eb60cb45ed9e959e498a.bin": "3de893d61d602a7499e268d184532e7ce22ec9f4e81208ce3b15e38276e4a8eb",
 "provas/bf5f8d1f4464e68e5505.bin": "c9b6eb7fd3ee0579414c9a1bcea60235d9ebd6c02dcc8877085f0282a54e58ee",
 "provas/3f7c5f64b5dc8b549c24.bin": "ee8f9ff1ff206d714b13ab637942f2739ade5533691e3e2ed04ce50a2520390b",
 "provas/1f0e7b5c0536f301de6f.bin": "1bd14dc2759677240c00d12d700054455ed02a0c9ece65674cbb8dc30c8721e1",
 "provas/c93d532088e57f6cb98f.bin": "71db859854f1f4f5ac1db4badf7da2c5d92e0b546f9dca779872c7fbb190464c",
 "provas/0cccdd37ef0420a20e1e.bin": "f5591ece4bd308ed79bbc3f35b859ea4d687e98fc1b85d7f063ff0e3d59fa4e4",
 "provas/a4ef1698452de271bb91.bin": "ba7df029c14f22cf68a84abf4f8a1447d4cd4ef44149eb7a159d2f762c58e3e2",
 "provas/ec184dbecc02b38f46b8.bin": "3edf0987a24fda673d130379d5482addd0c81e8dc82a3a2b81a9dcb3d4f8b266",
 "provas/ec8676c1486b98a17f78.bin": "40fda2c6d5bed41c6aeca70fa07c333b8f408e31f38dbd98ae7d5f4d7f2eafa3",
 "provas/17bb91031648d3d808d8.bin": "6becc5026d9fe0bb427a74951717708695fd8e61eb2c3a18c1803f387e7fa6c8",
 "provas/65cafec678caace67b68.bin": "5bc223c65e3c992f4f195e32d18b63480b0045a51d9d60ca00dd9a2bf9643a2b",
 "provas/1e7e0dd61fc8f47a8acb.bin": "5cefe716447c8e92edce5898352cca6aea250962ea4c44d029c938a1c79eef00",
 "provas/fedd8d0314e0593c8c5d.bin": "301a6f4f81b41e5db4ccd6e47dc844b99e4a8e3933c453262e076c7e6d22b5b1",
 "provas/cdc665ccdff1d7dc229f.bin": "82afe5b5354ecf3dabcc327c8d02faa58386e875156abcb00b39ffbb6f3b1230",
 "provas/09511673f48d4c197409.bin": "ffb8761c4ec3feac640496cad1512bb9775ac1fa302e1fa5dd55e99a73f457ae",
 "provas/9b06fe93bde75cee3fac.bin": "87e3fd57c4ee11324084952fb86b0d62e44c5ae5e6452c553088baa9a6d9b25f",
 "provas/20ba7e9656191d17a3bd.bin": "fc5b0a81cf503e0898036c61024345d62436ae8bed24f16d992a8625bff52f77",
 "provas/2323f79b854a7fbce5c0.bin": "7a34f28a80fa4bf5a9019d121c65f0a8110e0f96b82603379cf7649e10cf698e",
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
 "provas/ff255c553a5ae122d113.bin": "4800ed243bf3f6262877c726494aeab06ddbea7338525441554db4472446ace1",
 "provas/bb915230a6e1d69dfee8.bin": "46bb4cb4d2d7c545c538fd22974a23e5b1dfc18aec26eb1410db7182a8093211",
 "provas/e745308dc5cfaf156ef4.bin": "150acc244960a3bb3b385a19fa1f19115f3a77c975c284f6eb0a8a47bff266e1",
 "provas/c9b025c4ddb18cc136ca.bin": "fa9031dc092db4faa412aee5f0ffdd68dd0d43fea06cd5e34f8b6b284f946e66",
 "provas/ddfdfb944e8c48c96209.bin": "f135cc1e31866eadda37635f8ea78c7a7d0146c04efdf7c3da2c503a73047e34",
 "provas/a1a1a0393088a91f8741.bin": "4fbae3156e3cf78a41222c2813640f8e6bb8426c2e9ce0a25bd7d9819ba14d74",
 "provas/2989893eaa71ff85b41d.bin": "1855e50ff98bc5e8d26b2105e458d79d2d6f736da85747ca61d26a9185605447",
 "provas/b45763c05a22d22c4c97.bin": "d437b4519e9a0a7e7e835b76a3061dd7391e9a1844fbb7c3dee44640578dd1be",
 "provas/2ba4beaa775c7d0746ef.bin": "0dd6bbfe669e84230f9464ec15ceeed6c53afea6c45ff939dc8ab5298cd99dce",
 "provas/92b0b73ac031e6473015.bin": "049f15422dd76729c24f1f547cca3bc8e69831445c184d3319e0c6f944ab5516",
 "catalogo.bin": "7a02fa73607910710b044e8b28221e0b8e8bab99c9cd36fd35045bf2f3189e68",
 "capas.bin": "6863252e2234bd4f7290ea8122332c627851b68974e0af1332d069bcb121605c",
 "cofre.json": "c79e1d23b18e62386cd41a6c925e1b9dfee6b88aa79c49024c810947570dde82",
 "index.html": "cce4433a23d9fa386b207ff1a333b00a6307f2c5f2a4b3f94f94ce1330560aa4",
 "privacidade.html": "312610d02d30758a3ea8117814038472905b9ffdda952b4e247b5134c54be0e6",
 "prova.html": "0f25a50bb543a2213f61ca75aa12360232775530e86e760b428fb74c37ca5fb2",
 "motor.js": "6db1d554127fb4a38fce42e43fdbe465247a99955f845254ab2fc75294170bee",
 "idioma.js": "ac609d215fbceeecb6a482f534139e861a226cc08e77b8ed33b51bb20694012b",
 "site.js": "9cf45303e59a927fa0d05f46b8aa755fef480991e15e82d7dd0cc25a7145f296",
 "carregar.js": "90e291c0d6c2d2073e7b786e214c080f0aa339b31aa795b5a3ad83ea927bdd88",
 "nuvem.js": "c5d2c97bf1af61fa8b991afed2b377f062208dfec02df23e0f948c60421055fa",
 "copia.js": "ce427527828ae29c8a32f66f41778c5f571a9636517c01ce494eecc8c95646ed",
 "anotar.js": "dbb9f6ad8db82b2441a0d6672291a7d56683fa3cab84615a1d109cf1e10be055",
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
