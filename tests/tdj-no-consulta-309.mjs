import assert from 'node:assert/strict';
import {MotorLiquidacion} from '../js/motor-liquidacion.js';
import {MotorLiquidacionOficial} from '../js/motor-liquidacion-oficial.js';
import {ajustarTDJParaPagosPosteriores as ajustarIndividual} from '../js/prioridad-tdj-v132.js';
import {ajustarTDJParaPagosPosteriores as ajustarMultiple} from '../js/tdj-prioridad-203.js';
import {requiereProyeccionBeneficio} from '../js/proyeccion-beneficio-276.js';
import {TIPO_1419} from '../js/decreto-1419.js';

const p=(id,fecha,valor,tipo='TASA DIAN')=>({id,fecha,valor,tipo});
const t=(id,fecha,valor,tipo)=>({...p(id,fecha,valor,tipo),esTDJ:true,tdj:id});
const base={concepto:'RETENCION',anio:2026,periodo:1,fechaCorte:'2026-11-19',tieneSancion:'SI',valorSancion:36000000,fechaSancion:'2026-09-18',fechaPresentacionDeclaracion1419:'2026-09-18',vencimientos:[]};
const cfg={reglasObligaciones:[{concepto:'RETENCION',vencimientos:'NO_AUTOGENERAR'}]};
for (const [C,tipoLiquidacion] of [[MotorLiquidacion,'PRIVADA'],[MotorLiquidacionOficial,'OFICIAL']]){
 for(const [ajustar,modulo] of [[ajustarIndividual,'individual'],[ajustarMultiple,'múltiple']]){
  const m=new C(cfg);
  const calcular=(cambios,pagos)=>m.calcular(ajustar(m,{...base,tipoLiquidacion,...cambios,pagos},modulo==='múltiple'?{soloTDJId:'T1'}:{}));
  const r=calcular({},[p('P1','2026-07-15',5000000),t('T1','2026-07-18',7000000,TIPO_1419.ART10_CORRECCION),p('P2','2026-09-19',2000000,TIPO_1419.ART10_CORRECCION),t('T2','2026-11-19',10000000,TIPO_1419.ART10_CORRECCION)]);
  assert.deepEqual(r.detalle.map(d=>[d.pago.id,d.aplicado.sancion,d.excedente]),[['P1',5000000,0],['T1',7000000,0],['P2',2000000,0],['T2',10000000,0]],modulo+' '+tipoLiquidacion);
  assert.equal(r.total,12000000);
  const parcial=calcular({valorSancion:2000000},[t('T1','2026-07-18',2400000),p('P2','2026-09-19',1300123)]);
  assert.deepEqual(parcial.detalle.filter(d=>d.pago.valor>0).map(d=>[d.pago.id,d.aplicado.sancion,d.excedente]),[['T1',699877,0],['P2',1300123,0]]);
  assert.equal(parcial.total,0);
  const cubierto=calcular({valorSancion:2000000},[t('T1','2026-07-18',900000),p('P2','2026-09-19',2000000)]);
  assert.deepEqual(cubierto.detalle.filter(d=>d.pago.valor>0).map(d=>[d.pago.id,d.aplicado.sancion]),[['P2',2000000]],'respetar el pago posterior si cubre todo');
  const minimo=calcular({},[t('T1','2026-07-18',700)]);
  assert.equal(minimo.detalle[0].aplicado.sancion,700);
  assert.equal(minimo.total,35999300);
  const tituloEnCero=t('T1','2026-07-18',0,TIPO_1419.ART10_CORRECCION);
  assert.equal(requiereProyeccionBeneficio({...base,tipoLiquidacion,pagos:[tituloEnCero]}),false);
  assert.equal(requiereProyeccionBeneficio({...base,tipoLiquidacion,vencimientos:[{fecha:'2026-06-01',impuesto:1000000}],pagos:[tituloEnCero]}),true,'ruta tradicional intacta');
  assert.equal(requiereProyeccionBeneficio({...base,tipoLiquidacion,pagos:[p('C','2026-09-19',0,TIPO_1419.ART10_CORRECCION)]}),true,'consulta real intacta');
  assert.throws(()=>m.calcular({...base,tipoLiquidacion,pagos:[p('P','2026-07-18',1000000,TIPO_1419.ART10_CORRECCION)]}),/anterior a la presentación/,'la fecha de un pago real conserva su validación');
  const cuota=calcular({vencimientos:[{fecha:'2026-08-01',impuesto:1000000}]},[t('T1','2026-07-18',7000000,TIPO_1419.ART10_CORRECCION)]);
  // 319: el título anticipado privado incluye sanción declarada; oficial conserva su ruta.
  assert.equal(cuota.detalle[0].aplicado.sancion,tipoLiquidacion==='PRIVADA'?6810000:0);
  assert.equal(cuota.detalle[0].aplicado.impuesto,tipoLiquidacion==='PRIVADA'?190000:1000000);
  const sinSancion=calcular({tieneSancion:'NO',valorSancion:0,vencimientos:[{fecha:'2026-08-01',impuesto:1000000}]},[t('T1','2026-07-18',7000000,TIPO_1419.ART10_CORRECCION)]);
  assert.equal(sinSancion.detalle[0].aplicado.sancion,0);
 }
}
console.log('TDJ 309: título con Art. 10 anterior a presentación, recibos, consulta real y validación de pagos intactas');
