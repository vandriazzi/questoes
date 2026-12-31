/* Guarda o site e as provas no aparelho: abre na hora e funciona sem internet.
   A cada publicação muda a VERSAO; o aparelho baixa a versão nova em segundo plano e passa a usá-la
   na próxima vez que o site for aberto.
   Só baixa o que mudou (2026-12-23): ARQUIVOS = {nome: SHA-256 do conteúdo}. O que já está guardado com a mesma
   impressão é copiado; o resto vem do servidor e é conferido. Se um arquivo não conferir (servidor ainda com a versão
   velha), a instalação falha, a versão antiga segue valendo e o navegador tenta de novo na próxima abertura. */
const VERSAO = "2f64945806bd";
const ARQUIVOS = {
 "./": "c8e47d708b14c551320e781f08f2d1db0c0796f10df7e638e3021ff6bbb65bda",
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
 "provas/513eccc8d238b3cc33ba.bin": "34c74a7edba66fb7d0bc2f3ee61a09bb94e96e595b9922aa74a6bb8a12d43ebd",
 "provas/49ab1a9fbc6427e5c087.bin": "17188a6c0467ad7ee9c0fedad9d2c1ca605219e14b211258d6e7a202d26be94b",
 "provas/de304c7e43dbc5f24dae.bin": "822bf0c34dbafffb9edee0b9ba322d315f57ad1f2f870f0d66fa7df636efae19",
 "provas/a7a28efb473e78217efe.bin": "18753ae52cd4db0eb590435eebd5f5e09559a5bb492b8729ad80f43233ecdf4c",
 "provas/f545f071f38455b6d9c8.bin": "5ba30345ed0ab9485a64a792d58567c3bef9e046036e9c102bb42b88a1facf6b",
 "provas/a0a4c4f0246d599a8e94.bin": "946e3a1cdd09a4adb8a278d7b5efb5ba3c0f727dff553d37f1defa7697e41480",
 "provas/5ebf263cf1c1d1fecbf1.bin": "b212856ec5bce64d4dc4e1d4a79b02d346bf6b553c4192dcbf82cc59588293e6",
 "provas/490d44df812c15b77343.bin": "f77c0b0aaed2b65199e1321161fc15e903337253494cc47d4f5f70b217ffb8f8",
 "provas/d2920284f9f899f0a4d5.bin": "ca3d4039c363898b4dc3faddb185dbfb1febf92de1437d1106454409a3d2728a",
 "provas/300fd71f04ead73b635b.bin": "82e500ddc4c6ecccbd7d86c73a043395d07e517d590cc9adeed946afc3d1e496",
 "provas/1f1f9e3ef7719a6a5778.bin": "778c579c85e258a9d8af7464808344ac64dbbdd7683a1cd88c966e751e1bb81a",
 "provas/db4ae08720ca506e0343.bin": "1f8a8688079003b4377aa2cef83bb66a552880529d0fe7e4e4eabc8af04f6388",
 "provas/6f3ec82f1d41c7e2b1b1.bin": "9b177a681292a7b3dd2f1f8324ce5a80189cccdc36c531cfb6b78e8a87c7fee7",
 "provas/8009ba663d5d66160f8c.bin": "ee7f0accf548b7375830fc96a3163f555b93209bcc433ed3f2352bf41b22e12a",
 "provas/a64b098ad80771707cc6.bin": "dc0dc7b7785e38b647bf983d616c63cd1b504b971e957f61ef0dd8b1d0a2151f",
 "provas/98c46201f57f8e58835d.bin": "ddaa404f7422940d490688f0219826a5beee80cf528338d04b5565efa458d359",
 "provas/6abcc35a300605618640.bin": "3f14bc70b167b628e9d9961c5d7e9651dfbfb49a4434a46cb018cfddb4567b62",
 "provas/afbaa2777cfe3792a28d.bin": "4b9c6f83c3fe4045f6935d2bf1cd2cb75208d675e53d36461dd82de1a25edc49",
 "provas/9621fb496e09031494a8.bin": "14f3b0e4707aeeb15346e6025dbf880d6955663279a0f4f9214ac6b073c4923f",
 "provas/3848e8cc0873f14edd42.bin": "a204f22ddd8fc6c8de087ba01b00e16b5a44a8bb32db6916c91748fa34ab7acd",
 "provas/192e3a895dc0e1a10edd.bin": "585f826b86f63d9f091a50446e10c893afa0547ac0cff31f249b15186165208b",
 "provas/089e73fbf011abe966e8.bin": "b4b0922548c2b996cbdb0de44722ca9f806ae1b4a1af9703997740e5f478a9c1",
 "provas/b310eae498b9af53dce3.bin": "c3187a26bf73d94a81a3fcf79fe944887b8ed9ee8e22a55ee2571f5089ec6ae3",
 "provas/8866ba290f80403de7a5.bin": "bb4ec0ba5871469c9677c646f930aeb706dc136eee44e1b0df0334260b76c2ac",
 "provas/f04e1ed34e17e5e6962b.bin": "461046c8aeb7578f2d8b7fef4902debd892349647d29a7652894d829abc0568a",
 "provas/68ccd116cc23b1d6ee16.bin": "b88b6303bbfc8fa8eebe5c912ebb2145bc1ddc237d656a51d166b4a1e6b80301",
 "provas/fd428bb3c4a66aef8ef6.bin": "4edc130ba83cf72e4f58ca17b72b0b33277c6856de0fb291eec032f00b3baa95",
 "provas/e2ec4e5a8170c99a2a98.bin": "9c78d28bdcaeb9166b1f23aeed32402896791608a62e5c8bd071bd2515399d19",
 "provas/359d54c3678df35f7cfe.bin": "cccc59a54de6455625f87b7139b4d38fe277e048c6e3dee47cc31ebe974a9b4a",
 "provas/d2a81c7e0ab3ebceb170.bin": "1fcd2be28dff43bd6a1a0c1c438a47a3cb93b981cdd0f78fc0ae48eaf40a7432",
 "provas/4381400b1f341189eaf8.bin": "495be3362b44d9ebd47f787582028644adc44de4cda781eda32e1394c7173b4b",
 "provas/3ef53ea9da6892ef0a18.bin": "1824325aab4d30788f0aaefe96ddf735d10fc4c8d41e6903bc38f1c567e2d37a",
 "provas/f3670b1099d19764b575.bin": "c5f9e29a3a1480de6cca003971f2d7538f05202003cdd580b2dd198b7f4ee5b9",
 "provas/081267e1f1623aee673a.bin": "d2f45b8d847d64c9b67a545b5f1eb89bd11c90dfc9f8d3a740829232ac296217",
 "provas/fe1da2fdc96a28921f9c.bin": "2e8b8ee3ec6905f4f0dfea186069733758c3b6e2afe35b62ffeb9de83c448e7b",
 "provas/18bddeef047a9aa714bc.bin": "b0cb1d5f252202ca36ed0afd262b75cced2db3db205aa7729fde927f9ea3d6a7",
 "provas/54c65350cb6c8929d707.bin": "1ac74ac2fd8172701d07994b230f9527235510aee7c377f13cced72dd7967eba",
 "provas/1f50ff231a702163250b.bin": "cdcaf6bc65fb034e493efe11a01455840c47f899b903fda449b2ef320c2b8e43",
 "provas/96eae0ac959bc77edad2.bin": "18c6d9b424f061a91a02300dca7d6e528bd06d17fa898d0bb4bbbee00aaf713c",
 "provas/abc6894c48debe32b358.bin": "31b0648d2d1ad0c6472df1237d3f89c823feec00610f2fa26628dea3bf3abf0e",
 "provas/2c3e9ec89c52a9ec6dcc.bin": "3e32a4954d3bdcbb150ad9c40e998d46c4f4827f6e8dc128247526c9a5612cd9",
 "provas/24b40767fb41c4c0a6c7.bin": "93a9cd7cf0e9e7641fa896262497a90d104df6e01cac38fa348128cf5ad6a9c3",
 "provas/6be5fb22ab91104b7d91.bin": "586218ac6a7dae00a044acf5be330175c9b37eb42196b208f0d91058d5bd6efe",
 "provas/7e5e428cdfadc9872b70.bin": "a17cb9550d29d75f4a6930efc3db9c0205971df3d76d2006781287c11336ea0e",
 "provas/fbf46322c10017c562c5.bin": "3a366dc80c7429aa3579038fb8debad160c057652074a9728ae87bcb9ef60395",
 "provas/bfb92cb3b30edcf360e8.bin": "6d961caf87315fcef8ad367ad17e15ec63c4b9c0ba6c82018895cd9b131634fb",
 "provas/75192412ece06b0b7ba1.bin": "82ff06f1c6e1c3cd42ddcac281587d7a27051dd6413e718c4a3c03c8f77b8743",
 "provas/3cc590bf7a3e55807e7e.bin": "efb8949510b55a537d67bfe618568c02e4b56b95e91c4853fa131ea39ddc4301",
 "provas/af2ea9de80d5ad06a133.bin": "2fb103a12159d2fa3af53109022e0843d2e9c0703a3387da4be1367aebb908db",
 "provas/c51b9e444b0d786b878d.bin": "2465035441754f4676b05673f5e930988c75589a644f3c5c0def76155dd330db",
 "provas/cedb03906209934fa5eb.bin": "dfa1e11cace13c1b19a1f126091ddf22f6d11b6d50db9db8d0fc71028c43820f",
 "provas/d693d64df8e07c3201d7.bin": "7c341870012ad80e11087817cad4c1042c23bb33e9f8380d4a6b0a44af302bb9",
 "provas/c1980cc47573fe9bad28.bin": "799845bac8ff3e74d11d2ddc8a7dc92c76157c7ba38c0e58db8ce2d9950b6074",
 "provas/d17c1b3b1fa895f8a12c.bin": "5c0a89877f7328c04421c0452f23da81857f58fd32f8593c59c0599852bdc49f",
 "provas/94ac9553ca2d22c7f8f0.bin": "df12bc0a28f47faba82f9727221b92d6bad1116d738141f84a0201f6eee6e9d3",
 "provas/437ed6d067640d0e19fc.bin": "609088bfa26d145fe81df5a403dace02be4dfdb13868797ce0aaf3eba8b6c457",
 "provas/2cf81ce4b0fc0b6a9a43.bin": "d517bc7fcc3b54bdadd248a329a1ed76b5e8b716105c47172ef2575e245ad9a9",
 "provas/d6e7ce6a167762d379f3.bin": "c1ad164d5a28e01319c38ca446941a690980bca0da12eebf30f40c8e40cadbaa",
 "provas/8069178f71a5f93a3160.bin": "d8692b503f0b8337fc35a4fab09a2d0f7d5ed3605f25a29ec18b5f02b052189a",
 "provas/8d158c6269518cf8d0be.bin": "753b13e3e8303c38eec6e535ddada97d66e442b532f1262b63a72aff4189d9d6",
 "provas/03b1f0fec53026d4461c.bin": "1b1345e9342b1a5dbc8259a104e3b36fef161209f932eda67b42e38f639a3c2c",
 "provas/8534e0f7c1e54a08075f.bin": "8612ed24d51a798e4deed22dccf99de0f618193e8a2c1ebab71a18f2f697638e",
 "provas/cba4ff44ec66926735af.bin": "b90da1f5d3e50cf4d95e6225978779f41aec405e7453bb59aca797289305ac49",
 "provas/09d72b0531680970bd5d.bin": "1ccce660d3216a42dfff0468542adb6489a4c83b738aad8d443aca33e8e6181d",
 "provas/f2288a4aa7d149c8f058.bin": "f876dc1a1e76ea5333419ea47135ad2266606d73e61b81776446050c787f3c49",
 "provas/95182fe7148801cda82a.bin": "c7d7baae6c7106296fc094857213a6b64a9e47eec062dda09b75059c163eb340",
 "provas/72c356d0ad60a5044465.bin": "797aa4f966d10d425d07df7053f06513b6ef3b926beaacdd789a905488111c66",
 "provas/63d14eaf83a77a69d512.bin": "15645396a7765b7d586ff1d1905a451cc821dee2e4c5fdea0878fb32f16cd123",
 "provas/f1e05cb46dfe89211741.bin": "dc5bac6870129bea376fb6ba1fe4cbde81a6a6e684f8755209ae9dad23994b96",
 "provas/94254137b2eacd4f9721.bin": "7c6c016827cf25aaa19e4f1ff2522757e0138e18b682ee139290a578abf30e74",
 "provas/9ef6bca1d217b1344a05.bin": "697f0bb6fa7f90de6bad881534e73b645593c6d8a59b2b1c3948b56899ebd393",
 "provas/607f1241a8157cd474ba.bin": "364289c957984ce8888804db9f7254ac9c7db726ee54dbb4ed5a0da923cbb155",
 "provas/ca9e260dfa6b06f1b79d.bin": "1be777dad75c16296e59fe135865529ef7e5dbc642927499eb11a93e2c9bd41c",
 "provas/d8b0b76f3f5ee9c43563.bin": "2d0c3ec5e28928bf2de2d5ab8a66fc1b3c6ea8a616bc09e46d61a4a0ec71eef5",
 "provas/85959f1370340f7c9231.bin": "1b1bd0d330e8d5fcde3f6e78c3d5f2bdc985c8a4c50a723fa0efceb186ba97d8",
 "provas/eb60cb45ed9e959e498a.bin": "a157df23c617904f279c62118c8aef81cc367c2841f3233bd77f96b479517d32",
 "provas/b75aaa38be1e3c854e36.bin": "c9030757f29962f53b33a86f1c9b34713cccee5eb067f5f7c946dbf40c93b35d",
 "provas/986300291f9de31e7f43.bin": "d46501f4fa39bc1bb3098cd09f27bcf95295a86c1cc20a7ae0b04b61a098633b",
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
 "catalogo.bin": "8dc6f267ce968bf36144eec46fef962ef5190120ca20ccfa92349f0061d1886f",
 "capas.bin": "9ae253e1747e3d85c5c102b263b94d514852ca8d3448950cc15cebb8dc4cdfbd",
 "cofre.json": "c79e1d23b18e62386cd41a6c925e1b9dfee6b88aa79c49024c810947570dde82",
 "index.html": "c8e47d708b14c551320e781f08f2d1db0c0796f10df7e638e3021ff6bbb65bda",
 "privacidade.html": "7ade480f3b187bcd267e9a2db5b16e243a0fdba63248210297cccd3b45c6594a",
 "prova.html": "938e356867a99f791c6e32dee8fb330acdfc8ee4c747a1510bee12f563222d1b",
 "motor.js": "bfc395d7454a2a1cae52290ef9ed0d91f8e9f3e64295687ec94c33fc334b6b58",
 "idioma.js": "3ececde8a66c0981a3f21a9d267275d5760a8558be88d33f9041c4874fd4ee22",
 "site.js": "411531bee6b7a9edd99539072c7f2f479de55b24028a71c77c8d51a6dca56fab",
 "marcas.json": "2b15b9401035c5b092cc34a6493f37043d3e6e16cd2731aa4c3fdea48578072b",
 "carregar.js": "8e08fd1a145f0a2b6e44248a2cc6a51508797c946ddbe99214efc8b4b02dd9ce",
 "nuvem.js": "81f0b623bbf4ed7be4e5a6ef6007b477219ad979effc91e22c8cceab5bf5ffef",
 "copia.js": "ce427527828ae29c8a32f66f41778c5f571a9636517c01ce494eecc8c95646ed",
 "anotar.js": "acb30e83552cd0d3834f2f45ead8fb7caa643e7d6f8796fe8ee332c43387490c",
 "nuvem-config.js": "19a6db14cc434e11f1cf7ccb87de5479e812da4107e20131535a841b7718a189",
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
/* cópia apagada por fora (outro site do mesmo endereço, limpeza do navegador): baixa de novo ao abrir, para voltar a funcionar sem internet */
let refaz = null;
const refazer = () => refaz ||= caches.open(CACHE).then(c => c.match(LISTA)).then(l => l || instalar()).catch(() => {}).then(() => { refaz = null; });
self.addEventListener("fetch", ev => {
  const req = ev.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  /* letras do modo realista: guardadas só quando usadas, e ficam de uma versão para a outra */
  if (new URL(req.url).pathname.includes("/letras/")) return ev.respondWith(caches.open("letras-1").then(c => c.match(req).then(r => r || fetch(req).then(n => {
    if (n.ok) ev.waitUntil(c.put(req, n.clone()).catch(() => {})); return n; }))));
  if (req.mode === "navigate") ev.waitUntil(refazer());
  ev.respondWith(
    caches.open(CACHE).then(c => c.match(req, {ignoreSearch: true}).then(r => r || fetch(req)))
  );
});
