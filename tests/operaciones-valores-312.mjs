import assert from 'node:assert/strict';
import {calcularOperacionValor,esOperacionValor} from '../js/operaciones-valores.js';
import {numeroDesdeTexto} from '../js/utilidades.js';

const casos=[
  ['10 + 10 + 10 - 15',15],['50+50',100],['25-20',5],['20-20',0],
  ['10+5*2',20],['100/5/2',10],['10-2*3+6/2',7],['-10+4',-6],
  ['50÷2×3',75],['20−5',15],['0,7*90',63],['1,2*10-1',11],
  ['$ 1.000.000 + $ 500.000 / 2',1250000],['1,200.50 + 2.500,50',3701],
  ['2/4',0.5],['1001/1000',1.001],['1/3*3',1],['1/3+2/3',1],
  ['9007199254740990 + 1',Number.MAX_SAFE_INTEGER]
];
for(const [texto,valor] of casos){
  assert.equal(esOperacionValor(texto),true,texto);
  assert.equal(numeroDesdeTexto(calcularOperacionValor(texto)),valor,texto);
  assert.equal(numeroDesdeTexto(calcularOperacionValor(texto,{entero:true})),Math.trunc(valor)||0,texto);
}
for(const texto of ['','0','1234','$ 1.234','-25','+$ 500','1e-3','100,50'])assert.equal(esOperacionValor(texto),false,texto);
for(const texto of ['10/0','10+','10+5foo','10++20','10+0x20','10+2,1,1','10*2 0','9007199254740991+1','5'.repeat(181)+'+1']){
  assert.ok(esOperacionValor(texto));
  assert.throws(()=>calcularOperacionValor(texto),texto);
}
console.log('Operaciones monetarias: precedencia, exactitud, COP, límites y validación aprobados.');
