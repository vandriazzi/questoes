/* Guarda o site e as provas no aparelho: abre na hora e funciona sem internet.
   A cada publicação muda a VERSAO; o aparelho baixa a versão nova em segundo plano e passa a usá-la
   na próxima vez que o site for aberto.
   Só baixa o que mudou (2026-12-23): ARQUIVOS = {nome: SHA-256 do conteúdo}. O que já está guardado com a mesma
   impressão é copiado; o resto vem do servidor e é conferido. Se um arquivo não conferir (servidor ainda com a versão
   velha), a instalação falha, a versão antiga segue valendo e o navegador tenta de novo na próxima abertura. */
const VERSAO = "26901ad5bc0b";
const ARQUIVOS = {
 "./": "ea4458d6504266e56458fbf9f74fe096223e2daa2f2cafef89931477b1048185",
 "provas/9eb08a64faf99f174758.bin": "4d3694db955a6097edf278c7741f7c71b0320f84bb893d2a69fe6864efd9f2fb",
 "provas/8696a5c40abad4e71484.bin": "18152698d3ba52ed519b5f9f3c87502f33fdaeba40f55c1e86e1553d99c71e51",
 "provas/63658174f421b37341de.bin": "1494b85167121b9897c9639313e443bdeb3ea0e335bce15df2aa9ae901232238",
 "provas/a60fdc209358ebede978.bin": "af0c8b851267ec30aef7c1f92e2dc1b53b240be67da4609a012b5adadc0cc132",
 "provas/95df8a0bd9795edf674c.bin": "a873e2bef82bc6df7854f394c26e10e09a4d3fd79d9934af4e750cdeb86cd7e6",
 "provas/97296cbc36123f4aab80.bin": "56265af3ffcfe06f71f45cc66aac2d67e13ca47431513836dc1e48be32b244c6",
 "provas/40f523cb74170edf0892.bin": "6ea9d91a60fa4b2df437a455741399a349d4490427939a845ff02f19980ebec7",
 "provas/103a622ffb01f0ccdd10.bin": "3b6a53e88544eb0d6a2e1f1916cf307545304d4bc429b5e019a569bc1cf73689",
 "provas/9ec9d21e2ab436be4b29.bin": "33746cf230b298af2b0183a0e7adf0340b6402ecee0485a25086804381ce9890",
 "provas/f7b9adfb1d1bf28ffc28.bin": "cc4f9c59430eeeead06504e24d5ae31060c2f8e8ac559596306fb8ab794d969f",
 "provas/1964f1a8e7fc93908fc0.bin": "dff5068e4e28eeb3a2f1c56cd5d6af0af1d0d70c0f9f853d0fe8ca7d705410df",
 "provas/61575c51b55848303e69.bin": "efc88debb1774824e48086231a9914ee6ea368ed83a5c5270edabb50e6b34366",
 "provas/10979fb3cef926f24ff5.bin": "81bd5a0a0b656ea375741fa504b48c9502c82d4321e5623023c51ae2f54d3b84",
 "provas/8d0ac0341b1dbff39a3f.bin": "540b5efd1da04ba1c2e89dddf20606644ad107357bebaccc4a0149366c594abd",
 "provas/12e42209d702b97a9992.bin": "fe51e33f9d4d3689eda027b5178497b0c1026ed5710466619ac533a64626712c",
 "provas/86b78d0698ca11bfea93.bin": "ff6126db866e2437c1c3c5b86f413711ca0b0dfcb6fa405bb2c5305fef6b45fe",
 "provas/0c6a447ac2aa25a90bfa.bin": "d9d53dcbc641ced45b222056df00165fa07b76ba87b3e1d41ac2592546e35cf9",
 "provas/4381400b1f341189eaf8.bin": "6a3f1faa4a82710cd3925afca3b146a25a05dda8af936de1200c237aa124e86f",
 "provas/3ef53ea9da6892ef0a18.bin": "311912ccdb3424dd4ad338c1e44665fd3fb3004fbc3ca7d0cf6feecbca8a2482",
 "provas/fe1da2fdc96a28921f9c.bin": "b386ff503a9447dbf43287f57b0b7d637f1304e0da2016b1a689b1e191d06397",
 "provas/18bddeef047a9aa714bc.bin": "7cf3f51b5bc88da721c61e7094ab15c5d60550b8b1577386e895e7572923001f",
 "provas/96eae0ac959bc77edad2.bin": "1b956915a18b6c750818495065cbf6a817762377711a9043d0bb866264e1fec0",
 "provas/abc6894c48debe32b358.bin": "42240bc2ba54d1cd2046ef44bf16dfaf62f5c9ce7d372511700b23de8a1e7d2a",
 "provas/6be5fb22ab91104b7d91.bin": "2343f9f1a1d8d0ae9533c349c4e919605f3c0ea9e4de90da57bf27f91065b539",
 "provas/7e5e428cdfadc9872b70.bin": "5b7f8c4c1069a56c0576a3c667e7053eca7a218403d31a5bbd96af42853c2d9b",
 "provas/75192412ece06b0b7ba1.bin": "e6ba43406aa08fa79840771314e2adde8263612aacfe88d438f7d83782187a04",
 "provas/3cc590bf7a3e55807e7e.bin": "04972bafaa1d9c87d8e28a1082ae0afee76873abd2548cbe1393793384164c36",
 "provas/c1980cc47573fe9bad28.bin": "7154fef82641ced7023ea3a563344503bfa11df8cadb3d4aae3d42908271a4e5",
 "provas/d17c1b3b1fa895f8a12c.bin": "293852fd180365bc291b06345cc41cab108649a47739132d222d303eeaafc809",
 "provas/2cf81ce4b0fc0b6a9a43.bin": "a107262404be37bbd037c2c0bc390844b70b692e0a34092828d921a8ea5e3304",
 "provas/d6e7ce6a167762d379f3.bin": "1ce68081c2fda05796d68d84b2d0fa18aa46c2cf294f6d58553004c7875f5e7d",
 "provas/03b1f0fec53026d4461c.bin": "3657ac3f492e85e07a58848913ae7eb8e9f2256bdc519d7b3d22cb5d2cee6fbb",
 "provas/8534e0f7c1e54a08075f.bin": "fb7da1d7747f4782face5270d8f40bf67526474a07cc0b8273c1c25a5e9d4e77",
 "provas/f2288a4aa7d149c8f058.bin": "ea0baa185f1eade378f25595ebac17334046b3ea3870a3f52c4daf5bf67bbc0d",
 "provas/95182fe7148801cda82a.bin": "f4c673080acba17e483bc190e54faae2316103d3d02f43db3bd14200bdfb19ef",
 "provas/9ef6bca1d217b1344a05.bin": "fa4d87961af79a692daadd7e22e737517799a0ebc3224ec9d0fcca382de5b2cd",
 "provas/607f1241a8157cd474ba.bin": "5f39bcd4f6162ad74a900d328e088c04c4ec281b236eb9bb4ecdd22bc55ccfb1",
 "provas/85959f1370340f7c9231.bin": "da7a771ef2e16778b7cc2e059e61e10baaec18a65001598b85e5dcaadc1c692f",
 "provas/eb60cb45ed9e959e498a.bin": "ce01b1f19aea1713f98fad667528c9c65e7c1a875d1deb280532794503b8da3e",
 "provas/bf5f8d1f4464e68e5505.bin": "876c9ce6fbe0cb469b211e0cddabbb82c2044196587e9b3018272cbfa2a2fe80",
 "provas/3f7c5f64b5dc8b549c24.bin": "43b72edd74edfdf34d41a04b3c37f22eb80999c55f5cc718cf7effc842c04b36",
 "provas/1f0e7b5c0536f301de6f.bin": "fbc6c81f09ab4f1c4b001bb5bdf446232c748c151bba7aef10661eb525b66624",
 "provas/c93d532088e57f6cb98f.bin": "71db859854f1f4f5ac1db4badf7da2c5d92e0b546f9dca779872c7fbb190464c",
 "provas/0cccdd37ef0420a20e1e.bin": "f5591ece4bd308ed79bbc3f35b859ea4d687e98fc1b85d7f063ff0e3d59fa4e4",
 "provas/a4ef1698452de271bb91.bin": "ba7df029c14f22cf68a84abf4f8a1447d4cd4ef44149eb7a159d2f762c58e3e2",
 "provas/ec184dbecc02b38f46b8.bin": "a2652488b4b11cb1ef1e7e68d36c4b352e87ac1766ea9b888b25348fb36521c6",
 "provas/ec8676c1486b98a17f78.bin": "10f2a853cf2b00d86c985f5c8737caab73e72508252e21066b1d3a60812f7368",
 "provas/17bb91031648d3d808d8.bin": "ca7306d6159f024e4f26dbd5288f631e5c895e12b2ec5a07566e5dd81bfb237d",
 "provas/65cafec678caace67b68.bin": "5bc223c65e3c992f4f195e32d18b63480b0045a51d9d60ca00dd9a2bf9643a2b",
 "provas/1e7e0dd61fc8f47a8acb.bin": "f5782214ad69b4eb3f9580fe144b2b86fab477957a8bcba4f197aa834f0ae859",
 "provas/fedd8d0314e0593c8c5d.bin": "117d64a793f97f9c3c77bccfe00e0ab3671998ef301740783fbb9892228ce267",
 "provas/cdc665ccdff1d7dc229f.bin": "4083e94a3e40753184e05b3b08ec67424ec0151b9a7c07396406aebe04b9e838",
 "provas/09511673f48d4c197409.bin": "b9f68823352b0c816f942c66bae4c46503254da8f8b822a278b02315cb8acc85",
 "provas/9b06fe93bde75cee3fac.bin": "dd110201a48b7e4138b65f576c6799f901a74e7ce6f8fc3197e397a60bf96688",
 "provas/20ba7e9656191d17a3bd.bin": "97a2231b0a112c71b7e68417ad89e0bd1af47ef442b489fde466df8282b94cd8",
 "provas/2323f79b854a7fbce5c0.bin": "7cfe3bbebbafe7569b79920adff1ef768ace5521589254ec9c3171e67d11cefa",
 "provas/ff43a25eeebd3b758ea8.bin": "8632035f254625f30db5d8869454ea2474a9f244aab100ae541ed3ea02dbba21",
 "provas/ac90697132448afdc6c9.bin": "a1c23b6ab47051982dad6c3785d4dd92d8de9bf8ef8d9ee98cf4e3aa9835300c",
 "provas/6ab6b5482a7c2af08ed7.bin": "3984807f08da8a035338927c4aac6b941ec39bcf000defb76ef066482d009ea2",
 "provas/319ab05993bff87fc251.bin": "a8a9bd913b12e58d281ae502c739deb5be7b8c1f9dbb3e669f1f6b1903908310",
 "provas/faf6000eb08e409a3c65.bin": "61845de09487e52f556da09f19fd871e83a29d6a5e8cc85775ab84e444e88bfa",
 "provas/61499c15b98d9881cc17.bin": "8db5a9ca22898d1bbcdda2093d665f88f9d5f199916e9fd32a4682486724d0b7",
 "provas/4f78e2a0e7e00356fd2e.bin": "7cf4e57a2fac1e24964d54ce56872a5e0dbdb44550bcb141db3d57429eb7e539",
 "provas/824c3925604f255ac8ca.bin": "c2c945d1e82d12a7048495bb9c4f9ea39d3b9883d2a93d93ea2cbb90202918a1",
 "provas/8d8cd68f8e1384a73a0b.bin": "fe41f4455a5966a0cb51c4b28263a9b1c685e68e6cceb5382242a581e7dd24e4",
 "provas/c41581582c912ad6f759.bin": "04099d876c9a2a15c7d546f09167ce5d58aca8e7bc8e72556dc4dbee053a5c0d",
 "provas/2b50668f754269042c77.bin": "1e64bbf252aec2d16fe1b4a3ec93f7dca5f7d828e2acfb9de675c645c1d500ec",
 "provas/8292a58679947cf715ce.bin": "276d3f55c1053af187be54826e756ef05b6d3c1639cab96c13bb9c4f7271346e",
 "provas/7f3a79a193ca7096160b.bin": "289a6da2f103ab5b0858b09c1c24ec317685b7023edba443ce98b86421e894c9",
 "provas/f62c7bdd300e0cc4fadf.bin": "0fe8312ed46ffbe2af33bd47a9883b607bce7b7c0e12d32e5d111734f940261c",
 "provas/b2f05cbc37658a7fe532.bin": "da5e147b0fef39b4d4ab4574482e5f8879165e0e00ae58d6c53b5a6e9ea9b117",
 "provas/5ffcf133fd1ff67f14ce.bin": "ce74f4ea631ee9962326b2f5f123fe21dd3389262047d061449a98ceb86055ff",
 "provas/8006c3fb1aa980c92f45.bin": "42d84be2af6124b567ecbe9dcf75ede349cde79aaf78343c235f543674ed6689",
 "provas/c289cb3287c8d3ad6cb4.bin": "5c3619ec645eb6f1cec8fc4e024cd9b3daa0bdd5126d84abd5a5ced0f07c8269",
 "provas/3fbcbbc66ec4a521840b.bin": "fb040d17b4a6420a289b4eed9ec48eba6c3e908395fa53d0528b433dbb372bed",
 "provas/c2a66adbc6bb3b25e2a8.bin": "80c29d31dcca1fdfa2e9c37831b335053eb41057837c458e5a3c6170d09de6fd",
 "provas/ff255c553a5ae122d113.bin": "4800ed243bf3f6262877c726494aeab06ddbea7338525441554db4472446ace1",
 "provas/bb915230a6e1d69dfee8.bin": "3d7455e97d6ce8cc3b65baa5a63e5fbf44b301ba820b3e5d2de5980c930b1087",
 "provas/e745308dc5cfaf156ef4.bin": "b2fe09b22a5cfb768ae163d0309cd3bc722c10adcda54e51f1d91146dc7fbf26",
 "provas/c9b025c4ddb18cc136ca.bin": "5880b22ee02e2eba40ec7d84b000a78dda8c957a858d2fcb79585acbc04baa84",
 "provas/ddfdfb944e8c48c96209.bin": "ddd8415306db444b2f132686763ea3b5156df25c23ea4e8255012c67680c3b97",
 "provas/a1a1a0393088a91f8741.bin": "fd21c1afa92eac74e93a38ecb4b6d434ddce1d308261a69df72b2796743f0f2f",
 "provas/2989893eaa71ff85b41d.bin": "20c097e5f1e4943b766f90cabcd5e1b4625eea7a4f4a48e7b95032cdb81389a2",
 "provas/b45763c05a22d22c4c97.bin": "b67c7d5b68c7a94be786edbc77fa21166cc2a9c7eb113c724be446b632202eb6",
 "provas/2ba4beaa775c7d0746ef.bin": "4f67b18a849280ee591cc4d8b767bda0315304d285e4d61030193c1eefc6419c",
 "provas/92b0b73ac031e6473015.bin": "a17baeeff65664ce6dd105e7e31c210e7cae6549519888672ac4b43b41ac3983",
 "catalogo.bin": "3cd7f10f95e7c636c0927e5533d9d953a0bb664be1e697e40bc638fc85f8647b",
 "capas.bin": "b43ec93a6d29489cd353dc527bf03fb565101ddd0a00786f2773834398ac38a9",
 "cofre.json": "c79e1d23b18e62386cd41a6c925e1b9dfee6b88aa79c49024c810947570dde82",
 "index.html": "ea4458d6504266e56458fbf9f74fe096223e2daa2f2cafef89931477b1048185",
 "privacidade.html": "5289ea58f1ab784623f31757e5bad259eb119c42be2ce595c2b467c68d8a3770",
 "prova.html": "4f78da3d9e5ded8a3eb3d8b6a287740a43a0c6a661d67ed2b9f3ad5c0999b37e",
 "motor.js": "da606ef7504614d6f77fa3cf36b8977b0743a3d6074c880e60db9b3022bbd22a",
 "idioma.js": "f7d9d8a543263e9e2d89446320e453d908597c6d4f7f64fb8cf7a8765d16b92c",
 "site.js": "d1c8da3454bf2b466bc1cef086668ea04a7d7c1c4d97cb5d298c73f71fd3f1d5",
 "marcas.json": "9e4788c0d2a85e030e3b669ccc6a20d3074c64e75f9392d0e488e17f7091ab3a",
 "carregar.js": "f39661774eacc1b53d9da2ed4bdc0c21b32c1a24cdf56e8793661dfb30a82283",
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
