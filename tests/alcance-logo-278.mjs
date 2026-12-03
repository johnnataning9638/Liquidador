import './pdf-sin-logo-278.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {revertirLogo278} from './revertir-logo-278.mjs';
// La versión vigente debe coincidir en ambos archivos de publicación.
const current=JSON.parse(fs.readFileSync('version.json','utf8')).version;
assert.match(current,/^\d+\.\d+\.\d+$/,'La versión vigente debe ser válida');
assert.equal(JSON.parse(fs.readFileSync('runtime-manifest.json','utf8')).version,current,'La versión vigente debe coincidir en el manifiesto');

// El alcance byte a byte compara las dos revisiones históricas, no HEAD.
const readAt=(ref,f)=>execFileSync('git',['show',ref+':'+f],{encoding:'utf8',maxBuffer:20000000}).replaceAll('\r\n','\n');
const read=f=>readAt('e60b4a8dbf0a3ef5627be9bcd16e7b3bead126a3',f);
const before=f=>readAt('e12160e7df6b7df1d6a47c12fb38db76bb695fa8',f);
const m=JSON.parse(read('runtime-manifest.json'));
assert.equal(m.version,'16.33.278','Versión de la revisión histórica');
assert.equal(JSON.parse(read('version.json')).version,m.version);
for(const f of m.files)assert.equal(revertirLogo278(read(f),f),before(f),f+': retirada visual reversible');
for(const f of m.files.filter(f=>f.startsWith('datos/')||/motor-|proyeccion-beneficio|importador|supabase/.test(f)))assert.equal(read(f),before(f),f+': cálculo y parámetros idénticos');
for(const f of ['js/app.js','js/tdj-pdf-cierre-16.33.188.js','js/tdj-soporte-sancion-255.js'])assert.equal(read(f),before(f).replaceAll('<div class="pdf-logo">DIAN</div>','<div aria-hidden="true"></div>'),f+': solo quitar rótulo');
assert.equal(read('js/tdj-core-16.33.143.js'),before('js/tdj-core-16.33.143.js').replaceAll('<div class="pdf-logo">DIAN</div>','<div aria-hidden="true"></div>').replace('tdj-soporte-sancion-255.js?v=16.33.255','tdj-soporte-sancion-255.js?v=16.33.278'),'TDJ: solo rótulo y caché de su plantilla');
console.log('Versión vigente sincronizada: '+current);
console.log('ALCANCE HISTÓRICO 278 OK: cálculos, beneficios, parámetros, Excel e importadores idénticos; solo rótulo PDF, caché y versión');
