import assert from 'node:assert/strict';
import fs from 'node:fs';
import {conceptoDIAN,prepararImportacion,elegirDestino} from '../js/importacion-web-pdf/modelo.js';
import {esFilaImpuestoGenerador,leerPDF} from '../js/importacion-web-pdf/pdf.js';
const concepto='Impuesto Productos Comestibles Ultraprocesad';
const canonical='PRODUCTOS ULTRAPROCESADOS';
for(const alias of [concepto, 'Impuesto Productos Comestibles Ultraprocesados',canonical])assert.equal(conceptoDIAN(alias),canonical);
assert.equal(esFilaImpuestoGenerador('IMPUESTO A LOS PROD',concepto,'113'),true);
assert.equal(esFilaImpuestoGenerador('IMPUESTO A LOS PROD',canonical,'113'),true);
assert.equal(esFilaImpuestoGenerador('IMPUESTO A LOS PROD','RENTA','113'),false);
assert.equal(esFilaImpuestoGenerador('IMPUESTO A LOS PROD',concepto,'111'),false);
for(const saldo of ['INTERESES','SANCION'])assert.equal(esFilaImpuestoGenerador(saldo,concepto,'113'),false);
const cuotas=[{numero:1,fecha:'2024-01-19',impuesto:1670000,origenFecha:'PDF_1116'}];
const fuente={fuente:'PDF_1116',nit:'900123456',razonSocial:'PRUEBA',concepto,anio:2023,periodo:'6',cuotas};
const pagos=[{fecha:'2024-02-01',valor:10000}],individual={pagos},multiple={obligaciones:[{id:'a',pagos},{id:'b',pagos:[]}]};
for(const destino of [individual,elegirDestino(multiple,fuente,'a')]){
 const {datos,resumen}=prepararImportacion(destino,fuente);
 assert.equal(datos.concepto,canonical);assert.deepEqual(datos.vencimientos,cuotas);
 assert.deepEqual(datos.pagos,pagos);assert.equal(resumen.cuotas,1);assert.equal(resumen.sancion,false);
}
assert.throws(()=>prepararImportacion({concepto:'RENTA',pagos},fuente),/no coincide/);
if(process.argv[2]){
 Uint8Array.prototype.toHex??=function(){return Buffer.from(this).toString('hex');};
 Math.sumPrecise??=values=>Array.from(values).reduce((a,b)=>a+b,0);
 const real=await leerPDF(new Blob([fs.readFileSync(process.argv[2])]));
 assert.equal(real.concepto,canonical);assert.equal(real.anio,2023);assert.equal(real.periodo,'6');
 assert.deepEqual(real.cuotas,cuotas);
 assert.equal(real.documentoFuente.slice(0,3),'340');
}
console.log('ULTRAPROCESADOS 1116: concepto, saldo 113, importe, fecha, destino y regresión OK');
