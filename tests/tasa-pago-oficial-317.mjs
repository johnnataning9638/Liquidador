import assert from 'node:assert/strict';
import fs from 'node:fs';
import {MotorLiquidacionOficial} from '../js/motor-liquidacion-oficial.js';
import {MotorLiquidacion} from '../js/motor-liquidacion.js';
const data=n=>JSON.parse(fs.readFileSync(new URL('../datos/'+n+'.json',import.meta.url),'utf8'));
const cfg={tasasMoratorias:data('tasas-moratorias'),ipc:data('ipc'),uvt:data('uvt'),reglasObligaciones:data('reglas-obligaciones')};
const individual=new MotorLiquidacionOficial({...cfg,tasaPagoOficialIndividual:true});
const anterior=new MotorLiquidacionOficial(cfg);
const base=111609000;
const fechas={auto:'2014-11-24',providencia:'2023-04-24'};
const r=individual.interesOficial(base,'2010-08-04','2023-05-30',fechas);
assert.equal(r.valor,310741000);
assert.deepEqual(r.tramos.map(t=>[t.dias,t.tasa??null,t.valor]),[[2305,.4341,305962000],[2341,null,0],[36,.4341,4779000]]);
assert.equal(anterior.interesOficial(base,'2010-08-04','2023-05-30',{...fechas,tasaFija:.4341}).valor,282369000,'Otros consumidores conservan el motor anterior');
const datos={concepto:'RENTA',anio:2009,periodo:1,tipoLiquidacion:'OFICIAL',tieneSancion:'SI',valorSancion:base,fechaSancion:'2014-05-02',fechaAutoAdmisorio:fechas.auto,fechaProvidenciaDefinitiva:fechas.providencia,vencimientos:[{fecha:'2010-08-04',impuesto:base}],pagos:[{fecha:'2023-05-30',valor:140722000,tipo:'TASA DIAN'}]};
const liq=individual.calcular(datos), cuota=liq.detalle[0].interesesPorCuota[0];
assert.equal(cuota.interes,310741000);
assert.equal(cuota.tramoInteres1[0].tasa,.4341);assert.equal(cuota.tramoInteres2[0].tasa,.4341);
assert.equal(cuota.interes1,305962000);assert.equal(cuota.interes2,4779000);
assert.equal(cuota.diasSuspension,2341);assert.equal(cuota.interesSuspension,0);
assert.equal(anterior.calcular(datos).detalle[0].interesesPorCuota[0].interes,282369000);
const sin=individual.interesOficial(base,'2010-08-04','2023-05-30',{});
assert.equal(sin.tramos.length,1);assert.equal(sin.tramos[0].tasa,.4341);
const otra=individual.interesOficial(base,'2010-08-04','2023-06-30',fechas);
assert.equal(otra.tramos[0].tasa,individual.tasaPorFecha('2023-06-30'));assert.equal(otra.tramos[2].tasa,otra.tramos[0].tasa);
const beneficio=individual.interesOficial(base,'2010-08-04','2023-05-30',{...fechas,tasaFija:.045});
assert.equal(beneficio.tramos[0].tasa,.045);assert.equal(beneficio.tramos[2].tasa,.045);
const factor=individual.interesOficial(base,'2010-08-04','2023-05-30',{...fechas,factor:.5});
assert.equal(factor.tramos[0].tasa,.4341*.5);assert.equal(factor.tramos[2].tasa,.4341*.5);
for(const n of [4,5,6]){
 const simple={...datos,concepto:'SIMPLE',anio:2022,vencimientos:Array.from({length:n},(_,i)=>({fecha:'2022-0'+(i+1)+'-15',impuesto:1000000}))};
 assert.deepEqual(individual.calcular(simple),anterior.calcular(simple),'SIMPLE oficial '+n+' cuotas intacto');
}
const privada={...datos,tipoLiquidacion:'PRIVADA'};
assert.deepEqual(new MotorLiquidacion({...cfg,tasaPagoOficialIndividual:true}).calcular(privada),new MotorLiquidacion(cfg).calcular(privada));
// El divisor del pago rige todas las fases incluso si cierran en un año distinto.
const redondear=n=>Math.round(n/1000)*1000;
for(const [fecha,divisor] of [['2023-05-30',365],['2024-05-30',366],['2025-05-30',365],['2028-05-30',366]]){
 const caso=individual.interesOficial(base,'2010-08-04',fecha,{auto:'2013-11-24',providencia:'2023-04-24',tasaFija:.4341});
 for(const fase of caso.tramos.filter(t=>!t.suspendido))
   assert.equal(fase.valor,redondear(base*.4341*fase.dias/divisor),fecha+' divisor '+divisor);
 assert.equal(caso.valor,caso.tramos.reduce((a,t)=>a+t.valor,0));
 const sinSuspension=individual.interesOficial(base,'2010-08-04',fecha,{tasaFija:.4341});
 assert.equal(sinSuspension.valor,redondear(base*.4341*sinSuspension.dias/divisor));
}
const source=fs.readFileSync(new URL('../js/motor-liquidacion-oficial.js',import.meta.url),'utf8');
assert.ok(source.includes('usarTasaPago:this.tasaPagoOficialIndividual&&!esSimple'));
console.log('OFICIAL 318 OK: tasa de pago 43,410% en ambos tramos, suspensión cero, 310.741.000; divisor anual del pago 365/366, datos de soporte, SIMPLE y otros consumidores conservados.');
