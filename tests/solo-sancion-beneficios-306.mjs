import assert from 'node:assert/strict';
import {MotorLiquidacion} from '../js/motor-liquidacion.js';
import {MotorLiquidacionOficial} from '../js/motor-liquidacion-oficial.js';
import {TIPO_1419,validarSeleccion1419} from '../js/decreto-1419.js';
import {ART4_OMISA_0240,ART4_CORRECCION_0240,beneficioSinCuota,erroresBeneficioSoloSancion,tiposSoloSancion} from '../js/beneficio-solo-sancion-306.js';
const art3='ART. 3 DECRETO 0240 DE 2026';
const art4='ART. 4 DECRETO 0240 DE 2026, OMISO- CORRECION';
const cfg={uvt:[{anio:2025,valor:49799},{anio:2026,valor:52374}],
 ipc:[{anio:2024,inflacion:0.05},{anio:2025,inflacion:0.05}]};
const base={concepto:'RENTA',anio:2025,periodo:1,tieneSancion:'SI',valorSancion:10000000,fechaSancion:'2025-12-31'};
for(const vencimientos of [[],[{fecha:'',impuesto:0}],[{fecha:'',impuesto:''}]]){
 for(const [C,tipoLiquidacion] of [[MotorLiquidacion,'PRIVADA'],[MotorLiquidacionOficial,'OFICIAL']]){
  const d={...base,tipoLiquidacion,vencimientos};
  assert.ok(beneficioSinCuota(d));
  for(const [tipo,sancion,pago,reduce] of [
   [art3,'2025-12-31','2026-03-13',true],[art3,'2025-12-31','2026-04-30',true],
   [TIPO_1419.ART9,'2026-08-10','2026-09-17',true],[TIPO_1419.ART9,'2026-08-10','2026-11-19',true],
   [ART4_OMISA_0240,'2026-03-13','2026-03-13',false],[ART4_CORRECCION_0240,'2026-04-30','2026-04-30',false],
   [TIPO_1419.ART10_OMISO,'2026-09-17','2026-09-17',false],
   [TIPO_1419.ART10_CORRECCION,'2026-11-19','2026-11-19',false]]){
   for(const tdj of [false,true]){
    const m=new C(cfg);
    const curr={...d,fechaSancion:sancion};
    const movimientos=[{id:'1',fecha:pago,valor:123400,tipo},{id:'2',fecha:pago,valor:700,tipo,...(tdj?{tdj:'T2',esTDJ:true}:{})}];
    const normal=m.calcular({...curr,pagos:movimientos.map(x=>({...x,tipo:'TASA DIAN'}))});
    const r=m.calcular({...curr,pagos:movimientos});
    const esperado=reduce?Math.round(normal.detalle[0].deudaAntes.sancion*0.15/1000)*1000:normal.detalle[0].deudaAntes.sancion;
    assert.equal(r.total,esperado-124100,[tipoLiquidacion,tipo,tdj]);
    assert.deepEqual([r.vencimientos.length,r.impuesto,r.intereses,r.excedente],[0,0,0,0]);
    assert.deepEqual(r.detalle.map(x=>x.aplicado.sancion),[123400,700]);
    assert.equal(r.detalle.flatMap(x=>x.actualizacionSancion.eventos).filter(e=>e.tipo==='REDUCCION POR BENEFICIO').length,Number(reduce));
   }
  }
 }
}
assert.deepEqual(validarSeleccion1419({tipo:TIPO_1419.ART9,soloSancionSinCuota:true,fechaPresentacion:'2026-08-10',fechaPago:'2026-09-17'}),[]);
assert.ok(validarSeleccion1419({tipo:TIPO_1419.ART9,soloSancionSinCuota:true,fechaPresentacion:'2026-08-11',fechaPago:'2026-09-17'}).length);
assert.ok(validarSeleccion1419({tipo:TIPO_1419.ART10_OMISO,fechaPresentacion:'2026-09-17',fechaPago:'2026-09-17'}).length);
assert.deepEqual(validarSeleccion1419({tipo:TIPO_1419.ART10_OMISO,soloSancionSinCuota:true,fechaPresentacion:'2026-09-17',fechaPago:'2026-09-17'}),[]);
assert.ok(erroresBeneficioSoloSancion(base,{tipo:art3,fecha:'2026-03-12'}).length);
assert.ok(erroresBeneficioSoloSancion(base,{tipo:art3,fecha:'2026-05-01'}).length);
assert.ok(erroresBeneficioSoloSancion({...base,fechaSancion:'2026-01-01'},{tipo:art3,fecha:'2026-03-13'}).length);
assert.ok(erroresBeneficioSoloSancion({...base,fechaSancion:'2026-03-13'},{tipo:art4,fecha:'2026-03-13'}).length);
for(const vencimientos of [[{fecha:'2025-01-01',impuesto:0}],[{impuesto:1}],[{fecha:'2025-01-01',impuesto:1}]]){
 assert.equal(beneficioSinCuota({...base,vencimientos}),false);
 assert.deepEqual(tiposSoloSancion([art4],{...base,vencimientos}),[art4]);
 assert.deepEqual(erroresBeneficioSoloSancion({...base,vencimientos},{tipo:art3,fecha:'2026-03-12'}),[]);
}
console.log('SOLO SANCIÓN 306: 96 cálculos entre privada/oficial, fechas límite, pagos y TDJ; sin cuota ficticia ni doble reducción');
