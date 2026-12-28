/* Guarda o site e as provas no aparelho: abre na hora e funciona sem internet.
   A cada publicação muda a VERSAO; o aparelho baixa a versão nova em segundo plano e passa a usá-la
   na próxima vez que o site for aberto.
   Só baixa o que mudou (2026-12-23): ARQUIVOS = {nome: SHA-256 do conteúdo}. O que já está guardado com a mesma
   impressão é copiado; o resto vem do servidor e é conferido. Se um arquivo não conferir (servidor ainda com a versão
   velha), a instalação falha, a versão antiga segue valendo e o navegador tenta de novo na próxima abertura. */
const VERSAO = "ec669d1322df";
const ARQUIVOS = {
 "./": "363b84be5c4450a38b09213d19783d57c2ba6b1d3b913cd1e184971c382172b8",
 "provas/9eb08a64faf99f174758.bin": "e82b4aa5992b58bc06fbf728c711fab89cdf1482fce1296ab1bfc212b8cdd545",
 "provas/8696a5c40abad4e71484.bin": "4f72c0e6b0ce3a34be135b23f0131f79e46017251173dc1e60d331b1e23eaa65",
 "provas/63658174f421b37341de.bin": "6362f17739f23e42adddc320a76350aeabdd8e4e556363d3b03fc4edc44fb1ff",
 "provas/a60fdc209358ebede978.bin": "435abfdf353ebebe36bdeecc775726ea75679deb5ae257dd28d3728e2a9601b1",
 "provas/95df8a0bd9795edf674c.bin": "409df099f159dfe33df9a855d2b23b735be04fe5f42c68af0ff7fa5d58ab6c64",
 "provas/97296cbc36123f4aab80.bin": "94100af44f47687a595ff61606ad48c9927dd53a1278aaf5c75017b17e95fea4",
 "provas/40f523cb74170edf0892.bin": "34a43999263fb003ca3c14ca6c0607bdd2cc7a7387db35c80c86de9a01d93a5c",
 "provas/103a622ffb01f0ccdd10.bin": "97b54f1380b23911edf69527114a72dc8a98153a283e55cb3994722d7f0a234f",
 "provas/9ec9d21e2ab436be4b29.bin": "6338392157d5b8dfb4407557658ab1da08b354749431eaadb85a1937287d172a",
 "provas/f7b9adfb1d1bf28ffc28.bin": "0e8467af35908ee598970aecbfccdab9f2868a4428cf73c84463ed8a33901e55",
 "provas/1964f1a8e7fc93908fc0.bin": "871329c87463c5645a0473c9c843c60e86240961d83f447d8854c48534cb0961",
 "provas/61575c51b55848303e69.bin": "8fc3d88feb4acbf60cd4e4cf219cedae50d0de83c270094fa28bb203eaa6651c",
 "provas/10979fb3cef926f24ff5.bin": "4ea4340ec648391ca58dd44cf5b97a5b580d5cdedfd935daf00d1b02597e16e2",
 "provas/8d0ac0341b1dbff39a3f.bin": "a2d15fd2fd8bf7ecd3ab5347936ba66b32b8fbda9911a95cf4b1bc65343e468c",
 "provas/12e42209d702b97a9992.bin": "ffde7907b740b42dbac875d8430ed782ccbb8082b12dfc40cb4cd45b827f4f3e",
 "provas/86b78d0698ca11bfea93.bin": "4c22829ee58c1845c2bdce05e3dca4203b49fe6966c570a376db7b1061a62723",
 "provas/0c6a447ac2aa25a90bfa.bin": "2dbf6746f75597f594abc8d32b5ff6403a7abd1eca4e21f5a68f7f170fa222ee",
 "provas/de304c7e43dbc5f24dae.bin": "822bf0c34dbafffb9edee0b9ba322d315f57ad1f2f870f0d66fa7df636efae19",
 "provas/a7a28efb473e78217efe.bin": "18753ae52cd4db0eb590435eebd5f5e09559a5bb492b8729ad80f43233ecdf4c",
 "provas/5ebf263cf1c1d1fecbf1.bin": "b212856ec5bce64d4dc4e1d4a79b02d346bf6b553c4192dcbf82cc59588293e6",
 "provas/490d44df812c15b77343.bin": "f77c0b0aaed2b65199e1321161fc15e903337253494cc47d4f5f70b217ffb8f8",
 "provas/1f1f9e3ef7719a6a5778.bin": "778c579c85e258a9d8af7464808344ac64dbbdd7683a1cd88c966e751e1bb81a",
 "provas/db4ae08720ca506e0343.bin": "1f8a8688079003b4377aa2cef83bb66a552880529d0fe7e4e4eabc8af04f6388",
 "provas/a64b098ad80771707cc6.bin": "dc0dc7b7785e38b647bf983d616c63cd1b504b971e957f61ef0dd8b1d0a2151f",
 "provas/98c46201f57f8e58835d.bin": "ddaa404f7422940d490688f0219826a5beee80cf528338d04b5565efa458d359",
 "provas/192e3a895dc0e1a10edd.bin": "23e89e028dfe48eb6d50ee9d59b67b894fb429cfe914e41790e1361c10e34ffe",
 "provas/089e73fbf011abe966e8.bin": "b4b0922548c2b996cbdb0de44722ca9f806ae1b4a1af9703997740e5f478a9c1",
 "provas/f04e1ed34e17e5e6962b.bin": "461046c8aeb7578f2d8b7fef4902debd892349647d29a7652894d829abc0568a",
 "provas/68ccd116cc23b1d6ee16.bin": "b88b6303bbfc8fa8eebe5c912ebb2145bc1ddc237d656a51d166b4a1e6b80301",
 "provas/4381400b1f341189eaf8.bin": "495be3362b44d9ebd47f787582028644adc44de4cda781eda32e1394c7173b4b",
 "provas/3ef53ea9da6892ef0a18.bin": "1824325aab4d30788f0aaefe96ddf735d10fc4c8d41e6903bc38f1c567e2d37a",
 "provas/fe1da2fdc96a28921f9c.bin": "ac2bc4cecec5c09fe3ddf812b3d5a2c12221cead92aa7d0953638949dcaa3ae3",
 "provas/18bddeef047a9aa714bc.bin": "b0cb1d5f252202ca36ed0afd262b75cced2db3db205aa7729fde927f9ea3d6a7",
 "provas/96eae0ac959bc77edad2.bin": "18c6d9b424f061a91a02300dca7d6e528bd06d17fa898d0bb4bbbee00aaf713c",
 "provas/abc6894c48debe32b358.bin": "31b0648d2d1ad0c6472df1237d3f89c823feec00610f2fa26628dea3bf3abf0e",
 "provas/6be5fb22ab91104b7d91.bin": "586218ac6a7dae00a044acf5be330175c9b37eb42196b208f0d91058d5bd6efe",
 "provas/7e5e428cdfadc9872b70.bin": "a17cb9550d29d75f4a6930efc3db9c0205971df3d76d2006781287c11336ea0e",
 "provas/75192412ece06b0b7ba1.bin": "82ff06f1c6e1c3cd42ddcac281587d7a27051dd6413e718c4a3c03c8f77b8743",
 "provas/3cc590bf7a3e55807e7e.bin": "efb8949510b55a537d67bfe618568c02e4b56b95e91c4853fa131ea39ddc4301",
 "provas/c1980cc47573fe9bad28.bin": "799845bac8ff3e74d11d2ddc8a7dc92c76157c7ba38c0e58db8ce2d9950b6074",
 "provas/d17c1b3b1fa895f8a12c.bin": "5c0a89877f7328c04421c0452f23da81857f58fd32f8593c59c0599852bdc49f",
 "provas/2cf81ce4b0fc0b6a9a43.bin": "d517bc7fcc3b54bdadd248a329a1ed76b5e8b716105c47172ef2575e245ad9a9",
 "provas/d6e7ce6a167762d379f3.bin": "c1ad164d5a28e01319c38ca446941a690980bca0da12eebf30f40c8e40cadbaa",
 "provas/03b1f0fec53026d4461c.bin": "1b1345e9342b1a5dbc8259a104e3b36fef161209f932eda67b42e38f639a3c2c",
 "provas/8534e0f7c1e54a08075f.bin": "8612ed24d51a798e4deed22dccf99de0f618193e8a2c1ebab71a18f2f697638e",
 "provas/f2288a4aa7d149c8f058.bin": "f876dc1a1e76ea5333419ea47135ad2266606d73e61b81776446050c787f3c49",
 "provas/95182fe7148801cda82a.bin": "c7d7baae6c7106296fc094857213a6b64a9e47eec062dda09b75059c163eb340",
 "provas/9ef6bca1d217b1344a05.bin": "697f0bb6fa7f90de6bad881534e73b645593c6d8a59b2b1c3948b56899ebd393",
 "provas/607f1241a8157cd474ba.bin": "364289c957984ce8888804db9f7254ac9c7db726ee54dbb4ed5a0da923cbb155",
 "provas/85959f1370340f7c9231.bin": "1b1bd0d330e8d5fcde3f6e78c3d5f2bdc985c8a4c50a723fa0efceb186ba97d8",
 "provas/eb60cb45ed9e959e498a.bin": "a157df23c617904f279c62118c8aef81cc367c2841f3233bd77f96b479517d32",
 "provas/bf5f8d1f4464e68e5505.bin": "d3f9a7ee1330d94728cf9900e2133d64c8dd9c0b6e7d2522a84f1282c01a89e8",
 "provas/3f7c5f64b5dc8b549c24.bin": "ea85293eb990c2e87eee0889f41dfb45db8f3106e87ceee1e3fed5183b970b78",
 "provas/1f0e7b5c0536f301de6f.bin": "dffa50e826f0f2d516db02e228891778e08d51ef8f370383ec3f63434160b638",
 "provas/c93d532088e57f6cb98f.bin": "3b6a1d76156148a4760282ba45b3b3445a2bdd1ae756d7bba9cb6755c9187a41",
 "provas/0cccdd37ef0420a20e1e.bin": "f1db9dde231e1ad8061938024d5f02a1ce7072dac2601454dbe90c8c4b6342a8",
 "provas/a4ef1698452de271bb91.bin": "1a500b901131bb35848932bdd5743d6c9d5ffe67af572adc82210804e81da765",
 "provas/ec184dbecc02b38f46b8.bin": "506873c541098c3fb4376cea252d0e8de8559bb898e9b0093dd967b71f01bcf9",
 "provas/ec8676c1486b98a17f78.bin": "0c4007e73591bc51943045d3ce7fcaaac8b5bae37ca2e0520f9c233405f373b4",
 "provas/17bb91031648d3d808d8.bin": "f2e3b37b5fa7da13ecf532ee599ae4639d3315ba5fa4b82184a02a62151a8b06",
 "provas/65cafec678caace67b68.bin": "b9c638a0235d17bb37be577b737c3c007c7a70b5749ba4f3ea1eb928973e6320",
 "provas/1e7e0dd61fc8f47a8acb.bin": "6e4d317de9d5804ed3641dd417a6550fe8bbade67bda44f7e96e24762ae32159",
 "provas/fedd8d0314e0593c8c5d.bin": "185e93d907362bb76baec5fa08ec71f5d19d4ded2cf155e4f86a43d566d269d9",
 "provas/cdc665ccdff1d7dc229f.bin": "30ab478f1b67017640c4b5bf9494aae5ab2a0ffa1a8a48d85de3760831e9f413",
 "provas/09511673f48d4c197409.bin": "0b86faf29249b2fda59f5a30ce621f191a9d0874c9c533ba7d962c5ec34e02e7",
 "provas/9b06fe93bde75cee3fac.bin": "2ee243712f08b7ad6dc59246e1597278e057a1eaac0aaf60c909d9c070a5c804",
 "provas/20ba7e9656191d17a3bd.bin": "117fac342b54dd9da5e293c5cf5624592499ae1f29d6fafb889aabcf0736787d",
 "provas/2323f79b854a7fbce5c0.bin": "5884972229c3be879e999dc47cc0c0a5450ff872a9e92c0b1194ecb9fa3379af",
 "provas/ff43a25eeebd3b758ea8.bin": "24235a98797204baee5461559120c4948d49213d8fb07fedc0002658e4d55a9d",
 "provas/ac90697132448afdc6c9.bin": "68b67994c148205990568e23fb5dd3aff7d554517716803eb906fbcecda6d009",
 "provas/6ab6b5482a7c2af08ed7.bin": "58bee580f3576de217c7b6e8f68b31326f8ca6b95ff4ad9a67a58a6ab24cac40",
 "provas/319ab05993bff87fc251.bin": "2a6bbe2d1276378689a71e2a4c48c10a3a7563259a28e6dfe59d678f909e8066",
 "provas/faf6000eb08e409a3c65.bin": "af3556f6e2a8c533b7c7b47223faae42fbbfd64ef8898021b04edf1162a1e92f",
 "provas/61499c15b98d9881cc17.bin": "4361a2d4903f0e08e5e48d414232441bb40218d33f41d753c7ff6bed7363d7cb",
 "provas/4f78e2a0e7e00356fd2e.bin": "51cb62115949a789366820a94c506dd42373a2d8757b1100611da08c65df4680",
 "provas/824c3925604f255ac8ca.bin": "0c5554c5b9b127e284f1332a4eb942e75897e9cb84d9ca7caa074a957e00dc77",
 "provas/8d8cd68f8e1384a73a0b.bin": "d65e87726d1acd47517c41b85a749fc4dfba0b92b33b70eaed94face942afbb2",
 "provas/c41581582c912ad6f759.bin": "5df4471d9cbad3d5879f60e44357a93fd72bc43748d2542ed198e0140c0af7d2",
 "provas/2b50668f754269042c77.bin": "d3ffce3f5a487fdcd4109fe757e31c1a1ae87b943418087d9657076595f12b29",
 "provas/8292a58679947cf715ce.bin": "643e987a72d13870d87e486323d519e87eb2ad12596c1ad2efa437a3c75b026f",
 "provas/7f3a79a193ca7096160b.bin": "b583d29192885294574fde4965a77d56e678ee8ce9414c8712ebfda502c043f6",
 "provas/f62c7bdd300e0cc4fadf.bin": "52e2439bb0bac2ed0a1279c22e864f00eabc3fb6d0a9f1495354b4b42f32655b",
 "provas/b2f05cbc37658a7fe532.bin": "af0f503d71735f27f7d9b75309f4457e39558de3ea543ac25cba2f01545ca6e5",
 "provas/5ffcf133fd1ff67f14ce.bin": "e7bf459be2d2eb8aaf225a8b3b4efc5e41dbfed11c6bdbb224302a14a3460ed1",
 "provas/8006c3fb1aa980c92f45.bin": "bf5ad4e1e6524a33b57b80aa41884dd362553ae49cbc7d0d34cbefa0c4d06904",
 "provas/c289cb3287c8d3ad6cb4.bin": "8bdb19adf897b5bca4a3150d8c7a8cf87199ba48ace9edecd12844d44f03f90e",
 "provas/3fbcbbc66ec4a521840b.bin": "df0a5719d3fe255cc800705efebcd4267742a69c11990232b7fcf140db5a908e",
 "provas/c2a66adbc6bb3b25e2a8.bin": "b1eb28561910a6a70bdc17a8bebaa2d11d5dad32096be6d561dae22704e84adc",
 "provas/ff255c553a5ae122d113.bin": "810c7fa9229d7ed0edd6b5e287e9c34728b401577526a739e15e04211857303d",
 "provas/bb915230a6e1d69dfee8.bin": "0c71bfc405c96e2c40de6e2eaafd205483746dcbb29d2b50f5260d469cc16cf3",
 "provas/e745308dc5cfaf156ef4.bin": "b101293f16ac3f2eb77a6619f6b03083dee3d17d856a9ea785860f299af99740",
 "provas/c9b025c4ddb18cc136ca.bin": "c267d7a5010d7e1b58fcb664e8e9f1b3bb4119ffdf67770a9e6adc5b2d7a1530",
 "provas/ddfdfb944e8c48c96209.bin": "5b0d89896df17e776d360db6cc6662f7e0adb591da4a52d9762d5b27d06d5b33",
 "provas/a1a1a0393088a91f8741.bin": "f961ba0eda836fa2d9c480ee7b3d0dc20f551469ec3b6830678fddb7840b2649",
 "provas/2989893eaa71ff85b41d.bin": "91fcec52b4343eb05fa84253313482aebd0b60ae90ad5e70757f7df562c3579b",
 "provas/b45763c05a22d22c4c97.bin": "7bbe9eb353914a7b7da733ebc8faf3e3988d8534b074cf088251bb550d7b4172",
 "provas/2ba4beaa775c7d0746ef.bin": "0c924ad0f373dfb6a2e095f6dd2c1a8ac856fc9b41f30c6b9bcc7522a0a992d7",
 "provas/92b0b73ac031e6473015.bin": "86ab5fec33f4678b85bf64b548a8493bf428756723c0fdf1773381d5a51a39bf",
 "catalogo.bin": "5346a448d2626a259af7fcbb3f5b5854afa3ef9f02a916dbbfc89f8b132815a2",
 "capas.bin": "c30786392807207a459b6d13e442161863a1ccdb0916709462f7418bddda4ddd",
 "cofre.json": "c79e1d23b18e62386cd41a6c925e1b9dfee6b88aa79c49024c810947570dde82",
 "index.html": "363b84be5c4450a38b09213d19783d57c2ba6b1d3b913cd1e184971c382172b8",
 "privacidade.html": "ec51c6de28a9e4cb5b5426b4f703e6214e9d97ebd29aa8cbcc2fb171e63d09c9",
 "prova.html": "37c109db7042c20df26aeacd87144efd63a1d1755ee0c379f41c3af79e6627e9",
 "motor.js": "4ec3154e7e666766dfcc9238aed02043a9edfd9f3bbf59a4fe536c9b68928993",
 "idioma.js": "912012ef3298d23d545aafbf7cd1df88a1028ac977534941bbcaab26affff767",
 "site.js": "a7df429f75314b0640f76001a2e45dfcd78747374b59a2942991e7f35cde0996",
 "marcas.json": "63633430472040cfcd08ac0be9d515b3d7114c6e71108aba9ddc527b427bc174",
 "carregar.js": "171c891a6f2f4aeaaa715d1305e17ac6412d0c4d75d711caf635ccef6c3cc175",
 "nuvem.js": "2b3c29e71bca5fe4ce9dbbc08dc6d94abaa7bd4b239450f77e3fe4aa5541c5b2",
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
