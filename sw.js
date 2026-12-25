/* Guarda o site e as provas no aparelho: abre na hora e funciona sem internet.
   A cada publicação muda a VERSAO; o aparelho baixa a versão nova em segundo plano e passa a usá-la
   na próxima vez que o site for aberto.
   Só baixa o que mudou (2026-12-23): ARQUIVOS = {nome: SHA-256 do conteúdo}. O que já está guardado com a mesma
   impressão é copiado; o resto vem do servidor e é conferido. Se um arquivo não conferir (servidor ainda com a versão
   velha), a instalação falha, a versão antiga segue valendo e o navegador tenta de novo na próxima abertura. */
const VERSAO = "a243728c896c";
const ARQUIVOS = {
 "./": "9a6f33d5ac31c8bce0320973a05d3256c3ebd7fd7ebdd2ff546bac8c7809b43d",
 "provas/9eb08a64faf99f174758.bin": "2271fc387b8bd05c0ab2f98cd335aaf8be1f90f4560675c7638754af04d3a066",
 "provas/8696a5c40abad4e71484.bin": "7bfe3cc761664f265464b832d6a4fbc26eda0edac9fab0815ab3133b60f887ff",
 "provas/63658174f421b37341de.bin": "bae307875fb7eadfe2af50b0644a9c5732b2e047657fb95e45ad7d7265132333",
 "provas/a60fdc209358ebede978.bin": "af0c8b851267ec30aef7c1f92e2dc1b53b240be67da4609a012b5adadc0cc132",
 "provas/9ec9d21e2ab436be4b29.bin": "b97a35cd34d99c2e22c33e0be3730a99c2f86c644c294ab36af08c8c4b07d0cc",
 "provas/f7b9adfb1d1bf28ffc28.bin": "dd02c8af360ee244c7cd3ed514e291050adee21b8570fb92f37605ee5315780d",
 "provas/1964f1a8e7fc93908fc0.bin": "43547640e0019bda472ffa7d00edfa88907348a29f0c1f9aae15db46b0c6c808",
 "provas/61575c51b55848303e69.bin": "945659b629e3cc4ce332717c1ae1cc5aa9fd7e306748687616bcc56b6bd07cf8",
 "provas/10979fb3cef926f24ff5.bin": "0e3ae192524defee17ed627115eb341d7b3b69ea476bf3a476dd0ea78ef55d07",
 "provas/8d0ac0341b1dbff39a3f.bin": "e7dde2c375df3c622f65fa0f738041cf7955dc3fb355cad44b685d6531b2c45c",
 "provas/12e42209d702b97a9992.bin": "bf797dd2d1701b5b79529556f4a2b715ff90cd05b1386da4edc1abd5bfb1ec4a",
 "provas/86b78d0698ca11bfea93.bin": "65bec07146797db1c2bdab971f630442e39b7eb8180d224cd8ce610306fb72b7",
 "provas/0c6a447ac2aa25a90bfa.bin": "6449c7b523944ae21c9b048233daee886e7c9c6ca4986aeaa5872aad9b7a8d36",
 "provas/f2288a4aa7d149c8f058.bin": "927bfea281ae09928b2230297c4023266f1e7329feababe02175956693ec14e3",
 "provas/95182fe7148801cda82a.bin": "de0381bebca5959ce2927b0052a9405174360926f45293a1a6a0a055ab8b4db7",
 "provas/9ef6bca1d217b1344a05.bin": "c723dd11bcda6b0526142f3ab7b75dfe28ed60df9153ac631ba4a2e640ad04b8",
 "provas/607f1241a8157cd474ba.bin": "f900b71da406525dbd271012789e1d9105a9034e486c4c2985121d9032cbfa55",
 "provas/85959f1370340f7c9231.bin": "4ec1cce834b88f6c958aad1ea8477dbf58d5ef4f11a79f979854523e78dd1282",
 "provas/eb60cb45ed9e959e498a.bin": "2b82dc8b54262389c6f70e2dd4c911a5743e5cb16ce252cdfd72c43a0f28640d",
 "provas/bf5f8d1f4464e68e5505.bin": "f49e705edbe037c5f3447f23812c0eea6078bf136b1badfc68484667f0e70374",
 "provas/3f7c5f64b5dc8b549c24.bin": "ee8f9ff1ff206d714b13ab637942f2739ade5533691e3e2ed04ce50a2520390b",
 "provas/1f0e7b5c0536f301de6f.bin": "1bd14dc2759677240c00d12d700054455ed02a0c9ece65674cbb8dc30c8721e1",
 "provas/c93d532088e57f6cb98f.bin": "71db859854f1f4f5ac1db4badf7da2c5d92e0b546f9dca779872c7fbb190464c",
 "provas/0cccdd37ef0420a20e1e.bin": "f5591ece4bd308ed79bbc3f35b859ea4d687e98fc1b85d7f063ff0e3d59fa4e4",
 "provas/a4ef1698452de271bb91.bin": "ba7df029c14f22cf68a84abf4f8a1447d4cd4ef44149eb7a159d2f762c58e3e2",
 "provas/ec184dbecc02b38f46b8.bin": "3edf0987a24fda673d130379d5482addd0c81e8dc82a3a2b81a9dcb3d4f8b266",
 "provas/ec8676c1486b98a17f78.bin": "10f2a853cf2b00d86c985f5c8737caab73e72508252e21066b1d3a60812f7368",
 "provas/17bb91031648d3d808d8.bin": "ca7306d6159f024e4f26dbd5288f631e5c895e12b2ec5a07566e5dd81bfb237d",
 "provas/65cafec678caace67b68.bin": "5bc223c65e3c992f4f195e32d18b63480b0045a51d9d60ca00dd9a2bf9643a2b",
 "provas/1e7e0dd61fc8f47a8acb.bin": "7df45c49d082f12f96bee29786e5ddd7288962717615fd82fccaa0be4afbb96d",
 "provas/fedd8d0314e0593c8c5d.bin": "42c2f3d97c9b25c9a411024059c7acd8d94e5ac36eaafb7106c6eac164389eb3",
 "provas/cdc665ccdff1d7dc229f.bin": "242cfa71f811902eed3587dd81e03768c0176064633372cb0db8f008ed4a5e9d",
 "provas/09511673f48d4c197409.bin": "7173593fe8c6ee85e2761c1cf2e30289e8b9d1452ca0e9c5d4886f3d3ec35f8e",
 "provas/9b06fe93bde75cee3fac.bin": "87e3fd57c4ee11324084952fb86b0d62e44c5ae5e6452c553088baa9a6d9b25f",
 "provas/20ba7e9656191d17a3bd.bin": "99ac03729c55281384423dedd6c456c8b7a285527a1a0d209c32d66ecb73bdd7",
 "provas/2323f79b854a7fbce5c0.bin": "7a34f28a80fa4bf5a9019d121c65f0a8110e0f96b82603379cf7649e10cf698e",
 "provas/ff43a25eeebd3b758ea8.bin": "15e3b9c5c6df41b3b9f86bcc8f7182fab13b596b762462c0b34145009c492dc5",
 "provas/ac90697132448afdc6c9.bin": "350fa1acf63dc27cedb43abecc7faf8d0df874947b352f4798613794b537a820",
 "provas/6ab6b5482a7c2af08ed7.bin": "02ac3ed6d280916ff259a4646bccf6bf53d181d26918cbb6f5ea95237a73701b",
 "provas/319ab05993bff87fc251.bin": "4211d7458b09c4fd737a75094d97c2fed69ba435ebdd1395b2228fe41a8b5406",
 "provas/faf6000eb08e409a3c65.bin": "18cdf5dc2e883388dcffa86b0ed1cae0aee32803e6583aa5f64691eb35e3ab7e",
 "provas/61499c15b98d9881cc17.bin": "7bbd9024c7fc47c10a08323d48925b912c2c013eb5d2ee2c7f2a7946807ccad5",
 "provas/4f78e2a0e7e00356fd2e.bin": "63d38e37a8a70a48c59d8194d047673d98b021cbb2721aaea22574cba5ed13d3",
 "provas/824c3925604f255ac8ca.bin": "2c46c50d1ae680e2e0da4c9db72f945f0c01c59e2776191bd9bbb046cfcc8d3a",
 "provas/8d8cd68f8e1384a73a0b.bin": "ada7d4cf5c5008a8c4536f05b5e6cd316ce10b13a6302c3abac15175a5a5b08e",
 "provas/c41581582c912ad6f759.bin": "b80b37059f4a4fd9361b19088afb30951075435c91f0dbc77f81cfe3886df172",
 "provas/2b50668f754269042c77.bin": "5aa4925ce58b57fe2ff514087b03c961cc6a750cda43102f7acb1a44063393bb",
 "provas/8292a58679947cf715ce.bin": "51266059d6767890bceaa54e1bca2fe9e8a04137b2dcd2a45bd31badbe3c96fa",
 "provas/7f3a79a193ca7096160b.bin": "fa611676a70a629df2d431c52caa93785fee07af5a1bea4f3c0084e19a1e5113",
 "provas/f62c7bdd300e0cc4fadf.bin": "2018c30df8affc9dd2c875749b1270dbb35564cd3df44720fdb3edd68d693b1f",
 "provas/b2f05cbc37658a7fe532.bin": "5a0bf2ca28313dd0f376b55ca33ecb17537050a7d4207e9a3b8710e323e732f2",
 "provas/5ffcf133fd1ff67f14ce.bin": "1d3e9eaf1098530049dcb8e2f22b453193af9f8abe2be8069c7e174847be59fb",
 "provas/8006c3fb1aa980c92f45.bin": "d061bb2be42d737044a3749a59437050debd9d346d041a6a342c7fbf435ff507",
 "provas/c289cb3287c8d3ad6cb4.bin": "f3e1fdb962ce580e9c5cf7c2bbe5669bf3919053523b73720b41052b772e5f6b",
 "provas/3fbcbbc66ec4a521840b.bin": "93fdc4b4792bb9786c05fa9ada1ca3ed81457d5230226c1b0557360bb3ad60ff",
 "provas/c2a66adbc6bb3b25e2a8.bin": "4aef276ce97a91656ff3487ad2c183ac0bfa4c970856b98117fb61ac0026a1b2",
 "provas/ff255c553a5ae122d113.bin": "4800ed243bf3f6262877c726494aeab06ddbea7338525441554db4472446ace1",
 "provas/bb915230a6e1d69dfee8.bin": "91714aa92e76b9261c2875634361bfb1b03af0369359869e17d3f6a4c5acab36",
 "provas/e745308dc5cfaf156ef4.bin": "3f40cd4586017e083eb7649fff675c0d9c83c5a9bdb4fc8e220768a9ce6640d5",
 "provas/c9b025c4ddb18cc136ca.bin": "45e70c8d2d46fb9380839c96e43065d87f39ac3e1b537a5f9742d5053e49848c",
 "provas/ddfdfb944e8c48c96209.bin": "28037b65c1a2e3bad5ff064c9e526696d1ddcfb7fee10d842d5b4f5cfc86de79",
 "provas/a1a1a0393088a91f8741.bin": "96eabc826092944f400a93d4831d0223b234d3a0f1b66fbbc64f4a92cdf7ed83",
 "provas/2989893eaa71ff85b41d.bin": "886cd298b15218df588db628d540081f9034ff54ae295905f9da2676648bb087",
 "provas/b45763c05a22d22c4c97.bin": "3acc4c9031c51db6e50689daca06b67af0e987ebb057dd2fbf81ec62fd421c92",
 "provas/2ba4beaa775c7d0746ef.bin": "47f3eb31471733c325bd6766a798f1542af83a58de6ff24732f35343dc7b0832",
 "provas/92b0b73ac031e6473015.bin": "49c18dd015a09996d8338024a9808134f4a11867cc9d2d6d0bcb3ea35518ea51",
 "catalogo.bin": "56e51cebc3e4bd4b719a9fa331d9989efc2a8bac291dccbc3ef5cc4188a27235",
 "capas.bin": "3ca1117f614ba5b69842d7e0cc764e74c01685278d87d686f1c7721e5ecd5bf2",
 "cofre.json": "c79e1d23b18e62386cd41a6c925e1b9dfee6b88aa79c49024c810947570dde82",
 "index.html": "9a6f33d5ac31c8bce0320973a05d3256c3ebd7fd7ebdd2ff546bac8c7809b43d",
 "privacidade.html": "0ba94bd0498aa81c2a8918a58dc05351ed4ea4ba20925bc5dab15d9bd1649766",
 "prova.html": "2a37801bbdc39f77b7685567b9148c6aead1c1d0a02bc50f3d5d0c5220879360",
 "motor.js": "711f2d5b22174d96273750e8de7e62452ccf1be80b1a9918c69e7ac62e5b7f4b",
 "idioma.js": "ac6fb09da18553867e700d9c38c390515501bb86945fe052825795c444d3712e",
 "site.js": "477f7e04f9ded4d6418c539021f3a8dd27e874cfadfb0f5a8bd17cb88c5d86ad",
 "carregar.js": "15dc30a32a86fce236fa420a1b92a2cfc0ec98c861f2a179d7175396f352b29b",
 "nuvem.js": "a8baa1372966c035c1caa828a25e7f76a011cd90d6e01dc520b45431ac86987b",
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
