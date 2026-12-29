/* Configuração do Firebase do Darcy (login com Google e sincronização).
   null = sem nuvem: o site funciona só neste aparelho. Projeto: gabarito-a9293 (console.firebase.google.com).
   Estes dados não são segredo (vão para qualquer navegador que abrir o site); quem protege os seus
   resultados são as regras do Firestore (só a sua conta lê e grava o que é seu). */
window.GABARITO_FIREBASE = {
  apiKey: "AIzaSyCAeNEoGddQPi6aFzM8KXhbvLas8W6SMPY",
  authDomain: "gabarito-a9293.firebaseapp.com",
  projectId: "gabarito-a9293",
  storageBucket: "gabarito-a9293.firebasestorage.app",
  messagingSenderId: "968288594941",
  appId: "1:968288594941:web:e6c0e9df2d557a9171c794"
};
/* Administradores (aprovam listas no Explorar e veem denúncias). Não é segredo: as regras do Firestore conferem no servidor. */
window.DARCY_ADMINS = ["WviI82io1GfTPKTlBTkwJUMSaYB3"];
/* E-mail de contato do Darcy, mostrado em privacidade.html. >>> PREENCHER AQUI (único lugar; vazio = "a definir") */
window.DARCY_CONTATO = "plataformadarcy@gmail.com";
/* Premium: o que aparece no lugar do preço enquanto não há pagamento. Ao ligar: {ano: "99", mes: "14,90"} */
window.DARCY_PRECOS = {ano: "teste", mes: "teste"};
/* Teste fechado: true = quem não tem plano marcado pelo administrador entra com Premium. false = entra no grátis. */
window.DARCY_TESTE_PREMIUM = false;
/* Teste fechado: true = botão de anotações sempre visível para quem entrou com a conta (anotar.js). Desligar ao abrir para todos. */
window.DARCY_TESTE = true;
/* App Check: chave de site do reCAPTCHA Enterprise (não é segredo). Vazio = desligado. Passo a passo: documentos/app-check.md */
window.DARCY_APPCHECK = "";
/* Conexão externa (2026-12-28): a IA da pessoa usa o Darcy pelo servidor em conexao/ (Cloudflare). todos: false = só o administrador vê a opção. "" em url = desligada */
window.DARCY_CONEXAO = {url: "https://darcy.plataformadarcy.workers.dev", todos: false};
