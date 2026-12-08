import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {resultadoExcedentesSoporte} from '../js/excedentes-soporte.js';

const read=f=>fs.readFileSync(f,'utf8');
const extract=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const app=read('js/app.js'),cierre=read('js/tdj-pdf-cierre-16.33.188.js');
const el={getAttribute:k=>k==='data-saldo-obligaciones'?'1000':'0'};
const doc={querySelector:()=>el};
const ctx=vm.createContext({escPdf:String,esc:String,fechaVisible:s=>s,hoyISO:()=>'',dinero:String,
  moneyFmt:String,clean:s=>String(s??'').trim(),uniq:x=>x,dateText:s=>s,sectionPage:(_d,_t,b)=>b,
  gridItem:(label,value)=>'<b>'+label+'</b><strong>'+value+'</strong>',note:()=>''});
vm.runInContext(extract(app,'function resumenExcedentesPagosPdf(','function resumenEndosoTDJNormalPdf(')
  +extract(cierre,'function resumenLiquidacion(','function reorganizar('),ctx);

const fecha='2026-07-18';
const pago={id:'P',recibo:'RECIBO-DE-PRUEBA',fecha,valor:15000000};
const t1={id:'T1',tdj:'TITULO-UNO',fecha,valor:34099163};
const t2={id:'T2',esTDJ:true,fecha:'2026-07-29',valor:14794449};
const datos={pagos:[pago,t1,t2],concepto:'RETENCIÓN',anio:2026,periodo:1};
const endoso=24367612;
for(const excesoPago of [0,321]){
 const resultado=resultadoExcedentesSoporte(datos,{total:0,detalle:[{pago,excedente:excesoPago,aplicado:{total:15000000-excesoPago}},{pago:t1,aplicado:{total:24526000}}]});
 const individual=ctx.resumenExcedentesPagosPdf(resultado,datos);
 assert.match(individual,/RECIBO-DE-PRUEBA/);
 assert.equal((individual.match(/<tbody><tr>/g)||[]).length,1);
 assert.equal((individual.match(/<\/tr>/g)||[]).length,3,'Individual: una fila, sin títulos etiquetados o anónimos');
 assert.match(individual,new RegExp('TOTAL EXCEDENTES</th><th>'+excesoPago+'</th>'));
 assert.match(ctx.resumenFinalPdf(resultado),new RegExp('EXCEDENTE TOTAL</b><strong>'+(endoso+excesoPago)+'</strong>'));
 const detalles=[
  {clave:'1',recibo:pago.recibo,fecha,valorPago:pago.valor,excedentePago:excesoPago,intereses:0,datos:{CONCEPTO:'RETENCIÓN'},actualizaciones:[],reducciones:[],article:{querySelectorAll:()=>[]}},
  {clave:'1',tdj:t1.tdj,valorPago:t1.valor,excedentePago:9573163,intereses:0,actualizaciones:[],reducciones:[],article:{querySelectorAll:()=>[]}}
 ];
 const soporte={grid:{}};
 const titulos={grid:{'TOTAL ENDOSO':endoso},rows:[{sobrante:9573163},{sobrante:14794449}]};
 const resumen=ctx.resumenLiquidacion(doc,detalles,soporte,titulos);
 assert.match(resumen,new RegExp('EXCEDENTE TOTAL</b><strong>'+(endoso+excesoPago)+'</strong>'));
 const consolidado=ctx.resumenPagos(doc,detalles);
 assert.doesNotMatch(consolidado,/TITULO-UNO|9573163|24367612/);
 assert.match(consolidado,new RegExp('TOTAL EXCEDENTES</th><th>'+excesoPago+'</th>'));
 assert.match(ctx.resumenLiquidacion(doc,detalles,soporte,{...titulos,grid:{'TOTAL ENDOSO':0}}),new RegExp('EXCEDENTE TOTAL</b><strong>'+excesoPago+'</strong>'),'No usar sobrantes por fila si el endoso calculado es cero');
 assert.match(ctx.resumenLiquidacion(doc,detalles.slice(0,1),soporte,null),new RegExp('EXCEDENTE TOTAL</b><strong>'+excesoPago+'</strong>'));
}
const soloTitulos=resultadoExcedentesSoporte({pagos:[t1,t2]},{detalle:[]});
assert.match(ctx.resumenExcedentesPagosPdf(soloTitulos,datos),/NO SE REGISTRARON PAGOS/);
assert.equal(ctx.resumenExcedentesPagosPdf({detalle:[],excedentesSoporte:[]},datos),'','No cambiar el PDF individual sin movimientos');
assert.match(ctx.resumenExcedentesPagosPdf({detalle:[{pago},{pago:t1},{pago:t2}]},datos),/RECIBO-DE-PRUEBA/);
console.log('PDF 310: pagos y TDJ separados sin duplicar; ejemplo 24.367.612 verificado.');
