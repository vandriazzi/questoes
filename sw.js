/* Guarda o site e as provas no aparelho: abre na hora e funciona sem internet.
   A cada publicação muda a VERSAO; o aparelho baixa a versão nova em segundo plano e passa a usá-la
   na próxima vez que o site for aberto.
   Só baixa o que mudou (2026-12-23): ARQUIVOS = {nome: SHA-256 do conteúdo}. O que já está guardado com a mesma
   impressão é copiado; o resto vem do servidor e é conferido. Se um arquivo não conferir (servidor ainda com a versão
   velha), a instalação falha, a versão antiga segue valendo e o navegador tenta de novo na próxima abertura. */
const VERSAO = "3f814715ffe0";
const ARQUIVOS = {
 "./": "bd5241f378f2005b2713ed697edbdaa19ba525fc1208d653bb4d12d532883994",
 "provas/9eb08a64faf99f174758.bin": "6108c4fc7ae0ad95204c139131a1fac94cb73ac6d9571370162ceaf9d9a78846",
 "provas/8696a5c40abad4e71484.bin": "18152698d3ba52ed519b5f9f3c87502f33fdaeba40f55c1e86e1553d99c71e51",
 "provas/63658174f421b37341de.bin": "1494b85167121b9897c9639313e443bdeb3ea0e335bce15df2aa9ae901232238",
 "provas/a60fdc209358ebede978.bin": "af0c8b851267ec30aef7c1f92e2dc1b53b240be67da4609a012b5adadc0cc132",
 "provas/95df8a0bd9795edf674c.bin": "02d91c8a84a95e1af4fd918cccdd2ca930a9659811bb621aeb1e748c4c325d45",
 "provas/97296cbc36123f4aab80.bin": "b0d21aca6f5ce8c8a959541ed724942582796c1eec0a8078368c9185757f09b5",
 "provas/40f523cb74170edf0892.bin": "6ea9d91a60fa4b2df437a455741399a349d4490427939a845ff02f19980ebec7",
 "provas/103a622ffb01f0ccdd10.bin": "3b6a53e88544eb0d6a2e1f1916cf307545304d4bc429b5e019a569bc1cf73689",
 "provas/9ec9d21e2ab436be4b29.bin": "a8240216adfcfdafcdf65e357f573c95ba4d95c62df1c7ff3da76b10118bf4b6",
 "provas/f7b9adfb1d1bf28ffc28.bin": "0267ed20789bd8da990bb13ca5310670f14a57de32dfdd2e4ac972def97d67cb",
 "provas/1964f1a8e7fc93908fc0.bin": "897f8a8d9ed8fe7b4dc4efb38f4f46d8c23e0c56733d2bca85316164b4657afc",
 "provas/61575c51b55848303e69.bin": "db3e66526fa6acd56841e0c7a3d18622e9335be36cc3b4038d1236d72b4ae37a",
 "provas/10979fb3cef926f24ff5.bin": "c7806d84b3dc926e7e07cfff48df86a0c34e7fb1bac8adf802e0cb7bc42d0a26",
 "provas/8d0ac0341b1dbff39a3f.bin": "249bfaae729585e6adc818e60fda294346f44e76fbb0c80ab6d2085c97b39b01",
 "provas/12e42209d702b97a9992.bin": "5490a3b16c9f72aadbaa4d98565282ad29455eddf1a2f8b5d2f9e296286f7780",
 "provas/86b78d0698ca11bfea93.bin": "219225a6e4dd24c392b5d76eeee9074121a9a53cddb3f582d43e1b9418fd73fe",
 "provas/0c6a447ac2aa25a90bfa.bin": "f21b69c94c773935d708faceb969baca038f4604ecbbec02a818efbd0ec52aa1",
 "provas/c1980cc47573fe9bad28.bin": "7154fef82641ced7023ea3a563344503bfa11df8cadb3d4aae3d42908271a4e5",
 "provas/d17c1b3b1fa895f8a12c.bin": "293852fd180365bc291b06345cc41cab108649a47739132d222d303eeaafc809",
 "provas/2cf81ce4b0fc0b6a9a43.bin": "a107262404be37bbd037c2c0bc390844b70b692e0a34092828d921a8ea5e3304",
 "provas/d6e7ce6a167762d379f3.bin": "1ce68081c2fda05796d68d84b2d0fa18aa46c2cf294f6d58553004c7875f5e7d",
 "provas/03b1f0fec53026d4461c.bin": "1ff16f7cb097557754a98e1127391419fc5ef54f98ef86cbdfe581fae7e2f91c",
 "provas/8534e0f7c1e54a08075f.bin": "73210ebefd908ac068171d1df9253449cc91948f70c0ce4ca495009081afca6c",
 "provas/f2288a4aa7d149c8f058.bin": "ea0baa185f1eade378f25595ebac17334046b3ea3870a3f52c4daf5bf67bbc0d",
 "provas/95182fe7148801cda82a.bin": "f4c673080acba17e483bc190e54faae2316103d3d02f43db3bd14200bdfb19ef",
 "provas/9ef6bca1d217b1344a05.bin": "fa4d87961af79a692daadd7e22e737517799a0ebc3224ec9d0fcca382de5b2cd",
 "provas/607f1241a8157cd474ba.bin": "5f39bcd4f6162ad74a900d328e088c04c4ec281b236eb9bb4ecdd22bc55ccfb1",
 "provas/85959f1370340f7c9231.bin": "da7a771ef2e16778b7cc2e059e61e10baaec18a65001598b85e5dcaadc1c692f",
 "provas/eb60cb45ed9e959e498a.bin": "ce01b1f19aea1713f98fad667528c9c65e7c1a875d1deb280532794503b8da3e",
 "provas/bf5f8d1f4464e68e5505.bin": "0c16679eda8ff12c4311144912fa2765a92e02f2ebc35beebc200f0ef86f3da7",
 "provas/3f7c5f64b5dc8b549c24.bin": "c88ce7ca85a46ec617869b4b3086357471ac40102070693717580496830d42c4",
 "provas/1f0e7b5c0536f301de6f.bin": "fbc6c81f09ab4f1c4b001bb5bdf446232c748c151bba7aef10661eb525b66624",
 "provas/c93d532088e57f6cb98f.bin": "71db859854f1f4f5ac1db4badf7da2c5d92e0b546f9dca779872c7fbb190464c",
 "provas/0cccdd37ef0420a20e1e.bin": "f5591ece4bd308ed79bbc3f35b859ea4d687e98fc1b85d7f063ff0e3d59fa4e4",
 "provas/a4ef1698452de271bb91.bin": "ba7df029c14f22cf68a84abf4f8a1447d4cd4ef44149eb7a159d2f762c58e3e2",
 "provas/ec184dbecc02b38f46b8.bin": "a2652488b4b11cb1ef1e7e68d36c4b352e87ac1766ea9b888b25348fb36521c6",
 "provas/ec8676c1486b98a17f78.bin": "10f2a853cf2b00d86c985f5c8737caab73e72508252e21066b1d3a60812f7368",
 "provas/17bb91031648d3d808d8.bin": "ca7306d6159f024e4f26dbd5288f631e5c895e12b2ec5a07566e5dd81bfb237d",
 "provas/65cafec678caace67b68.bin": "5bc223c65e3c992f4f195e32d18b63480b0045a51d9d60ca00dd9a2bf9643a2b",
 "provas/1e7e0dd61fc8f47a8acb.bin": "c14c2396fb68ce0041f021277592f3f615b61e1d141c551f890bb2db43ea9dfd",
 "provas/fedd8d0314e0593c8c5d.bin": "fff2d4e7cc7603d3538d8c296646366d378131f4bffe58056e0142c452df02bc",
 "provas/cdc665ccdff1d7dc229f.bin": "cb9e26f666af2bb91efe680382bc2cde37bfbb14883503b735d22ed2d79b83f3",
 "provas/09511673f48d4c197409.bin": "8c891d3cc5239746bf21e7c9bcbe6f4ca23f558e5c723314e8618af3da024d3b",
 "provas/9b06fe93bde75cee3fac.bin": "09eb8d21fc121380637dfdc6c501caef7811a2ebd81e5f6b05e2e26e3c30482b",
 "provas/20ba7e9656191d17a3bd.bin": "c053c7ed60b263e436076a0969efb751b787db909f32f712c0dc1ecfb84218da",
 "provas/2323f79b854a7fbce5c0.bin": "1164396f1a06bc887c0f517ae265949e286995c0d81151a41c5d0856581534ec",
 "provas/ff43a25eeebd3b758ea8.bin": "f70b615f4447691fece8b684e59d423e13451ee570d119f5a74a25a879cc121d",
 "provas/ac90697132448afdc6c9.bin": "5c74adf3882d62577eab88071e1ea57ae88092f5d90ffa7e6511799543b0ddef",
 "provas/6ab6b5482a7c2af08ed7.bin": "3984807f08da8a035338927c4aac6b941ec39bcf000defb76ef066482d009ea2",
 "provas/319ab05993bff87fc251.bin": "ac3b28973bcbbcb39efff38150351100371cd101010c7110ebbfef59407f53ec",
 "provas/faf6000eb08e409a3c65.bin": "6ca2cfd20656ea0cfe99e19be486406480a5d427f44d8971f93571924aa05a61",
 "provas/61499c15b98d9881cc17.bin": "8db5a9ca22898d1bbcdda2093d665f88f9d5f199916e9fd32a4682486724d0b7",
 "provas/4f78e2a0e7e00356fd2e.bin": "7cf4e57a2fac1e24964d54ce56872a5e0dbdb44550bcb141db3d57429eb7e539",
 "provas/824c3925604f255ac8ca.bin": "c2c945d1e82d12a7048495bb9c4f9ea39d3b9883d2a93d93ea2cbb90202918a1",
 "provas/8d8cd68f8e1384a73a0b.bin": "fe41f4455a5966a0cb51c4b28263a9b1c685e68e6cceb5382242a581e7dd24e4",
 "provas/c41581582c912ad6f759.bin": "04099d876c9a2a15c7d546f09167ce5d58aca8e7bc8e72556dc4dbee053a5c0d",
 "provas/2b50668f754269042c77.bin": "1e64bbf252aec2d16fe1b4a3ec93f7dca5f7d828e2acfb9de675c645c1d500ec",
 "provas/8292a58679947cf715ce.bin": "276d3f55c1053af187be54826e756ef05b6d3c1639cab96c13bb9c4f7271346e",
 "provas/7f3a79a193ca7096160b.bin": "7b637cc2d0a52ce5d6ef8b3d4ab2095f1bad1a769d6179a92f71251a81c9f112",
 "provas/f62c7bdd300e0cc4fadf.bin": "455921b2ff4538b4535f8a52ec239dea07149441a513973138d8ea1226a7e303",
 "provas/b2f05cbc37658a7fe532.bin": "a514f3bca0c46b883f2554647551f4b07bfd9f7795d961edc5c0852108c8da53",
 "provas/5ffcf133fd1ff67f14ce.bin": "bf3f16df7e93e27c3e91481027bb6b26179bdabb1d378ceff4b091acad2c8e9b",
 "provas/8006c3fb1aa980c92f45.bin": "42d84be2af6124b567ecbe9dcf75ede349cde79aaf78343c235f543674ed6689",
 "provas/c289cb3287c8d3ad6cb4.bin": "5c3619ec645eb6f1cec8fc4e024cd9b3daa0bdd5126d84abd5a5ced0f07c8269",
 "provas/3fbcbbc66ec4a521840b.bin": "fb040d17b4a6420a289b4eed9ec48eba6c3e908395fa53d0528b433dbb372bed",
 "provas/c2a66adbc6bb3b25e2a8.bin": "f04e3568e52b4de863c4067aa0e803a0c55df0894b9870174915b523045770cb",
 "provas/ff255c553a5ae122d113.bin": "4800ed243bf3f6262877c726494aeab06ddbea7338525441554db4472446ace1",
 "provas/bb915230a6e1d69dfee8.bin": "3d7455e97d6ce8cc3b65baa5a63e5fbf44b301ba820b3e5d2de5980c930b1087",
 "provas/e745308dc5cfaf156ef4.bin": "d36c5164772cda1648b649617c64c25478cddec21f6cc025c766167198c687fc",
 "provas/c9b025c4ddb18cc136ca.bin": "557175bd253ba8a16a4541743d7fe42b127faba18fc5efc17481b4e3c8ac4cf1",
 "provas/ddfdfb944e8c48c96209.bin": "ddd8415306db444b2f132686763ea3b5156df25c23ea4e8255012c67680c3b97",
 "provas/a1a1a0393088a91f8741.bin": "f3c4c3cec49a2b3e06ed16b4d11019b490d5f14396a67ac6ecb70ed374a6685b",
 "provas/2989893eaa71ff85b41d.bin": "20c097e5f1e4943b766f90cabcd5e1b4625eea7a4f4a48e7b95032cdb81389a2",
 "provas/b45763c05a22d22c4c97.bin": "7ed2709c8eef4eba33007d8ab4e3783945994743121a8f105c7a3240da0c2a36",
 "provas/2ba4beaa775c7d0746ef.bin": "1928e50169f82e628884662023aef9cdeca070366a36b0af5e5bc362bacb2370",
 "provas/92b0b73ac031e6473015.bin": "3bf8b144e8b1e3d27c5946537e503302c576a75f66dce070f6a838f90ee8195b",
 "catalogo.bin": "04684394344a3c93af2136b4c81fa12f9830760351710420eabf943af5823811",
 "capas.bin": "acfb4a491a2e98df940f5347ae6812c840440ed280805ddb2af54b0b2ac26ecd",
 "cofre.json": "c79e1d23b18e62386cd41a6c925e1b9dfee6b88aa79c49024c810947570dde82",
 "index.html": "bd5241f378f2005b2713ed697edbdaa19ba525fc1208d653bb4d12d532883994",
 "privacidade.html": "5c7123f1bb8d5cbf99a5d8f566437ad8b747e613c6441b893b5ab7658bdbe55c",
 "prova.html": "bc33aae0bff091f4a2a9c923f366d43df318a412f5921862b3b06ce916001c4a",
 "motor.js": "4c7d04b5bf2ff6d8571c35a4735bcc8c7dfb5aba03aca6117bfb5d84277a7167",
 "idioma.js": "92ccd333041201139af5c17a38db16c906cf54ad791ba19fb83b90309ee7ed24",
 "site.js": "9f26d841f75647c8a83182ac90c5c49ba0f49b88948736d4794ecb17843bd9a5",
 "marcas.json": "d836358dd3900f6ff8f6c7eb180ca955a38bf0d5e84d92a135b51d896085cff7",
 "carregar.js": "107629a0ef353eff5c9c55ea8f1930ccebe4d32c7665022b825a8301393c457e",
 "nuvem.js": "eb3a2d221c2bc33a77940c90b48f1c0bb827d9f387074b7c7b7b144d1b8b4766",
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
