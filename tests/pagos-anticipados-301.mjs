import assert from 'node:assert/strict';
import {MotorLiquidacion} from '../js/motor-liquidacion.js';
const cfg={uvt:[],ipc:[],intereses:[{desde:'2025-01-01',hasta:'2028-12-31',metodologia:'INTERES_SIMPLE_DIARIO',tasas:{'TASA DIAN':0}}],reglasObligaciones:[]};
for(const count of [1,2,3]) for(const fecha of ['2026-01-01','2026-01-02']){
 const datos={concepto:'RENTA',anio:2026,tipoLiquidacion:'PRIVADA',tieneSancion:'SI',valorSancion:2000000,fechaSancion:'2026-01-15',vencimientos:Array.from({length:count},(_,i)=>({id:'V'+i,fecha:'2026-01-0'+(i+2),numero:i+1,impuesto:i===0?10000000:10000000})),pagos:[{id:'P1',fecha,valor:6000000,tipo:'TASA DIAN'}]};
 const r=new MotorLiquidacion(cfg).calcular(datos);
 const a=r.detalle[0].aplicado;
 assert.equal(a.intereses,0);assert.ok(a.sancion>0);assert.equal(a.total,6000000);assert.equal(r.sancion,2000000-a.sancion);assert.equal(r.impuesto,count*10000000-a.impuesto);
 if(count===1)assert.deepEqual([a.impuesto,a.sancion],[5000000,1000000]);
}
console.log('Pagos anticipados privada ordinaria OK');
