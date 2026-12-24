import assert from 'node:assert/strict';
import {MotorLiquidacion} from '../js/motor-liquidacion.js';
import {ajustarTDJParaPagosPosteriores} from '../js/tdj-prioridad-203.js';
const motor=new MotorLiquidacion({tasasMoratorias:[{desde:'2026-01-01',hasta:'2026-12-31',tasas:{'TASA DIAN':.2727},metodologia:'INTERES_SIMPLE_DIARIO'}]});
const t={id:'T1',fecha:'2026-12-21',valor:17212854,esTDJ:true,tdj:'T1',tipo:'TASA DIAN'};
const p={id:'P1',fecha:'2026-12-23',valor:56526000,tipo:'TASA DIAN'};
const datos={concepto:'VENTAS',anio:2026,periodo:5,tipoLiquidacion:'PRIVADA',tieneSancion:'NO',vencimientos:[{id:'V1',fecha:'2026-11-23',impuesto:72146371}],pagos:[t,p],fechaCorte:p.fecha};
const original=structuredClone(datos);
const ajuste=ajustarTDJParaPagosPosteriores(motor,datos,{soloTDJId:t.id});
const r=motor.calcular(ajuste);
console.log('valor TDJ',ajuste.pagos[0].valor,'saldo',r.total,JSON.stringify(r.detalle.map(d=>({id:d.pago.id,a:d.aplicado,s:d.saldo}))));
assert.equal(ajuste.pagos[0].valor,17212371);
assert.deepEqual(r.detalle.map(d=>[d.pago.id,d.aplicado.impuesto,d.aplicado.intereses,d.aplicado.total,d.excedente]),[['T1',16859371,353000,17212371,0],['P1',55287000,1239000,56526000,0]]);
assert.equal(r.total,0);
assert.equal(t.valor-r.detalle[0].aplicado.total,483);
assert.deepEqual(datos,original);

// Integration with the current TDJ orchestration and its actual export code.
const {default:fs}=await import('node:fs');
const {default:vm}=await import('node:vm');
const src=fs.readFileSync(new URL('../js/tdj-core-16.33.143.js',import.meta.url),'utf8');
const imports={};
for(const [,names,file] of src.matchAll(/^import\s*\{([^}]+)\}\s*from\s*["']([^"']+)["'];/gm)){
 if(file.includes('importador-excel.js'))continue;
 const lib=await import(new URL('../js/'+file.split('?')[0].replace(/^\.\//,''),import.meta.url));
 for(const name of names.split(',').map(s=>s.trim())){const [from,to=from]=name.split(/\s+as\s+/);imports[to]=lib[from];}
}
const elements=new Map(),alerts=[];
let pdfHtml='';
const document={readyState:'loading',querySelectorAll:()=>[],querySelector:()=>null,getElementById:id=>{
 if(!elements.has(id))elements.set(id,{value:'',hidden:false,querySelectorAll:()=>[]});
 return elements.get(id);
},addEventListener(){}};
const ctx=vm.createContext({...imports,document,window:{addEventListener(){},open(){return {document:{readyState:'complete',open(){},write(html){pdfHtml=html;},close(){}},focus(){},print(){}};}},console,alert:m=>alerts.push(m),CSS:{escape:s=>s},setTimeout(){},requestAnimationFrame(){},Blob,TextEncoder,TextDecoder,DataView,Uint8Array,
 // No persistence or recovery metadata needed for this synthetic export.
 respaldoPDFExportable:async()=>''});
vm.runInContext(src.replace(/^import .*;\s*$/gm,'').replace(/^export function /gm,'function ')+`
 sincronizarPagosVisiblesTDJ=()=>{};sincronizarTitulosVisiblesTDJ=()=>{};sincronizarCapturaManualTDJ=()=>{};
 validarConfiguracionAntesCalcularTDJ=()=>{};validarDatos=()=>{};
 pintarResultado=()=>{};renderPagos=()=>{};activarTab=()=>{};enfocarCampoErrorTDJ=()=>{};
 globalThis.fixture={run(os,ts,cfg){obligaciones=os;titulos=ts;resultado=null;motor=new MotorLiquidacion(cfg);motorOficial=new MotorLiquidacionOficial(cfg);aplicarTitulos();return resultado;},excel(){return construirFilasExcelTDJ();},pdf(){return exportarPdfTDJ();}};
`,ctx);
const o={...datos,id:'O1',numero:1,tipoTasa:'TASA DIAN',pagos:[{...p,numero:1,recibo:'RECIBO-PRUEBA'}],valorSancion:0,tieneSancion:'NO'};
const cfg={tasasMoratorias:[{desde:'2026-01-01',hasta:'2026-12-31',tasas:{'TASA DIAN':.2727},metodologia:'INTERES_SIMPLE_DIARIO'}]};
const titulo={...t,numero:1};
const run=os=>ctx.fixture.run(structuredClone(os),[structuredClone(titulo)],cfg);
const resultado=run([o]);
assert.ok(resultado,alerts.join(';'));
assert.equal(resultado.ajusteCierreRemanente,0);
assert.equal(resultado.endoso,483);
assert.equal(resultado.totalAplicadoFinal,17212371);
assert.equal(resultado.resumenObligaciones[0].saldo,0);
assert.equal(resultado.resumenObligaciones[0].detalleCronologicoFinal.at(-1).aplicado.total,56526000);
assert.equal(resultado.resumenObligaciones[0].detalleCronologicoFinal.at(-1).saldo.total,0);
assert.equal(resultado.resumenTitulos[0].trazabilidad[0].saldoTitulo,483);
const rows=ctx.fixture.excel().rows;
assert.ok(rows.some(r=>[17212854,17212371,0,483].every((v,i)=>Number(r[i])===v)));
await ctx.fixture.pdf();
assert.ok(pdfHtml,alerts.join(';'));
assert.match(pdfHtml,/EXCEDENTE DE TÍTULO:<\/b>\s*\$\s*483/);
assert.match(pdfHtml,/55\.287\.000/);
assert.match(pdfHtml,/17\.212\.371/);
assert.doesNotMatch(pdfHtml,/EXCEDENTE DE TÍTULO:<\/b>\s*\$\s*854/);
const r2=run([o,{...o,id:'O2',numero:2,pagos:[],vencimientos:[{id:'V2',fecha:'2026-12-21',impuesto:483}]}]);
assert.ok(r2,alerts.join(';'));assert.equal(r2.endoso,0);assert.equal(r2.totalAplicadoFinal,17212854);assert.ok(r2.resumenObligaciones.every(x=>x.saldo===0));
console.log('323 integración: soporte PDF, Excel, dos obligaciones y conservación del valor nominal.');
