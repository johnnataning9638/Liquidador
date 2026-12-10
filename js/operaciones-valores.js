import {dinero} from "./utilidades.js?v=16.33.161";

// Es la misma convención de separadores del campo tradicional, pero para
// expresiones solo admitimos operandos numéricos completos y bien formados.
function operandoCOP(texto){
  let s=texto.replace(/^\$\s*/, "");
  if(/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(s))s=s.replace(/\./g,"").replace(",",".");
  else if(/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(s))s=s.replace(/,/g,"");
  else if(/^\d+[,.]\d{3}$/.test(s)&&s.includes(","))s=s.replace(",","");
  else if(/^\d+(?:[.,]\d+)?$/.test(s))s=s.replace(",",".");
  else throw Error("Escribe números completos separados por +, -, * o /.");
  const [entero,decimal=""]=s.split(".");
  return [BigInt(entero+decimal),10n**BigInt(decimal.length)];
}

export function esOperacionValor(valor){
  const texto=valor.trim().replace(/^\$\s*/, "").replace(/^[+-]/,"");
  // Un número o importe con signo (incluida notación científica) sigue
  // entrando por los mismos eventos y validaciones de siempre.
  if(/^\d+(?:\.\d+)?e[+-]?\d+$/i.test(texto))return false;
  return /[+\-−*/×÷]/.test(texto);
}

const sumar=([a,b],[c,d])=>[a*d+c*b,b*d];

export function calcularOperacionValor(valor,{entero=false}={}){
  if(valor.length>180)throw Error("La operación es demasiado larga.");
  const texto=valor.trim().replaceAll("×","*").replaceAll("÷","/").replaceAll("−","-");
  const partes=texto.split(/([+*/-])/).map(s=>s.trim());
  const signo=partes[0]===""&&["+", "-"].includes(partes[1])?partes.splice(0,2)[1]:"+";
  let termino=operandoCOP(partes[0]);
  if(signo==="-")termino[0]=-termino[0];
  let total=[0n,1n];
  for(let i=1;i<partes.length;i+=2){
    const op=partes[i], [c,d]=operandoCOP(partes[i+1]||"");
    const [a,b]=termino;
    if(op==="*")termino=[a*c,b*d];
    else if(op==="/"){
      if(c===0n)throw Error("No se puede dividir por cero.");
      termino=[a*d,b*c];
    }else{
      total=sumar(total,termino);
      termino=[op==="-"?-c:c,d];
    }
  }
  const [n,d]=sumar(total,termino);
  const absoluto=n<0n?-n:n;
  if(absoluto>BigInt(Number.MAX_SAFE_INTEGER)*d)throw Error("El resultado excede el valor permitido.");
  const unidades=absoluto/d;
  const escala=10n**18n;
  // Se conservan los decimales para las cuotas. Los pagos y títulos ya
  // ingresan al liquidador en pesos enteros; se trunca una sola vez al final.
  const fraccion=entero?0n:((absoluto%d)*escala)/d;
  const decimales=fraccion?'.'+String(fraccion).padStart(18,"0"):"";
  return (n<0n&&(unidades||fraccion)?"-":"")+unidades+decimales;
}

// La expresión es estado de interfaz: no se guarda en el motor ni en archivos.
const operaciones=new WeakMap();
const lecturas=new WeakMap();

function guardarOperacion(registro,clave,operacion){
  let campos=operaciones.get(registro);
  if(!campos){campos=new Map();operaciones.set(registro,campos);}
  campos.set(clave,operacion);
}

export function olvidarOperacionValor(registro,clave){
  if(!registro)return;
  if(clave===undefined)operaciones.delete(registro);
  else operaciones.get(registro)?.delete(clave);
}

export function textoValorConfirmado(campo){
  return (campo&&lecturas.get(campo)?.())??campo?.value??"";
}

export function habilitarOperacionesValor(campo,{entero=false,registro=campo,clave=""}={}){
  campo.inputMode="text";
  campo.title="Confirma la operación con Enter o al salir. Vuelve al campo para editarla.";
  let anterior=campo.value, previa, edicion=0, interno=false, directa=false, escrita=false;
  const coincide=(op)=>op&&(campo.value===op.formato||campo.value===op.resultado||
    (campo.value===""&&op.resultado==="0"));
  const formatoCero=()=>{if(operaciones.get(registro)?.get(clave)?.resultado==="0"&&campo.value==="")campo.value=dinero(0);};
  formatoCero();
  lecturas.set(campo,()=>esOperacionValor(campo.value)?anterior:campo.value);
  campo.addEventListener("focus",()=>{
    edicion++;
    const guardada=operaciones.get(registro)?.get(clave);
    previa=coincide(guardada)?guardada:undefined;
    if(guardada&&!previa)olvidarOperacionValor(registro,clave);
    anterior=previa?.formato??campo.value;
    directa=false;
    escrita=false;
    if(previa){
      campo.value=previa.expresion;
      campo.setSelectionRange(campo.value.length,campo.value.length);
    }
  });
  campo.addEventListener("input",e=>{
    if(interno)return;
    edicion++;
    escrita=true;
    directa=!esOperacionValor(campo.value);
    if(!directa)e.stopImmediatePropagation();
  },true);

  function confirmar(e){
    if(interno)return false;
    const expresion=campo.value;
    if(!esOperacionValor(expresion)){
      if(directa&&(e.type!=="keydown"||e.key==="Enter")){
        olvidarOperacionValor(registro,clave);
        previa=undefined;
        directa=false;
        anterior=campo.value;
      }
      return false;
    }
    // Mirar la operación sin modificarla no invalida una liquidación previa.
    if(!escrita&&previa?.expresion===expresion){
      campo.value=anterior;
      if(e.type==="change")e.stopImmediatePropagation();
      return true;
    }
    let resultado, error;
    try{resultado=calcularOperacionValor(expresion,{entero});}
    catch(err){error=err.message;}
    if(error){
      if(previa)guardarOperacion(registro,clave,previa);
      else olvidarOperacionValor(registro,clave);
      campo.value=anterior;
    }else{
      previa={expresion,resultado,formato:dinero(Number(resultado))};
      guardarOperacion(registro,clave,previa);
      campo.value=resultado;
      anterior=previa.formato;
    }
    directa=false;
    const visible=campo.value, revision=edicion, guardada=previa;
    // Se vuelven a emitir los eventos tradicionales, pero solo con el importe.
    // También alcanza a los lectores de tablas instalados en fase de captura.
    if(e.type==="change")e.stopImmediatePropagation();
    interno=true;
    try{
      campo.dispatchEvent(new Event("input",{bubbles:true}));
      campo.dispatchEvent(new Event("change",{bubbles:true}));
    }finally{interno=false;}
    if(error)alert("No se pudo calcular la operación. "+error+" Se conservó el valor anterior.");
    if(guardada)setTimeout(()=>{
      if(revision!==edicion||operaciones.get(registro)?.get(clave)!==guardada)return;
      if(campo.value===visible||(guardada.resultado==="0"&&campo.value===""))campo.value=guardada.formato;
    },0);
    return true;
  }
  campo.addEventListener("change",confirmar,true);
  campo.addEventListener("blur",e=>{
    confirmar(e);
    const revision=edicion;
    setTimeout(()=>{if(revision===edicion)formatoCero();},0);
  },true);
  campo.addEventListener("keydown",e=>{
    if(e.isComposing||(e.key!=="Enter"&&e.key!=="Tab"))return;
    if(confirmar(e)&&e.key==="Enter"){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
}
