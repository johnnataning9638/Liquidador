import assert from 'node:assert/strict';
import {MotorLiquidacionOficial} from '../js/motor-liquidacion-oficial.js';
import {MotorLiquidacion} from '../js/motor-liquidacion.js';
const cfg={ipc:[{anio:2023,inflacion:.0928},{anio:2024,inflacion:.052},{anio:2025,inflacion:.051}]};
const m=new MotorLiquidacionOficial({...cfg,redondeoSancionOficialIndividual:true});
const old=new MotorLiquidacionOficial(cfg);
const datos={concepto:'SANCION',anio:2023,periodo:1,tipoLiquidacion:'OFICIAL',tieneSancion:'SI',valorSancion:5341050,fechaSancion:'2023-11-08',fechaCorte:'2026-12-24',vencimientos:[],pagos:[]};
const r=m.calcular(datos);
assert.equal(r.sancion,6002000);assert.equal(r.total,6002000);
assert.deepEqual(r.sancionActualizacion.tramos.map(t=>[t.saldoInicial,t.actualizacion,t.saldoFinal]),[[5341050,72950,5414000],[5414000,290000,5704000],[5704000,298000,6002000]]);
assert.equal(r.sancionActualizacion.actualizacionAcumulada,660950);
assert.equal(r.sancionActualizacion.saldoOriginal,5341050);
assert.equal(old.calcular(datos).sancion,6001000);
assert.equal(m.calcular({...datos,fechaCorte:'2023-12-31'}).sancion,5341050);
for(const esTDJ of [false,true]){
 const x=m.calcular({...datos,pagos:[{id:'P1',fecha:'2026-12-24',valor:1000000,tipo:'TASA DIAN',...(esTDJ?{esTDJ:true,tdj:'T1'}:{})}]});
 assert.equal(x.detalle[0].deudaAntes.sancion,6002000);
 assert.equal(x.detalle[0].aplicado.sancion,1000000);assert.equal(x.sancion,5002000);
 assert.equal(x.detalle[0].actualizacionSancion.actualizacionTotal,660950);
}
const seq=m.calcular({...datos,pagos:[{id:'P1',fecha:'2024-04-01',valor:1000000,tipo:'TASA DIAN'}]});
assert.equal(seq.detalle[0].deudaAntes.sancion,5414000);
assert.deepEqual(seq.detalle.at(-1).actualizacionSancion.tramos.map(t=>t.anio),[2025,2026]);
const noIpc=new MotorLiquidacionOficial({redondeoSancionOficialIndividual:true});
assert.equal(noIpc.calcular(datos).sancion,5341050);
const exact=m.calcular({...datos,valorSancion:5341000,fechaCorte:'2024-01-01'});
assert.equal(exact.sancion,5413000);
for(const n of [4,5,6]){
 const simple={...datos,concepto:'SIMPLE',vencimientos:Array.from({length:n},(_,i)=>({fecha:'2023-0'+(i+1)+'-15',impuesto:1000000}))};
 assert.deepEqual(m.calcular(simple),old.calcular(simple));
}
const privada={...datos,tipoLiquidacion:'PRIVADA'};
assert.deepEqual(new MotorLiquidacion({...cfg,redondeoSancionOficialIndividual:true}).calcular(privada),new MotorLiquidacion(cfg).calcular(privada));
console.log('321 OK: 6.002.000, tramos exactos, pago/TDJ, corte, sin IPC, SIMPLE y privada conservados');
