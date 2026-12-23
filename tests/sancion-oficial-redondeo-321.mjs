import assert from 'node:assert/strict';
import {MotorLiquidacionOficial} from '../js/motor-liquidacion-oficial.js';
import {MotorLiquidacion} from '../js/motor-liquidacion.js';
const cfg={ipc:[{anio:2023,inflacion:.0928},{anio:2024,inflacion:.052},{anio:2025,inflacion:.051}]};
const m=new MotorLiquidacionOficial({...cfg,redondeoSancionOficialIndividual:true});
const old=new MotorLiquidacionOficial(cfg);
const datos={concepto:'SANCION',anio:2023,periodo:1,tipoLiquidacion:'OFICIAL',tieneSancion:'SI',valorSancion:5341050,fechaSancion:'2023-11-08',fechaCorte:'2026-12-24',vencimientos:[],pagos:[]};
const r=m.calcular(datos);
assert.equal(r.sancion,6002000);assert.equal(r.total,6002000);
const tramos=r.sancionActualizacion.tramos;
const cerca=(a,b)=>assert.ok(Math.abs(a-b)<0.0001,`${a} != ${b}`);
cerca(tramos[0].saldoFinal,5413498.835427551);
cerca(tramos[1].saldoInicial,tramos[0].saldoFinal);
cerca(tramos[1].saldoFinal,5703239.635507362);
cerca(tramos[2].saldoInicial,tramos[1].saldoFinal);
cerca(tramos[2].saldoSinRedondeo,6001628.252394374);
assert.equal(tramos[2].saldoFinal,6002000);
const merco=m.calcular({...datos,valorSancion:227147000,fechaSancion:'2023-12-11',fechaCorte:'2026-12-28'});
assert.equal(merco.sancion,253109000);
assert.equal(merco.total,253109000);
const t=merco.sancionActualizacion.tramos;
cerca(t[0].saldoFinal,228304820.98295966);
cerca(t[1].saldoFinal,240524131.17487854);
cerca(t[2].saldoSinRedondeo,253108147.87696433);
assert.equal(t[2].saldoFinal,253109000);
cerca(merco.sancionActualizacion.actualizacionAcumulada,25962000);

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
assert.equal(exact.sancion,5414000);
const exacto=new MotorLiquidacionOficial({ipc:[{anio:2023,inflacion:.365}],redondeoSancionOficialIndividual:true});
assert.equal(exacto.actualizarSancionOficial(1000000,'2023-12-30','2024-01-01').valor,1001000);
const faltante=new MotorLiquidacionOficial({ipc:[{anio:2023,inflacion:.0928}],redondeoSancionOficialIndividual:true});
const f=faltante.actualizarSancionOficial(5341050,'2023-11-08','2026-12-24');
assert.equal(f.valor,5414000);
assert.equal(f.tramos[2].saldoFinal,f.valor);
assert.equal(f.tramos[2].actualizacion,0);
assert.equal(m.actualizarSancionOficial(5341050,'2023-12-31','2024-01-01').valor,5341050);

for(const n of [4,5,6]){
 const simple={...datos,concepto:'SIMPLE',vencimientos:Array.from({length:n},(_,i)=>({fecha:'2023-0'+(i+1)+'-15',impuesto:1000000}))};
 assert.deepEqual(m.calcular(simple),old.calcular(simple));
}
const privada={...datos,tipoLiquidacion:'PRIVADA'};
assert.deepEqual(new MotorLiquidacion({...cfg,redondeoSancionOficialIndividual:true}).calcular(privada),new MotorLiquidacion(cfg).calcular(privada));
console.log('322 OK: 6.002.000 y 253.109.000; sin redondeos intermedios, pago/TDJ, corte, sin IPC, SIMPLE y privada conservados');
