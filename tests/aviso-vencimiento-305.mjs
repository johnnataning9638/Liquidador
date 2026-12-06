import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('js/app.js','utf8');
const fn=source.slice(source.indexOf('function renderCalendario(){'),source.indexOf('function tasaParaPago('));
const box={innerHTML:'',hidden:false};
const d={nit:'900123456',anio:2025,concepto:'RENTA'};
let result={disponible:false,advertencias:['Para renta con vencimiento 2026 se requiere perfil']};
const context={ $:()=>box,leerFormulario:()=>d,calendarioMotor:{fechaVencimiento:()=>result},esc:x=>x,fechaVisible:x=>x };
vm.createContext(context);vm.runInContext(fn,context);
for(const concepto of ['RENTA','IVA','RETENCION','SIMPLE','PRODUCTOS PLASTICOS']){
 d.concepto=concepto;box.innerHTML='anterior';context.renderCalendario();
 assert.equal(box.innerHTML,'');assert.equal(box.hidden,true);
}
result={disponible:true,fecha:'2026-05-01',clave:'RENTA',detalle:'Regla',fuente:'DIAN'};
context.renderCalendario();assert.equal(box.hidden,false);assert.match(box.innerHTML,/2026-05-01/);
result={disponible:false,advertencias:['Sin regla']};context.renderCalendario();assert.equal(box.innerHTML,'');assert.equal(box.hidden,true);
d.nit='';context.renderCalendario();assert.equal(box.hidden,true);assert.equal(box.innerHTML,'');
console.log('Avisos de calendario individual: ocultos; consulta válida conservada.');
