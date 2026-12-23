import {habilitarOperacionesValor,olvidarOperacionValor,textoValorConfirmado} from "./operaciones-valores.js?v=16.33.313";
import {beneficioSinCuota, erroresBeneficioSoloSancion, tiposSoloSancion} from "./beneficio-solo-sancion-306.js?v=16.33.313";
import {esConsultaBeneficio} from './proyeccion-beneficio-276.js?v=16.33.311';
import {crearRespaldo,respaldoPDFExportable,prepararRespaldo} from "./importacion-web-pdf/respaldo.js?v=16.33.285";
import {favorabilidadAutomatica} from "./favorabilidad-2010.js?v=16.33.268";
import {TIPO_688_50} from "./decreto-688-50.js?v=16.33.266";
import {cargarUVTConRespaldo,protegerMinimaUVT} from "./uvt-parametros.js?v=16.33.263";
import {resultadoExcedentesSoporte} from "./excedentes-soporte.js?v=16.33.311";
import {dinero,numeroDesdeTexto,truncarValorEntero,fechaISO,fechaVisible} from "./utilidades.js?v=16.33.161";
import {importarDatosInteligente} from "./importador.js?v=16.33.161";
import {MotorLiquidacion} from "./motor-liquidacion.js?v=16.33.320";
import {MotorLiquidacionOficial} from "./motor-liquidacion-oficial.js?v=16.33.322";
import {ActualizadorSancion} from "./actualizacion-sancion.js?v=16.33.161";
import {CalendarioTributario} from "./calendario-tributario.js?v=16.33.161";
import {MotorNormativoHistorico} from "./motor-normativo-historico.js?v=16.33.161";
import {importarDatosObligacionInteligente} from "./importador-obligacion.js?v=16.33.161";
import {SUPABASE_URL,SUPABASE_ANON_KEY} from "./supabase-config.js?v=16.33.161";
import {leerXlsxPrimeraHoja,numExcel,fechaExcel,norm as normExcel} from "./importador-excel.js?v=16.33.222";
import {TIPO_1419,esTipoDecreto1419,validarSeleccion1419} from "./decreto-1419.js?v=16.33.311";
import {ajustarTDJParaPagosPosteriores,ordenarMovimientosCronologicos} from "./prioridad-tdj-v132.js?v=16.33.161";
import {esTituloDian,ajustarBeneficioTituloDian,tipoEfectivoTituloDian,filtrarReglasFechaTitulo1419} from "./tdj-fechas-dian-206.js?v=16.33.206";

const $=id=>document.getElementById(id);
const tasaPdfArt45=(x,valor)=>Number(valor).toFixed(String(x?.tipoAplicado||"").includes("ART. 45 LEY 2155")?2:3)+"%";
const TIPOS=[
  "TASA DIAN",
  "ART. 45 LEY 2155",
  "ART. 91 LEY 2277",
  "ART. 93 LEY 2277 - OMISAS",
  TIPO_688_50,
  "ART. 120 LEY 2010 2018 PARAG 3- IBC+2",
  "ART. 20 DECRETO 1474 DE 2025",
  "ART. 21 DECRETO 1474 DE 2025, OMISO- CORRECION",
  "ART. 3 DECRETO 0240 DE 2026",
  "ART. 4 DECRETO 0240 DE 2026, OMISO- CORRECION",
  TIPO_1419.ART9,
  TIPO_1419.ART10_OMISO,
  TIPO_1419.ART10_CORRECCION
];

let motor=null,motorPrivado=null,motorOficial=null,actualizadorSancion=null,calendarioMotor=null,normativoHistorico=null;
let uvt=[],tasasMoratorias=[],tasasBase=[],ipc=[],ipcBase=[],ipcCentrales=[],beneficios=[],sanciones=[],reglasObligaciones=[],calendarioData=null;
let pagos=[];
let tasasPersonalizadas=[];
let tasasCentrales=[];
let supabaseClient=null;
let adminEmail=null;
let ultimaLiquidacion=null;
let obligacionVencimientos=[{id:"VTO-1",numero:1,periodo:1,fecha:"",impuesto:0}];
let limpiando=false;
// Estado de interfaz: conserva sanción y pagos mientras el funcionario navega entre pestañas.
let estadoSancionUI={tiene:"",valor:"",fecha:""};

const esc=v=>String(v??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]));
const upper=v=>String(v??"").trim().toUpperCase();
const hoyISO=()=>new Date().toISOString().slice(0,10);


const URL_TIM_DIAN="https://www.dian.gov.co/normatividad/Paginas/TIM.aspx";
const MESES_TASA=["","ENERO","FEBRERO","MARZO","ABRIL","MAYO","JUNIO","JULIO","AGOSTO","SEPTIEMBRE","OCTUBRE","NOVIEMBRE","DICIEMBRE"];
const MES_NUM={ENERO:1,FEBRERO:2,MARZO:3,ABRIL:4,MAYO:5,JUNIO:6,JULIO:7,AGOSTO:8,SEPTIEMBRE:9,OCTUBRE:10,NOVIEMBRE:11,DICIEMBRE:12};
function primerDiaMes(anio,mes){return `${Number(anio)}-${String(Number(mes)).padStart(2,"0")}-01`;}
function ultimoDiaMes(anio,mes){return new Date(Number(anio),Number(mes),0).toISOString().slice(0,10);}
async function iniciarSupabase(){
  const url=String(SUPABASE_URL||"").trim();
  const key=String(SUPABASE_ANON_KEY||"").trim();
  if(!url||!key||url.includes("PEGAR_AQUI")||key.includes("PEGAR_AQUI"))return null;
  try{
    // Supabase se carga de forma diferida para que una caída o bloqueo del CDN
    // nunca impida iniciar el liquidador con sus parámetros locales.
    const modulo=await conTiempoLimite(import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/+esm"),6000);
    return modulo.createClient(url,key);
  }catch(e){
    console.error("No se pudo cargar/inicializar Supabase. Se continuará con parámetros locales.",e);
    return null;
  }
}
function conTiempoLimite(promise,ms=8000){
  return Promise.race([
    promise,
    new Promise((_,reject)=>setTimeout(()=>reject(new Error("TIEMPO_ESPERA_SUPABASE")),ms))
  ]);
}
function renderIPC(){
  const tbody=$("tablaIPC")?.querySelector("tbody");
  if(!tbody)return;
  tbody.innerHTML="";
  const filas=ipcCentrales.length?ipcCentrales:ipc;
  [...filas].sort((a,b)=>Number(b.anio_inflacion??b.anioInflacion)-Number(a.anio_inflacion??a.anioInflacion)).forEach(x=>{
    const anio=Number(x.anio_inflacion??x.anioInflacion);
    const valor=Number(x.inflacion??0);
    const desde=String(x.aplicable_desde??x.aplicableDesde??"").slice(0,10);
    const tr=document.createElement("tr");
    tr.innerHTML=`<td>${anio}</td><td>${(valor*100).toFixed(2)}%</td><td>${fechaVisible(desde)}</td><td>${esc(x.fuente_url||x.fuente||"SUPABASE")}</td><td>${esc(x.norma||"—")}</td>`;
    tbody.appendChild(tr);
  });
}
function ipcRemotoPorAnio(anio){return ipcCentrales.find(x=>Number(x.anio_inflacion)===Number(anio));}
function prepararIPCRemoto(){
  ipcBase=JSON.parse(JSON.stringify(ipc));
  if(!ipcCentrales.length){ipc=ipcBase;return;}
  const mapa=new Map(ipcBase.map(x=>[Number(x.anioInflacion??x.anio_inflacion),x]));
  for(const x of ipcCentrales){const y=Number(x.anio_inflacion);mapa.set(y,{anioInflacion:y,inflacion:Number(x.inflacion),aplicableDesde:String(x.aplicable_desde).slice(0,10),fuente:x.fuente_url||x.fuente||"SUPABASE"});}
  ipc=[...mapa.values()].sort((a,b)=>a.anioInflacion-b.anioInflacion);
  reconstruirMotor();
}
function mensajeActualizacionesPendientes(){
  const box=$("avisosParametros"); if(!box)return;
  const hoy=new Date(); const anio=hoy.getFullYear(), mes=hoy.getMonth()+1, dia=hoy.getDate();
  const pendientes=[];
  const timOk=tasasCentrales.some(t=>String(t.fecha_inicio).slice(0,7)===`${anio}-${String(mes).padStart(2,"0")}` && String(t.tipo_tasa)==="TASA DIAN");
  if(dia<=7 && supabaseClient && !timOk) pendientes.push(`Actualizar TIM — ${MESES_TASA[mes]} ${anio}`);
  const ipcObjetivo=anio-1;
  const ipcOk=ipcObjetivo>=2003 && ipcCentrales.some(x=>Number(x.anio_inflacion)===ipcObjetivo);
  if(ipcObjetivo>=2003 && !ipcOk && supabaseClient) pendientes.push(`Actualizar IPC — año ${ipcObjetivo}`);
  if(!supabaseClient){box.hidden=true;return;}
  box.hidden=!pendientes.length;
  if(pendientes.length)box.innerHTML=`<strong>Parámetros pendientes de actualización:</strong> ${pendientes.map(x=>`<span class="aviso-parametro">${esc(x)}</span>`).join(" ")}<span class="aviso-parametro-nota">El aviso es informativo y no bloquea el liquidador.</span>`;
}
async function cargarIPCRemotos(){
  if(!supabaseClient)return false;
  let data,error;
  try{
    ({data,error}=await conTiempoLimite(supabaseClient.from("ipc_liquidador").select("id,anio_inflacion,inflacion,aplicable_desde,fuente_url,norma,estado").order("anio_inflacion",{ascending:true})));
  }catch(e){
    console.warn("No fue posible consultar IPC en Supabase dentro del tiempo de espera.",e);
    $("estadoIPCConexion").textContent="Supabase no respondió; se usan parámetros locales.";
    return false;
  }
  if(error){console.error(error);$("estadoIPCConexion").textContent="No fue posible leer Supabase.";return false;}
  ipcCentrales=Array.isArray(data)?data:[];
  prepararIPCRemoto();
  $("estadoIPCConexion").textContent=`Conectado · ${ipcCentrales.length} IPC anuales`;
  renderIPC();
  mensajeActualizacionesPendientes();
  return true;
}
async function guardarIPCManual(){
  if(!esAdministradorLogueado())return alert("Inicie sesión como administrador para guardar un IPC.");
  if(!supabaseClient)return alert("Supabase no está configurado.");
  const anio=Number($("ipcAnio").value);
  const valor=numeroTasaTexto($("ipcValor").value);
  const norma=String($("ipcNorma")?.value||"").trim()||null;
  if(!Number.isInteger(anio)||anio<1900||anio>2100)return alert("Ingrese un año válido.");
  if(!Number.isFinite(valor)||valor<0||valor>100)return alert("Ingrese un IPC entre 0 y 100%.");
  const payload={anio_inflacion:anio,inflacion:Number((valor/100).toFixed(8)),aplicable_desde:`${anio+1}-01-01`,fuente_url:"DANE / DIAN",norma,estado:"ACTIVA"};
  const {data:existente,error:err}=await supabaseClient.from("ipc_liquidador").select("id,inflacion").eq("anio_inflacion",anio).maybeSingle();
  if(err)return alert(`No fue posible consultar el IPC existente: ${err.message}`);
  let error;
  if(existente){({error}=await supabaseClient.from("ipc_liquidador").update(payload).eq("id",existente.id));}
  else {({error}=await supabaseClient.from("ipc_liquidador").insert(payload));}
  if(error)return alert(`No fue posible guardar el IPC: ${error.message}`);
  $("estadoIPC").innerHTML=`IPC central guardado: <strong>${valor.toFixed(2)}%</strong> · año ${anio}.`;
  await cargarIPCRemotos();
}
function renderTasasPersonalizadas(){
  const tbody=$("tablaTasasPersonalizadas")?.querySelector("tbody");
  if(!tbody)return;
  tbody.innerHTML="";
  const filas=tasasCentrales.length?tasasCentrales:[...tasasPersonalizadas].map(t=>({fecha_inicio:t.desde,fecha_fin:t.hasta,tasa:Number(t.tasa)/100,tipo_tasa:"TASA DIAN",fuente_url:t.fuente||"LOCAL",norma:null}));
  [...filas].sort((a,b)=>String(b.fecha_inicio).localeCompare(String(a.fecha_inicio))).forEach(t=>{
    const tr=document.createElement("tr");
    tr.innerHTML=`<td>${fechaVisible(t.fecha_inicio)}</td><td>${fechaVisible(t.fecha_fin)}</td><td>${(Number(t.tasa)*100).toFixed(3)}%</td><td>${esc(t.tipo_tasa||"TASA DIAN")}</td><td>${esc(t.fuente_url||"SUPABASE")}</td><td>${esc(t.norma||"—")}</td>`;
    tbody.appendChild(tr);
  });
}
function leerTasasPersonalizadas(){
  try{const raw=localStorage.getItem("liquidador_dian_tasas_personalizadas");tasasPersonalizadas=raw?JSON.parse(raw):[];if(!Array.isArray(tasasPersonalizadas))tasasPersonalizadas=[];}catch{tasasPersonalizadas=[];}
}
function guardarTasasPersonalizadas(){localStorage.setItem("liquidador_dian_tasas_personalizadas",JSON.stringify(tasasPersonalizadas));}
function reconstruirMotor(){
  actualizadorSancion=new ActualizadorSancion({ipc});
  motorPrivado=protegerMinimaUVT(new MotorLiquidacion({uvt,tasasMoratorias,ipc,beneficios,sanciones,reglasObligaciones}));
  motorOficial=protegerMinimaUVT(new MotorLiquidacionOficial({uvt,tasasMoratorias,ipc,beneficios,sanciones,reglasObligaciones,tasaPagoOficialIndividual:true,redondeoSancionOficialIndividual:true}));
  seleccionarMotorPorTipo();
}
function seleccionarMotorPorTipo(){
  const tipo=upper($("tipoLiquidacion")?.value||"");
  motor=tipo==="OFICIAL"?motorOficial:motorPrivado;
  return motor;
}
function aplicarTasaEnMemoria(desde,hasta,tasa,fuente="ACTUALIZACIÓN MANUAL",reconstruir=true){
  const d=String(desde).slice(0,10),h=String(hasta).slice(0,10),valor=Number(tasa)/100;
  const filaExistente=tasasMoratorias.find(x=>String(x.desde).slice(0,10)===d&&String(x.hasta).slice(0,10)===h);
  if(filaExistente){
    filaExistente.tasas=filaExistente.tasas||{};
    filaExistente.tasas["TASA DIAN"]=valor;
    filaExistente.formulario=Number(tasa);
    filaExistente.fuente=fuente;
    filaExistente.prioridadFuente=0;
  }else{
    tasasMoratorias.push({desde:d,hasta:h,tasas:{"TASA DIAN":valor},formulario:Number(tasa),metodologia:"INTERES_SIMPLE_DIARIO",fuente,prioridadFuente:0,id:`TIM-CUSTOM-${d}`});
  }
  tasasMoratorias.sort((a,b)=>String(a.desde).localeCompare(String(b.desde)));
  if(reconstruir)reconstruirMotor();
}
function aplicarTasasGuardadas(){
  tasasMoratorias=JSON.parse(JSON.stringify(tasasBase));
  for(const t of tasasPersonalizadas)aplicarTasaEnMemoria(t.desde,t.hasta,t.tasa,t.fuente||"ACTUALIZACIÓN MANUAL",false);
  reconstruirMotor();
}
function esAdministradorLogueado(){return Boolean(adminEmail);}
async function verificarAdministrador(){
  if(!supabaseClient)return false;
  let authData;
  try{authData=await conTiempoLimite(supabaseClient.auth.getUser());}
  catch(e){console.warn("Supabase Auth no respondió durante el arranque.",e);adminEmail=null;actualizarUIAdmin();return false;}
  const {data:{user}}=authData;
  adminEmail=user?.email||null;
  if(!user){actualizarUIAdmin();return false;}
  const {data,error}=await supabaseClient.from("admin_users").select("email").eq("email",user.email).maybeSingle();
  if(error){console.warn("No fue posible verificar administrador",error);adminEmail=null;actualizarUIAdmin();return false;}
  if(!data)adminEmail=null;
  actualizarUIAdmin();
  return Boolean(adminEmail);
}
function actualizarUIAdmin(){
  const estado=$("estadoAdmin"),login=$("btnIniciarAdmin"),logout=$("btnCerrarAdmin"),panel=$("panelEdicionTasa"),panelIPC=$("panelEdicionIPC");
  if(!estado)return;
  const ok=Boolean(adminEmail);
  estado.textContent=ok?`Administrador: ${adminEmail}`:"Modo consulta pública";
  if(login)login.hidden=ok;
  if(logout)logout.hidden=!ok;
  if(panel)panel.hidden=!ok;
  if(panelIPC)panelIPC.hidden=!ok;
}
async function iniciarSesionAdmin(){
  if(!supabaseClient)return alert("Supabase aún no está configurado en js/supabase-config.js.");
  const email=prompt("Correo del administrador:");
  if(email===null)return;
  const password=prompt("Contraseña de Supabase Auth:");
  if(password===null)return;
  const {error}=await supabaseClient.auth.signInWithPassword({email:email.trim(),password});
  if(error)return alert(`No fue posible iniciar sesión: ${error.message}`);
  if(!(await verificarAdministrador())){
    await supabaseClient.auth.signOut();
    return alert("El usuario inició sesión, pero no está autorizado como administrador de tasas.");
  }
  $("estadoTasas").innerHTML="Sesión de administrador iniciada. Puede registrar una nueva tasa central.";
}
async function cerrarSesionAdmin(){if(supabaseClient)await supabaseClient.auth.signOut();adminEmail=null;actualizarUIAdmin();$("estadoTasas").textContent="Sesión administrativa cerrada.";}
async function cargarTasasRemotas(){
  if(!supabaseClient){$("estadoTasasConexion").textContent="Supabase no configurado; se usan parámetros locales.";return false;}
  let data,error;
  try{
    ({data,error}=await conTiempoLimite(supabaseClient.from("tasas_liquidador").select("id,fecha_inicio,fecha_fin,tasa,tipo_tasa,fuente_url,norma,estado").eq("tipo_tasa","TASA DIAN").order("fecha_inicio",{ascending:true}).order("id",{ascending:true})));
  }catch(e){
    console.warn("No fue posible consultar tasas en Supabase dentro del tiempo de espera.",e);
    $("estadoTasasConexion").textContent="Supabase no respondió; se usan parámetros locales.";
    return false;
  }
  if(error){console.error(error);$("estadoTasasConexion").textContent="No fue posible leer Supabase.";return false;}
  tasasCentrales=Array.isArray(data)?data:[];
  for(const t of tasasCentrales)aplicarTasaEnMemoria(t.fecha_inicio,t.fecha_fin,Number(t.tasa)*100,t.fuente_url||"SUPABASE",false);
  reconstruirMotor();
  $("estadoTasasConexion").textContent=`Conectado · ${tasasCentrales.length} tasas centrales`;
  renderTasasPersonalizadas();
  return true;
}
function numeroTasaTexto(v){const s=String(v||"").trim().replace(/\s/g,"");if(s.includes(","))return Number(s.replace(/\./g,"").replace(",","."));return Number(s);}
async function guardarTasaManual(){
  if(!esAdministradorLogueado())return alert("Inicie sesión como administrador para guardar una tasa.");
  if(!supabaseClient)return alert("Supabase no está configurado.");
  const mes=Number($("tasaMes").value),anio=Number($("tasaAnio").value),tasa=numeroTasaTexto($("tasaValor").value),norma=String($("tasaNorma")?.value||"").trim()||null;
  if(!Number.isInteger(anio)||anio<1900||anio>2100)return alert("Ingrese un año válido.");
  if(!Number.isInteger(mes)||mes<1||mes>12)return alert("Seleccione un mes válido.");
  if(!Number.isFinite(tasa)||tasa<0||tasa>100)return alert("Ingrese una tasa entre 0 y 100%.");
  const desde=primerDiaMes(anio,mes),hasta=ultimoDiaMes(anio,mes);
  const {data:existente,error:errExist}=await supabaseClient.from("tasas_liquidador").select("id,tasa,fecha_inicio,fecha_fin,tipo_tasa").eq("fecha_inicio",desde).eq("fecha_fin",hasta).eq("tipo_tasa","TASA DIAN").maybeSingle();
  if(errExist)return alert(`No fue posible consultar la tasa existente: ${errExist.message}`);
  const payload={fecha_inicio:desde,fecha_fin:hasta,tasa:Number((tasa/100).toFixed(8)),tipo_tasa:"TASA DIAN",fuente_url:URL_TIM_DIAN,norma,estado:"ACTIVA"};
  if(existente){
    if(Math.abs(Number(existente.tasa)-payload.tasa)<1e-9){$("estadoTasas").innerHTML=`La tasa ${tasa.toFixed(3)}% para ${MESES_TASA[mes]} ${anio} ya está registrada. No se modificó nada.`;return;}
    const {error}=await supabaseClient.from("tasas_liquidador").update(payload).eq("id",existente.id);
    if(error)return alert(`No fue posible actualizar la tasa: ${error.message}`);
    $("estadoTasas").innerHTML=`Tasa central actualizada: <strong>${tasa.toFixed(3)}%</strong> · ${MESES_TASA[mes]} ${anio}.`;
  }else{
    const {error}=await supabaseClient.from("tasas_liquidador").insert(payload);
    if(error)return alert(`No fue posible guardar la tasa: ${error.message}`);
    $("estadoTasas").innerHTML=`Tasa central guardada: <strong>${tasa.toFixed(3)}%</strong> · ${MESES_TASA[mes]} ${anio}.`;
  }
  await cargarTasasRemotas();
  renderPagos();
}
async function actualizarDesdeDIAN(){
  await cargarTasasRemotas();
  $("estadoTasas").textContent="Tasas centrales recargadas desde Supabase.";
}

async function cargarDatos(){
  const estado=$("estadoSistema");
  if(estado){estado.className="indicador-parametros cargando";estado.title="Cargando parámetros";estado.setAttribute("aria-label","Cargando parámetros");}
  let normativoData;
  [uvt,tasasMoratorias,ipc,beneficios,sanciones,reglasObligaciones,calendarioData,normativoData]=await Promise.all([
    cargarUVTConRespaldo(),
    fetch("datos/tasas-moratorias.json").then(r=>r.json()),
    fetch("datos/ipc.json").then(r=>r.json()),
    fetch("datos/beneficios.json").then(r=>r.json()),
    fetch("datos/sanciones.json").then(r=>r.json()),
    fetch("datos/reglas-obligaciones.json").then(r=>r.json()),
    fetch("datos/calendario.json").then(r=>r.json()),
    fetch("datos/reglas-historicas.json").then(r=>r.json())
  ]);
  tasasBase=JSON.parse(JSON.stringify(tasasMoratorias));
  leerTasasPersonalizadas();
  aplicarTasasGuardadas();
  supabaseClient=await iniciarSupabase();
  await cargarTasasRemotas();
  await cargarIPCRemotos();
  await verificarAdministrador();
  mensajeActualizacionesPendientes();
  calendarioMotor=new CalendarioTributario({datos:calendarioData.tablas||[]});
  normativoHistorico=new MotorNormativoHistorico({datos:normativoData});
  if(estado){estado.className="indicador-parametros listo";estado.title="Parámetros cargados";estado.setAttribute("aria-label","Parámetros cargados");}
}

function datosSoloSancionUI(){return {tieneSancion:$("tieneSancion").value,valorSancion:numeroDesdeTexto(textoValorConfirmado($("valorSancion"))),fechaSancion:$("fechaSancion").value,vencimientos:obligacionVencimientos};}
function opcionesTipo(actual){return tiposSoloSancion(TIPOS,datosSoloSancionUI(),actual).map(t=>`<option value="${esc(t)}" ${actual===t?"selected":""}>${esc(t)}</option>`).join("");}
function dineroCampo(id){const el=$(id);if(!el)return;const n=numeroDesdeTexto(el.value);el.value=n?dinero(n):"";}
function fechaCampo(id){const el=$(id);if(!el)return "";const raw=String(el.value||"").trim();if(!raw)return "";const iso=fechaISO(raw);if(!iso){alert("Fecha no válida. Usa DD/MM/AA o DD/MM/AAAA.");el.value="";return "";}el.value=fechaVisible(iso);return iso;}
function sincronizarFechaDual(textId,pickerId,onChange=()=>{}){
  const text=$(textId),picker=$(pickerId);if(!text||!picker)return;
  const aplicar=iso=>{const valido=fechaISO(iso);if(valido){text.value=fechaVisible(valido);picker.value=valido;onChange(valido);}else if(!String(iso||"").trim()){text.value="";picker.value="";onChange("");}};
  picker.addEventListener("change",()=>aplicar(picker.value));
  const confirmar=()=>{const iso=fechaCampo(textId);if(iso)picker.value=iso;else if(!text.value.trim())picker.value="";onChange(iso||"");};
  text.addEventListener("blur",confirmar);
  text.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();confirmar();const focusables=[...document.querySelectorAll("input:not([disabled]):not([readonly]),select:not([disabled]),textarea:not([disabled]),button:not([disabled])")];const i=focusables.indexOf(text);if(i>=0&&focusables[i+1])focusables[i+1].focus();}});
  picker.addEventListener("click",()=>{try{if(typeof picker.showPicker==="function")picker.showPicker();}catch{}});
}
function montarFechaDual(root,onChange=()=>{}){
  if(!root)return;const text=root.querySelector(".fecha-campo"),picker=root.querySelector(".fecha-native");if(!text||!picker)return;
  const aplicar=iso=>{const valido=fechaISO(iso);if(valido){text.value=fechaVisible(valido);picker.value=valido;onChange(valido);}else if(!String(iso||"").trim()){text.value="";picker.value="";onChange("");}};
  picker.addEventListener("change",()=>aplicar(picker.value));
  // Al completar una fecha válida escrita manualmente, actualiza de inmediato
  // el dato dependiente (por ejemplo, la TIM del pago), sin esperar a perder
  // el foco y sin reconstruir toda la fila.
  text.addEventListener("input",()=>{
    const raw=String(text.value||"").trim();
    if(raw.length===10){
      const iso=fechaISO(raw);
      if(iso){picker.value=iso;onChange(iso);}
    }
  });
  const confirmar=()=>{const iso=fechaCampo(text.id);if(iso)picker.value=iso;else if(!text.value.trim())picker.value="";onChange(iso||"");};
  text.addEventListener("blur",confirmar);
  text.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();confirmar();const focusables=[...document.querySelectorAll("input:not([disabled]):not([readonly]),select:not([disabled]),textarea:not([disabled]),button:not([disabled])")];const i=focusables.indexOf(text);if(i>=0&&focusables[i+1])focusables[i+1].focus();}});
  picker.addEventListener("click",()=>{try{if(typeof picker.showPicker==="function")picker.showPicker();}catch{}});
}
function campoFechaHtml({idText,idPicker,value="",clase=""}){const iso=fechaISO(value);return `<div class="fecha-dual"><input id="${esc(idText)}" class="fecha-campo ${esc(clase)}" type="text" inputmode="numeric" maxlength="10" placeholder="dd/mm/aa o dd/mm/aaaa" value="${esc(fechaVisible(iso))}"><input id="${esc(idPicker)}" class="fecha-native" type="date" aria-label="Abrir calendario" title="Abrir calendario" value="${esc(iso)}"></div>`;}

function actualizarCamposTipoLiquidacion(){
  const tipo=upper($("tipoLiquidacion")?.value||"");
  const esOficial=tipo==="OFICIAL";
  const campoAuto=$("campoFechaAutoAdmisorio");
  const campoProv=$("campoFechaProvidenciaDefinitiva");
  if(campoAuto)campoAuto.hidden=!esOficial;
  if(campoProv)campoProv.hidden=!esOficial;
  ["fechaAutoAdmisorio","fechaAutoAdmisorioPicker","fechaProvidenciaDefinitiva","fechaProvidenciaDefinitivaPicker"].forEach(id=>{
    const el=$(id);
    if(el)el.disabled=!esOficial;
  });
  if(!esOficial){
    ["fechaAutoAdmisorio","fechaAutoAdmisorioPicker","fechaProvidenciaDefinitiva","fechaProvidenciaDefinitivaPicker"].forEach(id=>{
      const el=$(id);
      if(el)el.value="";
    });
  }
}

function sincronizarPagosDesdeDOM(){
  const filas=[...document.querySelectorAll("#tablaPagos tbody tr")];
  filas.forEach((tr,i)=>{
    const p=pagos[i];
    if(!p)return;
    tr.querySelectorAll("[data-k]").forEach(el=>{
      const k=el.dataset.k;
      if(k==="valor")p.valor=truncarValorEntero(numeroDesdeTexto(textoValorConfirmado(el)));
      else if(k==="tipo")p.tipo=upper(el.value);
      else p[k]=upper(el.value);
    });
    const fecha=tr.querySelector(`#fechaPago-${p.id}`);
    if(fecha)p.fecha=fechaISO(fecha.value)||p.fecha||"";
    if(ajustarBeneficioTituloDian(p)){
      const tipo=tr.querySelector('[data-k="tipo"]');
      if(tipo)tipo.value=p.tipo;
      actualizarTasaVisiblePago(tr,p);
    }
  });
}

function leerFormulario(){
  // Sincronización final antes de calcular: captura TDJ/valor aunque el
  // usuario pulse "Liquidar" inmediatamente después de escribirlos.
  sincronizarPagosDesdeDOM();
  const concepto=upper($("concepto").value);
  const periodicidad=concepto==="SIMPLE"?"ANTICIPO BIMESTRAL":upper($("periodicidadObligacion")?.value||"");
  // Los pagos se liquidan hasta la fecha del último pago capturado, incluso
  // cuando es posterior a hoy. Usar hoy como corte descartaba silenciosamente
  // pagos futuros (por ejemplo, pagos dentro de la vigencia de un beneficio)
  // y el resultado quedaba con deuda íntegra y "Sin pagos procesados".
  // Si no hay pagos reales, la primera fila puede aportar solo la fecha de corte.
  const pagosReales=pagos.filter(p=>Number(p?.valor||0)>0);
  const fechaUltimoPago=pagosReales.map(p=>fechaISO(p?.fecha)||"").filter(Boolean).sort().at(-1)||"";
  const fechasCorte=pagos.filter(p=>fechaISO(p?.fecha)&&Number(p?.valor||0)===0).map(p=>fechaISO(p.fecha)||"").filter(Boolean).sort();
  const fechaCorte=[fechasCorte.at(-1),fechaUltimoPago].filter(Boolean).sort().at(-1)||"";
  return {
    nit:$("nit").value.replace(/\D/g,""),
    anio:Number($("anio").value||0),
    concepto,
    periodo:$("periodo").value,
    razonSocial:upper($("razonSocial").value),
    tipoLiquidacion:upper($("tipoLiquidacion").value),
    fechaAutoAdmisorio:fechaISO($("fechaAutoAdmisorio")?.value||""),
    fechaProvidenciaDefinitiva:fechaISO($("fechaProvidenciaDefinitiva")?.value||""),
    perfilContribuyente:upper($("perfilContribuyente")?.value||""),
    periodicidadObligacion:periodicidad,
    // La fecha para declarar ya no se captura en un campo independiente.
    // Para el PDF/Excel se deriva siempre de la CUOTA 1.
    fechaVencimientoDeclarar:fechaISO((obligacionVencimientos.find(v=>Number(v.numero)===1)||{}).fecha||""),
    fechaCorte,
    cuotaImpuestoCapturada:obligacionVencimientos.some(v=>v.fecha||Number(v.impuesto||0)!==0),
    vencimientos:obligacionVencimientos
      .filter(v=>v.fecha&&(Number(v.impuesto)>0||($("tieneSancion").value==="SI"&&numeroDesdeTexto(textoValorConfirmado($("valorSancion")))>0)))
      .map(v=>({...v,impuesto:Number(v.impuesto||0)})),
    tieneSancion:upper($("tieneSancion").value),
    valorSancion:numeroDesdeTexto(textoValorConfirmado($("valorSancion"))),
    fechaSancion:fechaISO($("fechaSancion").value),
    fechaPresentacionDeclaracion1419:fechaISO($("fechaSancion").value||""),
    beneficioTributario:upper($("beneficioTributario")?.value||"NINGUNO"),
    beneficioEscenario:upper($("beneficioTributario")?.value||"").replace("D0240_ART4_","").replace("_"," "),
    fechaActuacionBeneficio:fechaISO($("fechaActuacionBeneficio")?.value),
    fechaDeclaracionOriginal:fechaISO($("fechaDeclaracionOriginal")?.value),
    obligacionFormalCumplida:upper($("obligacionFormalCumplida")?.value)==="SI",
    aceptaGlosas:upper($("aceptaGlosas")?.value)==="SI",
    informaDian:upper($("informaDian")?.value)==="SI",
    resolucionReconsideracion:upper($("resolucionReconsideracion")?.value)==="SI",
    pagos
  };
}

function renderBeneficio(){
  const out=$("resultadoBeneficio");
  if(out)out.innerHTML="<strong>Selección manual:</strong> el tipo de tasa/beneficio se define en cada pago. El liquidador decide si utiliza TASA DIAN o alguno de los tratamientos disponibles; el sistema liquida exactamente la opción seleccionada y no valida requisitos de elegibilidad. ";
}

function renderResultadoBeneficio(r){
  const box=$("resultadoBeneficio");
  if(!box)return;
  const tipos=[...new Set((r?.detalle||[]).map(x=>x.tipoAplicado).filter(Boolean))];
  box.innerHTML=tipos.length
    ? `<strong>Tratamientos seleccionados:</strong> ${esc(tipos.join(" · "))}`
    : "<strong>Sin pagos procesados.</strong> Seleccione el tipo de tasa/beneficio al agregar cada pago.";
}

function renderMetadatosConcepto(){
  const c=upper($("concepto").value);
}

function configurarTabulacionVencimientos(){
  const tbody=$("tablaVencimientos")?.querySelector("tbody");
  if(!tbody)return;
  // El calendario nativo no participa en la navegación con TAB: se abre
  // únicamente cuando el usuario lo solicita con el mouse.
  tbody.querySelectorAll(".fecha-native").forEach(el=>el.tabIndex=-1);
  // La cuota es informativa/automática y el botón Limpiar es una acción;
  // ninguno debe interrumpir la secuencia de captura.
  tbody.querySelectorAll('input[data-v="periodo"], button[data-clear]').forEach(el=>el.tabIndex=-1);
}

function numeroMaximoCuota(){
  return Math.max(1,...obligacionVencimientos.map(v=>Number(v.numero)||0));
}

function asegurarCuotaInicial(){
  if(!obligacionVencimientos.length){
    obligacionVencimientos=[{id:"VTO-1",numero:1,periodo:1,fecha:"",impuesto:0}];
  }
}

function agregarCuota(){
  asegurarCuotaInicial();
  const siguiente=numeroMaximoCuota()+1;
  const x={id:`VTO-${siguiente}-${Date.now()}`,numero:siguiente,periodo:siguiente,fecha:"",impuesto:0};
  obligacionVencimientos.push(x);
  obligacionVencimientos.sort((a,b)=>Number(a.numero)-Number(b.numero));
  renderVencimientos();
  const fila=$(`#tablaVencimientos tbody tr:nth-child(${obligacionVencimientos.findIndex(v=>Number(v.numero)===siguiente)+1})`);
  fila?.querySelector('[data-v="periodo"]')?.focus();
}

function configurarTabulacionPagos(){
  const tbody=$("tablaPagos")?.querySelector("tbody");
  if(!tbody)return;
  // En pagos la secuencia es: TDJ → Recibo → Fecha → Valor → Tipo →
  // Observación → siguiente fila. El calendario y Eliminar quedan fuera
  // de la navegación con TAB.
  tbody.querySelectorAll(".fecha-native").forEach(el=>el.tabIndex=-1);
  tbody.querySelectorAll("button[data-del]").forEach(el=>el.tabIndex=-1);
}

function renderVencimientos(){
  asegurarCuotaInicial();
  const tbody=$("tablaVencimientos").querySelector("tbody");
  tbody.innerHTML="";
  const cuotas=[...obligacionVencimientos].sort((a,b)=>Number(a.numero)-Number(b.numero));
  cuotas.forEach((v,idx)=>{
    const n=Number(v.numero)||idx+1;
    const tr=document.createElement("tr");
    tr.innerHTML=`<td>${idx+1}</td><td><input data-v="periodo" value="${esc(v.periodo??n)}" inputmode="text"></td><td>${campoFechaHtml({idText:`fechaVto-${v.id}`,idPicker:`fechaVtoPicker-${v.id}`,value:v.fecha,clase:"fecha-vto"})}</td><td><input data-v="impuesto" class="money" inputmode="numeric" value="${v.impuesto?dinero(v.impuesto):""}" placeholder="$ 0"></td><td><button class="secundario" data-clear="1">Eliminar</button></td>`;
    habilitarOperacionesValor(tr.querySelector('[data-v="impuesto"]'),{registro:v});
    tr.querySelectorAll("[data-v]").forEach(el=>el.addEventListener("change",()=>{
      const key=el.dataset.v;
      const x=obligacionVencimientos.find(z=>z.id===v.id);
      if(!x)return;
      if(key==="impuesto"){x.impuesto=numeroDesdeTexto(el.value);el.value=x.impuesto?dinero(x.impuesto):"";}
      else if(key==="periodo"){x.periodo=upper(el.value);}
    }));
    montarFechaDual(tr,iso=>{
      const x=obligacionVencimientos.find(z=>z.id===v.id);
      if(x)x.fecha=iso||"";
    },`fechaVto-${v.id}`,`fechaVtoPicker-${v.id}`);
    tr.querySelector("[data-clear]").addEventListener("click",()=>{
      if(obligacionVencimientos.length<=1){
        const x=obligacionVencimientos[0];
        if(x){olvidarOperacionValor(x);x.fecha="";x.impuesto=0;x.periodo=1;}
      }else{
        obligacionVencimientos=obligacionVencimientos.filter(x=>x.id!==v.id);
        // Renumeración visual/secuencial de las cuotas restantes.
        obligacionVencimientos.sort((a,b)=>Number(a.numero)-Number(b.numero));
        obligacionVencimientos.forEach((x,i)=>{x.numero=i+1;if(!x.periodo)x.periodo=i+1;});
      }
      renderVencimientos();
    });
    tbody.appendChild(tr);
  });
  configurarTabulacionVencimientos();
}

function renderCalendario(){
  const box=$("resultadoCalendario");
  if(!calendarioMotor)return;
  const d=leerFormulario();
  box.hidden=true;
  box.innerHTML="";
  if(!d.nit||!d.anio||!d.concepto)return;
  const r=calendarioMotor.fechaVencimiento(d);
  if(r.disponible){
    box.hidden=false;
    box.innerHTML=`<div class="cal-grid"><div><span>Fecha DIAN</span><strong>${fechaVisible(r.fecha)}</strong></div><div><span>Regla</span><strong>${esc(r.clave)}</strong></div></div><div class="nota">${esc(r.detalle)} · ${esc(r.fuente)}</div>`;
  }
}

function tasaParaPago(p){
  if(!motor||!p.fecha)return null;
  return motor.tasaEspecial(tipoEfectivoTituloDian(p),p.fecha,{vencimientos:obligacionVencimientos,valorPago:p.valor})?.tasa??null;
}
function actualizarTasaVisiblePago(tr,p){
  if(!tr)return;
  const celda=tr.children?.[6];
  if(!celda)return;
  const tasa=tasaParaPago(p);
  const auto=favorabilidadAutomatica(tipoEfectivoTituloDian(p),p.fecha,{vencimientos:obligacionVencimientos,valorPago:p.valor});
  celda.textContent=auto?.porCuota?"SEGÚN CUOTA":tasa==null?"SIN DATOS":(tasa*100).toFixed(3)+"%";
}
function renderPagos(){
  const tbody=$("tablaPagos").querySelector("tbody");tbody.innerHTML="";
  pagos.forEach((p,i)=>{
    ajustarBeneficioTituloDian(p);
    const tr=document.createElement("tr"),tasa=tasaParaPago(p);
    tr.innerHTML=`<td>${i+1}</td><td><input data-k="tdj" value="${esc(p.tdj||"")}"></td><td><input data-k="recibo" value="${esc(p.recibo||"")}"></td><td>${campoFechaHtml({idText:`fechaPago-${p.id}`,idPicker:`fechaPagoPicker-${p.id}`,value:p.fecha,clase:"fecha-pago"})}</td><td><input data-k="valor" class="money" inputmode="numeric" value="${p.valor?dinero(p.valor):""}" placeholder="$ 0"></td><td><select data-k="tipo">${opcionesTipo(p.tipo)}</select></td><td>${tasa==null?"SIN DATOS":(tasa*100).toFixed(3)+"%"}</td><td><input data-k="observacion" value="${esc(p.observacion||"")}"></td><td><button class="peligro" data-del="1">Eliminar</button></td>`;
    habilitarOperacionesValor(tr.querySelector('[data-k="valor"]'),{entero:true,registro:p});
    tr.querySelectorAll("[data-k]").forEach(el=>{
      const sincronizar=(validarTipo=false)=>{
        const k=el.dataset.k;
        if(k==="valor"){
          p.valor=truncarValorEntero(numeroDesdeTexto(textoValorConfirmado(el)));
          actualizarTasaVisiblePago(tr,p);
        }
        else if(k==="tipo"){
          const tipoNuevo=upper(el.value);
          p.tipo=tipoNuevo;
          if(ajustarBeneficioTituloDian(p)){
            el.value=p.tipo;
            if(validarTipo)mostrarAvisoFechaTituloDian(p,tipoNuevo);
          }
          if(validarTipo&&rechazarTipo1419Normal(p.tipo,p,el))return;
          actualizarTasaVisiblePago(tr,p);
        }
        else{
          p[k]=upper(el.value);
          if(k==="tdj"){
            if(ajustarBeneficioTituloDian(p)){
              const tipo=tr.querySelector('[data-k="tipo"]');
              if(tipo)tipo.value=p.tipo;
            }
            actualizarTasaVisiblePago(tr,p);
          }
        }
      };
      // TDJ se sincroniza en cada pulsación, no solo al perder el foco.
      // Así el motor nunca entra por la ruta de proporcionalidad por haber
      // quedado el número TDJ pendiente de un evento change.
      el.addEventListener("input",()=>{if(el.dataset.k!=="tipo")sincronizar();});
      el.addEventListener("change",()=>{sincronizar(el.dataset.k==="tipo");if(el.dataset.k==="valor")el.value=p.valor?dinero(p.valor):"";});
    });
    montarFechaDual(tr,iso=>{p.fecha=iso||"";if(ajustarBeneficioTituloDian(p)){const select=tr.querySelector('[data-k="tipo"]');if(select)select.value=p.tipo;}if(esTipoDecreto1419(p.tipo))rechazarTipo1419Normal(p.tipo,p,tr.querySelector('[data-k="tipo"]'));actualizarTasaVisiblePago(tr,p);});
    tr.querySelector("[data-del]").addEventListener("click",()=>{pagos=pagos.filter(x=>x.id!==p.id);renderPagos();});
    tbody.appendChild(tr);
  });
  configurarTabulacionPagos();
}

function agregarPago(p={}){
  pagos.push({id:crypto.randomUUID(),tdj:upper(p.tdj),recibo:upper(p.recibo),fecha:fechaISO(p.fecha)||"",valor:truncarValorEntero(p.valor),tipo:upper(p.tipo)||"TASA DIAN",observacion:upper(p.observacion)||""});
  renderPagos();
}

function ponerValorSancionImportado(valor){
  const campo=$("valorSancion");
  olvidarOperacionValor(campo);
  campo.value=valor;
}
function capturarSancionUI(){
  const tiene=$("tieneSancion");
  if(!tiene)return;
  estadoSancionUI={
    tiene:tiene.value||"",
    valor:textoValorConfirmado($("valorSancion")),
    fecha:$("fechaSancion")?.value||""
  };
}
function restaurarSancionUI(){
  const tiene=$("tieneSancion");
  if(!tiene)return;
  if(tiene.value!==estadoSancionUI.tiene)tiene.value=estadoSancionUI.tiene;
  if($("valorSancion") && estadoSancionUI.valor)$("valorSancion").value=estadoSancionUI.valor;
  if($("fechaSancion") && estadoSancionUI.fecha)$("fechaSancion").value=estadoSancionUI.fecha;
  if($("fechaSancionPicker") && estadoSancionUI.fecha){const iso=fechaISO(estadoSancionUI.fecha);if(iso)$("fechaSancionPicker").value=iso;}
}
function sincronizarTipoLiquidacionConSancion(){
  const tiene=upper($("tieneSancion")?.value||"");
  const tipo=$("tipoLiquidacion");
  if(!tipo)return;

  const haySancion=tiene==="SI";
  // El tipo de liquidación solo participa cuando existe sanción.
  // Sin sanción se neutraliza completamente: no selecciona el motor oficial,
  // no exige fechas de actuación oficial y no puede alterar intereses.
  tipo.disabled=!haySancion;
  tipo.required=haySancion;

  if(!haySancion){
    tipo.value="";
    if(typeof motorPrivado!=="undefined" && motorPrivado) motor=motorPrivado;
    ["fechaAutoAdmisorio","fechaAutoAdmisorioPicker","fechaProvidenciaDefinitiva","fechaProvidenciaDefinitivaPicker"].forEach(id=>{
      const el=$(id);
      if(el)el.value="";
    });
  }

  actualizarCamposTipoLiquidacion();
}

function habilitarSancion(){
  const tiene=$("tieneSancion");
  if(!tiene)return;
  // Permitir captura de valor y fecha únicamente cuando se indica SI.
  // Bloquear también el calendario sin borrar los datos ya capturados.
  const haySancion=upper(tiene.value)==="SI";
  ["valorSancion","fechaSancion","fechaSancionPicker"].forEach(id=>{
    const el=$(id);
    if(el)el.disabled=!haySancion;
  });
  sincronizarTipoLiquidacionConSancion();
  capturarSancionUI();
}

// Vista informativa: conserva el motor y muestra únicamente aplicaciones reales de TDJ.
function pintarTrazabilidadTitulosIndividual(r){
  const seccion=$("trazabilidadTitulosIndividual"),cuerpo=$("filasTrazabilidadTitulosIndividual");
  if(!seccion||!cuerpo)return;
  const movimientos=(Array.isArray(r?.detalle)?r.detalle:[]).filter(x=>
    String(x?.pago?.tdj||"").trim() && Number(x?.aplicado?.total||0)>0
  );
  cuerpo.replaceChildren();
  seccion.hidden=!movimientos.length;
  if(!movimientos.length)return;
  const f=leerFormulario();
  const obligacion=[upper(f.concepto||"OBLIGACIÓN"),f.anio||"",`P${f.periodo??"1"}`].filter(Boolean).join(" · ");
  for(const x of movimientos){
    const celdas=[
      String(x.pago.tdj||""),fechaVisible(x.pago.fecha||""),obligacion,
      dinero(Number(x.pago.valor||0)),
      dinero(Number(x.aplicado.impuesto||0)),
      dinero(Number(x.aplicado.intereses||0)),
      dinero(Number(x.aplicado.sancion||0)),
      dinero(Number(x.aplicado.total||0)),
      dinero(Number(x.excedente??x.aplicado.excedente??0)),
      dinero(Number(x.saldo?.total??r.total??0))
    ];
    const tr=document.createElement("tr");
    for(const valor of celdas){
      const td=document.createElement("td");
      td.textContent=valor;
      tr.appendChild(td);
    }
    cuerpo.appendChild(tr);
  }
}

function pintarInforme(r){
  const u=r.ultimo||null;
  const d=u?.deudaAntes||{
    impuesto:(r.vencimientos||[]).reduce((a,v)=>a+Number(v.saldo||0),0),
    intereses:Number(r.intereses||0),
    sancion:Number(r.sancion||0)
  };
  const p=u?.aplicado||{impuesto:0,intereses:0,sancion:0,total:0};
  const s=u?.saldo||{impuesto:r.impuesto||0,intereses:r.intereses||0,sancion:r.sancion||0};
  $("rFechaPago").textContent=r?.fechaCorte?fechaVisible(r.fechaCorte):(u?.pago?.fecha?fechaVisible(u.pago.fecha):"—");
  $("rTasa").textContent=u?.tasaVisible==null?"—":Number(u.tasaVisible).toFixed(3)+"%";
  ["Impuesto","Intereses","Sancion"].forEach((x,j)=>{const k=["impuesto","intereses","sancion"][j];$("rDeuda"+x).textContent=dinero(d[k]);$("rProp"+x).textContent=dinero(p[k]);$("rSaldo"+x).textContent=dinero(s[k]);});
  const totalDeuda=d.impuesto+d.intereses+d.sancion,totalAplicado=p.total;
  // TOTAL SALDO: suma los tres valores efectivamente mostrados en esta columna.
  const valorSaldo=id=>Number((document.getElementById(id)?.textContent||'').replace(/[^0-9-]/g,''))||0;
  const totalSaldo=valorSaldo('rSaldoImpuesto')+valorSaldo('rSaldoIntereses')+valorSaldo('rSaldoSancion');
  $("rDeudaTotal").textContent=dinero(totalDeuda);$("rPropTotal").textContent=dinero(totalAplicado);if($("rSaldoImpuestoIndicador"))$("rSaldoImpuestoIndicador").textContent=dinero(s.impuesto);if($("rSaldoSancionIndicador"))$("rSaldoSancionIndicador").textContent=dinero(s.sancion);$("rSaldoTotalFooter").textContent=dinero(totalSaldo);
  const excedentesVista=resultadoExcedentesSoporte({pagos,fechaCorte:r.fechaCorte},r);
  const excedente=excedentesVista.excedente;
  const excedenteBox=$("rExcedenteBox");
  if(excedenteBox){excedenteBox.hidden=excedente<=0;if($("rExcedente"))$("rExcedente").textContent=dinero(excedente);}
  const detalle=(excedentesVista.detalle||[]).map((x,i)=>`<div class="detalle-item"><strong>Pago ${i+1} — ${fechaVisible(x.pago.fecha)}</strong> · ${dinero(valorNominalPagoPdf(x,{pagos}))} · <strong>${esc(x.tipoAplicado||"TASA DIAN")}</strong> · ${esc(x.notaBeneficio||"")} · interés liquidado ${dinero(x.interesLiquidado??x.interesGenerado)} · impuesto aplicado ${dinero(x.aplicado.impuesto)} · intereses aplicados ${dinero(x.aplicado.intereses)} · sanción aplicada ${dinero(x.aplicado.sancion)}${Number(x.excedente||x.aplicado?.excedente||0)>0?` · <strong class="texto-excedente">EXCEDENTE ${dinero(x.excedente??x.aplicado.excedente)}</strong>`:""}</div>`).join("");
  const act=r.sancionActualizacion||null;
  const resumenSancion=act&&Number(act.actualizacionAcumulada||0)>0
    ?`<div class="detalle-item"><strong>Actualización de sanción (Art. 867-1):</strong> base ${dinero(act.saldoOriginal||0)} · actualización acumulada ${dinero(act.actualizacionAcumulada||0)} · saldo final ${dinero(act.saldoFinal||0)}</div>`
    :"";
  const adv=[...new Set(r.advertencias||[])].join(" | ");
  $("detalleCalculo").innerHTML=detalle+resumenSancion+(adv?`<div class="detalle-alerta">⚠ ${esc(adv)}</div>`:"")||"Sin pagos procesados.";
  pintarTrazabilidadTitulosIndividual(r);
  renderResultadoBeneficio(r);
}


function dvNIT(nit){
  const n=String(nit||"").replace(/\D/g,"");
  if(!n)return "";
  const pad=n.padStart(15,"0");
  const pesos=[71,67,59,53,47,43,41,37,29,23,19,17,13,7,3];
  const suma=[...pad].reduce((a,d,i)=>a+Number(d)*pesos[i],0);
  const r=suma%11;
  return r===0||r===1?String(11-r===10?0:11-r):String(11-r);
}

function descargarBlob(blob,nombre){
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob); a.download=nombre; document.body.appendChild(a); a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);
}

function xmlEsc(v){
  // XML 1.0 no admite determinados caracteres de control. Se eliminan para
  // evitar que un dato pegado en observaciones invalide el archivo XLSX.
  return String(v??"")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,"")
    .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}
function xlsxCol(n){let s="";while(n){let r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26);}return s;}
function xlsxCell(v,col,row,style=0){
  const ref=xlsxCol(col)+row;
  if(typeof v==="number"&&Number.isFinite(v))return `<c r="${ref}" s="${style}" t="n"><v>${String(v)}</v></c>`;
  const text=xmlEsc(v);
  const preserve=/^\s|\s$/.test(String(v??""))?` xml:space="preserve"`:"";
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t${preserve}>${text}</t></is></c>`;
}
function xlsxSheet(rows,{moneyCols=[],percentCols=[],rowMoneyCols={},rowPercentCols={},titleRows=[],headerRows=[],columnWidths=[],mergeRanges=[],greenRows=[],landscape=true,fitToWidth=1,fitToHeight=0}={}){
  const safeRows=Array.isArray(rows)?rows:[];
  const lastCol=Math.max(1,...safeRows.map(r=>Array.isArray(r)?r.length:0));
  const lastRow=Math.max(1,safeRows.length);
  const dimension=`A1:${xlsxCol(lastCol)}${lastRow}`;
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
    if(/^DETALLE TDJ\b.*\bAPLICACION\b/.test(etiqueta)||/^TITULOS \/ TDJ — TITULOS REGISTRADOS$/.test(etiqueta)||/^TRAZABILIDAD DE APLICACION DE TITULOS$/.test(etiqueta))enBloquePagosVerde=true;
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
      if(enBloquePagosVerde||greenRows.includes(i))style=title?5:header?6:rm.includes(j+1)?8:rp.includes(j+1)?9:7;
      else if(title)style=1;
      else if(header)style=2;
      else if(rm.includes(j+1))style=3;
      else if(rp.includes(j+1))style=4;
      return xlsxCell(v,j+1,i+1,style);
    }).join("")}</row>`;
  }).join("");
  const autoMerges=titleRows.filter(i=>{const row=safeRows[i]||[];return row.filter(v=>String(v??"").trim()!=="").length<=1;}).map(i=>`A${i+1}:${xlsxCol(lastCol)}${i+1}`);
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

function crc32(bytes){
  let table=crc32.table;if(!table){table=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);table[n]=c>>>0;}crc32.table=table;}
  let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;
}
function u16(v){return new Uint8Array([v&255,(v>>>8)&255]);}
function u32(v){return new Uint8Array([v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255]);}
function zipStore(files){
  const enc=new TextEncoder(), chunks=[], central=[];let offset=0;
  for(const f of files){
    const name=enc.encode(f.name),data=typeof f.data==="string"?enc.encode(f.data):f.data;
    const crc=crc32(data),local=new Uint8Array(30+name.length+data.length);let p=0;
    local.set([80,75,3,4],p);p+=4;local.set(u16(20),p);p+=2;local.set(u16(0),p);p+=2;local.set(u16(0),p);p+=2;
    local.set(u16(0),p);p+=2;local.set(u16(0),p);p+=2;local.set(u32(crc),p);p+=4;local.set(u32(data.length),p);p+=4;
    local.set(u32(data.length),p);p+=4;local.set(u16(name.length),p);p+=2;local.set(u16(0),p);p+=2;local.set(name,p);p+=name.length;local.set(data,p);
    chunks.push(local);central.push({name:f.name,data,crc,offset});offset+=local.length;
  }
  const cd=central.map(f=>{
    // ZIP central-directory header: exactly 46 bytes before the filename.
    // The previous exporter wrote one extra 16-bit field, which could make
    // the Uint8Array overflow and produce a corrupt/unopenable XLSX.
    const name=enc.encode(f.name),c=new Uint8Array(46+name.length);let p=0;
    c.set([80,75,1,2],p);p+=4;
    c.set(u16(20),p);p+=2;      // version made by
    c.set(u16(20),p);p+=2;      // version needed
    c.set(u16(0),p);p+=2;       // flags
    c.set(u16(0),p);p+=2;       // compression: stored
    c.set(u16(0),p);p+=2;       // mod time
    c.set(u16(0),p);p+=2;       // mod date
    c.set(u32(f.crc),p);p+=4;
    c.set(u32(f.data.length),p);p+=4;
    c.set(u32(f.data.length),p);p+=4;
    c.set(u16(name.length),p);p+=2;
    c.set(u16(0),p);p+=2;       // extra length
    c.set(u16(0),p);p+=2;       // comment length
    c.set(u16(0),p);p+=2;       // disk number
    c.set(u16(0),p);p+=2;       // internal attributes
    c.set(u32(0),p);p+=4;       // external attributes
    c.set(u32(f.offset),p);p+=4;
    c.set(name,p);
    return c;
  });
  const cdSize=cd.reduce((a,c)=>a+c.length,0),end=new Uint8Array(22);let p=0;
  end.set([80,75,5,6],p);p+=4;end.set(u16(0),p);p+=2;end.set(u16(0),p);p+=2;end.set(u16(files.length),p);p+=2;
  end.set(u16(files.length),p);p+=2;end.set(u32(cdSize),p);p+=4;end.set(u32(offset),p);p+=4;end.set(u16(0),p);
  // Construir un único buffer antes de crear el Blob evita que algunos
  // navegadores/intérpretes conviertan los Uint8Array en texto al empaquetar.
  const totalBytes=offset+cdSize+end.length,all=new Uint8Array(totalBytes);let q=0;
  for(const part of chunks){all.set(part,q);q+=part.length;}
  for(const part of cd){all.set(part,q);q+=part.length;}
  all.set(end,q);
  return new Blob([all.buffer],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}

function construirDatosSoporte(){
  if(!ultimaLiquidacion)throw new Error("Primero debe calcular la liquidación.");
  const d=leerFormulario(),r=resultadoExcedentesSoporte(d,ultimaLiquidacion);
  return {d,r};
}

function fechaMasAnosReporte(iso,anios){
  const base=fechaISO(iso)||"";
  if(!base)return "";
  const [y,m,d]=base.slice(0,10).split("-").map(Number);
  if(!y||!m||!d)return "";
  const ultimo=new Date(Date.UTC(y+Number(anios||0),m,0)).getUTCDate();
  return `${y+Number(anios||0)}-${String(m).padStart(2,"0")}-${String(Math.min(d,ultimo)).padStart(2,"0")}`;
}
function fechaMasDiasReporte(iso,dias){
  const base=fechaISO(iso)||"";
  if(!base)return "";
  const d=new Date(`${base}T00:00:00Z`);
  if(Number.isNaN(d.getTime()))return "";
  d.setUTCDate(d.getUTCDate()+Number(dias||0));
  return d.toISOString().slice(0,10);
}
function detalleSuspensionInteresesOficial(x,d){
  const auto=fechaISO(d.fechaAutoAdmisorio)||"";
  const prov=fechaISO(d.fechaProvidenciaDefinitiva)||"";
  const pago=fechaISO(x.pago?.fecha)||"";
  if(!auto||!pago)return [];

  const finDos=fechaMasAnosReporte(auto,2);
  const inicioSusp=fechaMasDiasReporte(finDos,1);
  const finSusp=prov?fechaMasDiasReporte(prov,-1):"";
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
        tramo:"SUSPENSIÓN DE INTERESES",desde:inicioSusp,hasta:finSusp||fechaMasDiasReporte(prov,-1)||prov,dias:diasSusp,tasa:null,interes:0,estado:"SIN CAUSACIÓN DE INTERESES"});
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
function bloqueSuspensionInteresesPdf(x,d,i){
  const detalles=detalleSuspensionInteresesOficial(x,d);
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
function detalleSuspensionInteresesExcel(r,d){
  const filas=[];
  (r.detalle||[]).forEach((x,i)=>{
    const detalles=detalleSuspensionInteresesOficial(x,d);
    if(!detalles.length)return;
    const t0=detalles[0],susp=detalles.find(t=>t.tramo==="SUSPENSIÓN DE INTERESES");
    filas.push([i+1,"CONTROL — AUTO ADMISORIO",t0.auto||"","","","","","FECHA BASE","Fecha de auto admisorio"]);
    filas.push([i+1,"CONTROL — CUMPLE 2 AÑOS",t0.finDos||"","","","","","CORTE DE 2 AÑOS","Fecha de cumplimiento de los dos años"]);
    filas.push([i+1,"CONTROL — INICIO SUSPENSIÓN",susp?.desde||"","","", "", "", susp?"SUSPENSIÓN ACTIVADA":"NO APLICA", "El día siguiente al cumplimiento de los dos años"]);
    filas.push([i+1,"CONTROL — FIN SUSPENSIÓN",susp?.hasta||"","","", "", "", susp?"ÚLTIMO DÍA SIN INTERESES":"NO APLICA", "Día anterior a la ejecutoria"]);
    filas.push([i+1,"CONTROL — EJECUTORIA / REANUDACIÓN",t0.prov||"","","", "", "", "REANUDACIÓN", "Desde esta fecha se retoman los intereses"]);
    filas.push([i+1,"CONTROL — DÍAS SUSPENDIDOS","","",Number(susp?.dias||0),"","",susp?"DÍAS SIN CAUSACIÓN":"0","Total de días suspendidos"]);
    detalles.forEach(t=>{
      filas.push([i+1,t.tramo||"",t.desde||"",t.hasta||"",Number(t.dias||0),t.tasa==null?"":Number(t.tasa)*100,Number(t.interes||0),t.estado||"",t.vto||""]);
    });
    const total=detalles.reduce((a,t)=>a+Number(t.interes||0),0);
    filas.push([i+1,"TOTAL INTERESES DEL PAGO","","","","",total,"TOTAL",""]);
  });
  return filas;
}
function construirDetalleInteresesExport(r){
  const filas=[];
  (r.detalle||[]).forEach((x,i)=>{
    const detalle=Array.isArray(x.interesesPorCuota)?x.interesesPorCuota:[];
    if(detalle.length){
      detalle.forEach(t=>{
        filas.push([
          i+1,
          t.cuota??"",
          t.vto||"",
          Number(t.capitalBase||0),
          t.fechaVencimiento||"",
          t.fechaPago||x.pago?.fecha||"",
          Number(t.dias||0),
          t.tasa==null?"":Number(t.tasa)*100,
          Number(t.interes||0),
          t.metodologia||"",
          t.aplica===false?"NO EXIGIBLE":"INTERÉS CALCULADO"
        ]);
      });
      return;
    }
    // Compatibilidad con resultados anteriores que solo tenían tramos.
    const tramos=Array.isArray(x.tramosInteres)?x.tramosInteres:[];
    if(tramos.length){
      tramos.forEach(t=>{
        filas.push([
          i+1,
          "",
          t.vto||"",
          Number(t.base||0),
          t.desde||"",
          t.hasta||x.pago?.fecha||"",
          Number(t.dias||0),
          t.tasa==null?"":Number(t.tasa)*100,
          Number(t.valor||0),
          t.metodologia||"",
          t.aplica===false?"NO EXIGIBLE":"INTERÉS CALCULADO"
        ]);
      });
    }
  });
  return filas;
}

function filasActualizacionSancionExport(r){
  const filas=[];
  (r.detalle||[]).forEach((x,i)=>{
    const tramos=Array.isArray(x.actualizacionSancion?.tramos)?x.actualizacionSancion.tramos:[];
    tramos.forEach(t=>{
      filas.push([
        i+1,
        x.pago?.fecha||"",
        Number(t.anio||0),
        t.desde||"",
        Number(t.anioInflacion??(Number(t.anio||0)-1)),
        Number(t.saldoAntes??t.saldoInicial??0),
        Number(t.ipcPorcentaje||0),
        Number(t.actualizacion||0),
        Number(t.saldoDespues??t.saldoFinal??0)
      ]);
    });
  });
  return filas;
}

function detalleFormulaSancionOficialPdf(tramos){
  const oficiales=tramos.filter(t=>t.metodologia==="OFICIAL_CAPITALIZACION_DIARIA_275");
  if(!oficiales.length)return "";
  return `<div class="pdf-actualizacion-descripcion">Fórmula oficial: SA = VS × (1 + IPC/365)^n. Primer tramo desde Fecha sanción; siguientes años completos. IPC expresado como decimal, tasa diaria sin redondeo; ${oficiales.some(t=>t.redondeoExceso)?'sin redondeos intermedios; saldo final por exceso al millar.':'resultado al millar.'}</div><table><thead><tr><th>APLICACIÓN</th><th>INICIO DEL PERÍODO</th><th>FIN DEL PERÍODO</th><th>DÍAS (n)</th></tr></thead><tbody>${oficiales.map(t=>`<tr><td>${escPdf(fechaVisible(t.fechaAplicacion))}</td><td>${escPdf(fechaVisible(t.inicioPeriodo))}</td><td>${escPdf(fechaVisible(t.finPeriodo))}</td><td>${Number(t.dias||0)}</td></tr>`).join("")}</tbody></table>`;
}

function bloqueActualizacionSancionPdf(x,i){
  const tramos=Array.isArray(x.actualizacionSancion?.tramos)?x.actualizacionSancion.tramos:[];
  const eventos1419=(x.actualizacionSancion?.eventos||[]).filter(e=>String(e.beneficio||"").toUpperCase().includes("DECRETO 1419"));
  if(!tramos.length&&!eventos1419.length)return "";
  const rows=tramos.map(t=>`<tr><td>${escPdf(t.anio)}</td><td>${escPdf(fechaVisible(t.desde))}</td><td>${Number(t.anioInflacion??(Number(t.anio||0)-1))}</td><td>${dinero(t.saldoAntes??t.saldoInicial??0)}</td><td>${Number(t.ipcPorcentaje||0).toFixed(3)}%</td><td>${dinero(t.actualizacion||0)}</td><td>${dinero(t.saldoDespues??t.saldoFinal??0)}</td></tr>`).join("");
  const total=tramos.reduce((a,t)=>a+Number(t.actualizacion||0),0);
  const tablaActualizacion=tramos.length?`<table><thead><tr><th>AÑO DE ACTUALIZACIÓN</th><th>FECHA DE APLICACIÓN</th><th>AÑO IPC</th><th>VALOR ANTERIOR</th><th>IPC</th><th>ACTUALIZACIÓN</th><th>VALOR DESPUÉS</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th colspan="5">TOTAL ACTUALIZACIÓN DE ESTE PAGO</th><th>${dinero(total)}</th><th></th></tr></tfoot></table>`:"<div class='pdf-actualizacion-descripcion'>No hubo actualización anual de sanción en este pago.</div>";
  const tablaReduccion=eventos1419.length?`<h3>REDUCCIÓN DE SANCIÓN — DECRETO 1419 — PAGO ${Number(i)+1}</h3><table><thead><tr><th>SANCIÓN ANTES DE REDUCIR</th><th>ACTUALIZACIÓN PREVIA</th><th>PORCENTAJE A PAGAR</th><th>VALOR AL 15 %</th><th>SANCIÓN MÍNIMA</th><th>SANCIÓN APLICADA</th></tr></thead><tbody>${eventos1419.map(e=>{const antes=Number(e.saldoAntesReduccion??e.saldoAntes??0),final=Number(e.saldoDespuesReduccion??e.saldoDespues??0);return `<tr><td>${dinero(antes)}</td><td>${dinero(e.actualizacionPrevia||0)}</td><td>${Number(e.porcentajeReduccion??e.porcentaje??15).toFixed(2)}%</td><td>${dinero(e.valorReducido??(antes*Number(e.porcentajeReduccion??e.porcentaje??15)/100))}</td><td>${dinero(e.sancionMinima||0)}</td><td>${dinero(final)}</td></tr>`;}).join("")}</tbody></table>`:"";
  return `<div class="pdf-actualizacion-sancion"><h3>ACTUALIZACIÓN DE SANCIÓN — PAGO ${Number(i)+1}</h3><div class="pdf-actualizacion-descripcion">${tramos.some(t=>t.metodologia==="OFICIAL_CAPITALIZACION_DIARIA_275")?"La actualización oficial se aplica cada 1 de enero con el IPC del año anterior y los días del período detallado.":"La actualización se aplica el 1 de enero de cada vigencia que corresponda, utilizando el 100 % del IPC del año inmediatamente anterior. No se prorratea por días. La fecha mostrada corresponde a la fecha efectiva de aplicación y el año IPC identifica la inflación utilizada."}</div>${detalleFormulaSancionOficialPdf(tramos)}${tablaActualizacion}${tablaReduccion}</div>`;
}
function bloqueSancionDeclaracion1419Pdf(x,d){
  const tipo=String(x?.tipoAplicado||x?.pago?.tipo||"").toUpperCase();
  if(!tipo.includes("DECRETO 1419")||!tipo.includes("ART. 10"))return "";
  const declarada=Number(d?.valorSancion||0),reconocida=Number(x?.deudaAntes?.sancion||0);
  if(declarada<=0&&reconocida<=0)return "";
  return `<div class="pdf-actualizacion-descripcion"><b>SANCIÓN — ARTÍCULO 10:</b> valor registrado para la declaración presentada: ${dinero(declarada)}. Valor de sanción reconocido antes de aplicar este pago: ${dinero(reconocida)}. El pago conserva la sanción declarada; no se vuelve a reducir al 15 % en esta etapa.</div>`;
}

function resumenExcedentesPagosPdf(r,d){
  const detalles=Array.isArray(r?.detalle)?r.detalle:[];
  const movimientos=r.excedentesSoporte||detalles.map(x=>({
    esTDJ:x?.pago?.esTDJ===true,
    tdj:x?.pago?.tdj,
    recibo:String(x?.pago?.recibo||"").trim(),
    fecha:x?.pago?.fecha||"",
    valor:Number(x?.pago?.valor||0),
    excedente:Math.max(0,Number(x?.excedente??x?.aplicado?.excedente??0))
  }));
  if(!movimientos.length)return "";
  const pagos=movimientos.filter(x=>x.esTDJ!==true&&!String(x.tdj||"").trim()&&Number(x.valor)>0);
  const total=pagos.reduce((s,x)=>s+Number(x.excedente||0),0);
  const filas=pagos.map(x=>`<tr><td style="white-space:normal!important;overflow-wrap:anywhere">${escPdf([d.concepto,d.anio,d.periodo!=null&&d.periodo!==""?("· Período "+d.periodo):""].filter(Boolean).join(" "))}</td><td>${escPdf(x.recibo||"—")}</td><td>${escPdf(fechaVisible(x.fecha))}</td><td>${dinero(x.valor)}</td><td>${dinero(x.excedente)}</td></tr>`).join("")||'<tr><td colspan="5">NO SE REGISTRARON PAGOS.</td></tr>';
  return `<section class="pdf-hoja pdf-hoja-final-resumen"><div class="pdf-pagina"><article class="pdf-liquidacion pdf-resumen-final"><div class="pdf-marca"><div aria-hidden="true"></div><div class="pdf-titulo">CONSOLIDACIÓN FINAL DE EXCEDENTES DE PAGOS</div><div class="pdf-generado">Generado: ${fechaVisible(hoyISO())}</div></div><div class="pdf-excedentes-finales"><h3>EXCEDENTES POR PAGO</h3><table><thead><tr><th style="width:30%;white-space:normal!important">OBLIGACIÓN</th><th>RECIBO DE PAGO</th><th>FECHA DE PAGO</th><th>VALOR PAGADO</th><th>EXCEDENTE</th></tr></thead><tbody>${filas}</tbody><tfoot><tr><th colspan="4">TOTAL EXCEDENTES</th><th>${dinero(total)}</th></tr></tfoot></table></div><div class="pdf-excedente-final"><b>TOTAL EXCEDENTES:</b> <span>${dinero(total)}</span></div><div class="pdf-nota">Nota: el excedente corresponde al valor de cada pago que no fue aplicado a la obligación liquidada.</div></article></div></section>`;
}

function resumenFinalPdf(r){
  const tramos=[];
  (r.detalle||[]).forEach((x,i)=>{
    (x.actualizacionSancion?.tramos||[]).forEach(t=>tramos.push({pago:i+1,fechaPago:x.pago?.fecha||"",...t}));
  });
  if(!tramos.length && r.sancionActualizacion?.tramos?.length){
    r.sancionActualizacion.tramos.forEach(t=>tramos.push({pago:"SIN PAGOS",fechaPago:r.fechaCorte||"",...t}));
  }
  const filas=tramos.length?tramos.map(t=>`<tr><td>${t.pago}</td><td>${escPdf(fechaVisible(t.fechaPago))}</td><td>${t.anio}</td><td>${escPdf(fechaVisible(t.desde))}</td><td>${Number(t.anioInflacion??(Number(t.anio||0)-1))}</td><td>${dinero(t.saldoAntes??t.saldoInicial??0)}</td><td>${dinero(t.actualizacion||0)}</td><td>${dinero(t.saldoDespues??t.saldoFinal??0)}</td></tr>`).join(""):"<tr><td colspan='8'>No se realizaron actualizaciones de sanción.</td></tr>";
  const excedentes=(r.detalle||[]).map((x,i)=>({pago:i+1,fecha:x.pago?.fecha||"",valor:Number(x.excedente||x.aplicado?.excedente||0)}));
  const filasExcedentes=excedentes.length?excedentes.map(e=>`<tr><td>${e.pago}</td><td>${escPdf(fechaVisible(e.fecha))}</td><td>${dinero(e.valor)}</td></tr>`).join(""):"<tr><td colspan='3'>No se registraron pagos.</td></tr>";
  const excedenteTotal=Number(r.excedente||0);
  const totalIntereses=r.detalle.reduce((a,x)=>a+Number(x.interesGenerado??x.interesLiquidado??0),0);
  const totalActualizacionSancion=r.detalle.length?r.detalle.reduce((a,x)=>a+Number(x.actualizacionSancion?.actualizacionTotal||0),0):Number(r.sancionActualizacion?.actualizacionAcumulada||0);
  const reducciones1419=r.detalle.flatMap((x,i)=>(x.actualizacionSancion?.eventos||[]).filter(e=>String(e.beneficio||"").toUpperCase().includes("DECRETO 1419")).map(e=>({pago:i+1,fecha:x.pago?.fecha||"",...e})));
  const totalReduccion1419=reducciones1419.reduce((a,e)=>a+Math.max(0,Number(e.saldoAntesReduccion??e.saldoAntes??0)-Number(e.saldoDespuesReduccion??e.saldoDespues??0)),0);
  const filasReduccion1419=reducciones1419.length?reducciones1419.map(e=>`<tr><td>${e.pago}</td><td>${escPdf(fechaVisible(e.fecha))}</td><td>${dinero(e.saldoAntesReduccion??e.saldoAntes??0)}</td><td>${Number(e.porcentajeReduccion??e.porcentaje??15).toFixed(2)}%</td><td>${dinero(e.valorReducido??0)}</td><td>${dinero(e.sancionMinima||0)}</td><td>${dinero(e.saldoDespuesReduccion??e.saldoDespues??0)}</td></tr>`).join(""):`<tr><td colspan="7">No se registró reducción de sanción del artículo 9 en los pagos liquidados.</td></tr>`;
  const observacionesBeneficio=(r.observacionesBeneficio1419||[]).map(t=>`<div class="pdf-alerta">${escPdf(t)}</div>`).join("");
  return `<section class="pdf-hoja pdf-hoja-final-resumen"><div class="pdf-pagina"><article class="pdf-liquidacion pdf-resumen-final"><div class="pdf-marca"><div aria-hidden="true"></div><div class="pdf-titulo">RESUMEN FINAL DE LA LIQUIDACIÓN</div><div class="pdf-generado">Generado: ${fechaVisible(hoyISO())}</div></div><div class="pdf-resumen-grid"><div><b>SALDO TOTAL FINAL</b><strong>${dinero(r.total||0)}</strong></div><div><b>EXCEDENTE TOTAL</b><strong>${dinero(excedenteTotal)}</strong></div><div><b>SANCIÓN FINAL</b><strong>${dinero(r.sancion||0)}</strong></div><div><b>INTERESES GENERADOS EN LOS PAGOS</b><strong>${dinero(totalIntereses)}</strong></div><div><b>ACTUALIZACIÓN TOTAL DE SANCIÓN</b><strong>${dinero(totalActualizacionSancion)}</strong></div><div><b>REDUCCIÓN EFECTIVA SANCIÓN ART. 9</b><strong>${dinero(totalReduccion1419)}</strong></div></div><div class="pdf-actualizacion-sancion"><h3>RESUMEN DE ACTUALIZACIONES DE SANCIÓN</h3><table><thead><tr><th>PAGO</th><th>FECHA PAGO</th><th>AÑO ACTUALIZACIÓN</th><th>FECHA APLICACIÓN</th><th>AÑO IPC</th><th>ANTES</th><th>ACTUALIZACIÓN</th><th>DESPUÉS</th></tr></thead><tbody>${filas}</tbody></table><h3>DETALLE DE REDUCCIÓN DE SANCIÓN — ARTÍCULO 9</h3><table><thead><tr><th>PAGO</th><th>FECHA</th><th>ANTES DE REDUCIR</th><th>PORCENTAJE A PAGAR</th><th>VALOR AL 15 %</th><th>SANCIÓN MÍNIMA</th><th>VALOR APLICADO</th></tr></thead><tbody>${filasReduccion1419}</tbody></table></div>${observacionesBeneficio}<div class="pdf-nota">La liquidación adjunta no exime al contribuyente de su responsabilidad de verificar que los valores determinados correspondan con su obligación tributaria y de efectuar el pago respectivo, conforme a los artículos 1, 6, 574 y 591 del Estatuto Tributario – Título II, Deberes y Obligaciones Formales.</div></article></div></section>`;
}

function resumenEndosoTDJNormalPdf(d,r){
  // MISMA ESTRUCTURA DEL RESUMEN DE ENDOSO DEL MÓDULO TDJ.
  // El título viaja dentro de PAGOS, pero conserva su valor nominal.
  const titulosOriginales=(d?.pagos||[]).filter(p=>{
    const tdj=String(p?.tdj||"").trim();
    return tdj||p?.esTDJ===true;
  });
  if(!titulosOriginales.length)return "";
  const detalles=Array.isArray(r?.detalle)?r.detalle:[];
  const filas=titulosOriginales.map((p)=>{
    const nominal=Math.max(0,Number(p?.valor||0));
    const id=String(p?.id||"");
    let aplicaciones=detalles.filter(x=>String(x?.pago?.id||"")===id);
    if(!aplicaciones.length){
      const tdj=String(p?.tdj||"").trim();
      const fecha=fechaISO(p?.fecha)||"";
      aplicaciones=detalles.filter(x=>{
        const xp=String(x?.pago?.tdj||"").trim();
        return xp===tdj && (!fecha || fechaISO(x?.pago?.fecha)===fecha);
      });
    }
    const aplicado=aplicaciones.reduce((a,x)=>{
      const valor=Number(x?.aplicado?.total??x?.aplicado??0);
      return a+Math.max(0,Number.isFinite(valor)?valor:0);
    },0);
    const endoso=Math.max(0,nominal-aplicado);
    return {tdj:p?.tdj||"TDJ",fecha:p?.fecha||"",nominal,aplicado,endoso};
  });
  const totalTitulos=filas.reduce((a,x)=>a+x.nominal,0);
  const totalAplicado=filas.reduce((a,x)=>a+x.aplicado,0);
  const totalEndoso=filas.reduce((a,x)=>a+x.endoso,0);
  const rows=filas.map(x=>`<tr><td>${escPdf(x.tdj)}</td><td>${escPdf(fechaVisible(x.fecha))}</td><td>${dinero(x.nominal)}</td><td>${dinero(x.aplicado)}</td><td>${dinero(x.endoso)}</td><td>ENDOSO</td></tr>`).join("");
  return `<section class="pdf-hoja pdf-hoja-final-resumen"><div class="pdf-pagina"><article class="pdf-liquidacion pdf-resumen-final"><div class="pdf-marca"><div aria-hidden="true"></div><div class="pdf-titulo">RESUMEN FINAL — TÍTULOS Y ENDOSO</div><div class="pdf-generado">Generado: ${fechaVisible(hoyISO())}</div></div><div class="pdf-resumen-grid"><div><b>TOTAL TÍTULOS</b><strong>${dinero(totalTitulos)}</strong></div><div><b>TOTAL APLICADO</b><strong>${dinero(totalAplicado)}</strong></div><div><b>SALDO FINAL OBLIGACIONES</b><strong>${dinero(r?.total||0)}</strong></div><div><b>TOTAL ENDOSO</b><strong>${dinero(totalEndoso)}</strong></div></div><div class="pdf-bloque"><h2>TÍTULOS SOBRANTES PARA ENDOSO</h2><table><thead><tr><th>TDJ</th><th>FECHA</th><th>VALOR ORIGINAL</th><th>APLICADO</th><th>SOBRANTE</th><th>DESTINO</th></tr></thead><tbody>${rows||"<tr><td colspan='6'>NO HAY TÍTULOS SOBRANTES.</td></tr>"}</tbody><tfoot><tr><th colspan="4">TOTAL ENDOSO</th><th>${dinero(totalEndoso)}</th><th>ENDOSO</th></tr></tfoot></table></div><div class="pdf-nota">Nota: el valor a endosar corresponde al remanente del valor nominal del título después de su aplicación efectiva en la liquidación.</div></article></div></section>`;
}

function exportarExcel(){
  try{
    const {d,r}=construirDatosSoporte();
    const nitArchivo=String(d.nit||"").replace(/\D/g,"");
    const nombreBase=`${nitArchivo?nitArchivo+" ":""}Liquidacion_DIAN_${new Date().toISOString().slice(0,10)}`;
    // Excel se entrega como UN SOLO libro con UNA SOLA HOJA. Todas las secciones
    // quedan apiladas verticalmente para facilitar revisión, impresión y archivo.
    const rows=[];
    const rowMoneyCols={}; const rowPercentCols={};
    const titleRows=[]; const headerRows=[]; const greenRows=[];
    const push=(row,{money=[],percent=[],title=false,header=false,green=false}={})=>{
      const i=rows.length; rows.push(row);
      if(money.length)rowMoneyCols[i]=money;
      if(percent.length)rowPercentCols[i]=percent;
      if(title)titleRows.push(i);
      if(header)headerRows.push(i);
      if(green)greenRows.push(i);
    };
    push(["LIQUIDADOR DE OBLIGACIONES DIAN"],{title:true});
    push(["SOPORTE DE LIQUIDACIÓN — REAJUSTE 16.33.122"],{title:true});
    push([]);
    // ENCABEZADO CANÓNICO: misma estructura del Excel TDJ.
    // NIT y razón social quedan en la misma fila; los datos propios de la
    // obligación (concepto, año, período, sanción, vencimientos y pagos)
    // viven en el bloque OBLIGACIÓN 1 — LIQUIDACIÓN NORMAL, igual que TDJ.
    push(["NIT",d.nit||"","DV",dvNIT(d.nit),"RAZÓN SOCIAL",d.razonSocial||""]);
    push(["TIPO DE LIQUIDACIÓN",d.tipoLiquidacion||"PRIVADA"]);
    push(["FECHA AUTO ADMISORIO",d.fechaAutoAdmisorio||""]);
    push(["FECHA PROVIDENCIA DEFINITIVA",d.fechaProvidenciaDefinitiva||""]);
    push(["TIENE SANCIÓN",d.tieneSancion||"NO"]);
    push(["VALOR SANCIÓN",d.valorSancion||0],{money:[2]});
    push(["FECHA SANCIÓN",d.fechaSancion||""]);
    push([]);
    push(["SALDO TOTAL",r.total||0,"EXCEDENTE",r.excedente||0,"ÚLTIMO PAGO",r.ultimo?.pago?.fecha||"","TASA ÚLTIMO PAGO",r.ultimo?.tasaVisible??""],{money:[2,4],percent:[8]});
    push(["TIPOS DE TASA/BENEFICIO APLICADOS",(r.beneficiosAplicados||[]).join(" | ")||"TASA DIAN"]);
    (r.detalle||[]).filter(x=>String(x.notaBeneficio||"").includes("LEY 2155 DE 2021 ART. 48")).forEach(x=>{
      push(["ART. 48 LEY 2155 — PAGO AUTOMÁTICO",x.pago?.fecha||"","TASA IBC",x.tasaVisible==null?"SEGÚN CUOTA":Number(x.tasaVisible).toFixed(2)+"% EA","FUNDAMENTO",x.notaBeneficio]);
    });
    (r.detalle||[]).filter(x=>String(x.tipoAplicado||"").includes("ART. 45 LEY 2155")).forEach(x=>{
      const esp=motor?.tasaEspecial(x.tipoAplicado,x.pago?.fecha);
      push(["ART. 45 LEY 2155 — FECHA PAGO",x.pago?.fecha||"","IBC REFERENCIA APROX. EA",esp?.ibcOriginal==null?"":esp.ibcOriginal.toFixed(2)+"%","REDUCCIÓN IBC","80%","TASA FINAL",esp?.tasa==null?"NO DISPONIBLE":(esp.tasa*100).toFixed(2)+"%"]);
    });
    push(["CRITERIO","La liquidación utiliza exactamente el tipo seleccionado en cada pago; no se valida elegibilidad jurídica."]);
    (r.observacionesBeneficio1419||[]).forEach(t=>push(["OBSERVACIÓN — BENEFICIO DECRETO 1419",t],{title:true}));
    push([]);

    push(["VENCIMIENTOS DE LA OBLIGACIÓN"],{title:true});
    push(["Nº","PERÍODO","FECHA VENCIMIENTO","IMPUESTO DECLARADO","SALDO"],{header:true});
    r.vencimientos.forEach((v,i)=>push([i+1,v.periodo||i+1,v.fecha,v.impuesto,v.saldo],{money:[4,5]}));
    push([]);

    push(["PAGOS Y APLICACIÓN"],{title:true});
    push(["Nº","TDJ Nº","RECIBO Nº","FECHA PAGO / CORTE","VALOR PAGO","TIPO","TASA","OBSERVACIÓN","INTERÉS GENERADO","IMPUESTO APLICADO","INTERESES APLICADOS","SANCIÓN APLICADA","TOTAL APLICADO","EXCEDENTE"],{header:true});
    if((r.detalle||[]).length){
      (r.detalle||[]).forEach((x,i)=>push([i+1,x.pago?.tdj||"",x.pago?.recibo||"",x.pago?.fecha||"",x.pago?.valor||0,x.tipoAplicado||"TASA DIAN",x.tasaVisible??"",x.pago?.observacion||"",x.interesGenerado||0,x.aplicado?.impuesto||0,x.aplicado?.intereses||0,x.aplicado?.sancion||0,x.aplicado?.total||0,x.excedente||0],{money:[5,9,10,11,12,13,14],percent:[7],green:Boolean(String(x.pago?.tdj||"").trim())}));
    }else{
      push([0,"","",r.fechaCorte||d.fechaCorte||"",0,"TASA DIAN","","",r.intereses||0, r.impuesto||0, r.intereses||0, r.sancion||0, r.total||0,0],{money:[5,9,10,11,12,13,14],percent:[7]});
    }
    push([]);

    push(["DETALLE DE INTERESES POR CUOTA Y POR FECHA DE CORTE"],{title:true});
    push(["PAGO","CUOTA","VENCIMIENTO","CAPITAL BASE","DESDE","HASTA","DÍAS DE MORA","TASA APLICADA","INTERÉS CALCULADO","METODOLOGÍA","SITUACIÓN"],{header:true});
    if((r.detalle||[]).length){
      construirDetalleInteresesExport(r).forEach(row=>push(row,{money:[4,9],percent:[8]}));
    }else{
      (r.interesesPorCuota||[]).forEach((t,idx)=>{
        push([0,t.vto||idx+1, t.vto||"", Number(t.base||t.capitalBase||0), t.desde||t.fechaVencimiento||"", t.hasta||t.fechaPago||r.fechaCorte||"", Number(t.dias||0), t.tasa==null?"":Number(t.tasa)*100, Number(t.interes??t.valor??0), t.metodologia||"", t.aplica===false?"NO EXIGIBLE":"INTERÉS CALCULADO"],{money:[4,9],percent:[8]});
      });
    }
    push(["TOTAL INTERESES A LA FECHA DE CORTE", "", "", "", "", "", "", "", r.intereses||0],{money:[9]});

    if(String(d.tipoLiquidacion||"").toUpperCase()==="OFICIAL"){
      push([]);
      push(["DESGLOSE DE INTERESES — LIQUIDACIÓN OFICIAL — ART. 634 PARÁGRAFO 2 E.T."],{title:true});
      push(["PAGO","FASE / CONTROL","DESDE","HASTA","DÍAS","TASA","VALOR INTERÉS","ESTADO","DETALLE"],{header:true});
      detalleSuspensionInteresesExcel(r,d).forEach(row=>push(row,{money:[8],percent:[7]}));
      push(["CRITERIO DE SUSPENSIÓN","Los intereses continúan desde el vencimiento hasta el cumplimiento de los dos años contados desde la admisión de la demanda; luego se suspenden hasta la ejecutoria de la providencia definitiva y se reanudan desde esa fecha hasta el pago." ]);
    }

    push([]);
    push(["ACTUALIZACIÓN DE SANCIÓN — ART. 867-1 E.T. — DETALLE POR PAGO"],{title:true});
    let huboActualizacionExcel=false;
    if((r.detalle||[]).length){
      (r.detalle||[]).forEach((x,i)=>{
        const tramos=Array.isArray(x.actualizacionSancion?.tramos)?x.actualizacionSancion.tramos:[];
        if(!tramos.length)return;
        huboActualizacionExcel=true;
        push([`PAGO ${i+1}`,x.pago?.fecha||"",`ACTUALIZACIÓN DE SANCIÓN DEL PAGO ${i+1}`],{title:true});
        push(["AÑO DE ACTUALIZACIÓN","FECHA DE APLICACIÓN","AÑO IPC","VALOR ANTERIOR","IPC","ACTUALIZACIÓN","VALOR DESPUÉS"],{header:true});
        tramos.forEach(t=>push([Number(t.anio||0),t.desde||"",Number(t.anioInflacion??(Number(t.anio||0)-1)),Number(t.saldoAntes??t.saldoInicial??0),Number(t.ipcPorcentaje||0),Number(t.actualizacion||0),Number(t.saldoDespues??t.saldoFinal??0)],{money:[4,6,7],percent:[5]}));
        const totalAct=tramos.reduce((a,t)=>a+Number(t.actualizacion||0),0);
        push([`TOTAL ACTUALIZACIÓN DEL PAGO ${i+1}`,"","",0,"",totalAct,0],{money:[4,6,7]});
        push([]);
      });
    }else{
      const tramos=(r.sancionActualizacion?.tramos||[]).flatMap(x=>Array.isArray(x.tramos)?x.tramos:(r.tipoLiquidacion==="OFICIAL"?[x]:[]));
      if(tramos.length){
        huboActualizacionExcel=true;
        push(["ACTUALIZACIÓN DE SANCIÓN — LIQUIDACIÓN SIN PAGOS",r.fechaCorte||d.fechaCorte||""],{title:true});
        push(["AÑO DE ACTUALIZACIÓN","FECHA DE APLICACIÓN","AÑO IPC","VALOR ANTERIOR","IPC","ACTUALIZACIÓN","VALOR DESPUÉS"],{header:true});
        tramos.forEach(t=>push([Number(t.anio||0),t.desde||"",Number(t.anioInflacion??(Number(t.anio||0)-1)),Number(t.saldoAntes??t.saldoInicial??0),Number(t.ipcPorcentaje||0),Number(t.actualizacion||0),Number(t.saldoDespues??t.saldoFinal??0)],{money:[4,6,7],percent:[5]}));
        const totalAct=tramos.reduce((a,t)=>a+Number(t.actualizacion||0),0);
        push(["TOTAL ACTUALIZACIÓN DE SANCIÓN", "", "", 0, "", totalAct, r.sancion||0],{money:[4,6,7]});
      }
    }
    if(!huboActualizacionExcel)push(["NO SE REALIZARON ACTUALIZACIONES DE SANCIÓN."]);
    if(d.tipoLiquidacion==="OFICIAL"){
      const tramos=(r.sancionActualizacion?.tramos||[]).flatMap(x=>Array.isArray(x.tramos)?x.tramos:[x]).filter(t=>t.metodologia==="OFICIAL_CAPITALIZACION_DIARIA_275");
      push(["FÓRMULA OFICIAL","SA = VS × (1 + IPC/365)^n; IPC decimal, tasa diaria sin redondeo; "+(tramos.some(t=>t.redondeoExceso)?"sin redondeos intermedios; saldo final por exceso al millar.":"resultado al millar.")]);
      push(["APLICACIÓN","INICIO DEL PERÍODO","FIN DEL PERÍODO","DÍAS (n)"],{header:true});
      tramos.forEach(t=>push([t.fechaAplicacion,t.inicioPeriodo,t.finPeriodo,t.dias]));
    }

    push([]);
    push(["RESUMEN FINAL"],{title:true});
    push(["SALDO TOTAL FINAL",r.total||0,"SANCIÓN FINAL",r.sancion||0],{money:[2,4]});
    push(["CONSOLIDACIÓN DE EXCEDENTES POR PAGO"],{title:true});
    push(["PAGO","FECHA DE PAGO","EXCEDENTE DEL PAGO"],{header:true});
    (r.detalle||[]).forEach((x,i)=>push([i+1,x.pago?.fecha||"",Number(x.excedente||x.aplicado?.excedente||0)],{money:[3]}));
    const excedenteTotalReporte=Number(r.excedente||0);
    push(["EXCEDENTE TOTAL — SUMATORIA DE TODOS LOS PAGOS","",excedenteTotalReporte],{money:[3]});
    push([]);
    // BLOQUE CANÓNICO COMPATIBLE CON TDJ:
    // El Liquidador normal exporta la misma estructura de obligación que
    // utiliza el módulo TDJ para permitir importación cruzada sin perder datos.
    push(["OBLIGACIÓN 1 — LIQUIDACIÓN NORMAL"],{title:true});
    push(["TIPO DE LIQUIDACIÓN","FECHA AUTO ADMISORIO","FECHA PROVIDENCIA DEFINITIVA"],{header:true});
    push([upper(d.tipoLiquidacion||"PRIVADA"),d.fechaAutoAdmisorio||"",d.fechaProvidenciaDefinitiva||""]);
    push(["CONCEPTO","AÑO","PERÍODO","SANCIÓN","VALOR SANCIÓN","RESERVADO","FECHA SANCIÓN","BENEFICIO TRIBUTARIO"],{header:true});
    push([upper(d.concepto||""),d.anio||"",d.periodo??"",upper(d.tieneSancion||"NO"),truncarValorEntero(d.valorSancion||0),"",d.fechaSancion||"",upper(d.beneficioTributario||"NINGUNO")],{money:[5]});
    push(["VENCIMIENTOS / SALDOS"],{title:true});
    push(["Nº","PERÍODO","FECHA VENCIMIENTO","IMPUESTO DECLARADO","SALDO FINAL BASE"],{header:true});
    (Array.isArray(obligacionVencimientos)?obligacionVencimientos:[]).forEach((v,i)=>{
      const saldoBase=Number((r.vencimientos||[]).find(x=>x.id===v.id)?.saldo??v.saldo??0);
      push([i+1,v.periodo??i+1,v.fecha||"",truncarValorEntero(v.impuesto||0),truncarValorEntero(saldoBase)],{money:[4,5]});
    });
    // ESTRUCTURA CANÓNICA: PAGOS NORMALES y TDJ se mantienen separados.
    // Un TDJ puede aparecer también dentro del listado histórico de pagos del
    // motor, pero no debe duplicarse como pago normal al importar este Excel
    // en TDJ. El importador normal reconstruye posteriormente los TDJ desde
    // su sección propia y los agrega como pagos cuando corresponda.
    const pagosNormalesExcel=(Array.isArray(pagos)?pagos:[]).filter(p=>!String(p?.tdj||"").trim());
    const tdjDesdePagos=(Array.isArray(pagos)?pagos:[]).filter(p=>String(p?.tdj||"").trim() && Number(p?.valor||0)>0);
    push(["PAGOS REGISTRADOS — LIQUIDACIÓN NORMAL"],{title:true});
    push(["Nº","RECIBO","FECHA","VALOR","TIPO","TASA","OBSERVACIÓN"],{header:true});
    pagosNormalesExcel.forEach((p,i)=>{
      push([i+1,p.recibo||"",p.fecha||"",truncarValorEntero(p.valor||0),upper(p.tipo||"TASA DIAN"),p.tasa==null?"":Number(p.tasa)*100,upper(p.observacion||"")],{money:[4],percent:[6]});
    });
    if(!pagosNormalesExcel.length)push(["NO HAY PAGOS NORMALES REGISTRADOS."]);
    push([]);
    if(tdjDesdePagos.length){
      push(["TÍTULOS / TDJ — TÍTULOS REGISTRADOS"],{title:true});
      push(["Nº","TDJ","FECHA","VALOR","TIPO","TASA","OBSERVACIÓN"],{header:true});
      tdjDesdePagos.forEach((p,i)=>push([i+1,p.tdj||"",p.fecha||"",truncarValorEntero(p.valor||0),upper(p.tipo||"TASA DIAN"),p.tasa==null?"":Number(p.tasa)*100,upper(p.observacion||"")],{money:[4],percent:[6]}));
      push([]);
    }

    // BLOQUE CANÓNICO DE RECUPERACIÓN: DATOS DE CAPTURA, NO RESULTADOS.
    // Permite que el mismo Excel generado por el Liquidador sea reimportado 1:1.
    push(["RECUPERACIÓN COMPLETA — DATOS DE TRABAJO (NO MODIFICAR)"],{title:true});
    push(["FORMATO","LIQUIDADOR_RECOVERY_V1"]);
    push(["OBLIGACIÓN",1,"TIPO DE LIQUIDACIÓN",d.tipoLiquidacion||"PRIVADA","FECHA AUTO ADMISORIO",d.fechaAutoAdmisorio||"","FECHA PROVIDENCIA DEFINITIVA",d.fechaProvidenciaDefinitiva||""]);
    push(["DATOS OBLIGACIÓN","NIT","RAZÓN SOCIAL","AÑO GRAVABLE","CONCEPTO","PERÍODO","FECHA VENCIMIENTO PARA DECLARAR","TIENE SANCIÓN","VALOR SANCIÓN","FECHA SANCIÓN","RESERVADO","BENEFICIO TRIBUTARIO"],{header:true});
    push(["",d.nit||"",d.razonSocial||"",d.anio||"",d.concepto||"",d.periodo??"",d.fechaVencimientoDeclarar||"",d.tieneSancion||"NO",truncarValorEntero(d.valorSancion||0),d.fechaSancion||"","",d.beneficioTributario||"NINGUNO"],{money:[9]});
    push(["VENCIMIENTOS","Nº","PERÍODO","FECHA VENCIMIENTO","IMPUESTO DECLARADO"],{header:true});
    (Array.isArray(obligacionVencimientos)?obligacionVencimientos:[]).forEach((v,i)=>push(["",i+1,v.periodo??i+1,v.fecha||"",truncarValorEntero(v.impuesto||0)],{money:[5]}));
    push(["PAGOS","Nº","TDJ Nº","RECIBO Nº","FECHA","VALOR","TIPO","OBSERVACIÓN"],{header:true});
    (Array.isArray(pagos)?pagos:[]).forEach((p,i)=>push(["",i+1,p.tdj||"",p.recibo||"",p.fecha||"",truncarValorEntero(p.valor||0),p.tipo||"TASA DIAN",p.observacion||""] ,{money:[6]}));
    push(["TÍTULOS TDJ","Nº","TDJ","FECHA","VALOR","TIPO","OBSERVACIÓN"],{header:true});
    tdjDesdePagos.forEach((p,i)=>push(["",i+1,p.tdj||"",p.fecha||"",truncarValorEntero(p.valor||0),upper(p.tipo||"TASA DIAN"),upper(p.observacion||"")],{money:[5]}));
    push(["FIN RECUPERACIÓN COMPLETA"],{title:true});
    push([]);
    push(["OBSERVACIÓN",d.tipoLiquidacion==="OFICIAL"?"La sanción oficial se actualiza cada 1 de enero: SA = VS × (1 + IPC/365)^n. Primer tramo desde Fecha sanción hasta 31 de diciembre; siguientes años completos. Los intereses se calculan sobre capital.":"Los intereses por cuota se calculan sobre capital; la sanción no interviene en este cálculo. La actualización de sanción se aplica el 1 de enero de cada vigencia que corresponda con el IPC anual del año anterior, sin prorrateo por días. Se muestra por pago y se consolida al final."]);
    // Reporte de lectura al final del libro: se añade DESPUÉS del bloque canónico
    // de recuperación y no altera los campos usados por los importadores.
    const trazaTDJIndividual=(r.detalle||[]).filter(x=>
      String(x.pago?.tdj||"").trim() && Number(x.aplicado?.total||0)>0
    );
    if(trazaTDJIndividual.length){
      push([]);
      push(["TRAZABILIDAD DE APLICACIÓN DE TÍTULOS"],{title:true});
      push(["TDJ","FECHA","OBLIGACIÓN","VALOR DISPONIBLE","IMPUESTO","INTERESES","SANCIÓN","APLICADO","SALDO TDJ","SALDO OBLIGACIÓN"],{header:true});
      const obligacionNombre=`${upper(d.concepto||"OBLIGACIÓN")} ${d.anio||""} · P${d.periodo??"1"}`.trim();
      trazaTDJIndividual.forEach(x=>push([
        x.pago.tdj||"",fechaVisible(x.pago?.fecha||""),obligacionNombre,
        Number(x.pago?.valor||0),Number(x.aplicado?.impuesto||0),Number(x.aplicado?.intereses||0),
        Number(x.aplicado?.sancion||0),Number(x.aplicado?.total||0),
        Number(x.excedente??x.aplicado?.excedente??0),Number(x.saldo?.total??r.total??0)
      ],{money:[4,5,6,7,8,9,10]}));
    }
    const fechaGeneracion=new Date().toISOString();
    const files=[
      {name:"[Content_Types].xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`},
      {name:"_rels/.rels",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`},
      {name:"docProps/core.xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Liquidación de Obligaciones DIAN</dc:title><dc:creator>Liquidador DIAN</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${fechaGeneracion}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${fechaGeneracion}</dcterms:modified></cp:coreProperties>`},
      {name:"docProps/app.xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties" xmlns:vt="http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes"><Application>Liquidador DIAN</Application><DocSecurity>0</DocSecurity><ScaleCrop>false</ScaleCrop><HeadingPairs><vt:vector size="2" baseType="variant"><vt:variant><vt:lpstr>Hojas</vt:lpstr></vt:variant><vt:variant><vt:i4>1</vt:i4></vt:variant></vt:vector></HeadingPairs><TitlesOfParts><vt:vector size="1" baseType="lpstr"><vt:lpstr>Liquidación completa</vt:lpstr></vt:vector></TitlesOfParts></Properties>`},
      {name:"xl/workbook.xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><fileVersion appName="xl" lastEdited="7" lowestEdited="7" rupBuild="30626"/><workbookPr defaultThemeVersion="164011"/><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="18000" windowHeight="12000"/></bookViews><sheets><sheet name="Liquidación completa" sheetId="1" r:id="rId1"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>`},
      {name:"xl/_rels/workbook.xml.rels",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`},
      {name:"xl/styles.xml",data:`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="[$$-es-CO] #,##0"/><numFmt numFmtId="165" formatCode="0.000%"/></numFmts><fonts count="3"><font><sz val="10"/><name val="Arial"/><family val="2"/><color rgb="17324D"/></font><font><b/><sz val="14"/><name val="Arial"/><family val="2"/><color rgb="FFFFFF"/></font><font><b/><sz val="10"/><name val="Arial"/><family val="2"/><color rgb="17324D"/></font></fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="DCEAF4"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="173F5F"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="A7D4AD"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="D5EAD7"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="EDF6EF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="A8BBC9"/></left><right style="thin"><color rgb="A8BBC9"/></right><top style="thin"><color rgb="A8BBC9"/></top><bottom style="thin"><color rgb="A8BBC9"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10"><xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="3" borderId="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="2" borderId="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="4" borderId="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="5" borderId="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="6" borderId="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="6" borderId="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="165" fontId="0" fillId="6" borderId="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`},
      {name:"xl/worksheets/sheet1.xml",data:xlsxSheet(rows,{titleRows,headerRows,rowMoneyCols,rowPercentCols,greenRows,columnWidths:[10,18,30,18,18,12,14,24,20,20,20,20,20,20],landscape:true,fitToWidth:1,fitToHeight:0})}
    ];
    descargarBlob(zipStore(files),nombreBase+".xlsx");
    mostrarEstadoExportacion("Excel generado correctamente: un solo libro y una sola hoja, con resumen, vencimientos, pagos y detalle de intereses por cuota y por cada pago. La sanción no interviene en el cálculo del interés.");
  }catch(e){console.error(e);alert(e.message||"No fue posible generar el Excel.");}
}

function escPdf(v){return esc(v);}
function tablaInteresesPdf(x,r){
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
    const totalCorte=Math.max(0,Number(r?.intereses||0));
    if(totalCorte>0){const bases=filas.map(capitalFila);const baseTotal=bases.reduce((s,v)=>s+Math.max(0,v),0);if(filas.length===1)interesesCalculados[0]=totalCorte;else if(baseTotal>0)filas.forEach((_,i)=>{interesesCalculados[i]=totalCorte*(Math.max(0,bases[i])/baseTotal);});}
  }
  let rows="";
  if(filas.length){rows=filas.map((t,i)=>{const vtoRef=(r?.vencimientos||[]).find(v=>v?.id===t?.vto)||null;const cuota=t?.cuota??t?.vto??vtoRef?.numero??(i+1);const capital=Number(t?.capitalBase??t?.base??vtoRef?.saldo??vtoRef?.impuesto??0);const fechaVto=t?.fechaVencimiento||vtoRef?.fecha||"";const fechaPago=t?.fechaPago||p.fecha||(esCorteInformativo?r?.fechaCorte||"":"");const dias=Number(t?.dias||0);const tasa=t?.tasa!=null?(tasaPdfArt45(x,Number(t.tasa)*100)):(x?.tasaVisible!=null?tasaPdfArt45(x,x.tasaVisible):"—");const interes=Number(interesesCalculados[i]||0);return `<tr><td>${escPdf(cuota)}</td><td>${dinero(capital)}</td><td>${escPdf(fechaVisible(fechaVto))}</td><td>${escPdf(fechaVisible(fechaPago))}</td><td>${dias}</td><td>${tasa}</td><td>${dinero(interes)}</td></tr>`;}).join("");}
  else{rows=(r?.vencimientos||[]).map(v=>`<tr><td>${escPdf(v?.numero||"")}</td><td>${dinero(0)}</td><td>${escPdf(fechaVisible(v?.fecha||""))}</td><td>${escPdf(fechaVisible(p.fecha||""))}</td><td>0</td><td>${x?.tasaVisible==null?"—":tasaPdfArt45(x,x.tasaVisible)}</td><td>${dinero(0)}</td></tr>`).join("");}
  const total=filas.length?interesesCalculados.reduce((s,v)=>s+Number(v||0),0):(esCorteInformativo?Number(r?.intereses||0):Number(x?.interesGenerado||0));
  return `<div class="pdf-intereses"><h3>CÁLCULO DE INTERESES POR CUOTA</h3><table><thead><tr><th>CUOTA</th><th>CAPITAL BASE</th><th>FECHA VENCIMIENTO</th><th>FECHA PAGO</th><th>DÍAS</th><th>TASA</th><th>INTERÉS</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th colspan="6">TOTAL INTERESES DEL PAGO</th><th>${dinero(total)}</th></tr></tfoot></table></div>`;
}

function valorNominalPagoPdf(x,d){
  const p=x?.pago||{}; const esTDJ=p.esTDJ===true||String(p.tdj||"").trim()!=="";
  if(!esTDJ)return Number(p.valor||0);
  const id=String(p.id||"").trim(),n=String(p.tdj||"").trim(),f=fechaISO(p.fecha)||"";
  const q=(d?.pagos||[]).find(z=>{const zid=String(z?.id||"").trim(),zn=String(z?.tdj||"").trim(),zf=fechaISO(z?.fecha)||"";return (id&&zid===id)||(n&&zn===n&&(!f||zf===f));});
  return Number(q?.valor??p.valor??0);
}
function excedenteTituloPdf(x,i,d,r){
  const p=x?.pago||{}; if(!(p.esTDJ===true||String(p.tdj||"").trim()!==""))return 0;
  const nominal=valorNominalPagoPdf(x,d); if(nominal<=0)return 0;
  const id=String(p.id||"").trim(),n=String(p.tdj||"").trim(),f=fechaISO(p.fecha)||"";
  const m=(r?.detalle||[]).slice(0,i+1).filter(y=>{const q=y?.pago||{},zid=String(q.id||"").trim(),zn=String(q.tdj||"").trim(),zf=fechaISO(q.fecha)||"";return (id&&zid===id)||(n&&zn===n&&(!f||zf===f));});
  const ap=m.reduce((s,y)=>{const v=y?.aplicado;const z=typeof v==='object'&&v!==null?Number(v.total??((Number(v.impuesto)||0)+(Number(v.intereses)||0)+(Number(v.sancion)||0))):Number(v||0);return s+Math.max(0,Number.isFinite(z)?z:0);},0);
  return Math.max(0,nominal-ap);
}function bloquePdfPago(x,i,d,r){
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
  return `<article class="pdf-liquidacion"><div class="pdf-marca"><div aria-hidden="true"></div><div class="pdf-titulo">LIQUIDADOR OBLIGACIONES<div>DETALLE DEL PAGO</div></div><div class="pdf-generado">Generado: ${fechaVisible(hoyISO())}</div></div>
  <div class="pdf-datos"><div class="pdf-dato"><b>AÑO</b><strong>${escPdf(d.anio)}</strong></div><div class="pdf-dato"><b>CONCEPTO</b><strong>${escPdf(d.concepto)}</strong></div><div class="pdf-dato"><b>PERÍODO</b><strong>${escPdf(d.periodo)}</strong></div><div class="pdf-dato"><b>NIT</b><strong>${escPdf(d.nit)}</strong></div><div class="pdf-dato"><b>D.V.</b><strong>${escPdf(dvNIT(d.nit))}</strong></div><div class="pdf-dato ancho-2"><b>RAZÓN SOCIAL</b><strong>${escPdf(d.razonSocial)}</strong></div><div class="pdf-dato"><b>TIPO DE LIQUIDACIÓN</b><strong>${escPdf(d.tipoLiquidacion||"")}</strong></div><div class="pdf-dato"><b>FECHA DE PRESENTACIÓN/SANCIÓN</b><strong>${escPdf(fechaVisible(d.fechaSancion))}</strong></div><div class="pdf-dato"><b>FECHA AUTO ADMISORIO</b><strong>${escPdf(fechaVisible(d.fechaAutoAdmisorio))}</strong></div><div class="pdf-dato"><b>FECHA PROVIDENCIA DEFINITIVA</b><strong>${escPdf(fechaVisible(d.fechaProvidenciaDefinitiva))}</strong></div><div class="pdf-dato ancho-2"><b>FECHA VENCIMIENTO PARA DECLARAR</b><strong>${escPdf(fechaVisible(d.fechaVencimientoDeclarar))}</strong></div><div class="pdf-dato"><b>TASA A APLICAR</b><strong class="pdf-tasa">${x.tasaVisible==null?"—":tasaPdfArt45(x,x.tasaVisible)}</strong></div></div>
  <div class="pdf-obligacion"><div class="pdf-fila"><div class="pdf-celda"><b>VALOR IMPUESTO / DEUDA</b><strong>${dinero(impuestoBase)}</strong></div><div class="pdf-celda"><b>FECHA VENCIMIENTO</b><strong>${escPdf(fechaVisible(vtoPrincipal.fecha||r.vencimientos[0]?.fecha||""))}</strong></div><div class="pdf-celda"><b>FECHA PREVISTA DE PAGO</b><strong>${escPdf(fechaVisible(x.pago.fecha))}</strong></div><div class="pdf-celda"><b>¿TIENE SANCIÓN?</b><strong>${escPdf(d.tieneSancion)}</strong></div></div><div class="pdf-fila"><div class="pdf-celda"><b>${identificadorPago.etiqueta}</b><strong>${escPdf(identificadorPago.valor)}</strong></div><div class="pdf-celda pdf-observaciones" style="grid-column:span 3"><b>OBSERVACIONES</b><strong>${escPdf(x.pago.observacion||`PAGO N°${i+1} — ${x.pago.tipo||"TASA DIAN"}`)}</strong></div></div></div>
  <div class="pdf-beneficio"><b>TIPO DE TASA/BENEFICIO:</b> ${escPdf(x.tipoAplicado||"TASA DIAN")} · ${escPdf(x.notaBeneficio||"TASA DIAN ordinaria")}</div>
  ${tablaInteresesPdf(x,r)}
  ${String(d.tipoLiquidacion||"").toUpperCase()==="OFICIAL"?bloqueSuspensionInteresesPdf(x,d,i):""}
  ${bloqueActualizacionSancionPdf(x,i)}
  ${bloqueSancionDeclaracion1419Pdf(x,d)}
  <div class="pdf-pago"><div class="pdf-pago-titulo" style="background:#d9f2e3">VALOR PAGO &nbsp; → &nbsp; ${dinero(valorNominalPagoPdf(x,d))}</div><table class="pdf-tabla"><thead><tr><th>CONCEPTO</th><th>DEUDA</th><th>PROPORCIÓN / APLICADO</th><th>SALDOS</th></tr></thead><tbody><tr><td>Impuesto</td><td>${dinero(x.deudaAntes?.impuesto)}</td><td>${dinero(x.aplicado?.impuesto)}</td><td>${dinero(x.saldo?.impuesto)}</td></tr><tr><td>Intereses</td><td>${dinero(x.deudaAntes?.intereses)}</td><td>${dinero(x.aplicado?.intereses)}</td><td>${dinero(x.saldo?.intereses)}</td></tr><tr><td>Sanción</td><td>${dinero(x.deudaAntes?.sancion)}</td><td>${dinero(x.aplicado?.sancion)}</td><td>${dinero(x.saldo?.sancion)}</td></tr><tr class="total"><td>TOTALES</td><td>${dinero((x.deudaAntes?.impuesto||0)+(x.deudaAntes?.intereses||0)+(x.deudaAntes?.sancion||0))}</td><td>${dinero(x.aplicado?.total)}</td><td>${dinero(x.saldo?.total)}</td></tr></tbody></table>${Math.max(Number(x.excedente||x.aplicado?.excedente||0),excedenteTituloPdf(x,i,d,r))>0?`<div class="pdf-excedente"><b>${(x.pago?.esTDJ===true||String(x.pago?.tdj||"").trim()!=="")?"EXCEDENTE DE TÍTULO":"EXCEDENTE"}:</b> ${dinero((x.pago?.esTDJ===true||String(x.pago?.tdj||"").trim()!=="")?excedenteTituloPdf(x,i,d,r):(x.excedente??x.aplicado.excedente))}</div>`:""}</div>
  <div class="pdf-aplicaciones"><h3>APLICACIÓN DEL PAGO POR VENCIMIENTO</h3><table><thead><tr><th>VENCIMIENTO</th><th>FECHA</th><th>IMPUESTO APLICADO</th><th>SALDO DEL VENCIMIENTO</th></tr></thead><tbody>${rows}</tbody></table></div>
  <div class="pdf-nota">La liquidación adjunta no exime al contribuyente de su responsabilidad de verificar que los valores determinados correspondan con su obligación tributaria y de efectuar el pago respectivo, conforme a los artículos 1, 6, 574 y 591 del Estatuto Tributario – Título II, Deberes y Obligaciones Formales.</div></article>`;
}
function estilosPdf(){
  return `
  @page{size:A4 portrait;margin:22mm}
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
  .pdf-tasa{font-size:11pt!important}
  .pdf-obligacion{margin:2mm;border:1px solid #8da6b7}
  .pdf-fila{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;border-bottom:1px solid #aebdc7}
  .pdf-fila:last-child{border-bottom:0}
  .pdf-celda{padding:1.5mm 1.5mm;border-right:1px solid #aebdc7}
  .pdf-celda:last-child{border-right:0}
  .pdf-celda b{display:block;font-size:8pt;color:#50697b;margin-bottom:.5mm}
  .pdf-celda strong{font-size:11pt}
  .pdf-observaciones{min-height:8mm}
  .pdf-beneficio{margin:1.5mm 2mm;padding:1.5mm;border:1px solid #9fb4c5;background:#eef5f9;font-size:9pt;color:#17324a;white-space:nowrap;overflow:hidden}
  .pdf-intereses{margin:1.5mm 2mm;border:1px solid #8da6b7;break-inside:auto;page-break-inside:auto}
  .pdf-intereses h3{margin:0;padding:1.5mm;background:#dceaf4;color:#17324d;font-size:11pt}
  .pdf-intereses table{width:100%;border-collapse:collapse;table-layout:fixed}
  .pdf-intereses th,.pdf-intereses td{border:1px solid #b4c4cf;padding:1.25mm;text-align:right;font-size:9pt;line-height:1.05;white-space:nowrap}
  .pdf-intereses th:first-child,.pdf-intereses td:first-child{text-align:center}
  .pdf-intereses thead th{background:#eef4f8;font-size:8.5pt}
  .pdf-intereses tfoot th{background:#e8f1f6;font-weight:700;font-size:9pt}
  .pdf-suspension-intereses{margin:1.5mm 2mm;border:1px solid #8da6b7;break-inside:auto;page-break-inside:auto}
  .pdf-suspension-intereses h3{font-size:9.5pt;margin:0;padding:1.25mm;background:#dceaf4;color:#17324d}
  .pdf-suspension-descripcion{padding:1.1mm 1.5mm;font-size:7.8pt;line-height:1.1;background:#f8fbfc;border-bottom:1px solid #b7c4cc}
  .pdf-suspension-resumen{display:grid;grid-template-columns:repeat(3,1fr);gap:1mm;padding:1.2mm;background:#fff}
  .pdf-suspension-resumen>div{border:1px solid #c4d1d9;padding:1mm;background:#f5f9fb;min-height:7mm}
  .pdf-suspension-resumen b{display:block;font-size:6.2pt;color:#17324d;margin-bottom:.5mm}
  .pdf-suspension-resumen span{display:block;font-size:8pt;font-weight:700;color:#1f3344}
  .pdf-suspension-intereses table{width:100%;border-collapse:collapse;table-layout:fixed}
  .pdf-suspension-intereses th,.pdf-suspension-intereses td{border:1px solid #b7c4cc;padding:1.05mm;font-size:7.5pt;line-height:1.05;text-align:right;white-space:nowrap}
  .pdf-suspension-intereses th:first-child,.pdf-suspension-intereses td:first-child{text-align:left}
  .pdf-suspension-intereses thead th{background:#eef4f8;font-size:7pt}
  .pdf-suspension-intereses tfoot th{background:#e8f1f6;font-weight:700}
  .pdf-pago{margin:1.5mm 2mm 0;border:1px solid #78a2bc}
  .pdf-pago-titulo{text-align:center;font-weight:700;font-size:11pt;padding:1.5mm;background:#e8f1f6;border-bottom:1px solid #78a2bc}
  .pdf-tabla{width:100%;border-collapse:collapse}
  .pdf-tabla th,.pdf-tabla td{border:1px solid #8da6b7;padding:1.25mm;text-align:right;font-size:9pt;line-height:1.05}
  .pdf-tabla th{font-size:8.5pt;background:#e9eff3}
  .pdf-tabla td:first-child,.pdf-tabla th:first-child{text-align:left}
  .pdf-tabla .total td{font-weight:700;background:#edf3f6}
  .pdf-aplicaciones{margin:1.5mm 2mm;border:1px solid #9db1bf}
  .pdf-aplicaciones h3{font-size:9.5pt;margin:0;padding:1.25mm;background:#edf3f6}
  .pdf-aplicaciones table{width:100%;border-collapse:collapse}
  .pdf-aplicaciones th,.pdf-aplicaciones td{border:1px solid #b7c4cc;padding:1.1mm;font-size:8.5pt;line-height:1.05}
  .pdf-nota{text-align:center;font-weight:700;padding:1mm;font-size:8pt}
  .pdf-excedente{margin:1.5mm 2mm;padding:1.25mm 1.5mm;border:1px solid #c58a1a;background:#fff6d8;color:#7a5200;font-size:9pt}
  .pdf-actualizacion-sancion{margin:1.5mm 2mm;border:1px solid #8da6b7;break-inside:auto;page-break-inside:auto}
  .pdf-actualizacion-sancion h3{font-size:9.5pt;margin:0;padding:1.25mm;background:#edf3f6}
  .pdf-actualizacion-sancion table{width:100%;border-collapse:collapse;table-layout:fixed}
  .pdf-actualizacion-sancion th,.pdf-actualizacion-sancion td{border:1px solid #b7c4cc;padding:1mm;font-size:7.5pt;line-height:1.02;text-align:right;white-space:nowrap}
  .pdf-actualizacion-sancion th:first-child,.pdf-actualizacion-sancion td:first-child{text-align:center}
  .pdf-actualizacion-sancion thead th{background:#eef4f8;font-size:7.2pt}
  .pdf-actualizacion-sancion tfoot th{background:#e8f1f6;font-weight:700}
  .pdf-actualizacion-descripcion{padding:1mm 1.5mm;font-size:7.5pt;line-height:1.05;background:#f8fbfc;border-bottom:1px solid #b7c4cc}
  .pdf-bloque{margin:2mm;border:1px solid #c58a1a;background:#fffdf7;break-inside:auto;page-break-inside:auto}
  .pdf-bloque h2{margin:0;padding:1.5mm 2mm;background:#fff6d8;color:#7a5200;font-size:11pt;border-bottom:1px solid #c58a1a}
  .pdf-bloque table{width:100%;border-collapse:collapse;table-layout:fixed}
  .pdf-bloque th,.pdf-bloque td{border:1px solid #c9a45a;padding:1.25mm;font-size:8.5pt;line-height:1.05;text-align:right;white-space:nowrap}
  .pdf-bloque th:first-child,.pdf-bloque td:first-child{text-align:center}
  .pdf-bloque thead th{background:#fff9e8;font-size:8pt}
  .pdf-bloque tfoot th{background:#fff0c2;font-weight:700}
  .pdf-excedentes-finales{margin:2mm;border:1px solid #c58a1a;break-inside:auto;page-break-inside:auto}
  .pdf-excedentes-finales h3{font-size:9.5pt;margin:0;padding:1.25mm;background:#fff6d8;color:#7a5200}
  .pdf-excedentes-finales table{width:100%;border-collapse:collapse;table-layout:fixed}
  .pdf-excedentes-finales th,.pdf-excedentes-finales td{border:1px solid #c9a45a;padding:1mm;font-size:8pt;line-height:1.02;text-align:right;white-space:nowrap}
  .pdf-excedentes-finales th:first-child,.pdf-excedentes-finales td:first-child{text-align:center}
  .pdf-excedentes-finales thead th{background:#fff9e8}
  .pdf-excedentes-finales tfoot th{background:#fff0c2;font-weight:700}
  .pdf-resumen-final{overflow:hidden}
  .pdf-resumen-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2mm;margin:3mm 2mm}
  .pdf-resumen-grid>div{border:1px solid #8da6b7;padding:3mm;text-align:center;background:#eef5f9}
  .pdf-resumen-grid b{display:block;font-size:8pt;margin-bottom:1mm}
  .pdf-resumen-grid strong{font-size:13pt}
  .pdf-excedente-final{margin:3mm 2mm;padding:3mm;border:1px solid #c58a1a;background:#fff6d8;color:#7a5200;font-size:12pt}
  .pdf-excedente-final span{font-size:9pt}
  .pdf-alerta{margin:2mm;padding:1.5mm;border:1px solid #d2a84a;background:#fff8df;font-size:10pt}
  .pdf-hoja-final-resumen{width:100%;height:auto!important;min-height:0!important;overflow:visible!important;break-before:page;page-break-before:always;break-after:auto;page-break-after:auto;break-inside:auto;page-break-inside:auto}
  .pdf-hoja-final-resumen + .pdf-hoja-final-resumen{break-before:auto;page-break-before:auto}
  .pdf-hoja-final-resumen .pdf-pagina{height:auto!important;min-height:0!important}
  .pdf-hoja-final-resumen .pdf-liquidacion{height:auto!important;min-height:0!important;overflow:visible!important}
  @media print{
    html,body{width:210mm;background:#fff!important}
    .pdf-soporte{display:block!important;width:100%!important}
    .pdf-hoja{display:block!important;width:100%!important;height:auto!important;min-height:0!important;page-break-after:always!important;break-after:page!important}
    .pdf-hoja:last-child{page-break-after:auto!important;break-after:auto!important}
    .pdf-pagina{display:block!important;width:100%!important;height:auto!important}
    .pdf-liquidacion{display:block!important;visibility:visible!important;width:100%!important;height:auto!important}
  }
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
}

function bloquePdfSinPagos(d,r){
  const detalle=Array.isArray(r.interesesPorCuota)?r.interesesPorCuota:[];
  // LIQUIDACIÓN OFICIAL SIN PAGOS: el motor entrega el interés por vencimiento
  // con sus tramos, pero en este escenario no existe un pago real que complete
  // todos los metadatos de presentación. Para el PDF reconstruimos únicamente
  // la información de soporte desde el vencimiento y los tramos ya calculados.
  // NO se recalcula ningún interés aquí.
  const filasInteres=detalle.length?detalle.map((t,i)=>{
    const vto=(r.vencimientos||[]).find(v=>v.id===t.vto)||null;
    const tramos=Array.isArray(t.tramos)?t.tramos:[];
    const normales=tramos.filter(z=>z&&z.tipo!=="SUSPENSION_INTERESES");
    const primer=normales[0]||tramos[0]||{};
    const desde=t.desde||t.fechaVencimiento||primer.desde||vto?.fecha||"";
    const hasta=t.hasta||t.fechaPago||primer.hasta||r.fechaCorte||"";
    const dias=t.dias!=null?Number(t.dias):normales.reduce((a,z)=>a+Number(z.dias||0),0);
    const tasa=t.tasa!=null?Number(t.tasa):(primer.tasa==null?null:Number(primer.tasa));
    const capital=(Number(t.base||0)>0?Number(t.base):(Number(t.capitalBase||0)>0?Number(t.capitalBase):(Number(vto?.saldo??vto?.impuesto??0)>0?Number(vto?.saldo??vto?.impuesto??0):Number(r.impuesto||0))));
    const interes=t.interes??t.valor??normales.reduce((a,z)=>a+Number(z.valor||0),0);
    const metodologia=t.metodologia||primer.metodologia||"INTERÉS CALCULADO";
    return `<tr><td>${escPdf(t.vto||t.cuota||vto?.numero||i+1)}</td><td>${dinero(capital)}</td><td>${escPdf(fechaVisible(desde))}</td><td>${escPdf(fechaVisible(hasta))}</td><td>${dias}</td><td>${tasa==null?"—":(tasa*100).toFixed(3)+"%"}</td><td>${dinero(interes)}</td><td>${escPdf(metodologia)}</td></tr>`;
  }).join(""):
    `<tr><td colspan="8">NO SE GENERARON TRAMOS DE INTERÉS.</td></tr>`;
  const tramosSancion=(Array.isArray(r.sancionActualizacion?.tramos)?r.sancionActualizacion.tramos:[])
    .flatMap(x=>Array.isArray(x?.tramos)?x.tramos:[x])
    .filter(t=>t&&typeof t==="object"&&Number.isFinite(Number(t.anio)));
  const filasSancion=tramosSancion.length?tramosSancion.map(t=>`<tr><td>${escPdf(t.anio||"")}</td><td>${escPdf(fechaVisible(t.desde||""))}</td><td>${Number(t.anioInflacion??(Number(t.anio||0)-1))}</td><td>${dinero(t.saldoAntes??t.saldoInicial??0)}</td><td>${Number(t.ipcPorcentaje||0).toFixed(3)}%</td><td>${dinero(t.actualizacion||0)}</td><td>${dinero(t.saldoDespues??t.saldoFinal??0)}</td></tr>`).join(""):
    `<tr><td colspan="7">NO SE REALIZARON ACTUALIZACIONES DE SANCIÓN.</td></tr>`;
  const totalAct=tramosSancion.reduce((a,t)=>a+Number(t.actualizacion||0),0);
  const diasInteres=detalle.reduce((a,t)=>a+Number(t.dias||0),0);
  const tasas=[...new Set(detalle.filter(t=>t.tasa!=null).map(t=>tasaPdfArt45(null,Number(t.tasa)*100)))].join(" / ")||"TASA DIAN";
  const corte=r.fechaCorte||d.fechaCorte||hoyISO();
  return `<article class="pdf-liquidacion">
    <div class="pdf-marca"><div aria-hidden="true"></div><div class="pdf-titulo">LIQUIDADOR OBLIGACIONES<div>LIQUIDACIÓN A FECHA DE CORTE — SIN PAGOS</div></div><div class="pdf-generado">Generado: ${fechaVisible(hoyISO())}</div></div>
    <div class="pdf-datos">
      <div class="pdf-dato"><b>AÑO</b><strong>${escPdf(d.anio)}</strong></div><div class="pdf-dato"><b>CONCEPTO</b><strong>${escPdf(d.concepto)}</strong></div><div class="pdf-dato"><b>PERÍODO</b><strong>${escPdf(d.periodo)}</strong></div><div class="pdf-dato"><b>NIT</b><strong>${escPdf(d.nit)}</strong></div><div class="pdf-dato"><b>D.V.</b><strong>${escPdf(dvNIT(d.nit))}</strong></div>
      <div class="pdf-dato ancho-2"><b>RAZÓN SOCIAL</b><strong>${escPdf(d.razonSocial)}</strong></div><div class="pdf-dato"><b>TIPO DE LIQUIDACIÓN</b><strong>${escPdf(d.tipoLiquidacion||"")}</strong></div><div class="pdf-dato"><b>FECHA DE PRESENTACIÓN/SANCIÓN</b><strong>${escPdf(fechaVisible(d.fechaSancion))}</strong></div><div class="pdf-dato ancho-2"><b>FECHA VENCIMIENTO PARA DECLARAR</b><strong>${escPdf(fechaVisible(d.fechaVencimientoDeclarar))}</strong></div><div class="pdf-dato"><b>FECHA DE CORTE</b><strong>${escPdf(fechaVisible(corte))}</strong></div>
    </div>
    <div class="pdf-obligacion"><div class="pdf-fila"><div class="pdf-celda"><b>IMPUESTO</b><strong>${dinero(r.impuesto||0)}</strong></div><div class="pdf-celda"><b>SANCIÓN ACTUALIZADA</b><strong>${dinero(r.sancion||0)}</strong></div><div class="pdf-celda"><b>INTERESES A FECHA DE CORTE</b><strong>${dinero(r.intereses||0)}</strong></div><div class="pdf-celda"><b>TOTAL OBLIGACIÓN</b><strong>${dinero(r.total||0)}</strong></div></div><div class="pdf-fila"><div class="pdf-celda"><b>VALOR PAGO</b><strong>${dinero(0)}</strong></div><div class="pdf-celda"><b>RECIBO DE PAGO</b><strong></strong></div><div class="pdf-celda"><b>DÍAS TOTALES DE INTERÉS</b><strong>${diasInteres}</strong></div><div class="pdf-celda"><b>TASAS UTILIZADAS</b><strong>${escPdf(tasas)}</strong></div></div></div>
    <div class="pdf-beneficio"><b>CONDICIÓN:</b> LIQUIDACIÓN INFORMATIVA A LA FECHA DE CORTE, SIN PAGOS REGISTRADOS. EL IMPUESTO SE CONSERVA ÍNTEGRAMENTE; SE ACTUALIZAN SANCIÓN E INTERESES CON LAS REGLAS NORMALES DEL LIQUIDADOR.</div>
    <div class="pdf-intereses"><h3>CÁLCULO DE INTERESES — DESGLOSE COMPLETO</h3><div class="pdf-actualizacion-descripcion">Los intereses se calculan desde cada fecha de vencimiento hasta la fecha de corte, sobre el capital correspondiente. Días: ${diasInteres}. Tasa(s) utilizada(s): ${escPdf(tasas)}.</div><table><thead><tr><th>CUOTA / VTO.</th><th>CAPITAL BASE</th><th>DESDE</th><th>HASTA</th><th>DÍAS</th><th>TASA</th><th>INTERÉS</th><th>METODOLOGÍA</th></tr></thead><tbody>${filasInteres}</tbody><tfoot><tr><th colspan="6">TOTAL INTERESES A LA FECHA DE CORTE</th><th>${dinero(r.intereses||0)}</th><th></th></tr></tfoot></table></div>
    <div class="pdf-actualizacion-sancion"><h3>ACTUALIZACIÓN DE SANCIÓN — DETALLE COMPLETO</h3>${detalleFormulaSancionOficialPdf(tramosSancion)}<div class="pdf-actualizacion-descripcion">La actualización se aplica conforme a la lógica normativa vigente del liquidador, identificando cada vigencia, fecha de aplicación, año del IPC utilizado, valor anterior, porcentaje de IPC, actualización y valor resultante.</div><table><thead><tr><th>AÑO</th><th>FECHA APLICACIÓN</th><th>AÑO IPC</th><th>VALOR ANTERIOR</th><th>IPC</th><th>ACTUALIZACIÓN</th><th>VALOR DESPUÉS</th></tr></thead><tbody>${filasSancion}</tbody><tfoot><tr><th colspan="5">TOTAL ACTUALIZACIÓN DE SANCIÓN</th><th>${dinero(totalAct)}</th><th>${dinero(r.sancion||0)}</th></tr></tfoot></table></div>
    <div class="pdf-pago"><div class="pdf-pago-titulo">RESUMEN DE LA OBLIGACIÓN A LA FECHA DE CORTE</div><table class="pdf-tabla"><thead><tr><th>CONCEPTO</th><th>VALOR</th></tr></thead><tbody><tr><td>IMPUESTO</td><td>${dinero(r.impuesto||0)}</td></tr><tr><td>INTERESES</td><td>${dinero(r.intereses||0)}</td></tr><tr><td>SANCIÓN ACTUALIZADA</td><td>${dinero(r.sancion||0)}</td></tr><tr class="total"><td>TOTAL OBLIGACIÓN</td><td>${dinero(r.total||0)}</td></tr></tbody></table></div>
    <div class="pdf-aplicaciones"><h3>PAGOS REGISTRADOS</h3><table><thead><tr><th>ESTADO</th><th>VALOR</th><th>RECIBO</th></tr></thead><tbody><tr><td>SIN PAGOS REGISTRADOS</td><td>${dinero(0)}</td><td></td></tr></tbody></table></div>
    <div class="pdf-nota">Nota: esta liquidación determina el valor total de la obligación a la fecha de corte indicada. No representa un pago registrado ni crea un recibo de pago.</div>
  </article>`;
}

async function exportarPdf(){
  try{
    const {d,r}=construirDatosSoporte();
    const nitArchivo=String(d.nit||"").replace(/\D/g,"");
    const win=window.open("","_blank","width=1200,height=1000");
    if(!win)throw new Error("El navegador bloqueó la ventana del soporte PDF. Permita ventanas emergentes para este formulario.");
    const bloques=r.detalle||[];
    const paginas=[];
    // Una liquidación completa por hoja. Sin pagos se genera el mismo nivel de
    // detalle de una liquidación normal, usando la fecha de corte como fecha de
    // cálculo y dejando el valor del pago en cero y el recibo en blanco.
    if(!bloques.length){
      paginas.push(`<section class="pdf-hoja"><div class="pdf-pagina">${bloquePdfSinPagos(d,r)}</div></section>`);
    }else{
      for(let i=0;i<bloques.length;i++){
        paginas.push(`<section class="pdf-hoja"><div class="pdf-pagina">${bloquePdfPago(bloques[i],i,d,r)}</div></section>`);
      }
    }
    const resumenFinal=resumenFinalPdf(r);
    const resumenExcedentes=resumenExcedentesPagosPdf(r,d);
    const resumenEndoso=resumenEndosoTDJNormalPdf(d,r);
    const advertencias=(r.advertencias||[]).length?`<section class="pdf-hoja pdf-hoja-advertencias"><div class="pdf-pagina"><div class='pdf-alerta'><b>Advertencias:</b> ${escPdf([...new Set(r.advertencias)].join(" | "))}</div></div></section>`:"";
    const entradas={...d,vencimientos:obligacionVencimientos,numeroObligacion:contextoImportacionWebPDF273().numeroObligacion};
    const respaldo=await respaldoPDFExportable(()=>crearRespaldo('DIAN',d,[entradas],d.pagos.filter(p=>p.tdj)));
    win.document.open();
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${nitArchivo?nitArchivo+" ":""}Soporte Liquidación Individual</title><style>${estilosPdf()}</style></head><body><main class="pdf-soporte">${paginas.join("")||"<div class='pdf-alerta'>No hay pagos procesados.</div>"}${resumenFinal}${resumenExcedentes}${resumenEndoso}${advertencias}</main>${respaldo}</body></html>`);
    win.document.close();
    const imprimir=()=>setTimeout(()=>{try{win.focus();win.print();}catch(e){console.error(e);}},700);
    if(win.document.readyState==="complete")imprimir();else win.addEventListener("load",imprimir,{once:true});
    mostrarEstadoExportacion("Soporte PDF preparado: una liquidación por hoja, con desglose completo de intereses, actualización de sanción y total a la fecha de corte.");
  }catch(e){console.error(e);alert(e.message||"No fue posible generar el PDF.");}
}

function mostrarEstadoExportacion(texto){const el=$("estadoExportacion");if(el){el.hidden=false;el.textContent=texto;}}

function normalizarTipoBeneficioVigencia(v){
  return String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[–—]/g,"-").replace(/\s+/g," ").trim();
}

function erroresTipo1419Normal(tipo,pago){
  const fechas=obligacionVencimientos.filter(v=>v.fecha&&Number(v.impuesto)>0).map(v=>fechaISO(v.fecha)||"");
  const esTitulo=Boolean(String(pago?.tdj||"").trim());
  return filtrarReglasFechaTitulo1419(validarSeleccion1419({
    tipo,fechasVencimiento:fechas,soloSancionSinCuota:beneficioSinCuota(datosSoloSancionUI()),
    fechaPresentacion:fechaISO($("fechaSancion").value||""),
    fechaPago:esTitulo?"":fechaISO(pago?.fecha||""),
    fechaTitulo:esTitulo?fechaISO(pago?.fecha||""):"",esTitulo
  }),esTitulo);
}

function mostrarAvisoFechaTituloDian(pago,tipo){
  const fecha=fechaISO(pago?.fecha||"");
  const numero=String(pago?.tdj||"").trim();
  if(!numero||!esTipoDecreto1419(tipo))return;
  alert("BENEFICIO NO APLICABLE AL TÍTULO JUDICIAL\n\n"+
    "El TDJ "+numero+" constituido el "+(fecha?fechaVisible(fecha):"FECHA NO REGISTRADA")+
    " no cumple los períodos permitidos para los artículos 9 y 10 del Decreto 1419 de 2026.\n\n"+
    "Fechas permitidas: hasta el 09/08/2026, o del 17/09/2026 al 19/11/2026 (inclusive).\n\n"+
    "Se ha seleccionado automáticamente TASA DIAN. Compruebe el porcentaje oficial correspondiente a la fecha.");
}

function rechazarTipo1419Normal(tipo,pago,select){
  if(!esTipoDecreto1419(tipo))return false;
  const fecha=fechaISO(pago?.fecha||"");
  if(!String(pago?.tdj||"").trim() && fecha && (fecha<"2026-09-17"||fecha>"2026-11-19")){
    pago.tipo="TASA DIAN";
    if(select)select.value=pago.tipo;
    alert("BENEFICIO NO APLICABLE AL PAGO\n\nEl pago del "+fechaVisible(fecha)+" está fuera del periodo permitido para los artículos 9 y 10 del Decreto 1419 de 2026.\n\nFechas permitidas: 17/09/2026 al 19/11/2026 (inclusive).\n\nSe ha seleccionado automáticamente TASA DIAN. El pago se seguirá imputando normalmente.");
    return true;
  }
  const errores=erroresTipo1419Normal(tipo,pago);
  if(!errores.length)return false;
  if(select)select.value=tipo;
  pago.tipo=tipo;
  alert(`La fecha no cumple las condiciones del Decreto 1419 para ${tipo}:\n\n${errores.join("\n\n")}\n\nCorrija la fecha o cambie manualmente el tratamiento. La liquidación no se ejecutará mientras la fecha no cumpla.`);
  return true;
}

function obtenerVentanasBeneficios(){
  return [
    {clave:"ART. 20 DECRETO 1474 DE 2025",desde:"2025-12-30",hasta:"2026-01-29",nombre:"ART. 20 DEL DECRETO 1474 DE 2025"},
    {clave:"ART. 21 DECRETO 1474 DE 2025",desde:"2025-12-30",hasta:"2026-01-29",nombre:"ART. 21 DEL DECRETO 1474 DE 2025"},
    {clave:"ART. 3 DECRETO 0240 DE 2026",desde:"2026-03-13",hasta:"2026-04-30",nombre:"ART. 3 DEL DECRETO 0240 DE 2026"},
    {clave:"ART. 4 DECRETO 0240 DE 2026",desde:"2026-03-13",hasta:"2026-04-30",nombre:"ART. 4 DEL DECRETO 0240 DE 2026"}
  ];
}

function validarVigenciaBeneficiosUI(d){
  const ventanas=obtenerVentanasBeneficios();
  const tipos=[...(d.pagos||[])].map(p=>normalizarTipoBeneficioVigencia(p.tipo));
  const seleccionados=ventanas.filter(v=>tipos.some(t=>t.includes(v.clave)));
  const errores=[];
  for(const v of seleccionados){
    const esArt20o3 = v.clave === "ART. 20 DECRETO 1474 DE 2025"
      || v.clave === "ART. 3 DECRETO 0240 DE 2026";
    const fs=fechaISO(d.fechaSancion)||"";
    if(!esArt20o3){
      if(!fs){
        errores.push(`Para seleccionar ${v.nombre} debe registrar la fecha de sanción/presentación.`);
      }else if(fs<v.desde||fs>v.hasta){
        errores.push(`La fecha de sanción/presentación (${fechaVisible(fs)}) está fuera de la vigencia de ${v.nombre}. Vigencia permitida: ${fechaVisible(v.desde)} a ${fechaVisible(v.hasta)}.`);
      }
    }
    (d.pagos||[]).forEach((p,i)=>{
      const t=normalizarTipoBeneficioVigencia(p.tipo);
      if(!t.includes(v.clave))return;
      const fp=fechaISO(p.fecha)||"";
      if(!fp){
        errores.push(`El pago ${i+1}, seleccionado con ${v.nombre}, debe tener fecha de pago.`);
      }else if(fp<v.desde||fp>v.hasta){
        errores.push(`El pago ${i+1} (${fechaVisible(fp)}) seleccionado con ${v.nombre} está fuera de la vigencia. Vigencia permitida: ${fechaVisible(v.desde)} a ${fechaVisible(v.hasta)}.`);
      }
    });
  }
  (d.pagos||[]).forEach((p,i)=>{
    if(!esTipoDecreto1419(p.tipo))return;
    const esTitulo=Boolean(String(p.tdj||"").trim());
    const fechaRegistro=fechaISO(p.fecha)||"";
    const art9=String(p.tipo||"").toUpperCase().includes("ART. 9 DECRETO 1419");
    const art10=String(p.tipo||"").toUpperCase().includes("ART. 10 DECRETO 1419");
    let fechaBeneficioInvalida=false;
    if(esTitulo&&(art9||art10)){
      // Si el título tiene fecha excluida, el beneficio se convierte a DIAN
      // antes de entrar al motor. Aquí se reporta como anomalía solo si un
      // payload externo omitió la normalización previa.
      if(ajustarBeneficioTituloDian(p))return;
    }else if(!esTitulo&&(art9||art10)&&(!fechaRegistro||fechaRegistro<"2026-09-17"||fechaRegistro>"2026-11-19")){
      const fechaTexto=fechaRegistro?` (${fechaVisible(fechaRegistro)})`:"";
      errores.push(`La fecha del pago ${i+1}${fechaTexto} está fuera del periodo admitido para ${p.tipo}: del 17/09/2026 al 19/11/2026. Corríjala o seleccione la tasa correspondiente.`);
      fechaBeneficioInvalida=true;
    }
    errores.push(...filtrarReglasFechaTitulo1419(validarSeleccion1419({
      tipo:p.tipo,soloSancionSinCuota:beneficioSinCuota(d),
      fechasVencimiento:(d.vencimientos||[]).filter(v=>Number(v.impuesto)>0).map(v=>fechaISO(v.fecha)||""),
      fechaPresentacion:d.fechaPresentacionDeclaracion1419,
      fechaPago:esTitulo?"":p.fecha,
      fechaTitulo:esTitulo?p.fecha:"",
      esTitulo
    }),esTitulo).filter(x=>!(fechaBeneficioInvalida&&(
      x.includes("títulos constituidos antes del 10/08/2026")
      ||x.includes("el título debe tener fecha anterior")
      ||x.includes("el título debe constituirse durante la vigencia")
      ||x.includes("pago del artículo 9 debe tener fecha")
      ||x.includes("pago del artículo 10 debe tener fecha")
    )))
      .map(x=>`Pago/título ${i+1}: ${x}`));
  });
  return errores;
}

function actualizarEstadoIndicador(modo,titulo){
  const el=$("estadoSistema");
  if(!el)return;
  el.className=`indicador-parametros ${modo}`;
  el.title=titulo||"";
  el.setAttribute("aria-label",titulo||"");
  el.textContent="";
}


function enfocarCampoError(selector){
  if(!selector)return;
  const el=typeof selector==='string'?document.querySelector(selector):selector;
  if(!el)return;
  setTimeout(()=>{
    try{el.scrollIntoView({behavior:'smooth',block:'center',inline:'nearest'});}catch(_){}
    try{el.focus({preventScroll:true});}catch(_){try{el.focus();}catch(__){}}
    if(typeof el.select==='function' && el.tagName!=='SELECT')el.select();
  },50);
}

function calcular(){
  try{
    let d=leerFormulario();
    // Protección de importaciones y estados restaurados: no conservar beneficios 1419 en pagos fuera de vigencia.
    let huboAjustePago1419=false;
    for(const p of d.pagos||[]){
      const f=fechaISO(p.fecha||"");
      if(!String(p.tdj||"").trim()&&esTipoDecreto1419(p.tipo)&&f&&(f<"2026-09-17"||f>"2026-11-19")){
        p.tipo="TASA DIAN";
        const original=pagos.find(x=>x.id===p.id);
        if(original)original.tipo="TASA DIAN";
        huboAjustePago1419=true;
      }
    }
    if(huboAjustePago1419){renderPagos();alert("BENEFICIO NO APLICABLE AL PAGO: los pagos fuera del 17/09/2026 al 19/11/2026 se liquidarán con TASA DIAN y conservarán su imputación.");}
    // Tipo de liquidación solo es obligatorio cuando la obligación tiene sanción,
    // porque únicamente en ese escenario se requiere escoger el tratamiento
    // PRIVADA/OFICIAL para la actualización de la sanción.
    if(d.tieneSancion==="SI"){
      if(!d.tipoLiquidacion){const e=new Error("Seleccione el tipo de liquidación: PRIVADA u OFICIAL, porque la obligación tiene sanción.");e.focusTarget="#tipoLiquidacion";throw e;}
      if(!["PRIVADA","OFICIAL"].includes(d.tipoLiquidacion)){const e=new Error("El tipo de liquidación debe ser PRIVADA u OFICIAL.");e.focusTarget="#tipoLiquidacion";throw e;}
    }else{
      // Sin sanción el tipo queda neutralizado para evitar que un valor residual
      // seleccione el motor oficial y altere la liquidación de intereses.
      d.tipoLiquidacion="";
    }
    // Los datos generales de la obligación (NIT, año, concepto, período y razón social)
    // son informativos y no bloquean la liquidación. El único dato obligatorio
    // de esta sección es indicar si existe sanción. Para una liquidación
    // matemática debe existir al menos un vencimiento con fecha e impuesto.
    if(!d.tieneSancion){const e=new Error("Debe indicar si la obligación tiene sanción.");e.focusTarget="#tieneSancion";throw e;}
    if(!d.vencimientos.length&&!motor.esSoloSancion(d)){const e=new Error("Debe registrar un vencimiento con impuesto o una sanción con valor y fecha válidos.");e.focusTarget="#tablaVencimientos .fecha-vto";throw e;}
    const hayPagosReales=d.pagos.some(p=>Number(p?.valor||0)>0);
    if(!hayPagosReales && !d.fechaCorte){
      {const e=new Error("Para liquidar una obligación sin pagos debe registrar la FECHA DE CORTE en la primera fila de Pagos. Solo es necesario diligenciar la fecha de pago/corte; TDJ, recibo y valor pueden quedar en blanco o en cero.");e.focusTarget="#tablaPagos .fecha-pago";throw e;}
    }
    const erroresVigencia=validarVigenciaBeneficiosUI(d);
    if(erroresVigencia.length){
      throw new Error("NO SE PUEDE CONTINUAR CON LA LIQUIDACIÓN:\n\n"+erroresVigencia.join("\n\n"));
    }
    // Selección defensiva del motor en cada cálculo:
    // OFICIAL siempre usa exclusivamente MotorLiquidacionOficial y PRIVADA
    // siempre usa MotorLiquidacion. Esto evita que una importación, una
    // restauración de formulario o un cambio de tipo deje en memoria el motor
    // anterior y genere una actualización de sanción equivocada.
    const fechas688=(d.pagos||[]).filter(p=>Number(p.valor||0)>0 && String(p.tipo||"TASA DIAN").trim().toUpperCase()==="TASA DIAN" && fechaISO(p.fecha)>="2020-05-22" && fechaISO(p.fecha)<="2020-11-30").map(p=>fechaVisible(p.fecha));
    if(fechas688.length)alert("APLICACIÓN AUTOMÁTICA — DECRETO 688 DE 2020, ARTÍCULO 1\n\nLos pagos del "+fechas688.join(", ")+" se liquidarán con la tasa transitoria del interés bancario corriente de consumo y ordinario certificada por la Superintendencia Financiera, vigente en el mes de cada pago.\n\nPeríodo: 22/05/2020 al 30/11/2020. No se altera la tabla de tasas moratorias ordinarias ni se tramitan facilidades de pago.\n\nPulse ACEPTAR para continuar.");
    const motorCalculo=d.tipoLiquidacion==="OFICIAL"?motorOficial:motorPrivado;
    if(!motorCalculo)throw new Error("El motor de liquidación seleccionado no está disponible.");
    motor=motorCalculo;
    const valid=motor.validarObligacion(d);
    if(valid.errores.length)throw new Error(valid.errores.join(" "));
    const avisosArt48=(d.pagos||[]).filter(p=>Number(p.valor)>0).map(p=>({
      pago:p,especial:motor.tasaEspecial(p.tipo,p.fecha,{vencimientos:d.vencimientos,valorPago:p.valor})
    })).filter(x=>x.especial?.aplicacionAutomaticaArt48);
    if(avisosArt48.length)alert("APLICACIÓN AUTOMÁTICA — LEY 2155 DE 2021, ARTÍCULO 48, PARÁGRAFO 2\n\n"+
      avisosArt48.map(x=>fechaVisible(x.pago.fecha)+": "+(x.especial.porCuota?"TASA IBC SEGÚN CUOTA":(x.especial.tasa*100).toFixed(2)+"% EA")).join("\n")+
      "\n\nSe usa el interés bancario corriente certificado para pagos dentro del 14/09/2021 al 31/03/2022 en vencimientos exigibles al 30/06/2021. Verifique mérito ejecutivo y requisitos de favorabilidad del expediente.\n\nPulse ACEPTAR para continuar.");

    // PRIORIDAD CRONOLÓGICA TDJ/PAGOS — MISMA LÓGICA DEL MÓDULO TDJ.
    // Cuando existe un título antes de uno o más pagos normales posteriores,
    // el título se reduce solo en la medida necesaria para que esos pagos
    // posteriores puedan aplicarse íntegramente. La simulación de esta capa
    // respeta las fechas reales y, por tanto, procesa PAGO -> TDJ -> PAGO.
    // Si no existen TDJ con pagos posteriores, la función devuelve los datos
    // sin alterarlos. No se modifica la interfaz ni el valor nominal digitado.
    const consultasBeneficio=(d.pagos||[]).filter(esConsultaBeneficio);
    const datosBase={...d,pagos:(d.pagos||[]).filter(p=>Number(p?.valor||0)>0)};
    const datosCalculo=ajustarTDJParaPagosPosteriores(motor,datosBase);
    datosCalculo.pagos=ordenarMovimientosCronologicos(
      [...(datosCalculo.pagos||[]),...consultasBeneficio].map((p,i)=>({...p,__ordenOriginal:Number(p.__ordenOriginal??i)}))
    ).map(p=>{
      const q={...p};
      delete q.__ordenOriginal;
      return q;
    });
    let r=motor.calcular(datosCalculo);
    if(d.pagos.some(p=>Number(p.valor||0)>0&&esTipoDecreto1419(p.tipo))&&Number(r.total||0)>1){
      const saldoFaltanteBeneficio=Math.max(0,Number(r.total||0));
      const articulos=[...new Set(d.pagos.filter(p=>esTipoDecreto1419(p.tipo)).map(p=>String(p.tipo).match(/ART\.\s*\d+/i)?.[0]?.toUpperCase()).filter(Boolean))].join(" / ");
      r.observacionesBeneficio1419=[`El pago no cubrió el total de la obligación para completar el beneficio del Decreto 1419${articulos?` (${articulos})`:""}. Faltó ${dinero(saldoFaltanteBeneficio)}. La liquidación conserva el tipo de tasa/beneficio seleccionado por el funcionario y aplica el pago; el detalle muestra su distribución entre impuesto, intereses y sanción y el saldo pendiente.`];
    }
    ultimaLiquidacion=r;
    pintarInforme(r);
    renderVencimientos();
    actualizarEstadoIndicador("listo",`Parámetros cargados · Liquidación procesada: ${r.detalle.length} pago(s)`);
  }catch(e){console.error(e);alert(e.message||"No fue posible calcular la liquidación.");enfocarCampoError(e.focusTarget);}
}

async function limpiarDatosPestanaNormal(){
  if(limpiando)return;
  limpiando=true;
  try{
    olvidarOperacionValor($("valorSancion"));
    estadoSancionUI={tiene:"",valor:"",fecha:"",origen:""};
    const sancion=$("tieneSancion");
    if(sancion){sancion.value="";delete sancion.dataset.tabValue;}
    document.querySelectorAll('[data-pane="datos"] input,[data-pane="datos"] select,[data-pane="datos"] textarea').forEach(el=>{
      if(el.type==="file")el.value="";
      else if(el.id==="tieneSancion"){el.value="";delete el.dataset.tabValue;}
      else if(el.tagName==="SELECT")el.selectedIndex=0;
      else if(!el.readOnly)el.value="";
    });
    obligacionVencimientos=[{id:"VTO-1",numero:1,periodo:1,fecha:"",impuesto:0}];
    renderMetadatosConcepto();renderVencimientos();habilitarSancion();renderCalendario();renderBeneficio();
  }finally{limpiando=false;}
}

async function limpiarPagosPestanaNormal(){
  if(limpiando)return;
  limpiando=true;
  try{
    pagos=[];
    document.querySelectorAll('[data-pane="pagos"] input,[data-pane="pagos"] textarea').forEach(el=>{
      if(el.type==="file")el.value="";
      else if(!el.readOnly)el.value="";
    });
    renderPagos();
  }finally{limpiando=false;}
}

async function limpiar(){
  if(limpiando)return;
  limpiando=true;
  pagos=[];obligacionVencimientos=[{id:"VTO-1",numero:1,periodo:1,fecha:"",impuesto:0}];ultimaLiquidacion=null;
  // El botón LIMPIAR inicia una obligación completamente nueva.
  // Es importante reiniciar también el estado auxiliar de sanción y el
  // estado usado por las pestañas: HTMLFormElement.reset() o limpiar
  // valores no restablece por sí solo la propiedad disabled de los controles.
  // Esto evita que una obligación anterior deje bloqueados los campos de sanción.
  olvidarOperacionValor($("valorSancion"));
  estadoSancionUI={tiene:"",valor:"",fecha:"",origen:""};
  const sancion=$("tieneSancion");
  if(sancion){sancion.value="";delete sancion.dataset.tabValue;}
  document.querySelectorAll("input,select,textarea").forEach(el=>{
    if(el.id==="tieneSancion"){el.value="";delete el.dataset.tabValue;}
    else if(el.tagName==="SELECT")el.selectedIndex=0;
    else if(!el.readOnly)el.value="";
  });
  // Estado inicial: el funcionario puede elegir SI o NO. Al elegir SI,
  // habilitarSancion() sincroniza el bloqueo con la selección de sanción.
  renderMetadatosConcepto();renderVencimientos();renderPagos();habilitarSancion();renderCalendario();renderBeneficio();$("detalleCalculo").innerHTML="";const traza=$("trazabilidadTitulosIndividual");if(traza)traza.hidden=true;const trazaFilas=$("filasTrazabilidadTitulosIndividual");if(trazaFilas)trazaFilas.replaceChildren();
  ["rSaldoImpuestoIndicador","rSaldoSancionIndicador","rDeudaImpuesto","rDeudaIntereses","rDeudaSancion","rPropImpuesto","rPropIntereses","rPropSancion","rSaldoImpuesto","rSaldoIntereses","rSaldoSancion","rDeudaTotal","rPropTotal","rSaldoTotalFooter"].forEach(id=>{const el=$(id);if(el)el.textContent=dinero(0);});
  $("rFechaPago").textContent="—";$("rTasa").textContent="—";
  if($("rExcedenteBox")){$("rExcedenteBox").hidden=true;$("rExcedente").textContent=dinero(0);}
  limpiando=false;
}


function aplicarImportacion(obj){
  if(obj.nit)$("nit").value=String(obj.nit).replace(/\D/g,"");
  if(obj.razonSocial)$("razonSocial").value=upper(obj.razonSocial);
  if(obj.tipoLiquidacion&&$("tipoLiquidacion")){
    const tipoImportado=upper(obj.tipoLiquidacion);
    $("tipoLiquidacion").value=tipoImportado.includes("OFICIAL")?"OFICIAL":tipoImportado.includes("PRIVADA")?"PRIVADA":"";
  }
  actualizarCamposTipoLiquidacion();
  if(obj.fechaAutoAdmisorio&&$("fechaAutoAdmisorio")){const iso=fechaISO(obj.fechaAutoAdmisorio);$("fechaAutoAdmisorio").value=fechaVisible(iso);if($("fechaAutoAdmisorioPicker"))$("fechaAutoAdmisorioPicker").value=iso;}
  if(obj.fechaProvidenciaDefinitiva&&$("fechaProvidenciaDefinitiva")){const iso=fechaISO(obj.fechaProvidenciaDefinitiva);$("fechaProvidenciaDefinitiva").value=fechaVisible(iso);if($("fechaProvidenciaDefinitivaPicker"))$("fechaProvidenciaDefinitivaPicker").value=iso;}
  if(obj.anio)$("anio").value=obj.anio;
  if(obj.concepto)$("concepto").value=upper(obj.concepto);
  if(obj.periodo)$("periodo").value=obj.periodo;

  if(obj.tieneSancion)$("tieneSancion").value=upper(obj.tieneSancion)==="SI"?"SI":"NO";
  if(obj.valorSancion)ponerValorSancionImportado(dinero(obj.valorSancion));
  if(obj.fechaSancion){const iso=fechaISO(obj.fechaSancion);$("fechaSancion").value=fechaVisible(iso);if($("fechaSancionPicker"))$("fechaSancionPicker").value=iso;}
  if(obj.beneficioTributario&&$("beneficioTributario"))$("beneficioTributario").value=upper(obj.beneficioTributario);
  if(obj.fechaActuacionBeneficio&&$("fechaActuacionBeneficio"))$("fechaActuacionBeneficio").value=fechaVisible(obj.fechaActuacionBeneficio);
  if(obj.fechaDeclaracionOriginal&&$("fechaDeclaracionOriginal"))$("fechaDeclaracionOriginal").value=fechaVisible(obj.fechaDeclaracionOriginal);
  if(obj.obligacionFormalCumplida&&$("obligacionFormalCumplida"))$("obligacionFormalCumplida").value=upper(obj.obligacionFormalCumplida);
  if(obj.aceptaGlosas&&$("aceptaGlosas"))$("aceptaGlosas").value=upper(obj.aceptaGlosas);
  if(obj.informaDian&&$("informaDian"))$("informaDian").value=upper(obj.informaDian);
  if(obj.resolucionReconsideracion&&$("resolucionReconsideracion"))$("resolucionReconsideracion").value=upper(obj.resolucionReconsideracion);
  if(obj.vencimientos?.length)obligacionVencimientos=obj.vencimientos.map((v,i)=>({...v,id:v.id||`VTO-${i+1}`,numero:i+1,periodo:String(i+1),fecha:fechaISO(v.fecha)||"",impuesto:Number(v.impuesto||0)}));
  if(obj.pagos?.length)pagos=[...pagos,...obj.pagos];
  renderMetadatosConcepto();renderVencimientos();renderPagos();habilitarSancion();renderCalendario();renderBeneficio();
  actualizarEstadoIndicador("listo",`Parámetros cargados · Importación aplicada: ${obj.pagos?.length||0} pago(s), ${obj.vencimientos?.length||0} vencimiento(s)`);
}

function aplicarImportacionPagosSolo(obj){
  // IMPORTACIÓN DESDE LA PESTAÑA PAGOS:
  // aquí SOLO se incorporan pagos. Nunca se deben crear/modificar
  // vencimientos de DATOS Y VENCIMIENTOS.
  // Evitar que un mismo registro se multiplique al pegarlo o importarlo otra vez.
  // Se conserva la primera aparición, sin sumar valores ni cambiar la imputación.
  const clavePago=p=>{
    const documento=String(p.recibo||"").replace(/\D/g,"");
    const titulo=String(p.tdj||"").replace(/\D/g,"");
    const fecha=fechaISO(p.fecha)||String(p.fecha||"").trim();
    const valor=truncarValorEntero(p.valor);
    return `${titulo?"T:"+titulo:documento?"R:"+documento:"SIN-DOC"}|${fecha}|${valor}`;
  };
  const existentes=new Set(pagos.map(clavePago));
  let agregados=0;
  for(const pago of (obj.pagos||[])){
    const clave=clavePago(pago);
    if(existentes.has(clave))continue;
    existentes.add(clave);
    pagos.push(pago);
    agregados++;
  }
  renderPagos();
  actualizarEstadoIndicador("listo",`Parámetros cargados · Importación aplicada: ${agregados} pago(s) nuevo(s); ${((obj.pagos||[]).length-agregados)} duplicado(s) omitido(s)`);
}

function aplicarImportacionObligacion(obj){
  if(obj.anio && /^20\d{2}$/.test(String(obj.anio))) $("anio").value=String(obj.anio);
  if(obj.nit)$("nit").value=String(obj.nit).replace(/\D/g,"");
  if(obj.razonSocial)$("razonSocial").value=upper(obj.razonSocial);
  if(obj.cuotas?.length){
    // EL NÚMERO DE CUOTA/PERÍODO NO SE IMPORTA. Se genera siempre
    // consecutivamente según el orden de las filas FECHA + IMPORTE.
    obligacionVencimientos=obj.cuotas.map((c,i)=>({
      id:`VTO-${i+1}`,
      numero:i+1,
      periodo:String(i+1),
      fecha:fechaISO(c.fecha)||"",
      impuesto:Number(c.impuesto||0)
    }));
  }
  renderVencimientos();renderCalendario();
  const r=$("resultadoImportacionObligacion");
  if(r){
    const partes=[];
    if(obj.nit)partes.push(`<strong>NIT:</strong> ${esc(obj.nit)}`);
    if(obj.razonSocial)partes.push(`<strong>Razón social:</strong> ${esc(obj.razonSocial)}`);
    partes.push(`<strong>Cuotas reconocidas:</strong> ${obj.cuotas?.length||0}`);
    if(obj.advertencias?.length)partes.push(`<span class="importacion-alerta">⚠ ${esc(obj.advertencias.join(" | "))}</span>`);
    r.innerHTML=partes.join(" · ");r.hidden=false;
  }
  actualizarEstadoIndicador("listo",`Parámetros cargados · Datos ubicados: ${obj.cuotas?.length||0} cuota(s)`);
}



function establecerFechaCampoExcel(id,valor){
  const iso=fechaExcel(valor); if(!iso)return;
  const el=$(id); if(el){el.value=fechaVisible(iso); const pk=$(id+"Picker"); if(pk)pk.value=iso;}
}
function leerMetaExcel(rows){
  const meta={};
  // Los Excel exportados por ambos módulos pueden llevar varios pares
  // ETIQUETA/VALOR en una misma fila (NIT/DV/RAZÓN SOCIAL, AÑO/CONCEPTO/PERÍODO, etc.).
  // Se leen todos los pares para que la importación cruzada no pierda información.
  for(const r of rows){
    for(let i=0;i<r.length;i+=2){
      const k=normExcel(r?.[i]);
      if(!k)continue;
      const v=r?.[i+1]??"";
      // Nunca permitir que una cabecera posterior (p. ej. DATOS OBLIGACIÓN)
      // sobrescriba un metadato válido leído en el encabezado del libro.
      if(!(k in meta) || meta[k]==="") meta[k]=v;
    }
  }
  return meta;
}
function buscarHeaderExcel(rows,required){
  const req=required.map(normExcel);
  return rows.findIndex(r=>req.every(x=>r.some(c=>normExcel(c)===x)));
}
function filasHastaSeccion(rows,start){const out=[];for(let i=start+1;i<rows.length;i++){const s=normExcel(rows[i].filter(Boolean).join(" | "));if(!s){if(out.length)break;continue;}if(/^(DETALLE DE|ACTUALIZACION DE|RESUMEN FINAL|CONSOLIDACION DE|OBSERVACION|TITULOS \/ TDJ|TOTAL ENDOSO|SALDO TOTAL FINAL)/.test(s))break;out.push(rows[i]);}return out;}

function buscarHeaderFlexibleNormal(rows,grupos,desde=0){
  for(let i=desde;i<rows.length;i++){
    const n=(rows[i]||[]).map(normExcel);
    const ok=grupos.every(grupo=>grupo.some(alias=>n.includes(normExcel(alias))));
    if(ok)return i;
  }
  return -1;
}
function indiceColumnaNormal(header,aliases){
  const n=(header||[]).map(normExcel);
  for(const alias of aliases){const idx=n.indexOf(normExcel(alias));if(idx>=0)return idx;}
  return -1;
}
function leerVencimientosFlexNormal(rows,headerIdx){
  if(headerIdx<0)return [];
  const h=rows[headerIdx]||[];
  const ixN=indiceColumnaNormal(h,["Nº","NO","N","NÚMERO","NUMERO"]);
  const ixP=indiceColumnaNormal(h,["PERÍODO","PERIODO","PERIODO / CUOTA","CUOTA"]);
  const ixF=indiceColumnaNormal(h,["FECHA VENCIMIENTO","VENCIMIENTO","FECHA DE VENCIMIENTO"]);
  const ixI=indiceColumnaNormal(h,["IMPUESTO DECLARADO","IMPORTE / IMPUESTO","IMPUESTO","VALOR IMPUESTO","VALOR DECLARADO"]);
  if(ixF<0||ixI<0)return [];
  const out=[];
  for(let i=headerIdx+1;i<rows.length;i++){
    const r=rows[i]||[],s=normExcel(r.filter(Boolean).join(" | "));
    if(!s){if(out.length)break;continue;}
    if(/^(PAGOS Y APLICACION|PAGOS REGISTRADOS|PAGOS|DETALLE DE INTERESES|ACTUALIZACION DE SANCION|RESUMEN FINAL|RECUPERACION COMPLETA|FIN RECUPERACION COMPLETA|TITULOS \/ TDJ)/.test(s))break;
    const f=fechaExcel(ixF>=0?r[ixF]:"");
    const imp=truncarValorEntero(numExcel(ixI>=0?r[ixI]:""));
    if(!f||imp<0)continue;
    const n=ixN>=0?Number(r[ixN]):NaN;
    // EL PERÍODO/CUOTA NO SE IMPORTA: siempre se genera 1..N según
    // el orden de las filas que contienen FECHA + IMPORTE.
    out.push({id:`VTO-IMP-${i}`,numero:out.length+1,periodo:String(out.length+1),fecha:f,impuesto:imp});
  }
  out.forEach((v,i)=>v.numero=i+1);
  return out;
}
function leerPagosFlexNormal(rows,headerIdx){
  if(headerIdx<0)return [];
  const h=rows[headerIdx]||[];
  const ixN=indiceColumnaNormal(h,["Nº","NO","N","NÚMERO","NUMERO"]);
  const ixT=indiceColumnaNormal(h,["TDJ Nº","TDJ","TITULO","TÍTULO"]);
  const ixR=indiceColumnaNormal(h,["RECIBO Nº","RECIBO","RECIBO NÚMERO"]);
  const ixF=indiceColumnaNormal(h,["FECHA PAGO / CORTE","FECHA PAGO","FECHA DE PAGO","FECHA","FECHA CORTE"]);
  const ixV=indiceColumnaNormal(h,["VALOR PAGO","VALOR","VALOR DEL PAGO","IMPORTE","VALOR PAGADO"]);
  const ixTipo=indiceColumnaNormal(h,["TIPO","TIPO DE PAGO"]);
  const ixObs=indiceColumnaNormal(h,["OBSERVACIÓN","OBSERVACION"]);
  if(ixF<0||ixV<0)return [];
  const out=[];
  for(let i=headerIdx+1;i<rows.length;i++){
    const r=rows[i]||[],s=normExcel(r.filter(Boolean).join(" | "));
    if(!s){if(out.length)break;continue;}
    if(/^(DETALLE DE INTERESES|ACTUALIZACION DE SANCION|RESUMEN FINAL|RECUPERACION COMPLETA|FIN RECUPERACION COMPLETA|IMPUTACION POR|TITULOS \/ TDJ)/.test(s))break;
    const f=fechaExcel(r[ixF]),val=truncarValorEntero(numExcel(r[ixV]));
    const docT=ixT>=0?upper(r[ixT]||""):"",docR=ixR>=0?upper(r[ixR]||""):"";
    if(!f&&!val&&!docT&&!docR)continue;
    out.push({id:crypto.randomUUID(),tdj:docT,recibo:docT?"":docR,fecha:f||"",valor:val,tipo:upper(ixTipo>=0?r[ixTipo]||"":"TASA DIAN")||"TASA DIAN",observacion:upper(ixObs>=0?r[ixObs]||"":"")});
  }
  return out.map((p,i)=>({...p,numero:i+1}));
}

async function importarExcelNormal(){
  const input=document.createElement("input");input.type="file";input.accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  input.addEventListener("change",async()=>{const file=input.files?.[0];if(!file)return;try{
    const rows=await leerXlsxPrimeraHoja(file);const meta=leerMetaExcel(rows);
    const get=k=>meta[normExcel(k)];
    const tituloLibro=normExcel(rows.find(r=>r.some(c=>normExcel(c).includes("LIQUIDADOR")))?.filter(Boolean).join(" ")||"");
    const normalizarTDJExcel=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().trim();
    // Identificar TDJ mediante señales reales del Excel exportado. El título
    // puede contener acentos y el normalizador general no los elimina.
    const esTDJ=rows.some(r=>{
      const primera=normalizarTDJExcel(r?.[0]);
      return primera.includes("LIQUIDACION DE TITULOS / TDJ")
        ||(primera.includes("TITULOS / TDJ")&&primera.includes("TITULOS REGISTRADOS"))
        ||(primera.includes("TITULOS / TDJ")&&primera.includes("CONTROL FINAL"))
        ||(primera==="FORMATO"&&String(r?.[1]??"").trim()==="TDJ_RECOVERY_V1");
    });

    if(esTDJ){
      // IMPORTACIÓN CRUZADA: un Excel generado por TDJ puede reconstruir el
      // Liquidador normal. Como el normal admite una sola obligación, se toma
      // exclusivamente la PRIMERA obligación del libro; los títulos/TDJ se
      // convierten en pagos y conservan fecha, valor, tipo y observación.
      if(!get("NIT")&&!get("RAZÓN SOCIAL"))throw new Error("El Excel TDJ no contiene NIT ni razón social reconocibles.");
      if(get("NIT"))$("nit").value=String(get("NIT")).replace(/\D/g,"");
      if(get("RAZÓN SOCIAL"))$("razonSocial").value=upper(get("RAZÓN SOCIAL"));
      $("tipoLiquidacion").value="PRIVADA";

      const marcas=[];for(let i=0;i<rows.length;i++)if(/^OBLIGACION\s+\d+\s*-?\s*LIQUIDACION NORMAL/.test(normExcel(rows[i]?.filter(Boolean).join(" "))))marcas.push(i);
      const start=marcas.length?marcas[0]:-1;
      const end=marcas.length>1?marcas[1]:rows.length;
      const seg=start>=0?rows.slice(start+1,end):rows;
      const info=seg.findIndex(r=>normExcel(r?.[0])==="CONCEPTO");
      if(info>=0){const v=seg[info+1]||[];if(v[0])$("concepto").value=upper(v[0]);if(v[1])$("anio").value=String(v[1]).replace(/\D/g,"");if(v[2]!=null)$("periodo").value=String(v[2]);if(v[3])$("tieneSancion").value=upper(v[3]).startsWith("SI")?"SI":"NO";if(v[4]!=null)ponerValorSancionImportado(dinero(truncarValorEntero(numExcel(v[4]))));if(v[6])establecerFechaCampoExcel("fechaSancion",v[6]);if(v[7]&&$("beneficioTributario"))$("beneficioTributario").value=upper(v[7]);if(v[8]&&$("tipoTasa"))$("tipoTasa").value=upper(v[8]);}
      const vh=seg.findIndex(r=>normExcel(r?.[0])==="Nº"&&normExcel(r?.[2])==="FECHA VENCIMIENTO"&&normExcel(r?.[3])==="IMPUESTO DECLARADO");
      const venc=[];if(vh>=0){for(let i=vh+1;i<seg.length;i++){const r=seg[i],srow=normExcel(r.filter(Boolean).join(" | "));if(!srow)break;if(/^(PAGOS REGISTRADOS|IMPUTACION POR|DETALLE DE INTERESES|ACTUALIZACION DE SANCION)/.test(srow))break;const f=fechaExcel(r[2]),imp=truncarValorEntero(numExcel(r[3]));if(f&&imp>0)venc.push({id:`VTO-IMP-${i}`,numero:Number(r[0])||venc.length+1,periodo:r[1]??venc.length+1,fecha:f,impuesto:imp});}}
      const ph=seg.findIndex(r=>normExcel(r?.[0])==="Nº"&&normExcel(r?.[1])==="RECIBO"&&normExcel(r?.[2])==="FECHA"&&normExcel(r?.[3])==="VALOR"&&normExcel(r?.[4])==="TIPO");
      const pagosImport=[];if(ph>=0){const phRow=seg[ph]||[];const obsIdx=phRow.findIndex(c=>normExcel(c)==="OBSERVACION");for(let i=ph+1;i<seg.length;i++){const r=seg[i],srow=normExcel(r.filter(Boolean).join(" | "));if(!srow)break;if(/^(IMPUTACION POR|DETALLE DE INTERESES|ACTUALIZACION DE SANCION)/.test(srow))break;const f=fechaExcel(r[2]),val=truncarValorEntero(numExcel(r[3]));if(f||val>0)pagosImport.push({id:crypto.randomUUID(),tdj:"",recibo:upper(r[1]||""),fecha:f||"",valor:val,tipo:upper(r[4]||"TASA DIAN"),observacion:upper(obsIdx>=0?r[obsIdx]:"")});}}
      // Los títulos/TDJ son globales en el Excel TDJ. En el Liquidador normal
      // entran como pagos dentro de la misma hoja de pagos.
      // v16.33.220 — LEER INVENTARIO ORIGINAL DE TDJ, NUNCA APLICACIONES.
      // El XLSX real contiene: "TÍTULOS / TDJ — TÍTULOS REGISTRADOS",
      // luego Nº, TDJ, FECHA, VALOR; en RECUPERACIÓN COMPLETA:
      // "TÍTULOS TDJ", Nº, TDJ, FECHA, VALOR, OBSERVACIÓN.
      const titulos=[];
      const clavesTitulos=new Set();
      const normalizarEtiqueta=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().trim();
      const agregarTitulo=(tdjRaw,fechaRaw,valorRaw,obsRaw="")=>{
        const tdj=String(tdjRaw??"").trim().replace(/[^0-9]/g,"");
        const fecha=fechaExcel(fechaRaw);
        const valor=truncarValorEntero(numExcel(valorRaw));
        if(!tdj||!fecha||valor<=0)return;
        const key=tdj+"|"+fecha+"|"+valor;
        if(clavesTitulos.has(key))return;
        clavesTitulos.add(key);
        titulos.push({tdj,fecha,valor,observacion:upper(obsRaw||"")});
      };
      let seccionEncontrada=false;
      let filasTitulosDeclaradas=0;
      for(let i=0;i<rows.length;i++){
        const row=rows[i]||[];
        const primera=normalizarEtiqueta(row[0]);
        const esSeccion=primera.includes("TITULOS / TDJ")&&primera.includes("TITULOS REGISTRADOS");
        const esRespaldo=primera==="TITULOS TDJ";
        if(!esSeccion&&!esRespaldo)continue;
        let headerIndex=esRespaldo?i:i+1;
        const h=(rows[headerIndex]||[]).map(normalizarEtiqueta);
        if(!h.includes("TDJ")||!h.includes("FECHA")||!h.includes("VALOR")){
          headerIndex=i+1;
        }
        const header=(rows[headerIndex]||[]).map(normalizarEtiqueta);
        const ixT=header.indexOf("TDJ"),ixF=header.indexOf("FECHA"),ixV=header.indexOf("VALOR");
        const ixO=header.indexOf("OBSERVACION");
        if(ixT<0||ixF<0||ixV<0)continue;
        seccionEncontrada=true;
        for(let k=headerIndex+1;k<rows.length;k++){
          const fila=rows[k]||[];
          if(!fila.some(v=>v!==null&&v!==undefined&&String(v).trim()!==""))break;
          const marcador=normalizarEtiqueta(fila[0]);
          if(marcador.startsWith("RECUPERACION COMPLETA")||marcador.startsWith("FIN RECUPERACION")||marcador.startsWith("TITULOS / TDJ")||marcador.startsWith("TOTAL ENDOSO"))break;
          filasTitulosDeclaradas++;
          agregarTitulo(fila[ixT],fila[ixF],fila[ixV],ixO>=0?fila[ixO]:"");
        }
        if(titulos.length)break;
      }
      if(!seccionEncontrada||!titulos.length){
        // Último respaldo: CONTROL FINAL usa VALOR ORIGINAL, no APLICADO.
        const ix=rows.findIndex(row=>normalizarEtiqueta(row?.[0]).includes("TITULOS / TDJ")&&normalizarEtiqueta(row?.[0]).includes("CONTROL FINAL"));
        if(ix>=0){
          for(let k=ix+2;k<rows.length;k++){
            const f=rows[k]||[];
            if(!f[1]||!f[2])break;
            agregarTitulo(f[1],f[2],f[3],f[4]);
          }
        }
      }
      // Los TDJ son opcionales. Un inventario reconocido y vacío no debe
      // cancelar los vencimientos y pagos de la obligación. Si hay filas de
      // títulos sin reconocer, se conserva la protección contra su pérdida.
      if(!titulos.length&&(!seccionEncontrada||filasTitulosDeclaradas>0))throw new Error("No se reconocieron títulos en el Excel TDJ. Se cancela la importación para evitar perderlos.");
      // En DIAN todos los TDJ registrados ingresan sin duplicar registros.
      // La tasa/beneficio proviene exclusivamente de la obligación 1.
      const ixRecuperacion=rows.findIndex(r=>normExcel(r?.[0])==="DATOS OBLIGACION"&&normExcel(r?.[1])==="CONCEPTO");
      const cabRec=ixRecuperacion>=0?(rows[ixRecuperacion]||[]).map(normExcel):[];
      const datRec=ixRecuperacion>=0?(rows[ixRecuperacion+1]||[]):[];
      const ixTasa=cabRec.findIndex(x=>x==="TIPO DE TASA"||x==="TIPO TASA");
      const tasaPrimeraObligacion=upper(ixTasa>=0?datRec[ixTasa]||"TASA DIAN":"TASA DIAN");
      const ixBenef=cabRec.findIndex(x=>x==="BENEFICIO TRIBUTARIO");
      if(ixBenef>=0&&$("beneficioTributario"))$("beneficioTributario").value=upper(datRec[ixBenef]||"NINGUNO");
      // Tasas por título: el exportador TDJ las almacena POR OBLIGACIÓN.
      // Solo importamos la columna OBLIGACIÓN=1, aunque haya registros para
      // las obligaciones 2, 3...; cada título conserva su tasa de la primera.
      const tasaPorTituloPrimera=new Map();
      const idxTasas=rows.findIndex(r=>normExcel(r?.[0])==="REGISTRO"&&normExcel(r?.[3])==="OBLIGACION"&&normExcel(r?.[5])==="TIPO");
      if(idxTasas>=0){
        for(let j=idxTasas+1;j<rows.length;j++){
          const row=rows[j]||[];
          if(normExcel(row[0])!=="TASA TDJ")break;
          if(Number(row[3])!==1)continue;
          const n=String(row[2]??"").replace(/\D/g,"");
          if(n)tasaPorTituloPrimera.set(n,upper(row[5]||tasaPrimeraObligacion));
        }
      }
      for(const t of titulos)t.tipo=tasaPorTituloPrimera.get(t.tdj)||tasaPrimeraObligacion;
      for(const t of titulos)pagosImport.push({id:crypto.randomUUID(),tdj:t.tdj,recibo:"",fecha:t.fecha,valor:truncarValorEntero(t.valor),tipo:t.tipo||"TASA DIAN",observacion:t.observacion||""});
      if(get("TIPO DE LIQUIDACIÓN")&&$("tipoLiquidacion"))$("tipoLiquidacion").value=upper(get("TIPO DE LIQUIDACIÓN")).includes("OFICIAL")?"OFICIAL":"PRIVADA";
      if(venc.length||motor.esSoloSancion({tieneSancion:$("tieneSancion").value,valorSancion:numeroDesdeTexto(textoValorConfirmado($("valorSancion"))),fechaSancion:$("fechaSancion").value}))obligacionVencimientos=venc;
      pagos=pagosImport;
      renderMetadatosConcepto();renderVencimientos();renderPagos();habilitarSancion();actualizarCamposTipoLiquidacion();renderCalendario();renderBeneficio();
      actualizarEstadoIndicador("listo",`Excel TDJ importado en Liquidador normal · 1 obligación · ${titulos.length} título(s) convertido(s) en pago(s) · ${pagosImport.length} pago(s) total(es)`);
      alert(`Excel TDJ importado correctamente.\n\nObligaciones cargadas: 1 (primera obligación)\nVencimientos: ${venc.length}\nTítulos / TDJ convertidos en pagos: ${titulos.length}\nPagos normales: ${pagosImport.length-titulos.length}\nPagos totales: ${pagosImport.length}\n\nLa liquidación NO se ejecutó.`);
      return;
    }

    if(!get("NIT")&&!get("RAZÓN SOCIAL"))throw new Error("El archivo no parece ser un Excel exportado por el Liquidador de Obligaciones DIAN ni por el módulo de Títulos / TDJ.");

    // Fuente canónica de los datos de la obligación: misma estructura que TDJ.
    // Esto evita depender de posiciones del encabezado general y permite que
    // Liquidador → Excel → Liquidador y Liquidador → Excel → TDJ sean 1:1.
    let datosCanonicos=null;
    const marcaObl=rows.findIndex(r=>/^OBLIGACION\s+\d+\s*-?\s*LIQUIDACION NORMAL/.test(normExcel((r||[]).filter(Boolean).join(" "))));
    if(marcaObl>=0){
      const finObl=rows.findIndex((r,i)=>i>marcaObl&&/^OBLIGACION\s+\d+\s*-?\s*LIQUIDACION NORMAL/.test(normExcel((r||[]).filter(Boolean).join(" "))));
      const seg=rows.slice(marcaObl+1,finObl>marcaObl?finObl:rows.length);
      const info=seg.findIndex(r=>normExcel(r?.[0])==="CONCEPTO");
      if(info>=0){
        const h=(seg[info]||[]).map(normExcel),v=seg[info+1]||[];
        const ix=(...names)=>h.findIndex(x=>names.map(normExcel).includes(x));
        datosCanonicos={
          concepto: ix("CONCEPTO")>=0?v[ix("CONCEPTO")]:"",
          anio: ix("AÑO","ANO","AÑO GRAVABLE","ANO GRAVABLE")>=0?v[ix("AÑO","ANO","AÑO GRAVABLE","ANO GRAVABLE")]:"",
          periodo: ix("PERÍODO","PERIODO","PERÍODO / CUOTA","PERIODO / CUOTA")>=0?v[ix("PERÍODO","PERIODO","PERÍODO / CUOTA","PERIODO / CUOTA")]:"",
          tieneSancion: ix("SANCIÓN","SANCION","TIENE SANCIÓN","TIENE SANCION")>=0?v[ix("SANCIÓN","SANCION","TIENE SANCIÓN","TIENE SANCION")]:"",
          valorSancion: ix("VALOR SANCIÓN","VALOR SANCION")>=0?v[ix("VALOR SANCIÓN","VALOR SANCION")]:"",
          fechaSancion: ix("FECHA SANCIÓN","FECHA SANCION")>=0?v[ix("FECHA SANCIÓN","FECHA SANCION")]:"",
          beneficioTributario: ix("BENEFICIO TRIBUTARIO")>=0?v[ix("BENEFICIO TRIBUTARIO")]:""
        };
      }
    }
    if(get("NIT"))$("nit").value=String(get("NIT")).replace(/\D/g,"");
    if(get("RAZÓN SOCIAL"))$("razonSocial").value=upper(get("RAZÓN SOCIAL"));
    const anioImport=datosCanonicos?.anio||get("AÑO GRAVABLE");
    const conceptoImport=datosCanonicos?.concepto||get("CONCEPTO");
    const periodoImport=datosCanonicos?.periodo??get("PERÍODO");
    if(anioImport)$("anio").value=String(anioImport).replace(/\D/g,"");
    if(conceptoImport)$("concepto").value=upper(conceptoImport);
    if(periodoImport!==""&&periodoImport!=null)$("periodo").value=String(periodoImport);
    if(get("TIPO DE LIQUIDACIÓN"))$("tipoLiquidacion").value=upper(get("TIPO DE LIQUIDACIÓN")).includes("OFICIAL")?"OFICIAL":"PRIVADA";
    if(get("FECHA VENCIMIENTO PARA DECLARAR"))establecerFechaCampoExcel("fechaVencimientoDeclarar",get("FECHA VENCIMIENTO PARA DECLARAR"));
    const tieneSancionImport=datosCanonicos?.tieneSancion||get("TIENE SANCIÓN");
    const valorSancionImport=datosCanonicos?.valorSancion??get("VALOR SANCIÓN");
    if(tieneSancionImport)$("tieneSancion").value=upper(tieneSancionImport).startsWith("SI")?"SI":"NO";
    if(valorSancionImport!==""&&valorSancionImport!=null)ponerValorSancionImportado(dinero(truncarValorEntero(numExcel(valorSancionImport))));
    if(get("FECHA DE PRESENTACIÓN"))establecerFechaCampoExcel("fechaSancion",get("FECHA DE PRESENTACIÓN"));
    if(datosCanonicos?.fechaSancion)establecerFechaCampoExcel("fechaSancion",datosCanonicos.fechaSancion);
    else if(get("FECHA SANCIÓN"))establecerFechaCampoExcel("fechaSancion",get("FECHA SANCIÓN"));
    if(get("FECHA AUTO ADMISORIO"))establecerFechaCampoExcel("fechaAutoAdmisorio",get("FECHA AUTO ADMISORIO"));
    if(get("FECHA PROVIDENCIA DEFINITIVA"))establecerFechaCampoExcel("fechaProvidenciaDefinitiva",get("FECHA PROVIDENCIA DEFINITIVA"));
    const beneficioTributarioImport=datosCanonicos?.beneficioTributario||get("BENEFICIO TRIBUTARIO");
    if(beneficioTributarioImport&&$("beneficioTributario"))$("beneficioTributario").value=upper(beneficioTributarioImport);
    const vh=buscarHeaderFlexibleNormal(rows,[
      ["FECHA VENCIMIENTO","VENCIMIENTO","FECHA DE VENCIMIENTO"],
      ["IMPUESTO DECLARADO","IMPORTE / IMPUESTO","IMPUESTO","VALOR IMPUESTO","VALOR DECLARADO"],
      ["PERÍODO","PERIODO","PERIODO / CUOTA","CUOTA","Nº","NO","N","NÚMERO","NUMERO"]
    ]);
    const venc=leerVencimientosFlexNormal(rows,vh);
    const ph=buscarHeaderFlexibleNormal(rows,[
      ["FECHA PAGO / CORTE","FECHA PAGO","FECHA DE PAGO","FECHA"],
      ["VALOR PAGO","VALOR","VALOR DEL PAGO","IMPORTE","VALOR PAGADO"]
    ]);
    const pagosImport=leerPagosFlexNormal(rows,ph);
    if(venc.length||motor.esSoloSancion({tieneSancion:$("tieneSancion").value,valorSancion:numeroDesdeTexto(textoValorConfirmado($("valorSancion"))),fechaSancion:$("fechaSancion").value}))obligacionVencimientos=venc;
    pagos=pagosImport;
    renderMetadatosConcepto();renderVencimientos();renderPagos();habilitarSancion();actualizarCamposTipoLiquidacion();renderCalendario();renderBeneficio();
    actualizarEstadoIndicador("listo",`Excel importado correctamente · ${venc.length} vencimiento(s) · ${pagosImport.filter(x=>x.valor>0).length} pago(s)`);
    alert(`Excel importado correctamente.\n\nVencimientos: ${venc.length}\nPagos: ${pagosImport.filter(x=>x.valor>0).length}\n\nLa liquidación NO se ejecutó. Puede revisar/modificar los datos y luego calcular.`);
  }catch(e){console.error("IMPORTACIÓN EXCEL NORMAL",e);alert(`No fue posible importar el Excel. ${e.message||"Formato no reconocido."}`);}});input.click();
}

function configurarBase(){
  habilitarOperacionesValor($("valorSancion"));
  document.querySelector('[data-tab="pagos"]')?.addEventListener("click",()=>{sincronizarPagosDesdeDOM();renderPagos();});
  ["razonSocial"].forEach(id=>$(id).addEventListener("input",e=>{const pos=e.target.selectionStart;e.target.value=e.target.value.toUpperCase();try{e.target.setSelectionRange(pos,pos)}catch{}}));
  $("nit").addEventListener("input",e=>{e.target.value=e.target.value.replace(/\D/g,"");renderCalendario();});
  $("anio").addEventListener("input",e=>{e.target.value=e.target.value.replace(/\D/g,"");habilitarSancion();renderCalendario();});
  $("concepto").addEventListener("change",()=>{renderMetadatosConcepto();renderVencimientos();renderCalendario();});
  $("periodo").addEventListener("change",renderCalendario);
  $("tipoLiquidacion").addEventListener("change",()=>{seleccionarMotorPorTipo();actualizarCamposTipoLiquidacion();});
  $("tieneSancion").addEventListener("change",()=>{estadoSancionUI.tiene=$("tieneSancion").value;habilitarSancion();});
  $("valorSancion").addEventListener("input",()=>{estadoSancionUI.valor=$("valorSancion").value;});
  $("valorSancion").addEventListener("blur",()=>{dineroCampo("valorSancion");capturarSancionUI();});
  $("fechaSancion").addEventListener("blur",()=>{fechaCampo("fechaSancion");capturarSancionUI();});
  sincronizarFechaDual("fechaSancion","fechaSancionPicker",()=>{});
  sincronizarFechaDual("fechaAutoAdmisorio","fechaAutoAdmisorioPicker",()=>{});
  sincronizarFechaDual("fechaProvidenciaDefinitiva","fechaProvidenciaDefinitivaPicker",()=>{});
  actualizarCamposTipoLiquidacion();
  document.querySelectorAll(".btn-calcular-normal").forEach(b=>b.addEventListener("click",calcular));
  document.querySelectorAll(".btn-limpiar-normal").forEach(b=>b.addEventListener("click",()=>{const pane=b.closest(".tab-pane")?.dataset.pane;if(pane==="datos")void limpiarDatosPestanaNormal();else if(pane==="pagos")void limpiarPagosPestanaNormal();else void limpiar();}));
  $("btnAgregarPago").addEventListener("click",()=>agregarPago());
  $("btnAgregarCuota")?.addEventListener("click",agregarCuota);
  $("btnCalcularVencimiento").addEventListener("click",renderCalendario);
  document.querySelectorAll(".btn-exportar-excel").forEach(b=>b.addEventListener("click",exportarExcel));
  document.querySelectorAll(".btn-importar-excel").forEach(b=>b.addEventListener("click",importarExcelNormal));
  document.querySelectorAll(".btn-exportar-pdf").forEach(b=>b.addEventListener("click",exportarPdf));
  $("btnGuardarTasa").addEventListener("click",guardarTasaManual);
  $("btnGuardarIPC")?.addEventListener("click",guardarIPCManual);
  $("btnActualizarTasaDian").addEventListener("click",actualizarDesdeDIAN);
  $("btnIniciarAdmin")?.addEventListener("click",iniciarSesionAdmin);
  $("btnCerrarAdmin")?.addEventListener("click",cerrarSesionAdmin);
  // Evita que un pegado incorpore varias veces el mismo bloque de pagos.
  // Se normaliza únicamente el texto PEGADO, no los datos escritos manualmente.
  // Identificamos filas completas por recibo/TDJ + fecha + valor; preservamos el
  // primer encabezado y todas las filas diferentes en su orden original.
  // Captura única del portapapeles, antes de los manejadores por campo.
  // Nunca genera pagos: solo muestra una copia literal del último pegado.
  if(!window.__dianPegadoPagosUnico243){
    window.__dianPegadoPagosUnico243=true;
    window.addEventListener("paste",e=>{
      if(e.target?.id!=="pegarDatos")return;
      const texto=e.clipboardData?.getData("text/plain");
      if(typeof texto!=="string")return;
      e.preventDefault();e.stopImmediatePropagation();e.stopPropagation();
      const campo=e.target;campo.value=texto;
      campo.setSelectionRange?.(texto.length,texto.length);
    },true);
  }
  $("pegarDatos")?.addEventListener("paste",e=>{
    const texto=e.clipboardData?.getData("text/plain");
    if(!texto)return;
    const filas=texto.replace(/\r/g,"").split("\n");
    const vistas=new Set();
    let cabeceraVista=false, omitidas=0;
    const normalizadas=[];
    for(const fila of filas){
      const limpia=fila.trim();
      if(!limpia){normalizadas.push(fila);continue;}
      if(/^RECIBO\s+FECHA\s+VALOR\s*$/i.test(limpia)){
        if(cabeceraVista){omitidas++;continue;}
        cabeceraVista=true;normalizadas.push(fila);continue;
      }
      const match=limpia.match(/^(4\d{12,})\s+(\d{4}[-/]\d{2}[-/]\d{2}|\d{2}[-/]\d{2}[-/]\d{4})\s+\$?\s*([\d.,]+)\s*$/);
      if(match){
        const clave=match[1]+"|"+match[2]+"|"+match[3].replace(/[^\d]/g,"");
        if(vistas.has(clave)){omitidas++;continue;}
        vistas.add(clave);
      }
      normalizadas.push(fila);
    }
    if(!omitidas)return;
    e.preventDefault();
    const campo=e.currentTarget;
    const inicio=campo.selectionStart,fin=campo.selectionEnd;
    const insercion=normalizadas.join("\n");
    campo.setRangeText(insercion,inicio,fin,"end");
    campo.dispatchEvent(new Event("input",{bubbles:true}));
  });
  $("btnProcesarPegado").addEventListener("click",()=>{try{aplicarImportacionPagosSolo(importarDatosInteligente($("pegarDatos").value));$("pegarDatos").value="";}catch(e){alert(e.message);}});
  $("btnImportar").addEventListener("click",()=>$("archivoImportacion").click());
  $("archivoImportacion").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{aplicarImportacionPagosSolo(importarDatosInteligente(await f.text()));}catch(err){alert(err.message);}e.target.value="";});

  $("btnProcesarDatosObligacion").addEventListener("click",()=>{
    try{

      const obj=importarDatosObligacionInteligente($("pegarDatosObligacion").value);
      aplicarImportacionObligacion(obj);
      $("pegarDatosObligacion").value="";
    }catch(e){alert(e.message||"No pude reconocer los datos de la obligación.");}
  });

}

if(typeof window!=="undefined"){
  // Mantener el estado de sesión cuando Supabase renueva/refresca la sesión.
  // No hay credenciales privadas en el navegador.
}

window.addEventListener("DOMContentLoaded",async()=>{
  try{
    configurarBase();
    await cargarDatos();
    renderMetadatosConcepto();renderVencimientos();renderPagos();habilitarSancion();renderCalendario();renderBeneficio();renderTasasPersonalizadas();renderIPC();mensajeActualizacionesPendientes();
  }catch(e){
    console.error(e);
    $("estadoSistema").className="indicador-parametros error";
    $("estadoSistema").title="Error cargando parámetros";
    $("estadoSistema").setAttribute("aria-label","Error cargando parámetros");
    alert("No se pudieron cargar los parámetros históricos. Verifique que el proyecto se esté ejecutando mediante un servidor local.");
  }
});

// BEGIN IMPORTACION WEB PDF 273 — adaptador de campos; motores e importadores previos intactos.
import {prepararImportacion as prepararWebPDF273} from './importacion-web-pdf/modelo.js?v=16.33.316';
let procedenciaWebPDF273=null;
export function contextoImportacionWebPDF273(){
 const meta=procedenciaWebPDF273?.vencimientos===obligacionVencimientos?procedenciaWebPDF273:{};
 return {nit:$("nit").value.replace(/\D/g,''),razonSocial:$("razonSocial").value,concepto:$("concepto").value,anio:$("anio").value,periodo:$("periodo").value,
  tieneSancion:$("tieneSancion").value,valorSancion:numeroDesdeTexto(textoValorConfirmado($("valorSancion"))),fechaSancion:fechaISO($("fechaSancion").value)||'',
  vencimientos:structuredClone(obligacionVencimientos),pagos:structuredClone(pagos),numeroObligacion:meta.numeroObligacion||'',sancionFuente:meta.sancionFuente||null};
}
export function aplicarImportacionWebPDF273(fuente){
 if(!motor||!calendarioMotor)throw Error('Espere a que termine la carga de parámetros antes de importar.');
 const {datos:d,resumen}=prepararWebPDF273(contextoImportacionWebPDF273(),fuente);
 if(![...$("concepto").options].some(o=>o.value===d.concepto))throw Error('Este impuesto no está disponible en el liquidador.');
 ['nit','razonSocial','concepto','anio','periodo','tieneSancion'].forEach(k=>$(k).value=String(d[k]??''));
 ponerValorSancionImportado(d.valorSancion?dinero(d.valorSancion):'');
 $("fechaSancion").value=fechaVisible(d.fechaSancion||'');$("fechaSancionPicker").value=d.fechaSancion||'';
 obligacionVencimientos=d.vencimientos.map((v,i)=>({...v,id:v.id||`WPDF-VTO-${i+1}`,periodo:v.periodo||String(v.numero)}));
 pagos=d.pagos.map((p,i)=>({...p,id:p.id||`WPDF-PAGO-${Date.now()}-${i}`,observacion:p.observacion||'',tdj:p.tdj||''}));
 procedenciaWebPDF273={vencimientos:obligacionVencimientos,numeroObligacion:d.numeroObligacion,sancionFuente:d.sancionFuente};
 ultimaLiquidacion=null;
 renderMetadatosConcepto();renderVencimientos();renderPagos();habilitarSancion();renderCalendario();
 return resumen;
}
// END IMPORTACION WEB PDF 273

export function aplicarRespaldoPDF(fuente,confirmar){
  if(!motor||!calendarioMotor)throw Error('Espere a que termine la carga de parámetros antes de importar.');
  const respaldo=prepararRespaldo(fuente,false);
  const [o]=respaldo.obligaciones;
  if(![...$("concepto").options].some(op=>op.value===o.concepto))throw Error('Este impuesto no está disponible en el liquidador.');
  sincronizarPagosDesdeDOM();
  if(($("nit").value||$("razonSocial").value||obligacionVencimientos.some(v=>v.impuesto)||
      pagos.some(p=>p.fecha||p.valor)||numeroDesdeTexto(textoValorConfirmado($("valorSancion"))))&&!confirmar())return null;

  for(const k of ['nit','razonSocial'])$(k).value=respaldo[k];
  for(const k of ['concepto','anio','periodo','tipoLiquidacion','perfilContribuyente','periodicidadObligacion','tieneSancion','beneficioTributario']){
    if($(k))$(k).value=o[k]||(k==='beneficioTributario'?'NINGUNO':'');
  }
  for(const k of ['fechaSancion','fechaAutoAdmisorio','fechaProvidenciaDefinitiva','fechaActuacionBeneficio','fechaDeclaracionOriginal']){
    if($(k))$(k).value=fechaVisible(o[k]);
    if($(k+'Picker'))$(k+'Picker').value=o[k];
  }
  for(const k of ['obligacionFormalCumplida','aceptaGlosas','informaDian','resolucionReconsideracion']){
    if($(k))$(k).value=o[k]?'SI':'NO';
  }
  ponerValorSancionImportado(o.valorSancion?dinero(o.valorSancion):'');
  obligacionVencimientos=o.vencimientos.map(v=>({...v,id:crypto.randomUUID()}));
  pagos=[...o.pagos,...respaldo.titulos.map(t=>({...t,tipo:t.tiposObligacion[0]||t.tipo||o.tipoTasa||'TASA DIAN'}))]
    .map(p=>({...p,id:crypto.randomUUID(),tipo:p.tipo||'TASA DIAN'}));
  procedenciaWebPDF273={vencimientos:obligacionVencimientos,numeroObligacion:o.numeroObligacion};
  ultimaLiquidacion=null;
  renderMetadatosConcepto();renderVencimientos();renderPagos();habilitarSancion();renderCalendario();renderBeneficio();
  return {obligaciones:1,pagos:o.pagos.filter(p=>p.valor).length,titulos:respaldo.titulos.length,omitidas:respaldo.omitidas};
}
