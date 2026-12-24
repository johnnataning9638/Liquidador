// Orquestación exclusiva TDJ. Cada simulación es independiente, sin cursor global.
// No cambia las fórmulas ni la proporcionalidad del motor compartido con DIAN.
export {ordenarMovimientosCronologicos} from './prioridad-tdj.js?v=16.33.161';
import {beneficioSinCuota} from './beneficio-solo-sancion-306.js?v=16.33.311';
const esTDJ=p=>p?.esTDJ===true||Boolean(String(p?.tdj||'').trim());
export function ajustarTDJParaPagosPosteriores(motor,datos,{soloTDJId}={}){
  const pagos=(datos.pagos||[]).map(p=>({...p}));
  const actual=pagos.find(p=>p.id===soloTDJId);
  if(!actual)return {...datos,pagos};
  const posteriores=pagos.filter(p=>!esTDJ(p)&&Number(p.valor)>0&&p.fecha>actual.fecha);
  if(!posteriores.length)return {...datos,pagos};
  const fechaCorte=pagos.map(p=>p.fecha).filter(Boolean).sort().at(-1)||datos.fechaCorte;
  const simular=valor=>motor.calcular({...datos,fechaCorte,pagos:pagos.map(p=>({...p,...(p.id===soloTDJId?{valor}:{} )}))});
  const protegidos=r=>posteriores.every(p=>{
    const d=r.detalle?.find(d=>d.pago?.id===p.id);
    return d&&Number(d.aplicado?.total||0)>=Number(p.valor)-0.5&&Number(d.excedente??d.aplicado?.excedente??0)<=0.5;
  });
  const nominal=Math.max(0,Math.trunc(Number(actual.valor)||0));
  // 16.33.233: proteger primero el cierre sin el título actual. La búsqueda
  // del máximo factible podía consumir $1.000 por redondeo aun con saldo cero.
  const sinActual=simular(0);
  if(protegidos(sinActual)&&Number(sinActual.total)<=0.5){actual.valor=0;return {...datos,pagos};}
  if(protegidos(simular(nominal)))return {...datos,pagos};
  if(!protegidos(sinActual)){actual.valor=0;return {...datos,pagos};}
  let lo=0,hi=nominal,mejor=0;
  while(lo<=hi){const mid=Math.floor((lo+hi)/2);if(protegidos(simular(mid))){mejor=mid;lo=mid+1;}else hi=mid-1;}
  // En el nuevo caso de solo sanción, conservar el abono exacto para no
  // dejar saldo por redondeo cuando ya reservamos los pagos posteriores.
  const tituloPrevioSoloSancion=esTDJ(actual)&&beneficioSinCuota(datos)
    &&actual.fecha<String(datos.fechaSancion).slice(0,10);
  const redondeado=!tituloPrevioSoloSancion&&mejor>1000?Math.floor(mejor/1000)*1000:mejor;
  actual.valor=redondeado;
  // 16.33.323: cierre residual exclusivamente de privada ordinaria con
  // impuesto. La proporción del motor no cambia: conservar el máximo exacto
  // ya encontrado solo si cierra la deuda en la fecha real del título y
  // todos los recibos conservan su aplicación, sin trasladarles excedentes.
  const cuotas=(datos.vencimientos||[]).filter(v=>Number(v.impuesto??v.valor??0)>0);
  const ordinaria=String(datos.tipoLiquidacion||'').toUpperCase()==='PRIVADA'
    && cuotas.length>=1 && cuotas.length<=3 && (datos.vencimientos||[]).length<=3
    && !String(datos.concepto||'').toUpperCase().includes('SIMPLE')
    && ['','NINGUNO'].includes(String(datos.beneficioTributario||'').toUpperCase())
    && pagos.every(p=>String(p.tipo||'TASA DIAN').toUpperCase()==='TASA DIAN');
  if(esTDJ(actual)&&ordinaria&&mejor>redondeado){
    const antes=simular(redondeado), exacto=simular(mejor);
    const saldo=Number(antes.total);
    const detalleTitulo=exacto.detalle?.find(d=>d.pago?.id===soloTDJId);
    const recibosIntactos=pagos.filter(p=>!esTDJ(p)&&Number(p.valor)>0).every(p=>{
      const a=antes.detalle?.find(d=>d.pago?.id===p.id);
      const b=exacto.detalle?.find(d=>d.pago?.id===p.id);
      return a&&b&&Number(a.aplicado?.total)===Number(b.aplicado?.total)
        && Number(a.excedente??a.aplicado?.excedente??0)===Number(b.excedente??b.aplicado?.excedente??0);
    });
    if(saldo>0&&saldo<=1000&&Number(exacto.total)===0&&protegidos(exacto)&&recibosIntactos
      &&Number(detalleTitulo?.aplicado?.total)===mejor){
      actual.valor=mejor;
    }
  }
  return {...datos,pagos};
}
