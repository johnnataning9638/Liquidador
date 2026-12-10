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

export function habilitarOperacionesValor(campo,{entero=false}={}){
  // En móvil se necesita el teclado con símbolos aritméticos.
  campo.inputMode="text";
  campo.title="Puedes escribir una operación (+, -, *, /) y confirmar con Enter o al salir.";
  let anterior=campo.value, mostrarCero=false, edicion=0;
  campo.addEventListener("focus",()=>{anterior=campo.value;});
  campo.addEventListener("input",e=>{
    edicion++;
    mostrarCero=false;
    if(esOperacionValor(campo.value))e.stopImmediatePropagation();
  },true);

  function confirmar(e){
    if(!esOperacionValor(campo.value))return false;
    let normalizado,error;
    try{normalizado=calcularOperacionValor(campo.value,{entero});}
    catch(err){normalizado=anterior;error=err.message;}
    campo.value=normalizado;
    if(e.type!=="change"){
      campo.dispatchEvent(new Event("input",{bubbles:true}));
      campo.dispatchEvent(new Event("change",{bubbles:true}));
    }
    if(error){
      alert("No se pudo calcular la operación. "+error+" Se conservó el valor anterior.");
    }else{
      anterior=normalizado;
      mostrarCero=normalizado==="0";
      // Los eventos existentes conservan sus reglas y su formato; solo
      // mostramos explícitamente el cero calculado, no los vacíos normales.
      const revision=edicion;
      setTimeout(()=>{
        if(revision===edicion&&(campo.value===normalizado||(mostrarCero&&campo.value==="")))campo.value=dinero(Number(normalizado));
      },0);
    }
    return true;
  }
  campo.addEventListener("change",confirmar,true);
  campo.addEventListener("blur",e=>{
    confirmar(e);
    if(mostrarCero)setTimeout(()=>{if(mostrarCero&&!campo.value)campo.value=dinero(0);},0);
  },true);
  campo.addEventListener("keydown",e=>{
    if(e.isComposing||(e.key!=="Enter"&&e.key!=="Tab"))return;
    if(confirmar(e)&&e.key==="Enter"){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);
}
