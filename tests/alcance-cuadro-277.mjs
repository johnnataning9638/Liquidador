import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {revertirCuadro277} from './revertir-cuadro-277.mjs';
const readCurrent=f=>fs.readFileSync(f,'utf8');
const current=JSON.parse(readCurrent('version.json')).version;
assert.match(current,/^\d+\.\d+\.\d+$/,'La versión vigente debe ser válida');
assert.equal(JSON.parse(readCurrent('runtime-manifest.json')).version,current,'La versión vigente debe coincidir en el manifiesto');

// Comparar el alcance original con revisiones históricas, no con HEAD.
const read=f=>execFileSync('git',['show','e12160e7df6b7df1d6a47c12fb38db76bb695fa8:'+f],{encoding:'utf8',maxBuffer:20000000}).replaceAll('\r\n','\n');
const manifest=JSON.parse(read('runtime-manifest.json'));
assert.equal(manifest.version,'16.33.277');assert.equal(JSON.parse(read('version.json')).version,manifest.version);
for(const f of manifest.files){
 const before=execFileSync('git',['show','9ce40ca:'+f],{encoding:'utf8',maxBuffer:20000000}).replaceAll('\r\n','\n');
 assert.equal(revertirCuadro277(read(f),f),before,f+': cambios reversibles contra 276');
}
for(const [label,readSource] of [[current,readCurrent],['histórica 16.33.277',read]]) {
 for(const f of ['js/app.js','js/tdj-core-16.33.143.js'])assert.doesNotMatch(readSource(f),/htmlProyeccionesBeneficio|pintarProyeccionesBeneficio|filasProyeccionesBeneficio|proyeccionesBeneficio/,label+': sin panel ni sección de exportación adicional');
 assert.doesNotMatch(readSource('js/proyeccion-beneficio-276.js'),/valor:\s*[1-9]|Math\.MAX_SAFE_INTEGER|localStorage|fetch\(/,label+': sin dinero inventado ni persistencia');
}
console.log('Versión vigente sincronizada: '+current);
console.log('ALCANCE HISTÓRICO 277 OK: cambios autorizados delimitados, fórmula oficial y demás reglas reversibles, sin panel adicional');
