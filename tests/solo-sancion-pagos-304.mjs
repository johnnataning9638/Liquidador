import assert from 'node:assert/strict';
import {MotorLiquidacion} from '../js/motor-liquidacion.js';
import {MotorLiquidacionOficial} from '../js/motor-liquidacion-oficial.js';
const cfg={ipc:[{anio:2024,inflacion:0.05},{anio:2025,inflacion:0.05}],reglasObligaciones:[{concepto:'RETENCION',vencimientos:'NO_AUTOGENERAR'}]};
for(const C of [MotorLiquidacion,MotorLiquidacionOficial]){
 const m=new C(cfg),tipoLiquidacion=C===MotorLiquidacion?'PRIVADA':'OFICIAL';
 for(const vencimientos of [[],[{fecha:'',impuesto:0}]]){
  const base={concepto:'RETENCION',anio:2025,periodo:3,tieneSancion:'SI',valorSancion:2000000,fechaSancion:'2025-04-01',tipoLiquidacion,vencimientos};
  const inicial=tipoLiquidacion==='OFICIAL'?2076000:2000000;
  const movimientos=[{id:'P1',fecha:'2026-01-02',valor:500,tipo:'TASA DIAN'},{id:'P2',fecha:'2026-01-03',valor:1234,tipo:'TASA DIAN'},{id:'T1',fecha:'2026-01-04',valor:700,tdj:'T1',esTDJ:true,tipo:'TASA DIAN'}];
  for(const corte of ['', '2026-01-31']){
   const r=m.calcular({...base,pagos:movimientos,fechaCorte:corte});
   assert.equal(r.vencimientos.length,0);assert.equal(r.impuesto,0);assert.equal(r.intereses,0);
   assert.equal(r.total,inicial-2434,tipoLiquidacion+' conserva cada peso sin IPC duplicado');
   let saldo=inicial;
   for(const d of r.detalle.filter(x=>x.pago.valor>0)){assert.equal(d.deudaAntes.sancion,saldo);saldo-=d.pago.valor;assert.equal(d.aplicado.sancion,d.pago.valor);assert.equal(d.aplicado.impuesto,0);assert.equal(d.aplicado.intereses,0);assert.equal(d.saldo.sancion,saldo);assert.equal(d.excedente,0);}
  }
  const cierre=m.calcular({...base,pagos:[...movimientos,{id:'T2',fecha:'2026-01-05',valor:3000000,tdj:'T2',esTDJ:true,tipo:'TASA DIAN'}]});
  assert.equal(cierre.total,0);assert.equal(cierre.excedente,3000000-(inicial-2434));
 }
}
console.log('SOLO SANCIÓN 304: pagos, TDJ, corte, conservación exacta y excedentes sin fecha de impuesto');
