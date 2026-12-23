/* Guarda o site e as provas no aparelho: abre na hora e funciona sem internet.
   A cada publicação muda a VERSAO; o aparelho baixa a versão nova em segundo plano e passa a usá-la
   na próxima vez que o site for aberto. */
const VERSAO = "4223fd9b3fc1";
const ARQUIVOS = [
 "./",
 "provas/8696a5c40abad4e71484.bin",
 "provas/63658174f421b37341de.bin",
 "provas/a60fdc209358ebede978.bin",
 "provas/9ec9d21e2ab436be4b29.bin",
 "provas/1964f1a8e7fc93908fc0.bin",
 "provas/12e42209d702b97a9992.bin",
 "provas/86b78d0698ca11bfea93.bin",
 "provas/0c6a447ac2aa25a90bfa.bin",
 "provas/bf5f8d1f4464e68e5505.bin",
 "provas/c93d532088e57f6cb98f.bin",
 "provas/0cccdd37ef0420a20e1e.bin",
 "provas/a4ef1698452de271bb91.bin",
 "provas/ec184dbecc02b38f46b8.bin",
 "provas/ec8676c1486b98a17f78.bin",
 "provas/17bb91031648d3d808d8.bin",
 "provas/65cafec678caace67b68.bin",
 "provas/1e7e0dd61fc8f47a8acb.bin",
 "provas/fedd8d0314e0593c8c5d.bin",
 "provas/09511673f48d4c197409.bin",
 "provas/20ba7e9656191d17a3bd.bin",
 "provas/ff43a25eeebd3b758ea8.bin",
 "provas/ac90697132448afdc6c9.bin",
 "provas/6ab6b5482a7c2af08ed7.bin",
 "provas/319ab05993bff87fc251.bin",
 "provas/faf6000eb08e409a3c65.bin",
 "provas/61499c15b98d9881cc17.bin",
 "provas/4f78e2a0e7e00356fd2e.bin",
 "provas/8d8cd68f8e1384a73a0b.bin",
 "provas/5ffcf133fd1ff67f14ce.bin",
 "provas/8006c3fb1aa980c92f45.bin",
 "provas/3fbcbbc66ec4a521840b.bin",
 "provas/c2a66adbc6bb3b25e2a8.bin",
 "provas/ff255c553a5ae122d113.bin",
 "provas/c9b025c4ddb18cc136ca.bin",
 "provas/ddfdfb944e8c48c96209.bin",
 "provas/a1a1a0393088a91f8741.bin",
 "provas/2989893eaa71ff85b41d.bin",
 "provas/b45763c05a22d22c4c97.bin",
 "provas/2ba4beaa775c7d0746ef.bin",
 "provas/92b0b73ac031e6473015.bin",
 "catalogo.bin",
 "cofre.json",
 "index.html",
 "privacidade.html",
 "prova.html",
 "motor.js",
 "idioma.js",
 "site.js",
 "carregar.js",
 "nuvem.js",
 "nuvem-config.js",
 "icone-192.png",
 "icone-512.png",
 "icone-maskable-512.png",
 "apple-touch-icon.png",
 "marca.svg",
 "manifest.webmanifest"
];
const CACHE = "qi-" + VERSAO;

self.addEventListener("install", ev => {
  /* cache: "reload" baixa do servidor de novo; sem isso, a versão nova podia guardar arquivos velhos do cache do navegador (ex.: títulos antigos) */
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
});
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
