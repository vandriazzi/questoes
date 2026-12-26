/* Guarda o site e as provas no aparelho: abre na hora e funciona sem internet.
   A cada publicação muda a VERSAO; o aparelho baixa a versão nova em segundo plano e passa a usá-la
   na próxima vez que o site for aberto.
   Só baixa o que mudou (2026-12-23): ARQUIVOS = {nome: SHA-256 do conteúdo}. O que já está guardado com a mesma
   impressão é copiado; o resto vem do servidor e é conferido. Se um arquivo não conferir (servidor ainda com a versão
   velha), a instalação falha, a versão antiga segue valendo e o navegador tenta de novo na próxima abertura. */
const VERSAO = "a56a1bd732d5";
const ARQUIVOS = {
 "./": "3ec654ec4b9bb6d972352c3bbfbe425fbe111db344635e77b1add901e807662f",
 "provas/9eb08a64faf99f174758.bin": "ab365dad00ecf2b713e1a6ebe6850bc25c08c47270e0e9f880d2b9ada1f4aab8",
 "provas/8696a5c40abad4e71484.bin": "5175fe479ac52431558a094619409e80d40dc942380bfdb51473c2bb4fdf8c16",
 "provas/63658174f421b37341de.bin": "99b38fc083a8aafefd887760391b2e83279d52b55874763e3a2c1f1883531aea",
 "provas/a60fdc209358ebede978.bin": "af0c8b851267ec30aef7c1f92e2dc1b53b240be67da4609a012b5adadc0cc132",
 "provas/95df8a0bd9795edf674c.bin": "ba43bf639b83e83bca3a608cfa7408e8520cbd1c54abc52ad4742a56413d01d7",
 "provas/97296cbc36123f4aab80.bin": "bad51fdd313b48f201e0d1c4dae3f1500d0a963a7991559847c832df5b7d9032",
 "provas/40f523cb74170edf0892.bin": "7fb4532afdb80af62b7bcbd0a1e5e9108e6234e4af4d8879f0c90e04ca3fd243",
 "provas/103a622ffb01f0ccdd10.bin": "28e639c45d854792565552222fd14fee35ac97c3d7a6569f6dd116bd3cac1fdc",
 "provas/9ec9d21e2ab436be4b29.bin": "458c51d0e0242038051db653d3aa12a9672ebb3310f9d1f849c12ddd7122692f",
 "provas/f7b9adfb1d1bf28ffc28.bin": "f4aaa17e42c5783c70965f3654c5b3697b01b2fdcf4c65d8ccf77369639d45fe",
 "provas/1964f1a8e7fc93908fc0.bin": "e7134df62c9d8600019118264fe2eff504957a04497cab00e48b375172eee028",
 "provas/61575c51b55848303e69.bin": "0d56945aa96191de08aa28c35b0a2f71206edeed90f40692557c2b6b82490802",
 "provas/10979fb3cef926f24ff5.bin": "953776d8481b3da1811bfba2e3e6d9adb8915855f20249c6241cad0b221f271b",
 "provas/8d0ac0341b1dbff39a3f.bin": "5e7f532d06f7909fa5e26519ee3eaadbb37a29d33e5b026e48c588ac087ffec1",
 "provas/12e42209d702b97a9992.bin": "19bc796310de5cd3f3ab7e87a49ab62f43b55e2f7eda0b9116951ad928a966c4",
 "provas/86b78d0698ca11bfea93.bin": "0a225d05f5f97daed9ea735de9276717980c2443303d9df94754690b9b1048d7",
 "provas/0c6a447ac2aa25a90bfa.bin": "d0f12ee1c5252ed3ca69187ccc81fc04071e3f71cd483a97e5f0719dda84c235",
 "provas/de304c7e43dbc5f24dae.bin": "04fb1476af986fa0577ac3a7640cb3672f3357802d214f08d213752dd9b16a57",
 "provas/a7a28efb473e78217efe.bin": "39e5020f5b23a8c32e644a4f4d18dc77a29bdf6b06db9894bf5a32fc5aae0308",
 "provas/5ebf263cf1c1d1fecbf1.bin": "1b185f6d89aa9aceb0116c65f09cb042a04637709ff25f261914978641300d9a",
 "provas/490d44df812c15b77343.bin": "6b1f794faacc9d474a3c7c81ebf210121feec273e0b84047a1364b715a2d10d9",
 "provas/1f1f9e3ef7719a6a5778.bin": "2ecf74efd15a3dfbde717c596569fb017a98b8566692ae9814adb342ba148f60",
 "provas/db4ae08720ca506e0343.bin": "cbcc696d380710b8a67a88c965321a71a02c0a58ba4867a6620e1e033e605e00",
 "provas/a64b098ad80771707cc6.bin": "ec681e5e955cdf795876c1f440bb2946422f2e1748c0d0285700fe3c1956a0fe",
 "provas/98c46201f57f8e58835d.bin": "cbd0e1884a2fafb120c8ac5fde6d2de9711291509d7c727f2273530182d2d50b",
 "provas/192e3a895dc0e1a10edd.bin": "f23856261fd78f897aef9a9299629c960ede8dad855e5b4e91cc0d35fece5d49",
 "provas/089e73fbf011abe966e8.bin": "aacc41847c20cddd2c8368f8b8607f9a803549cd92f5e3f0787b3b5a8a95d720",
 "provas/f04e1ed34e17e5e6962b.bin": "b51cec5e899c3291721bbced3a87c78cb4f9eb059c167a47ca6374c967aa27ae",
 "provas/68ccd116cc23b1d6ee16.bin": "c90d3ee61c6d97f9787647bd8e2282454a182f3a5290d73bfb5a6f5396d1401d",
 "provas/4381400b1f341189eaf8.bin": "f3fb07b11db23db30ec4f4bf3905e3ba413f826d24851cf4b6de59edece2e5c6",
 "provas/3ef53ea9da6892ef0a18.bin": "d09aa528e684d1d5daac91fe08c260b5711c77dee3a9a50380a02cc872d4382d",
 "provas/fe1da2fdc96a28921f9c.bin": "19754117f59d1a9ebb5258eea7e280343a84bb49f52508eb70ce5981e4370209",
 "provas/18bddeef047a9aa714bc.bin": "726d380db7876e10db821b6b41b42e74c745e085b0b44438c30ac1df8a0f2f92",
 "provas/96eae0ac959bc77edad2.bin": "50adb4e91740530f43fead79bbe201a1eb41b4c92ce738444b8ba80191bb8cca",
 "provas/abc6894c48debe32b358.bin": "e4ede7aaf252f4e726b117558b4fc5a9c688c51068eecf82155fbb70a66a9082",
 "provas/6be5fb22ab91104b7d91.bin": "3dcd012371b8ddb636eb821046753f2f3b0652e9aa67dbb0e150a2e4f4f6a8d4",
 "provas/7e5e428cdfadc9872b70.bin": "a0fc22d7884771a2d86b6fd3b3f3a127647a76fc2f7fb9252de3af004bdc1bdb",
 "provas/75192412ece06b0b7ba1.bin": "64c149bd890a651bcfc9fbeee2786512adc830791384abdde87369c5247f1e90",
 "provas/3cc590bf7a3e55807e7e.bin": "2254784b5fe54e656b9e5000a80b2b3d77ce44042cb1dc1140e20ece62d77435",
 "provas/c1980cc47573fe9bad28.bin": "1f7095dead661cf92fc26006886bf4b8f1d88cdb642409e572fa2c9250b833ae",
 "provas/d17c1b3b1fa895f8a12c.bin": "f81cb432980daa0ef760a4702d4b2c2ace0cbfd2e7eb018a66b735defc415764",
 "provas/2cf81ce4b0fc0b6a9a43.bin": "f862b8458aab43bc53b91746f985921ec90924a0112b47004f112c88f1cb89b0",
 "provas/d6e7ce6a167762d379f3.bin": "5c3a432e9b8cb7006aa1b94322109c62fcb15f8fbd1b7df93156fa73492d80d2",
 "provas/03b1f0fec53026d4461c.bin": "c63409e50a3b15d765be17a6e40248c805189d147f63e7848c9276ef4fde18e1",
 "provas/8534e0f7c1e54a08075f.bin": "6c77c9ff0007f234c39fa1a04ad4471152ed99e043f64172f72167a20218b09b",
 "provas/f2288a4aa7d149c8f058.bin": "2ca7f71b9b66a3d34cb827a03ea225ce7165201583414ccc547d86b42cadd6a4",
 "provas/95182fe7148801cda82a.bin": "cffc13499f32d4baec27570d230d9899ce3d950373f5b93a04259bb6b5301f73",
 "provas/9ef6bca1d217b1344a05.bin": "4cd141bbb52f5295617d856beb53d687173d26b6e65977cfc73347cb1cfeb367",
 "provas/607f1241a8157cd474ba.bin": "d92d2eb256c6d647ab9dac50274e673ffa93fb0cd046776614d8720bec6ce0b8",
 "provas/85959f1370340f7c9231.bin": "9d50d268a4010b294e66f7895c4902f6a617220e88fadb7966fd4569f8c285da",
 "provas/eb60cb45ed9e959e498a.bin": "026e68932d662be23dc6558aca89b351b17e08cc92b9d208b1297881282aa98d",
 "provas/bf5f8d1f4464e68e5505.bin": "2c4364453e79bd6ce5f81ba9eb5a94b0580e5cd8270a6f9b476002fa97adcd7e",
 "provas/3f7c5f64b5dc8b549c24.bin": "07b3718cf2dfc9ff157ccb0b78507107f62949856bcc8fc814146439cf68218a",
 "provas/1f0e7b5c0536f301de6f.bin": "051203a8190fa30c510175341d9443cbb02e058f0be7dbdaa273ff903a0edc1c",
 "provas/c93d532088e57f6cb98f.bin": "71db859854f1f4f5ac1db4badf7da2c5d92e0b546f9dca779872c7fbb190464c",
 "provas/0cccdd37ef0420a20e1e.bin": "f5591ece4bd308ed79bbc3f35b859ea4d687e98fc1b85d7f063ff0e3d59fa4e4",
 "provas/a4ef1698452de271bb91.bin": "ba7df029c14f22cf68a84abf4f8a1447d4cd4ef44149eb7a159d2f762c58e3e2",
 "provas/ec184dbecc02b38f46b8.bin": "01ea0c27d3bfb78cf5cf6dae03d91afdbc4aa1fdf698cac4ece46eb5a12e541d",
 "provas/ec8676c1486b98a17f78.bin": "10f2a853cf2b00d86c985f5c8737caab73e72508252e21066b1d3a60812f7368",
 "provas/17bb91031648d3d808d8.bin": "ca7306d6159f024e4f26dbd5288f631e5c895e12b2ec5a07566e5dd81bfb237d",
 "provas/65cafec678caace67b68.bin": "5bc223c65e3c992f4f195e32d18b63480b0045a51d9d60ca00dd9a2bf9643a2b",
 "provas/1e7e0dd61fc8f47a8acb.bin": "d99728fdffc6d92b3828059ae7d603662908156c35b15dea6a2a53cc95d59956",
 "provas/fedd8d0314e0593c8c5d.bin": "40ebcb5ee4e5f9850c2c83f7d2d897894bfdebfd8d188f4ff1c7071b45f96498",
 "provas/cdc665ccdff1d7dc229f.bin": "61a3cf154a626f7892a860e59f50c199e1781e9f984f88821e2565343ba4091f",
 "provas/09511673f48d4c197409.bin": "a22191d17ff3b1a2a987e574994de831171bed79453f67339af22f5092b82dcf",
 "provas/9b06fe93bde75cee3fac.bin": "92526ceaa4669daca7cee00df47bf53425cc2cdd991facedbe4e5fe35ec2700a",
 "provas/20ba7e9656191d17a3bd.bin": "734af8f3955d2c8f1b32d60ed8d11631397658cbe31e8a785794ab6b4307baaf",
 "provas/2323f79b854a7fbce5c0.bin": "77d53b052dde402e4faebe965942a8e3d48d2983dbb9016487820875288c9462",
 "provas/ff43a25eeebd3b758ea8.bin": "75bf0d250e72d407b3ef17ec24dd4a0fd7f271df5eafdd5de91731d6137bbc30",
 "provas/ac90697132448afdc6c9.bin": "c2e8ab11b14a5c36588f1c3a8647d1a4cbf1b6ae43b12477712439ad56d90c1c",
 "provas/6ab6b5482a7c2af08ed7.bin": "4be5f1b76cc70c146bf7edce1420718255dc0014cdac51207a20ac5b39171a3b",
 "provas/319ab05993bff87fc251.bin": "c24752b34a03c854aa08e77ebc6ed782f15a1d7e85a1e7e5e67a25074f20692b",
 "provas/faf6000eb08e409a3c65.bin": "35f703efbc33d6bf9489dcaa6c4cd94c5afa11a3312b6763a8388c0859e73f72",
 "provas/61499c15b98d9881cc17.bin": "4d5438a26eb263ebd9092eb69a91d8dedbccdb6746fed3e5c10aeb7fdf8e6c2c",
 "provas/4f78e2a0e7e00356fd2e.bin": "85f11c2af043a9641dee8d75a3575e36990aa8f67e4b24cd7925fdb9f28e322f",
 "provas/824c3925604f255ac8ca.bin": "7b5b5552cc59dca9f6a83349bee75e25e3afd491586ed798b98736471f763b74",
 "provas/8d8cd68f8e1384a73a0b.bin": "770c34c55fdd1c3a346e728c0a886d06edd972c878bf09254aa31251b4f773d1",
 "provas/c41581582c912ad6f759.bin": "04099d876c9a2a15c7d546f09167ce5d58aca8e7bc8e72556dc4dbee053a5c0d",
 "provas/2b50668f754269042c77.bin": "6256e6af127b0ba717f609beb3180eb22e328bcbbe597037fdc7f9bee030f0f9",
 "provas/8292a58679947cf715ce.bin": "e267c11520388ad8975721341ed0a356fae6c79c7e532842db78eca07f824628",
 "provas/7f3a79a193ca7096160b.bin": "3a7b7f8c2a6925270452b6418a2b66970d4463b081945f96c8e0c3c67db43fb5",
 "provas/f62c7bdd300e0cc4fadf.bin": "3ab593abaa19a9b185fe577c20efb8d0ac5336067b7256bdf3425ef850eaca86",
 "provas/b2f05cbc37658a7fe532.bin": "a6e692327fca5b4942597f72f9c2991bad12a41339564449c9f4571e35d2f40d",
 "provas/5ffcf133fd1ff67f14ce.bin": "cce5565986be8038b539bca87d6d81ac10bd76b6d83bc8d3a8d0e8eec86c1bea",
 "provas/8006c3fb1aa980c92f45.bin": "aa24c05dfe6dd64fb002b47164b649d9aa6394a3acd9a4cb887e5338263d88da",
 "provas/c289cb3287c8d3ad6cb4.bin": "5c7a1b00ab9cc2713c25a9023c559dae0149d09df32d9cb76c4aa48ad77eaa9c",
 "provas/3fbcbbc66ec4a521840b.bin": "32810b8d080f31c4d420dce0a124daf9e488d1aa4c9a20246265e6c9caa725ef",
 "provas/c2a66adbc6bb3b25e2a8.bin": "800eee98348c870d52d115f573fc7ceadb07f95a4f611a4d77940cd92cb7bdfc",
 "provas/ff255c553a5ae122d113.bin": "4800ed243bf3f6262877c726494aeab06ddbea7338525441554db4472446ace1",
 "provas/bb915230a6e1d69dfee8.bin": "019bedd86036d5864542d7da7e893a45edd6fe82f7567bdb3990b2786eecb5bc",
 "provas/e745308dc5cfaf156ef4.bin": "f15d3c725451b6a64aa41ec921a8db8a4c79edef9fd506f40da6073630ee942c",
 "provas/c9b025c4ddb18cc136ca.bin": "1ed8a55e4a51f3ea4985be06942a6d44cc738097fc4d9114f9a392e3c8c5912a",
 "provas/ddfdfb944e8c48c96209.bin": "9fba341a39fe79e97d4d8be7765f09588f7c306f312b2d55b75fc5b8b80cbce5",
 "provas/a1a1a0393088a91f8741.bin": "bf119fb95e9f4b8e0d7b0dfa120d4254077a8b09d85395c97cbbbb9a4d5a6b2f",
 "provas/2989893eaa71ff85b41d.bin": "a964466e61ddb03f24a70069890cb3d52874841168237fa82e70f08201f79325",
 "provas/b45763c05a22d22c4c97.bin": "5e3e9e31841d509f4bdbb8833fc66530b0614a5bb1426248bc2f9ca363f095a0",
 "provas/2ba4beaa775c7d0746ef.bin": "cffa61cec0292e8071fa8859f23c4a8e5f29ebdf4ab66847457240a0e86d2d70",
 "provas/92b0b73ac031e6473015.bin": "3c3a1c88d7896bef5bce42fbb85cd9bdb7d2b7fcd20d7517a70766ace13ac5f3",
 "catalogo.bin": "9eeb0392693102797b14356233144a6503503ed6d2f079ab77db56334b512f3b",
 "capas.bin": "c30786392807207a459b6d13e442161863a1ccdb0916709462f7418bddda4ddd",
 "cofre.json": "c79e1d23b18e62386cd41a6c925e1b9dfee6b88aa79c49024c810947570dde82",
 "index.html": "3ec654ec4b9bb6d972352c3bbfbe425fbe111db344635e77b1add901e807662f",
 "privacidade.html": "5289ea58f1ab784623f31757e5bad259eb119c42be2ce595c2b467c68d8a3770",
 "prova.html": "8efea0629d6f3edcb1655ac797ff49cb4c31ad957179dc25ffc33d4ac74543ca",
 "motor.js": "b127760a3b9ec1892d39836bb3b20bbdadd5e78b1ce2cfea652f0d6ed137022a",
 "idioma.js": "f7d9d8a543263e9e2d89446320e453d908597c6d4f7f64fb8cf7a8765d16b92c",
 "site.js": "ea76e878a347009a02ded8de7a9c7d95a4e685aa7cf06f80e5949b8c933f8c3b",
 "marcas.json": "63633430472040cfcd08ac0be9d515b3d7114c6e71108aba9ddc527b427bc174",
 "carregar.js": "8aae77afb2fa79901444de7d27f0f01b3a03d511d8d2a422789419dd7ef360d9",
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
  /* letras do modo realista: guardadas só quando usadas, e ficam de uma versão para a outra */
  if (new URL(req.url).pathname.includes("/letras/")) return ev.respondWith(caches.open("letras-1").then(c => c.match(req).then(r => r || fetch(req).then(n => {
    if (n.ok) ev.waitUntil(c.put(req, n.clone()).catch(() => {})); return n; }))));
  ev.respondWith(
    caches.open(CACHE).then(c => c.match(req, {ignoreSearch: true}).then(r => r || fetch(req)))
  );
});
