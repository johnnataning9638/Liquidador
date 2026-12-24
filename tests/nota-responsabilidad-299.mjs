import assert from 'node:assert/strict';
import fs from 'node:fs';
import {revertirVersiones286a299} from './revertir-versiones-286-a-299.mjs';
import {execFileSync} from 'node:child_process';

const previous='7cdeafe0c02d137c03df3a226cc3bb4f0ce3aca8';
const version=JSON.parse(fs.readFileSync('version.json','utf8'));
if(version.version==='16.33.323'){
 const base='17197a2c6a5e6f34dd61da91dbdf8f8ff9066623';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);assert.deepEqual(manifest.files,prior.files);
 const allowed=new Set(['js/tdj-prioridad-203.js','js/tdj-core-16.33.143.js','runtime-manifest.json','version.json','index.html','liquidacion.html','titulos.html','js/tdj.js']);
 for(const file of manifest.files){
  const current=fs.readFileSync(file), before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(current.equals(before))continue;
  assert.ok(allowed.has(file),file+': fuera de alcance');
  const actual=current.toString('utf8'),previous=before.toString('utf8');
  if(['liquidacion.html','index.html','titulos.html','js/tdj.js'].includes(file))assert.equal(actual.replaceAll('16.33.323','16.33.322'),previous);
  if(file==='js/tdj-core-16.33.143.js')assert.equal(actual.replace('tdj-prioridad-203.js?v=16.33.323','tdj-prioridad-203.js?v=16.33.311'),previous);
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(previous,file),file+': revisión 323 exacta');
 }
 console.log('Alcance 323: cierre residual TDJ; motores, datos y demás recursos intactos.');
 process.exit(0);
}
if(version.version==='16.33.322'){
 const base='c4916b7b5a769119c2470783f3027a91cf4ed05c';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);assert.deepEqual(manifest.files,prior.files);
 const allowed=new Set(['js/motor-liquidacion-oficial.js','js/app.js','liquidacion.html','runtime-manifest.json','version.json','index.html','titulos.html','js/tdj.js']);
 for(const file of manifest.files){
  const source=fs.readFileSync(file), before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(allowed.has(file),file+': fuera de alcance');
  const actual=source.toString('utf8'),previous=before.toString('utf8');
  if(['liquidacion.html','index.html','titulos.html','js/tdj.js'].includes(file))assert.equal(actual.replaceAll('16.33.322','16.33.321'),previous);
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(previous,file),file+': revisión 322 exacta');
 }
 console.log('Alcance 322: actualización sanción oficial individual y soportes; otros motores, parámetros y recursos intactos.');
 process.exit(0);
}
if(version.version==='16.33.321'){
 const base='5a8124dce2d4538c1e3f4c28ed0a9a35fb0b700a';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);assert.deepEqual(manifest.files,prior.files);
 const allowed=new Set(['js/motor-liquidacion-oficial.js','js/app.js','liquidacion.html','runtime-manifest.json','version.json','index.html','titulos.html','js/tdj.js']);
 for(const file of manifest.files){
  const source=fs.readFileSync(file), before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(allowed.has(file),file+': fuera de alcance');
  const actual=source.toString('utf8'),previous=before.toString('utf8');
  if(['liquidacion.html','index.html','titulos.html','js/tdj.js'].includes(file))assert.equal(actual.replaceAll('16.33.321','16.33.320'),previous);
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(previous,file),file+': revisión 321 exacta');
 }
 console.log('Alcance 321: actualización sanción oficial individual y soportes; otros motores, parámetros y recursos intactos.');
 process.exit(0);
}
if(version.version==='16.33.320'){
 const base='7e1608653466e480a57718bce325cbf4dd6e4097';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);assert.deepEqual(manifest.files,prior.files);
 const allowed=new Set(['js/motor-liquidacion-base.js','js/motor-liquidacion.js','js/app.js','js/tdj-core-16.33.143.js','liquidacion.html','runtime-manifest.json','version.json','index.html','titulos.html','js/tdj.js']);
 for(const file of manifest.files){
  const source=fs.readFileSync(file), before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(allowed.has(file),file+': fuera de alcance');
  const actual=source.toString('utf8'),previous=before.toString('utf8');
  if(['liquidacion.html','index.html','titulos.html','js/tdj.js','js/app.js','js/tdj-core-16.33.143.js','js/motor-liquidacion.js'].includes(file))assert.equal(actual.replaceAll('16.33.320','16.33.319'),previous);
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(previous,file),file+': revisión 320 exacta');
 }
 console.log('Alcance 320: divisor histórico privado, caché y versión; oficial, parámetros y otros recursos intactos.');
 process.exit(0);
}
if(version.version==='16.33.319'){
 const base='53651211caa53d3056554be9229267deebb711a7';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);assert.deepEqual(manifest.files,prior.files);
 const allowed=new Set(['js/motor-liquidacion-base.js','js/motor-liquidacion.js','js/app.js','js/tdj-core-16.33.143.js','liquidacion.html','runtime-manifest.json','version.json','index.html','titulos.html','js/tdj.js']);
 for(const file of manifest.files){
  const source=fs.readFileSync(file), before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(allowed.has(file),file+': fuera de alcance');
  const actual=source.toString('utf8'),previous=before.toString('utf8');
  if(['liquidacion.html','index.html','titulos.html','js/tdj.js'].includes(file))assert.equal(actual.replaceAll('16.33.319','16.33.318'),previous);
  if(['js/app.js','js/tdj-core-16.33.143.js','js/motor-liquidacion.js'].includes(file))assert.equal(actual.replaceAll('16.33.319','16.33.311'),previous);
  if(file==='js/motor-liquidacion-base.js')assert.equal(actual,previous.replace('      // Excluir títulos para conservar sus reglas específicas y no tocar SIMPLE/oficial.','      // Los TDJ > $1.000 comparten esta proporción; los de cuantía mínima ya\n      // salieron por su ruta especial. SIMPLE y oficial quedan fuera.').replace('        && !pago.esTDJ && !String(pago.tdj||"").trim()\n',''));
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(previous,file),file+': revisión 319 exacta');
 }
 console.log('Alcance 319: exclusivamente TDJ anticipados privados ordinarios y caché/versión; pagos, SIMPLE, oficial y restantes recursos intactos.');
 process.exit(0);
}
if(version.version==='16.33.318'){
 const base='b1638aa8d128303a780b86301c49076b7615934f';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);assert.deepEqual(manifest.files,prior.files);
 const allowed=new Set(['js/motor-liquidacion-oficial.js','js/app.js','liquidacion.html','runtime-manifest.json','version.json','index.html','titulos.html','js/tdj.js']);
 for(const file of manifest.files){
  const source=fs.readFileSync(file), before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(allowed.has(file),file+': fuera de alcance');
  const actual=source.toString('utf8'),previous=before.toString('utf8');
  if(['js/app.js','liquidacion.html','index.html','titulos.html','js/tdj.js'].includes(file))assert.equal(actual.replaceAll('16.33.318','16.33.317'),previous);
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(previous,file),file+': revisión 318 exacta');
 }
 console.log('Alcance 318: divisor oficial individual, caché y versión; recursos privados, SIMPLE y TDJ intactos.');
 process.exit(0);
}
if(version.version==='16.33.317'){
 const base='0d20da0b218c7831cea81e542fbc82b0b0c4d0ff';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);assert.deepEqual(manifest.files,prior.files);
 const allowed=new Set(['js/motor-liquidacion-oficial.js','js/app.js','liquidacion.html','runtime-manifest.json','version.json','index.html','titulos.html','js/tdj.js']);
 for(const file of manifest.files){
  const source=fs.readFileSync(file), before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(allowed.has(file),file+': fuera de alcance');
  const actual=source.toString('utf8'),previous=before.toString('utf8');
  if(file==='js/app.js')assert.equal(actual.replace('motor-liquidacion-oficial.js?v=16.33.317','motor-liquidacion-oficial.js?v=16.33.311').replace(',tasaPagoOficialIndividual:true',''),previous);
  if(['liquidacion.html','index.html','titulos.html','js/tdj.js'].includes(file))assert.equal(actual.replaceAll('16.33.317','16.33.316'),previous);
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(previous,file),file+': revisión 317 exacta');
 }
 console.log('Alcance 317: solo motor oficial individual, caché y versión; todos los recursos privados, SIMPLE y TDJ intactos.');
 process.exit(0);
}
if(version.version==='16.33.303'){
 const base='fad9ecb5d8c0343ee13578063ceb6ab69bb7dba0';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 assert.equal(manifest.version,version.version);
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.deepEqual(manifest.files,prior.files);
 for(const file of manifest.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  const allowed=['index.html','liquidacion.html','titulos.html','js/tdj.js','js/importacion-web-pdf/pdf.js','js/importacion-web-pdf/ui.js','js/app.js','js/tdj-core-16.33.143.js','js/tdj-pdf-cierre-16.33.188.js','js/tdj-pdf-cierre-16.33.189.js','runtime-manifest.json','version.json'];
  assert.ok(allowed.includes(file),file+': cambio no autorizado');
  const current=source.toString('utf8');
  assert.notEqual(revertirVersiones286a299(current,file),current,file+': modificación 303 exacta');
 }
 console.log('Nota de responsabilidad y recursos: revisión 303 autorizada, motores y datos intactos');
 process.exit(0);
}
if(version.version==='16.33.316'){
 const base='1cf83c887d5f5afe0d9ceeff524e1615d103a622';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files,prior.files);
 const allowed=new Set(['index.html','liquidacion.html','titulos.html','js/tdj.js','js/app.js','js/tdj-core-16.33.143.js','js/importacion-web-pdf/modelo.js','js/importacion-web-pdf/pdf.js','js/importacion-web-pdf/ui.js','runtime-manifest.json','version.json']);
 for(const file of manifest.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(allowed.has(file),file+': cambio fuera de alcance');
  const actual=source.toString('utf8'),previous=before.toString('utf8');
  if(['index.html','liquidacion.html','titulos.html','js/tdj.js'].includes(file))assert.equal(actual.replaceAll('16.33.316','16.33.315'),previous,file+': solo versión/caché');
  if(['js/app.js','js/tdj-core-16.33.143.js'].includes(file))assert.equal(actual.replace("modelo.js?v=16.33.316","modelo.js"),previous,file+': solo caché del importador');
  if(file==='js/importacion-web-pdf/ui.js')assert.equal(actual.replace('pdf.js?v=16.33.316','pdf.js?v=16.33.311'),previous);
  if(file==='js/importacion-web-pdf/modelo.js')assert.equal(actual.split('\n').filter(l=>!l.includes("s==='PRODUCTOS ULTRAPROCESADOS'")).join('\n'),previous);
  if(file==='js/importacion-web-pdf/pdf.js')assert.equal(actual.split('\n').filter(l=>!l.includes("saldo==='IMPUESTO A LOS PROD'")).join('\n').replace('modelo.js?v=16.33.316','modelo.js?v=16.33.311'),previous);
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(previous,file),file+': revisión 316 exacta');
 }
 console.log('Alcance 316: importador ultraprocesados y caché exclusivamente; motores y datos intactos.');
 process.exit(0);
}
if(version.version==='16.33.315'){
 const base='60d0b511ccb1cc8c60c04debaa0b50d6b177539f';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files,prior.files);
 const pdf=new Set(['js/app.js','js/tdj-core-16.33.143.js','js/tdj-pdf-cierre-16.33.188.js','js/tdj-pdf-cierre-16.33.189.js']);
 const allowed=new Set([...pdf,'js/tdj.js','index.html','liquidacion.html','titulos.html','runtime-manifest.json','version.json']);
 for(const file of manifest.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(allowed.has(file),file+': cambio fuera de alcance');
  const actual=source.toString('utf8'),previous=before.toString('utf8');
  if(!['runtime-manifest.json','version.json'].includes(file)){
   let restored=actual.replaceAll('16.33.315','16.33.314');
   if(pdf.has(file)){
    const css=/  \/\* Cierre continuo: conservar el salto inicial y aprovechar el espacio entre resúmenes\. \*\/[\s\S]*?\n  }\n/;
    assert.match(restored,css);restored=restored.replace(css,'');
   }
   if(file==='js/tdj-pdf-cierre-16.33.189.js'){
    restored=restored.replace('sec.style.breakBefore=i===0?"page":"auto";\n        sec.style.pageBreakBefore=i===0?"always":"auto";\n        sec.style.breakAfter="auto";\n        sec.style.pageBreakAfter="auto";','sec.style.breakBefore="page";\n        sec.style.pageBreakBefore="always";\n        sec.style.breakAfter=i===sections.length-1?"auto":"page";\n        sec.style.pageBreakAfter=i===sections.length-1?"auto":"always";');
   }
   assert.equal(restored,previous,file+': solo paginación de cierre y caché');
  }
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(previous,file),file+': revisión 315 exacta');
 }
 console.log('Alcance 315: cierre PDF y caché exclusivamente; motores y datos intactos.');
 process.exit(0);
}
if(version.version==='16.33.314'){
 const base='904cce7afaee83a5113ac01216fb68d0bf01a421';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files,prior.files);
 const css=new Map([
  ['js/app.js',/function estilosPdf\(\)\{\s*return `[\s\S]*?`;/],
  ['js/tdj-core-16.33.143.js',/const css=`\s*@page[\s\S]*?`;/],
  ['js/tdj-pdf-cierre-16.33.188.js',/style.textContent=`[\s\S]*?`;/],
  ['js/tdj-pdf-cierre-16.33.189.js',/const CSS=`[\s\S]*?`;/]
 ]);
 const allowed=new Set([...css.keys(),'js/tdj.js','index.html','liquidacion.html','titulos.html','runtime-manifest.json','version.json']);
 for(const file of manifest.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(allowed.has(file),file+': cambio fuera de alcance');
  const actual=source.toString('utf8'),previous=before.toString('utf8');
  if(css.has(file)){
   assert.match(actual,css.get(file));assert.match(previous,css.get(file));
   assert.equal(actual.replace(css.get(file),'CSS').replace('tdj-pdf-cierre-16.33.188.js?v=16.33.314','tdj-pdf-cierre-16.33.188.js?v=16.33.311'),previous.replace(css.get(file),'CSS'),file+': solo CSS de impresión');
  }else if(!['runtime-manifest.json','version.json'].includes(file)){
   assert.equal(actual.replaceAll('16.33.314','16.33.313'),previous,file+': solo versión/caché');
  }
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(previous,file),file+': revisión 314 exacta');
 }
 console.log('Alcance 314: CSS PDF y caché únicamente; motores, datos y plantillas intactos.');
 process.exit(0);
}
if(version.version==='16.33.313'){
 const base='f4e6d0041cde69f9946a49a7c29ce8968c6ca4ce';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files,prior.files);
 const allowed=new Set(["index.html", "js/tdj.js", "liquidacion.html", "runtime-manifest.json", "titulos.html", "version.json", "js/app.js", "js/tdj-core-16.33.143.js", "js/operaciones-valores.js", "js/beneficio-solo-sancion-306.js", "js/tdj-tasa-bridge-16.33.174.js", "js/tdj-visual-beneficios.js", "js/tdj-import-beneficio-16.33.192.js"]);
 for(const file of prior.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(allowed.has(file),file+': cambio fuera de alcance');
  assert.equal(revertirVersiones286a299(source.toString('utf8'),file),revertirVersiones286a299(before.toString('utf8'),file),file+': revisión 313 exacta');
 }
 const beneficio='js/beneficio-solo-sancion-306.js';
 const reglas=s=>s.slice(s.indexOf('// La clasificación'),s.indexOf('export function datosSoloSancionTarjeta'));
 assert.equal(reglas(fs.readFileSync(beneficio,'utf8')),reglas(execFileSync('git',['show',base+':'+beneficio],{encoding:'utf8'})),'Reglas de beneficio intactas; solo cambia la lectura de la tarjeta');
 console.log('Alcance 313: edición y lectura de importes; motores y datos intactos byte por byte.');
 process.exit(0);
}
if(version.version==='16.33.312'){
 const base='016824d90cccf87299dbe5f65a7147288b1d64cc';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 const helper='js/operaciones-valores.js';
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files.filter(f=>f!==helper),prior.files);
 assert.equal(manifest.files.filter(f=>f===helper).length,1);
 const allowed=new Set(['index.html','liquidacion.html','titulos.html','js/tdj.js','js/app.js','js/tdj-core-16.33.143.js','runtime-manifest.json','version.json']);
 for(const file of prior.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(allowed.has(file),file+': cambio fuera de alcance');
  const actual=source.toString('utf8');
  if(!['runtime-manifest.json','version.json'].includes(file)){
   const entradas=actual.split('\n').filter(line=>line.includes('habilitarOperacionesValor'));
   assert.equal(entradas.length,file==='js/app.js'?3:file==='js/tdj-core-16.33.143.js'?4:0,file);
   assert.equal(actual.split('\n').filter(line=>!line.includes('habilitarOperacionesValor')).join('\n').replaceAll('16.33.312','16.33.311'),before.toString('utf8'),file+': solo captura y caché');
  }
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(before.toString('utf8'),file),file+': revisión 312 exacta');
 }
 console.log('Alcance 312: solo captura de importes, motores y datos intactos byte por byte.');
 process.exit(0);
}
if(version.version==='16.33.311'){
 const base='24f2d07f4053bc0830fccba57ad6131a0fda4828';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files,prior.files);
 for(const file of manifest.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(!file.startsWith('datos/')&&file!=='js/supabase-config.js');
  const actual=source.toString('utf8');
  if(!['runtime-manifest.json','version.json'].includes(file)){
    const priorText=before.toString('utf8');
    const restored=actual.replaceAll('16.33.311','16.33.310');
    assert.equal(restored,file==='js/tdj-core-16.33.143.js'
      ? priorText.replace('Soporte Liquidación TDJ - Títulos</title>','Soporte Liquidación Múltiple</title>')
      : file==='js/app.js'?priorText.replace('Soporte Liquidación DIAN</title>','Soporte Liquidación Individual</title>') : priorText,file+': solo título PDF o caché');
  }
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(before.toString('utf8'),file),file+': revisión 311 exacta');
 }
 console.log('Alcance 311: solo títulos de ventanas y caché; cálculos y datos conservados.');
 process.exit(0);
}
if(version.version==='16.33.310'){
 const base='8b9676d8202788d4dae0fd1464dcbc0cc2841b57';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files,prior.files);
 const pdf=new Set(['js/app.js','js/excedentes-soporte.js','js/tdj-pdf-cierre-16.33.188.js']);
 for(const file of manifest.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(!file.startsWith('datos/')&&file!=='js/supabase-config.js');
  const actual=source.toString('utf8');
  if(!pdf.has(file)&&!['runtime-manifest.json','version.json'].includes(file))
    assert.equal(actual.replaceAll('16.33.310','16.33.309'),before.toString('utf8'),file+': solo caché');
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(before.toString('utf8'),file),file+': revisión 310 exacta');
 }
 console.log('Alcance 310: presentación PDF y caché; cálculos y datos conservados.');
 process.exit(0);
}
if(version.version==='16.33.309'){
 const base='79030db12c4f826e11bdd7bab85538493c2bc90d';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files,prior.files);
 const calculo=['js/proyeccion-beneficio-276.js','js/app.js','js/motor-liquidacion.js','js/motor-liquidacion-oficial.js','js/tdj-core-16.33.143.js'];
 for(const file of manifest.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(!file.startsWith('datos/')&&file!=='js/supabase-config.js');
  const actual=source.toString('utf8');
  if(!calculo.includes(file)&&!['runtime-manifest.json','version.json'].includes(file))
    assert.equal(actual.replaceAll('16.33.309','16.33.308'),before.toString('utf8'),file+': solo caché');
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(before.toString('utf8'),file),file+': revisión 309 exacta');
 }
 console.log('Alcance 309: solo sanción sin impuesto y caché; datos conservados.');
 process.exit(0);
}
if(version.version==='16.33.308'){
 const base='ccce07bf005404ab7de3f0dcf306762d41da7a65';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files,prior.files);
 const calculo=['js/motor-liquidacion-base.js','js/motor-liquidacion-oficial.js','js/tdj-core-16.33.143.js','js/tdj-prioridad-203.js'];
 for(const file of manifest.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(!file.startsWith('datos/')&&file!=='js/supabase-config.js');
  const actual=source.toString('utf8');
  if(!calculo.includes(file)&&!['runtime-manifest.json','version.json'].includes(file))
    assert.equal(actual.replaceAll('16.33.308','16.33.307'),before.toString('utf8'),file+': solo caché');
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(before.toString('utf8'),file),file+': revisión 308 exacta');
 }
 console.log('Alcance 308: solo sanción sin impuesto y caché; datos conservados.');
 process.exit(0);
}
if(version.version==='16.33.307'){
 const base='1fd81b67637448cf78c6525c45b0c1730a938b62';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files,prior.files);
 const calculo=['js/motor-liquidacion-base.js','js/motor-liquidacion-oficial.js','js/tdj-core-16.33.143.js'];
 for(const file of manifest.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(!file.startsWith('datos/')&&file!=='js/supabase-config.js');
  const actual=source.toString('utf8');
  if(!calculo.includes(file)&&!['runtime-manifest.json','version.json'].includes(file))
    assert.equal(actual.replaceAll('16.33.307','16.33.306'),before.toString('utf8'),file+': solo caché');
  assert.equal(revertirVersiones286a299(actual,file),revertirVersiones286a299(before.toString('utf8'),file),file+': revisión 307 exacta');
 }
 console.log('Alcance 307: solo sanción sin impuesto y caché; datos conservados.');
 process.exit(0);
}
if(version.version==='16.33.306'){
 const base='f607525fe3877380bcef8886f2fecb9849560c28';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 const nuevo='js/beneficio-solo-sancion-306.js';
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files.filter(f=>f!==nuevo),prior.files);
 assert.equal(manifest.files.filter(f=>f===nuevo).length,1);
 for(const file of manifest.files){
  if(file===nuevo)continue;
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(!file.startsWith('datos/')&&file!=='js/supabase-config.js',file+': datos protegidos');
  const actual=source.toString('utf8');
  const reconstruido=revertirVersiones286a299(actual,file);
  assert.notEqual(reconstruido,actual,file+': revisión 306 exacta');
  assert.equal(reconstruido,revertirVersiones286a299(before.toString('utf8'),file),file+': equivalente histórico exacto');
 }
 console.log('Alcance 306: cambios de solo sanción delimitados; datos y recursos anteriores conservados.');
 process.exit(0);
}
if(version.version==='16.33.305'){
 const base='6b1388d7545901855e9993d2ba55f2b1299913ba';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.equal(manifest.version,version.version);
 assert.deepEqual(manifest.files,prior.files);
 for(const file of manifest.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  assert.ok(["index.html", "js/app.js", "js/importacion-web-pdf/pdf.js", "js/importacion-web-pdf/ui.js", "js/motor-liquidacion-oficial.js", "js/motor-liquidacion.js", "js/tdj-core-16.33.143.js", "js/tdj-pdf-cierre-16.33.189.js", "js/tdj.js", "liquidacion.html", "runtime-manifest.json", "titulos.html", "version.json"].includes(file),file+': cambio no autorizado');
  assert.notEqual(revertirVersiones286a299(source.toString('utf8'),file),source.toString('utf8'));
  if(file.startsWith('js/') && file!=='js/app.js')assert.equal(source.toString('utf8').replaceAll('16.33.305','16.33.304'),before.toString('utf8'));
 }
 console.log('Alcance 305: revisión visual individual y caché; datos y motores intactos.');
 process.exit(0);
}
if(version.version==='16.33.304'){
 const base='7bbb23b1441247300e4d95c44acb3b8c5bcf5269';
 const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
 assert.equal(manifest.version,version.version);
 const prior=JSON.parse(execFileSync('git',['show',base+':runtime-manifest.json'],{encoding:'utf8'}));
 assert.deepEqual(manifest.files,prior.files);
 for(const file of manifest.files){
  const source=fs.readFileSync(file);
  const before=execFileSync('git',['show',base+':'+file],{maxBuffer:100000000});
  if(source.equals(before))continue;
  const allowed=["index.html", "js/app.js", "js/importacion-web-pdf/pdf.js", "js/importacion-web-pdf/ui.js", "js/motor-liquidacion-base.js", "js/motor-liquidacion-oficial.js", "js/motor-liquidacion.js", "js/tdj-core-16.33.143.js", "js/tdj-pdf-cierre-16.33.189.js", "js/tdj.js", "liquidacion.html", "runtime-manifest.json", "titulos.html", "version.json"];
  assert.ok(allowed.includes(file),file+': cambio no autorizado');
  const current=source.toString('utf8');
  assert.notEqual(revertirVersiones286a299(current,file),current,file+': modificación 304 exacta');
 }
 console.log('Nota de responsabilidad y recursos: revisión 304 autorizada, alcance exclusivo y datos intactos');
 process.exit(0);
}
const note='La presente herramienta constituye un instrumento de apoyo para la liquidación de obligaciones tributarias y no sustituye los aplicativos oficiales de la Entidad.';
const responsibility='Su uso, así como la validación de los resultados obtenidos, es responsabilidad del funcionario que la utiliza.';
for (const file of ['index.html','liquidacion.html','titulos.html']) {
  const body=fs.readFileSync(file,'utf8');
  const block=body.match(/<aside class="nota-responsabilidad[^"]*" aria-labelledby="nota-responsabilidad-titulo">[\s\S]*?<\/aside>/g);
  assert.equal(block?.length,1,file+': una nota');
  assert.ok(block[0].includes(note)&&block[0].includes(responsibility),file+': texto íntegro');
  const position=body.indexOf(block[0]);
  if(file==='index.html') assert.ok(position>body.indexOf('ABRIR LIQUIDACIÓN MÚLTIPLE')&&position<body.indexOf('</main>'));
  else assert.ok(position>body.indexOf('</header>')&&position<body.indexOf('<nav class="tabs-nav"')&&position<body.indexOf('<section class="tab-pane'));
  const baseline=execFileSync('git',['show',previous+':'+file],{encoding:'utf8'});
  const restored=body.replace(/<style id="estilos-nota-responsabilidad">[\s\S]*?<\/style>\n/,'').replace(block[0]+'\n','').replaceAll(version.version,'16.33.298');
  assert.equal(restored,baseline,file+': sin otras modificaciones');
}
const manifest=JSON.parse(fs.readFileSync('runtime-manifest.json','utf8'));
assert.equal(manifest.version,version.version);
const previousManifest=JSON.parse(execFileSync('git',['show',previous+':runtime-manifest.json'],{encoding:'utf8'}));
assert.deepEqual(manifest.files,previousManifest.files,'Mismos recursos publicados');
const exempt=new Set(['index.html','liquidacion.html','titulos.html','js/tdj.js','version.json','runtime-manifest.json']);
const importadores300=['js/importacion-web-pdf/modelo.js','js/importacion-web-pdf/pdf.js','js/importacion-web-pdf/ui.js'];
if(['16.33.300','16.33.301','16.33.302'].includes(version.version))for(const file of importadores300)exempt.add(file);
// 302 solo amplía el importador: exigir los tres archivos aprobados byte a byte.
if(version.version==='16.33.302')for(const file of importadores300){
  const approved=execFileSync('git',['show','3e4761089e92102b0014be142482f46b1a253797:'+file],{maxBuffer:20000000});
  assert.deepEqual(fs.readFileSync(file),approved,file+': revisión PDF Riqueza 302 exacta');
}
const autorizados301=['js/app.js','js/motor-liquidacion-base.js','js/motor-liquidacion.js','js/tdj-core-16.33.143.js'];
if(['16.33.301','16.33.302'].includes(version.version))for(const file of autorizados301){
  exempt.add(file);
  assert.equal(fs.readFileSync(file,'utf8'),execFileSync('git',['show','f48ceeb2bc65fe53d8afe762ff3891edad0ceb41:'+file],{encoding:'utf8',maxBuffer:20000000}),file+': revisión autorizada exacta');
}
for(const file of manifest.files.filter(f=>!exempt.has(f))){
  const previousBlob=execFileSync('git',['rev-parse',previous+':'+file],{encoding:'utf8'}).trim();
  const currentBlob=execFileSync('git',['hash-object',file],{encoding:'utf8'}).trim();
  assert.equal(currentBlob,previousBlob,file+': idéntico byte a byte a producción');
}
const baselineTDJ=execFileSync('git',['show',previous+':js/tdj.js'],{encoding:'utf8'});
assert.equal(fs.readFileSync('js/tdj.js','utf8').replaceAll(version.version,'16.33.298'),baselineTDJ,'TDJ: solo versión');
const changed=execFileSync('git',['diff','--name-only',previous,'HEAD','--','js/','datos/'],{encoding:'utf8'}).trim().split(/\r?\n/).filter(Boolean);
assert.deepEqual(changed,['16.33.301','16.33.302'].includes(version.version)?[...importadores300,...autorizados301,'js/tdj.js'].sort():version.version==='16.33.300'?[...importadores300,'js/tdj.js']:['js/tdj.js'],'Solo archivos autorizados; datos y parámetros intactos');
console.log('Nota de responsabilidad: ubicación, texto, versión y conservación de cálculos OK');
