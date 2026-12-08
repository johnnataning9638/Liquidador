import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const core=fs.readFileSync('js/tdj-core-16.33.143.js','utf8');
const app=fs.readFileSync('js/app.js','utf8');
const titleOf=(source,nitArchivo)=>{
 const template=source.split('\n').find(s=>s.includes('win.document.write('))?.match(/<title>(.*?)<\/title>/)?.[1];
 assert.ok(template,'El exportador escribe el título de la ventana');
 return vm.runInNewContext('`'+template+'`',{nitArchivo});
};
for(const [src,title] of [[app,'Soporte Liquidación Individual'],[core,'Soporte Liquidación Múltiple']]){
 assert.equal(titleOf(src,''),title);
 assert.equal(titleOf(src,'900000001'),'900000001 '+title,'Conserva prefijo NIT cuando existe');
}
console.log('Títulos de exportación individual y múltiple verificados con y sin NIT');
