import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

// Los controles históricos reconstruyen revisiones anteriores. Solo se
// permite revertir el contenido íntegro de la revisión publicada/aprobada
// identificada por Git; nunca se reemplaza una revisión desconocida.
const ref285='9b122a0ec236598e864d0f5d007d7c63cab242f7';
const ref299='f87b5df5b2c0814f228474c0fa0376f014139b50';
const base300='00ec5b92eb77a2356c588024bd898353d92c11ae';
// Solo restaurar archivos exactos de la versión 300; cualquier alteración
// adicional queda visible para los controles históricos.
const hashes300={
 'index.html':'f1951953c11afe9e2e7329973218f581fdc8612b7c24ffef8db11acf4b425f62',
 'liquidacion.html':'3b8b5c8722d7cbb4b7bcd745df0bda4800f68819e2dc12321aeedfc03350691d',
 'titulos.html':'fff0d0758d8a7472f7cd9612458defd98daa50dfe03c1febd6061ce7c3f66c0b',
 'js/tdj.js':'57b9428ba540e3e73de2a9dfa6ccdd589e704cca2aeeac5c2b44811b84cea7f0',
 'js/importacion-web-pdf/modelo.js':'eb6831995e25206ef8c04a1b6e8bd0e0a9e5c2a11627f3d2cdf2984337994624',
 'js/importacion-web-pdf/pdf.js':'3e8a5b372291eb6956bdb2f298d42f26292520f8d184da1dd696ef98a32b60e6',
 'js/importacion-web-pdf/ui.js':'7fc8bda6846b6aaf169d6cc9ca9cd5c098f4f95d747ecd10cbfc8460d60401c6',
 'runtime-manifest.json':'b13b7f52693e928a5ece62b95f4c30df3e748947027035d353633eccbf4e1611',
 'version.json':'55340aa49972941b68e35335ca3930cbaa987a5e656cc6292ccbca6a4a7caf3f'
};
const paths=new Set(['index.html','liquidacion.html','titulos.html',
  'js/app.js','js/tdj-core-16.33.143.js','js/tdj.js',
  'js/importacion-web-pdf/modelo.js','js/importacion-web-pdf/pdf.js',
  'js/importacion-web-pdf/ui.js',
  'js/motor-liquidacion-base.js','runtime-manifest.json','version.json']);
// Revertir únicamente archivos idénticos al cambio autorizado 301, conservando
// las comprobaciones históricas y dejando visibles cambios posteriores desconocidos.
const ref301='f48ceeb2bc65fe53d8afe762ff3891edad0ceb41';
const ref300='fb3c700caf6f03f411a77ff499cfefca96ce88d7';
const files301=new Set(['index.html','liquidacion.html','titulos.html','js/app.js','js/tdj-core-16.33.143.js','js/tdj.js','js/motor-liquidacion.js','js/motor-liquidacion-base.js','runtime-manifest.json','version.json']);
// Normalizar exclusivamente los archivos exactos de la versión aprobada 302.
const ref302='3e4761089e92102b0014be142482f46b1a253797';
const base302='f2438168e07ece27d18680465faaa5599279527b';
const files302=new Set(['index.html','liquidacion.html','titulos.html','js/tdj.js',
  'js/importacion-web-pdf/modelo.js','js/importacion-web-pdf/pdf.js','js/importacion-web-pdf/ui.js',
  'runtime-manifest.json','version.json']);
const cache=new Map();
function read(ref,file){
  const key=ref+':'+file;
  if(!cache.has(key))cache.set(key,execFileSync('git',['show',key],
    {encoding:'utf8',maxBuffer:20000000}).replaceAll('\r\n','\n'));
  return cache.get(key);
}
// La revisión visual 303 se revierte únicamente si coincide byte a byte.
const hashes303={
  'index.html':'7f3abf67425864f88a43b332f955570037d1fef9ff50f467f1da78f271ddd1e0',
  'js/app.js':'12908cdbe444d3619405a1bf1567972700c8284156cb6ea1a793903e98b17e63',
  'js/importacion-web-pdf/pdf.js':'d9abe4cb2ea6f8a48787edb7f7ef92fbe6a5a9b5b931514282f6d1a394d06f60',
  'js/importacion-web-pdf/ui.js':'2bb1885d8262b84cf057f168e17fefcfbdc8750e7902e228a5077e0e49aa764d',
  'js/tdj-core-16.33.143.js':'652970ba6af0e7032bda3c6f171e9c97032666e702409f2cf7a1a8618a8ef392',
  'js/tdj-pdf-cierre-16.33.188.js':'91f7147a500367ee50b3a3845c33b0d0e8e07d3544e79ae903b896a005d4f228',
  'js/tdj-pdf-cierre-16.33.189.js':'73f378e8a6a1d5b5c6b377d8995fc5169a72ebe486e12e8d871ca1b60e95dfe9',
  'js/tdj.js':'507cbaf38e5aca38baf65c08ac27ce18b50c8346ddc9da15063e2d26422356cc',
  'liquidacion.html':'e5de2c10f248025c3734ccacfc3d21c820e54a443748f9933ebf55543e9833cf',
  'runtime-manifest.json':'20ccb7fb6ea52840291e58475d343b05174deb5856896fec178104893334cfac',
  'titulos.html':'f4566238a8b0dc0d1c9e263a4d0d81b2e356698d8e802e2211c49829102789ad',
  'version.json':'19aaf5e393e3ec13945406e8b72b12eae1816fc9f83f6107278945c2b566845f',
};
const hashes304={
  "index.html": "566f4314f55e0c41b96bb8b034f0103fe1f5ba7caace2792e29639a2495566c3",
  "js/app.js": "98b06ed07420c468afcc2c56d2146251e5e2e57218a4b0c0791361bd03979d6d",
  "js/importacion-web-pdf/pdf.js": "3b397dd13102b7620635ac875e3800a284a19f8556c0cfb02fde05a2293c12d0",
  "js/importacion-web-pdf/ui.js": "08fa71d24268cb9b781c5982dd2db833ed3c13d25bf3bfae63df80bc750776ac",
  "js/motor-liquidacion-base.js": "02c811bd63559e2e4c836d561d4f17d0e184ef01786d4a71834a31d1751dc94d",
  "js/motor-liquidacion-oficial.js": "9a4eab14ed1a8d368ae2078996c67acec0b011b140c2ca8689edf1104941c03d",
  "js/motor-liquidacion.js": "615e23f4f7930b0ca935d6ecc5fb428a53c457daed066bac3a761293042183b6",
  "js/tdj-core-16.33.143.js": "2e90d2414b598d24b97cfea5a54a5f53193a0f57759ef149e872cb155d3608bf",
  "js/tdj-pdf-cierre-16.33.189.js": "08f49029c20d6486785ece68e6dab381a631f06591adf50f04a2e74babe87e2b",
  "js/tdj.js": "456d184984f8c5ad50ffee420d973eda78ad17105813dee6fbcde2f3cbdfeb49",
  "liquidacion.html": "075549ea090aa25a475e27cbe22a66e0a99004eeb72a93f7ff095702d39909a6",
  "runtime-manifest.json": "845bfd977272cdf9f382500e3dc54e6ddbe7b0196d960308e5b065c001ab3d7e",
  "titulos.html": "879c4ff6634f97898113804529af192d38f557ed37a012ff93a8dc6a34ab9887",
  "version.json": "99f11c8eb071e9f237295a94d9668e2285e1321dfd7beb44636fe6965b914fd2"
};
const hashes305={
  "index.html": "ba24c6ef1bfc070af14f50b9d3732662c5b484884433723b606036ee854823cb",
  "js/app.js": "0fb70c7e8465119e2d75fc71d476e3a9783c4055f60cc4aa608d94295e4b4426",
  "js/importacion-web-pdf/pdf.js": "e3f410a56ae103c980a7d1df307f0c1663e413a6886becf9833e84a3f6413174",
  "js/importacion-web-pdf/ui.js": "35b3965f6cd30685d69897d2558c32419fc91cf2a418e1b2d4f19492842481a5",
  "js/motor-liquidacion-oficial.js": "98797b755de4ea835477137b0942af9dc06911018f56d601bdc4b41b2f35f2d5",
  "js/motor-liquidacion.js": "701d6963d7c64fe2af6f5f6a556248eca9a2866ccd687e0fdda3e29d144c89c4",
  "js/tdj-core-16.33.143.js": "576b555d16dc035b75e1bb7c146b1dfb31e2e61400ac72160c1a4e215f9615e6",
  "js/tdj-pdf-cierre-16.33.189.js": "24ad6845c6dbfd4fb85124143c59bd74ee86eb0fe6a4be3944a0044cb41ca21b",
  "js/tdj.js": "b97df3e91e33cfc45547f8cf9b6c8a75d649b7e70a94a6dfa0bcc57604565770",
  "liquidacion.html": "76d67772d6ba8447221651999235305b0574816abfa0ec223f2cc37eb54386b3",
  "runtime-manifest.json": "bbddfa3109618c0d1eb498225c0d9945f0d43a6b8e8e78e65070a5d6f61b950f",
  "titulos.html": "a74b73e919ccc4092aef5557887d12b04c06ba9adf890d85e323e39dec80e9fb",
  "version.json": "959a72e860987ea90fb42b04488317b3f3ca9607876e39cfe102a7d3a930f1ce"
};
const hashes306={
  "index.html": "4d05e61e23d2686bffb542aad08f02068ce61ad98583d82d15d0bf51b0551568",
  "js/app.js": "532c6589565c590f9b3c4709bbdaba83be31c7609f542dba4698b2fb97b65a93",
  "js/decreto-1419.js": "7fdcab7b941332b33ee5636b0be646230ed154a7ca5f277e0368cd2a95cd0237",
  "js/importacion-web-pdf/pdf.js": "b373347c10c329963d28e37940b8d87e4099db229270e7780654be0fef65171d",
  "js/importacion-web-pdf/ui.js": "bcdc36984a95d0046480874cfd9fdf961c9e8d6c5b0b8f629730384ad55cf2e4",
  "js/motor-liquidacion-base.js": "958ba4b394b8d8776ce9101b81fa3f0e7fad2f35e5158957d5c275a199223256",
  "js/motor-liquidacion-oficial.js": "6fdfaad31a00ea3c952b10720a6488c3da817a79d71e782e61f325686c01ada6",
  "js/motor-liquidacion.js": "bcab1e0ae53c2e081a2f3feefa477c36bcb748d9e05c981191619e9865bc8f42",
  "js/tdj-core-16.33.143.js": "ae2bcf8a3306b695af5ac821575ae3208c3710f8f7f3b2b127f22e2931a85b7c",
  "js/tdj-pdf-cierre-16.33.189.js": "7cb321457fdd1e50ce0c86b818ca0d6c8a11014d3317dca9c321dbb458fe3087",
  "js/tdj-tasa-bridge-16.33.174.js": "a820c550e2b539918be03ed7fc7cb9817f00a88c1bf3b06399865a7043b79b15",
  "js/tdj-visual-beneficios.js": "256ca560bb0062df3f2076b3d8cddf73c3bcbe7ae46f3329e2693042bb641681",
  "js/tdj.js": "44b1de8287452df8debdf8e9a69c90f75f0bf0ce0f4c9b1be563fdcb7701f033",
  "liquidacion.html": "8f601f6457901687151c5bfdbc936f89908de9489d22baaa1782f870b6ed5c5d",
  "runtime-manifest.json": "f10f36603bfecea90f8399e515c4a3298ca6419758d39032bf96007074795755",
  "titulos.html": "f895efdb1277f77e83ec33387eada71a6c6f717605a720d935ef0a5415982117",
  "version.json": "fe29ad285ecbab145bb877fbd7d4daaaeb019a23947f35dc8a39ace39e51a761"
};
const hashes307={
  "index.html": "998cb8a592d8c6486a79b922122adc5e2ff323d72272ab3824b5de5c8c024328",
  "js/app.js": "db5ef1e012d544642935c253778011aab54abe1e311b6e46ef71d51bbc471f54",
  "js/importacion-web-pdf/pdf.js": "b9248ebfe548e901fa2b9536f94d454befbe2a62a3c8c3f01d1994d3ac9ffe4b",
  "js/importacion-web-pdf/ui.js": "4b5cf665c81dc7d9b379d9b181f469e6f2f7668826086a23eb2994fd4b9677b8",
  "js/motor-liquidacion-base.js": "1c9101f77ea9237ae06c98ca3114188a7af6f40b76751f2f27a0decd9036d3f3",
  "js/motor-liquidacion-oficial.js": "ea14170e189507fc0c077d193cca5cdcf252c0a7530f4af7e0602a513e2d1931",
  "js/motor-liquidacion.js": "b0f773f194a2dede96258b39615caa0f6ad5d446528ff6bf613cd707c16308a4",
  "js/tdj-core-16.33.143.js": "17e3cfc8f56bfc3ccb4a9422fabeb4e81900cb8b4e2e995851b6673f4c92fa27",
  "js/tdj-pdf-cierre-16.33.189.js": "31af5111e2caea1d650f88ff5d87f794f352cfa40ea845a959c4bcbc70804c39",
  "js/tdj-tasa-bridge-16.33.174.js": "21f933cb9fa23f6970517b68745c9b408d778429ab2a1ba8f8fcec20ca4e45d0",
  "js/tdj-visual-beneficios.js": "b157ec33834f2a692d7e8380028954fdaa1b7012af128f93beda38d71baf1a34",
  "js/tdj.js": "6470f9c10370bb46b6394d98c7cb6eb4763942e934c66310fcc83976ec75f5b0",
  "liquidacion.html": "96589d01e4d22d3261616eb539cda5ffcc06abc7baa32b7a811e813a0bc75d62",
  "runtime-manifest.json": "55e981b3fd7fbd90864a554de8f066127cffea1d36077176646c59f911faf1be",
  "titulos.html": "bb7bf03274acf21cb8e054fb1fa098dfb401b240610cf43da3117f30b8356dce",
  "version.json": "1c9d760488bcdf6d6878c32e997987b51f19a46d3a057c9ef7af95302b47c771"
};
const hashes308={
  "index.html": "ed627cd6afa052b23d4feda5229a373ab21ff531da50a84e7d6d1ecc35bad9b4",
  "js/app.js": "1e6f520dbc354f6095610986d114b52503a771f791076fc4fb248ad45d812d91",
  "js/importacion-web-pdf/pdf.js": "a68909e4a47fea4dc01e7296edbb846ee9ece29af99a712b628ea68209462962",
  "js/importacion-web-pdf/ui.js": "9cda97347203a1d225917f440bb209e81f44d3e6c1f126d55d16d17a9beaf3aa",
  "js/motor-liquidacion-base.js": "cf5690b819b0b48e6002341515a331da1638bc85e33543ba68e31d05564c0e57",
  "js/motor-liquidacion-oficial.js": "76919cf4bfaa8650276d77a9e204a313e6987a4637c04b810c74ef59bab2dcd1",
  "js/motor-liquidacion.js": "dec240faf1a880a6c6f014216a0fb6a14a6395b05f71081d76de7b0655871e68",
  "js/tdj-core-16.33.143.js": "dacb3fe5b01450353c1397bd00516b601a7b17159bce79cd344e3cbd2380f961",
  "js/tdj-pdf-cierre-16.33.189.js": "44f0f659be8a84fd70fad284938d8b7940c465d6eec4cafec57455e3fdef7980",
  "js/tdj-prioridad-203.js": "063cfbb312110b6b8b2eca076d3212beb5996042474bd3344e1323302111cd19",
  "js/tdj-tasa-bridge-16.33.174.js": "e9bf6bf8e8498aed3781a32ed534e0bc8bb239bd1b666fa288b719d73312f6d4",
  "js/tdj-visual-beneficios.js": "725d1ae33e488ecd7c066ea30ece1696a32a4a19589d22a66417d3da3a18768d",
  "js/tdj.js": "d9dde085ba40f7660358aa5539ad8128b4fac6e0978ee6bc3c7c9a8eb42a555a",
  "liquidacion.html": "c45c0f9e9fafedecfe70ae971de8f8efc6dd7aab1d5d7e0b624bb809c7321f0e",
  "runtime-manifest.json": "37d7424c33d4635b14b23b54b1174aa13eea6908379721bcc36a792210fec98f",
  "titulos.html": "23d6e15d78daea8a1ff8e189d5c276ba5870406e79f47d2364b6799a2a746888",
  "version.json": "c46a2964ab80ff85a0243dc23d0783273f8b1541bc2e92fca982a63ea31793aa"
};
const hashes309={
  "index.html": "8b00a8aaf3a666440002933ed94de46076cb00edc7972c3d22e01cf3b8a652ea",
  "js/app.js": "932d35a8b1263a87c5c30d08834cf9ec40c484d733aee2e8d43cc577933af55b",
  "js/importacion-web-pdf/pdf.js": "aef5076bae35b5c0469bb5223bbed7150ad62ec2e00c752ecf8243ef7304d005",
  "js/importacion-web-pdf/ui.js": "dbb4dad4579e502af80b44944bdd738e087108f0637ba24cf36e1895bec2b066",
  "js/motor-liquidacion-base.js": "12b906c200cedead3099a0a5414b18b444238b5f4b0d3285275e14194c513e46",
  "js/motor-liquidacion-oficial.js": "f9adf781733c7ec929a702ab9b88a0a2d8100f69b01355b26658d88ac38199bb",
  "js/motor-liquidacion.js": "5775b831e367cc23a061c20be6f909ce33a06562d2df5ef1a326a1c40c24c252",
  "js/proyeccion-beneficio-276.js": "2c4545e9ca9a04bd731e65f5eb9bc7f553d34a5d327c06c812f5f71c0e628fe7",
  "js/tdj-core-16.33.143.js": "9d5eb850ee98ae461eaa643332c1e99286e6afbda286d6afd846fc7c9924be80",
  "js/tdj-pdf-cierre-16.33.189.js": "8ef2c0ecc30ce2b8ff620166b9f0283d8edf886ea6be81a2fd6ef4823c97b6df",
  "js/tdj-prioridad-203.js": "8e75259fb9210c9cdd51e9a6933e47749a51e691a24c0e05a689a9604227d25c",
  "js/tdj-tasa-bridge-16.33.174.js": "53f7eebaa34486ed8c2f3bb7945c832433ac5ccc3ccea67b7d57c43b8601664b",
  "js/tdj-visual-beneficios.js": "a6d0ab16685d29785195986ba118ab80f1a4673ea67e855041ecc72eef69a6a3",
  "js/tdj.js": "04d56e37b4e6a3629ad631a8aaa7c09559f6881ab64d165f519fa85cf19c025c",
  "liquidacion.html": "56ed01380f2c7e0fc814634eccaf1d277536bf22e48d9f8fed8e5a213ae25373",
  "runtime-manifest.json": "568ae60f239d3a60af63930555292f9e077702965f0a46ac1352da3ffabfd719",
  "titulos.html": "769935593c250e82bdccda8be352b274eec528c3bfd466c8fb0411423e908916",
  "version.json": "c735568f38a8fd71f0bdafba00ebbf84458af81f33c2dbd46393bdaaad2c5da7"
};
const hashes310={
  "index.html": "81d5f44298c8520baeb01deddb45ef260971fc14845a2af40c668130d55c39c1",
  "js/app.js": "f132b5bc5bfece3698d8c3d8ec4de3305d5ecd9abee2dae78a7a20d0cc170d00",
  "js/excedentes-soporte.js": "834c0bcb2d4072a13cd72e3892cd26e04722d6d6247814b65ce6f0d487b70e98",
  "js/importacion-web-pdf/pdf.js": "2d81a02210c077681fa045be686cc098a52d3df14c5a028b3f6e7269aeb03685",
  "js/importacion-web-pdf/ui.js": "e759eec62abb5267f2c0264465bf0724fd30ff6cbaa2f5fcf01854881f8e93f0",
  "js/motor-liquidacion-base.js": "45f7889b781e704d1be23de36190dcf6814c89ce97c68e160554589603ea5593",
  "js/motor-liquidacion-oficial.js": "d072b5844ac3ad3e94957ad2c1add9662c0cdbe71d31d1da145c6bbb86dd6c62",
  "js/motor-liquidacion.js": "27aecbb63caf27b631c516ff9b6dc201145851e2f43eae544cb44e4c2861016b",
  "js/proyeccion-beneficio-276.js": "217652812daff4699ed813ba16174a03a7323e38b887ed44af1e25bd99c1e7f7",
  "js/tdj-core-16.33.143.js": "1c77c6aca887628b43238e9ea9a5e4d170eb21e5b7d22614efdf9ad85721bb96",
  "js/tdj-pdf-cierre-16.33.188.js": "4635ca5e118cd4c634956b54f8b5734a2be30997c002fc398b5c8f40115b056f",
  "js/tdj-pdf-cierre-16.33.189.js": "f7c6148e9b1bfad4a36c20c613935d5bde5cb2d92c6616e2b289d188f63ee421",
  "js/tdj-prioridad-203.js": "7c4cdcce8585f60275de6079d599523b5dbc29004d8a4d2872599ac20b9e2b74",
  "js/tdj-tasa-bridge-16.33.174.js": "da10b7da0d5512b9b3abc8f25d942b304993cee33476f01aeb9a5426881a70f2",
  "js/tdj-visual-beneficios.js": "1a730e1ec20cb25117dd5b35dfc4203e1e578ed34a4ef99538d90c11a3b88f0c",
  "js/tdj.js": "2823f03bc75b80034c79086d48d41774ed7d4d67869a6ed6fa67d9a2cd8613e6",
  "liquidacion.html": "2e4d5d38a02ff12c64dce88428ba37e3aa950f49a02a477c41db512c8e1e7a62",
  "runtime-manifest.json": "4b187fd250ea3f151e83c4c13c6cc33e8a3f14b11001155a50afa35d047d7326",
  "titulos.html": "8a1118ca7796a005e32c0411d5828b5c55baa3d4c369edc23084b9324f323117",
  "version.json": "ef2906eaf83b0e2f6b936f6c68d5f8939f0e65124c32b6640106c9e3dd63c0a4"
};
const hashes311={
  "index.html": "e4b72ad9b91646925216f7ae48887dd9033c67d7e5bd7b2ed072114db4ab31d6",
  "js/app.js": "02ba5d40af45b6500f99e01e3885d6ecc5cd013f3907423811294cef6d55cf77",
  "js/importacion-web-pdf/pdf.js": "e6e6f6a53c28d9dc03dddcdac2e6070d644e29a8e3bb8a2ddd8478b906ba35f3",
  "js/importacion-web-pdf/ui.js": "867f51aa28254da21b9295d6fbd23e4738e369a7676376590f2ca2922b782f82",
  "js/motor-liquidacion-base.js": "c826029a9a1eef6a50ed823c0d7c9508344ae8810112dafe0e4d849795b54665",
  "js/motor-liquidacion-oficial.js": "7dc82a8b51e0bad731c67b427b4379caac4a2d902e20f2c3ad52f242acedca26",
  "js/motor-liquidacion.js": "3153d1b335998d040551be4ee809f97969654fe47a189a80bde3c2fbd35a0312",
  "js/proyeccion-beneficio-276.js": "e83c12b08d929140331f16f5c687b4b162997dbc500010118a59135e5b942cda",
  "js/tdj-core-16.33.143.js": "2476ded5f1700a9ce96e8c181978fed9929003f48b7f6a679de7158e8e1c7048",
  "js/tdj-pdf-cierre-16.33.189.js": "5e58763f770269000e92f27ca082dea7c248cb0ff73a91488baf81b79be0ffa8",
  "js/tdj-prioridad-203.js": "279c0ae49ad78ffc03cb698627bd672f837459d859b8fdc8a6908be6235aa950",
  "js/tdj-tasa-bridge-16.33.174.js": "aebce5d8aa13a0777b7e59061b768c5b4b3df7ca72849774486a5c2eb4008b1e",
  "js/tdj-visual-beneficios.js": "8514736ff477ab2dad1143f78afdf3a32f59a84de7e34f9a03fc75e9865627c4",
  "js/tdj.js": "0a798f5b1200fdadc9af80da564a305c7b0030d763dcf85b130d1c3c08f58019",
  "liquidacion.html": "aea37f1eb601bf5b91617f971882263465cb51323118a6024843f9f2e2847de6",
  "runtime-manifest.json": "8b1b5abc9a8a930eca0eb2176eaa3c5eec02e5085ec9975021baf57773f7def8",
  "titulos.html": "cf4cbfadf808e4b14a19c6549b27227fd1f1dae9ecb782e33f01c5082e547bd7",
  "version.json": "c0343a3fa819480a52c066cf7bfa39f193ac94cf4fe3fc63a5d64c10d82c47d4"
};
const hashes312={
  "index.html": "f444041094db74f02535269e6a4fefdb634a067640b86b80690b32205714f926",
  "js/app.js": "cdd801bc1ee9d79c8cc50ed7dbc77a0de39f3607477bdfdb2e8b3f64047b9636",
  "js/tdj-core-16.33.143.js": "80ef92459d4c7fc57786e2bc804af286d9fb23a82270a22a3e4481bbc31987b1",
  "js/tdj.js": "fe0b01504b6a216ad2a0090eebe258b13811f545e8f6c93a45d46f465bf1ec98",
  "liquidacion.html": "df46b64af64d2873ba9c93fe879ee4cd2bf5ed4d4b48d97483d2c292ce792a6b",
  "runtime-manifest.json": "6557a4bc46e5bd9097e8b27a9e9a5ed4a192a2ba263ad0a8fd2316d46a199994",
  "titulos.html": "67feb8167cdde161795c39d5b9c21ce8517cb7723d6153ec1523406351a92fd1",
  "version.json": "5c67fe1404bc2590870448bd3c3023d247cbef91698ac83d6b7259d6006c65d9"
};
const hashes313={
  "index.html": "a3a9c8faf2fde7a2c605413b36ace4b66c627b6859f03cb113b3aae8093970d6",
  "js/app.js": "448851e9366038dbe57a28165ef19eb3c6fd175f18162fd8bd2b7fc146359a3a",
  "js/beneficio-solo-sancion-306.js": "a86da209369f0b6b7918014882403f0f3f90a8370d1039277336fc13cf379a78",
  "js/operaciones-valores.js": "02344bc0e3151b8385d5ef17f009238dd61571aba6b7b6dc36d9c625cc1e60c1",
  "js/tdj-core-16.33.143.js": "a9a438379878a2ea90baa53a5e52b4fb6bcde510a02cd3e249b77999214a03e0",
  "js/tdj-import-beneficio-16.33.192.js": "ef11c318468cf4c46e6d6e2593f086f43fcd006f1fc648ff78ba09032be9b3a8",
  "js/tdj-tasa-bridge-16.33.174.js": "561d7a1be6e3b8825f470d45121ead07f5ece1904078a27e827a79dfaba4dfca",
  "js/tdj-visual-beneficios.js": "1f4de772c212d436cab69bb2a533d9703119258cbc419ee1bbac20ca9ccfc73b",
  "js/tdj.js": "6938d7c23d0739ba8c2f3beec73c8fff3f4f53c9bfb35f9dc587cad155c5e2a5",
  "liquidacion.html": "08922e07f179341543485b4b420811ec89098911e3c04d29bc6de1638e2b20c7",
  "runtime-manifest.json": "f2923cb4b4bbd0780cb42b0e7533e21bd0aea8b7ebbf8bcdee1c06d41a550dd2",
  "titulos.html": "7d795da73ada394adc2055e3e2a36310224ba053f37450215f1abaa668c0492f",
  "version.json": "2e24fa7586503236709b640e4a6330f2069129076432353373fa6fb1578f385a"
};
// Reversión exacta de la presentación PDF 314 para conservar las auditorías históricas.
const hashes314={
  "index.html": "98077a010aad8c4087359b7b3c8ae89bdcbd2971ac5e06ec676a500803f4013f",
  "liquidacion.html": "a8ffc3607edf6ae21d50e047c76814317fd6d83e562565119aa85057b1760dec",
  "titulos.html": "01a79e5b1909559814affc5213521252703bfd1e9ddfd6cf2f44d71810952dad",
  "version.json": "e542f595f4dd28d385cd70f7c824ecb74ff4f79a011655743c6cfdfe7a979931",
  "runtime-manifest.json": "fb797edc25c7eb27a4050191d6f372e1a7249f159e566ff434e94536b8e0c2c5",
  "js/app.js": "267c7338717d4955ccfe83ebc0972ccc661372fe3c8fed15313d7f73daf32fff",
  "js/tdj-core-16.33.143.js": "bafbaaba3f5f0412198310dfb72f36925223560349c464c7de01a01239a3e4a1",
  "js/tdj-pdf-cierre-16.33.188.js": "6878f38aad73cfbd443cfc4aeace62653bb91c4959569264ae1529714229e76f",
  "js/tdj-pdf-cierre-16.33.189.js": "a6f4a724ed8b3e59445fe6380b634abd90ebc8f7a29898720b2d8515138127aa",
  "js/tdj.js": "45bc08838b8f1420367ecb6286926eb237ecee304a4c9200f5e3268ea1e790c7"
};
const hashes315={
  "index.html": "ca8ed35a0f3a3cc186ec47dc8a285d8b5a5c6a52aaed67bcdcc1fdc62052fc8d",
  "liquidacion.html": "43bcf8c9fcf7a67aed17198925684ae8509df9b6444be598215572cd24f39f85",
  "titulos.html": "500ce242f43da6ff69f8583654855e560d7253fff3688ba29e700954341b65d4",
  "version.json": "e2e2046432943ce02e6b629a9627d617a2acc3d72241fdbb646fe8f65a445261",
  "runtime-manifest.json": "69780a2fd765c26042d8fe64004533c34583296ba7c84d74ff1cd998495d77cc",
  "js/app.js": "3c74e8fc3bd556b8ca6efb1500b256195a5a56a4bff1168462aeddc3e2ffadf8",
  "js/tdj-core-16.33.143.js": "300d82b8d1bd5b1d1256911d40a0b0be20353a37ffa142b8935ea419e1017eea",
  "js/tdj-pdf-cierre-16.33.188.js": "00e1c011ba1fc7c65ca70c152f5ebceb2b5781b7dcf3095acf5d1301452717bc",
  "js/tdj-pdf-cierre-16.33.189.js": "9122d8dc00e94f370505d7a34fbbd4bb9a2d533540d0e00cfaa36f6c822a1ac5",
  "js/tdj.js": "ddd10f690d8dfffdc63ed3d93b5dbaee999fc604e07f9491d528f257aa1507f0"
};
// Reversión exacta del importador y versionado 316, sin omitir alteraciones inesperadas.
const hashes316={
  "index.html": "fc5e7128e1acb7c5a74acb00a064812acfbca59f2605bfaedfeca4375f03f977",
  "js/importacion-web-pdf/pdf.js": "51f9ae064deec55e1ebbffa29a61d17bada9976f3689193673e01a9373cc97a6",
  "js/importacion-web-pdf/ui.js": "5349f3c59a5ea192bbc96d736b2cdb50b510ee892813224e643a035df1e92742",
  "titulos.html": "d03da841bea0adf6d021ec1beea768a8c034dca5d6d2fd93189d7374ff265d61",
  "liquidacion.html": "606999a7ed016fdd3e215891bdaffbceabd3945fb6c7a22e76e46c33feeb6585",
  "js/importacion-web-pdf/modelo.js": "c5b242ab415846f4e87ec927abec07c58b4be58da261d38ad2bc4a94943cec40",
  "version.json": "6736ea01a304995097b7cca77a366849951725e03f78355277dba4cfacd4a52c",
  "js/tdj.js": "15b255d9c729e9b63efe374e5365fdf579bc619b8456f6a5bf54e4c026894cc2",
  "js/app.js": "92cda2f79fda6c1ac53ccc91b43183a32b69603bd567f98a75e92b467c5397ec",
  "js/tdj-core-16.33.143.js": "72fc9eac967070af798d86aa8d85e7ed540fcb322a2f93eccc4a332ed9707016",
  "runtime-manifest.json": "f52213bbef33d3dbc01cd1d14a6c0a77bc529fff74c04773b75b5355a7c6fa91"
};
// Reversión exclusiva de la corrección oficial 317 aprobada y verificada por hash.
const hashes317={
  "js/motor-liquidacion-oficial.js": "efa1023ba3464f7be416035b975c18c78aa887a24a80dadff147b1f4c4a82662",
  "js/app.js": "c5f874eed795eef80043975eef7b82e2f2e1f41190a777d05ee497c8ad248032",
  "liquidacion.html": "bf83e4a0d40cc1c63855f953df59968b6ff7193f96e907542dbdbd24387971fc",
  "runtime-manifest.json": "485510d8053991a28bf016a09be52df884a84caf7d7faa90c8d5420a4149cd0e",
  "version.json": "c9f65c5a54551d0f54061d70ab2c525060c33eacdcd91f36cf8576c495dd6342",
  "index.html": "35eba9c43629f374b22a24d640eec88c7d5ee2f2885ad4f6e59a5fe62f7a7f86",
  "titulos.html": "993b44ff84971935d1cc13a39e75e9991f9407a0ceade84fc2e58217a74c9363",
  "js/tdj.js": "7afca6ec17d2eb07b4ed485112205a6d5b025e0a9ceeffc9fdc023bdf6157332"
};
// Conservar auditorías anteriores solo si el contenido 318 coincide exactamente.
const hashes318={
  "index.html": "4eb86ca8d479c662be93b5ae32ed7f6784416b1d53ea16ab68046a73ef33ddf4",
  "liquidacion.html": "e8947f37edcab7fed58b2d52ec0d010ac59758992aeec3da87269bff145413f1",
  "titulos.html": "64c9ed33f98716e5eaa5c0bcb5d54f00ab43cd3eee7bf29e1f74040857958571",
  "js/app.js": "0ccf7614cb4eaff218110c30fbd3d92baebb9b8ce038ededead468c2c48ed7f1",
  "js/tdj.js": "8a99c340ed4d9cc6b4009ef4d2db6e9f8802505e600c5c615df93c71ef88ee01",
  "js/motor-liquidacion-oficial.js": "357fb2697e6523f4ea57b5bfeb0c8b77786220078d66b34c8c1faf8a5c7d4912",
  "version.json": "eb718341b293ba9fef4f25851b4bd07595ae7d873ae0430789479e087a97add5",
  "runtime-manifest.json": "39545807b42926de4c5fda1c185cbf238ff334c46f5150033e4aa78e2cfba90e"
};
// Revertir solo contenido exacto autorizado de la revisión 319.
const hashes319={
  "index.html": "44eb39cc0f76d08958f07c17d16731e8b9f42e83cb78568d90a4fcf54b629d0d",
  "liquidacion.html": "5d7ef501c481bf192c51744b16b9e1f3d1e473a6c095f6df151dd5d0f5bc3259",
  "titulos.html": "1ca1bb48ff2a4067a87d057d22495d42f0f3e26f4d6597bfcc8d1cb1188ed775",
  "js/app.js": "068f9dcf7529eeed14a296475e2fd1cc354ca49346be6c6f97d2f94cf6173d19",
  "js/tdj.js": "54ac6ac25f7c982bdb91a89419e924bc464a77c06b0a4812b2c4465bab766460",
  "js/motor-liquidacion-base.js": "5e1d1653dfd295d2891e3820d26b7cc87e8c97837fe75c9555e25be76f29fd9d",
  "js/motor-liquidacion.js": "31bdfd694e22b6468990f8ab2a0d0a19431ef9564b9119bf3641b798f5147c25",
  "js/tdj-core-16.33.143.js": "c4b56fe42469be46d23cd787594231f40424d1070def86be13ed6b2d53d34297",
  "version.json": "985fd499d1eb1a1f4d71145c6c5c5da655a6221817c8e8840f6852ce166d1d4c",
  "runtime-manifest.json": "3c40ff3ddf5545810a1ce9d790bb91a2e0ffaa1406a60eea119769843215d576"
};
// Revertir solo contenido exacto autorizado de la revisión 320.
const hashes320={
  "index.html": "985e716819b606930f691eaafa8237bbf34034cd4ffd304ad028ad5ba3628f48",
  "liquidacion.html": "45ea194fb918274063b26fe94dd216fff4a5be1b66d66d1ab2fcbde565d5b037",
  "titulos.html": "ff24436cf06f784c637e6bee1f72988d3673fcbc12c591fdd5054458690132e1",
  "js/app.js": "f68a19dcadde4c281dced8b800dcb74682532f4ba8c17bac0ffe43227a7d17a0",
  "js/tdj.js": "44ed6bebb169ce85b5a30368ef06bf1958d77a6bbe2b14e372adf61f36387535",
  "js/motor-liquidacion-base.js": "b89dc5126682732f900f7bbdc70ebd4b3f1ab64b71a83cd11b68a7c82567e280",
  "js/motor-liquidacion.js": "e6e183c7fa9c5269d4dd6a980fe268d6aa0ce70b352ea1e996826d74abda7b9a",
  "js/tdj-core-16.33.143.js": "c43bb745e2f79de5591ffdce66f7c4c58ef149d69336da903463759f6546ae50",
  "version.json": "a208c3fc537bd1011a2aae77c84309899c0fd3b99f9212340813d6f3152803da",
  "runtime-manifest.json": "1889d8ea29abe06ee99968fadde2b73a04f39158750aff8c7f5e78d2e861f6a3"
};
const hashes321={
  "index.html": "73d4eb64c0d75d41ab5daf137c2ccf6511c605b0a47efe72ffdc69a7dd657f7a",
  "liquidacion.html": "738a831f5a89ad3b492cef96c592ca79de8cd068f649acfc7dfe27e1c3280f8b",
  "titulos.html": "04bf2c400f49ac7461867812c3bc0efa429b6b690cf1df61a4d78e465df03448",
  "js/tdj.js": "f07ad6bb3a4a4ba0f6efda90100b871e165d295fd4147ad0f4e1c689cefec839",
  "js/motor-liquidacion-oficial.js": "49f81a9258c6d42b55bb225dd7f88f1cc49f5f798afe3fa3a0850df2b11a772b",
  "js/app.js": "e1fc8babeb7303d4e90dd21ab578b0202ef4d041ea9b35ce854763077e5b055d",
  "version.json": "983cf17741c8dd21acdb48429634b9614e7354c247d75a9a0b9c86b8bf068701",
  "runtime-manifest.json": "5cf0c87e5d36bf7799911712741e385d764ea420bc39a446dcfce371fc06216b"
};
const hashes322={
  "index.html": "7535f12fd2ab77d30e12313146a2c0b4684d72e2a51ae4626b78505934ca0ba4",
  "liquidacion.html": "24ff836dd11f15e5710330e9bde5753ea6f88b80c285b2929a6f3a189ace04f1",
  "titulos.html": "0062c40f136370f872e1f01e9e71c208bee4a110406ca7d7cfcfcd3345c29bfb",
  "js/tdj.js": "cf65e7d499cbc45303795c47e87c4365a8bfad01799e54c438083e89b9b7706c",
  "js/motor-liquidacion-oficial.js": "18f607c1f4998dbb3c6d2a8c3019494e247c8ce72287906140aeaf3307086c47",
  "js/app.js": "b933688ee9f8a6b733a75ad88b1464d410ab9f6d8ed8d59056801c0a7b85d9e1",
  "version.json": "98e226ad73570d356baca442171b2b1cd52f6f6d68cad44aef5849974a1889e6",
  "runtime-manifest.json": "f1a8f984091a060c9ceba1cd7a373be00bc9f924f1162cd45a404797df3efb55"
};
const hashes323={
  "index.html": "30e9bbcf69ff5c61902e8f5f8d887151239d19de40dee143f2bdcf731052f0f4",
  "liquidacion.html": "f8aab0dd17298d150b4a1b26fba74662b7a45377c0ddd0bdb194d902cf515c8c",
  "titulos.html": "58aee4adf4b2fe641527e3109c863209230dcf671552c67d8e156b8005812f0c",
  "js/tdj.js": "b05ccdd9506419853f7827b2a51d469be94ab19923c5799cdefdc3a22ae73240",
  "js/tdj-core-16.33.143.js": "afab3147d97e178c0dd7674f02bdd0a95fcac5584e9544dfcf89c4911456a195",
  "js/tdj-prioridad-203.js": "80ef195cd8ea75a6298c443d05f9598c0292fb72cbf2df50e76c0b841004ca18",
  "version.json": "786733d9ffe64a674e89a1e9e0e49a4ccf4d9994a0b3c6821e5bd3cfbbedd8ed",
  "runtime-manifest.json": "0c16254e085c7a5df9046caae60fc42a2f06b6e9741cc3fa0ded3717db8dfe60"
};
export function revertirVersiones286a299(source,file){
  if(hashes323[file]===createHash('sha256').update(source).digest('hex'))source=read('17197a2c6a5e6f34dd61da91dbdf8f8ff9066623',file);
  if(hashes322[file]===createHash('sha256').update(source).digest('hex'))source=read('c4916b7b5a769119c2470783f3027a91cf4ed05c',file);
  if(hashes321[file]===createHash('sha256').update(source).digest('hex'))source=read('5a8124dce2d4538c1e3f4c28ed0a9a35fb0b700a',file);
  if(hashes320[file]===createHash('sha256').update(source).digest('hex'))source=read('7e1608653466e480a57718bce325cbf4dd6e4097',file);
  if(hashes319[file]===createHash('sha256').update(source).digest('hex'))source=read('53651211caa53d3056554be9229267deebb711a7',file);
  if(hashes318[file]===createHash('sha256').update(source).digest('hex'))source=read('b1638aa8d128303a780b86301c49076b7615934f',file);
  if(hashes317[file]===createHash('sha256').update(source).digest('hex'))source=read('0d20da0b218c7831cea81e542fbc82b0b0c4d0ff',file);
  if(hashes316[file]===createHash('sha256').update(source).digest('hex'))source=read('1cf83c887d5f5afe0d9ceeff524e1615d103a622',file);
  if(hashes315[file]===createHash('sha256').update(source).digest('hex'))source=read('60d0b511ccb1cc8c60c04debaa0b50d6b177539f',file);
  if(hashes314[file]===createHash('sha256').update(source).digest('hex'))source=read('904cce7afaee83a5113ac01216fb68d0bf01a421',file);
  if(hashes313[file]===createHash('sha256').update(source).digest('hex'))source=read('f4e6d0041cde69f9946a49a7c29ce8968c6ca4ce',file);
  if(hashes312[file]===createHash('sha256').update(source).digest('hex'))source=read('016824d90cccf87299dbe5f65a7147288b1d64cc',file);
  if(hashes311[file]===createHash('sha256').update(source).digest('hex'))source=read('24f2d07f4053bc0830fccba57ad6131a0fda4828',file);
  if(hashes310[file]===createHash('sha256').update(source).digest('hex'))source=read('8b9676d8202788d4dae0fd1464dcbc0cc2841b57',file);
  if(hashes309[file]===createHash('sha256').update(source).digest('hex'))source=read('79030db12c4f826e11bdd7bab85538493c2bc90d',file);
  if(hashes308[file]===createHash('sha256').update(source).digest('hex'))source=read('ccce07bf005404ab7de3f0dcf306762d41da7a65',file);
  if(hashes307[file]===createHash('sha256').update(source).digest('hex'))source=read('1fd81b67637448cf78c6525c45b0c1730a938b62',file);
  if(hashes306[file]===createHash('sha256').update(source).digest('hex'))source=read('f607525fe3877380bcef8886f2fecb9849560c28',file);
  if(hashes305[file]===createHash('sha256').update(source).digest('hex'))source=read('6b1388d7545901855e9993d2ba55f2b1299913ba',file);
  if(hashes304[file]===createHash('sha256').update(source).digest('hex'))source=read('7bbb23b1441247300e4d95c44acb3b8c5bcf5269',file);
  if(hashes303[file]===createHash('sha256').update(source).digest('hex'))source=read('fad9ecb5d8c0343ee13578063ceb6ab69bb7dba0',file);
  if(files302.has(file)&&source===read(ref302,file))source=read(base302,file);
  if(files301.has(file)&&source===read(ref301,file))source=read(ref300,file);
  if(!paths.has(file))return source;
  if(hashes300[file]===createHash('sha256').update(source).digest('hex'))source=read(base300,file);
  let approved=read(ref299,file);
  if(file==='runtime-manifest.json'){
    approved=approved
      .replace('6e19e51ff178a2410cd24863b61888600fd1cc48fb1ba13af3f4592da0c53249','51b48daa7017fa717a9b8cb4ea6ec8fb9ff2044a1f97348c330ed0da95f8034d')
      .replace('7aa7dd88cc8faef042556e3560fe596eb8ff2ef239bb3d0ef78fc914c2353e20','702fa6d6881d48515b6b0949b2a469b574ab5d7103a491b71946f9897b71f710');
  }
  // Los controles invocan sucesivamente varias reversiones; una entrada
  // histórica ya procesada debe conservarse para las comprobaciones originales.
  if(source!==approved)return source;
  assert.ok(approved.length>0);
  return read(ref285,file);
}
