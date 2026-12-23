import assert from 'node:assert/strict';
import fs from 'node:fs';
import {MotorLiquidacion} from '../js/motor-liquidacion.js';
import {MotorLiquidacionOficial} from '../js/motor-liquidacion-oficial.js';
import {ajustarTDJParaPagosPosteriores as individual} from '../js/prioridad-tdj-v132.js';
import {ajustarTDJParaPagosPosteriores as multiple} from '../js/tdj-prioridad-203.js';
const data=n=>JSON.parse(fs.readFileSync(new URL('../datos/'+n+'.json',import.meta.url),'utf8'));
const cfg={tasasMoratorias:data('tasas-moratorias'),ipc:data('ipc'),uvt:data('uvt'),reglasObligaciones:[]};
const p=(id,fecha,valor,titulo=false)=>({id,fecha,valor,tipo:'TASA DIAN',...(titulo?{esTDJ:true,tdj:id}:{})});
const base={concepto:'RENTA',anio:2024,periodo:1,tipoLiquidacion:'PRIVADA',tieneSancion:'SI',valorSancion:2000000,fechaSancion:'2025-03-15'};
const cuotas=n=>Array.from({length:n},(_,i)=>({id:'V'+i,fecha:'2025-02-'+String(10+i).padStart(2,'0'),numero:i+1,impuesto:10000000}));
for(const [modulo,ajustar] of [['individual',individual],['multiple',multiple]]){
 const calcular=(datos,pagos,Motor=MotorLiquidacion)=>{const motor=new Motor(cfg);return motor.calcular(ajustar(motor,{...datos,pagos,fechaCorte:pagos.at(-1).fecha},{soloTDJId:'T1'}));};
 for(const count of [1,2,3])for(const fecha of ['2025-02-09','2025-02-10','2025-02-20','2025-03-15','2025-03-16']){
  const datos={...base,vencimientos:cuotas(count)};
  const normal=calcular(datos,[p('P1',fecha,6000000)]);
  const titulo=calcular(datos,[p('T1',fecha,6000000,true)]);
  const a=titulo.detalle[0].aplicado,b=normal.detalle[0].aplicado;
  for(const campo of ['impuesto','intereses','sancion','total','excedente'])assert.equal(a[campo],b[campo],modulo+' '+count+' '+fecha+' '+campo);
  assert.ok(a.sancion>0);assert.equal(a.total,6000000);assert.equal(titulo.total,normal.total);
  assert.deepEqual(titulo.detalle[0].aplicacionesVto,normal.detalle[0].aplicacionesVto);
  if(fecha<='2025-02-10'){assert.equal(a.intereses,0);if(count===1)assert.deepEqual([a.impuesto,a.sancion],[5000000,1000000]);}
  if(fecha>'2025-02-10')assert.ok(a.intereses>0);
 }
 const d={...base,vencimientos:cuotas(1)};
 // Conservación de SIMPLE y OFICIAL; los dos identificadores de título son válidos.
 for(const n of [4,5,6]){
  const simple={...base,concepto:'SIMPLE',vencimientos:cuotas(n)};
  const pago=calcular(simple,[p('P1','2025-02-09',6000000)]);
  const titulo=calcular(simple,[p('T1','2025-02-09',6000000,true)]);
  assert.deepEqual(titulo.detalle[0].aplicado,pago.detalle[0].aplicado);
 }
 const oficial=calcular({...d,tipoLiquidacion:'OFICIAL'},[p('T1','2025-02-09',6000000,true)],MotorLiquidacionOficial).detalle[0].aplicado;
 assert.equal(oficial.sancion,0);
 for(const marca of [{esTDJ:true},{tdj:'T1'}]){
  const titulo=calcular(d,[{...p('T1','2025-02-09',6000000),...marca}]).detalle[0].aplicado;
  assert.deepEqual([titulo.impuesto,titulo.intereses,titulo.sancion],[5000000,0,1000000]);
 }
 const minimo=calcular(d,[p('T1','2025-02-09',1000,true)]).detalle[0].aplicado;
 assert.deepEqual([minimo.impuesto,minimo.intereses,minimo.sancion],[1000,0,0]);
 const vencido=calcular(d,[p('T1','2025-03-16',1000,true)]).detalle[0].aplicado;
 assert.deepEqual([vencido.impuesto,vencido.intereses,vencido.sancion],[0,1000,0]);
 const sin=calcular({...d,tieneSancion:'NO',valorSancion:0},[p('T1','2025-02-09',6000000,true)]).detalle[0].aplicado;
 assert.deepEqual([sin.impuesto,sin.intereses,sin.sancion],[6000000,0,0]);
 const titulos=calcular(d,[p('T1','2025-02-09',6000000,true),p('T2','2025-02-09',6000000,true)]);
 assert.deepEqual(titulos.detalle.map(x=>[x.pago.id,x.aplicado.impuesto,x.aplicado.sancion]),[['T1',5000000,1000000],['T2',5000000,1000000]]);
 assert.equal(titulos.total,0);
 const excedente=calcular(d,[p('T1','2025-02-09',13000000,true)]);
 assert.equal(excedente.total,0);assert.equal(excedente.detalle[0].excedente,1000000);
 const protegido=calcular(d,[p('T1','2025-02-09',6000000,true),p('P2','2025-02-10',12000000)]);
 assert.equal(protegido.detalle.find(x=>x.pago.id==='P2').aplicado.total,12000000);
}
console.log('TDJ 319: paridad con pagos, 1–3 cuotas, fechas antes/igual/después, 2 módulos, mínimos, trazabilidad, excedentes y prioridad.');
