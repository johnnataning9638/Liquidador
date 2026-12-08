import assert from 'node:assert/strict';
import {MotorLiquidacion} from '../js/motor-liquidacion.js';
import {MotorLiquidacionOficial} from '../js/motor-liquidacion-oficial.js';
const cfg={reglasObligaciones:[{concepto:'RENTA',vencimientos:'NO_AUTOGENERAR'}]};
const sancion={concepto:'RENTA',anio:2023,periodo:1,tieneSancion:'SI',valorSancion:25413000,fechaSancion:'2026-09-17'};
const pago=(fecha,valor=380000)=>({fecha,valor,tipo:'TASA DIAN'});
for(const [Motor,tipoLiquidacion] of [[MotorLiquidacion,'PRIVADA'],[MotorLiquidacionOficial,'OFICIAL']]){
 for(const vencimientos of [[],[{fecha:'',impuesto:0}]]){
  const base={...sancion,tipoLiquidacion,vencimientos};
  for(const fecha of ['2026-07-07','2026-09-17','2026-09-18']){
   const r=new Motor(cfg).calcular({...base,pagos:[pago(fecha)]});
   const [d]=r.detalle;
   assert.equal(d.aplicado.sancion,380000);
   assert.equal(d.aplicado.impuesto,0);
   assert.equal(d.aplicado.intereses,0);
   assert.equal(d.excedente,0);
   assert.equal(d.saldo.sancion,25033000);
   assert.equal(d.actualizacionSancion?.actualizacionTotal||0,0);
   assert.equal(r.vencimientos.length,0);
  }
  const r=new Motor(cfg).calcular({...base,pagos:[pago('2026-07-07'),pago('2026-07-08',26000000),pago('2026-07-09',321)]});
  assert.deepEqual(r.detalle.map(d=>[d.aplicado.sancion,d.excedente]),[[380000,0],[25033000,967000],[0,321]]);
  assert.equal(r.sancion,0);
  const t=new Motor(cfg).calcular({...base,pagos:[{...pago('2026-07-07',700),esTDJ:true,tdj:'10001'}]});
  assert.equal(t.detalle[0].aplicado.sancion,tipoLiquidacion==='OFICIAL'?700:0,'Conservar la regla previa de títulos');
 }
}
console.log('Pagos de solo sanción 307: privada/oficial, cuota vacía, fechas y excedentes');
