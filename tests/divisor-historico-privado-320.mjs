import assert from 'node:assert/strict';
import {MotorLiquidacion} from '../js/motor-liquidacion.js';
import {MotorLiquidacionOficial} from '../js/motor-liquidacion-oficial.js';
const dias=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const mil=n=>Math.round(n/1000)*1000;
const base=10000000;
const tasa=.20;
const fila=(desde,hasta,metodologia,t=tasa)=>({desde,hasta,metodologia,tasas:{'TASA DIAN':t}});
const cfg={tasasMoratorias:[fila('2000-01-01','2006-07-28','INTERES_SIMPLE_HISTORICO'),fila('2006-07-29','2012-12-25','INTERES_COMPUESTO_HISTORICO'),fila('2012-12-26','2028-12-31','INTERES_SIMPLE_DIARIO')]};
const motor=new MotorLiquidacion(cfg);
const a='2005-01-01',c1='2006-07-29',c2='2012-12-26';
const esperado=(vto,pago,divisor,capital=base,t=tasa)=>{
 let total=0;
 if(vto<c1){let fin=pago<c1?pago:c1;if(fin>vto)total+=mil(capital*t*dias(vto,fin)/divisor);}
 const ini=vto>c1?vto:c1,fin=pago<c2?pago:c2;
 if(fin>ini)total+=mil(capital*(Math.pow(1+tasa,dias(ini,fin)/divisor)-1));
 const simple=vto>c2?vto:c2;
 if(pago>simple)total+=mil(capital*t*dias(simple,pago)/divisor);
 return mil(total);
};
const datos=vto=>({concepto:'RENTA',anio:Number(vto.slice(0,4))-1,periodo:1,tipoLiquidacion:'PRIVADA',tieneSancion:'NO',valorSancion:0,vencimientos:[{id:'V1',fecha:vto,impuesto:base}]});
for(const [pago,divisor] of [['2004-12-31',366],['2005-12-31',365],['2008-12-31',366],['2011-12-31',365],['2023-05-30',365],['2024-05-30',366],['2025-05-30',365],['2028-05-30',366]]){
 for(const vto of ['2003-01-01',a,'2010-08-04','2012-12-25'].filter(v=>v<pago)){
  const exp=esperado(vto,pago,divisor);
  for(const esTDJ of [false,true]){
   const r=motor.calcular({...datos(vto),fechaCorte:pago,pagos:[{id:'P1',fecha:pago,valor:1000000,tipo:'TASA DIAN',...(esTDJ?{esTDJ:true,tdj:'T1'}:{})}]});
   assert.equal(r.detalle[0].interesGenerado,exp,vto+' '+pago+' '+esTDJ);
  }
  const sin=motor.calcular({...datos(vto),fechaCorte:pago,pagos:[]});
  assert.equal(sin.intereses,exp,'corte '+vto+' '+pago);
 }
}
// Dos movimientos en años diferentes: cada uno toma su propio divisor y saldo.
const sec=motor.calcular({...datos(a),fechaCorte:'2025-05-30',pagos:[{id:'P',fecha:'2024-05-30',valor:9000000,tipo:'TASA DIAN'},{id:'T',fecha:'2025-05-30',valor:1000000,tipo:'TASA DIAN',esTDJ:true,tdj:'T'}]});
assert.equal(sec.detalle[0].interesGenerado,esperado(a,'2024-05-30',366));
assert.equal(sec.detalle[1].interesGenerado,esperado(a,'2025-05-30',365,sec.detalle[0].saldo.impuesto));
// La opción explícita también cubre tasa fija y los segmentos históricos.
for(const [pago,divisor] of [['2024-05-30',366],['2025-05-30',365]]){
 const r=motor.interesParaPago(base,a,pago,{tasaFija:.15,divisorPagoHistorico:true});
 assert.equal(r.valor,esperado(a,pago,divisor,base,.15));
 const moderno=motor.interesParaPago(base,'2013-01-01',pago,{tasaFija:tasa,divisorPagoHistorico:true});
 assert.equal(moderno.valor,mil(base*tasa*dias('2013-01-01',pago)/divisor));
}
// El motor oficial histórico sin opción mantiene el divisor histórico.
const oficial=new MotorLiquidacionOficial(cfg);
const legado=motor.interesParaPago(base,a,'2024-05-30',{tasaFija:tasa});
assert.equal(oficial.interesOficial(base,a,'2024-05-30',{tasaFija:tasa}).valor,legado.valor);
assert.notEqual(legado.valor,esperado(a,'2024-05-30',366));
console.log('Divisor 320: tramos simples/compuestos, años normales/bisiestos, pagos, TDJ, cortes y oficial/modernas preservados.');
