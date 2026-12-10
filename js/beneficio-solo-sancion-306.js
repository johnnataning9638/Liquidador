import {textoValorConfirmado} from "./operaciones-valores.js?v=16.33.313";
// La clasificación es explícita: el funcionario verifica los requisitos de la
// declaración original/omisa fuera de la cuota de impuesto, que no existe.
import {fechaISO,numeroDesdeTexto} from './utilidades.js';
export const ART4_OMISA_0240='ART. 4 DECRETO 0240 DE 2026 - OMISA';
export const ART4_CORRECCION_0240='ART. 4 DECRETO 0240 DE 2026 - CORRECCIÓN';
export const TIPOS_ART4_SOLO_SANCION=[ART4_OMISA_0240,ART4_CORRECCION_0240];
export const esArt4_0240=tipo=>String(tipo||'').toUpperCase().includes('ART. 4 DECRETO 0240');
export const esArt3_0240=tipo=>String(tipo||'').toUpperCase().includes('ART. 3 DECRETO 0240');
export function beneficioSinCuota(d){
  return String(d?.tieneSancion||'').trim().toUpperCase()==='SI' &&
    Number(d?.valorSancion)>0 && Boolean(fechaISO(d?.fechaSancion)) &&
    !d?.cuotaImpuestoCapturada &&
    ![d?.fechaVto1,d?.fechaVto2,d?.fechaVencimientoDeclarar].some(Boolean) &&
    ![d?.impuestoVto1,d?.impuestoVto2].some(v=>Number(v)!==0&&Number.isFinite(Number(v))) &&
    !(d?.vencimientos||[]).some(v=>v?.fecha||v?.fechaVto||Number(v?.impuesto??v?.valor??0)!==0);
}
export function tiposSoloSancion(tipos,d,actual){
  return beneficioSinCuota(d)||TIPOS_ART4_SOLO_SANCION.includes(actual)
    ? [...tipos,...TIPOS_ART4_SOLO_SANCION] : tipos;
}
export function erroresBeneficioSoloSancion(d,p){
  if(!beneficioSinCuota(d))return [];
  const tipo=String(p?.tipo||'').toUpperCase();
  const sancion=fechaISO(d.fechaSancion);
  const fecha=fechaISO(p?.fecha);
  const titulo=p?.esTDJ||Boolean(String(p?.tdj||'').trim());
  const errores=[];
  const art3=esArt3_0240(tipo),art4=esArt4_0240(tipo);
  if(art3||art4){
    if(!fecha||fecha<'2026-03-13'||fecha>'2026-04-30')
      errores.push('Para el Decreto 0240 la fecha del pago o título debe estar entre el 13/03/2026 y el 30/04/2026.');
    if(art3&&sancion>'2025-12-31')
      errores.push('Para el artículo 3 la sanción debe estar en mora al 31/12/2025.');
    if(art4){
      if(!TIPOS_ART4_SOLO_SANCION.includes(tipo))
        errores.push('Seleccione OMISA o CORRECCIÓN del artículo 4. El funcionario determina el caso y verifica sus requisitos.');
      if(sancion<'2026-03-13'||sancion>'2026-04-30')
        errores.push('Para el artículo 4 la presentación debe estar entre el 13/03/2026 y el 30/04/2026.');
    }
  }
  if((art4||tipo.includes('ART. 10 DECRETO 1419'))&&!titulo&&fecha&&fecha<sancion)
    errores.push('La fecha del pago no puede ser anterior a la presentación de la declaración.');
  return errores;
}

export function datosSoloSancionTarjeta(c){
  const valor=(selector)=>c?.querySelector(selector)?.value||'';
  return {tieneSancion:valor('[data-k="tieneSancion"]'),valorSancion:numeroDesdeTexto(textoValorConfirmado(c?.querySelector('[data-k="valorSancion"]'))),
    fechaSancion:valor('.compact-grid .fecha-campo'),vencimientos:[...(c?.querySelectorAll('.cuotas-mini tbody tr')||[])].map(tr=>({
      fecha:tr.querySelector('.fecha-campo')?.value||tr.querySelector('.fecha-native')?.value,
      impuesto:numeroDesdeTexto(textoValorConfirmado(tr.querySelector('[data-v="impuesto"]')))
  }))};
}
