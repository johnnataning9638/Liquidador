import {habilitarOperacionesValor,olvidarOperacionValor,textoValorConfirmado} from "./operaciones-valores.js?v=16.33.313";
import {beneficioSinCuota, erroresBeneficioSoloSancion, tiposSoloSancion} from "./beneficio-solo-sancion-306.js?v=16.33.313";
import {esConsultaBeneficio} from './proyeccion-beneficio-276.js?v=16.33.311';
import {crearRespaldo,respaldoPDFExportable,prepararRespaldo} from "./importacion-web-pdf/respaldo.js?v=16.33.285";
import {TIPO_688_50} from "./decreto-688-50.js?v=16.33.266";
import {cargarUVTConRespaldo,protegerMinimaUVT} from "./uvt-parametros.js?v=16.33.263";
import {crearRenderSancionTDJ,esSoloSancionSinPagosTDJ,estilosSancionTDJ} from "./tdj-soporte-sancion-255.js?v=16.33.278";
import {titulosSinAplicacionSoporte} from "./excedentes-soporte.js?v=16.33.240";
import {tipoTasaTDJ,filasTasasTDJ,recuperarTasasTDJ,claveTasaTDJ,fechaElegible1419TDJ} from "./tdj-tasas-203.js?v=16.33.268";
import {dinero, numeroDesdeTexto, truncarValorEntero, fechaISO, fechaVisible} from "./utilidades.js?v=16.33.161";
import {MotorLiquidacion} from "./motor-liquidacion.js?v=16.33.320";
import {importarDatosInteligente} from "./importador.js?v=16.33.161";
import {importarDatosObligacionInteligente} from "./importador-obligacion.js?v=16.33.161";
import {MotorLiquidacionOficial} from "./motor-liquidacion-oficial.js?v=16.33.311";
import {SUPABASE_URL,SUPABASE_ANON_KEY} from "./supabase-config.js?v=16.33.161";
import {leerXlsxPrimeraHoja,numExcel,fechaExcel,norm as normImportacionTDJ} from "./importador-excel.js?v=16.33.161";
import {TIPO_1419,esTipoDecreto1419,validarSeleccion1419} from "./decreto-1419.js?v=16.33.311";
import {ajustarTDJParaPagosPosteriores,ordenarMovimientosCronologicos} from "./tdj-prioridad-203.js?v=16.33.311";
import {extraerRegistrosTDJTexto, esDocumentoFuenteTDJ} from "./tdj-importador.js?v=16.33.161";

const $=id=>document.getElementById(id);
const tasaPdfArt45=(x,valor)=>Number(valor).toFixed(String(x?.tipoAplicado||"").includes("ART. 45 LEY 2155")?2:3)+"%";
const esc=v=>String(v??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]));
const upper=v=>String(v??"").trim().toUpperCase();
const upperPreserveSpaces=v=>String(v??"").toUpperCase();
const hoyISO=()=>new Date().toISOString().slice(0,10);

// CÁLCULO DEL DÍGITO DE VERIFICACIÓN DEL NIT.
// Se define localmente porque tdj.js es un módulo ES y no comparte
// automáticamente las funciones de app.js.
function calcularDvNITTDJ(nit){
  const n=String(nit||"").replace(/\D/g,"");
  if(!n)return "";
  const pad=n.padStart(15,"0");
  const pesos=[71,67,59,53,47,43,41,37,29,23,19,17,13,7,3];
  const suma=[...pad].reduce((a,d,i)=>a+Number(d)*pesos[i],0);
  const r=suma%11;
  return r===0||r===1?String(11-r===10?0:11-r):String(11-r);
}

const TIPOS=[
  "TASA DIAN","ART. 45 LEY 2155","ART. 91 LEY 2277","ART. 93 LEY 2277 - OMISAS",
  TIPO_688_50,"ART. 120 LEY 2010 2018 PARAG 3- IBC+2",
  "ART. 20 DECRETO 1474 DE 2025","ART. 21 DECRETO 1474 DE 2025, OMISO- CORRECION",
  "ART. 3 DECRETO 0240 DE 2026","ART. 4 DECRETO 0240 DE 2026, OMISO- CORRECION",
  TIPO_1419.ART9,TIPO_1419.ART10_OMISO,TIPO_1419.ART10_CORRECCION
];

// MISMA LISTA DESPLEGABLE DE CONCEPTOS UTILIZADA EN EL LIQUIDADOR PRINCIPAL.
// SE REUTILIZA EN CADA OBLIGACIÓN DEL MÓDULO TDJ.
const CONCEPTOS=[
  "RENTA","RENTA CREE","VENTAS","CONSUMO","RETENCIÓN","RETENCIÓN CREE",
  "PATRIMONIO","RIQUEZA","GMF","SANCION","PRODUCTOS ULTRAPROCESADOS",
  "PRODUCTOS PLASTICOS","SIMPLE","OTROS"
];

let uvt=[],ipc=[],tasas=[];
let motor=null;
let motorOficial=null;
let obligaciones=[];
let titulos=[];
let resultado=null;
let resultadoDesactualizado=false;
function invalidarResultadoTDJ(){
  // Las ediciones dejan el resultado marcado como desactualizado, pero NO
  // lo ocultan ni lo borran. El usuario puede seguir viendo la liquidación
  // anterior hasta pulsar CALCULAR LIQUIDACIÓN, momento en que se reconstruye
  // y se actualiza en el mismo panel.
  resultadoDesactualizado=true;
}

let supabaseClient=null;

function uid(pref){return `${pref}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;}
function opcionTipo(tipo="TASA DIAN"){
  return TIPOS.map(x=>`<option value="${esc(x)}" ${upper(tipo)===upper(x)?"selected":""}>${esc(x)}</option>`).join("");
}
function opcionTipoObligacionTDJ(tipo=""){
  const actual=upper(tipo||"");
  const opciones=[`<option value="" ${!actual?"selected":""} disabled>SELECCIONE TASA</option>`];
  TIPOS.forEach(x=>{
    opciones.push(`<option value="${esc(x)}" ${actual===upper(x)?"selected":""}>${esc(x)}</option>`);
  });
  return opciones.join("");
}
function hayTitulosTDJ(){
  // La existencia de un TDJ depende siempre del estado actual de la captura,
  // nunca de si anteriormente se ejecutó CALCULAR LIQUIDACIÓN.
  const hayEstado=titulos.some(t=>String(t?.tdj||"").trim() || fechaISO(t?.fecha) || Number(t?.valor||0)>0);
  if(hayEstado)return true;
  // Cubrimos también el instante en que el usuario acaba de diligenciar un
  // título y el estado interno todavía no recibió el evento de cambio.
  const filas=document.querySelectorAll("#tablaTitulos tbody tr");
  return [...filas].some(tr=>{
    const tdj=String(tr.querySelector('[data-t="tdj"]')?.value||"").trim();
    const fecha=fechaISO(tr.querySelector('.fecha-campo')?.value||"")||fechaISO(tr.querySelector('.fecha-native')?.value||"");
    const valor=numeroDesdeTexto(textoValorConfirmado(tr.querySelector('[data-t="valor"]')));
    return Boolean(tdj||fecha||Number(valor)>0);
  });
}
function actualizarVisibilidadTasasObligacionesTDJ(){
  // Sincronizamos primero el título visible para que agregar, editar o volver
  // a una pestaña nunca deje bloqueado el selector de tasa.
  if(typeof sincronizarTitulosVisiblesTDJ==="function")sincronizarTitulosVisiblesTDJ(false);
  const visible=hayTitulosTDJ();
  document.querySelectorAll('.tdj-tasa-obligacion').forEach(el=>{el.hidden=!visible;});
  if(visible)refrescarTasasObligacionesTDJ();
}
function opcionConcepto(concepto=""){
  const actual=upper(concepto);
  const normalizado=CONCEPTOS.find(x=>upper(x)===actual) || (actual?"OTROS":"");
  return `<option value="">SELECCIONE...</option>`+CONCEPTOS.map(x=>`<option value="${esc(x)}" ${upper(normalizado)===upper(x)?"selected":""}>${esc(x)}</option>`).join("");
}
function campoFecha(id,value=""){
  const iso=fechaISO(value);
  return `<div class="fecha-dual"><input id="${esc(id)}" class="fecha-campo" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/aa o dd/mm/aaaa" value="${esc(fechaVisible(iso))}"><input id="${esc(id)}Picker" class="fecha-native" type="date" tabindex="-1" aria-label="Abrir calendario" title="Abrir calendario" value="${esc(iso)}"></div>`;
}
function tasaVisibleObligacionTDJ(tipo,fechaReferencia="",o=null){
  const t=upper(tipo||"");
  if(!t){
    return {texto:"",tasa:null,nota:"SELECCIONE TASA"};
  }
  const fecha=fechaISO(fechaReferencia)||"";
  if(!fecha){
    return {texto:"",tasa:null,nota:"SELECCIONE FECHA TDJ PARA DETERMINAR LA TASA"};
  }
  try{
    let tasa=null;
    const hayPago=[...(o?.pagos||[]),...titulos].some(p=>fechaISO(p.fecha)===fecha&&Number(p.valor)>0);
    const especial=motor?.tasaEspecial(t,fecha,{vencimientos:o?.vencimientos,valorPago:hayPago?1:0});
    if(especial?.porCuota)return {texto:"SEGÚN CUOTA",tasa:null,nota:especial.nota};
    tasa=especial?.tasa;
    if(tasa==null)tasa=motor?.tasaPorFecha(fecha,t);
    if(tasa==null && t!=="TASA DIAN")tasa=motor?.tasaPorFecha(fecha,"TASA DIAN");
    tasa=normalizarTasaTDJ(tasa);
    if(tasa!=null){
      return {
        texto:(tasa*100).toFixed(3)+"%",
        tasa,
        nota:especial?.nota||"TASA APLICABLE SEGÚN LA FECHA DEL TDJ."
      };
    }
  }catch{}
  return {
    texto:"",
    tasa:null,
    nota:"NO SE ENCONTRÓ UNA TASA PARA LA FECHA DEL TDJ."
  };
}
function actualizarTasaObligacionUI(sec,o,fechaReferencia=""){
  const tipo=upper(o?.tipoTasa||"");
  const campo=sec?.querySelector('[data-tasa-obligacion]');
  if(!campo)return;
  // Si el funcionario aún no selecciona el tipo/beneficio, la tasa debe
  // permanecer completamente vacía aunque exista una fecha de TDJ.
  if(!tipo){
    campo.value="";
    campo.placeholder="SELECCIONE TASA";
    campo.title="SELECCIONE TASA";
    campo.setAttribute("aria-label","SELECCIONE TASA");
    return;
  }
  const info=tasaVisibleObligacionTDJ(tipo,fechaReferencia,o);
  campo.value=info.texto;
  campo.title=info.nota;
  campo.setAttribute("aria-label",info.nota);
}
function refrescarTasasObligacionesTDJ(){
  const fechaTDJ=(titulos||[])
    .map(t=>fechaISO(t?.fecha)||"")
    .filter(Boolean)
    .sort()[0]||"";
  document.querySelectorAll('.obligacion-card').forEach(sec=>{
    const o=obligaciones.find(x=>x.id===sec.dataset.id);
    if(o)actualizarTasaObligacionUI(sec,o,fechaTDJ);
  });
}

function montarFechaDual(root,onChange=()=>{}){
  if(!root)return;
  const text=root.querySelector('.fecha-campo'),picker=root.querySelector('.fecha-native');
  if(!text||!picker)return;
  const aplicar=iso=>{const valido=fechaISO(iso);if(valido){text.value=fechaVisible(valido);picker.value=valido;onChange(valido);}else if(!String(iso||'').trim()){text.value='';picker.value='';onChange('');}};
  picker.addEventListener('change',()=>aplicar(picker.value));
  text.addEventListener('input',()=>{const raw=String(text.value||'').trim();if(raw.length===10){const iso=fechaISO(raw);if(iso){picker.value=iso;onChange(iso);}}});
  const confirmar=()=>{const iso=fechaISO(text.value);if(!iso&&text.value.trim()){alert('Fecha no válida. Usa DD/MM/AA o DD/MM/AAAA.');text.value='';picker.value='';onChange('');return;}aplicar(iso||'');};
  text.addEventListener('blur',confirmar);
  text.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();confirmar();}});
  picker.addEventListener('click',()=>{try{if(typeof picker.showPicker==='function')picker.showPicker();}catch{}});
}
function nuevoVto(numero=1){return {id:uid("VTO"),numero,periodo:numero,fecha:"",impuesto:0};}
function nuevaObligacion(numero){
  return {
    id:uid("OBL"),numero,concepto:"",anio:"",periodo:"",tipoLiquidacion:"PRIVADA",fechaAutoAdmisorio:"",fechaProvidenciaDefinitiva:"",tieneSancion:"NO",valorSancion:0,fechaSancion:"",beneficioTributario:"NINGUNO",tipoTasa:"",tipoTasaConfirmada:false,
    vencimientos:[nuevoVto(1)],pagos:[],importacion:""
  };
}
function nuevoTitulo(numero){return {id:uid("TDJ"),numero,tdj:"",fecha:"",valor:0,observacion:""};}

function normalizarDatosLocal(){
  return Promise.all([
    cargarUVTConRespaldo(),fetch("datos/ipc.json").then(r=>r.json()),fetch("datos/tasas-moratorias.json").then(r=>r.json()),
    fetch("datos/beneficios.json").then(r=>r.json()),fetch("datos/sanciones.json").then(r=>r.json()),fetch("datos/reglas-obligaciones.json").then(r=>r.json())
  ]).then(([a,b,c,d,e,f])=>{uvt=a||[];ipc=b||[];tasas=c||[];window.__tdjBeneficios=d||[];window.__tdjSanciones=e||[];window.__tdjReglas=f||[];reconstruirMotor();});
}
function reconstruirMotor(){
  const cfg={uvt,intereses:tasas,ipc,tasasMoratorias:tasas,beneficios:window.__tdjBeneficios||[],sanciones:window.__tdjSanciones||[],reglasObligaciones:window.__tdjReglas||[]};
  motor=protegerMinimaUVT(new MotorLiquidacion(cfg));
  motorOficial=protegerMinimaUVT(new MotorLiquidacionOficial(cfg));
  // Una sola tabla de tasas para motor y visualización de TDJ.
  // Se emite tanto al cargar el JSON local como después de sincronizar Supabase.
  window.__tdjTasasEfectivas210=tasas.map(fila=>({...fila,tasas:{...(fila.tasas||{})}}));
  window.dispatchEvent(new CustomEvent("tdj-tasas-actualizadas",{detail:{tasas:window.__tdjTasasEfectivas210}}));
}
function conTiempoLimite(promise,ms=6000){return Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error("TIMEOUT")),ms))]);}
async function cargarSupabase(){
  if(!SUPABASE_URL||!SUPABASE_ANON_KEY||SUPABASE_URL.includes("PEGAR_AQUI"))return;
  try{
    const mod=await conTiempoLimite(import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/+esm"),6000);
    supabaseClient=mod.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
    const [tr,ir]=await Promise.all([
      conTiempoLimite(supabaseClient.from("tasas_liquidador").select("fecha_inicio,fecha_fin,tasa,tipo_tasa,fuente_url,norma,estado").eq("tipo_tasa","TASA DIAN").order("fecha_inicio",{ascending:true}),6000).catch(()=>({data:null})),
      conTiempoLimite(supabaseClient.from("ipc_liquidador").select("anio_inflacion,inflacion,aplicable_desde,fuente_url,norma,estado").order("anio_inflacion",{ascending:true}),6000).catch(()=>({data:null}))
    ]);
    if(Array.isArray(tr?.data)&&tr.data.length){
      const mapa=new Map(tasas.map(x=>[`${x.desde}|${x.hasta}`,x]));
      for(const x of tr.data){
        const d=String(x.fecha_inicio||"").slice(0,10),h=String(x.fecha_fin||"").slice(0,10); if(!d||!h)continue;
        const base=mapa.get(`${d}|${h}`)||{desde:d,hasta:h,tasas:{},metodologia:"INTERES_SIMPLE_DIARIO"};
        const tasaCentral=Number(x.tasa);
        base.tasas={...(base.tasas||{}),"TASA DIAN":Number.isFinite(tasaCentral)?(tasaCentral>1?tasaCentral/100:tasaCentral):null};base.fuente=x.fuente_url||"SUPABASE";base.norma=x.norma||"";mapa.set(`${d}|${h}`,base);
      }
      tasas=[...mapa.values()].sort((a,b)=>String(a.desde).localeCompare(String(b.desde))); 
    }
    if(Array.isArray(ir?.data)&&ir.data.length){
      const mapa=new Map(ipc.map(x=>[Number(x.anioInflacion??x.anio_inflacion),x]));
      for(const x of ir.data){const y=Number(x.anio_inflacion);if(y)mapa.set(y,{anioInflacion:y,inflacion:Number(x.inflacion),aplicableDesde:String(x.aplicable_desde||`${y+1}-01-01`).slice(0,10),fuente:x.fuente_url||"SUPABASE"});}
      ipc=[...mapa.values()].sort((a,b)=>a.anioInflacion-b.anioInflacion);
    }
    reconstruirMotor();
    renderPagos();
    renderObligaciones();
    renderTitulos();
    refrescarTasasPagos();
    renderPanelesTasasIPC();
    setStatus("MOTOR DE LIQUIDACIÓN DISPONIBLE","ok");
  }catch(e){setStatus("PARÁMETROS LOCALES — SUPABASE NO DISPONIBLE","warn");}
}
function setStatus(text,mode="ok"){
  const el=$("estadoMotorTDJ");if(!el)return;
  const listo=mode==="ok";
  el.className=`indicador-parametros ${listo?"listo":mode==="loading"?"cargando":"error"}`;
  el.title=text;el.setAttribute("aria-label",text);
}

function ordenarPagosCronologicamente(o){
  o.pagos.sort((a,b)=>String(a.fecha||"9999-12-31").localeCompare(String(b.fecha||"9999-12-31")) || Number(a._orden||0)-Number(b._orden||0));
  o.pagos.forEach((p,i)=>{
    p.numero=i+1;
    if(!p.tipo)p.tipo="TASA DIAN";
  });
}

function normalizarTasaTDJ(valor){
  const n=Number(valor);
  if(!Number.isFinite(n))return null;
  // Las tasas centrales se almacenan normalmente como decimal (0.2724),
  // pero si una fuente externa entrega 27.24, normalizamos a decimal.
  return n>1 ? n/100 : n;
}
function tasaParaPagoTDJ(p,o=null){
  if(!p)return null;
  try{
    const tipo=upper(p.tipo||"TASA DIAN");
    const esFijaSinFecha=
      (tipo.includes("DECRETO 1474") && (tipo.includes("ART. 20") || tipo.includes("ART. 21"))) ||
      (tipo.includes("DECRETO 0240") && (tipo.includes("ART. 3") || tipo.includes("ART. 4")));
    const fecha=fechaISO(p.fecha);
    // Los tratamientos con tasa fija (Art. 20, Art. 21, Art. 3 y Art. 4)
    // pueden mostrar su tasa aun antes de diligenciar la fecha. Para TASA DIAN
    // y tratamientos derivados sí se requiere una fecha para identificar el tramo.
    if(!fecha && !esFijaSinFecha)return null;
    let tasa=null;
    if(motor){
      const contexto=o||obligaciones.find(x=>x.pagos?.some(y=>y.id&&y.id===p.id));
      const especial=motor.tasaEspecial(tipo,fecha||"",{vencimientos:contexto?.vencimientos,valorPago:p.valor});
      if(especial?.porCuota)return null;
      tasa=especial?.tasa;
      if(tasa==null && fecha)tasa=motor.tasaPorFecha(fecha,tipo);
      if(tasa==null && fecha && tipo!=="TASA DIAN") tasa=motor.tasaPorFecha(fecha,"TASA DIAN");
    }
    return normalizarTasaTDJ(tasa);
  }catch{return null;}
}
function textoTasaPagoTDJ(p,o=null){
  const contexto=o||obligaciones.find(x=>x.pagos?.some(y=>y.id&&y.id===p?.id));
  const info=motor?.tasaEspecial(p?.tipo,p?.fecha,{vencimientos:contexto?.vencimientos,valorPago:p?.valor});
  if(info?.porCuota)return "SEGÚN CUOTA";
  const tasa=tasaParaPagoTDJ(p,contexto);
  return tasa==null?"SIN DATOS":(tasa*100).toFixed(3)+"%";
}
function refrescarTasasPagos(){
  document.querySelectorAll('.pago-obligacion-card').forEach(sec=>{
    const o=obligaciones.find(x=>x.id===sec.dataset.id);if(!o)return;
    sec.querySelectorAll('tbody tr').forEach((tr,i)=>{const p=o.pagos[i];if(!p)return;const celda=tr.querySelector('.tasa-pago');const tasa=tasaParaPagoTDJ(p);if(celda)celda.textContent=textoTasaPagoTDJ(p,o);});
  });
}

function opcionesTipoTDJ(actual="TASA DIAN",o){
  return tiposSoloSancion(TIPOS,o,actual).map(x=>`<option value="${esc(x)}" ${upper(actual||"TASA DIAN")==upper(x)?"selected":""}>${esc(x)}</option>`).join("");
}
function ordenarTitulosCronologicamente(){
  titulos.sort((a,b)=>String(a.fecha||"9999-12-31").localeCompare(String(b.fecha||"9999-12-31")) || Number(a._orden||0)-Number(b._orden||0));
  titulos.forEach((t,i)=>{t.numero=i+1;});
}

function validarTipo1419TDJ(tipo,o,pago,{esTitulo=false}={}){
  const fechas=(o?.vencimientos||[]).filter(v=>v.fecha&&Number(v.impuesto)>0).map(v=>fechaISO(v.fecha)||"");
  const errores=validarSeleccion1419({
    tipo,fechasVencimiento:fechas,soloSancionSinCuota:beneficioSinCuota(o),
    fechaPresentacion:o?.fechaSancion||"",
    fechaPago:esTitulo?"":pago?.fecha||"",
    fechaTitulo:esTitulo?pago?.fecha||"":"",esTitulo
  });
  if(!esTitulo)return errores; // Las reglas de pagos normales permanecen iguales.
  // La norma temporal de constitución del título se gestiona SOLO en TDJ.
  // Conservar las restantes validaciones de requisitos de la obligación.
  const requisitos=errores.filter(e=>!/(título debe|artículo 9 admite títulos|registre la fecha de constitución del título)/i.test(e));
  if(!fechaElegible1419TDJ(pago?.fecha)){
    requisitos.push("Para artículos 9 y 10, la fecha de constitución del TDJ debe ser hasta el 09/08/2026 o entre el 17/09/2026 y el 19/11/2026, ambos inclusive.");
  }
  return requisitos;
}

function rechazarTipo1419TDJ(tipo,pago,select,o,{esTitulo=false}={}){
  if(!esTipoDecreto1419(tipo))return false;
  const fecha=fechaISO(pago?.fecha||"");
  if(!esTitulo&&fecha&&(fecha<"2026-09-17"||fecha>"2026-11-19")){
    pago.tipo="TASA DIAN";
    if(select)select.value=pago.tipo;
    invalidarResultadoTDJ();
    alert("BENEFICIO NO APLICABLE AL PAGO\n\nEl pago del "+fechaVisible(fecha)+" no cumple el periodo permitido para los artículos 9 y 10 del Decreto 1419 de 2026.\n\nFechas permitidas: 17/09/2026 al 19/11/2026 (inclusive).\n\nSe ha seleccionado automáticamente TASA DIAN. El pago se seguirá imputando normalmente.");
    return true;
  }
  const errores=validarTipo1419TDJ(tipo,o,pago,{esTitulo});
  if(!errores.length)return false;
  if(select)select.value=tipo;
  pago.tipo=tipo;
  invalidarResultadoTDJ();
  alert(`La fecha no cumple las condiciones del Decreto 1419 para ${tipo}:\n\n${errores.join("\n\n")}\n\nCorrija la fecha o cambie manualmente el tratamiento. La liquidación no se ejecutará mientras la fecha no cumpla.`);
  return true;
}

function actualizarSelectoresImportacion(){
  const selects=[$("destinoImportacionObligacion"),$("destinoImportacionPagos")].filter(Boolean);
  selects.forEach(sel=>{
    const actual=sel.value;
    sel.innerHTML='<option value="">SELECCIONE LA OBLIGACIÓN DESTINO...</option>'+obligaciones.map((o,i)=>`<option value="${esc(o.id)}">OBLIGACIÓN ${i+1}${o.concepto?` — ${esc(o.concepto)}`:""}</option>`).join("");
    // Con una sola obligación se conserva el placeholder visual; la función de destino\n    // resuelve internamente la obligación 1 al importar. Con 2+ queda sin selección.\n    sel.value=obligaciones.length===1 ? "" : (obligaciones.some(o=>o.id===actual) ? actual : "");
  });
}

function renderObligaciones(){
  const root=$("listaObligaciones");if(!root)return;root.innerHTML="";
  obligaciones.forEach((o,idx)=>{
    const sec=document.createElement("section");sec.className="card obligacion-card";sec.dataset.id=o.id;
    sec.innerHTML=`
      <div class="card-head"><div><span class="kicker">OBLIGACIÓN ${idx+1}</span><h3>OBLIGACIÓN ${idx+1}</h3></div><div class="card-actions"><button class="peligro" data-action="eliminar">ELIMINAR</button></div></div>
      <div class="compact-grid obligation-fields">
        <label>CONCEPTO / IMPUESTO<select data-k="concepto">${opcionConcepto(o.concepto||"")}</select></label>
        <label>AÑO GRAVABLE<input data-k="anio" type="number" min="1900" max="2100" value="${esc(o.anio||"")}"></label>
        <label>PERÍODO<select data-k="periodo"><option value="">SELECCIONE...</option>${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${String(o.periodo||"")===String(i+1)?"selected":""}>${i+1}</option>`).join("")}</select></label>
        <label>SANCIÓN<select data-k="tieneSancion"><option value="NO">NO</option><option value="SI">SÍ</option></select></label>
        <label>VALOR SANCIÓN<input data-k="valorSancion" class="money" inputmode="numeric" value="${o.valorSancion?dinero(o.valorSancion):""}" placeholder="$ 0"></label>
        <label>FECHA SANCIÓN ${campoFecha(`fs-${o.id}`,o.fechaSancion)}</label>
        <label class="modo-solo-sancion" hidden>TIPO DE LIQUIDACIÓN<select data-modo-solo-sancion><option value="PRIVADA">PRIVADA</option><option value="OFICIAL">OFICIAL</option></select></label>
        <label class="tdj-tasa-obligacion" hidden>TIPO DE TASA<select data-k="tipoTasa">${opcionTipoObligacionTDJ(o.tipoTasa||"TASA DIAN")}</select></label>
        <label class="tdj-tasa-obligacion" hidden>TASA<input data-tasa-obligacion class="money" readonly value="" placeholder="SELECCIONE TASA"></label>
      </div>
      <div class="subpanel"><div class="subhead"><strong>CUOTAS / VENCIMIENTOS</strong><button class="primario small" data-action="agregar-cuota">+ AGREGAR CUOTA</button></div>
        <div class="tabla-scroll"><table class="mini-table cuotas-mini"><thead><tr><th>Nº</th><th>PERÍODO / CUOTA</th><th>FECHA VENCIMIENTO</th><th>IMPORTE / IMPUESTO</th><th></th></tr></thead><tbody></tbody></table></div>
      </div>`;
    root.appendChild(sec);
    sec.querySelector('[data-k="concepto"]').value=o.concepto||"";
    sec.querySelector('[data-k="tieneSancion"]').value=o.tieneSancion||"NO";
    sec.querySelector('[data-k="tipoTasa"]').value=o.tipoTasa||"";
    sec.querySelectorAll('[data-k]').forEach(el=>el.addEventListener("change",()=>{
      syncObligacion(sec,o);invalidarResultadoTDJ();
      if(el.dataset.k==="tipoTasa"){
        o.tipoTasaConfirmada=true;
        refrescarTasasObligacionesTDJ();
      }
    }));
    const campoValorSancion=sec.querySelector('[data-k="valorSancion"]');
    habilitarOperacionesValor(campoValorSancion,{registro:o});
    campoValorSancion.addEventListener("input",e=>{o.valorSancion=numeroDesdeTexto(e.target.value);});
    campoValorSancion.addEventListener("blur",e=>{o.valorSancion=numeroDesdeTexto(e.target.value);e.target.value=o.valorSancion?dinero(o.valorSancion):"";});
    sec.querySelector('[data-modo-solo-sancion]').addEventListener('change',e=>{
      o.tipoLiquidacion=beneficioSinCuota(o)&&e.target.value==='OFICIAL'?'OFICIAL':'PRIVADA';
      invalidarResultadoTDJ();
    });
    sec.addEventListener('change',()=>actualizarModoSoloSancionTDJ(sec,o));
    sec.addEventListener('focusout',()=>actualizarModoSoloSancionTDJ(sec,o));
    const fs=sec.querySelector(`#fs-${o.id}`); if(fs) montarFechaDual(fs.parentElement,v=>{o.fechaSancion=v;actualizarModoSoloSancionTDJ(sec,o);});
    sec.querySelector('[data-action="eliminar"]').addEventListener("click",()=>{if(obligaciones.length===1)return alert("Debe existir al menos una obligación.");obligaciones=obligaciones.filter(x=>x.id!==o.id);renderObligaciones();renderPagos();});
    sec.querySelector('[data-action="agregar-cuota"]').addEventListener("click",()=>{o.vencimientos.push(nuevoVto(o.vencimientos.length+1));renderObligaciones();});
    renderCuotasEn(sec,o);actualizarModoSoloSancionTDJ(sec,o);actualizarCamposSancion(sec,o);actualizarTasaObligacionUI(sec,o);actualizarVisibilidadTasasObligacionesTDJ();
  });
  actualizarSelectoresImportacion();
}
function actualizarModoSoloSancionTDJ(sec,o){
  const select=sec.querySelector('[data-modo-solo-sancion]');
  const habilitado=beneficioSinCuota(o);
  if(!habilitado)o.tipoLiquidacion='PRIVADA';
  select.parentElement.hidden=!habilitado;
  select.disabled=!habilitado;
  select.value=o.tipoLiquidacion==='OFICIAL'?'OFICIAL':'PRIVADA';
}
function renderPagos(){
  const root=$("listaPagos");if(!root)return;root.innerHTML="";
  obligaciones.forEach((o,idx)=>{
    ordenarPagosCronologicamente(o);
    const sec=document.createElement("section");sec.className="card pago-obligacion-card";sec.dataset.id=o.id;
    sec.innerHTML=`<div class="card-head"><div><span class="kicker">PAGOS</span><h3>PAGO OBLIGACIÓN ${idx+1}</h3></div><div class="card-actions"><button class="primario small" data-action="agregar-pago">+ AGREGAR PAGO</button></div></div>
      <div class="tabla-scroll"><table class="mini-table pagos-mini"><thead><tr><th>Nº</th><th>RECIBO NÚMERO</th><th>FECHA PAGO</th><th>VALOR PAGO</th><th>TIPO</th><th>TASA</th><th>OBSERVACIÓN</th><th>ACCIÓN</th></tr></thead><tbody></tbody></table></div>`;
    root.appendChild(sec);
    sec.querySelector('[data-action="agregar-pago"]').addEventListener("click",()=>{const pos=o.pagos.length+1;o.pagos.push({id:uid("PAG"),numero:pos,recibo:"",fecha:"",valor:0,tipo:"TASA DIAN",observacion:"",_orden:Date.now()+o.pagos.length});invalidarResultadoTDJ();renderPagos();renderObligaciones();});
    renderPagosEn(sec,o);
  });
  actualizarSelectoresImportacion();
}
function syncObligacion(sec,o){sec.querySelectorAll('[data-k]').forEach(el=>{const k=el.dataset.k;if(k==="valorSancion")o[k]=numeroDesdeTexto(textoValorConfirmado(el));else o[k]=k==="anio"?Number(el.value||0):upper(el.value);});actualizarCamposSancion(sec,o);}
function actualizarCamposSancion(sec,o){const si=sec.querySelector('[data-k="tieneSancion"]')?.value==="SI";["valorSancion","fechaSancion"].forEach(k=>{const el=sec.querySelector(`[data-k="${k}"]`)||sec.querySelector(`#fs-${o.id}`);if(el)el.disabled=!si;});}
function configurarTabCuota(tr,tbody){
  // FLUJO DE CAPTURA SOLICITADO:
  // FECHA VENCIMIENTO -> IMPORTE/IMPUESTO -> FECHA VENCIMIENTO SIGUIENTE -> IMPORTE/IMPUESTO...
  // PERÍODO/CUOTA queda fuera del flujo de TAB y el selector/calendario nativo
  // de la fecha mantiene tabindex=-1.
  const fecha=tr.querySelector('.fecha-campo');
  const impuesto=tr.querySelector('[data-v="impuesto"]');
  if(fecha)fecha.addEventListener('keydown',e=>{
    if(e.key!=="Tab"||e.shiftKey)return;
    e.preventDefault();
    if(impuesto){impuesto.focus();impuesto.select?.();}
  });
  if(impuesto)impuesto.addEventListener('keydown',e=>{
    if(e.key!=="Tab"||e.shiftKey)return;
    const n=numeroDesdeTexto(impuesto.value);
    impuesto.value=n?dinero(n):"";
    const id=tr.dataset.vtoId;
    const o=obligaciones.find(x=>x.vencimientos?.some(v=>v.id===id));
    const v=o?.vencimientos?.find(x=>x.id===id);
    if(v)v.impuesto=n;
    const filas=[...tbody.querySelectorAll('tr')];
    const actual=filas.indexOf(tr);
    const siguiente=filas[actual+1]?.querySelector('.fecha-campo');
    if(siguiente){
      e.preventDefault();
      siguiente.focus();
      siguiente.select?.();
    }
  });
}

function renderCuotasEn(sec,o){
  const tbody=sec.querySelector('.cuotas-mini tbody');tbody.innerHTML="";
  o.vencimientos.sort((a,b)=>Number(a.numero)-Number(b.numero)).forEach((v,i)=>{
    const tr=document.createElement('tr');tr.dataset.vtoId=v.id;
    tr.innerHTML=`<td>${i+1}</td><td><input data-v="periodo" tabindex="-1" value="${esc(v.periodo??i+1)}"></td><td>${campoFecha(`vto-${v.id}`,v.fecha)}</td><td><input data-v="impuesto" class="money" inputmode="numeric" value="${v.impuesto?dinero(v.impuesto):""}" placeholder="$ 0"></td><td><button class="secundario" data-vdel tabindex="-1">Eliminar</button></td>`;
    habilitarOperacionesValor(tr.querySelector('[data-v="impuesto"]'),{registro:v});
    tr.querySelector('[data-v="periodo"]').addEventListener('change',e=>v.periodo=upper(e.target.value));
    tr.querySelector('[data-v="impuesto"]').addEventListener('blur',e=>{v.impuesto=numeroDesdeTexto(e.target.value);e.target.value=v.impuesto?dinero(v.impuesto):"";});
    montarFechaDual(tr.querySelector(`#vto-${v.id}`).parentElement,iso=>v.fecha=iso);
    tr.querySelector('[data-vdel]').addEventListener('click',()=>{if(o.vencimientos.length===1){olvidarOperacionValor(v);v.fecha="";v.impuesto=0;}else{o.vencimientos=o.vencimientos.filter(x=>x.id!==v.id);o.vencimientos.forEach((x,j)=>{x.numero=j+1;if(!x.periodo)x.periodo=j+1;});}renderObligaciones();});
    tbody.appendChild(tr);
    configurarTabCuota(tr,tbody);
  });
}
function enfocarSiguienteFila(tbody, fila, selectores, idx){
  const filas=[...tbody.querySelectorAll('tr')];
  const actual=filas.indexOf(fila);
  if(actual<0)return;
  const siguiente=filas[actual+1]?.querySelector(selectores[idx]);
  if(siguiente){siguiente.focus();if(siguiente.select)siguiente.select();}
}
function configurarTabPago(tr,tbody){
  const campos=[tr.querySelector('[data-p="recibo"]'),tr.querySelector('.fecha-campo'),tr.querySelector('[data-p="valor"]')].filter(Boolean);
  campos.forEach((el,i)=>el.addEventListener('keydown',e=>{
    if(e.key!=='Tab'||e.shiftKey)return;
    // Al salir del campo VALOR PAGO, convertir inmediatamente a formato COP.
    if(el.dataset?.p==='valor'){
      const n=numeroDesdeTexto(el.value);
      el.value=n?dinero(n):'';
      const sec=tr.closest('.pago-obligacion-card');
      const o=sec?obligaciones.find(x=>x.id===sec.dataset.id):null;
      if(o){const fila=[...tr.parentElement.querySelectorAll('tr')].indexOf(tr);if(fila>=0&&o.pagos[fila])o.pagos[fila].valor=n;}
    }
    if(i<campos.length-1){e.preventDefault();campos[i+1].focus();if(campos[i+1].select)campos[i+1].select();return;}
    e.preventDefault();
    const filas=[...tbody.querySelectorAll('tr')],actual=filas.indexOf(tr),siguiente=filas[actual+1]?.querySelector('[data-p="recibo"]');
    if(siguiente){siguiente.focus();if(siguiente.select)siguiente.select();}
  }));
}
function enfocarCampoErrorTDJ(selector,tabTarget=""){
  const ir=()=>{
    if(tabTarget)activarTab(tabTarget);
    const el=typeof selector==='string'?document.querySelector(selector):selector;
    if(!el)return;
    setTimeout(()=>{try{el.scrollIntoView({behavior:'smooth',block:'center',inline:'nearest'});}catch(_){} try{el.focus({preventScroll:true});}catch(_){try{el.focus();}catch(__){}} if(typeof el.select==='function'&&el.tagName!=='SELECT')el.select();},120);
  };
  ir();
}
function enfocarCampoTDJ(el){
  if(!el)return;
  el.focus();
  if(typeof el.select==='function')el.select();
}
function configurarTabTitulo(tr,tbody){
  // FLUJO DE CAPTURA: TDJ -> FECHA -> VALOR -> OBSERVACIÓN -> SIGUIENTE TDJ.
  // TIPO Y TASA NO HACEN PARTE DEL TABULADO DE CAPTURA.
  // No se crean filas automáticamente al llegar al último TDJ: si no existe
  // una fila siguiente, se conserva el comportamiento nativo del navegador
  // para que el foco continúe hacia los controles existentes de la pantalla.
  const campos=[
    tr.querySelector('[data-t="tdj"]'),
    tr.querySelector('.fecha-campo'),
    tr.querySelector('[data-t="valor"]'),
    tr.querySelector('[data-t="observacion"]')
  ].filter(Boolean);
  campos.forEach((el,i)=>el.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const paso=e.shiftKey?-1:1;

    // TAB / SHIFT+TAB entre los campos de captura de la misma fila.
    if(i+paso>=0 && i+paso<campos.length){
      e.preventDefault();
      enfocarCampoTDJ(campos[i+paso]);
      return;
    }

    // SHIFT+TAB desde el primer campo: permitir que el navegador continúe
    // hacia el control enfocable anterior de la pantalla.
    if(paso<0)return;

    // Al salir de OBSERVACIÓN se conserva el valor entero del TDJ.
    const t=titulos.find(x=>x.id===tr.dataset.tituloId);
    if(t){
      const valor=tr.querySelector('[data-t="valor"]');
      const n=truncarValorEntero(numeroDesdeTexto(textoValorConfirmado(valor)||t.valor));
      t.valor=n;
      if(valor)valor.value=n?dinero(n):'';
    }

    // Si existe una fila siguiente, el TAB continúa en su TDJ.
    // Si esta es la última fila, NO se agrega ninguna nueva: dejamos que el
    // navegador lleve el foco al siguiente control existente (p. ej. botón).
    const filas=[...tbody.querySelectorAll('tr')];
    const actual=filas.indexOf(tr);
    const siguiente=filas[actual+1]?.querySelector('[data-t="tdj"]');
    if(siguiente){
      e.preventDefault();
      enfocarCampoTDJ(siguiente);
    }
  }));
}
function renderPagosEn(sec,o){
  ordenarPagosCronologicamente(o);
  const tbody=sec.querySelector('.pagos-mini tbody');tbody.innerHTML='';
  o.pagos.forEach((p,i)=>{
    const tr=document.createElement('tr');
    const tasa=tasaParaPagoTDJ(p);
    tr.innerHTML=`<td class="numero-fila">${i+1}</td><td><input data-p="recibo" value="${esc(p.recibo||"")}" inputmode="numeric" placeholder="Nº RECIBO"></td><td>${campoFecha(`pago-${p.id}`,p.fecha)}</td><td><input data-p="valor" class="money" inputmode="numeric" value="${p.valor?dinero(p.valor):""}" placeholder="$ 0"></td><td><select data-p="tipo" tabindex="-1">${opcionesTipoTDJ(p.tipo||"TASA DIAN",o)}</select></td><td class="tasa-pago">${textoTasaPagoTDJ(p,o)}</td><td><input data-p="observacion" value="${esc(upper(p.observacion||""))}" placeholder="OBSERVACIÓN" tabindex="-1"></td><td><button class="peligro" data-pdel tabindex="-1">Eliminar</button></td>`;
    habilitarOperacionesValor(tr.querySelector('[data-p="valor"]'),{entero:true,registro:o,clave:p.id});
    tr.querySelectorAll('[data-p]').forEach(el=>el.addEventListener('change',()=>{
      const k=el.dataset.p;
      invalidarResultadoTDJ();
      if(k==='valor')p[k]=truncarValorEntero(numeroDesdeTexto(el.value));
      else if(k==='tipo'){
        const tipoNuevo=upper(el.value);
        if(rechazarTipo1419TDJ(tipoNuevo,p,el,o))return;
        p.tipo=tipoNuevo;
      }
      else p[k]=String(el.value||'');
      if(k==='tipo'){ordenarPagosCronologicamente(o);renderPagos();renderObligaciones();}
      else if(k==='recibo'||k==='observacion')p[k]=k==='observacion'?upper(el.value):String(el.value||'');
      if(k==='observacion')el.value=p[k];
      if(k==='valor'){const celda=tr.querySelector('.tasa-pago');if(celda)celda.textContent=textoTasaPagoTDJ(p,o);}
    }));
    tr.querySelector('[data-p="valor"]').addEventListener('input',e=>{
      p.valor=truncarValorEntero(numeroDesdeTexto(e.target.value));
      invalidarResultadoTDJ();
      const celda=tr.querySelector('.tasa-pago');if(celda)celda.textContent=textoTasaPagoTDJ(p,o);
    });
    montarFechaDual(tr.querySelector(`#pago-${p.id}`).parentElement,v=>{invalidarResultadoTDJ();p.fecha=v;if(esTipoDecreto1419(p.tipo))rechazarTipo1419TDJ(p.tipo,p,tr.querySelector('[data-p="tipo"]'),o);ordenarPagosCronologicamente(o);const tasaActual=tasaParaPagoTDJ(p);const celda=tr.querySelector('.tasa-pago');if(celda)celda.textContent=textoTasaPagoTDJ(p,o);});
    tr.querySelector('[data-pdel]').addEventListener('click',()=>{invalidarResultadoTDJ();olvidarOperacionValor(o,p.id);o.pagos=o.pagos.filter(x=>x.id!==p.id);ordenarPagosCronologicamente(o);renderPagos();});
    tbody.appendChild(tr);
    configurarTabPago(tr,tbody);
  });
}

function obtenerObligacionDestino(selectId,mensaje){
  // La interfaz conserva siempre el placeholder "SELECCIONE LA OBLIGACIÓN DESTINO...".
  // Si solo existe una obligación, no es necesario que el usuario la seleccione:
  // los datos/pagos se aplican automáticamente a la obligación 1.
  if(obligaciones.length===1)return obligaciones[0];
  const id=$(selectId)?.value||"";
  if(!id)throw new Error(mensaje||"Seleccione la obligación destino antes de importar.");
  const o=obligaciones.find(x=>x.id===id);
  if(!o)throw new Error("La obligación seleccionada ya no existe.");
  return o;
}

async function importarObligacionGlobal(){
  const text=$("importarObligacionTexto")?.value.trim();if(!text)return alert("Pegue primero la información de la obligación.");
  try{
    const o=obtenerObligacionDestino("destinoImportacionObligacion","Seleccione la obligación a la que desea aplicar la importación.");
    let obj=importarDatosObligacionInteligente(text);
    if(obj.concepto)o.concepto=CONCEPTOS.find(x=>upper(x)===upper(obj.concepto))||"OTROS";if(obj.anio)o.anio=Number(obj.anio);if(obj.periodo&&Number(obj.periodo)>=1&&Number(obj.periodo)<=12)o.periodo=String(Number(obj.periodo));
    if(obj.nit&&!$("nitGlobal").value)$("nitGlobal").value=obj.nit;if(obj.razonSocial&&!$("razonGlobal").value)$("razonGlobal").value=upper(obj.razonSocial);
    if(Array.isArray(obj.cuotas)&&obj.cuotas.length)o.vencimientos=obj.cuotas.map((x,i)=>({id:uid("VTO"),numero:i+1,periodo:String(i+1),fecha:fechaISO(x.fecha)||"",impuesto:Number(x.impuesto||0)}));
    if(obj.tieneSancion)o.tieneSancion=upper(obj.tieneSancion);if(obj.valorSancion!=null){olvidarOperacionValor(o,"");o.valorSancion=Number(obj.valorSancion||0);}if(obj.fechaSancion)o.fechaSancion=fechaISO(obj.fechaSancion);
    $("resultadoImportacionObligacionTDJ").textContent=`Importación asignada a OBLIGACIÓN ${o.numero}${obj.cuotas?.length?` · ${obj.cuotas.length} cuota(s) reconocida(s)`:""}.`;$("importarObligacionTexto").value="";renderObligaciones();
  }catch(e){setStatus("LISTO","ok");alert(e.message||"No fue posible procesar la importación.");}
}

async function importarPagosGlobal(){
  const text=$("importarPagosTexto")?.value.trim();if(!text)return alert("Pegue primero los pagos.");
  try{
    const o=obtenerObligacionDestino("destinoImportacionPagos","Seleccione la obligación a la que desea aplicar los pagos importados.");
    const base=importarDatosInteligente(text);let nuevos=base.pagos||[];
    if(!nuevos.length)throw new Error("No se encontraron pagos con fecha y valor válidos.");
    for(const p of nuevos){const pos=o.pagos.length+1;o.pagos.push({id:uid("PAG"),numero:pos,recibo:p.recibo||"",fecha:fechaISO(p.fecha)||"",valor:truncarValorEntero(p.valor),tipo:upper(p.tipo||"TASA DIAN"),observacion:upper(p.observacion||""),_orden:Date.now()+o.pagos.length});}
    ordenarPagosCronologicamente(o);$("resultadoImportacionPagosTDJ").textContent=`Se agregaron ${nuevos.length} pago(s) a OBLIGACIÓN ${o.numero}.`;$("importarPagosTexto").value="";renderPagos();renderObligaciones();refrescarTasasPagos();
  }catch(e){setStatus("LISTO","ok");alert(e.message||"No fue posible procesar los pagos.");}
}

async function procesarImportacionObligacion(o,sec){
  const text=sec.querySelector('[data-import]').value.trim();if(!text)return alert("Pegue primero la información de la obligación.");
  try{
    let base=importarDatosObligacionInteligente(text);let obj=base;
    if(obj.concepto)o.concepto=CONCEPTOS.find(x=>upper(x)===upper(obj.concepto))||"OTROS";if(obj.anio)o.anio=Number(obj.anio);if(obj.periodo && Number(obj.periodo)>=1 && Number(obj.periodo)<=12)o.periodo=String(Number(obj.periodo));if(obj.nit&&!( $("nitGlobal").value))$("nitGlobal").value=obj.nit;if(obj.razonSocial&&!$("razonGlobal").value)$("razonGlobal").value=upper(obj.razonSocial);
    if(Array.isArray(obj.cuotas)&&obj.cuotas.length){o.vencimientos=obj.cuotas.map((x,i)=>({id:uid("VTO"),numero:i+1,periodo:String(i+1),fecha:fechaISO(x.fecha)||"",impuesto:Number(x.impuesto||0)}));}
    if(obj.tieneSancion)o.tieneSancion=upper(obj.tieneSancion);if(obj.valorSancion){olvidarOperacionValor(o,"");o.valorSancion=Number(obj.valorSancion);}if(obj.fechaSancion)o.fechaSancion=fechaISO(obj.fechaSancion);
    sec.querySelector('[data-import-result]').textContent=`Importación asignada a OBLIGACIÓN ${o.numero}${obj.cuotas?.length?` · ${obj.cuotas.length} cuota(s) reconocida(s)`:""}.`;
    renderObligaciones();
  }catch(e){setStatus("LISTO","ok");alert(e.message||"No fue posible procesar la importación.");}
}

async function procesarImportacionPagos(o,sec){
  const text=sec.querySelector('[data-import-pagos]').value.trim();if(!text)return alert("Pegue primero los pagos de esta obligación.");
  try{
    const base=importarDatosInteligente(text);let nuevos=base.pagos||[];
    if(!nuevos.length)throw new Error("No se encontraron pagos con fecha y valor válidos.");
    for(const p of nuevos){
      const pos=o.pagos.length+1;
      o.pagos.push({id:uid("PAG"),numero:pos,recibo:p.recibo||"",fecha:fechaISO(p.fecha)||"",valor:truncarValorEntero(p.valor),tipo:upper(p.tipo||"TASA DIAN"),observacion:upper(p.observacion||""),_orden:Date.now()+o.pagos.length});
    }
    ordenarPagosCronologicamente(o);
    sec.querySelector('[data-pagos-result]').textContent=`Se agregaron ${nuevos.length} pago(s) a OBLIGACIÓN ${o.numero}.`;
    renderPagos();renderObligaciones();
  }catch(e){setStatus("LISTO","ok");alert(e.message||"No fue posible procesar los pagos.");}
}

function renderTitulos(){
  const tabla=$("tablaTitulos");
  if(!tabla)return;
  const tbody=tabla.querySelector('tbody');
  if(!tbody)return;
  // EL ORDEN VISUAL ES EL ORDEN DE CAPTURA. LA ORDENACIÓN CRONOLÓGICA
  // SE HACE ÚNICAMENTE AL LIQUIDAR.
  titulos.forEach((t,i)=>{t.numero=i+1;});
  tbody.innerHTML="";
  titulos.forEach((t,i)=>{
    const tr=document.createElement('tr');
    tr.dataset.tituloId=t.id;
    tr.innerHTML=`<td>${i+1}</td><td><input data-t="tdj" autocomplete="off" value="${esc(t.tdj||"")}" placeholder="TDJ Nº"></td><td>${campoFecha(`tdj-${t.id}`,t.fecha)}</td><td><input data-t="valor" autocomplete="off" class="money" inputmode="numeric" value="${t.valor?dinero(t.valor):""}" placeholder="$ 0"></td><td><input data-t="observacion" autocomplete="off" value="${esc(upper(t.observacion||""))}" placeholder="OBSERVACIÓN"></td><td><button class="peligro" data-del>Eliminar</button></td>`;
    habilitarOperacionesValor(tr.querySelector('[data-t="valor"]'),{entero:true,registro:tabla,clave:t.id});
    const sincronizarCampoTitulo=el=>{
      const k=el.dataset.t;
      invalidarResultadoTDJ();
      if(k==='valor'){
        t[k]=truncarValorEntero(numeroDesdeTexto(el.value));
        if(document.activeElement!==el)el.value=t[k]?dinero(t[k]):"";
      }else{
        t[k]=upper(el.value);
        if(k==='tdj'||k==='observacion')el.value=t[k];
      }
    };
    tr.querySelectorAll('[data-t]').forEach(el=>{
      el.addEventListener('input',()=>{
        sincronizarCampoTitulo(el);
        actualizarVisibilidadTasasObligacionesTDJ();
      });
      el.addEventListener('change',()=>{
        sincronizarCampoTitulo(el);
        actualizarVisibilidadTasasObligacionesTDJ();
      });
    });
    const valorTitulo=tr.querySelector('[data-t="valor"]');
    if(valorTitulo)valorTitulo.addEventListener('blur',()=>{
      t.valor=truncarValorEntero(numeroDesdeTexto(valorTitulo.value));
      valorTitulo.value=t.valor?dinero(t.valor):"";
    });
    tr.querySelectorAll('[data-t]').forEach(el=>el.addEventListener('keydown',e=>{
      if(e.key==='Enter'){
        e.preventDefault();
        e.stopPropagation();
        if(el.dataset.t==='valor'){
          t.valor=numeroDesdeTexto(el.value);
          el.value=t.valor?dinero(t.valor):"";
        }
      }
    }));
    const fecha=tr.querySelector(`#tdj-${t.id}`);
    if(fecha)montarFechaDual(fecha.parentElement,iso=>{invalidarResultadoTDJ();t.fecha=iso;actualizarVisibilidadTasasObligacionesTDJ();});
    configurarTabTitulo(tr,tbody);
    tr.querySelector('[data-del]').addEventListener('click',()=>{
      invalidarResultadoTDJ();
      olvidarOperacionValor(tabla,t.id);
      titulos=titulos.filter(x=>x.id!==t.id);
      renderTitulos();
    });
    tbody.appendChild(tr);
  });
  actualizarVisibilidadTasasObligacionesTDJ();
}
function renumerarTitulos(){titulos.forEach((t,i)=>{t.numero=i+1;});}

function agregarObligacion(){invalidarResultadoTDJ();obligaciones.push(nuevaObligacion(obligaciones.length+1));renderObligaciones();renderPagos();}
function agregarTitulo(){invalidarResultadoTDJ();titulos.push(nuevoTitulo(titulos.length+1));renderTitulos();actualizarVisibilidadTasasObligacionesTDJ();}
function esFechaCorteTDJ(x){return Boolean(fechaISO(x?.fecha))&&Number(x?.valor||0)===0;}
function fechaCorteTDJ(o){
  const filas=[...(o?.pagos||[]),...(titulos||[])];
  if(!filas.some(esFechaCorteTDJ))return "";
  return filas.map(x=>fechaISO(x.fecha)||"").filter(Boolean).sort().at(-1)||"";
}
function pagosRealesHastaCorteTDJ(o,corte=""){return (o?.pagos||[]).filter(p=>p.fecha&&Number(p.valor)>0&&(!corte||String(p.fecha)<=String(corte))).map(p=>({...p,fecha:fechaISO(p.fecha),valor:truncarValorEntero(p.valor)})).sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))||Number(a._orden||0)-Number(b._orden||0));}
function sincronizarPagosVisiblesTDJ(){
  // La interfaz puede conservar temporalmente un valor escrito en pantalla
  // mientras el evento change aún no se dispara. Antes de CADA cálculo leemos
  // nuevamente todas las filas visibles de pagos para garantizar que el motor
  // procese todos los registros, en orden cronológico y sin datos obsoletos.
  document.querySelectorAll('.pago-obligacion-card').forEach(sec=>{
    const o=obligaciones.find(x=>x.id===sec.dataset.id);
    if(!o)return;
    const filas=[...sec.querySelectorAll('.pagos-mini tbody tr')];
    filas.forEach((tr,i)=>{
      const p=o.pagos[i];
      if(!p)return;
      const recibo=tr.querySelector('[data-p="recibo"]');
      const valor=tr.querySelector('[data-p="valor"]');
      const tipo=tr.querySelector('[data-p="tipo"]');
      const obs=tr.querySelector('[data-p="observacion"]');
      const fechaText=tr.querySelector('.fecha-campo');
      const fechaPicker=tr.querySelector('.fecha-native');
      if(recibo)p.recibo=String(recibo.value||'').trim();
      if(valor)p.valor=truncarValorEntero(numeroDesdeTexto(textoValorConfirmado(valor)));
      if(tipo)p.tipo=upper(tipo.value||p.tipo||'TASA DIAN');
      if(obs)p.observacion=upper(obs.value||'');
      const f=fechaISO(fechaText?.value||'')||fechaISO(fechaPicker?.value||'')||fechaISO(p.fecha||'');
      if(f){p.fecha=f;if(fechaPicker)fechaPicker.value=f;if(fechaText)fechaText.value=fechaVisible(f);}
      p._orden=Number(p._orden||i+1);
    });
    o.pagos=o.pagos.filter(p=>p.fecha&&(Number(p.valor)>0||esFechaCorteTDJ(p))).map(p=>({...p,fecha:fechaISO(p.fecha),valor:truncarValorEntero(p.valor||0)}));
    ordenarPagosCronologicamente(o);
  });
}

function validarConfiguracionAntesCalcularTDJ(){
  const hayTitulos=hayTitulosTDJ();
  if(!hayTitulos)return;
  const titulosValidos=[...titulos].filter(t=>String(t?.tdj||"").trim()||fechaISO(t?.fecha)||Number(t?.valor||0)>0);
  for(const t of titulosValidos){
    if(esFechaCorteTDJ(t))continue;
    if(!String(t?.tdj||"").trim()){
      const e=new Error(`TÍTULO / TDJ ${t.numero||""}: falta el número o identificador del título.`);
      e.tabTarget="titulos";e.focusTarget=`#tablaTitulos tbody tr[data-titulo-id="${CSS.escape(t.id)}"] [data-t="tdj"]`;throw e;
    }
    if(!fechaISO(t?.fecha)){
      const e=new Error(`TÍTULO / TDJ ${t.numero||""}: falta la fecha del título.`);
      e.tabTarget="titulos";e.focusTarget=`#tablaTitulos tbody tr[data-titulo-id="${CSS.escape(t.id)}"] .fecha-campo`;throw e;
    }
    if(!(Number(t?.valor)>0)){
      const e=new Error(`TÍTULO / TDJ ${t.numero||""}: falta el valor del título.`);
      e.tabTarget="titulos";e.focusTarget=`#tablaTitulos tbody tr[data-titulo-id="${CSS.escape(t.id)}"] [data-t="valor"]`;throw e;
    }
  }
  // LA VALIDACIÓN DEBE BASARSE EN EL DATO REAL IMPORTADO, NO SOLO EN
  // EL INDICADOR HISTÓRICO. ASÍ, SI EL EXCEL YA TRAE "TASA DIAN" (U OTRO
  // TRATAMIENTO), NO SE VUELVE A SOLICITAR LA SELECCIÓN.
  const sinTasa=obligaciones.find(o=>!String(o?.tipoTasa||"").trim());
  if(sinTasa){
    const e=new Error(`OBLIGACIÓN ${sinTasa.numero}: debe seleccionar el tipo de tasa que se aplicará a los títulos / TDJ antes de realizar la liquidación.`);
    e.tabTarget="datos";e.focusTarget=`#listaObligaciones .obligacion-card[data-id="${CSS.escape(sinTasa.id)}"] [data-k="tipoTasa"]`;throw e;
  }
}

function validarDatos(){
  if(!obligaciones.length){const e=new Error("Debe existir al menos una obligación.");e.focusTarget="#listaObligaciones";throw e;}
  const activas=[];
  sincronizarCapturaManualTDJ();
  sincronizarCapturaManualTDJ();
  for(const o of obligaciones){
    o.cuotaImpuestoCapturada=o.vencimientos.some(v=>v.fecha||Number(v.impuesto||0)!==0);
    o.vencimientos=o.vencimientos.filter(v=>v.fecha&&(Number(v.impuesto)>0||(o.tieneSancion==="SI"&&Number(o.valorSancion||0)>0)));
    // CONCEPTO / IMPUESTO, AÑO GRAVABLE Y PERÍODO SON DATOS NO BLOQUEANTES.
    // El motor continúa con el proceso y conserva la información disponible.
    if(o.periodo!=="" && (!/^\d+$/.test(String(o.periodo)) || Number(o.periodo)<1 || Number(o.periodo)>12))throw new Error(`OBLIGACIÓN ${o.numero}: el período debe estar entre 1 y 12.`);
    if(!o.vencimientos.length&&!motorParaObligacion(o).esSoloSancion(o)){const e=new Error(`OBLIGACIÓN ${o.numero}: registre una cuota con fecha e importe o una sanción con valor y fecha válidos.`);e.focusTarget=`#listaObligaciones .cuotas-mini .fecha-campo, #listaObligaciones .cuotas-mini [data-v="impuesto"]`;throw e;}
    if(!o.tieneSancion)o.tieneSancion="NO";
    if(o.tieneSancion==="SI"&&!Number(o.valorSancion||0)){const e=new Error(`OBLIGACIÓN ${o.numero}: indique el valor de la sanción.`);e.focusTarget=`#listaObligaciones [data-k="valorSancion"]`;throw e;}
    o.pagos=o.pagos.filter(p=>p.fecha&&(Number(p.valor)>0||esFechaCorteTDJ(p))).map(p=>({...p,fecha:fechaISO(p.fecha),valor:truncarValorEntero(p.valor||0)}));
    ordenarPagosCronologicamente(o);
    // Validación defensiva frente a pagos importados o restaurados fuera de vigencia.
    let pagosReclasificados1419=0;
    for(const p of o.pagos){
      const f=fechaISO(p.fecha||"");
      if(esTipoDecreto1419(p.tipo)&&f&&(f<"2026-09-17"||f>"2026-11-19")){
        p.tipo="TASA DIAN";
        pagosReclasificados1419++;
      }
    }
    if(pagosReclasificados1419){renderPagos();alert(`BENEFICIO NO APLICABLE AL PAGO: ${pagosReclasificados1419} pago(s) de la obligación ${o.numero} fuera del 17/09/2026 al 19/11/2026 se imputarán con TASA DIAN.`);}
    for(const [i,p] of o.pagos.entries()){
      if(!esTipoDecreto1419(p.tipo))continue;
      const errores=validarTipo1419TDJ(p.tipo,o,p);
      if(errores.length)throw new Error(`NO SE PUEDE CONTINUAR. PAGO ${i+1}, OBLIGACIÓN ${o.numero}:\n\n${errores.join("\n\n")}\n\nSeleccione TASA DIAN, sin beneficio, o corrija las fechas.`);
    }
    activas.push(o);
  }
  // SINCRONIZAR LOS TÍTULOS VISIBLES ANTES DE VALIDAR.
  // Esto evita que un valor/fecha que ya aparece en pantalla quede fuera del
  // estado interno si el usuario lo acaba de editar o si el navegador
  // disparó el cambio de forma distinta.
  const filasTitulos=[...document.querySelectorAll("#tablaTitulos tbody tr")];
  filasTitulos.forEach((tr,i)=>{
    let t=titulos.find(x=>x.id===tr.dataset.tituloId)||titulos[i];
    if(!t){
      t=nuevoTitulo(i+1);
      if(tr.dataset.tituloId)t.id=tr.dataset.tituloId;
      titulos.push(t);
    }
    const tdj=tr.querySelector('[data-t="tdj"]');
    const valor=tr.querySelector('[data-t="valor"]');
    const obs=tr.querySelector('[data-t="observacion"]');
    const fechaText=tr.querySelector('.fecha-campo');
    const fechaPicker=tr.querySelector('.fecha-native');
    if(tdj)t.tdj=upper(tdj.value||"");
    if(valor){
      const v=truncarValorEntero(numeroDesdeTexto(textoValorConfirmado(valor)));
      if(Number.isFinite(v))t.valor=v;
    }
    if(obs)t.observacion=upper(obs.value||"");
    t.tasasPorObligacion={...t.tasasPorObligacion};
    [...tr.querySelectorAll('.tdj-beneficio-visual select')].forEach((select,oi)=>{
      const o=obligaciones[oi];
      if(o)t.tasasPorObligacion[o.id]=upper(select.value||'TASA DIAN');
    });
    if(!window.__tdjTiposCanonicos203)window.__tdjTiposCanonicos203=new Map();
    for(const o of obligaciones){
      window.__tdjTiposCanonicos203.set(claveTasaTDJ(t.id,o.id),tipoTasaTDJ(t,o));
    }

    // La fecha visible es la fuente de verdad para el cálculo. En algunos
    // navegadores el input type=date puede conservar un valor parcial o
    // desactualizado cuando el usuario escribió directamente DD/MM/AAAA.
    // Intentamos primero la fecha visible y luego el picker.
    const f=fechaISO(fechaText?.value||"")||fechaISO(fechaPicker?.value||"")||fechaISO(t.fecha||"");
    if(f){
      t.fecha=f;
      if(fechaPicker)fechaPicker.value=f;
      if(fechaText)fechaText.value=fechaVisible(f);
    }
  });
  // Nunca eliminamos de la captura un título por una discrepancia transitoria
  // de fecha/valor. Los títulos incompletos se conservan y simplemente no
  // participan en la aplicación hasta tener fecha y valor válidos.
  titulos=titulos.map((t,i)=>({...t,numero:i+1,fecha:fechaISO(t.fecha)||"",valor:truncarValorEntero(t.valor||0)}));
  ordenarTitulosCronologicamente();
  // LOS TÍTULOS/TDJ SON OPCIONALES. Una liquidación puede ejecutarse
  // únicamente con la obligación, vencimientos y pagos normales.
  return activas;
}

function conceptoMotor(concepto){
  const c=upper(concepto).normalize("NFD").replace(/[\u0300-\u036f]/g,"");
  if(c.includes("RETENCION"))return "RETENCION";
  if(c.includes("IMPUESTO SOBRE LAS VENTAS")||c==="IVA")return "VENTAS";
  if(c.includes("IMPUESTO NACIONAL AL CONSUMO"))return "CONSUMO";
  return upper(concepto);
}
function datosMotor(o,pagos,fechaCorte,opciones={}){
  const fechaSancion=o.fechaSancion||o.vencimientos[0]?.fecha||"";
  return {__tdjContextoExplicito203:true,obligacionId:o.id,__tdjObligacionId:o.id,__tdjObligacionIndex:obligaciones.findIndex(x=>x.id===o.id),nit:$("nitGlobal").value.replace(/\D/g,""),razonSocial:upper($("razonGlobal").value),anio:Number(o.anio),concepto:conceptoMotor(o.concepto),periodo:o.periodo,tipoLiquidacion:upper(o.tipoLiquidacion||"PRIVADA"),fechaAutoAdmisorio:o.fechaAutoAdmisorio||"",fechaProvidenciaDefinitiva:o.fechaProvidenciaDefinitiva||"",fechaCorte:fechaCorte||hoyISO(),vencimientos:o.vencimientos,cuotaImpuestoCapturada:o.cuotaImpuestoCapturada,tieneSancion:o.tieneSancion,valorSancion:Number(o.valorSancion||0),fechaSancion,fechaPresentacionDeclaracion1419:fechaSancion,beneficioTributario:o.beneficioTributario||"NINGUNO",permitirBeneficioFueraVigencia:Boolean(opciones.permitirBeneficioFueraVigencia),pagos};
}
function motorParaObligacion(o){
  return beneficioSinCuota(o)&&upper(o?.tipoLiquidacion||"PRIVADA")==="OFICIAL" && motorOficial ? motorOficial : motor;
}
function calcularLiquidacionBaseTDJ(o){const corte=fechaCorteTDJ(o);const pagos=pagosRealesHastaCorteTDJ(o,corte);const fechaLiquidacion=corte||pagos.at(-1)?.fecha||hoyISO();return motorParaObligacion(o).calcular(datosMotor(o,pagos,fechaLiquidacion));}

function sincronizarCapturaManualTDJ(){
  document.querySelectorAll("#listaObligaciones .obligacion-card").forEach(sec=>{
    const o=obligaciones.find(x=>x.id===sec.dataset.id); if(!o)return;
    sec.querySelectorAll(".cuotas-mini tbody tr").forEach(tr=>{
      // Restaurar la fila visible si un cálculo anterior descartó una cuota de valor cero.
      // De lo contrario, escribir impuesto después de liquidar solo sanción no se procesa.
      let v=o.vencimientos.find(x=>x.id===tr.dataset.vtoId);
      if(!v){v={id:tr.dataset.vtoId,numero:o.vencimientos.length+1,periodo:o.vencimientos.length+1,fecha:"",impuesto:0};o.vencimientos.push(v);}
      const fecha=fechaISO(tr.querySelector(".fecha-campo")?.value||tr.querySelector(".fecha-native")?.value||"");
      const impuesto=numeroDesdeTexto(textoValorConfirmado(tr.querySelector('[data-v="impuesto"]')));
      const periodo=tr.querySelector('[data-v="periodo"]')?.value;
      if(fecha)v.fecha=fecha;
      v.impuesto=Number.isFinite(impuesto)?impuesto:0;
      if(periodo!=null&&String(periodo).trim())v.periodo=upper(periodo);
    });
    actualizarModoSoloSancionTDJ(sec,o);
    sec.querySelectorAll("[data-pago-id]").forEach(tr=>{
      const p=o.pagos.find(x=>x.id===tr.dataset.pagoId); if(!p)return;
      const fecha=fechaISO(tr.querySelector(".fecha-campo")?.value||tr.querySelector(".fecha-native")?.value||"");
      const valor=numeroDesdeTexto(textoValorConfirmado(tr.querySelector('[data-p="valor"]')));
      const recibo=tr.querySelector('[data-p="recibo"]')?.value;
      if(fecha)p.fecha=fecha;
      p.valor=Number.isFinite(valor)?truncarValorEntero(valor):0;
      if(recibo!=null)p.recibo=String(recibo).trim();
    });
  });
  document.querySelectorAll("#tablaTitulos tbody tr").forEach(tr=>{
    const t=titulos.find(x=>x.id===tr.dataset.tituloId); if(!t)return;
    const fecha=fechaISO(tr.querySelector(".fecha-campo")?.value||tr.querySelector(".fecha-native")?.value||"");
    const valor=numeroDesdeTexto(textoValorConfirmado(tr.querySelector('[data-t="valor"]')));
    const numero=tr.querySelector('[data-t="tdj"]')?.value;
    if(fecha)t.fecha=fecha;
    t.valor=Number.isFinite(valor)?truncarValorEntero(valor):0;
    if(numero!=null)t.tdj=String(numero).trim();
  });
}

function sincronizarTitulosVisiblesTDJ(actualizarUI=true){
  const filas=[...document.querySelectorAll("#tablaTitulos tbody tr")];
  filas.forEach((tr,i)=>{
    const id=tr.dataset.tituloId;
    let t=titulos.find(x=>x.id===id)||titulos[i];
    if(!t){
      t=nuevoTitulo(i+1);
      if(id)t.id=id;
      titulos.push(t);
    }
    const tdj=tr.querySelector('[data-t="tdj"]');
    const valor=tr.querySelector('[data-t="valor"]');
    const obs=tr.querySelector('[data-t="observacion"]');
    const fechaText=tr.querySelector('.fecha-campo');
    const fechaPicker=tr.querySelector('.fecha-native');
    if(tdj)t.tdj=upper(tdj.value||"");
    if(valor)t.valor=truncarValorEntero(numeroDesdeTexto(textoValorConfirmado(valor)));
    if(obs)t.observacion=upper(obs.value||"");
    t.tasasPorObligacion={...t.tasasPorObligacion};
    [...tr.querySelectorAll('.tdj-beneficio-visual select')].forEach((select,oi)=>{
      const o=obligaciones[oi];
      if(o)t.tasasPorObligacion[o.id]=upper(select.value||'TASA DIAN');
    });
    if(!window.__tdjTiposCanonicos203)window.__tdjTiposCanonicos203=new Map();
    for(const o of obligaciones){
      window.__tdjTiposCanonicos203.set(claveTasaTDJ(t.id,o.id),tipoTasaTDJ(t,o));
    }

    const f=fechaISO(fechaText?.value||"")||fechaISO(fechaPicker?.value||"")||fechaISO(t.fecha||"");
    if(f)t.fecha=f;
  });
  titulos=titulos.map((t,i)=>({...t,numero:i+1,fecha:fechaISO(t.fecha)||"",valor:truncarValorEntero(t.valor||0)}));
  ordenarTitulosCronologicamente();
  if(actualizarUI)refrescarTasasObligacionesTDJ();
}

function validarFechasTitulosDecreto1419TDJ(){
  // LEGADO: la tasa ya no pertenece al TDJ. La elegibilidad se valida por
  // cada combinación OBLIGACIÓN + TDJ durante la aplicación, sin bloquear el cálculo.
  return [];
}
function observacionesBeneficio1419ComoLista(valor){
  if(Array.isArray(valor))return valor.map(x=>String(x??"").trim()).filter(Boolean);
  if(typeof valor==="string"&&valor.trim())return [valor.trim()];
  return [];
}

// Corrección exclusiva del motor instanciado en TDJ. El beneficio del artículo 9
// reduce la sanción ANTES de calcular proporción: usar el saldo reducido real
// (no la sanción nominal antigua) cuando el TDJ antecede a fecha de sanción.
function ajustarBaseProporcionalTDJ208(instancia){
  if(!instancia || instancia.__tdjBaseSancion208)return;
  const original=instancia.aplicarProporcionalidad;
  instancia.aplicarProporcionalidad=function(valor,deuda){
    const ctx=this._tdjSancionContext;
    const pago=ctx?.proporcionalidadPagos?.[ctx.proporcionalidadIndex||0];
    const art9=String(pago?.tipo||"").toUpperCase().includes("ART. 9 DECRETO 1419");
    const esTitulo=Boolean(pago?.esTDJ||String(pago?.tdj||"").trim());
    const esPrivada=String(ctx?.datos?.tipoLiquidacion||"").toUpperCase()==="PRIVADA";
    const sinSancionHabilitada=Number(deuda?.sancion||0)<=0;
    if(!this._art9Prepass&&ctx&&esPrivada&&sinSancionHabilitada
       &&((esTitulo&&art9&&Number(ctx.sancionSaldoInicial||0)>0)
         ||ctx.sancionTDJEfectiva208!=null)){
      const previo=Number(ctx.sancionSaldoInicial||0);
      if(ctx.sancionTDJEfectiva208==null){
        // El redondeo a miles y la mínima se calculan igual que en el motor.
        const minima=Math.max(0,Number(this.sancionMinima(this.anioSancionParaMinima(ctx.datos,true))||0));
        ctx.sancionTDJEfectiva208=Math.min(previo,Math.max(Math.round(previo*0.15/1000)*1000,minima));
      }
      ctx.sancionSaldoInicial=ctx.sancionTDJEfectiva208;
      try{
        const r=original.call(this,valor,deuda);
        const abonado=Math.max(0,Number(r?.sancion||0));
        ctx.sancionTDJEfectiva208=Math.max(0,ctx.sancionTDJEfectiva208-abonado);
        ctx.sancionSaldoInicial=Math.max(0,previo-abonado);
        return r;
      }finally{ctx.sancionSaldoInicial=Math.max(0,Number(ctx.sancionSaldoInicial||0));}
    }
    return original.call(this,valor,deuda);
  };
  instancia.__tdjBaseSancion208=true;
}

function aplicarTitulos(observacionesBeneficio1419=[]){
  try{
    // Los listeners de botones no deben pasar el MouseEvent como parámetro.
    // Normalizamos también entradas antiguas/string para que PDF y Excel siempre
    // reciban una lista de observaciones.
    observacionesBeneficio1419=observacionesBeneficio1419ComoLista(observacionesBeneficio1419);
    // Cada clic es un cálculo nuevo. Primero se toma exactamente lo que está
    // visible en PAGOS y TÍTULOS; luego se elimina cualquier resultado previo
    // y finalmente se ejecuta nuevamente toda la secuencia cronológica.
    sincronizarPagosVisiblesTDJ();
    sincronizarTitulosVisiblesTDJ();
    sincronizarCapturaManualTDJ();
    // La elegibilidad de la tasa seleccionada en cada obligación se informa,
    // pero NO bloquea la liquidación ni cambia automáticamente la selección del funcionario.
    validarConfiguracionAntesCalcularTDJ();
    validarDatos();
    if(!motor)throw new Error("El motor de liquidación todavía no está listo.");
    const pagos688=obligaciones.flatMap(o=>(o.pagos||[]).filter(p=>Number(p.valor||0)>0&&String(p.tipo||"TASA DIAN").trim().toUpperCase()==="TASA DIAN"&&fechaISO(p.fecha)>="2020-05-22"&&fechaISO(p.fecha)<="2020-11-30").map(p=>`OBLIGACIÓN ${o.numero}: ${fechaVisible(p.fecha)}`));
    if(pagos688.length)alert("APLICACIÓN AUTOMÁTICA — DECRETO 688 DE 2020, ARTÍCULO 1\n\n"+pagos688.join("\n")+"\n\nLas fechas indicadas se liquidarán con el interés bancario corriente de consumo y ordinario certificado por la Superintendencia Financiera para el mes de cada pago (22/05/2020 al 30/11/2020). Las tasas moratorias históricas no cambian.\n\nPulse ACEPTAR para continuar.");
    const avisos48=obligaciones.flatMap(o=>[
      ...(o.pagos||[]).map(p=>({o,p,tipo:p.tipo||"TASA DIAN"})),
      ...titulos.map(t=>({o,p:t,tipo:tipoTasaTDJ(t,o)}))
    ].filter(x=>Number(x.p?.valor)>0).map(x=>({...x,especial:motor.tasaEspecial(x.tipo,x.p.fecha,{vencimientos:o.vencimientos,valorPago:x.p.valor})}))
      .filter(x=>x.especial?.aplicacionAutomaticaArt48));
    if(avisos48.length)alert("APLICACIÓN AUTOMÁTICA — LEY 2155 DE 2021, ARTÍCULO 48, PARÁGRAFO 2\n\n"+
      [...new Set(avisos48.map(x=>"OBLIGACIÓN "+x.o.numero+" / "+fechaVisible(x.p.fecha)+": "+(x.especial.porCuota?"TASA IBC SEGÚN CUOTA":(x.especial.tasa*100).toFixed(2)+"% EA")))].join("\n")+
      "\n\nIBC certificado para pagos y títulos del 14/09/2021 al 31/03/2022, únicamente en vencimientos exigibles al 30/06/2021. Verifique mérito ejecutivo y demás requisitos de favorabilidad del expediente.\n\nPulse ACEPTAR para continuar.");
    // Invalidar siempre la liquidación anterior, aun si no se detectó un evento change.
    resultado=null;
    resultadoDesactualizado=true;
    ajustarBaseProporcionalTDJ208(motor);
    ajustarBaseProporcionalTDJ208(motorOficial);

    // PRIMERO: liquidación normal de cada obligación, exactamente con los
    // pagos registrados para esa obligación. Esta liquidación queda guardada
    // como soporte base para PDF y Excel.
    const liquidacionesBase=new Map();
    for(const o of obligaciones){
      liquidacionesBase.set(o.id,calcularLiquidacionBaseTDJ(o));
    }

    // La secuencia de aplicación de TDJ respeta el orden de las obligaciones
    // que el usuario registró: OBLIGACIÓN 1, luego 2, luego 3, etc.
    // Los títulos, en cambio, siempre se procesan por fecha.
    const obligacionesOrden=[...obligaciones].sort((a,b)=>Number(a.numero||0)-Number(b.numero||0));
    const titulosOrden=[...titulos]
      .filter(t=>fechaISO(t.fecha)&&Number(t.valor)>0)
      .sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))||Number(a.numero)-Number(b.numero));
    const aplicaciones=obligaciones.map(o=>({obligacionId:o.id,items:[]}));
    const prevTitlePayments=new Map(obligaciones.map(o=>[o.id,[]]));
    const resumenTitulos=[];

    // SEGUNDO: cada TDJ se comporta como un pago adicional, pero en ambos
    // sentidos: un título puede cubrir varias obligaciones y, a la inversa,
    // varias títulos pueden cubrir una misma obligación.
    //
    // Cuando un título no alcanza a cubrir la obligación actual, el siguiente
    // título vuelve a liquidar esa obligación a SU PROPIA FECHA. De esta forma
    // el motor recalcula intereses, sanción/actualización y saldo exactamente
    // hasta la fecha del nuevo título antes de imputarlo.
    //
    // Cuando un título excede la obligación, solamente el remanente continúa
    // hacia la obligación siguiente.
    for(const t of titulosOrden){
      let disponible=Number(t.valor||0);
      const traz=[];

      for(const o of obligacionesOrden){
        if(disponible<=0)break;

        const corteObligacion=fechaCorteTDJ(o);
        // v16.33.198: una fecha de corte es informativa para proyecciones; un TDJ real es un movimiento efectivo y debe poder continuar hacia la obligación pendiente para consumir el remanente antes de endosar.
        if(corteObligacion&&t.fecha>corteObligacion&&!String(t.tdj||"").trim())continue;
        const pagosBase=pagosRealesHastaCorteTDJ(o,corteObligacion)
          .filter(p=>p.fecha<=t.fecha)
          .sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))||Number(a.numero||0)-Number(b.numero||0))
          .map(p=>({...p,ordenInterno:0}));

        // Incluye únicamente los títulos anteriores que ya fueron imputados
        // a esta misma obligación. Así, si hacen falta 2, 3 o 4 títulos, cada
        // nuevo título se convierte en un nuevo pago fechado en su propia fecha.
        const anteriores=prevTitlePayments.get(o.id)||[];
        const tipoTasaObligacion=tipoTasaTDJ(t,o);
        const pagoActual={
          id:uid("APTDJ"),numero:999999,fecha:t.fecha,valor:truncarValorEntero(disponible),
          tipo:tipoTasaObligacion,observacion:upper(t.observacion||""),
          tdj:t.tdj||`TDJ ${t.numero}`,tituloId:t.id,esTDJ:true,ordenInterno:1,
          tipoTasaObligacion
        };
        const motorActual=motorParaObligacion(o);
        const todos=[...pagosBase,...anteriores,pagoActual];
        todos.sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))||Number(a.ordenInterno||0)-Number(b.ordenInterno||0)||Number(a.numero||0)-Number(b.numero||0));

        // PRIORIDAD DE PAGOS NORMALES: si existen pagos del contribuyente
        // posteriores a este TDJ, determinamos primero cuánto del título es
        // realmente imputable sin convertir esos pagos en excedente. Para este
        // ajuste se permite mirar hacia adelante; la liquidación definitiva
        // del TDJ continúa usando la fecha real del título.
        const pagosParaAjuste=ordenarMovimientosCronologicos([
          ...o.pagos.map((p,i)=>({...p,ordenInterno:Number(p.ordenInterno??i)})),
          ...anteriores,
          pagoActual
        ]);
        const fechaCorteAjuste=pagosParaAjuste.map(p=>fechaISO(p.fecha)||"").filter(Boolean).sort().at(-1)||t.fecha;
        const datosAjuste=datosMotor(o,pagosParaAjuste,fechaCorteAjuste,{permitirBeneficioFueraVigencia:true});
        const datosAjustados=ajustarTDJParaPagosPosteriores(motorActual||motor,datosAjuste,{soloTDJId:pagoActual.id});
        const pagoAjustado=datosAjustados.pagos?.find(p=>String(p.id)===String(pagoActual.id));
        if(pagoAjustado)pagoActual.valor=truncarValorEntero(pagoAjustado.valor);
        // Un título excluido conserva su nominal para otra obligación/endoso.
        // No buscar un detalle histórico que pueda pertenecer a otro título.
        if(Number(pagoActual.valor)<=0)continue;
        const todosAjustados=[...pagosBase,...anteriores,pagoActual];
        todosAjustados.sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))||Number(a.ordenInterno||0)-Number(b.ordenInterno||0)||Number(a.numero||0)-Number(b.numero||0));

        const elegibilidadTasaTitulo=[...(esTipoDecreto1419(tipoTasaObligacion)
          ?validarTipo1419TDJ(tipoTasaObligacion,o,t,{esTitulo:true}) : []),
          ...erroresBeneficioSoloSancion(o,pagoActual)];
        if(beneficioSinCuota(o)&&elegibilidadTasaTitulo.length)throw new Error(elegibilidadTasaTitulo.join(" "));
        if(elegibilidadTasaTitulo.length){
          const aviso=`OBLIGACIÓN ${o.numero} — ${tipoTasaObligacion}: NO CUMPLE OTRAS CONDICIONES PARA EL TDJ ${t.tdj||t.numero} (${fechaVisible(t.fecha)}). ${elegibilidadTasaTitulo.join(" ")} Verifique los requisitos de la obligación.`;
          observacionesBeneficio1419.push(aviso);
        }
        const esTDJMinimoActual=Number.isInteger(Number(pagoActual.valor)) && Number(pagoActual.valor)>0 && Number(pagoActual.valor)<=1000;
        // Misma bandera para toda la trazabilidad del título actual. Debe
        // declararse antes de construir el soporte; usarla después de su
        // primera referencia provoca ReferenceError por la zona temporal
        // muerta (TDZ) de const.
        const esTDJMinimoRegistro=esTDJMinimoActual;
        // Para los TDJ <= $1.000 necesitamos una fotografía independiente de
        // la obligación JUSTO ANTES de aplicar el título. Esto es soporte de
        // auditoría: no cambia la aplicación matemática; evita que el detalle
        // PDF/Excel herede un saldo ya consumido o redondeado de otra ruta.
        let estadoAntesTDJ=null;
        if(esTDJMinimoActual){
          const pagosSinActual=todos.filter(p=>p.id!==pagoActual.id);
          estadoAntesTDJ=motorActual.calcular(datosMotor(o,pagosSinActual,t.fecha));
        }

        // La fecha de corte es la fecha del TDJ actual. Por tanto, cuando
        // llega el TDJ 2/3/4, los intereses se calculan hasta esa nueva fecha.
        const r=motorActual.calcular(datosMotor(o,todosAjustados,t.fecha,{permitirBeneficioFueraVigencia:true}));
        // Las restricciones temporales de beneficios se informan, pero no
        // cambian la tasa elegida ni bloquean la liquidación del TDJ.
        (r.advertencias||[]).filter(x=>/vigencia|beneficio|fecha de sanción|fecha de pago/i.test(String(x))).forEach(x=>{
          const aviso=`OBLIGACIÓN ${o.numero} — ${tipoTasaObligacion}: ${String(x)} La liquidación conserva la selección del funcionario.`;
          if(!observacionesBeneficio1419.includes(aviso))observacionesBeneficio1419.push(aviso);
        });
        // Buscar explícitamente el detalle generado por ESTE TDJ. No debemos
        // depender de que sea simplemente el último elemento del arreglo: si
        // existen pagos con la misma fecha, el orden interno del motor puede
        // dejar otro registro al final.
        const ultimo=r.detalle?.find(d=>d?.pago?.id===pagoActual.id);
        if(!ultimo)continue;

        // EL TDJ ES UN PAGO MÁS, pero conserva una excepción específica:
        // cuando el título es <= $1.000, el motor prioriza INTERESES y,
        // agotados los intereses, IMPUESTO; los pagos normales no usan esta regla.
        // Para TDJ > $1.000 se mantiene la proporcionalidad ordinaria del motor.
        // La distribución económica siempre proviene del motor; aquí no se
        // reconstruye ni se duplica la imputación.
        const aplicado=Math.min(
          Math.max(0,disponible),
          Math.max(0,Number(ultimo?.aplicado?.total||0))
        );

        // v16.33.201: una obligación debe agotarse antes de que el remanente
        // del TDJ pueda avanzar a la siguiente. Se conserva la excepción de
        // pagos normales protegidos: si esos pagos ya cubren la obligación,
        // el remanente sí puede continuar.
        const saldoObligacionActual=Math.max(0,Number(ultimo?.saldo?.total??r.total??0));
        let obligacionCubiertaPorPagosProtegidos=false;
        try{
          const estadoConPagosProtegidos=motorActual.calcular(datosAjustados);
          obligacionCubiertaPorPagosProtegidos=Number(estadoConPagosProtegidos?.total||0)<=1000;
        }catch{}
        const detenerEnObligacion=saldoObligacionActual>0.5 && !obligacionCubiertaPorPagosProtegidos;

        // Si esta obligación ya está totalmente cubierta (o el título todavía
        // no puede imputarse a ella), no generamos una fila ficticia. El título
        // continúa buscando la siguiente obligación y, si no encuentra deuda
        // imputable, conserva íntegramente su valor para endoso.
        if(aplicado<=0){
          // v16.33.157: un TDJ que no puede aplicarse a esta obligación
          // continúa con la siguiente. No se conserva el título bloqueado por
          // una fotografía intermedia del saldo.

          continue;
        }

        const excedente=Math.max(0,disponible-aplicado);

        // TRAZABILIDAD POR VENCIMIENTO: el motor ya calcula la imputación
        // económica correcta. Aquí NO se recalcula impuesto, intereses ni
        // sanción. Únicamente se protege la ubicación visual de la sanción
        // para que un vencimiento que ya estaba totalmente cancelado antes
        // del TDJ no vuelva a recibir una sanción en el PDF.
        //
        // Regla cerrada:
        // 1) Si el vencimiento todavía tiene impuesto o intereses pendientes
        //    a la fecha del TDJ, puede recibir la sanción proporcional de ese
        //    mismo pago.
        // 2) Si un vencimiento está completamente cancelado antes del TDJ,
        //    nunca se le asigna nuevamente sanción solo porque recibió sanción
        //    en un pago anterior.
        // 3) Si no queda impuesto/interés en ningún vencimiento y únicamente
        //    subsiste sanción, se conserva la ubicación que entrega el motor;
        //    esto permite el caso válido de sanción pendiente sin capital.
        const aplicacionesTDJ=[...(ultimo?.aplicacionesVto||[])].map(a=>({...a}));
        const idsVtosConDeudaActual=new Set(
          (ultimo?.interesesPorCuota||[])
            .filter(v=>Number(v.capitalBase||0)>0 || Number(v.interes||0)>0)
            .map(v=>v.vto)
        );
        const sancionAplicar=Math.max(0,Number(ultimo?.aplicado?.sancion||0));

        if(sancionAplicar>0 && idsVtosConDeudaActual.size){
          let sancionFueraDeVtoPendiente=0;
          aplicacionesTDJ.forEach(a=>{
            if(Number(a.aplicadoSancion||0)>0 && !idsVtosConDeudaActual.has(a.id)){
              sancionFueraDeVtoPendiente+=Number(a.aplicadoSancion||0);
              a.aplicadoSancion=0;
            }
          });

          if(sancionFueraDeVtoPendiente>0){
            const targetId=[...(idsVtosConDeudaActual)].find(id=>
              (ultimo?.interesesPorCuota||[]).some(v=>v.vto===id)
            );
            if(targetId){
              const filaSancion=aplicacionesTDJ.find(a=>a.id===targetId);
              if(filaSancion) filaSancion.aplicadoSancion=Number(filaSancion.aplicadoSancion||0)+sancionFueraDeVtoPendiente;
              else aplicacionesTDJ.push({id:targetId,aplicado:0,aplicadoIntereses:0,aplicadoSancion:sancionFueraDeVtoPendiente,saldo:0});
            }
          }
        }

        const aplicacionesVtoSoporte=esTDJMinimoRegistro && estadoAntesTDJ
          ? aplicacionesTDJ.map(v=>({
              ...v,
              saldo:Number(estadoAntesTDJ.vencimientos?.find(z=>z.id===v.id)?.saldo ?? v.saldo ?? 0)
            }))
          : aplicacionesTDJ;

        const detalleAplicacionTDJ={
          ...ultimo,
          // Para TDJ mínimos, la deuda previa documentada debe corresponder
          // al estado real inmediatamente anterior al título. El cálculo de
          // aplicación sigue siendo el del motor; solo reforzamos la
          // trazabilidad que se imprime en PDF/Excel.
          deudaAntes:esTDJMinimoRegistro && estadoAntesTDJ ? {
            impuesto:Number(estadoAntesTDJ.impuesto||0),
            intereses:Number(estadoAntesTDJ.intereses||0),
            sancion:Number(estadoAntesTDJ.sancion||0)
          } : ultimo.deudaAntes,
          saldo:{
            impuesto:Number(ultimo?.saldo?.impuesto??r.impuesto??0),
            intereses:Number(ultimo?.saldo?.intereses??r.intereses??0),
            sancion:Number(ultimo?.saldo?.sancion??r.sancion??0),
            total:Number(ultimo?.saldo?.total??r.total??0)
          },
          aplicacionesVto:aplicacionesVtoSoporte
        };

        const saldoDespues=Number(ultimo?.saldo?.total??r.total??0);
        const fila={
          tituloId:t.id,titulo:t.tdj||`TDJ ${t.numero}`,fecha:t.fecha,
          obligacionId:o.id,obligacionNumero:o.numero,
          obligacion:`${upper(o.concepto)} ${o.anio}${o.periodo?` · P${o.periodo}`:""}`,
          valorAntes:disponible,valorCalculoMotorTDJ:Number(pagoActual.valor),aplicado,saldoTitulo:excedente,saldoObligacion:saldoDespues,
          aplicadoImpuesto:Number(ultimo?.aplicado?.impuesto||0),
          aplicadoIntereses:Number(ultimo?.aplicado?.intereses||0),
          aplicadoSancion:sancionAplicar,
          interesesGenerados:Number(ultimo?.interesLiquidado||0),
          pagoId:pagoActual.id,
          esTDJMinimo:esTDJMinimoRegistro,
          soportePDFObligatorio:esTDJMinimoRegistro,
          detalleMotor:r,detalleAplicacion:detalleAplicacionTDJ,tipoTasaObligacion,elegibilidadTasaTitulo,
          deudaAntesSoporte:esTDJMinimoRegistro && estadoAntesTDJ ? {
            impuesto:Number(estadoAntesTDJ.impuesto||0),
            intereses:Number(estadoAntesTDJ.intereses||0),
            sancion:Number(estadoAntesTDJ.sancion||0),
            total:Number(estadoAntesTDJ.total||0)
          } : null,
          saldoDespuesSoporte:{
            impuesto:Number(ultimo?.saldo?.impuesto??r.impuesto??0),
            intereses:Number(ultimo?.saldo?.intereses??r.intereses??0),
            sancion:Number(ultimo?.saldo?.sancion??r.sancion??0),
            total:Number(ultimo?.saldo?.total??r.total??0)
          }
        };

        // Registramos el paso incluso cuando el TDJ no alcanza: queda visible
        // el saldo pendiente que deberá atender el siguiente título.
        aplicaciones.find(x=>x.obligacionId===o.id).items.push(fila);
        traz.push(fila);
        disponible=excedente;

        // v16.33.157: el remanente del título y los títulos posteriores
        // deben continuar con la siguiente obligación. La validación final
        // de endoso solo debe recibir remanentes realmente no imputables.


        if(aplicado>0){
          // El siguiente título verá este pago como antecedente y calculará
          // nuevamente la deuda a su propia fecha.
          prevTitlePayments.get(o.id).push({...pagoActual,valor:Number(pagoActual.valor)});
        }
        if(detenerEnObligacion)break;
      }

      // Si después de recorrer las obligaciones todavía queda saldo, este
      // título conserva ese saldo como excedente para endoso.
      resumenTitulos.push({titulo:t,trazabilidad:traz,excedente:disponible});
    }

    // CIERRE FINAL: el saldo de una obligación NO puede tomarse del último TDJ
    // si existen pagos normales posteriores. El último detalle TDJ representa
    // el saldo justo después de ese título, no el saldo final de la obligación.
    // Recalculamos la obligación completa en orden cronológico con TODOS los
    // pagos normales y todos los TDJ efectivamente aplicados.
    const resumenObligaciones=obligaciones.map(o=>{
      const apps=aplicaciones.find(x=>x.obligacionId===o.id)?.items||[];
      const base=liquidacionesBase.get(o.id);
      const corteObligacion=fechaCorteTDJ(o);
      const movimientosFinales=[
        ...pagosRealesHastaCorteTDJ(o,corteObligacion).map((p,i)=>({...p,ordenInterno:Number(p.ordenInterno??i)})),
        ...apps.map((x,i)=>({
          id:x.pagoId||uid("APTDJFINAL"),
          numero:999999,
          fecha:x.fecha,
          valor:Math.max(0,Number(x.valorCalculoMotorTDJ??x.aplicado??0)),
          tipo:x.tipoTasaObligacion||upper(o.tipoTasa||"TASA DIAN"),
          observacion:upper(x.titulo||""),
          tdj:x.titulo||("TDJ "+(i+1)),
          esTDJ:true,
          ordenInterno:100000+i,
          tipoTasaObligacion:x.tipoTasaObligacion||upper(o.tipoTasa||"TASA DIAN")
        })).filter(p=>p.fecha&&Number(p.valor)>0)
      ];
      const fechaCorteFinal=corteObligacion||movimientosFinales.map(p=>fechaISO(p.fecha)||"").filter(Boolean).sort().at(-1)||hoyISO();
      let estadoFinal=null;
      try{
        const motorFinal=motorParaObligacion(o)||motor;
        estadoFinal=motorFinal?.calcular(
          datosMotor(o,[...movimientosFinales,...(o.pagos||[]).filter(esConsultaBeneficio)],fechaCorteFinal,{permitirBeneficioFueraVigencia:true})
        );
      }catch(e){
        if((o.pagos||[]).some(esConsultaBeneficio))throw e;
        estadoFinal=null;
      }
      const totalPagos=(o.pagos||[]).reduce((a,p)=>a+Number(p.valor||0),0);
      const totalTDJ=apps.reduce((a,x)=>a+Number(x.aplicado||0),0);
      const saldo=Number(estadoFinal?.total ?? base?.total ?? 0);
      const estadoSaldoFinal=estadoFinal||base||{};
      // SALDO FINAL OBLIGACIONES TDJ: únicamente IMPUESTO + SANCIÓN.
      // Los INTERESES no forman parte de este indicador porque se determinan
      // en la fecha efectiva del pago/aplicación del título.
      const saldoFinalObligaciones=
        Math.max(0,Number(estadoSaldoFinal.impuesto||0)) +
        Math.max(0,Number(estadoSaldoFinal.sancion||0));
      return {
        obligacion:o,totalPagos,totalTDJ,saldo,saldoFinalObligaciones,
        ultima:apps.at(-1)||null,aplicaciones:apps,
        liquidacionBase:base,
        estadoFinal,
        // Soporte cronológico final: el motor vuelve a procesar la obligación
        // con TODOS los movimientos en su fecha real. Esto es la fuente del
        // detalle de PDF para evitar mostrar un pago normal sobre una deuda
        // anterior al TDJ que ya había sido aplicado.
        detalleCronologicoFinal:Array.isArray(estadoFinal?.detalle)?estadoFinal.detalle:[]
      };
    });
    let saldoPendienteObligaciones=resumenObligaciones.reduce((a,x)=>a+Math.max(0,Number(x.saldo||0)),0);
    // SALDO PARA SOPORTE PDF: conservar el saldo real de la obligación
    // antes del cierre técnico con el remanente TDJ. El módulo RIAN utiliza
    // directamente su saldo final de obligación para el soporte; en TDJ el
    // cierre controlado puede llevar internamente x.saldo a cero, pero ese
    // ajuste no debe ocultar en el PDF la deuda que seguía pendiente.
    let saldoObligacionesPDF=resumenObligaciones.reduce((a,x)=>
      a+Math.max(0,Number(x.saldoFinalObligaciones||0)),0);
    const remanenteTitulos=resumenTitulos.reduce((a,x)=>a+Math.max(0,Number(x.excedente||0)),0);

    // CIERRE CONTROLADO POR REDONDEO: si queda un saldo positivo de hasta
    // $1.000 y existe remanente real de un TDJ, se utiliza ese remanente para
    // cerrar la diferencia. No se modifica el valor nominal ni el motor.
    const TOLERANCIA_CIERRE_REMANENTE_TDJ=1000;
    let ajusteCierreRemanente=0;
    const ajustesCierreRemanente=[];
    if(saldoPendienteObligaciones>0 && saldoPendienteObligaciones<=TOLERANCIA_CIERRE_REMANENTE_TDJ && remanenteTitulos>0){
      let pendienteCierre=saldoPendienteObligaciones;
      for(const x of resumenObligaciones){
        if(pendienteCierre<=0)break;
        const saldoObligacion=Math.max(0,Number(x.saldo||0));
        if(saldoObligacion<=0)continue;
        let aplicadoCierre=Math.min(saldoObligacion,pendienteCierre);
        let tituloDestino=null;
        for(let ti=resumenTitulos.length-1;ti>=0&&!tituloDestino;ti--){
          const rt=resumenTitulos[ti];
          if(Number(rt.excedente||0)<=0)continue;
          const vinculado=(rt.trazabilidad||[]).some(a=>a.obligacionId===x.obligacion.id);
          if(vinculado||!tituloDestino)tituloDestino=rt;
        }
        if(!tituloDestino)continue;
        aplicadoCierre=Math.min(aplicadoCierre,Math.max(0,Number(tituloDestino.excedente||0)));
        if(aplicadoCierre<=0)continue;
        const estadoFinal=x.estadoFinal||{};
        const componente=Number(estadoFinal.intereses||0)>0?"INTERESES":(Number(estadoFinal.sancion||0)>0?"SANCIÓN":"IMPUESTO");
        const anteriorSaldo=Number(x.saldo||0);
        x.saldo=Math.max(0,anteriorSaldo-aplicadoCierre);
        x.saldoFinalObligaciones=Math.min(Number(x.saldoFinalObligaciones||0),x.saldo);
        x.ajusteCierreRemanente=Number(x.ajusteCierreRemanente||0)+aplicadoCierre;
        tituloDestino.excedente=Math.max(0,Number(tituloDestino.excedente||0)-aplicadoCierre);
        tituloDestino.ajusteCierreRemanente=Number(tituloDestino.ajusteCierreRemanente||0)+aplicadoCierre;
        ajusteCierreRemanente+=aplicadoCierre;
        pendienteCierre-=aplicadoCierre;
        ajustesCierreRemanente.push({
          obligacionId:x.obligacion.id,
          obligacion:`${upper(x.obligacion.concepto)} ${x.obligacion.anio}${x.obligacion.periodo?` · P${x.obligacion.periodo}`:""}`,
          tituloId:tituloDestino.titulo?.id||"",
          titulo:tituloDestino.titulo?.tdj||`TDJ ${tituloDestino.titulo?.numero||""}`,
          fecha:tituloDestino.titulo?.fecha||"",
          valor:aplicadoCierre,
          componente,
          saldoAntes:anteriorSaldo,
          saldoDespues:Math.max(0,anteriorSaldo-aplicadoCierre)
        });
      }
      saldoPendienteObligaciones=resumenObligaciones.reduce((a,x)=>a+Math.max(0,Number(x.saldo||0)),0);
      saldoObligacionesPDF=resumenObligaciones.reduce((a,x)=>a+Math.max(0,Number(x.saldoFinalObligaciones||0)),0);
    }

    const hayBeneficio1419=obligaciones.some(o=>esTipoDecreto1419(o.tipoTasa))
      ||obligaciones.some(o=>(o.pagos||[]).some(p=>esTipoDecreto1419(p.tipo)));
    if(hayBeneficio1419&&saldoPendienteObligaciones>1){
      const articulos=[...new Set([
        ...obligaciones.map(o=>o.tipoTasa),
        ...obligaciones.flatMap(o=>(o.pagos||[]).map(p=>p.tipo))
      ].filter(esTipoDecreto1419).map(tipo=>String(tipo).match(/ART\.\s*\d+/i)?.[0]?.toUpperCase()).filter(Boolean))].join(" / ");
      const observacion=`Los pagos y/o títulos no cubrieron el total de la obligación para completar el beneficio del Decreto 1419${articulos?` (${articulos})`:""}. Faltó ${dinero(saldoPendienteObligaciones)}. La liquidación conserva el tipo de tasa/beneficio seleccionado por el funcionario y aplica los pagos y títulos; la trazabilidad detalla su distribución entre impuesto, intereses y sanción, así como el saldo pendiente.`;
      observacionesBeneficio1419=[...observacionesBeneficio1419,observacion];
    }

    // REGLA FUNDAMENTAL DE ENDOSO: un título solo puede quedar para endoso
    // cuando TODAS las obligaciones están completamente canceladas.
    // Si todavía existe deuda, ningún remanente del título puede convertirse
    // en endoso. Esto protege especialmente los TDJ <= $1.000, que deben pasar
    // por la regla especial de imputación exclusiva a intereses.
    if(saldoPendienteObligaciones>0 && remanenteTitulos>ajusteCierreRemanente){
      throw new Error(`INCONSISTENCIA TDJ: NO ES POSIBLE GENERAR ENDOSO MIENTRAS EXISTE SALDO DE OBLIGACIONES (${dinero(saldoPendienteObligaciones)}). EL REMANENTE DISPONIBLE DEBE SER IMPUTADO SEGÚN LAS REGLAS DE PAGO.`);
    }
    const endoso=Math.max(0,remanenteTitulos-ajusteCierreRemanente);

    // INVARIANTE: título nominal = aplicado final + endoso.
    const totalTitulos=titulos.filter(t=>fechaISO(t.fecha)&&Number(t.valor)>0).reduce((a,t)=>a+Math.max(0,Number(t.valor||0)),0);
    const totalAplicadoBase=resumenTitulos.reduce((a,x)=>a+x.trazabilidad.reduce((z,y)=>z+Math.max(0,Number(y.aplicado||0)),0),0);
    const totalAplicado=totalAplicadoBase+ajusteCierreRemanente;
    const diferenciaCierre=Math.round((totalTitulos-totalAplicado-endoso)*100)/100;
    if(Math.abs(diferenciaCierre)>1){
      throw new Error(`INCONSISTENCIA DE CIERRE TDJ: TÍTULOS ${dinero(totalTitulos)}, APLICADO ${dinero(totalAplicado)}, ENDOSO ${dinero(endoso)}.`);
    }
    if(resumenObligaciones.some(x=>Number(x.saldo||0)<-1)){
      throw new Error("INCONSISTENCIA TDJ: una obligación quedó con saldo negativo.");
    }

    resultado={resumenObligaciones,resumenTitulos,endoso,totalAplicadoFinal:totalAplicado,ajusteCierreRemanente,ajustesCierreRemanente,saldoObligacionesPDF,fechaCalculo:hoyISO(),observacionesBeneficio1419};
    resultadoDesactualizado=false;
    pintarResultado(resultado);
    renderPagos();
    activarTab("titulos");
    setTimeout(()=>document.getElementById("resultadoTDJ")?.scrollIntoView({behavior:"smooth",block:"start"}),50);
  }catch(e){
    resultado=null;resultadoDesactualizado=true;$("resultadoTDJ").hidden=true;
    console.error(e);
    alert(e.message||"No fue posible realizar la aplicación de títulos.");enfocarCampoErrorTDJ(e.focusTarget,e.tabTarget);
  }
}

function bloqueSoloSancionTDJ(x){
  if(!esSoloSancionSinPagosTDJ(x))return "";
  const o=x.obligacion,r=x.estadoFinal||x.liquidacionBase;
  const d={...datosPDFTDJ(o),fechaCorte:r.fechaCorte};
  return `<div class="pdf-sancion-dian">${crearRenderSancionTDJ({escPdf,dinero,fechaVisible,hoyISO,dvNIT:calcularDvNITTDJ,tasaPdfArt45})(d,r)}</div>`;
}
function pintarSoporteSancionTDJ(resultado){
  const box=$("resultadoTDJ");if(!box)return;
  let panel=$("soporteSancionDianTDJ");
  if(!panel){panel=document.createElement("div");panel.id="soporteSancionDianTDJ";box.prepend(panel);}
  const html=(resultado.resumenObligaciones||[]).map(bloqueSoloSancionTDJ).join("");
  panel.hidden=!html;
  panel.innerHTML=html?`<style>${estilosSancionTDJ()}</style>${html}`:"";
}

function pintarResultado(r){
  const box=$("resultadoTDJ");if(!box)return;box.hidden=false;box.style.display="";
  // El detalle de solo sanción permanece exclusivamente en el PDF.
  // La pantalla conserva únicamente el resultado de aplicación de títulos.
  document.getElementById("soporteSancionDianTDJ")?.remove();
  const totalTitulos=titulos.filter(t=>fechaISO(t.fecha)&&Number(t.valor)>0).reduce((a,t)=>a+Number(t.valor||0),0);
  const totalAplicado=Number(r.totalAplicadoFinal ?? r.resumenTitulos.reduce((a,t)=>a+t.trazabilidad.reduce((x,y)=>x+Number(y.aplicado||0),0),0));
  const saldoCierre=Number(r.saldoObligacionesPDF||0);
  // PRESENTACIÓN TDJ: el saldo final reportado excluye INTERESES y suma
  // únicamente IMPUESTO + SANCIÓN pendientes. Los intereses se determinan
  // en la fecha efectiva del pago/aplicación y no se arrastran como saldo final.
  const totalSaldo=Math.max(0,saldoCierre);
  // Indicadores visuales del saldo final, sin alterar liquidación ni endoso.
  const saldosTDJ=(r.resumenObligaciones||[]).reduce((a,x)=>{
    const e=x.estadoFinal||x.liquidacionBase||{};
    const impuesto=Math.max(0,Number(e.impuesto||0));
    const sancion=Math.max(0,Number(e.sancion||0));
    const final=Math.max(0,Number(x.saldoFinalObligaciones??(impuesto+sancion)));
    const sancionFinal=Math.min(sancion,final);
    const impuestoFinal=Math.max(0,final-sancionFinal);
    a.impuesto+=impuestoFinal;a.sancion+=sancionFinal;
    return a;
  },{impuesto:0,sancion:0});
  if($("resSaldoImpuesto"))$("resSaldoImpuesto").textContent=dinero(saldosTDJ.impuesto);
  if($("resSaldoSancion"))$("resSaldoSancion").textContent=dinero(saldosTDJ.sancion);
  if($("resTotalTitulos"))$("resTotalTitulos").textContent=dinero(totalTitulos);if($("resAplicado"))$("resAplicado").textContent=dinero(totalAplicado);if($("resEndoso"))$("resEndoso").textContent=dinero(r.endoso);if($("resSaldo"))$("resSaldo").textContent=dinero(totalSaldo);
  const otbody=$("tablaResultadoObligaciones")?.querySelector("tbody");
  if(otbody){
    otbody.innerHTML="";
    r.resumenObligaciones.forEach(x=>{const tr=document.createElement("tr");tr.innerHTML=`<td>${esc(x.obligacion.numero)}</td><td>${esc(upper(x.obligacion.concepto))} ${esc(x.obligacion.anio)} ${esc(x.obligacion.periodo||"")}</td><td>${dinero(x.totalPagos)}</td><td>${dinero(x.totalTDJ)}</td><td>${dinero(x.saldo)}</td>`;otbody.appendChild(tr);});
  }
  const ttbody=$("tablaAplicacion")?.querySelector("tbody");
  if(ttbody){
    ttbody.innerHTML="";
    r.resumenTitulos.forEach(x=>{
      if(!x.trazabilidad.length){const tr=document.createElement("tr");tr.innerHTML=`<td>${esc(x.titulo.tdj||`TDJ ${x.titulo.numero}`)}</td><td>${fechaVisible(x.titulo.fecha)}</td><td>—</td><td>${dinero(x.titulo.valor)}</td><td>$ 0</td><td>${dinero(x.excedente)}</td><td>ENDOSO</td>`;ttbody.appendChild(tr);return;}
      x.trazabilidad.forEach(a=>{const tr=document.createElement("tr");tr.innerHTML=`<td>${esc(a.titulo)}</td><td>${fechaVisible(a.fecha)}</td><td>${esc(a.obligacion)}</td><td>${dinero(a.valorAntes)}</td><td>${dinero(a.aplicadoImpuesto)}</td><td>${dinero(a.aplicadoIntereses)}</td><td>${dinero(a.aplicadoSancion)}</td><td>${dinero(a.aplicado)}</td><td>${dinero(a.saldoTitulo)}</td><td>${dinero(a.saldoObligacion)}</td>`;ttbody.appendChild(tr);});
      (r.ajustesCierreRemanente||[]).forEach(a=>{const tr=document.createElement("tr");tr.innerHTML=`<td>${esc(a.titulo)}</td><td>${fechaVisible(a.fecha)}</td><td>${esc(a.obligacion)} — CIERRE REMANENTE</td><td>${dinero(a.valor)}</td><td>${a.componente==="IMPUESTO"?dinero(a.valor):"$ 0"}</td><td>${a.componente==="INTERESES"?dinero(a.valor):"$ 0"}</td><td>${a.componente==="SANCIÓN"?dinero(a.valor):"$ 0"}</td><td>${dinero(a.valor)}</td><td>—</td><td>${dinero(a.saldoDespues)}</td>`;ttbody.appendChild(tr);});
    });
  }
  const nota=$("notaEndoso");if(nota)nota.textContent=r.ajusteCierreRemanente>0?`CIERRE POR REMANENTE TDJ: ${dinero(r.ajusteCierreRemanente)}. SALDO FINAL: $ 0. ENDOSO FINAL: ${dinero(r.endoso)}.`:(r.endoso>0?`TÍTULOS SOBRANTES PARA ENDOSO: ${dinero(r.endoso)}.`:"NO QUEDARON TÍTULOS SOBRANTES PARA ENDOSO.");
  const eb=$("tablaEndoso")?.querySelector("tbody");
  if(eb){eb.innerHTML="";r.resumenTitulos.filter(x=>Number(x.excedente||0)>0).forEach(x=>{const tr=document.createElement("tr");tr.innerHTML=`<td>${esc(x.titulo.tdj||`TDJ ${x.titulo.numero}`)}</td><td>${fechaVisible(x.titulo.fecha)}</td><td>${dinero(x.titulo.valor)}</td><td>${dinero(x.excedente)}</td><td>ENDOSO</td>`;eb.appendChild(tr);});if(!eb.children.length){const tr=document.createElement("tr");tr.innerHTML="<td colspan=5>NO HAY TÍTULOS SOBRANTES.</td>";eb.appendChild(tr);}}
}

function xmlEscTDJ(v){
  // XML 1.0 no admite determinados caracteres de control; se eliminan para
  // impedir que observaciones o textos pegados dañen el libro XLSX.
  return String(v??"")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,"")
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
function xlsxColTDJ(n){let s="";while(n){let r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26);}return s;}
function xlsxCellTDJ(v,col,row,style=0){
  const ref=xlsxColTDJ(col)+row;
  if(typeof v==="number"&&Number.isFinite(v))return `<c r="${ref}" s="${style}" t="n"><v>${String(v)}</v></c>`;
  const text=xmlEscTDJ(v);
  const preserve=/^\s|\s$/.test(String(v??""))?` xml:space="preserve"`:"";
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t${preserve}>${text}</t></is></c>`;
}
function xlsxSheetTDJ(rows,{moneyCols=[],percentCols=[],rowMoneyCols={},rowPercentCols={},titleRows=[],headerRows=[],columnWidths=[],mergeRanges=[],landscape=true,fitToWidth=1,fitToHeight=0}={}){
  const safeRows=Array.isArray(rows)?rows:[];
  const lastCol=Math.max(1,...safeRows.map(r=>Array.isArray(r)?r.length:0));
  const lastRow=Math.max(1,safeRows.length);
  const dimension=`A1:${xlsxColTDJ(lastCol)}${lastRow}`;
  const valueCols=new Set([
    ...moneyCols,
    ...percentCols,
    ...Object.values(rowMoneyCols||{}).flatMap(v=>Array.isArray(v)?v:[]),
    ...Object.values(rowPercentCols||{}).flatMap(v=>Array.isArray(v)?v:[])
  ].map(Number));
  const excelWidths=Array.from({length:lastCol},(_,i)=>Math.max(10,Number(columnWidths[i]||16)+(valueCols.has(i+1)?4:0)));
  const cols=excelWidths.map((width,i)=>`<col min="${i+1}" max="${i+1}" width="${width}" customWidth="1"/>`).join("");
  let enBloquePagosVerde=false;
  const body=safeRows.map((r,i)=>{
    const etiqueta=String(Array.isArray(r)?r[0]??"": "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toUpperCase();
    if(/^DETALLE TDJ\b.*\bAPLICACION\b/.test(etiqueta)||/^TRAZABILIDAD DE APLICACION DE TITULOS$/.test(etiqueta))enBloquePagosVerde=true;
    else if(!Array.isArray(r)||r.length===0||titleRows.includes(i))enBloquePagosVerde=false;
    const row=Array.isArray(r)?r:[];
    const rm=Array.isArray(rowMoneyCols[i])?rowMoneyCols[i]:moneyCols;
    const rp=Array.isArray(rowPercentCols[i])?rowPercentCols[i]:percentCols;
    const title=titleRows.includes(i),header=headerRows.includes(i);
    const maxLines=Math.max(1,...row.map((v,j)=>{
      const texto=String(v??"");
      const ancho=Math.max(10,excelWidths[j]||16);
      const caracteresPorLinea=Math.max(8,Math.floor(ancho*1.05));
      return Math.ceil(Math.max(1,texto.length)/caracteresPorLinea);
    }));
    const height=title?24:(header?Math.min(45,Math.max(20,18+(maxLines-1)*9)):Math.min(60,Math.max(18,18+(maxLines-1)*12)));
    return `<row r="${i+1}" ht="${height}" customHeight="1">${row.map((v,j)=>{
      let style=0;
      if(enBloquePagosVerde)style=title?5:header?6:rm.includes(j+1)?8:rp.includes(j+1)?9:7;
      else if(title)style=1;
      else if(header)style=2;
      else if(rm.includes(j+1))style=3;
      else if(rp.includes(j+1))style=4;
      return xlsxCellTDJ(v,j+1,i+1,style);
    }).join("")}</row>`;
  }).join("");
  const autoMerges=titleRows.filter(i=>{const row=safeRows[i]||[];return row.filter(v=>String(v??"").trim()!=="").length<=1;}).map(i=>`A${i+1}:${xlsxColTDJ(lastCol)}${i+1}`);
  const allMerges=[...new Set([...(mergeRanges||[]),...autoMerges])];
  const merges=allMerges.map(x=>`<mergeCell ref="${x}"/>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`+
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`+
    `<dimension ref="${dimension}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0" zoomScale="90"/></sheetViews>`+
    `<sheetFormatPr defaultRowHeight="18"/><cols>${cols}</cols><sheetData>${body}</sheetData>`+
    (allMerges.length?`<mergeCells count="${allMerges.length}">${merges}</mergeCells>`:"")+`<printOptions gridLines="0" horizontalCentered="1"/>`+
    `<pageMargins left="0.28" right="0.28" top="0.45" bottom="0.45" header="0.2" footer="0.2"/>`+
    `<pageSetup orientation="${landscape?'landscape':'portrait'}" paperSize="9" fitToWidth="${fitToWidth}" fitToHeight="${fitToHeight}"/></worksheet>`;

}

function crc32TDJ(bytes){
  let table=crc32TDJ.table;
  if(!table){table=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);table[n]=c>>>0;}crc32TDJ.table=table;}
  let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0;
}
function u16TDJ(v){return new Uint8Array([v&255,(v>>>8)&255]);}
function u32TDJ(v){return new Uint8Array([v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255]);}
function zipStoreTDJ(files){
  const enc=new TextEncoder(),chunks=[],central=[];let offset=0;
  for(const f of files){
    const name=enc.encode(f.name),data=typeof f.data==="string"?enc.encode(f.data):f.data;
    const crc=crc32TDJ(data),local=new Uint8Array(30+name.length+data.length);let p=0;
    local.set([80,75,3,4],p);p+=4;
    local.set(u16TDJ(20),p);p+=2;local.set(u16TDJ(0),p);p+=2;local.set(u16TDJ(0),p);p+=2;
    local.set(u16TDJ(0),p);p+=2;local.set(u16TDJ(0),p);p+=2;local.set(u32TDJ(crc),p);p+=4;
    local.set(u32TDJ(data.length),p);p+=4;local.set(u32TDJ(data.length),p);p+=4;
    local.set(u16TDJ(name.length),p);p+=2;local.set(u16TDJ(0),p);p+=2;local.set(name,p);p+=name.length;local.set(data,p);
    chunks.push(local);central.push({name:f.name,data,crc,offset});offset+=local.length;
  }
  const cd=central.map(f=>{
    // Directorio central ZIP de 46 bytes antes del nombre. Mantener esta
    // estructura exactamente alineada evita XLSX corruptos al abrir en Excel.
    const name=enc.encode(f.name),c=new Uint8Array(46+name.length);let p=0;
    c.set([80,75,1,2],p);p+=4;
    c.set(u16TDJ(20),p);p+=2; // version made by
    c.set(u16TDJ(20),p);p+=2; // version needed
    c.set(u16TDJ(0),p);p+=2;  // flags
    c.set(u16TDJ(0),p);p+=2;  // compression: stored
    c.set(u16TDJ(0),p);p+=2;  // mod time
    c.set(u16TDJ(0),p);p+=2;  // mod date
    c.set(u32TDJ(f.crc),p);p+=4;
    c.set(u32TDJ(f.data.length),p);p+=4;
    c.set(u32TDJ(f.data.length),p);p+=4;
    c.set(u16TDJ(name.length),p);p+=2;
    c.set(u16TDJ(0),p);p+=2;  // extra length
    c.set(u16TDJ(0),p);p+=2;  // comment length
    c.set(u16TDJ(0),p);p+=2;  // disk number
    c.set(u16TDJ(0),p);p+=2;  // internal attributes
    c.set(u32TDJ(0),p);p+=4;  // external attributes
    c.set(u32TDJ(f.offset),p);p+=4;
    c.set(name,p);
    return c;
  });
  const cdSize=cd.reduce((a,c)=>a+c.length,0),end=new Uint8Array(22);let p=0;
  end.set([80,75,5,6],p);p+=4;end.set(u16TDJ(0),p);p+=2;end.set(u16TDJ(0),p);p+=2;
  end.set(u16TDJ(files.length),p);p+=2;end.set(u16TDJ(files.length),p);p+=2;end.set(u32TDJ(cdSize),p);p+=4;
  end.set(u32TDJ(offset),p);p+=4;end.set(u16TDJ(0),p);
  const all=new Uint8Array(offset+cdSize+end.length);let q=0;
  for(const x of chunks){all.set(x,q);q+=x.length;}for(const x of cd){all.set(x,q);q+=x.length;}all.set(end,q);
  return new Blob([all.buffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}
function descargarTDJ(blob,nombre){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=nombre;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}
function construirFilasDetalleTDJ(rows,push,detalle,prefijo=""){
  (Array.isArray(detalle)?detalle:[]).forEach((x,i)=>{
    push([prefijo||"PAGO",i+1,x.pago?.tdj||"",x.pago?.recibo||"",x.pago?.fecha||"",x.pago?.valor||0,x.tipoAplicado||"TASA DIAN",x.tasaVisible??"",x.interesGenerado||0,x.aplicado?.impuesto||0,x.aplicado?.intereses||0,x.aplicado?.sancion||0,x.aplicado?.total||0,x.excedente||0],{money:[6,9,10,11,12,13,14],percent:[8]});
  });
}
function cargarScriptTDJ(src,globalName){
  return new Promise((resolve,reject)=>{
    if(globalName&&window[globalName])return resolve(window[globalName]);
    const existente=[...document.scripts].find(x=>x.src===src);
    if(existente){existente.addEventListener("load",()=>resolve(globalName?window[globalName]:true),{once:true});existente.addEventListener("error",reject,{once:true});return;}
    const s=document.createElement("script");s.src=src;s.async=true;s.onload=()=>resolve(globalName?window[globalName]:true);s.onerror=()=>reject(new Error(`No fue posible cargar la librería ${src}. Verifique la conexión a Internet.`));document.head.appendChild(s);
  });
}
function construirFilasExcelTDJ(){
  const rows=[],titleRows=[],headerRows=[],rowMoneyCols={},rowPercentCols=[];
  const push=(r,opt={})=>{const i=rows.length;rows.push(r);if(opt.title)titleRows.push(i);if(opt.header)headerRows.push(i);if(opt.money)rowMoneyCols[i]=opt.money;if(opt.percent)rowPercentCols[i]=opt.percent;};
  const nit=$("nitGlobal")?.value||"SIN_NIT";
  push(["LIQUIDADOR DIAN — LIQUIDACIÓN DE TÍTULOS / TDJ"],{title:true});
  push(["SOPORTE COMPLETO — LIQUIDACIÓN NORMAL + APLICACIÓN SECUENCIAL DE TÍTULOS"],{title:true});push([]);
  push(["NIT",nit,"DV",calcularDvNITTDJ(nit),"RAZÓN SOCIAL",upper($("razonGlobal")?.value||"")]);
  // METADATOS DE ENCABEZADO PARA RECUPERACIÓN COMPLETA DEL EXCEL
  // Se conservan como pares ETIQUETA/VALOR para que tanto el importador
  // normal como el importador TDJ puedan reconstruir la liquidación.
  const primeraObligacion=obligaciones?.[0]||{};
  push(["TIPO DE LIQUIDACIÓN",upper(primeraObligacion.tipoLiquidacion||"PRIVADA")]);
  push(["FECHA AUTO ADMISORIO",primeraObligacion.fechaAutoAdmisorio||""]);
  push(["FECHA PROVIDENCIA DEFINITIVA",primeraObligacion.fechaProvidenciaDefinitiva||""]);
  push(["TIENE SANCIÓN",upper(primeraObligacion.tieneSancion||"NO")]);
  push(["VALOR SANCIÓN",truncarValorEntero(primeraObligacion.valorSancion||0)],{money:[2]});
  push(["FECHA SANCIÓN",primeraObligacion.fechaSancion||""]);
  push([]);
  push(["RESUMEN GENERAL"],{title:true});push(["TOTAL TÍTULOS","TOTAL APLICADO","SALDO OBLIGACIONES","TOTAL ENDOSO"],{header:true});
  push([titulos.reduce((a,t)=>a+Number(t.valor||0),0),Number(resultado.totalAplicadoFinal||0),resultado.resumenObligaciones.reduce((a,x)=>a+Number(x.saldo||0),0),resultado.endoso],{money:[1,2,3,4]});
  if(Number(resultado.ajusteCierreRemanente||0)>0){
    push(["CIERRE POR REMANENTE TDJ"],{title:true});
    push(["OBLIGACIÓN","TDJ","VALOR","COMPONENTE","SALDO ANTES","SALDO DESPUÉS"],{header:true});
    (resultado.ajustesCierreRemanente||[]).forEach(a=>push([a.obligacion,a.titulo,a.valor,a.componente,a.saldoAntes,a.saldoDespues],{money:[3,5,6]}));
    push(["TOTAL AJUSTE",resultado.ajusteCierreRemanente],{money:[2]});
  }
  push([]);
  observacionesBeneficio1419ComoLista(resultado.observacionesBeneficio1419).forEach(t=>push(["OBSERVACIÓN — BENEFICIO DECRETO 1419",t],{title:true}));
  resultado.resumenObligaciones.forEach((x,idx)=>{
    const o=x.obligacion,final=x.estadoFinal;
    const base=final?.detalle?.some(d=>d.pago?.esConsultaBeneficio276)
      ? {...final,detalle:final.detalle.filter(d=>!d.pago?.esTDJ&&!String(d.pago?.tdj||'').trim())}
      : x.liquidacionBase||{};
    push([`OBLIGACIÓN ${idx+1} — LIQUIDACIÓN NORMAL`],{title:true});
    push(["TIPO DE LIQUIDACIÓN","FECHA AUTO ADMISORIO","FECHA PROVIDENCIA DEFINITIVA"],{header:true});
    push([upper(o.tipoLiquidacion||"PRIVADA"),o.fechaAutoAdmisorio||"",o.fechaProvidenciaDefinitiva||""]);
    push(["CONCEPTO","AÑO","PERÍODO","SANCIÓN","VALOR SANCIÓN","RESERVADO","FECHA SANCIÓN","BENEFICIO TRIBUTARIO"],{header:true});
    push([upper(o.concepto),o.anio,o.periodo||"",o.tieneSancion||"NO",o.valorSancion||0,"",o.fechaSancion||"",o.beneficioTributario||"NINGUNO"],{money:[5]});push([]);
    push(["VENCIMIENTOS / SALDOS"],{title:true});push(["Nº","PERÍODO","FECHA VENCIMIENTO","IMPUESTO DECLARADO","SALDO FINAL BASE"],{header:true});
    (base.vencimientos||o.vencimientos||[]).forEach((v,i)=>push([i+1,v.periodo||i+1,v.fecha,v.impuesto||0,v.saldo||0],{money:[4,5]}));push([]);
    push(["PAGOS REGISTRADOS — LIQUIDACIÓN NORMAL"],{title:true});push(["Nº","RECIBO","FECHA","VALOR","TIPO","TASA","OBSERVACIÓN","INTERÉS GENERADO","IMPUESTO APLICADO","INTERESES APLICADOS","SANCIÓN APLICADA","TOTAL APLICADO","EXCEDENTE"],{header:true});
    (base.detalle||[]).forEach((d,i)=>push([i+1,d.pago?.recibo||"",d.pago?.fecha||"",d.pago?.valor||0,d.tipoAplicado||"TASA DIAN",d.tasaVisible??"",d.pago?.observacion||"",d.interesGenerado||0,d.aplicado?.impuesto||0,d.aplicado?.intereses||0,d.aplicado?.sancion||0,d.aplicado?.total||0,d.excedente||0],{money:[4,7,8,9,10,11,12],percent:[6]}));
    (base.detalle||[]).filter(d=>String(d.notaBeneficio||"").includes("LEY 2155 DE 2021 ART. 48")).forEach(d=>push(["ART. 48 LEY 2155 — PAGO AUTOMÁTICO",d.pago?.fecha||"","TASA IBC",d.tasaVisible==null?"SEGÚN CUOTA":Number(d.tasaVisible).toFixed(2)+"% EA","FUNDAMENTO",d.notaBeneficio]));
    if(!(base.detalle||[]).length)push(["NO HAY PAGOS REGISTRADOS."]);
    if((base.detalle||[]).length){
      push(["IMPUTACIÓN POR VENCIMIENTO — PAGOS NORMALES"],{title:true});
      push(["PAGO","VENCIMIENTO","FECHA VENCIMIENTO","IMPUESTO APLICADO","INTERESES APLICADOS","SANCIÓN APLICADA","SALDO"],{header:true});
      base.detalle.forEach((d,i)=>(d.aplicacionesVto||[]).filter(a=>Number(a.aplicado||0)>0||Number(a.aplicadoIntereses||0)>0||Number(a.aplicadoSancion||0)>0).forEach(a=>{const v=(o.vencimientos||[]).find(z=>z.id===a.id);push([i+1,a.id||"",v?.fecha||"",a.aplicado||0,a.aplicadoIntereses||0,a.aplicadoSancion||0,a.saldo||0],{money:[4,5,6,7]});}));
    }
    push([]);
    push(["DETALLE DE INTERESES POR CUOTA — LIQUIDACIÓN NORMAL"],{title:true});push(["PAGO","CUOTA","VENCIMIENTO","CAPITAL BASE","FECHA VENCIMIENTO","FECHA PAGO","DÍAS","TASA","INTERÉS","METODOLOGÍA","SITUACIÓN"],{header:true});
    (base.detalle||[]).forEach((d,i)=>(d.interesesPorCuota||[]).filter(t=>Number(t.capitalBase||0)>0||Number(t.interes||0)>0).forEach(t=>push([i+1,t.cuota||"",t.vto||"",t.capitalBase||0,t.fechaVencimiento||"",t.fechaPago||"",t.dias||0,t.tasa==null?"":Number(t.tasa)*100,t.interes||0,t.metodologia||"",t.aplica===false?"NO EXIGIBLE":"INTERÉS CALCULADO"],{money:[4,9],percent:[8]})));push([]);
    push(["ACTUALIZACIÓN DE SANCIÓN — LIQUIDACIÓN NORMAL"],{title:true});push(["PAGO","FECHA PAGO","AÑO ACTUALIZACIÓN","FECHA APLICACIÓN","AÑO IPC","VALOR ANTERIOR","IPC","ACTUALIZACIÓN","VALOR DESPUÉS"],{header:true});
    let hubo=false;(base.detalle||[]).forEach((d,i)=>(d.actualizacionSancion?.tramos||[]).forEach(t=>{hubo=true;push([i+1,d.pago?.fecha||"",t.anio||"",t.desde||"",t.anioInflacion||Number(t.anio||0)-1,t.saldoAntes||0,t.ipcPorcentaje||0,t.actualizacion||0,t.saldoDespues||0],{money:[6,8,9],percent:[7]});}));if(!hubo)push(["NO SE REALIZARON ACTUALIZACIONES DE SANCIÓN."]);push([]);
    push([`OBLIGACIÓN ${idx+1} — APLICACIÓN SECUENCIAL DE TÍTULOS / TDJ`],{title:true});push(["TDJ","FECHA","VALOR DISPONIBLE","IMPUESTO","INTERESES","SANCIÓN","TOTAL APLICADO","SALDO TDJ","SALDO OBLIGACIÓN"],{header:true});
    const aplicacionesTDJ=Array.isArray(x.aplicaciones)?x.aplicaciones:[];
    aplicacionesTDJ.forEach(a=>push([a.titulo,a.fecha,a.valorAntes||0,a.aplicadoImpuesto||0,a.aplicadoIntereses||0,a.aplicadoSancion||0,a.aplicado||0,a.saldoTitulo||0,a.saldoObligacion||0],{money:[3,4,5,6,7,8,9]}));
    if(!aplicacionesTDJ.length)push(["NO SE APLICARON TÍTULOS A ESTA OBLIGACIÓN."]);push([]);
    aplicacionesTDJ.forEach((a,j)=>{
      const d=detallePDFDesdeAplicacionTDJ(a,o);
      push([`DETALLE TDJ ${a.titulo} — APLICACIÓN ${j+1}`],{title:true});
      push(["DOCUMENTO","FECHA","VALOR DEL TÍTULO","TIPO","TASA"],{header:true});push([a.titulo,a.fecha,a.valorAntes||0,d?.tipoAplicado||"TASA DIAN",d?.tasaVisible??""],{money:[3],percent:[5]});
      if(String(d?.notaBeneficio||"").includes("LEY 2155 DE 2021 ART. 48"))push(["ART. 48 LEY 2155 — TDJ AUTOMÁTICO",a.fecha||"","TASA IBC",d.tasaVisible==null?"SEGÚN CUOTA":Number(d.tasaVisible).toFixed(2)+"% EA","FUNDAMENTO",d.notaBeneficio]);
      if(String(d?.tipoAplicado||"").includes("ART. 45 LEY 2155")){
        const esp=motor?.tasaEspecial(d.tipoAplicado,a.fecha);
        push(["ART. 45 LEY 2155","FECHA TDJ",a.fecha,"IBC REFERENCIA APROX. EA",esp?.ibcOriginal==null?"":esp.ibcOriginal.toFixed(2)+"%","REDUCCIÓN IBC","80%","TASA FINAL",esp?.tasa==null?"NO DISPONIBLE":(esp.tasa*100).toFixed(2)+"%"]);
      }
      push(["DEUDA ANTES DEL TDJ","IMPUESTO","INTERESES","SANCIÓN","TOTAL DEUDA"],{header:true});push(["",d?.deudaAntes?.impuesto||0,d?.deudaAntes?.intereses||0,d?.deudaAntes?.sancion||0,(Number(d?.deudaAntes?.impuesto||0)+Number(d?.deudaAntes?.intereses||0)+Number(d?.deudaAntes?.sancion||0))],{money:[2,3,4,5]});
      push(["APLICACIÓN DEL TDJ","IMPUESTO","INTERESES","SANCIÓN","TOTAL","EXCEDENTE"],{header:true});push(["",d?.aplicado?.impuesto||0,d?.aplicado?.intereses||0,d?.aplicado?.sancion||0,d?.aplicado?.total||0,a.saldoTitulo||0],{money:[2,3,4,5,6]});
      push(["SALDOS DESPUÉS DEL TDJ","IMPUESTO","INTERESES","SANCIÓN","TOTAL"],{header:true});push(["",d?.saldo?.impuesto||0,d?.saldo?.intereses||0,d?.saldo?.sancion||0,d?.saldo?.total||0],{money:[2,3,4,5]});
      const valorTDJReporte=Number(d?.pago?.valor||a.valorAntes||0);
      const esTDJMinimoReporte=(d?.pago?.esTDJ===true || String(d?.pago?.tdj||a.titulo||"").trim()!=="") && Number.isInteger(valorTDJReporte) && valorTDJReporte>0 && valorTDJReporte<=1000;
      push(["INTERESES POR CUOTA — TDJ"],{title:true});push(["CUOTA","CAPITAL BASE","FECHA VENCIMIENTO","FECHA TDJ","DÍAS","TASA","INTERÉS"],{header:true});
      const filasInteresesReporte=(d?.interesesPorCuota||[]).filter(t=>Number(t.capitalBase||0)>0||Number(t.interes||0)>0);
      filasInteresesReporte.forEach(t=>push([t.cuota||"",t.capitalBase||0,t.fechaVencimiento||"",t.fechaPago||a.fecha,t.dias||0,t.tasa==null?"":Number(t.tasa)*100,t.interes||0],{money:[2,7],percent:[6]}));
      if(!filasInteresesReporte.length && esTDJMinimoReporte) push(["REGLA ESPECIAL","SIN BASE DE INTERÉS POSITIVA AL MOMENTO DEL TDJ", "", a.fecha, 0, d?.tasaVisible==null?"":Number(d.tasaVisible), 0],{percent:[6]});
      if(esTDJMinimoReporte){
        const destinoReporte=Number(d?.aplicado?.intereses||0)>0?"INTERESES":(Number(d?.aplicado?.sancion||0)>0?"SANCIÓN":(Number(d?.aplicado?.impuesto||0)>0?"IMPUESTO":"SIN DEUDA APLICABLE"));
        push([`REGLA ESPECIAL TDJ ≤ $1.000 — DESTINO: ${destinoReporte}`],{title:true});
        push(["VALOR DEL TDJ","APLICADO A INTERESES","APLICADO A IMPUESTO","APLICADO A SANCIÓN","EXCEDENTE"],{header:true});
        push([a.valorAntes||0,d?.aplicado?.intereses||0,d?.aplicado?.impuesto||0,d?.aplicado?.sancion||0,a.saldoTitulo||0],{money:[1,2,3,4,5]});
        push(["SOPORTE",`TDJ entero mayor que $0 y menor o igual a $1.000. Prioridad de imputación: intereses si existen; si no existen intereses y hay sanción, sanción; si no existen intereses ni sanción, impuesto. La aplicación no se convierte en endoso mientras exista deuda aplicable.`]);
      }
      push(["IMPUTACIÓN POR VENCIMIENTO — TDJ"],{title:true});
      push(["VENCIMIENTO","FECHA VENCIMIENTO","IMPUESTO APLICADO","INTERESES APLICADOS","SANCIÓN APLICADA","SALDO"],{header:true});
      (d?.aplicacionesVto||[]).filter(v=>Number(v.aplicado||0)>0||Number(v.aplicadoIntereses||0)>0||Number(v.aplicadoSancion||0)>0).forEach(v=>{const vv=(o.vencimientos||[]).find(z=>z.id===v.id);push([v.id||"",vv?.fecha||"",v.aplicado||0,v.aplicadoIntereses||0,v.aplicadoSancion||0,v.saldo||0],{money:[3,4,5,6]});});
      const ats=d?.actualizacionSancion?.tramos||[];if(ats.length){push(["ACTUALIZACIÓN DE SANCIÓN — TDJ"],{title:true});push(["AÑO","FECHA APLICACIÓN","AÑO IPC","VALOR ANTES","IPC","ACTUALIZACIÓN","VALOR DESPUÉS"],{header:true});ats.forEach(t=>push([t.anio||"",t.desde||"",t.anioInflacion||Number(t.anio||0)-1,t.saldoAntes||0,t.ipcPorcentaje||0,t.actualizacion||0,t.saldoDespues||0],{money:[4,6,7],percent:[5]}));}
      push([]);
    });
  });
  // SOPORTE GLOBAL TDJ <= $1.000: aunque una diferencia de estructura impida
  // enlazar un título a una obligación, el Excel conserva evidencia independiente
  // del título y de su regla especial.
  const titulosMinimos=titulos.filter(t=>Number.isInteger(Number(t.valor))&&Number(t.valor)>0&&Number(t.valor)<=1000);
  if(titulosMinimos.length){
    push(["SOPORTE ESPECIAL — TDJ ENTEROS <= $1.000"],{title:true});
    push(["TDJ","FECHA","VALOR TÍTULO","APLICADO A INTERESES","APLICADO A IMPUESTO","APLICADO A SANCIÓN","EXCEDENTE","REGLA"],{header:true});
    titulosMinimos.forEach(t=>{
      const traz=resultado.resumenTitulos.find(x=>x.titulo?.id===t.id)?.trazabilidad||[];
      const aplicado=traz.reduce((a,x)=>a+Number(x.aplicado||0),0);
      const ai=traz.reduce((a,x)=>a+Number(x.aplicadoIntereses||0),0);
      const ap=traz.reduce((a,x)=>a+Number(x.aplicadoImpuesto||0),0);
      const as=traz.reduce((a,x)=>a+Number(x.aplicadoSancion||0),0);
      const ex=traz.reduce((a,x)=>a+Number(x.saldoTitulo||0),0);
      push([t.tdj||`TDJ ${t.numero}`,t.fecha,t.valor,ai||t.valor,ap,as,ex,"TDJ ENTERO > $0 Y <= $1.000: IMPUTACIÓN EXCLUSIVA A INTERESES"],{money:[3,4,5,6,7]});
    });
    push([]);
  }

  // CONTROL DE TÍTULOS REGISTRADOS: se construye directamente desde el
  // estado actual de la tabla, no desde el resultado, para que ningún TDJ
  // diligenciado desaparezca del Excel por un recálculo pendiente.
  push(["TÍTULOS / TDJ — TÍTULOS REGISTRADOS"],{title:true});
  push(["Nº","TDJ","FECHA","VALOR","OBSERVACIÓN"],{header:true});
  [...titulos].sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))||Number(a.numero||0)-Number(b.numero||0)).forEach((t,i)=>{
    push([i+1,t.tdj||"",t.fecha||"",truncarValorEntero(t.valor||0),upper(t.observacion||"")],{money:[4]});
  });
  push([]);
  // BLOQUE CANÓNICO DE RECUPERACIÓN: contiene únicamente DATOS DE CAPTURA, no resultados.
  // Es la fuente de verdad para una reimportación 1:1, sin límites de obligaciones, cuotas, pagos o TDJ.
  push(["RECUPERACIÓN COMPLETA — DATOS DE TRABAJO (NO MODIFICAR)"],{title:true});
  push(["FORMATO","TDJ_RECOVERY_V1"]);
  obligaciones.forEach((o,oi)=>{
    push(["OBLIGACIÓN",oi+1,"TIPO DE LIQUIDACIÓN",upper(o.tipoLiquidacion||"PRIVADA"),"FECHA AUTO ADMISORIO",o.fechaAutoAdmisorio||"","FECHA PROVIDENCIA DEFINITIVA",o.fechaProvidenciaDefinitiva||""]);
    push(["DATOS OBLIGACIÓN","CONCEPTO","AÑO","PERÍODO","TIENE SANCIÓN","VALOR SANCIÓN","FECHA SANCIÓN","RESERVADO","BENEFICIO TRIBUTARIO","TIPO DE TASA"],{header:true});
    push(["",upper(o.concepto||""),o.anio||"",o.periodo??"",upper(o.tieneSancion||"NO"),truncarValorEntero(o.valorSancion||0),o.fechaSancion||"","",upper(o.beneficioTributario||"NINGUNO"),upper(o.tipoTasa||"TASA DIAN")],{money:[6]});
    push(["VENCIMIENTOS","Nº","PERÍODO","FECHA VENCIMIENTO","IMPUESTO DECLARADO"],{header:true});
    (o.vencimientos||[]).forEach((v,i)=>push(["",i+1,v.periodo??i+1,v.fecha||"",truncarValorEntero(v.impuesto||0)],{money:[5]}));
    push(["PAGOS","Nº","TDJ Nº","RECIBO Nº","FECHA","VALOR","TIPO","OBSERVACIÓN"],{header:true});
    (o.pagos||[]).forEach((p,i)=>push(["",i+1,p.tdj||"",p.recibo||"",p.fecha||"",truncarValorEntero(p.valor||0),upper(p.tipo||"TASA DIAN"),upper(p.observacion||"")],{money:[6]}));
  });
  push(["TÍTULOS TDJ","Nº","TDJ","FECHA","VALOR","OBSERVACIÓN"],{header:true});
  [...titulos].sort((a,b)=>String(a.fecha).localeCompare(String(b.fecha))||Number(a.numero||0)-Number(b.numero||0)).forEach((t,i)=>push(["",i+1,t.tdj||"",t.fecha||"",truncarValorEntero(t.valor||0),upper(t.observacion||"")],{money:[5]}));
  push([]);
  push(["TASAS TDJ POR OBLIGACIÓN"],{title:true});
  push(["REGISTRO","Nº TDJ","TDJ","OBLIGACIÓN","ID OBLIGACIÓN","TIPO","TASA"],{header:true});
  filasTasasTDJ(titulos,obligaciones,(tipo,fecha,o,t)=>tasaParaPagoTDJ({tipo,fecha,valor:t.valor},o)).forEach(r=>push(r,{percent:[7]}));
  push(["FIN RECUPERACIÓN COMPLETA"],{title:true});
  push([]);
  push(["TÍTULOS / TDJ — CONTROL FINAL"],{title:true});push(["Nº","TDJ","FECHA","VALOR ORIGINAL","OBSERVACIÓN","APLICADO","SOBRANTE / ENDOSO"],{header:true});
  resultado.resumenTitulos.forEach((x,i)=>push([i+1,x.titulo.tdj||`TDJ ${i+1}`,x.titulo.fecha,x.titulo.valor||0,upper(x.titulo.observacion||""),x.trazabilidad.reduce((a,z)=>a+Number(z.aplicado||0),0)+Number(x.ajusteCierreRemanente||0),x.excedente||0],{money:[4,6,7]}));push([]);push(["TOTAL ENDOSO",resultado.endoso||0],{money:[2]});
  // SECCIÓN FINAL INFORMATIVA: NO CAMBIAR LOS BLOQUES ANTERIORES, EN PARTICULAR
  // RECUPERACIÓN COMPLETA, PUES DE ELLA DEPENDE LA REIMPORTACIÓN DEL EXCEL.
  const trazabilidadAplicada=(resultado.resumenTitulos||[])
    .flatMap(x=>Array.isArray(x.trazabilidad)?x.trazabilidad:[])
    .filter(a=>Number(a.aplicado||0)>0);
  if(trazabilidadAplicada.length){
    push([]);
    push(["TRAZABILIDAD DE APLICACIÓN DE TÍTULOS"],{title:true});
    push(["TDJ","FECHA","OBLIGACIÓN","VALOR DISPONIBLE","IMPUESTO","INTERESES","SANCIÓN","APLICADO","SALDO TDJ","SALDO OBLIGACIÓN"],{header:true});
    trazabilidadAplicada.forEach(a=>push([
      a.titulo||"",fechaVisible(a.fecha||""),a.obligacion||"",
      Number(a.valorAntes||0),Number(a.aplicadoImpuesto||0),Number(a.aplicadoIntereses||0),
      Number(a.aplicadoSancion||0),Number(a.aplicado||0),
      Number(a.saldoTitulo||0),Number(a.saldoDespuesSoporte?.total??a.saldoObligacion??0)
    ],{money:[4,5,6,7,8,9,10]}));
  }
  return {rows,titleRows,headerRows,rowMoneyCols,rowPercentCols,nit};
}
function exportarExcelTDJ(){
  try{
    sincronizarPagosVisiblesTDJ();
    sincronizarTitulosVisiblesTDJ();
    // Si el usuario agregó/modificó pagos o TDJ después del último cálculo,
    // el Excel debe representar el estado actual. Recalculamos antes de
    // exportar, sin borrar la captura ni ocultar el resultado.
    if(resultadoDesactualizado || !resultado){
      aplicarTitulos();
      if(resultadoDesactualizado || !resultado)return;
    }
    // MISMO MECANISMO DE EXPORTACIÓN DEL LIQUIDADOR NORMAL:
    // libro XLSX real, una sola hoja y todas las secciones apiladas.
    const {rows,titleRows,headerRows,rowMoneyCols,rowPercentCols,nit}=construirFilasExcelTDJ();
    const fechaGeneracion=new Date().toISOString();
    const files=[
      {name:"[Content_Types].xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`},
      {name:"_rels/.rels",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`},
      {name:"docProps/core.xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Liquidación de Títulos / TDJ DIAN</dc:title><dc:creator>Liquidador DIAN</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${fechaGeneracion}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${fechaGeneracion}</dcterms:modified></cp:coreProperties>`},
      {name:"docProps/app.xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Liquidador DIAN</Application><DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop><HeadingPairs><vt:vector size="2" baseType="variant"><vt:variant><vt:lpstr>Hojas</vt:lpstr></vt:variant><vt:variant><vt:i4>1</vt:i4></vt:variant></vt:vector></HeadingPairs><TitlesOfParts><vt:vector size="1" baseType="lpstr"><vt:lpstr>Liquidación TDJ</vt:lpstr></vt:vector></TitlesOfParts></Properties>`},
      {name:"xl/workbook.xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><fileVersion appName="xl" lastEdited="7" lowestEdited="7" rupBuild="30626"/><workbookPr defaultThemeVersion="164011"/><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="18000" windowHeight="12000"/></bookViews><sheets><sheet name="Liquidación TDJ" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>`},
      {name:"xl/_rels/workbook.xml.rels",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
      {name:"xl/styles.xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="[$$-es-CO] #,##0"/><numFmt numFmtId="165" formatCode="0.000%"/></numFmts><fonts count="3"><font><sz val="10"/><name val="Arial"/><family val="2"/><color rgb="17324D"/></font><font><b/><sz val="14"/><name val="Arial"/><family val="2"/><color rgb="FFFFFF"/></font><font><b/><sz val="10"/><name val="Arial"/><family val="2"/><color rgb="17324D"/></font></fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="DCEAF4"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="173F5F"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="A7D4AD"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="D5EAD7"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="EDF6EF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="A8BBC9"/></left><right style="thin"><color rgb="A8BBC9"/></right><top style="thin"><color rgb="A8BBC9"/></top><bottom style="thin"><color rgb="A8BBC9"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="3" borderId="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="2" borderId="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="4" borderId="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="5" borderId="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="6" borderId="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="6" borderId="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="165" fontId="0" fillId="6" borderId="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`},
      {name:"xl/worksheets/sheet1.xml",data:xlsxSheetTDJ(rows,{titleRows,headerRows,rowMoneyCols,rowPercentCols,columnWidths:[14,24,30,18,18,14,16,18,20,20,24,20,20,20],landscape:true,fitToWidth:1,fitToHeight:0})}
    ];
    const blob=zipStoreTDJ(files);
    if(!blob||blob.size<5000)throw new Error("Excel no generó un libro XLSX válido.");
    const nitArchivo=String(nit||"").replace(/\D/g,"");
    descargarTDJ(blob,`${nitArchivo?nitArchivo+" ":""}Liquidacion_TDJ_${new Date().toISOString().slice(0,10)}.xlsx`);
    const estado=$("estadoExportacionTDJ");if(estado){estado.hidden=false;estado.textContent="EXCEL GENERADO CORRECTAMENTE: UNA SOLA HOJA CON LIQUIDACIÓN NORMAL, PAGOS, INTERESES, ACTUALIZACIÓN DE SANCIÓN, IMPUTACIÓN TDJ, SALDOS Y ENDOSO.";}
  }catch(e){console.error("EXPORTACIÓN EXCEL TDJ",e);alert(`No fue posible exportar el Excel TDJ. ${e.message||"Error desconocido"}`);}
}

function escPdf(v){return esc(v??"");}
function valorTDJMinimoDesdeContexto(detalle,contexto={}){
  const p=detalle?.pago||{};
  const candidatos=[p.valor,contexto?.valorTDJ,contexto?.valor,contexto?.valorAntes];
  for(const c of candidatos){
    const n=Number(c);
    if(Number.isFinite(n)&&n>0)return n;
  }
  return 0;
}
function esTDJMinimoDetalle(detalle,contexto={}){
  const p=detalle?.pago||{};
  const valor=valorTDJMinimoDesdeContexto(detalle,contexto);
  const esTitulo=Boolean(
    p.esTDJ===true ||
    String(p.tdj||"").trim()!=="" ||
    contexto?.esTDJ===true ||
    String(contexto?.tdj||contexto?.titulo||"").trim()!==""
  );
  return esTitulo && Number.isInteger(valor) && valor>0 && valor<=1000;
}
function bloqueSoporteTDJMinimo(detalle,pagoFecha,contexto={}){
  if(!esTDJMinimoDetalle(detalle,contexto))return "";
  const p=detalle?.pago||{};
  const valor=valorTDJMinimoDesdeContexto(detalle,contexto);
  const interesAntes=Number(detalle?.deudaAntes?.intereses||0);
  const aplicadoIntereses=Number(detalle?.aplicado?.intereses||0);
  const vtos=(detalle?.aplicacionesVto||[])
    .filter(a=>Number(a.aplicadoIntereses||0)>0)
    .map(a=>({id:a.id,intereses:a.aplicadoIntereses||0,saldo:a.saldo||0}));
  const filasVto=vtos.length?vtos.map(v=>`<tr><td>${escPdf(v.id)}</td><td>${dinero(v.intereses)}</td><td>${dinero(v.saldo)}</td></tr>`).join(""):`<tr><td colspan="3">IMPUTACIÓN ESPECIAL REGISTRADA A INTERESES — SIN VENCIMIENTO CON INTERÉS POSITIVO AL MOMENTO DEL TDJ.</td></tr>`;
  return `<section class="pdf-intereses pdf-tdj-minimo"><h3>APLICACIÓN ESPECIAL TDJ ≤ $1.000 — SOPORTE DE AUDITORÍA</h3><table><thead><tr><th>VALOR TDJ</th><th>INTERESES DISPONIBLES ANTES</th><th>APLICADO A INTERESES</th><th>APLICADO A IMPUESTO</th><th>APLICADO A SANCIÓN</th><th>EXCEDENTE</th></tr></thead><tbody><tr><td>${dinero(valor)}</td><td>${dinero(interesAntes)}</td><td>${dinero(aplicadoIntereses)}</td><td>${dinero(detalle?.aplicado?.impuesto||0)}</td><td>${dinero(detalle?.aplicado?.sancion||0)}</td><td>${dinero(detalle?.excedente??detalle?.aplicado?.excedente??0)}</td></tr></tbody></table><div class="pdf-regla-tdj-minimo"><b>REGLA ESPECIAL:</b> TODO TDJ ENTERO MAYOR QUE $0 Y MENOR O IGUAL A $1.000 PRIORIZA INTERESES. SI NO HAY INTERÉS DISPONIBLE, SE IMPUTA A IMPUESTO; SI NO EXISTEN INTERESES NI IMPUESTO, SE ATIENDE SANCIÓN. EN ESTE TÍTULO, ${dinero(valor)} FUE IMPUTADO CON ESA REGLA.</div><table><thead><tr><th>VENCIMIENTO DE SOPORTE</th><th>INTERESES IMPUTADOS</th><th>SALDO</th></tr></thead><tbody>${filasVto}</tbody></table></section>`;
}
function tablaInteresesTDJ(detalle,pagoFecha,contexto={}){
  const valorTDJ=valorTDJMinimoDesdeContexto(detalle,contexto);
  const esTDJMinimo=esTDJMinimoDetalle(detalle,contexto);
  const filas=(detalle?.interesesPorCuota||[]).filter(t=>Number(t.capitalBase||0)>0||Number(t.interes||0));
  if(!filas.length && esTDJMinimo){
    const tasa=detalle?.tasaVisible==null?"—":tasaPdfArt45(detalle,detalle.tasaVisible);
    const aplicado=Number(detalle?.aplicado?.intereses||valorTDJ||0);
    return `<section class="pdf-intereses pdf-tdj-minimo"><h3>CÁLCULO / IMPUTACIÓN ESPECIAL TDJ ≤ $1.000</h3><table><thead><tr><th>CONCEPTO</th><th>CAPITAL BASE</th><th>FECHA VENCIMIENTO</th><th>FECHA TDJ</th><th>DÍAS</th><th>TASA</th><th>VALOR</th></tr></thead><tbody><tr><td>IMPUTACIÓN EXCLUSIVA A INTERESES</td><td>${dinero(0)}</td><td>—</td><td>${escPdf(fechaVisible(detalle?.pago?.fecha||pagoFecha||""))}</td><td>0</td><td>${tasa}</td><td>${dinero(aplicado)}</td></tr></tbody><tfoot><tr><th colspan="6">TOTAL IMPUTADO A INTERESES</th><th>${dinero(aplicado)}</th></tr></tfoot></table><div class="pdf-regla-tdj-minimo"><b>REGLA ESPECIAL:</b> TODO TDJ ENTERO MAYOR QUE $0 Y MENOR O IGUAL A $1.000 SE IMPUTA EXCLUSIVAMENTE A INTERESES.</div></section>`;
  }
  if(!filas.length)return "";
  const rows=filas.map(t=>`<tr><td>${escPdf(t.cuota??"")}</td><td>${dinero(t.capitalBase||0)}</td><td>${escPdf(fechaVisible(t.fechaVencimiento||""))}</td><td>${escPdf(fechaVisible(t.fechaPago||pagoFecha||""))}</td><td>${Number(t.dias||0)}</td><td>${t.tasa==null?"—":tasaPdfArt45(x,Number(t.tasa)*100)}</td><td>${dinero(t.interes||0)}</td></tr>`).join("");
  const total=filas.reduce((a,t)=>a+Number(t.interes||0),0);
  const regla=esTDJMinimo?`<div class="pdf-regla-tdj-minimo"><b>REGLA ESPECIAL TDJ ≤ $1.000:</b> EL TÍTULO DE ${dinero(valorTDJ)} SE IMPUTA EXCLUSIVAMENTE A INTERESES. <b>APLICADO A INTERESES: ${dinero(detalle?.aplicado?.intereses||0)}</b>.</div>`:"";
  return `<section class="pdf-intereses"><h3>CÁLCULO DE INTERESES POR CUOTA</h3><table><thead><tr><th>CUOTA</th><th>CAPITAL BASE</th><th>FECHA VENCIMIENTO</th><th>FECHA PAGO / TDJ</th><th>DÍAS</th><th>TASA</th><th>INTERÉS</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th colspan="6">TOTAL INTERESES CALCULADOS</th><th>${dinero(total)}</th></tr></tfoot></table>${regla}</section>`;
}
function bloqueActualizacionSancionTDJ(detalle,etiqueta){
  const tramos=detalle?.actualizacionSancion?.tramos||[];
  const eventos1419=(detalle?.actualizacionSancion?.eventos||[]).filter(e=>String(e.beneficio||"").toUpperCase().includes("DECRETO 1419"));
  if(!tramos.length&&!eventos1419.length)return "";
  const rows=tramos.map(t=>`<tr><td>${escPdf(t.anio)}</td><td>${escPdf(fechaVisible(t.desde))}</td><td>${escPdf(t.anioInflacion||Number(t.anio||0)-1)}</td><td>${dinero(t.saldoAntes||0)}</td><td>${Number(t.ipcPorcentaje||0).toFixed(3)}%</td><td>${dinero(t.actualizacion||0)}</td><td>${dinero(t.saldoDespues||0)}</td></tr>`).join("");
  const total=tramos.reduce((a,t)=>a+Number(t.actualizacion||0),0);
  const tablaActualizacion=tramos.length?`<table><thead><tr><th>AÑO</th><th>FECHA APLICACIÓN</th><th>AÑO IPC</th><th>VALOR ANTERIOR</th><th>IPC</th><th>ACTUALIZACIÓN</th><th>VALOR DESPUÉS</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th colspan="5">TOTAL ACTUALIZACIÓN</th><th>${dinero(total)}</th><th></th></tr></tfoot></table>`:"<div class='pdf-descripcion'>No hubo actualización anual de sanción en este pago o título.</div>";
  const tablaReduccion=eventos1419.length?`<h3>REDUCCIÓN DE SANCIÓN — DECRETO 1419 — ${escPdf(etiqueta)}</h3><table><thead><tr><th>SANCIÓN ANTES DE REDUCIR</th><th>ACTUALIZACIÓN PREVIA</th><th>PORCENTAJE A PAGAR</th><th>VALOR AL 15 %</th><th>SANCIÓN MÍNIMA</th><th>SANCIÓN APLICADA</th></tr></thead><tbody>${eventos1419.map(e=>{const antes=Number(e.saldoAntesReduccion??e.saldoAntes??0),final=Number(e.saldoDespuesReduccion??e.saldoDespues??0);return `<tr><td>${dinero(antes)}</td><td>${dinero(e.actualizacionPrevia||0)}</td><td>${Number(e.porcentajeReduccion??e.porcentaje??15).toFixed(2)}%</td><td>${dinero(e.valorReducido??(antes*Number(e.porcentajeReduccion??e.porcentaje??15)/100))}</td><td>${dinero(e.sancionMinima||0)}</td><td>${dinero(final)}</td></tr>`;}).join("")}</tbody></table>`:"";
  return `<section class="pdf-actualizacion-sancion"><h3>ACTUALIZACIÓN DE SANCIÓN — ${escPdf(etiqueta)}</h3><div class="pdf-descripcion">Se muestra el año de actualización, IPC, valor anterior, actualización y saldo posterior.</div>${tablaActualizacion}${tablaReduccion}</section>`;
}
function bloqueSancionDeclaracion1419TDJ(detalle,o){
  const tipo=String(detalle?.tipoAplicado||detalle?.pago?.tipo||"").toUpperCase();
  if(!tipo.includes("DECRETO 1419")||!tipo.includes("ART. 10"))return "";
  const declarada=Number(o?.valorSancion||0),reconocida=Number(detalle?.deudaAntes?.sancion||0);
  if(declarada<=0&&reconocida<=0)return "";
  return `<div class="pdf-descripcion"><b>SANCIÓN — ARTÍCULO 10:</b> valor registrado para la declaración presentada: ${dinero(declarada)}. Valor reconocido antes de aplicar este pago o título: ${dinero(reconocida)}. No se vuelve a aplicar la reducción del 15 % al momento del pago.</div>`;
}
function bloqueSoporteTDJMinimoDesdeAplicacion(a,detalle,o){
  const valor=Number(a?.valorAntes||0);
  if(!Number.isInteger(valor)||valor<=0||valor>1000)return "";
  const aplicadoIntereses=Number(a?.aplicadoIntereses??detalle?.aplicado?.intereses??0);
  const aplicadoImpuesto=Number(a?.aplicadoImpuesto??detalle?.aplicado?.impuesto??0);
  const aplicadoSancion=Number(a?.aplicadoSancion??detalle?.aplicado?.sancion??0);
  const aplicadoTotal=Number(a?.aplicado??detalle?.aplicado?.total??(aplicadoIntereses+aplicadoImpuesto+aplicadoSancion));
  const tasa=detalle?.tasaVisible==null?"—":tasaPdfArt45(detalle,detalle.tasaVisible);
  const fecha=fechaVisible(a?.fecha||detalle?.pago?.fecha||"");
  const destino=aplicadoIntereses>0?"INTERESES":(aplicadoSancion>0?"SANCIÓN":(aplicadoImpuesto>0?"IMPUESTO":"SIN DEUDA APLICABLE"));
  const vtos=(detalle?.aplicacionesVto||[]).filter(v=>Number(v?.aplicado||0)>0||Number(v?.aplicadoIntereses||0)>0||Number(v?.aplicadoSancion||0)>0);
  const filas=vtos.length
    ?vtos.map(v=>{const vv=(o?.vencimientos||[]).find(x=>x.id===v.id);return `<tr><td>${escPdf(vv?.fecha||v.id||"")}</td><td>${dinero(v.aplicado||0)}</td><td>${dinero(v.aplicadoIntereses||0)}</td><td>${dinero(v.aplicadoSancion||0)}</td><td>${dinero(v.saldo||0)}</td></tr>`;}).join("")
    :`<tr><td>${escPdf(fecha)}</td><td>${dinero(aplicadoImpuesto)}</td><td>${dinero(aplicadoIntereses)}</td><td>${dinero(aplicadoSancion)}</td><td>${dinero(a?.saldoDespuesSoporte?.total ?? a?.saldoObligacion ?? detalle?.saldo?.total ?? 0)}</td></tr>`;
  const deudaAntesImpuesto=Number(a?.deudaAntesSoporte?.impuesto??detalle?.deudaAntes?.impuesto??0);
  const deudaAntesIntereses=Number(a?.deudaAntesSoporte?.intereses??detalle?.deudaAntes?.intereses??0);
  const deudaAntesSancion=Number(a?.deudaAntesSoporte?.sancion??detalle?.deudaAntes?.sancion??0);
  const saldoImpuesto=Number(a?.saldoDespuesSoporte?.impuesto??detalle?.saldo?.impuesto??0);
  const saldoIntereses=Number(a?.saldoDespuesSoporte?.intereses??detalle?.saldo?.intereses??0);
  const saldoSancion=Number(a?.saldoDespuesSoporte?.sancion??detalle?.saldo?.sancion??0);
  const saldoTotal=Number(a?.saldoDespuesSoporte?.total??a?.saldoObligacion??detalle?.saldo?.total??0);
  return `<section class="pdf-intereses pdf-tdj-minimo pdf-tdj-minimo-canonico"><h3>LIQUIDACIÓN / IMPUTACIÓN DEL TDJ ≤ $1.000</h3><table><thead><tr><th>TDJ</th><th>FECHA TDJ</th><th>VALOR TÍTULO</th><th>TASA</th><th>DESTINO</th><th>APLICADO TOTAL</th></tr></thead><tbody><tr><td>${escPdf(a?.titulo||detalle?.pago?.tdj||"")}</td><td>${escPdf(fecha)}</td><td>${dinero(valor)}</td><td>${tasa}</td><td>${destino}</td><td>${dinero(aplicadoTotal)}</td></tr></tbody></table><table><thead><tr><th></th><th>DEUDA ANTES</th><th>APLICADO</th><th>SALDO DESPUÉS</th></tr></thead><tbody><tr><td>IMPUESTO</td><td>${dinero(deudaAntesImpuesto)}</td><td>${dinero(aplicadoImpuesto)}</td><td>${dinero(saldoImpuesto)}</td></tr><tr><td>INTERESES</td><td>${dinero(deudaAntesIntereses)}</td><td>${dinero(aplicadoIntereses)}</td><td>${dinero(saldoIntereses)}</td></tr><tr><td>SANCIÓN</td><td>${dinero(deudaAntesSancion)}</td><td>${dinero(aplicadoSancion)}</td><td>${dinero(saldoSancion)}</td></tr><tr><td><b>TOTAL</b></td><td><b>${dinero(deudaAntesImpuesto+deudaAntesIntereses+deudaAntesSancion)}</b></td><td><b>${dinero(aplicadoTotal)}</b></td><td><b>${dinero(saldoTotal)}</b></td></tr></tbody></table><div class="pdf-regla-tdj-minimo"><b>REGLA ESPECIAL:</b> TODO TDJ ENTERO MAYOR QUE $0 Y MENOR O IGUAL A $1.000 PRIORIZA INTERESES. SI EL INTERÉS DISPONIBLE NO ALCANZA, EL REMANENTE SE IMPUTA A IMPUESTO; SOLO SI NO EXISTEN INTERESES NI IMPUESTO PENDIENTE SE ATIENDE SANCIÓN. EL TÍTULO DE ${dinero(valor)} NO SE CONVIERTE EN ENDOSO MIENTRAS EXISTA DEUDA APLICABLE.</div><table><thead><tr><th>VENCIMIENTO DE SOPORTE</th><th>IMPUESTO APLICADO</th><th>INTERESES IMPUTADOS</th><th>SANCIÓN APLICADA</th><th>SALDO</th></tr></thead><tbody>${filas}</tbody><tfoot><tr><th>TOTAL</th><th>${dinero(aplicadoImpuesto)}</th><th>${dinero(aplicadoIntereses)}</th><th>${dinero(aplicadoSancion)}</th><th>${dinero(saldoTotal)}</th></tr></tfoot></table></section>`;
}
function fechaMasAnosTDJ(iso,anios){
  const base=fechaISO(iso)||"";
  if(!base)return "";
  const [y,m,d]=base.slice(0,10).split("-").map(Number);
  if(!y||!m||!d)return "";
  const ultimo=new Date(Date.UTC(y+Number(anios||0),m,0)).getUTCDate();
  return `${y+Number(anios||0)}-${String(m).padStart(2,"0")}-${String(Math.min(d,ultimo)).padStart(2,"0")}`;
}

function fechaMasDiasTDJ(iso,dias){
  const base=fechaISO(iso)||"";
  if(!base)return "";
  const d=new Date(`${base}T00:00:00Z`);
  if(Number.isNaN(d.getTime()))return "";
  d.setUTCDate(d.getUTCDate()+Number(dias||0));
  return d.toISOString().slice(0,10);
}

function detalleSuspensionInteresesOficialTDJ(x,d){
  const auto=fechaISO(d.fechaAutoAdmisorio)||"";
  const prov=fechaISO(d.fechaProvidenciaDefinitiva)||"";
  const pago=fechaISO(x.pago?.fecha)||"";
  if(!auto||!pago)return [];

  const finDos=fechaMasAnosTDJ(auto,2);
  const inicioSusp=fechaMasDiasTDJ(finDos,1);
  const finSusp=prov?fechaMasDiasTDJ(prov,-1):"";
  const detalleCuotas=Array.isArray(x.interesesPorCuota)?x.interesesPorCuota:[];
  const fuente=detalleCuotas.length?detalleCuotas:[{vto:"GENERAL",capitalBase:x.deudaAntes?.impuesto||0,fechaVencimiento:x.pago?.fecha||"",tramos:Array.isArray(x.tramosInteres)?x.tramosInteres:[]}];

  const salida=[];
  for(const cuota of fuente){
    // El motor oficial ahora expone expresamente `tramos` en cada cuota.
    // También reconstruimos desde tramoInteres1/suspensión/tramoInteres2 para
    // mantener compatibilidad con resultados generados por versiones previas.
    let ts=Array.isArray(cuota.tramos)?cuota.tramos.slice():[];
    if(!ts.length){
      if(Array.isArray(cuota.tramoInteres1))ts.push(...cuota.tramoInteres1);
      if(cuota.tramoSuspension)ts.push(cuota.tramoSuspension);
      if(Array.isArray(cuota.tramoInteres2))ts.push(...cuota.tramoInteres2);
    }
    const susp=ts.find(t=>t.tipo==="SUSPENSION_INTERESES")||null;
    const normales=ts.filter(t=>t.tipo!=="SUSPENSION_INTERESES" && Number.isFinite(Number(t.valor??0)));
    const vto=cuota.fechaVencimiento||normales[0]?.desde||"";
    const vtoTxt=vto||cuota.vto||"GENERAL";

    if(susp){
      const primer=Array.isArray(cuota.tramoInteres1)&&cuota.tramoInteres1.length
        ?cuota.tramoInteres1
        :normales.filter(t=>String(t.desde||"")<inicioSusp);
      const segundo=Array.isArray(cuota.tramoInteres2)&&cuota.tramoInteres2.length
        ?cuota.tramoInteres2
        :normales.filter(t=>String(t.desde||"")>=String(prov||""));
      const interes1=Number(cuota.interes1||0)>0?Number(cuota.interes1):primer.reduce((a,t)=>a+Number(t.valor||0),0);
      const dias1=Number(cuota.diasInteres1||0)>0?Number(cuota.diasInteres1):primer.reduce((a,t)=>a+Number(t.dias||0),0);
      const interes2=Number(cuota.interes2||0)>0?Number(cuota.interes2):segundo.reduce((a,t)=>a+Number(t.valor||0),0);
      const dias2=Number(cuota.diasInteres2||0)>0?Number(cuota.diasInteres2):segundo.reduce((a,t)=>a+Number(t.dias||0),0);
      const tasa1=primer.length?Number(primer[0].tasa??0):0;
      const tasa2=segundo.length?Number(segundo[0].tasa??0):0;
      const diasSusp=Number(cuota.diasSuspension||susp.dias||0);
      salida.push({vto:vtoTxt,cuota:cuota.cuota||"",capitalBase:Number(cuota.capitalBase||0),auto,finDos,inicioSusp,finSusp,prov,pago,
        tramo:"PRIMER TRAMO DE INTERESES",desde:primer[0]?.desde||vto,hasta:finDos,dias:dias1,tasa:tasa1,interes:interes1,estado:"INTERESES CAUSADOS"});
      salida.push({vto:vtoTxt,cuota:cuota.cuota||"",capitalBase:Number(cuota.capitalBase||0),auto,finDos,inicioSusp,finSusp,prov,pago,
        tramo:"SUSPENSIÓN DE INTERESES",desde:inicioSusp,hasta:finSusp||fechaMasDiasTDJ(prov,-1)||prov,dias:diasSusp,tasa:null,interes:0,estado:"SIN CAUSACIÓN DE INTERESES"});
      if(segundo.length){
        salida.push({vto:vtoTxt,cuota:cuota.cuota||"",capitalBase:Number(cuota.capitalBase||0),auto,finDos,inicioSusp,finSusp,prov,pago,
          tramo:"SEGUNDO TRAMO DE INTERESES",desde:segundo[0]?.desde||prov,hasta:segundo[segundo.length-1]?.hasta||pago,dias:dias2,tasa:tasa2,interes:interes2,estado:"INTERESES REANUDADOS"});
      }
    }else{
      const interes=Number(cuota.interes||0)>0?Number(cuota.interes):normales.reduce((a,t)=>a+Number(t.valor||0),0);
      const dias=Number(cuota.dias||0)>0?Number(cuota.dias):normales.reduce((a,t)=>a+Number(t.dias||0),0);
      const first=normales[0]||{};
      const last=normales[normales.length-1]||first;
      salida.push({vto:vtoTxt,cuota:cuota.cuota||"",capitalBase:Number(cuota.capitalBase||0),auto,finDos,inicioSusp,finSusp,prov,pago,
        tramo:"INTERESES — SIN SUSPENSIÓN",desde:first.desde||vto,hasta:last.hasta||pago,dias,tasa:first.tasa==null?null:Number(first.tasa),interes,estado:"INTERESES CAUSADOS"});
    }
  }
  return salida;
}

function tablaInteresesPdfTDJ(x,r){
  const detallePago=Array.isArray(x?.interesesPorCuota)?x.interesesPorCuota:[];
  const detalleCorte=Array.isArray(r?.interesesPorCuota)?r.interesesPorCuota:[];
  const p=x?.pago||{};
  const esCorteInformativo=Number(p.valor||0)===0 && Boolean(fechaISO(p.fecha)) && !String(p.recibo||"").trim() && !String(p.tdj||"").trim();
  const filas=detallePago.length?detallePago:(esCorteInformativo?detalleCorte:[]);
  const interesDirecto=t=>Number(t?.interes??t?.valor??0);
  const interesAnidado=t=>{
    const grupos=[];
    if(Array.isArray(t?.tramos))grupos.push(...t.tramos);
    if(Array.isArray(t?.tramoInteres1))grupos.push(...t.tramoInteres1);
    if(Array.isArray(t?.tramoInteres2))grupos.push(...t.tramoInteres2);
    if(t?.tramoSuspension)grupos.push(t.tramoSuspension);
    return grupos.reduce((s,z)=>s+Math.max(0,Number(z?.valor??z?.interes??0)),0);
  };
  const capitalFila=t=>{
    const vtoRef=(r?.vencimientos||[]).find(v=>v?.id===t?.vto)||null;
    return Number(t?.capitalBase||t?.base||vtoRef?.saldo||vtoRef?.impuesto||0);
  };
  const interesesCalculados=filas.map(t=>{const directo=interesDirecto(t);return directo>0?directo:(esCorteInformativo?interesAnidado(t):0);});
  if(esCorteInformativo&&filas.length&&interesesCalculados.every(v=>v<=0)){
    const totalCorte=Math.max(0,Number(r?.intereses||x?.interesLiquidado||x?.interesGenerado||0));
    if(totalCorte>0){const bases=filas.map(capitalFila);const baseTotal=bases.reduce((s,v)=>s+Math.max(0,v),0);if(filas.length===1)interesesCalculados[0]=totalCorte;else if(baseTotal>0)filas.forEach((_,i)=>{interesesCalculados[i]=totalCorte*(Math.max(0,bases[i])/baseTotal);});}
  }
  let rows="";
  if(filas.length){rows=filas.map((t,i)=>{const vtoRef=(r?.vencimientos||[]).find(v=>v?.id===t?.vto)||null;const cuota=t?.cuota??t?.vto??vtoRef?.numero??(i+1);const capital=Number(t?.capitalBase??t?.base??vtoRef?.saldo??vtoRef?.impuesto??0);const fechaVto=t?.fechaVencimiento||vtoRef?.fecha||"";const fechaPago=t?.fechaPago||p.fecha||(esCorteInformativo?r?.fechaCorte||"":"");const dias=Number(t?.dias||0);const tasa=t?.tasa!=null?(tasaPdfArt45(x,Number(t.tasa)*100)):(x?.tasaVisible!=null?tasaPdfArt45(x,x.tasaVisible):"—");const interes=Number(interesesCalculados[i]||0);return `<tr><td>${escPdf(cuota)}</td><td>${dinero(capital)}</td><td>${escPdf(fechaVisible(fechaVto))}</td><td>${escPdf(fechaVisible(fechaPago))}</td><td>${dias}</td><td>${tasa}</td><td>${dinero(interes)}</td></tr>`;}).join("");}
  else{rows=(r?.vencimientos||[]).map(v=>`<tr><td>${escPdf(v?.numero||"")}</td><td>${dinero(0)}</td><td>${escPdf(fechaVisible(v?.fecha||""))}</td><td>${escPdf(fechaVisible(p.fecha||""))}</td><td>0</td><td>${x?.tasaVisible==null?"—":tasaPdfArt45(x,x.tasaVisible)}</td><td>${dinero(0)}</td></tr>`).join("");}
  const total=filas.length?interesesCalculados.reduce((s,v)=>s+Number(v||0),0):(esCorteInformativo?Number(r?.intereses||x?.interesLiquidado||x?.interesGenerado||0):Number(x?.interesGenerado||0));
  return `<div class="pdf-intereses"><h3>CÁLCULO DE INTERESES POR CUOTA</h3><table><thead><tr><th>CUOTA</th><th>CAPITAL BASE</th><th>FECHA VENCIMIENTO</th><th>FECHA PAGO / TDJ</th><th>DÍAS</th><th>TASA</th><th>INTERÉS</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th colspan="6">TOTAL INTERESES DEL PAGO</th><th>${dinero(total)}</th></tr></tfoot></table></div>`;
}

function bloqueSuspensionInteresesPdfTDJ(x,d,i){
  const detalles=detalleSuspensionInteresesOficialTDJ(x,d);
  if(!detalles.length)return "";
  const t0=detalles[0];
  const susp=detalles.find(t=>t.tramo==="SUSPENSIÓN DE INTERESES");
  const haySusp=!!susp;
  const diasSusp=haySusp?Number(susp.dias||0):0;
  const nota=haySusp
    ? `Auto admisorio: ${fechaVisible(t0.auto)} · cumplimiento de 2 años: ${fechaVisible(t0.finDos)} · suspensión desde: ${fechaVisible(t0.inicioSusp)} · días de suspensión: ${diasSusp} · ejecutoria y reanudación: ${fechaVisible(t0.prov)}.`
    : `No se configura suspensión en este pago. Auto admisorio: ${fechaVisible(t0.auto)} · cumplimiento de 2 años: ${fechaVisible(t0.finDos)} · providencia definitiva: ${fechaVisible(t0.prov)}.`;
  const resumen=`<div class="pdf-suspension-resumen">
    <div><b>AUTO ADMISORIO</b><span>${fechaVisible(t0.auto)}</span></div>
    <div><b>CUMPLE 2 AÑOS</b><span>${fechaVisible(t0.finDos)}</span></div>
    <div><b>INICIO SUSPENSIÓN</b><span>${haySusp?fechaVisible(t0.inicioSusp):"—"}</span></div>
    <div><b>FIN SUSPENSIÓN</b><span>${haySusp?fechaVisible(t0.finSusp):"—"}</span></div>
    <div><b>EJECUTORIA / REANUDACIÓN</b><span>${fechaVisible(t0.prov)}</span></div>
    <div><b>DÍAS SUSPENDIDOS</b><span>${haySusp?diasSusp:0}</span></div>
  </div>`;
  const rows=detalles.map(t=>`<tr>
    <td>${escPdf(t.tramo)}</td><td>${escPdf(fechaVisible(t.desde))}</td><td>${escPdf(fechaVisible(t.hasta))}</td>
    <td>${Number(t.dias||0)}</td><td>${t.tasa==null?"—":tasaPdfArt45(x,Number(t.tasa)*100)}</td><td>${dinero(t.interes||0)}</td><td>${escPdf(t.estado)}</td>
  </tr>`).join("");
  const total=detalles.reduce((a,t)=>a+Number(t.interes||0),0);
  return `<div class="pdf-suspension-intereses"><h3>DESGLOSE DE INTERESES — LIQUIDACIÓN OFICIAL — ART. 634 PARÁGRAFO 2 E.T. — PAGO ${Number(i)+1}</h3><div class="pdf-suspension-descripcion">${escPdf(nota)} Los intereses se causan hasta el cumplimiento de los dos años; desde el día siguiente se suspende su causación hasta la ejecutoria de la providencia definitiva y, cuando corresponde, se reanudan desde dicha ejecutoria hasta el pago.</div>${resumen}<table><thead><tr><th>FASE</th><th>DESDE</th><th>HASTA</th><th>DÍAS</th><th>TASA</th><th>VALOR INTERÉS</th><th>ESTADO</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th colspan="5">TOTAL INTERESES CAUSADOS DEL PAGO</th><th>${dinero(total)}</th><th></th></tr></tfoot></table></div>`;
}

function bloqueActualizacionSancionPdfTDJ(x,i){
  const tramos=Array.isArray(x.actualizacionSancion?.tramos)?x.actualizacionSancion.tramos:[];
  const eventos1419=(x.actualizacionSancion?.eventos||[]).filter(e=>String(e.beneficio||"").toUpperCase().includes("DECRETO 1419"));
  if(!tramos.length&&!eventos1419.length)return "";
  const rows=tramos.map(t=>`<tr><td>${escPdf(t.anio)}</td><td>${escPdf(fechaVisible(t.desde))}</td><td>${Number(t.anioInflacion??(Number(t.anio||0)-1))}</td><td>${dinero(t.saldoAntes??t.saldoInicial??0)}</td><td>${Number(t.ipcPorcentaje||0).toFixed(3)}%</td><td>${dinero(t.actualizacion||0)}</td><td>${dinero(t.saldoDespues??t.saldoFinal??0)}</td></tr>`).join("");
  const total=tramos.reduce((a,t)=>a+Number(t.actualizacion||0),0);
  const tablaActualizacion=tramos.length?`<table><thead><tr><th>AÑO DE ACTUALIZACIÓN</th><th>FECHA DE APLICACIÓN</th><th>AÑO IPC</th><th>VALOR ANTERIOR</th><th>IPC</th><th>ACTUALIZACIÓN</th><th>VALOR DESPUÉS</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th colspan="5">TOTAL ACTUALIZACIÓN DE ESTE PAGO</th><th>${dinero(total)}</th><th></th></tr></tfoot></table>`:"<div class='pdf-actualizacion-descripcion'>No hubo actualización anual de sanción en este pago.</div>";
  const tablaReduccion=eventos1419.length?`<h3>REDUCCIÓN DE SANCIÓN — DECRETO 1419 — PAGO ${Number(i)+1}</h3><table><thead><tr><th>SANCIÓN ANTES DE REDUCIR</th><th>ACTUALIZACIÓN PREVIA</th><th>PORCENTAJE A PAGAR</th><th>VALOR AL 15 %</th><th>SANCIÓN MÍNIMA</th><th>SANCIÓN APLICADA</th></tr></thead><tbody>${eventos1419.map(e=>{const antes=Number(e.saldoAntesReduccion??e.saldoAntes??0),final=Number(e.saldoDespuesReduccion??e.saldoDespues??0);return `<tr><td>${dinero(antes)}</td><td>${dinero(e.actualizacionPrevia||0)}</td><td>${Number(e.porcentajeReduccion??e.porcentaje??15).toFixed(2)}%</td><td>${dinero(e.valorReducido??(antes*Number(e.porcentajeReduccion??e.porcentaje??15)/100))}</td><td>${dinero(e.sancionMinima||0)}</td><td>${dinero(final)}</td></tr>`;}).join("")}</tbody></table>`:"";
  return `<div class="pdf-actualizacion-sancion"><h3>ACTUALIZACIÓN DE SANCIÓN — PAGO ${Number(i)+1}</h3><div class="pdf-actualizacion-descripcion">La actualización se aplica el 1 de enero de cada vigencia que corresponda, utilizando el 100 % del IPC del año inmediatamente anterior. No se prorratea por días. La fecha mostrada corresponde a la fecha efectiva de aplicación y el año IPC identifica la inflación utilizada.</div>${tablaActualizacion}${tablaReduccion}</div>`;
}

function bloqueSancionDeclaracion1419PdfTDJ(x,d){
  const tipo=String(x?.tipoAplicado||x?.pago?.tipo||"").toUpperCase();
  if(!tipo.includes("DECRETO 1419")||!tipo.includes("ART. 10"))return "";
  const declarada=Number(d?.valorSancion||0),reconocida=Number(x?.deudaAntes?.sancion||0);
  if(declarada<=0&&reconocida<=0)return "";
  return `<div class="pdf-actualizacion-descripcion"><b>SANCIÓN — ARTÍCULO 10:</b> valor registrado para la declaración presentada: ${dinero(declarada)}. Valor de sanción reconocido antes de aplicar este pago: ${dinero(reconocida)}. El pago conserva la sanción declarada; no se vuelve a reducir al 15 % en esta etapa.</div>`;
}


function bloqueDetallePagoDIANTDJ(x,i,d,r){
  /*
   * REAJUSTE 16.32.5 — PDF / aplicación por vencimiento.
   * Un vencimiento que ya quedó totalmente cancelado en un pago anterior
   * no debe volver a aparecer en las aplicaciones posteriores.
   *
   * La regla se aplica únicamente a la representación del PDF: no modifica
   * la trazabilidad ni los saldos internos del motor.
   */
  const vencimientosCanceladosAntes=new Set();
  for(const previo of (r.detalle||[]).slice(0,i)){
    for(const a of (previo.aplicacionesVto||[])){
      const aplicadoPrevio=Number(a.aplicado||0)+Number(a.aplicadoIntereses||0)+Number(a.aplicadoSancion||0);
      const saldoPrevio=Number(a.saldo||0);
      if(aplicadoPrevio>0 && saldoPrevio<=0) vencimientosCanceladosAntes.add(a.id);
    }
  }

  const vtos=(x.aplicacionesVto||[])
    .filter(a=>!vencimientosCanceladosAntes.has(a.id))
    .filter(a=>Number(a.aplicado||0)>0 || Number(a.aplicadoIntereses||0)>0 || Number(a.aplicadoSancion||0)>0 || Number(a.saldo||0)>0)
    .map(a=>{const v=r.vencimientos.find(z=>z.id===a.id);return {id:a.id,fecha:v?.fecha||"",aplicado:a.aplicado||0,saldo:a.saldo||0};});
  const impuestoBase=x.deudaAntes?.impuesto||0;
  const vtoPrincipal=vtos[0]||{};
  const rows=vtos.length?vtos.map(v=>`<tr><td>${escPdf(v.id)}</td><td>${escPdf(fechaVisible(v.fecha))}</td><td>${dinero(v.aplicado)}</td><td>${dinero(v.saldo)}</td></tr>`).join(""):"<tr><td colspan='4'>Sin aplicación por vencimiento</td></tr>";
  // Identificador del documento de pago: se prioriza el RECIBO DE PAGO;
  // si no existe, se utiliza el número TDJ. No se inventa ningún número.
  const reciboPago=String(x.pago?.recibo||"").trim();
  const tdj=String(x.pago?.tdj||"").trim();
  const identificadorPago=reciboPago
    ? {etiqueta:"RECIBO DE PAGO",valor:reciboPago}
    : tdj
      ? {etiqueta:"TDJ",valor:tdj}
      : {etiqueta:"RECIBO DE PAGO",valor:""};
  return `<article class="pdf-liquidacion pdf-detalle-dian"><div class="pdf-marca"><div aria-hidden="true"></div><div class="pdf-titulo">LIQUIDADOR OBLIGACIONES<div>DETALLE DEL PAGO</div></div><div class="pdf-generado">Generado: ${fechaVisible(hoyISO())}</div></div>
  <div class="pdf-datos"><div class="pdf-dato"><b>AÑO</b><strong>${escPdf(d.anio)}</strong></div><div class="pdf-dato"><b>CONCEPTO</b><strong>${escPdf(d.concepto)}</strong></div><div class="pdf-dato"><b>PERÍODO</b><strong>${escPdf(d.periodo)}</strong></div><div class="pdf-dato"><b>NIT</b><strong>${escPdf(d.nit)}</strong></div><div class="pdf-dato"><b>D.V.</b><strong>${escPdf(calcularDvNITTDJ(d.nit))}</strong></div><div class="pdf-dato ancho-2"><b>RAZÓN SOCIAL</b><strong>${escPdf(d.razonSocial)}</strong></div><div class="pdf-dato"><b>TIPO DE LIQUIDACIÓN</b><strong>${escPdf(d.tipoLiquidacion||"")}</strong></div><div class="pdf-dato"><b>FECHA DE PRESENTACIÓN/SANCIÓN</b><strong>${escPdf(fechaVisible(d.fechaSancion))}</strong></div><div class="pdf-dato ancho-2"><b>FECHA VENCIMIENTO PARA DECLARAR</b><strong>${escPdf(fechaVisible(d.fechaVencimientoDeclarar))}</strong></div><div class="pdf-dato"><b>TASA A APLICAR</b><strong class="pdf-tasa">${x.tasaVisible==null?"—":tasaPdfArt45(x,x.tasaVisible)}</strong></div></div>
  <div class="pdf-obligacion"><div class="pdf-fila"><div class="pdf-celda"><b>VALOR IMPUESTO / DEUDA</b><strong>${dinero(impuestoBase)}</strong></div><div class="pdf-celda"><b>FECHA VENCIMIENTO</b><strong>${escPdf(fechaVisible(vtoPrincipal.fecha||r.vencimientos[0]?.fecha||""))}</strong></div><div class="pdf-celda"><b>FECHA PREVISTA DE PAGO</b><strong>${escPdf(fechaVisible(x.pago.fecha))}</strong></div><div class="pdf-celda"><b>¿TIENE SANCIÓN?</b><strong>${escPdf(d.tieneSancion)}</strong></div></div><div class="pdf-fila"><div class="pdf-celda"><b>${identificadorPago.etiqueta}</b><strong>${escPdf(identificadorPago.valor)}</strong></div><div class="pdf-celda pdf-observaciones" style="grid-column:span 3"><b>OBSERVACIONES</b><strong>${escPdf(x.pago.observacion||`PAGO N°${i+1} — ${x.pago.tipo||"TASA DIAN"}`)}</strong></div></div></div>
  <div class="pdf-beneficio"><b>TIPO DE TASA/BENEFICIO:</b> ${escPdf(x.tipoAplicado||"TASA DIAN")} · ${escPdf(x.notaBeneficio||"TASA DIAN ordinaria")}</div>
  ${tablaInteresesPdfTDJ(x,r)}
  ${String(d.tipoLiquidacion||"").toUpperCase()==="OFICIAL"?bloqueSuspensionInteresesPdfTDJ(x,d,i):""}
  ${bloqueActualizacionSancionPdfTDJ(x,i)}
  ${bloqueSancionDeclaracion1419PdfTDJ(x,d)}
  <div class="pdf-pago"><div class="pdf-pago-titulo" style="background:#d9f2e3">VALOR PAGO &nbsp; → &nbsp; ${dinero(x.pago.valor)}</div><table class="pdf-tabla"><thead><tr><th>CONCEPTO</th><th>DEUDA</th><th>PROPORCIÓN / APLICADO</th><th>SALDOS</th></tr></thead><tbody><tr><td>Impuesto</td><td>${dinero(x.deudaAntes?.impuesto)}</td><td>${dinero(x.aplicado?.impuesto)}</td><td>${dinero(x.saldo?.impuesto)}</td></tr><tr><td>Intereses</td><td>${dinero(x.deudaAntes?.intereses)}</td><td>${dinero(x.aplicado?.intereses)}</td><td>${dinero(x.saldo?.intereses)}</td></tr><tr><td>Sanción</td><td>${dinero(x.deudaAntes?.sancion)}</td><td>${dinero(x.aplicado?.sancion)}</td><td>${dinero(x.saldo?.sancion)}</td></tr><tr class="total"><td>TOTALES</td><td>${dinero((x.deudaAntes?.impuesto||0)+(x.deudaAntes?.intereses||0)+(x.deudaAntes?.sancion||0))}</td><td>${dinero(x.aplicado?.total)}</td><td>${dinero(x.saldo?.total)}</td></tr></tbody></table>${Number(x.excedente||x.aplicado?.excedente||0)>0?`<div class="pdf-excedente"><b>${(x.pago?.esTDJ===true||String(x.pago?.tdj||"").trim()!=="")?"EXCEDENTE DE TÍTULO":"PAGO EN EXCESO"}:</b> ${dinero(x.excedente??x.aplicado.excedente)}</div>`:""}</div>
  <div class="pdf-aplicaciones"><h3>APLICACIÓN DEL PAGO POR VENCIMIENTO</h3><table><thead><tr><th>VENCIMIENTO</th><th>FECHA</th><th>IMPUESTO APLICADO</th><th>SALDO DEL VENCIMIENTO</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="pdf-nota">La liquidación adjunta no exime al contribuyente de su responsabilidad de verificar que los valores determinados correspondan con su obligación tributaria y de efectuar el pago respectivo, conforme a los artículos 1, 6, 574 y 591 del Estatuto Tributario – Título II, Deberes y Obligaciones Formales.</div></article>`;
}

function datosPDFTDJ(o,p){
  const vtoPrincipal=(o?.vencimientos||[]).find(v=>v?.fecha) || o?.vencimientos?.[0] || {};
  return {
    nit:String($("nitGlobal")?.value||"").replace(/\D/g,""),
    razonSocial:upper($("razonGlobal")?.value||""),
    anio:o?.anio||"",
    concepto:upper(o?.concepto||""),
    periodo:o?.periodo||"",
    tipoLiquidacion:upper(o?.tipoLiquidacion||"PRIVADA"),
    fechaSancion:o?.fechaSancion||"",
    fechaAutoAdmisorio:o?.fechaAutoAdmisorio||"",
    fechaProvidenciaDefinitiva:o?.fechaProvidenciaDefinitiva||"",
    fechaVencimientoDeclarar:vtoPrincipal.fecha||"",
    tieneSancion:o?.tieneSancion||"NO"
  };
}
function bloqueDetallePagoTDJ(detalle,i,o,modo="PAGO REGISTRADO",contexto={}){
  if(!detalle)return "";
  let x=detalle;
  if(contexto?.esTDJ && contexto?.tdj){
    x={...detalle,pago:{...(detalle.pago||{}),tdj:contexto.tdj,esTDJ:true}};
  }
  const d=datosPDFTDJ(o,x.pago||{});
  const r={...x,detalle:[x],vencimientos:o?.vencimientos||[]};
  return bloqueDetallePagoDIANTDJ(x,i,d,r);
}

function detallePDFDesdeAplicacionTDJ(a,o){
  const motorDetalle=a?.detalleMotor?.detalle||[];
  const encontrado=a?.pagoId?motorDetalle.find(d=>d?.pago?.id===a.pagoId):null;
  const d=a?.detalleAplicacion||encontrado||motorDetalle.at(-1)||{};
  const pago={
    ...(d?.pago||{}),
    id:d?.pago?.id||a?.pagoId||uid("APTDJPDF"),
    tdj:d?.pago?.tdj||a?.titulo||"",
    esTDJ:true,
    fecha:d?.pago?.fecha||a?.fecha||"",
    valor:Number(d?.pago?.valor??a?.valorAntes??0)
  };
  return {
    ...d,
    pago,
    deudaAntes:{
      impuesto:Number(a?.deudaAntesSoporte?.impuesto ?? d?.deudaAntes?.impuesto ?? 0),
      intereses:Number(a?.deudaAntesSoporte?.intereses ?? d?.deudaAntes?.intereses ?? 0),
      sancion:Number(a?.deudaAntesSoporte?.sancion ?? d?.deudaAntes?.sancion ?? 0)
    },
    aplicado:{
      impuesto:Number(d?.aplicado?.impuesto??a?.aplicadoImpuesto??0),
      intereses:Number(d?.aplicado?.intereses??a?.aplicadoIntereses??0),
      sancion:Number(d?.aplicado?.sancion??a?.aplicadoSancion??0),
      total:Number(d?.aplicado?.total??a?.aplicado??0)
    },
    saldo:{
      impuesto:Number(a?.saldoDespuesSoporte?.impuesto ?? d?.saldo?.impuesto ?? 0),
      intereses:Number(a?.saldoDespuesSoporte?.intereses ?? d?.saldo?.intereses ?? 0),
      sancion:Number(a?.saldoDespuesSoporte?.sancion ?? d?.saldo?.sancion ?? 0),
      total:Number(a?.saldoDespuesSoporte?.total ?? d?.saldo?.total ?? a?.saldoObligacion ?? 0)
    },
    aplicacionesVto:Array.isArray(d?.aplicacionesVto)?d.aplicacionesVto:[],
    interesesPorCuota:Array.isArray(d?.interesesPorCuota)?d.interesesPorCuota:[],
    tipoAplicado:d?.tipoAplicado||"TASA DIAN",
    tasaVisible:d?.tasaVisible??tasaParaPagoTDJ({fecha:a?.fecha,tipo:a?.tipo||"TASA DIAN"}),
    interesLiquidado:Number(d?.interesLiquidado||0),
    excedente:Number(d?.excedente??a?.saldoTitulo??0)
  };
}

function bloqueExcedentesPorObligacionTDJPdf(o,detalles){
  const movimientos=Array.isArray(detalles)?detalles:[];
  const pagos=movimientos
    .filter(d=>d?.pago && d.pago?.esTDJ!==true && !String(d.pago?.tdj||"").trim())
    .map((d,i)=>({
      pago:i+1,
      recibo:String(d.pago?.recibo||"").trim(),
      fecha:d.pago?.fecha||"",
      valor:Number(d.pago?.valor||0),
      excedente:Math.max(0,Number(d.excedente??d.aplicado?.excedente??0))
    }));
  if(!pagos.length || !pagos.some(p=>p.excedente>0))return "";
  const total=pagos.reduce((a,p)=>a+p.excedente,0);
  const rows=pagos.map(p=>`<tr><td>PAGO ${p.pago}</td><td>${escPdf(p.recibo||"—")}</td><td>${escPdf(fechaVisible(p.fecha))}</td><td>${dinero(p.valor)}</td><td>${dinero(p.excedente)}</td></tr>`).join("");
  return `<section class="pdf-bloque pdf-excedentes-obligacion"><h2>EXCEDENTES DE PAGOS — OBLIGACIÓN ${escPdf(o?.numero||"")}</h2><table><thead><tr><th>PAGO</th><th>RECIBO</th><th>FECHA DE PAGO</th><th>VALOR PAGADO</th><th>EXCEDENTE</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th colspan="4">TOTAL EXCEDENTES DE LA OBLIGACIÓN</th><th>${dinero(total)}</th></tr></tfoot></table></section>`;
}

function valorDisponiblePagoPDFTDJ(d,o,resultado){
  const p=d?.pago||{};
  const esTDJ=p.esTDJ===true || String(p.tdj||"").trim()!=="";
  if(!esTDJ)return null;
  const titulo=String(p.tdj||"").trim();
  const fecha=fechaISO(p.fecha)||"";
  const original=(Array.isArray(o?.pagos)?o.pagos:[]).find(q=>{const qid=String(q?.id||"").trim(),qtdj=String(q?.tdj||"").trim(),qfecha=fechaISO(q?.fecha)||"",pid=String(p?.id||"").trim();return (pid&&qid===pid)||(titulo&&qtdj===titulo&&(!fecha||qfecha===fecha));});
  if(original&&Number(original.valor||0)>0)return Number(original.valor||0);
  const obligacionId=o?.id||"";
  const traz=(resultado?.resumenTitulos||[]).flatMap(rt=>Array.isArray(rt.trazabilidad)?rt.trazabilidad:[]);
  const candidatos=traz.filter(a=>{
    if(String(a.obligacionId||"")!==String(obligacionId))return false;
    if(titulo && String(a.titulo||"").trim()!==titulo)return false;
    if(fecha && fechaISO(a.fecha)!==fecha)return false;
    return Number(a.valorAntes||0)>0;
  });
  const encontrado=candidatos[0];
  return encontrado ? Number(encontrado.valorAntes||0) : null;
}

function claveAplicacionTDJPDF(a){
  return [a?.tituloId||a?.titulo||"",a?.obligacionId||"",a?.fecha||"",a?.valorAntes??"",a?.aplicado??""].join("|");
}


function fechaCorteProyeccionPDFTDJ(x){
  if((x?.detalleCronologicoFinal||[]).some(d=>d.pago?.esConsultaBeneficio276))return "";
  const corte=fechaCorteTDJ(x?.obligacion);
  if(corte)return corte;
  if((x?.detalleCronologicoFinal||[]).length)return "";
  return fechaISO((x?.estadoFinal||x?.liquidacionBase)?.fechaCorte)||hoyISO();
}

function bloqueProyeccionFechaCorteTDJ(x){
  const soloSancion=bloqueSoloSancionTDJ(x);if(soloSancion)return soloSancion;
  const o=x?.obligacion||{};
  const corte=fechaCorteProyeccionPDFTDJ(x);
  if(!corte)return "";
  const final=x?.estadoFinal||x?.liquidacionBase||{};
  const r={...final,interesesPorCuota:final.detalle?.at(-1)?.interesesPorCuota||final.interesesPorCuota||[]};
  const impuesto=Math.max(0,Number(r?.impuesto||0));
  const intereses=Math.max(0,Number(r?.intereses||0));
  const sancion=Math.max(0,Number(r?.sancion||0));
  const total=Math.max(0,Number(r?.total??(impuesto+intereses+sancion)));
  const totalPagos=(r.detalle||[]).reduce((a,x)=>a+Math.max(0,Number(x.pago?.valor||0)),0);
  const tasaInfo=tasaVisibleObligacionTDJ(o?.tipoTasa||"TASA DIAN",corte);
  const xCorte={
    pago:{id:uid("CORTE"),fecha:corte,valor:0,recibo:"",tdj:"",observacion:"PROYECCIÓN A FECHA DE CORTE",esTDJ:false},
    deudaAntes:{impuesto,intereses,sancion},
    aplicado:{impuesto:0,intereses:0,sancion:0,total:0},
    saldo:{impuesto,intereses,sancion,total},
    interesesPorCuota:Array.isArray(r?.interesesPorCuota)?r.interesesPorCuota:[],
    interesLiquidado:intereses,
    tipoAplicado:o?.tipoTasa||"TASA DIAN",
    tasaVisible:tasaInfo?.tasa==null?null:Number(tasaInfo.tasa)*100,
    notaBeneficio:tasaInfo?.nota||"TASA APLICABLE A LA FECHA DE CORTE."
  };
  const d=datosPDFTDJ(o,xCorte.pago);
  const rSoporte={detalle:[xCorte],vencimientos:o?.vencimientos||[],interesesPorCuota:Array.isArray(r?.interesesPorCuota)?r.interesesPorCuota:[],intereses,fechaCorte:corte};
  // PDF TDJ: misma plantilla azul de DIAN también cuando hay cuotas,
  // exclusivamente sin pagos ni títulos reales. Los importes siguen del motor.
  const sinMovimientos=(o.pagos||[]).every(p=>Number(p.valor||0)===0)
    &&!(x.aplicaciones||[]).some(a=>Number(a.aplicado||0)>0)
    &&!(x.detalleCronologicoFinal||[]).some(t=>Number(t.pago?.valor||t.valor||0)>0);
  if(sinMovimientos){
    const datos={...d,fechaCorte:corte};
    const estado={...r,impuesto,intereses,sancion,total,fechaCorte:corte,
      vencimientos:o.vencimientos||[],
      interesesPorCuota:rSoporte.interesesPorCuota,
      sancionActualizacion:r.sancionActualizacion||final.sancionActualizacion||{}};
    return `<div class="pdf-sancion-dian">${crearRenderSancionTDJ({escPdf,dinero,fechaVisible,hoyISO,dvNIT:calcularDvNITTDJ,tasaPdfArt45})(datos,estado)}</div>`;
  }
  return `<article class="pdf-liquidacion pdf-detalle-dian pdf-proyeccion-corte"><div class="pdf-marca"><div aria-hidden="true"></div><div class="pdf-titulo">LIQUIDACIÓN DE OBLIGACIÓN — PROYECCIÓN</div><div class="pdf-generado">Generado: ${fechaVisible(hoyISO())}</div></div><div class="pdf-datos"><div class="pdf-dato"><b>AÑO</b><strong>${escPdf(d.anio)}</strong></div><div class="pdf-dato"><b>CONCEPTO</b><strong>${escPdf(d.concepto)}</strong></div><div class="pdf-dato"><b>PERÍODO</b><strong>${escPdf(d.periodo)}</strong></div><div class="pdf-dato"><b>NIT</b><strong>${escPdf(d.nit)}</strong></div><div class="pdf-dato"><b>D.V.</b><strong>${escPdf(calcularDvNITTDJ(d.nit))}</strong></div><div class="pdf-dato ancho-2"><b>RAZÓN SOCIAL</b><strong>${escPdf(d.razonSocial)}</strong></div><div class="pdf-dato"><b>TIPO DE LIQUIDACIÓN</b><strong>${escPdf(d.tipoLiquidacion||"PRIVADA")}</strong></div><div class="pdf-dato"><b>FECHA DE SANCIÓN</b><strong>${escPdf(fechaVisible(d.fechaSancion))}</strong></div><div class="pdf-dato ancho-2"><b>FECHA VENCIMIENTO PARA DECLARAR</b><strong>${escPdf(fechaVisible(d.fechaVencimientoDeclarar))}</strong></div></div><section class="pdf-bloque"><h2>PROYECCIÓN A FECHA DE CORTE</h2><table><tbody><tr><th>FECHA DE CORTE</th><td>${escPdf(fechaVisible(corte))}</td><th>TIPO DE TASA / BENEFICIO</th><td>${escPdf(xCorte.tipoAplicado)}</td></tr><tr><th>TASA APLICABLE</th><td>${xCorte.tasaVisible==null?"—":Number(xCorte.tasaVisible).toFixed(3)+"%"}</td><th>PAGOS REGISTRADOS HASTA EL CORTE</th><td>${dinero(totalPagos)}</td></tr></tbody></table></section><section class="pdf-bloque"><h2>SALDO PROYECTADO A LA FECHA DE CORTE</h2><table><thead><tr><th>CONCEPTO</th><th>VALOR PENDIENTE</th></tr></thead><tbody><tr><td>IMPUESTO</td><td>${dinero(impuesto)}</td></tr><tr><td>INTERESES</td><td>${dinero(intereses)}</td></tr><tr><td>SANCIÓN</td><td>${dinero(sancion)}</td></tr></tbody><tfoot><tr><th>TOTAL PENDIENTE PROYECTADO</th><th>${dinero(total)}</th></tr></tfoot></table></section>${tablaInteresesPdfTDJ(xCorte,rSoporte).replace("TOTAL INTERESES DEL PAGO","TOTAL INTERESES A FECHA DE CORTE")}<div class="pdf-beneficio"><b>ALCANCE:</b> ESTE DOCUMENTO ES UNA PROYECCIÓN DE LA OBLIGACIÓN A LA FECHA DE CORTE INDICADA. NO CORRESPONDE A UN PAGO REGISTRADO NI A UN TÍTULO DE DEPÓSITO JUDICIAL.</div><div class="pdf-nota">La liquidación adjunta no exime al contribuyente de su responsabilidad de verificar que los valores determinados correspondan con su obligación tributaria y de efectuar el pago respectivo, conforme a los artículos 1, 6, 574 y 591 del Estatuto Tributario – Título II, Deberes y Obligaciones Formales.</div></article>`;
}

async function exportarPdfTDJ(){
  try{
    sincronizarPagosVisiblesTDJ();
    sincronizarTitulosVisiblesTDJ();
    // Igual que Excel: si hubo cambios después del último cálculo, el PDF
    // debe salir con el cálculo actualizado y con todos los pagos/TDJ actuales.
    if(resultadoDesactualizado || !resultado){
      aplicarTitulos();
      if(resultadoDesactualizado || !resultado)return;
    }
    const totalTitulos=titulos.reduce((a,t)=>a+Number(t.valor||0),0);
    const totalAplicado=Number(resultado.totalAplicadoFinal ?? resultado.resumenTitulos.reduce((a,x)=>a+x.trazabilidad.reduce((z,y)=>z+Number(y.aplicado||0),0),0));
    // PDF: usar el saldo real de obligación que existía antes del cierre
    // técnico del remanente TDJ. Esto replica el criterio del liquidador RIAN:
    // el soporte debe informar la deuda pendiente aunque el remanente se haya
    // utilizado en el cierre técnico interno. No modifica cálculo ni endoso.
    const saldoActualPDF=resultado.resumenObligaciones.reduce((a,x)=>a+Math.max(0,Number(x.saldoFinalObligaciones||0)),0);
    // Fuente de verdad del PDF: IMPUESTO + SANCIÓN pendientes. Los INTERESES
    // se calculan en la fecha efectiva del pago y no integran este indicador.
    const saldoPendientePDF=Math.max(
      0,
      Number(resultado.saldoObligacionesPDF||0),
      saldoActualPDF
    );
    const paginas=[];
    const bloquesExcedentesFinal=[];
    const hayTitulosRegistrados=titulos.some(t=>fechaISO(t.fecha)&&Number(t.valor)>0);
    const hayExcedentesPago=bloquesExcedentesFinal.length>0;
    // v16.33.215: alcance exclusivo SIMPLE (4 a 6 anticipos/cuotas).
    const esRegimenSimplePDF=resultado.resumenObligaciones.some(x=>{const n=(x.obligacion?.vencimientos||[]).filter(v=>v?.fecha).length;return n>=4&&n<=6;});

    // Debe declararse antes de cualquier uso en el exportador PDF.
    // Evita TDZ: Cannot access 'hayTitulosRegistrados' before initialization.


    // PROYECCIÓN SIN MOVIMIENTO: una fecha de corte no es un pago ni un TDJ.
    // El motor sí calcula la obligación, pero antes el exportador no generaba
    // ninguna página y abría about:blank. Ahora se genera un soporte específico.
    const obligacionesConProyeccion=resultado.resumenObligaciones.filter(x=>fechaCorteProyeccionPDFTDJ(x));
    obligacionesConProyeccion.forEach(x=>{
      paginas.push(`<section class="pdf-hoja">${bloqueProyeccionFechaCorteTDJ(x)}</section>`);
    });


    // Soporte de saldos para toda obligación ordinaria, también sin movimientos.
    const hayTitulosAplicados=totalAplicado>0;
    if(!esRegimenSimplePDF)    paginas.push(`<section class="pdf-hoja"><article class="pdf-liquidacion"><div class="pdf-marca"><div aria-hidden="true"></div><div class="pdf-titulo">LIQUIDACIÓN DE TÍTULOS / TDJ — SOPORTE COMPLETO</div><div class="pdf-generado">Generado: ${fechaVisible(hoyISO())}</div></div><div class="pdf-datos"><div class="pdf-dato"><b>NIT</b><strong>${escPdf($("nitGlobal")?.value||"")}</strong></div><div class="pdf-dato"><b>D.V.</b><strong>${escPdf(calcularDvNITTDJ($("nitGlobal")?.value||""))}</strong></div><div class="pdf-dato ancho-2"><b>RAZÓN SOCIAL</b><strong>${escPdf(upper($("razonGlobal")?.value||""))}</strong></div><div class="pdf-dato"><b>TIPO</b><strong>PRIVADA</strong></div></div><div class="pdf-resumen-grid"><div><b>TOTAL TÍTULOS</b><strong>${dinero(totalTitulos)}</strong></div><div><b>TOTAL APLICADO</b><strong>${dinero(totalAplicado)}</strong></div><div><b>SALDO OBLIGACIONES</b><strong>${dinero(saldoPendientePDF)}</strong></div><div><b>ENDOSO</b><strong>${dinero(resultado.endoso)}</strong></div></div><section class="pdf-bloque"><h2>SECUENCIA DE APLICACIÓN</h2><table><thead><tr><th>TDJ</th><th>FECHA</th><th>OBLIGACIÓN</th><th>DISPONIBLE</th><th>APLICADO</th><th>SALDO TDJ</th></tr></thead><tbody>${resultado.resumenTitulos.flatMap(x=>x.trazabilidad.length?x.trazabilidad.map(a=>`<tr><td>${escPdf(a.titulo)}</td><td>${escPdf(fechaVisible(a.fecha))}</td><td>${escPdf(a.obligacion)}</td><td>${dinero(a.valorAntes)}</td><td>${dinero(a.aplicado)}</td><td>${dinero(a.saldoTitulo)}</td></tr>`):[`<tr><td>${escPdf(x.titulo.tdj||`TDJ ${x.titulo.numero}`)}</td><td>${escPdf(fechaVisible(x.titulo.fecha))}</td><td>ENDOSO</td><td>${dinero(x.titulo.valor)}</td><td>${dinero(0)}</td><td>${dinero(x.excedente)}</td></tr>`]).join("")}</tbody></table></section></article></section>`);

    // ORDEN CRONOLÓGICO POR OBLIGACIÓN:
    // El PDF debe mostrar exactamente la secuencia en que el motor aplicó
    // los movimientos: PAGO NORMAL -> TDJ -> PAGO NORMAL POSTERIOR.
    // Nunca se agrupan primero todos los pagos y después todos los TDJ,
    // porque eso hace que un pago posterior parezca imputado sobre una deuda
    // que ya fue reducida por el título.
    resultado.resumenObligaciones.forEach((x)=>{
      const o=x.obligacion;
      const detalles=Array.isArray(x.detalleCronologicoFinal)?x.detalleCronologicoFinal:[];
      detalles.forEach((d,j)=>{
        const valorDisponible=valorDisponiblePagoPDFTDJ(d,o,resultado);
        const pagoId=d?.pago?.id||"";
        const tituloD=String(d?.pago?.tdj||"").trim();
        const trazaObligacion=(resultado?.resumenTitulos||[])
          .flatMap(rt=>Array.isArray(rt.trazabilidad)?rt.trazabilidad:[])
          .filter(a=>String(a.obligacionId||"")===String(o?.id||""));
        const trazaMovimiento=trazaObligacion.find(a=>
          (pagoId && String(a.pagoId||"")===String(pagoId)) ||
          (tituloD && String(a.titulo||"").trim()===tituloD && fechaISO(a.fecha)===fechaISO(d?.pago?.fecha))
        );
        const excedenteTDJ=trazaMovimiento?Math.max(0,Number(trazaMovimiento.saldoTitulo||0)):0;
        const esTDJ=d?.pago?.esTDJ===true || tituloD!=="";
        const dPdf={
          ...d,
          pago:valorDisponible!=null
            ? {...(d.pago||{}),valor:valorDisponible}
            : {...(d.pago||{})},
          ...(esTDJ && excedenteTDJ>0 ? {excedente:excedenteTDJ,aplicado:{...(d.aplicado||{}),excedente:excedenteTDJ}} : {})
        };
        const rSoporte={
          detalle:detalles.slice(0,j+1),
          vencimientos:o.vencimientos||[]
        };
        paginas.push(`<section class="pdf-hoja">${bloqueDetallePagoDIANTDJ(dPdf,j,datosPDFTDJ(o,dPdf.pago||{}),rSoporte)}</section>`);
      });
      const bloqueExcedentes=bloqueExcedentesPorObligacionTDJPdf(o,detalles);
      if(bloqueExcedentes)bloquesExcedentesFinal.push(bloqueExcedentes);
    });


    // Soporte exclusivo de presentación: no agrega aplicaciones ni altera endoso.
    titulosSinAplicacionSoporte(resultado).forEach(({obligacion:o,detalle:d})=>{
      const tipo=tipoTasaTDJ(d.pago,o)||"TASA DIAN";
      const tasa=motorParaObligacion(o)?.tasaPorFecha(d.pago.fecha,tipo)||0;
      const dPdf={...d,tipoAplicado:tipo,tasaVisible:tasa*100};
      const anteriores=(resultado.resumenObligaciones||[]).flatMap(x=>x.detalleCronologicoFinal||[]);
      paginas.push(`<section class="pdf-hoja">${bloqueDetallePagoDIANTDJ(dPdf,anteriores.length,datosPDFTDJ(o,d.pago),{detalle:[...anteriores,dPdf],vencimientos:o.vencimientos||[]})}</section>`);
    });

    const observacionesBeneficio1419=observacionesBeneficio1419ComoLista(resultado.observacionesBeneficio1419).map(t=>`<div class="pdf-alerta">${escPdf(t)}</div>`).join("");
    const endRows=resultado.resumenTitulos.filter(x=>Number(x.excedente||0)>0).map(x=>`<tr><td>${escPdf(x.titulo.tdj||`TDJ ${x.titulo.numero}`)}</td><td>${escPdf(fechaVisible(x.titulo.fecha))}</td><td>${dinero(x.titulo.valor)}</td><td>${dinero(x.excedente)}</td><td>ENDOSO</td></tr>`).join("")||`<tr><td colspan="5">NO HAY TÍTULOS SOBRANTES.</td></tr>`;
    if((hayTitulosRegistrados || hayExcedentesPago) && !esRegimenSimplePDF)    paginas.push(`<section class="pdf-hoja pdf-hoja-final-resumen"><article class="pdf-liquidacion"><div class="pdf-marca"><div aria-hidden="true"></div><div class="pdf-titulo">RESUMEN FINAL — TÍTULOS Y ENDOSO</div><div class="pdf-generado">Generado: ${fechaVisible(hoyISO())}</div></div><div class="pdf-resumen-grid"><div><b>TOTAL TÍTULOS</b><strong>${dinero(totalTitulos)}</strong></div><div><b>TOTAL APLICADO</b><strong>${dinero(totalAplicado)}</strong></div><div><b>SALDO FINAL OBLIGACIONES</b><strong>${dinero(saldoPendientePDF)}</strong></div><div><b>TOTAL ENDOSO</b><strong>${dinero(resultado.endoso)}</strong></div></div>${bloquesExcedentesFinal.join("")}<section class="pdf-bloque"><h2>TÍTULOS PARA ENDOSO</h2><table><thead><tr><th>TDJ</th><th>FECHA</th><th>VALOR ORIGINAL</th><th>SOBRANTE</th><th>DESTINO</th></tr></thead><tbody>${endRows}</tbody><tfoot><tr><th colspan="3">TOTAL ENDOSO</th><th>${dinero(resultado.endoso)}</th><th>ENDOSO</th></tr></tfoot></table></section>${observacionesBeneficio1419}<div class="pdf-nota">La liquidación adjunta no exime al contribuyente de su responsabilidad de verificar que los valores determinados correspondan con su obligación tributaria y de efectuar el pago respectivo, conforme a los artículos 1, 6, 574 y 591 del Estatuto Tributario – Título II, Deberes y Obligaciones Formales.</div></article></section>`);

    // v16.33.215: cierre NATIVO del PDF del RÉGIMEN SIMPLE.
    // Se construye antes de abrir/imprimir la ventana: garantiza que aparezca
    // tanto en vista previa como en PDF, sin depender de interceptores window.open.
    if(esRegimenSimplePDF){
      const cleanNumber=v=>Math.max(0,Math.round(Number(v)||0));
      const pagosFinales=[]; const pagosVistos=new Set();
      let totalIntereses=0;
      const ultimos=[];
      resultado.resumenObligaciones.forEach(x=>{
        const detalles=Array.isArray(x.detalleCronologicoFinal)?x.detalleCronologicoFinal:[];
        if(detalles.length)ultimos.push(detalles[detalles.length-1]);
        detalles.forEach(d=>{
          const pago=d.pago||{};
          if(!pago.esTDJ&&!String(pago.tdj||"").trim()&&Number(pago.valor)>0){
            const key=[String(pago.recibo||pago.id||""),fechaISO(pago.fecha),Math.round(Number(pago.valor)||0)].join("|");
            if(!pagosVistos.has(key)){pagosVistos.add(key);pagosFinales.push({obligacion:x.obligacion,recibo:String(pago.recibo||""),fecha:pago.fecha,valor:cleanNumber(pago.valor),excedente:cleanNumber(d.excedente??d.aplicado?.excedente)});}
          }
          totalIntereses+=cleanNumber(d.interesesGenerados??d.totalIntereses??0);
        });
      });
      const totalExcedentePagos=pagosFinales.reduce((v,p)=>v+p.excedente,0);
      const endoso=cleanNumber(resultado.endoso);
      const sancionFinal=ultimos.reduce((v,d)=>v+cleanNumber(d.saldo?.sancion),0);
      const encabezado=(titulo)=>`<div class="pdf-marca"><div aria-hidden="true"></div><div class="pdf-titulo">${titulo}</div><div class="pdf-generado">Generado: ${fechaVisible(hoyISO())}</div></div>`;
      const cuadrito=(label,value)=>`<div><b>${label}</b><strong>${dinero(value)}</strong></div>`;
      paginas.push(`<section class="pdf-hoja pdf-hoja-final-resumen pdf-resumen-simple-directo"><article class="pdf-liquidacion pdf-resumen-final">${encabezado("RESUMEN FINAL DE LA LIQUIDACIÓN")}<div class="pdf-resumen-grid">
        ${cuadrito("SALDO TOTAL FINAL",saldoPendientePDF)}${cuadrito("EXCEDENTE TOTAL",totalExcedentePagos+endoso)}${cuadrito("SANCIÓN FINAL",sancionFinal)}
        ${cuadrito("INTERESES GENERADOS EN LOS PAGOS",totalIntereses)}${cuadrito("EXCEDENTES DE PAGOS",totalExcedentePagos)}${cuadrito("TOTAL PARA ENDOSAR TDJ",endoso)}
      </div><div class="pdf-nota">La liquidación adjunta no exime al contribuyente de verificar los valores determinados.</div></article></section>`);
      const filasPagos=pagosFinales.map(p=>`<tr><td style="white-space:normal!important;overflow-wrap:anywhere">${escPdf([p.obligacion.concepto,p.obligacion.anio,p.obligacion.periodo!=null&&p.obligacion.periodo!==""?("· Período "+p.obligacion.periodo):""].filter(Boolean).join(" "))}</td><td>${escPdf(p.recibo||"—")}</td><td>${escPdf(fechaVisible(p.fecha))}</td><td>${dinero(p.valor)}</td><td>${dinero(p.excedente)}</td></tr>`).join("")||'<tr><td colspan="5">NO SE REGISTRARON PAGOS.</td></tr>';
      paginas.push(`<section class="pdf-hoja pdf-hoja-final-resumen pdf-resumen-simple-directo"><article class="pdf-liquidacion pdf-resumen-final">${encabezado("CONSOLIDACIÓN FINAL DE EXCEDENTES DE PAGOS")}<section class="pdf-bloque"><h2>EXCEDENTES POR PAGO</h2><table><thead><tr><th style="width:30%;white-space:normal!important">OBLIGACIÓN</th><th>RECIBO DE PAGO</th><th>FECHA DE PAGO</th><th>VALOR PAGADO</th><th>EXCEDENTE</th></tr></thead><tbody>${filasPagos}</tbody><tfoot><tr><th colspan="4">TOTAL EXCEDENTES</th><th>${dinero(totalExcedentePagos)}</th></tr></tfoot></table></section><div class="pdf-excedente-final"><b>TOTAL EXCEDENTES DE PAGOS: ${dinero(totalExcedentePagos)}</b></div></article></section>`);
      if(hayTitulosRegistrados){
        const filasTDJ=(resultado.resumenTitulos||[]).map((x,i)=>{
          const t=x.titulo||{},original=cleanNumber(t.valor),sobrante=cleanNumber(x.excedente),aplicado=Math.max(0,original-sobrante);
          return `<tr><td>${escPdf(t.tdj||String(t.numero||"TDJ "+(i+1)))}</td><td>${escPdf(fechaVisible(t.fecha))}</td><td>${dinero(original)}</td><td>${dinero(aplicado)}</td><td>${dinero(sobrante)}</td></tr>`;
        }).join("")||'<tr><td colspan="5">NO SE REGISTRARON TÍTULOS.</td></tr>';
        paginas.push(`<section class="pdf-hoja pdf-hoja-final-resumen pdf-resumen-simple-directo"><article class="pdf-liquidacion pdf-resumen-final">${encabezado("CONSOLIDACIÓN FINAL DE EXCEDENTES DE TÍTULOS TDJ")}<section class="pdf-bloque"><h2>TÍTULOS Y VALORES PARA ENDOSO</h2><table><thead><tr><th>TDJ</th><th>FECHA</th><th>VALOR ORIGINAL</th><th>APLICADO</th><th>EXCEDENTE</th></tr></thead><tbody>${filasTDJ}</tbody><tfoot><tr><th colspan="4">TOTAL PARA ENDOSAR</th><th>${dinero(endoso)}</th></tr></tfoot></table></section><div class="pdf-excedente-final"><b>TOTAL PARA ENDOSAR: ${dinero(endoso)}</b></div></article></section>`);
      }
    }

    const css=`  @page{size:A4 portrait;margin:22mm}
  *{box-sizing:border-box}
  html,body{margin:0;padding:0;background:#fff;color:#17324d;font-family:Arial,Helvetica,sans-serif}
  body{font-size:11pt}
  .pdf-soporte{width:100%;padding:0;margin:0}
  .pdf-hoja{width:100%;height:auto;min-height:0;page-break-after:always;break-after:page;overflow:visible}
  .pdf-hoja:last-child{page-break-after:auto;break-after:auto}
  .pdf-pagina{width:100%;height:auto;display:block}
  .pdf-liquidacion{width:100%;height:auto;min-height:0;overflow:hidden;border:1px solid #8aa0b2;background:#fff;break-inside:auto;page-break-inside:auto}
  .pdf-marca{display:grid;grid-template-columns:18mm 1fr 30mm;align-items:center;border-bottom:1px solid #7f9aae;background:#f5f8fa;height:10mm}
  .pdf-logo{font-weight:700;color:#007f9e;font-size:11pt;text-align:center;padding:1mm;border-right:1px solid #9aadb9}
  .pdf-titulo{text-align:center;font-weight:700;font-size:11pt;letter-spacing:.1px;padding:1mm}
  .pdf-generado{text-align:right;font-size:8pt;padding:1mm 1.5mm}
  .pdf-datos{display:grid;grid-template-columns:1fr 1.1fr .8fr 1fr .55fr;border-bottom:1px solid #9aadb9}
  .pdf-dato{padding:1.5mm 1.5mm;border-right:1px solid #9aadb9;border-bottom:1px solid #d1dbe1;min-height:8mm}
  .pdf-dato b{display:block;font-size:8pt;color:#4b6578;margin-bottom:.5mm}
  .pdf-dato strong{font-size:11pt}
  .pdf-dato.ancho-2{grid-column:span 2}
  .pdf-bloque{margin:2.5mm;border:1px solid #8da6b7;break-inside:auto;page-break-inside:auto;border-radius:.5mm;overflow:hidden}
  .pdf-bloque h2{margin:0;padding:2mm;background:#dceaf4;color:#17324d;font-size:10pt;border-bottom:1px solid #8da6b7;letter-spacing:.1px}
  .pdf-bloque table,.pdf-tabla,.pdf-aplicaciones table,.pdf-intereses table,.pdf-actualizacion-sancion table{width:100%;border-collapse:collapse;table-layout:fixed}
  .pdf-bloque th,.pdf-bloque td,.pdf-tabla th,.pdf-tabla td,.pdf-aplicaciones th,.pdf-aplicaciones td,.pdf-intereses th,.pdf-intereses td,.pdf-actualizacion-sancion th,.pdf-actualizacion-sancion td{border:1px solid #b4c4cf;padding:1.35mm;font-size:8.2pt;line-height:1.05}
  .pdf-bloque th,.pdf-tabla th,.pdf-aplicaciones th,.pdf-intereses th,.pdf-actualizacion-sancion th{background:#e9eff3;color:#17324d;font-size:7.7pt;font-weight:800}
  .pdf-pago-completo{margin:2mm;border:1px solid #78a2bc;break-inside:auto;page-break-inside:auto}
  .pdf-pago-titulo{font-weight:800;text-align:center;font-size:10pt;padding:1.7mm;background:#e8f1f6;border-bottom:1px solid #78a2bc;color:#17324d}
  .pdf-pago-completo .pdf-datos{grid-template-columns:repeat(4,1fr);border-bottom:0}
  .pdf-pago-completo .pdf-dato{min-height:7.5mm}
  .pdf-intereses,.pdf-actualizacion-sancion,.pdf-aplicaciones{margin:1.6mm 2mm;border:1px solid #8da6b7;break-inside:auto;page-break-inside:auto;overflow:hidden}
  .pdf-intereses h3,.pdf-actualizacion-sancion h3,.pdf-aplicaciones h3{margin:0;padding:1.45mm;background:#dceaf4;color:#17324d;font-size:9pt;font-weight:800;border-bottom:1px solid #8da6b7}
  .pdf-intereses th,.pdf-intereses td,.pdf-actualizacion-sancion th,.pdf-actualizacion-sancion td{font-size:7.2pt}
  .pdf-regla-tdj-minimo{margin:1.5mm 2mm;padding:1.8mm;border:1px solid #8da6b7;background:#eef5f9;color:#17324d;font-size:8.2pt;line-height:1.15}
  .pdf-tabla{margin:1.6mm 2mm;width:calc(100% - 4mm)}
  .pdf-tabla th:first-child,.pdf-tabla td:first-child,.pdf-aplicaciones th:first-child,.pdf-aplicaciones td:first-child{text-align:left}
  .pdf-tabla td:not(:first-child),.pdf-tabla th:not(:first-child),.pdf-aplicaciones td:not(:first-child),.pdf-aplicaciones th:not(:first-child),.pdf-intereses td,.pdf-intereses th,.pdf-actualizacion-sancion td,.pdf-actualizacion-sancion th{text-align:right}
  .pdf-tabla .total td{font-weight:800;background:#e8f1f6}
  .pdf-excedente{margin:1.6mm 2mm;padding:1.6mm;border:1px solid #c58a1a;background:#fff6d8;color:#7a5200;font-weight:800}
  .pdf-aplicaciones{margin:1.5mm 2mm;border:1px solid #9db1bf}
  .pdf-aplicaciones h3{font-size:9.5pt;margin:0;padding:1.25mm;background:#edf3f6}
  .pdf-aplicaciones table{width:100%;border-collapse:collapse}
  .pdf-aplicaciones th,.pdf-aplicaciones td{border:1px solid #b7c4cc;padding:1.1mm;font-size:8.5pt;line-height:1.05}
  .pdf-nota{text-align:center;font-weight:700;padding:1mm;font-size:8pt}
  .pdf-resumen-final{overflow:hidden}
  .pdf-resumen-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2mm;margin:3mm 2mm}
  .pdf-resumen-grid>div{border:1px solid #8da6b7;padding:3mm;text-align:center;background:#eef5f9}
  .pdf-resumen-grid b{display:block;font-size:8pt;margin-bottom:1mm}
  .pdf-resumen-grid strong{font-size:13pt}
  .pdf-hoja-final-resumen{width:100%;height:auto!important;min-height:0!important;overflow:visible!important;break-before:page;page-break-before:always;break-after:auto;page-break-after:auto;break-inside:auto;page-break-inside:auto}
  .pdf-hoja-final-resumen + .pdf-hoja-final-resumen{break-before:auto;page-break-before:auto}
  .pdf-hoja-final-resumen .pdf-pagina{height:auto!important;min-height:0!important}
  .pdf-hoja-final-resumen .pdf-liquidacion{height:auto!important;min-height:0!important;overflow:visible!important}
  @media print{html,body{width:210mm;background:#fff!important}.pdf-soporte{display:block!important;width:100%!important}.pdf-hoja{display:block!important;width:100%!important;height:auto!important;min-height:0!important;page-break-after:always!important;break-after:page!important}.pdf-hoja:last-child{page-break-after:auto!important;break-after:auto!important}.pdf-pagina{display:block!important;width:100%!important;height:auto!important}.pdf-liquidacion{display:block!important;visibility:visible!important;width:100%!important;height:auto!important}}

  /* ESTRUCTURA VISUAL DIAN: SOLO PÁGINAS DE DETALLE DE OBLIGACIONES / TDJ. */
.pdf-detalle-dian .pdf-liquidacion{width:100%;height:auto;min-height:0;overflow:hidden;border:1px solid #8aa0b2;background:#fff;break-inside:auto;page-break-inside:auto}.pdf-detalle-dian .pdf-marca{display:grid;grid-template-columns:18mm 1fr 30mm;align-items:center;border-bottom:1px solid #7f9aae;background:#f5f8fa;height:10mm}.pdf-detalle-dian .pdf-logo{font-weight:700;color:#007f9e;font-size:11pt;text-align:center;padding:1mm;border-right:1px solid #9aadb9}.pdf-detalle-dian .pdf-titulo{text-align:center;font-weight:700;font-size:11pt;letter-spacing:.1px;padding:1mm}.pdf-detalle-dian .pdf-generado{text-align:right;font-size:8pt;padding:1mm 1.5mm}.pdf-detalle-dian .pdf-datos{display:grid;grid-template-columns:1fr 1.1fr .8fr 1fr .55fr;border-bottom:1px solid #9aadb9}.pdf-detalle-dian .pdf-dato{padding:1.5mm 1.5mm;border-right:1px solid #9aadb9;border-bottom:1px solid #d1dbe1;min-height:8mm}.pdf-detalle-dian .pdf-dato b{display:block;font-size:8pt;color:#4b6578;margin-bottom:.5mm}.pdf-detalle-dian .pdf-dato strong{font-size:11pt}.pdf-detalle-dian .pdf-dato.ancho-2{grid-column:span 2}.pdf-detalle-dian .pdf-tasa{font-size:11pt!important}.pdf-detalle-dian .pdf-obligacion{margin:2mm;border:1px solid #8da6b7}.pdf-detalle-dian .pdf-fila{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;border-bottom:1px solid #aebdc7}.pdf-detalle-dian .pdf-fila:last-child{border-bottom:0}.pdf-detalle-dian .pdf-celda{padding:1.5mm 1.5mm;border-right:1px solid #aebdc7}.pdf-detalle-dian .pdf-celda:last-child{border-right:0}.pdf-detalle-dian .pdf-celda b{display:block;font-size:8pt;color:#50697b;margin-bottom:.5mm}.pdf-detalle-dian .pdf-celda strong{font-size:11pt}.pdf-detalle-dian .pdf-observaciones{min-height:8mm}.pdf-detalle-dian .pdf-beneficio{margin:1.5mm 2mm;padding:1.5mm;border:1px solid #9fb4c5;background:#eef5f9;font-size:9pt;color:#17324a;white-space:nowrap;overflow:hidden}.pdf-detalle-dian .pdf-intereses{margin:1.5mm 2mm;border:1px solid #8da6b7;break-inside:auto;page-break-inside:auto}.pdf-detalle-dian .pdf-intereses h3{margin:0;padding:1.5mm;background:#dceaf4;color:#17324d;font-size:11pt}.pdf-detalle-dian .pdf-intereses table{width:100%;max-width:100%;border-collapse:collapse;table-layout:fixed}.pdf-detalle-dian .pdf-intereses th,.pdf-detalle-dian .pdf-intereses td{box-sizing:border-box;border:1px solid #b4c4cf;padding:1mm .8mm;text-align:right;font-size:8.2pt;line-height:1.02;white-space:nowrap;overflow:hidden}.pdf-detalle-dian .pdf-intereses th{font-weight:400}.pdf-detalle-dian .pdf-intereses th:nth-child(1),.pdf-detalle-dian .pdf-intereses td:nth-child(1){width:11%;text-align:center}.pdf-detalle-dian .pdf-intereses th:nth-child(2),.pdf-detalle-dian .pdf-intereses td:nth-child(2){width:18%}.pdf-detalle-dian .pdf-intereses th:nth-child(3),.pdf-detalle-dian .pdf-intereses td:nth-child(3){width:18%}.pdf-detalle-dian .pdf-intereses th:nth-child(4),.pdf-detalle-dian .pdf-intereses td:nth-child(4){width:18%}.pdf-detalle-dian .pdf-intereses th:nth-child(5),.pdf-detalle-dian .pdf-intereses td:nth-child(5){width:9%}.pdf-detalle-dian .pdf-intereses th:nth-child(6),.pdf-detalle-dian .pdf-intereses td:nth-child(6){width:10%}.pdf-detalle-dian .pdf-intereses th:nth-child(7),.pdf-detalle-dian .pdf-intereses td:nth-child(7){width:16%}.pdf-detalle-dian .pdf-intereses thead th{background:#eef4f8;font-size:7.6pt;font-weight:400;white-space:normal;vertical-align:middle}.pdf-detalle-dian .pdf-intereses tfoot th{background:#e8f1f6;font-weight:700;font-size:9pt}.pdf-detalle-dian .pdf-suspension-intereses{margin:1.5mm 2mm;border:1px solid #8da6b7;break-inside:auto;page-break-inside:auto}.pdf-detalle-dian .pdf-suspension-intereses h3{font-size:9.5pt;margin:0;padding:1.25mm;background:#dceaf4;color:#17324d}.pdf-detalle-dian .pdf-suspension-descripcion{padding:1.1mm 1.5mm;font-size:7.8pt;line-height:1.1;background:#f8fbfc;border-bottom:1px solid #b7c4cc}.pdf-detalle-dian .pdf-suspension-resumen{display:grid;grid-template-columns:repeat(3,1fr);gap:1mm;padding:1.2mm;background:#fff}.pdf-detalle-dian .pdf-suspension-resumen>div{border:1px solid #c4d1d9;padding:1mm;background:#f5f9fb;min-height:7mm}.pdf-detalle-dian .pdf-suspension-resumen b{display:block;font-size:6.2pt;color:#17324d;margin-bottom:.5mm}.pdf-detalle-dian .pdf-suspension-resumen span{display:block;font-size:8pt;font-weight:700;color:#1f3344}.pdf-detalle-dian .pdf-suspension-intereses table{width:100%;border-collapse:collapse;table-layout:fixed}.pdf-detalle-dian .pdf-suspension-intereses th, .pdf-detalle-dian .pdf-suspension-intereses td{border:1px solid #b7c4cc;padding:1.05mm;font-size:7.5pt;line-height:1.05;text-align:right;white-space:nowrap}.pdf-detalle-dian .pdf-suspension-intereses th:first-child, .pdf-detalle-dian .pdf-suspension-intereses td:first-child{text-align:left}.pdf-detalle-dian .pdf-suspension-intereses thead th{background:#eef4f8;font-size:7pt}.pdf-detalle-dian .pdf-suspension-intereses tfoot th{background:#e8f1f6;font-weight:700}.pdf-detalle-dian .pdf-pago{width:calc(100% - 4mm);max-width:calc(100% - 4mm);box-sizing:border-box;margin:1.5mm 2mm 0;border:1px solid #78a2bc;overflow:hidden}.pdf-detalle-dian .pdf-pago-titulo{text-align:center;font-weight:700;font-size:11pt;padding:1.5mm;background:#e8f1f6;border-bottom:1px solid #78a2bc;box-sizing:border-box}.pdf-detalle-dian .pdf-tabla{display:table;width:100%;max-width:100%;box-sizing:border-box;border-collapse:collapse;table-layout:fixed}.pdf-detalle-dian .pdf-tabla th,.pdf-detalle-dian .pdf-tabla td{box-sizing:border-box;border:1px solid #8da6b7;padding:1.05mm 1.15mm;text-align:right;font-size:9pt;line-height:1.05;white-space:nowrap;overflow:hidden}.pdf-detalle-dian .pdf-tabla th{font-size:8.5pt;background:#e9eff3}.pdf-detalle-dian .pdf-tabla th:nth-child(1),.pdf-detalle-dian .pdf-tabla td:nth-child(1){width:19%;text-align:left}.pdf-detalle-dian .pdf-tabla th:nth-child(2),.pdf-detalle-dian .pdf-tabla td:nth-child(2){width:27%}.pdf-detalle-dian .pdf-tabla th:nth-child(3),.pdf-detalle-dian .pdf-tabla td:nth-child(3){width:34%}.pdf-detalle-dian .pdf-tabla th:nth-child(4),.pdf-detalle-dian .pdf-tabla td:nth-child(4){width:20%;padding-right:4mm}.pdf-detalle-dian .pdf-tabla .total td{font-weight:700;background:#edf3f6}.pdf-detalle-dian .pdf-aplicaciones{margin:1.5mm 2mm;border:1px solid #9db1bf}.pdf-detalle-dian .pdf-aplicaciones h3{font-size:9.5pt;margin:0;padding:1.25mm;background:#edf3f6}.pdf-detalle-dian .pdf-aplicaciones table{width:100%;border-collapse:collapse}.pdf-detalle-dian .pdf-aplicaciones th, .pdf-detalle-dian .pdf-aplicaciones td{border:1px solid #b7c4cc;padding:1.1mm;font-size:8.5pt;line-height:1.05}.pdf-detalle-dian .pdf-nota{text-align:center;font-weight:700;padding:1mm;font-size:8pt}.pdf-detalle-dian .pdf-excedente{margin:1.5mm 2mm;padding:1.25mm 1.5mm;border:1px solid #c58a1a;background:#fff6d8;color:#7a5200;font-size:9pt}.pdf-detalle-dian .pdf-actualizacion-sancion{margin:1.5mm 2mm;border:1px solid #8da6b7;break-inside:auto;page-break-inside:auto}.pdf-detalle-dian .pdf-actualizacion-sancion h3{font-size:9.5pt;margin:0;padding:1.25mm;background:#edf3f6}.pdf-detalle-dian .pdf-actualizacion-sancion table{width:100%;border-collapse:collapse;table-layout:fixed}.pdf-detalle-dian .pdf-actualizacion-sancion th, .pdf-detalle-dian .pdf-actualizacion-sancion td{border:1px solid #b7c4cc;padding:1mm;font-size:7.5pt;line-height:1.02;text-align:right;white-space:nowrap}.pdf-detalle-dian .pdf-actualizacion-sancion th:first-child, .pdf-detalle-dian .pdf-actualizacion-sancion td:first-child{text-align:center}.pdf-detalle-dian .pdf-actualizacion-sancion thead th{background:#eef4f8;font-size:7.2pt}.pdf-detalle-dian .pdf-actualizacion-sancion tfoot th{background:#e8f1f6;font-weight:700}.pdf-detalle-dian .pdf-actualizacion-descripcion{padding:1mm 1.5mm;font-size:7.5pt;line-height:1.05;background:#f8fbfc;border-bottom:1px solid #b7c4cc}.pdf-detalle-dian .pdf-excedentes-finales{margin:2mm;border:1px solid #c58a1a;break-inside:auto;page-break-inside:auto}.pdf-detalle-dian .pdf-excedentes-finales h3{font-size:9.5pt;margin:0;padding:1.25mm;background:#fff6d8;color:#7a5200}.pdf-detalle-dian .pdf-excedentes-finales table{width:100%;border-collapse:collapse;table-layout:fixed}.pdf-detalle-dian .pdf-excedentes-finales th, .pdf-detalle-dian .pdf-excedentes-finales td{border:1px solid #c9a45a;padding:1mm;font-size:8pt;line-height:1.02;text-align:right;white-space:nowrap}.pdf-detalle-dian .pdf-excedentes-finales th:first-child, .pdf-detalle-dian .pdf-excedentes-finales td:first-child{text-align:center}.pdf-detalle-dian .pdf-excedentes-finales thead th{background:#fff9e8}.pdf-detalle-dian .pdf-excedentes-finales tfoot th{background:#fff0c2;font-weight:700}.pdf-detalle-dian .pdf-resumen-final{overflow:hidden}.pdf-detalle-dian .pdf-resumen-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2mm;margin:3mm 2mm}.pdf-detalle-dian .pdf-resumen-grid>div{border:1px solid #8da6b7;padding:3mm;text-align:center;background:#eef5f9}.pdf-detalle-dian .pdf-resumen-grid b{display:block;font-size:8pt;margin-bottom:1mm}.pdf-detalle-dian .pdf-resumen-grid strong{font-size:13pt}.pdf-detalle-dian .pdf-excedente-final{margin:3mm 2mm;padding:3mm;border:1px solid #c58a1a;background:#fff6d8;color:#7a5200;font-size:12pt}.pdf-detalle-dian .pdf-excedente-final span{font-size:9pt}.pdf-detalle-dian .pdf-alerta{margin:2mm;padding:1.5mm;border:1px solid #d2a84a;background:#fff8df;font-size:10pt}
  
  /* Paginación del soporte: fragmentar contenedores, nunca ocultar filas. */
  .pdf-soporte .pdf-hoja,.pdf-soporte .pdf-pagina,.pdf-soporte .pdf-liquidacion{height:auto!important;min-height:0!important;max-height:none!important;overflow:visible!important;break-inside:auto!important;page-break-inside:auto!important}
  .pdf-soporte .pdf-bloque,.pdf-soporte .pdf-pago-completo,.pdf-soporte .pdf-intereses,.pdf-soporte .pdf-suspension-intereses,.pdf-soporte .pdf-actualizacion-sancion,.pdf-soporte .pdf-aplicaciones,.pdf-soporte .pdf-excedentes-finales,.pdf-soporte .pdf-pago,.pdf-soporte .pdf-resumen-final{overflow:visible!important;break-inside:auto!important;page-break-inside:auto!important}
  .pdf-soporte table{break-inside:auto!important;page-break-inside:auto!important}
  .pdf-soporte thead{display:table-header-group!important}
  .pdf-soporte tfoot{display:table-row-group!important}
  .pdf-soporte tr,.pdf-soporte .pdf-marca,.pdf-soporte .pdf-datos,.pdf-soporte .pdf-obligacion,.pdf-soporte .pdf-suspension-resumen,.pdf-soporte .pdf-resumen-grid{break-inside:avoid;page-break-inside:avoid}
  .pdf-soporte h2,.pdf-soporte h3,.pdf-soporte .pdf-pago-titulo{break-after:avoid;page-break-after:avoid}
  /* Cierre continuo: conservar el salto inicial y aprovechar el espacio entre resúmenes. */
  @media print{
    .pdf-soporte > .pdf-hoja-final-resumen,.pdf-soporte > .pdf-hoja-advertencias{break-after:auto!important;page-break-after:auto!important;break-inside:avoid!important;page-break-inside:avoid!important}
    .pdf-soporte > .pdf-hoja-final-resumen + .pdf-hoja-final-resumen,.pdf-soporte > .pdf-hoja-final-resumen + .pdf-hoja-advertencias,.pdf-soporte > .pdf-hoja-advertencias + .pdf-hoja-advertencias{break-before:auto!important;page-break-before:auto!important;margin-top:2mm}
    .pdf-soporte > .pdf-hoja-final-resumen .pdf-marca{break-after:avoid;page-break-after:avoid}
  }
`;
    if(!paginas.length)throw new Error("NO HAY CONTENIDO PARA GENERAR EL SOPORTE PDF. VERIFIQUE LA OBLIGACIÓN, LA FECHA DE CORTE O LOS MOVIMIENTOS REGISTRADOS.");
    const win=window.open("","_blank","width=1200,height=1000");
    if(!win)throw new Error("El navegador bloqueó la ventana del soporte PDF. Permita ventanas emergentes para este formulario.");
    const identidad={nit:$("nitGlobal").value.replace(/\D/g,""),razonSocial:$("razonGlobal").value};
    const nitArchivo=identidad.nit;
    const respaldo=await respaldoPDFExportable(()=>crearRespaldo('TDJ',identidad,obligaciones,[
      ...titulos.map(t=>({...t,tiposObligacion:obligaciones.map(o=>t.tasasPorObligacion?.[o.id]||o.tipoTasa)})),
      ...obligaciones.flatMap(o=>o.pagos.filter(p=>p.tdj&&!titulos.some(t=>t.tdj===p.tdj)))
    ]));
    win.document.open();
    // Metadatos de presentación: conservar los saldos del resultado sin exigir
    // la existencia de páginas de pago o de soporte de títulos.
    const saldoSancionPDF=resultado.resumenObligaciones.reduce((sum,x)=>sum+Math.max(0,Number((x.estadoFinal||x.liquidacionBase)?.sancion||0)),0);
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${nitArchivo?nitArchivo+" ":""}Soporte Liquidación Múltiple</title><style>${css}${resultado.resumenObligaciones.some(x=>esSoloSancionSinPagosTDJ(x)||fechaCorteProyeccionPDFTDJ(x))?estilosSancionTDJ():""}</style></head><body><main class="pdf-soporte" data-saldo-obligaciones="${saldoPendientePDF}" data-saldo-sancion="${saldoSancionPDF}">${paginas.join("")}</main>${respaldo}</body></html>`);
    win.document.close();
    const imprimir=()=>setTimeout(()=>{try{win.focus();win.print();}catch(e){console.error(e);}},700);
    if(win.document.readyState==="complete")imprimir();else win.addEventListener("load",imprimir,{once:true});
    const estado=$("estadoExportacionTDJ");
    if(estado){estado.hidden=false;estado.textContent="SOPORTE PDF PREPARADO: SE MUESTRA LA LIQUIDACIÓN TDJ EN PANTALLA Y SE ABRE LA OPCIÓN DE IMPRESIÓN. SI CANCELA, EL SOPORTE PERMANECE VISIBLE.";}
  }catch(e){console.error("EXPORTACIÓN PDF TDJ",e);alert(`No fue posible preparar el soporte PDF TDJ. ${e.message||"Error desconocido"}`);}
}
function renderPanelesTasasIPC(){
  const tbodyT=$("tablaTasasTDJ")?.querySelector("tbody");
  const tbodyI=$("tablaIPCTDJ")?.querySelector("tbody");
  if(tbodyT){
    const filas=[...tasas].sort((a,b)=>String(a.desde||"").localeCompare(String(b.desde||"")));
    tbodyT.innerHTML=filas.map(t=>{
      const tasa=normalizarTasaTDJ(t?.tasas?.["TASA DIAN"]);
      return `<tr><td>${esc(fechaVisible(t.desde||""))}</td><td>${esc(fechaVisible(t.hasta||""))}</td><td>${tasa==null?"SIN DATOS":(tasa*100).toFixed(3)+"%"}</td><td>${esc(t.fuente||"LOCAL")}</td><td>${esc(t.norma||"—")}</td></tr>`;
    }).join("") || `<tr><td colspan="5">NO HAY TASAS DISPONIBLES.</td></tr>`;
  }
  if(tbodyI){
    const filas=[...ipc].sort((a,b)=>Number(a.anioInflacion ?? a.anio_inflacion ?? 0)-Number(b.anioInflacion ?? b.anio_inflacion ?? 0));
    tbodyI.innerHTML=filas.map(x=>{
      const y=Number(x.anioInflacion??x.anio_inflacion);
      const v=Number(x.inflacion);
      return `<tr><td>${Number.isFinite(y)?y:""}</td><td>${Number.isFinite(v)?(v*100).toFixed(3)+"%":"SIN DATOS"}</td><td>${esc(fechaVisible(x.aplicableDesde||x.aplicable_desde||""))}</td><td>${esc(x.fuente||x.fuente_url||"LOCAL")}</td></tr>`;
    }).join("") || `<tr><td colspan="4">NO HAY IPC DISPONIBLE.</td></tr>`;
  }
  const st=$("estadoTasasConexionTDJ"); if(st) st.textContent=`Disponible · ${tasas.length} registros`;
  const si=$("estadoIPCConexionTDJ"); if(si) si.textContent=`Disponible · ${ipc.length} registros`;
}

function exportarJSON(){if(!resultado)return alert("Primero realice la aplicación.");const data={version:"16.33.136-TDJ",nit:$("nitGlobal").value,razonSocial:upper($("razonGlobal").value),obligaciones,titulos,resultado};const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});descargar(blob,`liquidacion_tdj_${$("nitGlobal").value||"expediente"}.json`);}
function descargar(blob,nombre){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nombre;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}


function filasEntre(rows,a,b){return rows.slice(a+1,b<0?rows.length:b)}
function idxFila(rows,fn,desde=0){for(let i=desde;i<rows.length;i++){if(fn(rows[i]))return i}return -1}
function esTituloObligacionExcel(r){const s=normImportacionTDJ(r?.filter(Boolean).join(" "));return /^OBLIGACION\s+\d+\s*-?\s*LIQUIDACION NORMAL/.test(s)}
function fechaCampoTDJImport(v){return fechaExcel(v)||""}

function obtenerMetaExcelRobusta(rows){
  const meta={};
  const claves=new Set([
    "NIT","RAZON SOCIAL","DV","ANO GRAVABLE","CONCEPTO","PERIODO",
    "TIPO DE LIQUIDACION","FECHA DE PRESENTACION","FECHA AUTO ADMISORIO",
    "FECHA PROVIDENCIA DEFINITIVA","FECHA VENCIMIENTO PARA DECLARAR",
    "TIENE SANCION","VALOR SANCION","FECHA SANCION","BENEFICIO SANCION",
    "BENEFICIO TRIBUTARIO"
  ]);
  for(const r of rows){
    const cells=Array.isArray(r)?r:[];
    for(let i=0;i<cells.length;i++){
      const k=normImportacionTDJ(cells[i]);
      if(!k||!claves.has(k))continue;
      let v="";
      for(let j=i+1;j<cells.length;j++){
        if(String(cells[j]??"").trim()!==""){v=cells[j];break;}
      }
      if(v!=="" && v!=null){if(!(k in meta)||meta[k]==="")meta[k]=v;}
      else if(!(k in meta))meta[k]="";
    }
  }
  return meta;
}

function buscarCabeceraVencimientos(rows,desde=0){
  for(let i=desde;i<rows.length;i++){
    const r=rows[i]||[];
    const n=r.map(x=>normImportacionTDJ(x));
    const tieneNumero=n.includes("Nº")||n.includes("NO")||n.includes("N");
    const tienePeriodo=n.includes("PERIODO")||n.includes("PERIODO / CUOTA");
    const tieneFecha=n.includes("FECHA VENCIMIENTO");
    const tieneImpuesto=n.includes("IMPUESTO DECLARADO")||n.includes("IMPORTE / IMPUESTO");
    if(tieneNumero&&tienePeriodo&&tieneFecha&&tieneImpuesto)return i;
  }
  return -1;
}

function leerVencimientosExcel(rows,headerIdx){
  if(headerIdx<0)return [];
  const h=rows[headerIdx]||[], nh=h.map(x=>normImportacionTDJ(x));
  const idxNum=nh.findIndex(x=>x==="Nº"||x==="NO"||x==="N");
  const idxPeriodo=nh.findIndex(x=>x==="PERIODO"||x==="PERIODO / CUOTA");
  const idxFecha=nh.findIndex(x=>x==="FECHA VENCIMIENTO");
  const idxImpuesto=nh.findIndex(x=>x==="IMPUESTO DECLARADO"||x==="IMPORTE / IMPUESTO");
  if(idxFecha<0||idxImpuesto<0)return [];
  const out=[];
  const secciones=/^(PAGOS Y APLICACION|PAGOS REGISTRADOS|DETALLE DE INTERESES|ACTUALIZACION DE SANCION|RESUMEN FINAL|RESUMEN GENERAL|TITULOS \/ TDJ|TITULOS \/ TDJ — CONTROL FINAL|OBSERVACION)/;
  for(let i=headerIdx+1;i<rows.length;i++){
    const r=rows[i]||[];
    const nonEmpty=r.filter(x=>String(x??"").trim()!=="");
    const s=normImportacionTDJ(nonEmpty.join(" | "));
    if(secciones.test(s))break;
    const f=fechaCampoTDJImport(idxFecha>=0?r[idxFecha]:"");
    const imp=truncarValorEntero(numExcel(idxImpuesto>=0?r[idxImpuesto]:""));
    if(f&&imp>0){
      const n=idxNum>=0?Number(r[idxNum]):NaN;
      const per=idxPeriodo>=0?r[idxPeriodo]:(out.length+1);
      out.push({id:uid("VTO"),numero:Number.isFinite(n)&&n>0?n:out.length+1,periodo:per??out.length+1,fecha:f,impuesto:imp});
    }
  }
  out.forEach((v,i)=>{v.numero=i+1;});
  return out;
}

function extraerTitulosTDJRobustoExcel(rows){
  const out=[];const seen=new Set();
  const add=(t,f,v,o="")=>{t=numeroTituloImportacion(t);f=fechaTituloImportacion(f);v=valorTituloImportacion(v);if(!t||!f||!(v>0))return;const k=`${t}|${f}|${v}`;if(seen.has(k))return;seen.add(k);out.push({tdj:t,fecha:f,valor:v,observacion:upper(o||"")});};
  for(let h=0;h<rows.length;h++){const n=(rows[h]||[]).map(normImportacionTDJ);if(!n.includes("TDJ")||!n.includes("FECHA")||!n.some(x=>x.includes("VALOR")))continue;const it=n.findIndex(x=>x==="TDJ"||x.includes("TDJ N")||x==="TITULO"),ifx=n.findIndex(x=>x==="FECHA"||x.includes("FECHA TDJ")||x.includes("FECHA TITULO")),iv=n.findIndex(x=>x==="VALOR"||x.includes("VALOR TDJ")||x.includes("VALOR TITULO")||x==="VALOR ORIGINAL");if(it<0||ifx<0||iv<0)continue;for(let i=h+1;i<rows.length;i++){const r=rows[i]||[];const txt=r.filter(x=>String(x??"").trim()).join(" | ");if(!txt||/^(RECUPERACION COMPLETA|FIN RECUPERACION|OBSERVACION|TOTAL ENDOSO|RESUMEN FINAL)/.test(normImportacionTDJ(txt)))break;let t=r[it],f=r[ifx],v=r[iv];if(!numeroTituloImportacion(t)||!fechaTituloImportacion(f)||!(valorTituloImportacion(v)>0)||out.some(x=>x.tdj===numeroTituloImportacion(t)&&`${x.fecha}`!==`${fechaTituloImportacion(f)}`)){const fi=r.findIndex(x=>fechaTituloImportacion(x));if(fi>=0){const c=r.map((x,j)=>({j,x,n:valorTituloImportacion(x)})).filter(x=>x.j!==fi&&x.n>0);const vc=c.find(x=>/[.$]/.test(String(x.x)))||c.at(-1),tc=c.filter(x=>x!==vc).find(x=>String(x.x).replace(/\D/g,"").length>=10)||c.find(x=>x!==vc);if(tc&&vc){t=tc.x;f=r[fi];v=vc.x;}}}add(t,f,v); } if(out.length)return out;} return out;}
function leerTitulosTDJRegistradosExcel(rows){
  const encontrados=[];
  const vistos=new Set();

  const esColumnaNumero=x=>{
    const s=normImportacionTDJ(x);
    return s==="Nº"||s==="N°"||s==="NO"||s==="N"||s==="#"||s==="NUMERO"||s==="NUM";
  };
  const esColumnaTDJ=x=>{
    const s=normImportacionTDJ(x);
    return s==="TDJ"||s==="TDJ Nº"||s==="TDJ N°"||s==="NUMERO TDJ"||s==="Nº TDJ"||s==="TITULO"||s==="TITULO Nº"||s==="TITULO N°"||s==="NUMERO TITULO";
  };
  const esColumnaFecha=x=>{
    const s=normImportacionTDJ(x);
    return s==="FECHA"||s==="FECHA TDJ"||s==="FECHA TITULO"||s==="FECHA DEL TITULO";
  };
  const esColumnaValor=x=>{
    const s=normImportacionTDJ(x);
    return s==="VALOR"||s==="VALOR TDJ"||s==="VALOR TITULO"||s==="VALOR ORIGINAL"||s==="VALOR DEL TITULO"||s==="VALOR DEL TDJ";
  };
  const esColumnaObs=x=>{
    const s=normImportacionTDJ(x);
    return s==="OBSERVACION"||s==="OBSERVACIONES";
  };
  const esFinTablaTitulos=s=>{
    const n=normImportacionTDJ(s);
    return !n ||
      /^(RECUPERACION COMPLETA|FIN RECUPERACION|OBSERVACION|OBSERVACIONES|TOTAL ENDOSO|RESUMEN FINAL|TITULOS \/ TDJ — CONTROL FINAL|TITULOS \/ TDJ - CONTROL FINAL)$/.test(n);
  };
  const agregar=(r,ixT,ixF,ixV,ixO=-1)=>{
    const tdj=numeroTituloImportacion(r?.[ixT]);
    const fecha=fechaTituloImportacion(r?.[ixF]);
    const valor=valorTituloImportacion(r?.[ixV]);
    if(!fecha||valor<0||(!tdj&&valor>0))return false;
    const key=`${tdj}|${fecha}|${valor}`;
    if(vistos.has(key))return false;
    vistos.add(key);
    encontrados.push({
      tdj,fecha,valor,
      observacion:upper(ixO>=0?r?.[ixO]||"":"")
    });
    return true;
  };

  // 1) TABLA CANÓNICA "TÍTULOS / TDJ — TÍTULOS REGISTRADOS".
  // No dependemos de que la columna Nº sea exactamente la primera ni de que
  // el archivo use Nº, N°, NO, # o NÚMERO. Esto evita perder el primer registro.
  for(let h=0;h<rows.length;h++){
    const header=rows[h]||[];
    const nh=header.map(normImportacionTDJ);
    const ixT=nh.findIndex(esColumnaTDJ);
    const ixF=nh.findIndex(esColumnaFecha);
    const ixV=nh.findIndex(esColumnaValor);
    const ixO=nh.findIndex(esColumnaObs);
    const tieneNumero=nh.some(esColumnaNumero);
    if(ixT<0||ixF<0||ixV<0||(!tieneNumero && ixT>0))continue;

    let encontradosEnBloque=0;
    for(let i=h+1;i<rows.length;i++){
      const r=rows[i]||[];
      const nonEmpty=r.filter(v=>String(v??"").trim()!=="");
      const s=normImportacionTDJ(nonEmpty.join(" | "));
      if(esFinTablaTitulos(s))break;

      // Saltar filas que sean otro encabezado, pero NO saltar la primera fila
      // de datos aunque alguna columna auxiliar esté vacía.
      if(nonEmpty.length && !fechaTituloImportacion(r[ixF]) && !numeroTituloImportacion(r[ixT]) && !(valorTituloImportacion(r[ixV])>0)){
        continue;
      }
      if(agregar(r,ixT,ixF,ixV,ixO))encontradosEnBloque++;
    }
    if(encontradosEnBloque>0)return encontrados;
  }

  // 2) BLOQUE CANÓNICO DE RECUPERACIÓN "TÍTULOS TDJ".
  // Este bloque se genera al exportar el TDJ y contiene exactamente:
  // TÍTULOS TDJ | Nº | TDJ | FECHA | VALOR | OBSERVACIÓN.
  for(let h=0;h<rows.length;h++){
    const header=rows[h]||[];
    const nh=header.map(normImportacionTDJ);
    const marca=nh[0]||"";
    if(marca!=="TITULOS TDJ")continue;
    const ixT=nh.findIndex(esColumnaTDJ);
    const ixF=nh.findIndex(esColumnaFecha);
    const ixV=nh.findIndex(esColumnaValor);
    const ixO=nh.findIndex(esColumnaObs);
    if(ixT<0||ixF<0||ixV<0)continue;
    for(let i=h+1;i<rows.length;i++){
      const r=rows[i]||[];
      const s=normImportacionTDJ(r.filter(v=>String(v??"").trim()!=="").join(" | "));
      if(esFinTablaTitulos(s))break;
      agregar(r,ixT,ixF,ixV,ixO);
    }
    if(encontrados.length)return encontrados;
  }

  return encontrados;
}
async function importarExcelTDJ(){
  // IMPORTACIÓN DE RECUPERACIÓN COMPLETA:
  // Un Excel generado por este módulo es un respaldo de trabajo. La importación
  // reconstruye TODAS las obligaciones, todos sus vencimientos, todos sus pagos
  // y TODOS los TDJ registrados. Nunca se limita a la primera obligación.
  const input=document.createElement("input");
  input.type="file";
  input.accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  input.addEventListener("change",async()=>{
    const file=input.files?.[0]; if(!file)return;
    try{
      const rows=await leerXlsxPrimeraHoja(file);
      const esLiquidadorNormal = rows.some(r=>/^LIQUIDADOR DE OBLIGACIONES DIAN$/.test(normImportacionTDJ(r?.filter(Boolean).join(" "))));
      const meta=obtenerMetaExcelRobusta(rows);
      const getMeta=k=>meta[normImportacionTDJ(k)]??"";
      if(!getMeta("NIT")&&!getMeta("RAZON SOCIAL")){
        throw new Error("El archivo no contiene NIT ni razón social reconocibles.");
      }

      // Detectar TODAS las obligaciones por sus títulos, tolerando guion
      // normalizado y archivos de versiones anteriores.
      const marcas=[];
      for(let i=0;i<rows.length;i++) if(esTituloObligacionExcel(rows[i])) marcas.push(i);

      const nuevas=[];
      // Un mismo TDJ puede aparecer en PAGOS Y APLICACIÓN y nuevamente en
      // TÍTULOS / TDJ. Se conserva una sola representación como título.
      const nuevosTitulos=[];
      const clavesTitulos=new Set();
      const agregarTituloImportado=(tdjNum,fecha,valor,tipo="TASA DIAN",observacion="")=>{
        const tdjTxt=upper(tdjNum||"").trim();
        const f=fechaCampoTDJImport(fecha)||"";
        const v=truncarValorEntero(valor);
        if(!f||v<0)return false;
        const clave=`${tdjTxt}|${f}|${v}`;
        if(clavesTitulos.has(clave))return false;
        clavesTitulos.add(clave);
        nuevosTitulos.push({id:uid("TDJ"),numero:nuevosTitulos.length+1,tdj:tdjTxt,fecha:f,valor:v,observacion:upper(observacion||"")});
        return true;
      };
      for(let m=0;m<marcas.length;m++){
        const start=marcas[m];
        const end=m+1<marcas.length?marcas[m+1]:rows.length;
        const seg=rows.slice(start+1,end);
        const o=nuevaObligacion(nuevas.length+1);

        // Metadatos específicos de esta obligación.
        const tipoIdx=idxFila(seg,r=>normImportacionTDJ(r?.[0])==="TIPO DE LIQUIDACION");
        if(tipoIdx>=0){
          const v=seg[tipoIdx]||[];
          // Un Excel del liquidador individual conserva la importación privada.
          o.tipoLiquidacion=esLiquidadorNormal?"PRIVADA":(upper(v[1]||"PRIVADA")==="OFICIAL"?"OFICIAL":"PRIVADA");
          o.fechaAutoAdmisorio=fechaCampoTDJImport(v[1]?.toString().toUpperCase()==="OFICIAL"?seg[tipoIdx+1]?.[1]:"");
          o.fechaProvidenciaDefinitiva=fechaCampoTDJImport(v[1]?.toString().toUpperCase()==="OFICIAL"?seg[tipoIdx+1]?.[2]:"");
        }

        const info=idxFila(seg,r=>normImportacionTDJ(r?.[0])==="CONCEPTO");
        if(info>=0){
          const v=seg[info+1]||[];
          o.concepto=upper(v[0]||"");
          o.anio=Number(v[1]||0)||"";
          o.periodo=v[2]??"";
          o.tieneSancion=upper(v[3]||"NO").startsWith("SI")?"SI":"NO";
          olvidarOperacionValor(o,"");
          o.valorSancion=truncarValorEntero(numExcel(v[4]));
          o.fechaSancion=fechaCampoTDJImport(v[6]);
          o.beneficioTributario=upper(v[7]||"NINGUNO");

          // EL EXCEL EXPORTADO POR TDJ GUARDA EL TIPO DE TASA TAMBIÉN EN EL
          // BLOQUE CANÓNICO DE RECUPERACIÓN. LA SECCIÓN "LIQUIDACIÓN NORMAL"
          // PUEDE NO TENER ESA COLUMNA, POR LO QUE NO DEBEMOS INTERPRETAR
          // SU AUSENCIA COMO "TASA NO CONFIRMADA" CUANDO EL ARCHIVO SÍ TRAE
          // EL TIPO DE TASA EN EL BLOQUE DE RECUPERACIÓN.
          let tipoTasaImportada=upper(v[8]||"");
          if(!tipoTasaImportada){
            const numeroObligacion=nuevas.length+1;
            // RECUPERACIÓN ROBUSTA: normImportacionTDJ elimina tildes, por lo que
            // "OBLIGACIÓN" llega como "OBLIGACION". La búsqueda anterior
            // comparaba contra la versión acentuada y nunca encontraba el
            // bloque canónico "RECUPERACIÓN COMPLETA".
            for(let ri=0;ri<rows.length&&!tipoTasaImportada;ri++){
              const marca=rows[ri]||[];
              const marcaNormalizada=normImportacionTDJ(marca[0]);
              if(marcaNormalizada!=="OBLIGACION" || Number(marca[1])!==numeroObligacion)continue;
              for(let rj=ri+1;rj<Math.min(rows.length,ri+12);rj++){
                const encabezado=rows[rj]||[];
                const nhRec=encabezado.map(normImportacionTDJ);
                const ixTipoRec=nhRec.findIndex(x=>x==="TIPO DE TASA");
                if(ixTipoRec<0)continue;
                const valorRecuperado=upper(rows[rj+1]?.[ixTipoRec]||"");
                if(valorRecuperado)tipoTasaImportada=valorRecuperado;
                break;
              }
            }
          }
          // SEGUNDO RESPALDO: buscar el bloque de recuperación por su
          // cabecera de datos, sin depender de tildes ni del texto del título.
          if(!tipoTasaImportada){
            let numeroObligacion=nuevas.length+1;
            for(let ri=0;ri<rows.length&&!tipoTasaImportada;ri++){
              const encabezado=(rows[ri]||[]).map(normImportacionTDJ);
              if(encabezado[0]!=="DATOS OBLIGACION" || !encabezado.includes("TIPO DE TASA"))continue;
              const ixTipoRec=encabezado.findIndex(x=>x==="TIPO DE TASA");
              const valorRecuperado=upper(rows[ri+1]?.[ixTipoRec]||"");
              if(valorRecuperado){
                // Si el archivo contiene varias obligaciones, el orden de
                // los bloques canónicos coincide con el orden de importación.
                // Contamos cuántos bloques "DATOS OBLIGACION" preceden a este.
                const ordenBloque=rows.slice(0,ri).filter(row=>normImportacionTDJ(row?.[0])==="DATOS OBLIGACION").length+1;
                if(ordenBloque===numeroObligacion)tipoTasaImportada=valorRecuperado;
              }
            }
          }
          o.tipoTasa=tipoTasaImportada;
          o.tipoTasaConfirmada=Boolean(tipoTasaImportada);
        }

        // Vencimientos: se leen únicamente hasta la siguiente sección.
        const vh=idxFila(seg,r=>{
          const n=(r||[]).map(normImportacionTDJ);
          return (n.includes("Nº")||n.includes("NO")||n.includes("N")) &&
                 (n.includes("PERIODO")||n.includes("PERIODO / CUOTA")) &&
                 n.includes("FECHA VENCIMIENTO") &&
                 (n.includes("IMPUESTO DECLARADO")||n.includes("IMPORTE / IMPUESTO"));
        });
        if(vh>=0){
          const h=seg[vh]||[], nh=h.map(normImportacionTDJ);
          const ixN=nh.findIndex(x=>x==="Nº"||x==="NO"||x==="N");
          const ixP=nh.findIndex(x=>x==="PERIODO"||x==="PERIODO / CUOTA");
          const ixF=nh.findIndex(x=>x==="FECHA VENCIMIENTO");
          const ixI=nh.findIndex(x=>x==="IMPUESTO DECLARADO"||x==="IMPORTE / IMPUESTO");
          const arr=[];
          for(let i=vh+1;i<seg.length;i++){
            const r=seg[i]||[], s=normImportacionTDJ(r.filter(Boolean).join(" | "));
            if(!s)continue;
            if(/^(PAGOS REGISTRADOS|IMPUTACION POR|DETALLE DE INTERESES|ACTUALIZACION DE SANCION|OBLIGACION \d+ -)/.test(s))break;
            const f=fechaCampoTDJImport(r[ixF]), imp=truncarValorEntero(numExcel(r[ixI]));
            if(f&&imp>=0){
              const n=ixN>=0?Number(r[ixN]):NaN;
              arr.push({id:uid("VTO"),numero:Number.isFinite(n)&&n>0?n:arr.length+1,periodo:ixP>=0?r[ixP]:arr.length+1,fecha:f,impuesto:imp});
            }
          }
          if(arr.length){arr.forEach((v,i)=>v.numero=i+1);o.vencimientos=arr;}
        }

        // Pagos normales de ESTA obligación. Si el Excel del Liquidador
        // contiene TDJ dentro de este bloque histórico, esos registros se
        // separan inmediatamente y se convierten en títulos. Así no quedan
        // duplicados cuando además existe la sección TÍTULOS / TDJ.
        const ph=idxFila(seg,r=>{
          const n=(r||[]).map(normImportacionTDJ);
          const fecha=n.find(x=>x==="FECHA"||x==="FECHA PAGO"||x==="FECHA PAGO / CORTE"||x==="FECHA DE PAGO"||x==="FECHA DE PAGO / CORTE");
          const valor=n.find(x=>x==="VALOR"||x==="VALOR PAGO"||x==="VALOR DEL PAGO"||x==="VALOR PAGADO");
          const recibo=n[1]==="RECIBO"||n[1]==="RECIBO Nº"||n[1]==="RECIBO N";
          return n[0]==="Nº"&&recibo&&Boolean(fecha)&&Boolean(valor)&&n.includes("TIPO");
        });
        o.pagos=[];
        if(ph>=0){
          const h=seg[ph]||[], nh=h.map(normImportacionTDJ);
          const ixN=nh.findIndex(x=>x==="Nº"||x==="NO"||x==="N");
          const ixT=nh.findIndex(x=>x==="TDJ Nº"||x==="TDJ"||x==="TITULO"||x==="TÍTULO");
          const ixR=nh.findIndex(x=>x==="RECIBO Nº"||x==="RECIBO"||x==="RECIBO NÚMERO");
          const ixF=nh.findIndex(x=>x==="FECHA PAGO / CORTE"||x==="FECHA PAGO"||x==="FECHA DE PAGO"||x==="FECHA");
          const ixV=nh.findIndex(x=>x==="VALOR PAGO"||x==="VALOR"||x==="VALOR DEL PAGO"||x==="VALOR PAGADO");
          const ixTipo=nh.findIndex(x=>x==="TIPO"||x==="TIPO DE PAGO");
          const ixObs=nh.findIndex(x=>x==="OBSERVACIÓN"||x==="OBSERVACION");
          for(let i=ph+1;i<seg.length;i++){
            const r=seg[i]||[], srow=normImportacionTDJ(r.filter(Boolean).join(" | "));
            if(!srow)continue;
            if(/^(IMPUTACION POR|DETALLE DE INTERESES|ACTUALIZACION DE SANCION|RESUMEN FINAL|TITULOS \/ TDJ|TITULOS TDJ|RECUPERACION COMPLETA|FIN RECUPERACION|OBLIGACION \d+ -)/.test(srow))break;
            if(ixN>=0&&!/^\d+$/.test(String(r[ixN]??"").trim()))continue;
            const f=fechaCampoTDJImport(ixF>=0?r[ixF]:""), val=truncarValorEntero(numExcel(ixV>=0?r[ixV]:""));
            const tdjNum=upper(ixT>=0?r[ixT]||"":"").trim();
            const recibo=upper(ixR>=0?r[ixR]||"":"").trim();
            // Una fecha sin recibo, título ni valor conserva el corte del Excel.
            if(!f||val<0)continue;
            const tipo=upper(ixTipo>=0?r[ixTipo]||"TASA DIAN":"TASA DIAN");
            const obs=upper(ixObs>=0?r[ixObs]||"":"");
            if(tdjNum&&val>0){
              agregarTituloImportado(tdjNum,f,val,tipo,obs);
              continue;
            }
            o.pagos.push({id:uid("PAG"),numero:o.pagos.length+1,recibo,fecha:f,valor:val,tipo,observacion:obs});
          }
        }
        nuevas.push(o);
      }

      // TÍTULOS / TDJ: leer TODAS las tablas explícitas de títulos del Excel.
      // Se admiten TÍTULOS / TDJ — TÍTULOS REGISTRADOS, CONTROL FINAL y
      // TÍTULOS TDJ del bloque de RECUPERACIÓN COMPLETA. Todos se deduplican
      // por TDJ + fecha + valor para evitar duplicados del mismo título.
      const esCabeceraTitulos=(r)=>{
        const n=(r||[]).map(normImportacionTDJ);
        return n[0]==="Nº" &&
          (n[1]==="TDJ"||n[1]==="TDJ Nº"||n[1]==="TITULO"||n[1]==="TITULO Nº") &&
          n[2]==="FECHA" &&
          (n[3]==="VALOR"||n[3]==="VALOR ORIGINAL"||n[3]==="VALOR DEL TITULO");
      };
      const esFinTablaTitulos=(s)=>{
        return /^(RECUPERACION COMPLETA|FIN RECUPERACION|OBSERVACION|TOTAL ENDOSO)/.test(s);
      };
      const cabecerasTitulos=[];
      for(let i=0;i<rows.length;i++){
        if(esCabeceraTitulos(rows[i]))cabecerasTitulos.push(i);
      }
      cabecerasTitulos.forEach(hh=>{
        const h=rows[hh]||[], nh=h.map(normImportacionTDJ);
        const ixT=nh.findIndex(x=>x==="TDJ"||x==="TDJ Nº"||x==="TITULO"||x==="TITULO Nº");
        const ixF=nh.findIndex(x=>x==="FECHA");
        const ixV=nh.findIndex(x=>x==="VALOR"||x==="VALOR ORIGINAL"||x==="VALOR DEL TITULO");
        const ixTipo=nh.findIndex(x=>x==="TIPO"||x==="TIPO DE TASA");
        const ixObs=nh.findIndex(x=>x==="OBSERVACION"||x==="OBSERVACIÓN");
        for(let i=hh+1;i<rows.length;i++){
          const r=rows[i]||[];
          const nonEmpty=r.filter(x=>String(x??"").trim()!=="");
          const s=normImportacionTDJ(nonEmpty.join(" | "));
          if(!s)break;
          if(esFinTablaTitulos(s))break;
          if(ixT<0||ixF<0||ixV<0)continue;
          const f=fechaCampoTDJImport(r[ixF]);
          const val=truncarValorEntero(numExcel(r[ixV]));
          const tdjNum=upper(r[ixT]||"");
          if(f&&val>=0){
            agregarTituloImportado(
              tdjNum,f,val,
              upper(ixTipo>=0?r[ixTipo]||"TASA DIAN":"TASA DIAN"),
              upper(ixObs>=0?r[ixObs]||"":"")
            );
          }
        }
      });

      // SI EXISTE LA TABLA CANÓNICA "TÍTULOS / TDJ — TÍTULOS REGISTRADOS",
      // ESTA ES LA FUENTE DE VERDAD. EVITA QUE SECCIONES HISTÓRICAS DE PAGOS,
      // ENDOSOS O RECUPERACIÓN COMPLETA GENEREN UNA FILA PARCIAL PARA EL
      // PRIMER TÍTULO. TODOS LOS TÍTULOS SE LEEN POR TDJ + FECHA + VALOR.
      const titulosCanonicos=leerTitulosTDJRegistradosExcel(rows);
      const titulosRobustos=extraerTitulosTDJRobustoExcel(rows);
      const titulosFuente=titulosRobustos.length>titulosCanonicos.length?titulosRobustos:titulosCanonicos;
      if(titulosFuente.length){
        nuevosTitulos.length=0;
        const vistosCanonicos=new Set();
        titulosFuente.forEach((t,i)=>{
          const key=`${t.tdj}|${t.fecha}|${t.valor}`;
          if(vistosCanonicos.has(key))return;
          vistosCanonicos.add(key);
          nuevosTitulos.push({
            id:uid("TDJ"),numero:nuevosTitulos.length+1,
            tdj:t.tdj,fecha:t.fecha,valor:t.valor,
            observacion:t.observacion||""
          });
        });
      }

      if(!nuevas.length&&!nuevosTitulos.length){
        throw new Error("No se encontraron obligaciones ni títulos reconocibles.");
      }

      if(getMeta("NIT"))$("nitGlobal").value=String(getMeta("NIT")).replace(/\D/g,"");
      if(getMeta("RAZON SOCIAL"))$("razonGlobal").value=upper(getMeta("RAZON SOCIAL"));

      // Un respaldo múltiple puede conservar el modo oficial solo sin cuota.
      nuevas.forEach(o=>{
        if(esLiquidadorNormal||!beneficioSinCuota(o))o.tipoLiquidacion="PRIVADA";
        o.fechaAutoAdmisorio="";o.fechaProvidenciaDefinitiva="";
      });
      obligaciones=nuevas.length?nuevas:[nuevaObligacion(1)];
      titulos=nuevosTitulos.length?nuevosTitulos:[];
      recuperarTasasTDJ(rows,titulos,obligaciones);
      window.__tdjTiposCanonicos203=new Map(titulos.flatMap(t=>obligaciones.map(o=>[claveTasaTDJ(t.id,o.id),tipoTasaTDJ(t,o)])));
      resultado=null;
      $("resultadoTDJ").hidden=true;
      renderObligaciones();renderTitulos();actualizarSelectoresImportacion();

      const totalPagos=obligaciones.reduce((a,o)=>a+o.pagos.length,0);
      alert(`Excel importado correctamente.\n\nObligaciones: ${nuevas.length}\nVencimientos: ${obligaciones.reduce((a,o)=>a+o.vencimientos.length,0)}\nPagos normales: ${totalPagos}\nTítulos / TDJ: ${nuevosTitulos.length}\n\nLa liquidación NO se ejecutó. Revise los datos y luego pulse CALCULAR LIQUIDACIÓN.`);
    }catch(e){
      console.error("IMPORTACIÓN EXCEL TDJ",e);
      alert(`No fue posible importar el Excel. ${e.message||"Formato no reconocido."}`);
    }
  });
  input.click();
}

function limpiarDatosPestanaTDJ(){
  obligaciones=obligaciones.map((o,i)=>{const n=nuevaObligacion(i+1);n.pagos=Array.isArray(o.pagos)?o.pagos:[];return n;});
  $("nitGlobal").value="";$("razonGlobal").value="";
  document.querySelectorAll('[data-pane="datos"] input,[data-pane="datos"] select,[data-pane="datos"] textarea').forEach(el=>{
    if(el.type==="file")el.value="";
    else if(el.tagName==="SELECT")el.selectedIndex=0;
    else if(!el.readOnly)el.value="";
  });
  renderObligaciones();actualizarSelectoresImportacion();
}

function limpiarPagosPestanaTDJ(){
  obligaciones.forEach(o=>{o.pagos=[];});
  document.querySelectorAll('[data-pane="pagos"] input,[data-pane="pagos"] textarea').forEach(el=>{
    if(el.type==="file")el.value="";
    else if(!el.readOnly)el.value="";
  });
  renderPagos();
}

function limpiarTodo(){
  if(!confirm("¿Desea iniciar una nueva liquidación de títulos?"))return;
  $("nitGlobal").value="";$("razonGlobal").value="";
  obligaciones=[nuevaObligacion(1)];titulos=[];resultado=null;resultadoDesactualizado=false;
  $("resultadoTDJ").hidden=true;
  renderObligaciones();renderPagos();renderTitulos();actualizarSelectoresImportacion();

  // LIMPIEZA FORZADA DEL DOM: elimina cualquier valor que el navegador
  // haya conservado/autocompletado, incluida la fecha visible y su calendario.
  const limpiarCampo=(el)=>{if(!el)return;el.value="";el.defaultValue="";el.removeAttribute("value");el.setAttribute("autocomplete","off");};
  document.querySelectorAll("#tablaTitulos input").forEach(limpiarCampo);
  document.querySelectorAll("#tablaTitulos .fecha-native").forEach(limpiarCampo);
  limpiarCampo($("importarTitulosTexto"));
  const resImp=$("resultadoImportacionTitulos");if(resImp)resImp.textContent="";
  const nota=$("notaEndoso");if(nota)nota.textContent="";
  ["resTotalTitulos","resAplicado","resSaldo","resEndoso"].forEach(id=>{const el=$(id);if(el)el.textContent="$ 0";});
  ["tablaResultadoObligaciones","tablaAplicacion","tablaEndoso"].forEach(id=>{const tb=$(id)?.querySelector("tbody");if(tb)tb.innerHTML="";});

  // Estado canónico final: títulos sin filas hasta que el usuario agregue o importe.
  titulos=[];
  renderTitulos();
  document.querySelectorAll("#tablaTitulos input").forEach(limpiarCampo);
  document.querySelectorAll("#tablaTitulos .fecha-native").forEach(limpiarCampo);
  actualizarVisibilidadTasasObligacionesTDJ();
  refrescarTabActualTDJ();
  window.scrollTo({top:0,behavior:"smooth"});
}


// ================================================================
// IMPORTACIÓN TDJ RECONSTRUIDA DESDE CERO — v16.33.123
// Regla: un título tiene únicamente TDJ + FECHA + VALOR.
// ================================================================
function separarFilaImportacionTDJ(linea){
  const s=String(linea??"").trim();
  if(!s)return [];
  if(s.includes("\t"))return s.split("\t").map(x=>String(x??"").trim());
  if(s.includes("|"))return s.replace(/^\s*\|/,"").replace(/\|\s*$/,"").split("|").map(x=>String(x??"").trim());
  if(s.includes(";"))return s.split(";").map(x=>String(x??"").trim());
  const csv=s.split(",");
  const esMontoConComas=/^\$?\s*\d{1,3}(?:,\d{3})+(?:\s*)$/.test(s);
  if(!esMontoConComas&&csv.length>=3)return csv.map(x=>String(x??"").trim());
  const dobles=s.split(/\s{2,}/).map(x=>x.trim()).filter(Boolean);
  if(dobles.length>=3)return dobles;
  return s.split(/\s+/).map(x=>x.trim()).filter(Boolean);
}
function numeroTituloImportacion(v){
  let s=String(v??"").trim().replace(/^TDJ\s*(?:N[°º]?|NO\.?|NUM(?:ERO)?\.?)?\s*[:#-]?/i,"").trim();
  if(!s)return "";
  const sci=s.match(/^[+-]?\d+(?:[\.,]\d+)?[eE][+-]?\d+$/);
  if(sci){
    const n=Number(s.replace(",","."));
    if(Number.isFinite(n))s=String(Math.trunc(n));
  }
  return s.replace(/\D/g,"");
}
function fechaTituloImportacion(v){return fechaISO(v)||"";}
function valorTituloImportacion(v){
  const raw=String(v??"").trim();
  if(!raw)return 0;
  const sci=raw.match(/^[+-]?\d+(?:[\.,]\d+)?[eE][+-]?\d+$/);
  if(sci){
    const n=Number(raw.replace(",","."));
    return Number.isFinite(n)?truncarValorEntero(n):0;
  }
  const n=numeroDesdeTexto(raw);
  return Number.isFinite(n)?truncarValorEntero(n):0;
}
function importarTitulosTDJNuevo(texto){
  const lines=String(texto??"").replace(/\r/g,"").split("\n").filter(x=>x.trim());
  if(!lines.length)throw new Error("No hay información para importar títulos / TDJ.");
  const encontrados=[];
  const vistos=new Set();
  const agregar=(tdj,fecha,valor,observacion="")=>{
    const t=numeroTituloImportacion(tdj), f=fechaTituloImportacion(fecha), v=valorTituloImportacion(valor);
    if(!t||!f||!(v>0))return;
    const key=t+"|"+f+"|"+v;
    if(vistos.has(key))return;
    vistos.add(key);
    encontrados.push({tdj:t,fecha:f,valor:v,observacion:upper(observacion||"")});
  };

  // TABLA CON ENCABEZADOS: TDJ + FECHA + VALOR, en cualquier orden.
  for(let h=0;h<Math.min(lines.length,25);h++){
    const c=separarFilaImportacionTDJ(lines[h]);
    if(c.length<3)continue;
    const n=c.map(normImportacionTDJ);
    const ixT=n.findIndex(x=>x==="TDJ"||x.includes("TDJ N")||x.includes("NUMERO TDJ")||x==="TITULO"||x.includes("TITULO N")||x.includes("TITULO DE DEPOSITO"));
    const ixF=n.findIndex(x=>x==="FECHA"||x.includes("FECHA TDJ")||x.includes("FECHA TITULO")||x.includes("FECHA DEPOSITO")||x.includes("FECHA PAGO"));
    const ixV=n.findIndex(x=>x==="VALOR"||x.includes("VALOR TDJ")||x.includes("VALOR TITULO")||x.includes("VALOR ORIGINAL")||x.includes("VALOR DEPOSITO"));
    if(ixT<0||ixF<0||ixV<0)continue;
    for(let r=h+1;r<lines.length;r++){
      const row=separarFilaImportacionTDJ(lines[r]);
      if(!row.length)continue;
      const textoFila=normImportacionTDJ(row.join(" | "));
      if(/^(TOTAL|ENDOSO|OBSERVACION|OBSERVACIONES|FIN|RECUPERACION COMPLETA|RESUMEN FINAL)/.test(textoFila))break;
      const f=fechaTituloImportacion(row[ixF]??""), t=numeroTituloImportacion(row[ixT]??""), v=valorTituloImportacion(row[ixV]??"");
      if(t&&f&&v>0){
        const ixO=n.findIndex(x=>x==="OBSERVACION"||x==="OBSERVACIONES");
        agregar(t,f,v,ixO>=0?row[ixO]:"");
      }
    }
    if(encontrados.length)return encontrados;
  }

  // SIN ENCABEZADO: TDJ | FECHA | VALOR, FECHA | TDJ | VALOR,
  // o columnas separadas por espacios.
  for(const line of lines){
    const c=separarFilaImportacionTDJ(line);
    if(c.length<3)continue;
    let ixF=-1;
    for(let i=0;i<c.length;i++){if(fechaTituloImportacion(c[i])){ixF=i;break;}}
    if(ixF<0)continue;
    const candidatos=[];
    for(let i=0;i<c.length;i++){
      if(i===ixF)continue;
      const raw=String(c[i]??"").trim();
      if(!raw)continue;
      const n=valorTituloImportacion(raw);
      if(!(n>0))continue;
      candidatos.push({i,raw,n,tieneSeparadorMonetario:/[\$\.]/.test(raw)});
    }
    if(candidatos.length<2)continue;
    const antes=candidatos.filter(x=>x.i<ixF), despues=candidatos.filter(x=>x.i>ixF);
    let tdjCell=null,valCell=null;
    if(antes.length&&despues.length){
      tdjCell=antes[antes.length-1]; valCell=despues[0];
    }else{
      valCell=candidatos.find(x=>x.tieneSeparadorMonetario)||candidatos[candidatos.length-1];
      tdjCell=candidatos.find(x=>x!==valCell)||candidatos[0];
    }
    if(tdjCell&&valCell)agregar(tdjCell.raw,c[ixF],valCell.n);
  }

  // FORMATO VERTICAL: TDJ, FECHA y VALOR en líneas etiquetadas.
  if(!encontrados.length){
    let tdj="",fecha="",valor=0;
    for(const line of lines){
      const n=normImportacionTDJ(line), raw=String(line).trim();
      if(n.startsWith("TDJ")||n.startsWith("TITULO DE DEPOSITO")){
        tdj=numeroTituloImportacion(raw);
      }else if(n.startsWith("FECHA")){
        const m=raw.split(/[:\t|;]/).slice(1).join(" ").trim();
        fecha=fechaTituloImportacion(m)||fechaTituloImportacion(raw.replace(/^.*?FECHA[^:]*[:\-]?/i,""));
      }else if(n.startsWith("VALOR")){
        const m=raw.split(/[:\t|;]/).slice(1).join(" ").trim();
        valor=valorTituloImportacion(m)||valorTituloImportacion(raw.replace(/^.*?VALOR[^:]*[:\-]?/i,""));
      }
      if(tdj&&fecha&&valor>0){agregar(tdj,fecha,valor);tdj="";fecha="";valor=0;}
    }
  }
  if(!encontrados.length)throw new Error("No se encontraron títulos / TDJ. El formato mínimo es: TDJ | FECHA | VALOR.");
  return encontrados;
}

// Importación incremental, independiente del número de obligaciones.
function anexarTitulosUnicosTDJ(encontrados,etiqueta="Importación"){
  const clave=p=>[numeroTituloImportacion(p?.tdj),fechaTituloImportacion(p?.fecha),truncarValorEntero(p?.valor||0)].join("|");
  const existentes=new Set(titulos.map(clave));
  let agregados=0,omitidos=0;
  for(const p of encontrados){
    const tdj=numeroTituloImportacion(p?.tdj),fecha=fechaTituloImportacion(p?.fecha),valor=truncarValorEntero(p?.valor||0);
    if(!tdj||!fecha||valor<=0)continue;
    const key=[tdj,fecha,valor].join("|");
    if(existentes.has(key)){omitidos++;continue;}
    existentes.add(key);
    titulos.push({id:uid("TDJ"),numero:titulos.length+1,tdj,fecha,valor,observacion:upper(p?.observacion||""),_orden:Date.now()+agregados});
    agregados++;
  }
  if(agregados){
    ordenarTitulosCronologicamente();
    resultado=null;resultadoDesactualizado=true;
    $("resultadoTDJ").hidden=true;
    renderTitulos();
  }
  $("importarTitulosTexto").value="";
  $("resultadoImportacionTitulos").textContent=`${etiqueta}: ${agregados} nuevo(s), ${omitidos} duplicado(s) omitido(s), ${titulos.length} título(s) en total.`;
}
function importarTitulos(){
  const text=$("importarTitulosTexto").value.trim();
  if(!text)return alert("Pegue primero los datos de los títulos.");
  try{
    const encontrados=importarTitulosTDJNuevo(text);
    anexarTitulosUnicosTDJ(encontrados,"Importación TDJ");
  }catch(e){console.error("IMPORTACIÓN TDJ",e);alert(e.message||"No fue posible reconocer los títulos/TDJ.");}
}
function activarTab(nombre){
  document.querySelectorAll(".tab-btn").forEach(b=>b.classList.toggle("active",b.dataset.tab===nombre));
  document.querySelectorAll(".tab-pane").forEach(p=>p.classList.toggle("active",p.dataset.pane===nombre));
  if(nombre==="pagos")renderPagos();
  requestAnimationFrame(()=>{
    if(nombre==="pagos")renderPagos();
    const pane=document.querySelector(`.tab-pane[data-pane="${nombre}"]`);
    if(pane)pane.classList.add("active");
  });
  window.scrollTo({top:0,behavior:"smooth"});
}
function refrescarTabActualTDJ(){
  const nombre=document.querySelector(".tab-btn.active")?.dataset.tab||"datos";
  requestAnimationFrame(()=>activarTab(nombre));
}
function iniciarTabs(){
  document.querySelectorAll(".tab-btn").forEach(b=>b.addEventListener("click",()=>activarTab(b.dataset.tab)));
}

function init(){
  obligaciones=[nuevaObligacion(1)];titulos=[];renderObligaciones();renderPagos();renderTitulos();
  const razonGlobal=$("razonGlobal");
  if(razonGlobal){
    // NO USAR upper() DURANTE INPUT: trim() ELIMINARÍA EL ESPACIO FINAL
    // CADA VEZ QUE EL USUARIO PRESIONE LA BARRA ESPACIADORA.
    razonGlobal.value=upperPreserveSpaces(razonGlobal.value);
    razonGlobal.addEventListener("input",()=>{razonGlobal.value=upperPreserveSpaces(razonGlobal.value);});
    razonGlobal.addEventListener("blur",()=>{razonGlobal.value=razonGlobal.value.trim();});
  }
  const bind=(id,event,fn)=>{const el=$(id);if(el)el.addEventListener(event,fn);};
  bind("btnAgregarObligacion","click",agregarObligacion);bind("btnAgregarTitulo","click",agregarTitulo);document.querySelectorAll(".tdj-excel").forEach(b=>b.addEventListener("click",exportarExcelTDJ));document.querySelectorAll(".tdj-pdf").forEach(b=>b.addEventListener("click",exportarPdfTDJ));bind("btnProcesarImportTitulos","click",importarTitulos);bind("btnImportarObligacionTDJ","click",()=>importarObligacionGlobal());bind("btnImportarPagosTDJ","click",()=>importarPagosGlobal());document.querySelectorAll(".tdj-import-excel").forEach(b=>b.addEventListener("click",importarExcelTDJ));document.querySelectorAll(".btn-calcular-tdj").forEach(b=>b.addEventListener("click",()=>aplicarTitulos()));document.querySelectorAll(".btn-limpiar-tdj").forEach(b=>b.addEventListener("click",()=>{if(b.id==="btnLimpiarTitulosGlobal")return;const pane=b.closest(".tab-pane")?.dataset.pane;if(pane==="datos")limpiarDatosPestanaTDJ();else if(pane==="pagos")limpiarPagosPestanaTDJ();else limpiarTodo();}));iniciarTabs();renderPanelesTasasIPC();
  setStatus("CARGANDO MOTOR DE LIQUIDACIÓN...","loading");
  normalizarDatosLocal().then(()=>{renderPagos();renderObligaciones();refrescarTasasPagos();renderPanelesTasasIPC();setStatus("MOTOR DE LIQUIDACIÓN DISPONIBLE","ok");cargarSupabase();}).catch(e=>{console.error(e);setStatus("ERROR CARGANDO PARÁMETROS","error");});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();

// BEGIN IMPORTACION WEB PDF 273 — adaptador de campos; motores e importadores previos intactos.
import {prepararImportacion as prepararWebPDF273,elegirDestino as elegirDestinoWebPDF273,validarEntrada as validarWebPDF273} from './importacion-web-pdf/modelo.js?v=16.33.316';
export function contextoImportacionWebPDF273(){
 return {obligaciones:structuredClone(obligaciones),nit:$("nitGlobal").value.replace(/\D/g,''),razonSocial:$("razonGlobal").value};
}
export function aplicarImportacionWebPDF273(entrada,preferido=''){
 if(!motor)throw Error('Espere a que termine la carga de parámetros antes de importar.');
 const fuente=validarWebPDF273(entrada),contexto=contextoImportacionWebPDF273(),destino=elegirDestinoWebPDF273(contexto,fuente,preferido);
 const {datos:d,resumen}=prepararWebPDF273({...destino,nit:contexto.nit,razonSocial:contexto.razonSocial},fuente);
 if(!CONCEPTOS.includes(d.concepto))throw Error('Este impuesto no está disponible en el liquidador.');
 d.vencimientos=d.vencimientos.map(v=>({...v,id:v.id||uid('VTO'),periodo:v.periodo||String(v.numero)}));
 d.pagos=d.pagos.map(p=>({...p,id:p.id||uid('PAGO'),observacion:p.observacion||''}));
 obligaciones=obligaciones.map(o=>o.id===destino.id?d:o);
 $("nitGlobal").value=d.nit;$("razonGlobal").value=d.razonSocial;
 invalidarResultadoTDJ();renderObligaciones();renderPagos();
 return resumen;
}
// END IMPORTACION WEB PDF 273

export function aplicarRespaldoPDF(fuente,confirmar){
  if(!motor)throw Error('Espere a que termine la carga de parámetros antes de importar.');
  const respaldo=prepararRespaldo(fuente,true);
  if(respaldo.obligaciones.some(o=>!CONCEPTOS.includes(o.concepto))){
    throw Error('Una obligación contiene un impuesto que no está disponible en TDJ.');
  }
  if(($("nitGlobal").value||$("razonGlobal").value||titulos.some(t=>t.tdj||t.valor)||
      obligaciones.some(o=>o.concepto||o.pagos.length||o.valorSancion))&&!confirmar())return null;

  const nuevas=respaldo.obligaciones.map((o,i)=>({
    ...nuevaObligacion(i+1),...o,anio:Number(o.anio)||'',tipoLiquidacion:'PRIVADA',
    tipoTasa:o.tipoTasa||'TASA DIAN',tipoTasaConfirmada:Boolean(o.tipoTasa),
    vencimientos:o.vencimientos.map(v=>({...v,id:uid('VTO')})),
    pagos:o.pagos.map(p=>({...p,id:uid('PAGO'),tipo:p.tipo||'TASA DIAN'}))
  }));
  const nuevosTitulos=respaldo.titulos.map((t,i)=>({
    ...nuevoTitulo(i+1),tdj:t.tdj,fecha:t.fecha,valor:t.valor,observacion:t.observacion,
    tasasPorObligacion:Object.fromEntries(nuevas.map((o,j)=>[o.id,t.tiposObligacion[j]||t.tipo||o.tipoTasa]))
  }));
  obligaciones=nuevas;
  titulos=nuevosTitulos;
  window.__tdjTiposCanonicos203=new Map(titulos.flatMap(t=>obligaciones.map(o=>[claveTasaTDJ(t.id,o.id),tipoTasaTDJ(t,o)])));
  $("nitGlobal").value=respaldo.nit;
  $("razonGlobal").value=respaldo.razonSocial;
  resultado=null;
  $("resultadoTDJ").hidden=true;
  invalidarResultadoTDJ();renderObligaciones();renderTitulos();actualizarSelectoresImportacion();
  return {obligaciones:nuevas.length,pagos:nuevas.reduce((n,o)=>n+o.pagos.filter(p=>p.valor).length,0),titulos:titulos.length};
}
