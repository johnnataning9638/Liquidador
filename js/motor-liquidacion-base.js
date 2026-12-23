import {beneficioSinCuota, erroresBeneficioSoloSancion, tiposSoloSancion} from "./beneficio-solo-sancion-306.js?v=16.33.311";
import {favorabilidadAutomatica} from "./favorabilidad-2010.js?v=16.33.267";
import {tasaArt48Automatico} from "./ley2155-art48.js?v=16.33.268";
import {TIPO_688_50,IBC_688_POR_MES,esTipo68850,tasaIBC68850} from "./decreto-688-50.js?v=16.33.266";
import {diasEntre,roundMil,fechaISO} from "./utilidades.js?v=16.33.122";
import {ActualizadorSancion} from "./actualizacion-sancion.js?v=16.33.122";

/**
 * Motor histórico y liquidación compatible con Excel V9.5.2.
 *
 * Principios:
 * - Procesa pagos cronológicamente.
 * - Conserva saldos por vencimiento, no un único saldo global.
 * - Calcula/recalcula intereses antes de imputar cada pago.
 * - Para obligaciones posteriores al 26/12/2012 reproduce la lógica de
 *   Excel V9.5.2: saldo de impuesto vigente desde el vencimiento original
 *   hasta la fecha del pago, usando la TIM de la fecha del pago.
 * - Respeta metodología histórica del interés moratorio.
 * - Los beneficios se liquidan según el tipo seleccionado en cada pago;
 *   el motor no decide ni bloquea la elegibilidad jurídica.
 * - Mantiene compatibilidad con la estructura anterior de 2 vencimientos.
 * - La sanción declarada es un saldo definitivo: nunca se incrementa al
 *   pasar de un pago a otro; los beneficios, cuando se seleccionan, se
 *   aplican sobre el saldo vigente sin reconstruir ni aumentar la sanción.
 */
export class MotorLiquidacion{
  constructor({uvt=[],intereses=[],ipc=[],tasasMoratorias=[],beneficios=[],sanciones=[],reglasObligaciones=[],reglasCalculo=null}={}){
    this.uvt=uvt;
    this.intereses=intereses;
    this.tasasMoratorias=tasasMoratorias.length?tasasMoratorias:intereses;
    this.ipc=ipc;
    this.beneficios=beneficios;
    this.sanciones=sanciones;
    this.reglasObligaciones=reglasObligaciones;
    this.reglasCalculo=reglasCalculo||null;
    this.actualizadorSancion=new ActualizadorSancion({ipc:this.ipc});
  }


  reglaObligacion(concepto){
    const c=String(concepto||"").trim().toUpperCase();
    return this.reglasObligaciones.find(r=>String(r.concepto||"").trim().toUpperCase()===c)||null;
  }

  esSoloSancion(datos){
    return String(datos?.tieneSancion||" ").trim().toUpperCase()==="SI"&&Number(datos?.valorSancion||0)>0&&Boolean(fechaISO(datos?.fechaSancion));
  }

  validarObligacion(datos){
    const regla=this.reglaObligacion(datos.concepto);
    const advertencias=[];
    const errores=[];
    // Solo se valida la vigencia; la elegibilidad del contribuyente la decide el funcionario.
    for(const pago of datos.pagos||[]){
      if(esTipo68850(pago.tipo)&&(Number(pago.valor)>0||pago.esConsultaBeneficio276===true)&&tasaIBC68850(fechaISO(pago.fecha))==null){
        errores.push("DECRETO 688 — ART. 1 — 50% INTERÉS CORRIENTE: la fecha del pago debe estar entre 22/05/2020 y 30/11/2020. Se conserva la selección del funcionario; corrija la fecha o cambie el tipo.");
      }
    }
    const anio=Number(datos.anio||0);
    const vencimientos=this.normalizarVencimientos(datos);
    if(!regla){
      advertencias.push("No existe una regla normativa específica registrada para el concepto seleccionado; no se autogeneran vencimientos.");
      return {valida:false,regla:null,errores,advertencias};
    }
    const tipoLiquidacion=String(datos.tipoLiquidacion||"").trim().toUpperCase();
    const tieneSancion=String(datos.tieneSancion||"").trim().toUpperCase()==="SI";
    // El tipo de liquidación solo es requerido cuando existe sanción.
    // Sin sanción, el motor privado es el comportamiento neutral y el tipo
    // no debe bloquear ni alterar la liquidación matemática.
    if(tieneSancion){
      if(!tipoLiquidacion) errores.push("Debe seleccionar el tipo de liquidación: PRIVADA u OFICIAL cuando la obligación tiene sanción.");
      else if(!["PRIVADA","OFICIAL"].includes(tipoLiquidacion)) errores.push("El tipo de liquidación debe ser PRIVADA u OFICIAL.");
    }
    // NIT y demás datos generales de obligación son informativos; no bloquean la liquidación.
    // REAJUSTE 16.17: perfil del contribuyente y periodicidad son datos
    // auxiliares de referencia/calendario, pero NO son campos obligatorios
    // para la liquidación matemática cuando el funcionario ya registra la
    // fecha de vencimiento y el valor de la obligación. Esto evita que un
    // campo retirado de la interfaz bloquee el cálculo.
    // Si estos valores existen en una importación o en datos históricos se
    // conservan, pero nunca condicionan la liquidación.
    if(regla.requiereSemana){
      const semana=Number(datos.semanaGmf||0);
      if(!Number.isInteger(semana)||semana<1||semana>53) advertencias.push("Para GMF se recomienda indicar la semana cuando se requiera el calendario; no bloquea la liquidación.");
    }
    if(regla.requierePesoGramos){
      const peso=Number(datos.pesoPlastico||0);
      if(peso<=0) advertencias.push("Para Productos Plásticos se requiere el peso gravable en gramos para verificar el impuesto; no se presume la base.");
    }
    if(regla.historica) advertencias.push("La obligación seleccionada corresponde a un régimen histórico; debe aplicarse la normativa vigente para el año gravable indicado.");
    if(regla.vencimientos==="NO_AUTOGENERAR"&&vencimientos.length===0&&!this.esSoloSancion(datos)) errores.push("Debe registrar al menos un vencimiento antes de calcular.");
    if(regla.periodicidad?.includes("BIMESTRAL")&&datos.periodo&&Number(datos.periodo)>6) advertencias.push("El período indicado supera seis y no corresponde a una periodicidad bimestral simple.");
    if(regla.periodicidad?.includes("MENSUAL")&&datos.periodo&&Number(datos.periodo)>12) errores.push("El período mensual debe estar entre 1 y 12.");

    // RESTRICCIÓN DE VIGENCIA DE BENEFICIOS — ART. 20 Y 21 D.1474/2025; ART. 3 Y 4 D.0240/2026.
    // La validación se hace con claves amplias y normalizadas para que no dependa
    // de diferencias de tildes, guiones, espacios o del texto OMISO/CORRECCION.
    // Para los artículos 20 D.1474 y 3 D.0240 NO se valida la fecha de
    // sanción/presentación: la vigencia temporal del beneficio se controla
    // exclusivamente por la fecha de cada pago. Para los artículos 21 y 4
    // se conserva la validación existente de fecha de sanción/presentación.
    const ventanasBeneficio=[
      {clave:"ART. 20 DECRETO 1474 DE 2025",desde:"2025-12-30",hasta:"2026-03-31",nombre:"ART. 20 DEL DECRETO 1474 DE 2025"},
      {clave:"ART. 21 DECRETO 1474 DE 2025",desde:"2025-12-30",hasta:"2026-04-30",nombre:"ART. 21 DEL DECRETO 1474 DE 2025"},
      {clave:"ART. 3 DECRETO 0240 DE 2026",desde:"2026-03-12",hasta:"2026-04-30",nombre:"ART. 3 DEL DECRETO 0240 DE 2026"},
      {clave:"ART. 4 DECRETO 0240 DE 2026",desde:"2026-03-12",hasta:"2026-04-30",nombre:"ART. 4 DEL DECRETO 0240 DE 2026"}
    ];
    const normalizarTipoBeneficio=t=>String(t??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toUpperCase().replace(/[–—]/g,"-").replace(/\s+/g," ").trim();
    const tiposBeneficio=[...(datos.pagos||[])].map(p=>normalizarTipoBeneficio(p.tipo));
    const beneficiosSeleccionados=ventanasBeneficio.filter(v=>tiposBeneficio.some(t=>t.includes(v.clave)));
    const fechaSancion=fechaISO(datos.fechaSancion)||"";
    for(const p of datos.pagos||[]) errores.push(...erroresBeneficioSoloSancion(datos,p));
    const permitirBeneficioFueraVigencia=datos.permitirBeneficioFueraVigencia===true;
    for(const v of beneficiosSeleccionados){
      const esArt20o3 = v.clave === "ART. 20 DECRETO 1474 DE 2025"
        || v.clave === "ART. 3 DECRETO 0240 DE 2026";
      if(!esArt20o3){
        if(!fechaSancion){
          const msg=`Para seleccionar ${v.nombre} debe registrar la fecha de sanción/presentación.`;
          (permitirBeneficioFueraVigencia?advertencias:errores).push(msg);
        }else if(fechaSancion<v.desde||fechaSancion>v.hasta){
          const msg=`La fecha de sanción/presentación (${fechaSancion}) está fuera de la vigencia de ${v.nombre}. Vigencia permitida: ${v.desde} a ${v.hasta}.`;
          (permitirBeneficioFueraVigencia?advertencias:errores).push(msg);
        }
      }
      // SIEMPRE se valida cada pago que tenga seleccionado ese beneficio.
      (datos.pagos||[]).forEach((p,i)=>{
        const t=normalizarTipoBeneficio(p.tipo);
        if(!t.includes(v.clave))return;
        const fp=fechaISO(p.fecha)||"";
        if(!fp){
          const msg=`El pago ${i+1}, seleccionado con ${v.nombre}, debe tener fecha de pago.`;
          (permitirBeneficioFueraVigencia?advertencias:errores).push(msg);
        }else if(fp<v.desde||fp>v.hasta){
          const msg=`El pago ${i+1} (${fp}) seleccionado con ${v.nombre} está fuera de la vigencia. Vigencia permitida: ${v.desde} a ${v.hasta}.`;
          (permitirBeneficioFueraVigencia?advertencias:errores).push(msg);
        }
      });
    }
    // SIMPLE: el período y la estructura de vencimientos se controlan con
    // los datos diligenciados por el funcionario. No se exige seleccionar una
    // periodicidad para poder liquidar.
    if(regla.familia==="GMF") advertencias.push("GMF se controla por semanas; el campo período no sustituye la identificación de la semana del hecho generador.");
    if(vencimientos.length===0&&!this.esSoloSancion(datos)) errores.push("No hay vencimientos con fecha e impuesto válidos para liquidar.");
    const fechas=vencimientos.map(v=>v.fecha);
    if(regla.familia==="IMPUESTO_PLASTICOS"){
      const fechaMin=regla.historicaDesde||"2023-01-01";
      if(fechas.length&&fechas.some(f=>f<fechaMin)) advertencias.push("El impuesto a productos plásticos tiene tratamiento normativo desde 2023; revise el año y hecho generador antes de liquidar.");
    }
    for(let i=1;i<fechas.length;i++) if(fechas[i]===fechas[i-1]) advertencias.push("Existen vencimientos con la misma fecha; verifique que correspondan a obligaciones realmente independientes.");
    if(anio&&fechas.some(f=>Number(f.slice(0,4))<1900||Number(f.slice(0,4))>2100)) errores.push("Existe una fecha de vencimiento fuera del rango permitido.");
    return {valida:errores.length===0,regla,errores,advertencias};
  }

  uvtPorAnio(anio){
    return this.uvt.find(x=>Number(x.anio)===Number(anio))||null;
  }

  sancionMinima(anio){
    return Number(this.uvtPorAnio(anio)?.sancionMinima||0);
  }

  filaTasaPorFecha(fecha){
    const iso=fechaISO(fecha);
    if(!iso) return null;
    // IMPORTANTE: Excel V9.5.2 obtiene la tasa con MATCH(fecha, DESDE, 1).
    // Es una búsqueda aproximada sobre la columna DESDE: toma la última
    // fila cuyo DESDE sea menor o igual a la fecha, aun cuando HASTA de esa
    // fila sea anterior (por ejemplo, 31/03/2026 hereda la fila iniciada el
    // 13/03/2026 porque la siguiente fila inicia el 01/04/2026).
    // La implementación anterior exigía estar dentro de DESDE/HASTA y podía
    // dejar pagos intermedios sin tasa, provocando diferencias frente a Excel.
    const candidatos=this.tasasMoratorias
      .map((x,i)=>({x,i,d:String(x.desde||"").slice(0,10)}))
      .filter(o=>o.d&&o.d<=iso)
      .sort((a,b)=>a.d.localeCompare(b.d)||a.i-b.i);
    return candidatos.length?candidatos[candidatos.length-1].x:null;
  }

  tasaPorFecha(fecha,tipo="TASA DIAN"){
    const fila=this.filaTasaPorFecha(fecha);
    if(!fila) return null;
    const wanted=String(tipo||"TASA DIAN").trim().toUpperCase();
    const key=Object.keys(fila.tasas||{}).find(k=>String(k).trim().toUpperCase()===wanted);
    if(!key) return null;
    const value=fila.tasas[key];
    return typeof value==="number"&&Number.isFinite(value)?Math.round(value*10000)/10000:null;
  }

  metodologiaPorFecha(fecha){
    return this.filaTasaPorFecha(fecha)?.metodologia||"INTERES_SIMPLE_DIARIO";
  }

  diasDelAnio(fecha){
    const y=Number(String(fecha).slice(0,4));
    return new Date(y,1,29).getMonth()===1?366:365;
  }

  fechaMasDias(fecha,dias){
    const d=new Date(`${fecha}T00:00:00`);
    d.setDate(d.getDate()+Number(dias||0));
    return d.toISOString().slice(0,10);
  }

  interesSimple(base,tasa,desde,hasta,divisorAnual=null){
    const a=fechaISO(desde),b=fechaISO(hasta);
    if(Number(base)<=0||tasa==null||!a||!b||b<=a)return 0;
    const dias=diasEntre(a,b);
    return roundMil(Number(base)*Number(tasa)/(divisorAnual??this.diasDelAnio(a))*dias);
  }

  /**
   * Calcula interés simple por tramos de tasa, sin utilizar la tasa del día
   * del pago para todo el período. Esta es la corrección clave frente a la
   * implementación anterior y reproduce la lógica histórica de la hoja de
   * cálculo: cada tramo usa la tasa vigente en ese tramo.
   */
  interesSimpleSegmentado(base,desde,hasta,{tipo="TASA DIAN",factor=1,soloMetodologias=null,divisorAnual=null}={}){
    const a=fechaISO(desde),b=fechaISO(hasta);
    if(Number(base)<=0||!a||!b||b<=a)return {valor:0,dias:0,tramos:[]};

    const filas=this.tasasMoratorias.filter(x=>{
      const d=String(x.desde||"").slice(0,10),h=String(x.hasta||"").slice(0,10);
      if(!d||!h||h<a||d>=b)return false;
      return !soloMetodologias||soloMetodologias.includes(x.metodologia);
    });

    const puntos=new Set([a,b]);
    for(const f of filas){
      const d=String(f.desde).slice(0,10),h=String(f.hasta).slice(0,10);
      if(d>a&&d<b)puntos.add(d);
      const siguiente=this.fechaMasDias(h,1);
      if(siguiente>a&&siguiente<b)puntos.add(siguiente);
    }

    const orden=[...puntos].sort();
    let total=0,diasTotal=0;
    const tramos=[];
    for(let i=0;i<orden.length-1;i++){
      const s=orden[i],e=orden[i+1];
      if(e<=s)continue;
      const fila=this.filaTasaPorFecha(s);
      const tasa=fila?.tasas?.[String(tipo).trim()] ?? fila?.tasas?.["TASA DIAN"];
      const metodologia=fila?.metodologia||null;
      if(!fila||typeof tasa!=="number"||!Number.isFinite(tasa)){
        return {valor:null,dias:diasEntre(a,b),tramos,desdeSinTasa:s,hastaSinTasa:e,sinTasa:true};
      }
      if(soloMetodologias&&metodologia&&!soloMetodologias.includes(metodologia)){
        continue;
      }
      const dias=diasEntre(s,e);
      const tasaAplicada=Number(tasa)*Number(factor||1);
      const interes=roundMil(Number(base)*tasaAplicada/(divisorAnual??this.diasDelAnio(s))*dias);
      total+=interes;diasTotal+=dias;
      tramos.push({desde:s,hasta:e,dias,tasa:tasaAplicada,metodologia});
    }
    return {valor:roundMil(total),dias:diasTotal,tramos};
  }

  /**
   * Metodología histórica posterior al 29/07/2006 y hasta 25/12/2012.
   * Se conserva el interés compuesto con tasa efectiva anual segmentada.
   */
  interesCompuestoHistorico(base,desde,hasta,divisorAnual=365){
    const a=fechaISO(desde),b=fechaISO(hasta);
    if(Number(base)<=0||!a||!b||b<=a)return 0;
    const corteInicio="2006-07-29";
    const corteFin="2012-12-26";
    let inicio=a>corteInicio?a:corteInicio;
    let fin=b<corteFin?b:corteFin;
    if(fin<=inicio)return 0;

    let capital=Number(base);
    const filas=this.tasasMoratorias.filter(x=>x.metodologia==="INTERES_COMPUESTO_HISTORICO");
    const puntos=new Set([inicio,fin]);
    for(const f of filas){
      const d=String(f.desde).slice(0,10),h=String(f.hasta).slice(0,10);
      if(h<inicio||d>=fin)continue;
      if(d>inicio&&d<fin)puntos.add(d);
      const siguiente=this.fechaMasDias(h,1);
      if(siguiente>inicio&&siguiente<fin)puntos.add(siguiente);
    }
    const orden=[...puntos].sort();
    let cursor=inicio;
    for(let i=0;i<orden.length-1;i++){
      const s=orden[i],e=orden[i+1];
      if(e<=s)continue;
      const fila=this.filaTasaPorFecha(s);
      const tasa=Number(fila?.tasas?.["TASA DIAN"]);
      if(!fila||fila.metodologia!=="INTERES_COMPUESTO_HISTORICO"||!Number.isFinite(tasa))return null;
      const dias=diasEntre(s,e);
      if(dias>0){ const interesTramo=roundMil(capital*(Math.pow(1+tasa,dias/divisorAnual)-1)); capital+=interesTramo; }
      cursor=e;
    }
    if(cursor<fin)return null;
    return roundMil(capital-Number(base));
  }

  interesHistorico(base,fechaVto,fechaPago,tasaAplicable=null,opciones={}){
    const desde=fechaISO(fechaVto),pago=fechaISO(fechaPago);
    if(Number(base)<=0||!desde||!pago||pago<=desde)return {valor:0,metodologia:null,dias:0,tramos:[]};

    const corte1="2006-07-29", corte2="2012-12-26";
    let total=0,tramos=[];
    const factor=Number(opciones.factor||1);
    const tipo=String(opciones.tipo||"TASA DIAN");
    // Privada histórica: una sola base anual por fecha del pago o corte.
    // Sin opción expresa, los consumidores oficiales conservan su divisor histórico.
    const divisorAnual=opciones.divisorPagoHistorico?this.diasDelAnio(pago):null;

    if(desde<corte1){
      const fin=pago<corte1?pago:corte1;
      if(fin>desde){
        if(tasaAplicable!=null){
          total+=this.interesSimple(base,Number(tasaAplicable)*factor,desde,fin,divisorAnual);
        }else{
          const x=this.interesSimpleSegmentado(base,desde,fin,{tipo,factor,soloMetodologias:["INTERES_SIMPLE_HISTORICO"],divisorAnual});
          if(x.valor==null)return {valor:null,metodologia:"INTERES_SIMPLE_HISTORICO",dias:diasEntre(desde,pago),tramos:x.tramos,sinTasa:true};
          total+=x.valor;tramos.push(...x.tramos);
        }
      }
      if(pago<=corte1)return {valor:roundMil(total),metodologia:"INTERES_SIMPLE_HISTORICO",dias:diasEntre(desde,pago),tramos};
    }

    const inicioComp=desde<corte1?corte1:desde;
    if(inicioComp<corte2 && pago>inicioComp){
      const fin=pago<corte2?pago:corte2;
      const comp=this.interesCompuestoHistorico(base,inicioComp,fin,divisorAnual??365);
      if(comp==null)return {valor:null,metodologia:"INTERES_COMPUESTO_HISTORICO",dias:diasEntre(desde,pago),tramos,sinTasa:true};
      total+=comp;
      if(pago<=corte2)return {valor:roundMil(total),metodologia:"INTERES_COMPUESTO_HISTORICO",dias:diasEntre(desde,pago),tramos};
    }

    const inicioSimple=pago>corte2?(fechaISO(fechaVto)>corte2?fechaISO(fechaVto):corte2):null;
    if(inicioSimple&&pago>inicioSimple){
      if(tasaAplicable!=null){
        total+=this.interesSimple(base,Number(tasaAplicable)*factor,inicioSimple,pago,divisorAnual);
      }else{
        const x=this.interesSimpleSegmentado(base,inicioSimple,pago,{tipo,factor,soloMetodologias:["INTERES_SIMPLE_DIARIO"],divisorAnual});
        if(x.valor==null)return {valor:null,metodologia:"INTERES_SIMPLE_DIARIO",dias:diasEntre(desde,pago),tramos,sinTasa:true};
        total+=x.valor;tramos.push(...x.tramos);
      }
    }
    return {valor:roundMil(total),metodologia:pago>corte2?"MIXTA_HISTORICA":"INTERES_COMPUESTO_HISTORICO",dias:diasEntre(desde,pago),tramos};
  }

  beneficioPorTipo(tipo){
    const t=String(tipo||"").trim().toUpperCase();
    return this.beneficios.find(b=>String(b.nombre||"").trim().toUpperCase()===t || String(b.id||"").trim().toUpperCase()===t)||null;
  }

  /**
   * Determina exclusivamente el tratamiento matemático escogido por quien
   * realiza la liquidación. No verifica si el contribuyente cumple o no los
   * requisitos jurídicos del beneficio: la selección del TIPO en cada pago
   * es la instrucción para liquidar con ese tratamiento.
   *
   * Las tasas especiales se mantienen aun cuando la fecha del pago esté
   * fuera de la ventana legal, porque este formulario permite hacer una
   * liquidación bajo el criterio escogido por el liquidador.
   */
  tasaEspecial(tipo,fechaPago,contexto={}){
    const t=String(tipo||"TASA DIAN").trim().toUpperCase();
    const tim=this.tasaPorFecha(fechaPago,"TASA DIAN");
    const beneficio=this.beneficioPorTipo(t);
    const redondear4=n=>Math.round(Number(n)*10000)/10000;
    const es=needle=>t.includes(needle);
    const automatico=favorabilidadAutomatica(t,fechaPago,contexto);
    if(automatico?.aplicacionAutomatica2010)return {...automatico,factor:1,tasaFija:automatico.tasa,beneficio:null,factorSancion:1,reduceSancion:false};
    const art48=tasaArt48Automatico(t,fechaPago,contexto);
    if(art48?.aplicacionAutomaticaArt48)return {...art48,factor:1,tasaFija:art48.tasa,beneficio:null,factorSancion:1,reduceSancion:false};
    // Decreto 688/2020, art. 1: para pagos normales con TASA DIAN dentro
    // del 22/05 al 30/11/2020 se usa IBC consumo y ordinario certificado,
    // SIN alterar la tabla histórica de TIM. No aplica a fechas de corte sin pago.
    const f688=String(fechaPago||"").slice(0,10);
    const ibc688=IBC_688_POR_MES;
    const periodo688=f688>="2020-05-22"&&f688<="2020-11-30";
    if(esTipo68850(t)){
      const tasa=tasaIBC68850(f688);
      return {tasa,factor:1,tasaFija:tasa,beneficio,
        factorSancion:1,reduceSancion:false,requiereDato:tasa==null,aplicacionManual688:true,
        nota:tasa==null?TIPO_688_50+": fecha fuera de vigencia 22/05/2020–30/11/2020"
          :`${TIPO_688_50} · selección del funcionario · IBC ${ibc688[Number(f688.slice(5,7))].toFixed(2)}% E.A. × 50% = ${(tasa*100).toFixed(3)}% E.A. · pago ${f688}`};
    }
    if(t==="TASA DIAN"&&periodo688){
      const porcentaje=ibc688[Number(f688.slice(5,7))];
      const tasa=porcentaje/100;
      return {tasa,factor:1,tasaFija:tasa,beneficio:null,
        factorSancion:1,reduceSancion:false,aplicacionAutomatica688:true,
        nota:`DECRETO 688 DE 2020 ART. 1 — APLICACIÓN AUTOMÁTICA: IBC consumo y ordinario ${porcentaje.toFixed(2)}% E.A. para pago ${f688}. Tasa TIM original conservada.`};
    }

    if(es("DECRETO 1419") && es("ART. 9")){
      return {tasa:0.045,factor:1,tasaFija:0.045,beneficio,
        factorSancion:0.15,reduceSancion:true,actualizaSancion:true,
        nota:"ART. 9 D1419 seleccionado: interés al 4,500% anual y sanción/actualización al 15%, respetando la sanción mínima"};
    }
    if(es("DECRETO 1419") && es("ART. 10") && es("OMIS")){
      return {tasa:0.045,factor:1,tasaFija:0.045,beneficio,
        factorSancion:1,reduceSancion:false,
        nota:"ART. 10 D1419 (omisa): la sanción ingresada ya debe estar reducida al 15% en la declaración; se conserva y se verifica la sanción mínima"};
    }
    if(es("DECRETO 1419") && es("ART. 10") && es("CORRECC")){
      return {tasa:0,factor:0,tasaFija:0,beneficio,
        factorSancion:1,reduceSancion:false,
        nota:"ART. 10 D1419 (corrección): la sanción ingresada ya debe estar reducida al 15% en la corrección; se conserva y se verifica la sanción mínima. Interés 0%"};
    }

    // Los cuatro tratamientos de los Decretos 1474/2025 y 0240/2026 se
    // aplican por decisión del liquidador, sin validar vigencia o requisitos.
    // Sus tratamientos matemáticos son los mismos que aparecen en las
    // columnas correspondientes de la hoja "Tasa de Interés" del Excel.
    if(es("DECRETO 1474") && es("ART. 20")){
      return {tasa:0.045,factor:1,tasaFija:0.045,beneficio,
        factorSancion:0.15,reduceSancion:true,
        actualizaSancion:true,
        nota:"ART. 20 D1474 seleccionado: interés al 4,500% anual y sanción/actualización reducida al 15%, respetando la sanción mínima"};
    }
    if(es("DECRETO 1474") && es("ART. 21")){
      // OMISO / CORRECCIÓN: la sanción que llega a este motor es la que el
      // contribuyente ya liquidó (y, cuando corresponde, ya redujo) en la
      // declaración. El motor NO puede volver a aplicarle el 15%.
      // El beneficio del Art. 21 sí modifica el tratamiento de intereses:
      // no se liquidan intereses de mora.
      return {tasa:0,factor:0,tasaFija:0,beneficio,
        factorSancion:1,reduceSancion:false,
        nota:"ART. 21 D1474 seleccionado: interés 0%; la sanción declarada no se vuelve a reducir"};
    }
    if(es("DECRETO 0240") && es("ART. 3")){
      return {tasa:0.045,factor:1,tasaFija:0.045,beneficio,
        factorSancion:0.15,reduceSancion:true,
        actualizaSancion:true,
        nota:"ART. 3 D0240 seleccionado: interés al 4,500% anual y sanción/actualización reducida al 15%, respetando la sanción mínima"};
    }
    if(es("DECRETO 0240") && es("ART. 4")){
      // OMISO / CORRECCIÓN: la sanción ya fue liquidada/reducida por el
      // contribuyente en la declaración. Este motor no la vuelve a reducir.
      // El efecto del Art. 4 que corresponde a esta etapa es interés de mora = 0.
      return {tasa:0,factor:0,tasaFija:0,beneficio,
        factorSancion:1,reduceSancion:false,
        nota:"ART. 4 D0240 seleccionado: interés 0%; la sanción declarada no se vuelve a reducir"};
    }

    if(es("LEY 2277") && es("ART. 91")){
      const tasa=tim==null?null:redondear4(Number(tim)*0.5);
      return {tasa,factor:0.5,tasaFija:null,beneficio,
        factorSancion:1,reduceSancion:false,
        nota:"ART. 91 Ley 2277 seleccionado: 50% de la TIM, redondeada a 4 decimales"};
    }
    if(es("LEY 2277") && es("ART. 93")){
      const tasa=tim==null?null:redondear4(Number(tim)*0.4);
      return {tasa,factor:0.4,tasaFija:null,beneficio,
        factorSancion:0.4,reduceSancion:true,
        nota:"ART. 93 Ley 2277 seleccionado: 40% del interés y 40% de la sanción"};
    }
    if(es("LEY 2155") && es("ART. 45")){
      // Art. 45: tabla anualizada al 20% del IBC, dos decimales EXACTOS
      // aportados por el usuario. Se consulta por FECHA DE PAGO, conforme
      // al Oficio DIAN 913636/2021, no por la TIM ni por el IPC.
      const reducidas2021=[3.51,3.48,3.46,3.44,3.44,3.44,3.45,3.44,3.42,3.45,3.49];
      const f=String(fechaPago||"").slice(0,10);
      const mes=Number(f.slice(5,7));
      const valido=/^2021-\d{2}-\d{2}$/.test(f)&&mes>=2&&mes<=12;
      const tasa=valido?reducidas2021[mes-2]/100:null;
      const ibc=valido?Math.round(tasa*50000)/100:null;
      return {tasa,factor:1,tasaFija:tasa,beneficio,
        requiereDato:!valido,ibcOriginal:ibc,reduccionIBC:80,
        factorSancion:0.20,reduceSancion:true,
        nota:valido
          ?`ART. 45 Ley 2155/2021 · IBC de referencia aproximado ${ibc.toFixed(2)}% EA · porcentaje aplicado 20% (reducción 80%) · tasa final ${(tasa*100).toFixed(2)}% EA · pago ${f}`
          :"ART. 45 Ley 2155/2021: falta IBC reducido para la fecha de pago; NO se reemplaza por tasa DIAN"};
    }
    if(es("DECRETO 688 DE 2020")){
      const tasa=tim==null?null:redondear4((Number(tim)+0.02)/1.5);
      return {tasa,factor:1,tasaFija:tasa,beneficio,
        factorSancion:1,reduceSancion:false,
        nota:"Tasa derivada según Excel: ROUND((TIM + 2%) / 1,5; 4)"};
    }
    if(es("ART. 120 LEY 2010")){
      const tasa=tim==null?null:redondear4(((Number(tim)+0.02)/1.5)+0.02);
      return {tasa,factor:1,tasaFija:tasa,beneficio,
        factorSancion:1,reduceSancion:false,
        nota:"Tasa derivada según Excel: ROUND((TIM + 2%) / 1,5 + 2%; 4)"};
    }
    return {tasa:tim,factor:1,tasaFija:null,beneficio:null,reduceSancion:false,factorSancion:1,nota:"TASA DIAN ordinaria"};
  }

  anioSancionParaMinima(datos,esArt20o3=false){
    const fecha=fechaISO(datos?.fechaSancion)||"";
    if(esArt20o3){
      const anio=Number(fecha.slice(0,4));
      return anio||2026;
    }
    const vtos=this.normalizarVencimientos(datos);
    return Number(String(vtos[0]?.fecha||fecha||"").slice(0,4))||Number(datos?.anio||0);
  }

  sancionConBeneficio(sancionActual,datos,especial,{habilitado=true}={}){
    const actual=Math.max(0,Number(sancionActual||0));
    if(!actual || !especial?.reduceSancion || !habilitado)return actual;

    // Para Art. 20 D.1474 y Art. 3 D.0240 la norma reduce la SANCION Y
    // ACTUALIZACION al 15%. La base para la reducción es la sanción ya
    // actualizada a la fecha del pago. Si el 15% resulta inferior a la
    // sanción mínima del año en que fue liquidada, se aplica la mínima.
    const tPagos=(datos?.pagos||[]).map(p=>String(p?.tipo||"").toUpperCase());
    const esArt20o3=tPagos.some(t=>t.includes("ART. 20 DECRETO 1474")||t.includes("ART. 3 DECRETO 0240")||t.includes("DECRETO 1419"));
    const anioMinima=this.anioSancionParaMinima(datos,esArt20o3);
    const minima=Math.max(0,Number(this.sancionMinima(anioMinima)||0));
    const factor=Number(especial.factorSancion||1);
    const reducida=roundMil(actual*factor);
    const conPiso=Math.max(reducida,minima);
    return Math.min(actual,conPiso);
  }

  /**
   * Puente de compatibilidad hacia el módulo independiente de sanciones.
   * No reconstruye la sanción ni aplica sanción mínima sobre un saldo ya
   * determinado.
   */
  sancionActualizada(base,fechaInicio,fechaCorte,origen=""){
    return this.actualizadorSancion.calcular(base,fechaInicio,fechaCorte);
  }

  determinarProporcion(impuesto,intereses,sancion){
    if(impuesto>=intereses&&impuesto>=sancion)return "Impuesto mayor";
    if(intereses>=impuesto&&intereses>=sancion)return "Interés mayor";
    return "Sanción mayor";
  }

  aplicarProporcionalidad(pago,deuda){
    const B=Math.max(0,Number(pago||0));
    const impuesto=Math.max(0,Number(deuda.impuesto||0));
    const intereses=Math.max(0,Number(deuda.intereses||0));
    const sancion=Math.max(0,Number(deuda.sancion||0));
    const total=impuesto+intereses+sancion;
    if(B<=0||total<=0)return {impuesto:0,intereses:0,sancion:0,total:0,excedente:B,porcentaje:0,tipoProporcion:null};
    const aplicado=Math.min(B,total);
    // Reproducción de la lógica de DOS VENCIMIENTOS del Excel V9.5.2:
    // factor = pago/deuda total, expresado en porcentaje y redondeado a 4
    // decimales; los componentes no dominantes se redondean HACIA ARRIBA
    // a miles y el componente dominante absorbe el remanente.
    const porcentaje=Math.min(100,Math.round(aplicado*100/total*10000)/10000);
    let tipoProporcion;
    if(impuesto>intereses){
      tipoProporcion=impuesto>sancion?"Impuesto mayor":"Sanción mayor";
    }else{
      tipoProporcion=intereses>sancion?"Interés mayor":"Sanción mayor";
    }
    const rupMil=n=>Math.ceil((Number(n)||0)/1000)*1000;
    let ai=0,aa=0,as=0;
    // Guardamos también los valores proporcionales SIN redondear. Esto es
    // indispensable para resolver el caso en que dos componentes pequeños
    // son redondeados por separado a $1.000 y, al sumarlos, superan el pago.
    const rawImpuesto=porcentaje/100*impuesto;
    const rawIntereses=porcentaje/100*intereses;
    const rawSancion=porcentaje/100*sancion;

    if(tipoProporcion==="Impuesto mayor") {
      aa=Math.min(intereses,rupMil(rawIntereses));
      as=Math.min(sancion,rupMil(rawSancion));
      ai=Math.max(0,aplicado-aa-as);
      ai=Math.min(ai,impuesto);
    }else if(tipoProporcion==="Interés mayor") {
      ai=Math.min(impuesto,rupMil(rawImpuesto));
      as=Math.min(sancion,rupMil(rawSancion));
      aa=Math.max(0,aplicado-ai-as);
      aa=Math.min(aa,intereses);
    }else {
      ai=Math.min(impuesto,rupMil(rawImpuesto));
      aa=Math.min(intereses,rupMil(rawIntereses));
      as=Math.max(0,aplicado-ai-aa);
      as=Math.min(as,sancion);
    }

    // AJUSTE CRÍTICO DE SEGURIDAD:
    // El pago es un límite absoluto. El redondeo hacia arriba de varios
    // componentes NO puede generar una aplicación superior al dinero pagado.
    // Si ocurre un exceso por redondeo, se reduce primero el componente no
    // dominante con menor valor proporcional real. Así, por ejemplo, un pago
    // de $1.001 con interés proporcional de $51 y sanción proporcional de
    // $300 puede quedar $1 en intereses + $1.000 en sanción, nunca $2.000.
    let suma=ai+aa+as;
    if(suma>aplicado){
      const componentes=[
        {key:"impuesto",raw:rawImpuesto,get:()=>ai,set:v=>{ai=v}},
        {key:"intereses",raw:rawIntereses,get:()=>aa,set:v=>{aa=v}},
        {key:"sancion",raw:rawSancion,get:()=>as,set:v=>{as=v}}
      ];
      const noDominantes=componentes
        .filter(c=>c.key!==({"Impuesto mayor":"impuesto","Interés mayor":"intereses","Sanción mayor":"sancion"}[tipoProporcion]))
        .sort((a,b)=>a.raw-b.raw);
      let exceso=suma-aplicado;
      for(const c of noDominantes){
        if(exceso<=0)break;
        const actual=c.get();
        const reducir=Math.min(actual,exceso);
        c.set(actual-reducir);
        exceso-=reducir;
      }
      // Respaldo final: por ninguna circunstancia se puede superar el pago,
      // incluso si todos los componentes anteriores agotaran sus saldos.
      if(exceso>0){
        const todos=[...componentes].sort((a,b)=>b.get()-a.get());
        for(const c of todos){
          if(exceso<=0)break;
          const actual=c.get();
          const reducir=Math.min(actual,exceso);
          c.set(actual-reducir);
          exceso-=reducir;
        }
      }
      suma=ai+aa+as;
    }

    // Ajuste de seguridad si los topes de los componentes produjeron una
    // diferencia por redondeo. Nunca se asigna más de lo adeudado.
    let faltante=aplicado-suma;
    if(faltante>0){
      const orden=tipoProporcion==="Impuesto mayor"?["impuesto","intereses","sancion"]:
                  tipoProporcion==="Interés mayor"?["intereses","impuesto","sancion"]:
                  ["sancion","impuesto","intereses"];
      for(const k of orden){
        const limite={impuesto,intereses,sancion}[k];
        const actual={impuesto:ai,intereses:aa,sancion:as}[k];
        const add=Math.min(faltante,Math.max(0,limite-actual));
        if(k==="impuesto")ai+=add; else if(k==="intereses")aa+=add; else as+=add;
        faltante-=add;
        if(faltante<=0)break;
      }
      suma=ai+aa+as;
    }

    // Invariante absoluto: el total aplicado jamás puede superar el pago.
    // Si una combinación de redondeos llegara a violarlo, el total se recorta
    // al pago y el excedente se calcula sobre ese total real.
    suma=Math.min(suma,aplicado);
    return {impuesto:Math.round(ai),intereses:Math.round(aa),sancion:Math.round(as),total:Math.round(suma),excedente:Math.max(0,B-suma),porcentaje,tipoProporcion};
  }

  normalizarVencimientos(datos){
    const soloSancion=String(datos.tieneSancion||" ").trim().toUpperCase()==="SI"&&Number(datos.valorSancion||0)>0;
    if(Array.isArray(datos.vencimientos)&&datos.vencimientos.length){
      return datos.vencimientos.map((v,i)=>({
        id:v.id||`VTO-${i+1}`,
        fecha:fechaISO(v.fecha||v.fechaVto),
        impuesto:Math.max(0,Number(v.impuesto??v.valor??0)),
        concepto:v.concepto||datos.concepto||"",
        periodo:v.periodo||datos.periodo||""
      })).filter(v=>v.fecha&&(v.impuesto>0||soloSancion)).sort((a,b)=>a.fecha.localeCompare(b.fecha));
    }
    return [
      {id:"VTO-1",fecha:fechaISO(datos.fechaVto1),impuesto:Math.max(0,Number(datos.impuestoVto1||0)),concepto:datos.concepto||"",periodo:datos.periodo||""},
      {id:"VTO-2",fecha:fechaISO(datos.fechaVto2),impuesto:Math.max(0,Number(datos.impuestoVto2||0)),concepto:datos.concepto||"",periodo:datos.periodo||""}
    ].filter(v=>v.fecha&&(v.impuesto>0||soloSancion)).sort((a,b)=>a.fecha.localeCompare(b.fecha));
  }

  verificarImpuestoPlastico(datos){
    if(String(datos.concepto||"").trim().toUpperCase()!=="PRODUCTOS PLASTICOS") return null;
    const peso=Number(datos.pesoPlastico||0);
    const anio=Number(datos.anio||0);
    const uvt=this.uvtPorAnio(anio);
    if(peso<=0||!uvt) return {disponible:false,peso,uvt:null,valor:null,nota:"No es posible verificar la base sin peso en gramos y UVT del año."};
    const tarifa=0.00005;
    const valor=peso*Number(uvt.valor||0)*tarifa;
    return {disponible:true,peso,uvt:Number(uvt.valor),tarifa,valor,nota:"Verificación matemática de referencia; revisar exclusiones y hecho generador."};
  }

  /** Fase 9: expone la determinación matemática sin alterar la liquidación moratoria. */
  determinarImpuesto(datos, calculador){
    if(!calculador||typeof calculador.calcular!=="function") return {disponible:false,concepto:datos?.concepto||"",errores:["No está disponible el módulo de determinación matemática de impuestos."],advertencias:[]};
    return calculador.calcular(datos);
  }

  /**
   * Reproduce la lógica observada en el libro Excel V9.5.2 para obligaciones
   * posteriores al 26/12/2012: en cada pago se vuelve a liquidar el interés
   * sobre el saldo de impuesto vigente de cada vencimiento, desde su
   * vencimiento original hasta la fecha del pago, utilizando la TIM vigente
   * en la fecha del pago. No se suma nuevamente el interés residual anterior;
   * este queda sustituido por la nueva liquidación sobre el capital pendiente.
   *
   * Ejemplo del Excel actualizado suministrado:
   * $7.677.000 × 27,66% × 260/365 = $1.512.600,36 → $1.513.000.
   */
  interesExcelPost2012(base,fechaVto,fechaPago,{tipo="TASA DIAN",factor=1,tasaFija=null}={}){
    const a=fechaISO(fechaVto),b=fechaISO(fechaPago);
    if(Number(base)<=0||!a||!b||b<=a)return {valor:0,dias:0,tasa:null,metodologia:"INTERES_SIMPLE_DIARIO_EXCEL"};
    const tasa=tasaFija!=null?Number(tasaFija):this.tasaPorFecha(b,tipo);
    if(!Number.isFinite(tasa)) return {valor:null,dias:diasEntre(a,b),tasa:null,metodologia:"INTERES_SIMPLE_DIARIO_EXCEL",sinTasa:true};
    const tasaAplicada=tasa*Number(factor||1);
    const dias=diasEntre(a,b);
    const valor=roundMil(Number(base)*tasaAplicada/this.diasDelAnio(b)*dias);
    return {valor,dias,tasa:tasaAplicada,metodologia:"INTERES_SIMPLE_DIARIO_EXCEL",tramos:[{desde:a,hasta:b,dias,tasa:tasaAplicada,metodologia:"INTERES_SIMPLE_DIARIO_EXCEL"}]};
  }

  interesParaPago(base,fechaVto,fechaPago,{tipo="TASA DIAN",factor=1,tasaFija=null,divisorPagoHistorico=false}={}){
    const vto=fechaISO(fechaVto),pago=fechaISO(fechaPago);
    if(!vto||!pago||pago<=vto||Number(base)<=0)return {valor:0,dias:0,metodologia:null,tramos:[]};
    // La hoja Excel V9.5.2 usa esta lógica para el período posterior al
    // 26/12/2012: tasa de la fecha de pago aplicada a todos los días de mora.
    if(vto>="2012-12-26") return this.interesExcelPost2012(base,vto,pago,{tipo,factor,tasaFija});
    // Para obligaciones históricas anteriores al corte se conserva el motor
    // histórico compuesto/simple ya investigado, pero partiendo siempre del
    // vencimiento original de la obligación.
    const tasaAplicable=tasaFija!=null?Number(tasaFija):null;
    return this.interesHistorico(base,vto,pago,tasaAplicable,{factor,tipo,divisorPagoHistorico});
  }

  resolverFechaCorte(datos){
    const filas=datos.pagos||[];
    const hayCorte=filas.some(p=>fechaISO(p?.fecha)&&Number(p?.valor||0)===0);
    if(!hayCorte)return fechaISO(datos.fechaCorte)||null;
    return [fechaISO(datos.fechaCorte),...filas.map(p=>fechaISO(p?.fecha))].filter(Boolean).sort().at(-1)||null;
  }

  calcular(datos){
    const validacion=this.validarObligacion(datos);
    if(validacion.errores.length) throw new Error(validacion.errores.join(" "));

    const vencimientos=this.normalizarVencimientos(datos);
    const fechaCorte=this.resolverFechaCorte(datos);
    const divisorPagoHistorico=String(datos.tipoLiquidacion||"").trim().toUpperCase()==="PRIVADA";
    const pagos=[...(datos.pagos||[])]
      .map((p,i)=>({...p,fecha:fechaISO(p.fecha),valor:Number(p.valor||0),ordenOriginal:i}))
      .filter(p=>p.fecha&&(p.valor>0||(datos._sinProyecciones276&&p.esConsultaBeneficio276===true))&&(fechaCorte?! (p.fecha>fechaCorte):true))
      .sort((a,b)=>a.fecha.localeCompare(b.fecha)||a.ordenOriginal-b.ordenOriginal);

    /*
     * IMPORTANTE — diferencia que encontramos frente al cálculo anterior:
     *
     * Excel V9.5.2 no reparte un pago contra la deuda TOTAL de todos los
     * vencimientos. Lo procesa por vencimiento, en orden cronológico:
     * 1. calcula la deuda (impuesto + interés + sanción) de VTO-1;
     * 2. aplica allí la proporcionalidad;
     * 3. si sobra dinero, continúa con VTO-2, VTO-3, etc.
     *
     * Esto explica exactamente el caso del soporte:
     *   VTO-1 = $30.000.000 y VTO-2 = $20.000.000.
     * El pago de $25.000.000 no se reparte sobre $50.000.000: primero
     * consume proporcionalmente la deuda de VTO-1.
     */

    const saldosVto=vencimientos.map((v,i)=>({
      ...v,
      numero:Number(v.numero||i+1),
      saldo:Math.max(0,Number(v.impuesto||0))
    }));

    // REGLA DE SANCIÓN: SIMPLE POR ANTICIPOS vs. RÉGIMEN ORDINARIO.
    // La identificación del SIMPLE debe provenir de la regla normativa cargada
    // para el concepto, no de comparar únicamente el texto del campo Concepto.
    // Así se evita perder la condición cuando el concepto llega normalizado,
    // importado o representado por su familia normativa.
    // Para anticipos SIMPLE se mantiene la regla definida: 4, 5 o 6 cuotas.
    const cantidadCuotas=saldosVto.length;
    // REGLA OPERATIVA: 4, 5 o 6 cuotas se tratan como RÉGIMEN SIMPLE,
    // sin exigir que el concepto o la familia normativa lo identifiquen como SIMPLE.
    // Con 1, 2 o 3 cuotas se conserva el tratamiento ordinario/tradicional.
    const esSimplePorAnticipos=cantidadCuotas>=4 && cantidadCuotas<=6;

    const sancionBaseOriginal=datos.tieneSancion==="SI"?Number(datos.valorSancion||0):0;
    const fechaSancionReal=fechaISO(datos.fechaSancion)||"";
    const fechaSancion=fechaSancionReal||saldosVto[0]?.fecha||"";
    // FIX: esta bandera se usa también al determinar la sanción mínima inicial.
    // Antes se utilizaba en este alcance sin declararla, provocando en producción
    // el error JavaScript: "esArt20o3 is not defined" y bloqueando toda
    // liquidación privada con sanción.
    const tiposPagoInicial=(datos?.pagos||[]).map(p=>String(p?.tipo||"").toUpperCase());
    const esArt20o3=tiposPagoInicial.some(t=>
      t.includes("ART. 20 DECRETO 1474") ||
      t.includes("ART. 3 DECRETO 0240")
    );
    // LIQUIDACIÓN PRIVADA — REGLA DE SANCIÓN BASE
    // La sanción digitada en la declaración es la sanción base y se conserva
    // exactamente como fue registrada. Ser inferior a la sanción mínima NO
    // activa por sí mismo una actualización ni permite elevarla a la mínima.
    // La sanción mínima solo puede intervenir en los tratamientos que ya tienen
    // una regla normativa específica de reducción/beneficio; no se aplica aquí
    // como piso automático para una liquidación privada ordinaria.
    let saldoSancion=sancionBaseOriginal;
    // En el artículo 10 el valor capturado corresponde a la sanción que ya
    // quedó liquidada en la declaración omitida/corrección. No se vuelve a
    // multiplicar por 15% al pagar. La fecha de presentación determina el año
    // de la sanción mínima que debe respetar ese valor.
    const fechaPresentacion1419=fechaISO(datos.fechaSancion)||"";
    const articulo10Seleccionado=(datos.pagos||[]).some(p=>String(p?.tipo||"").toUpperCase().includes("DECRETO 1419")&&String(p?.tipo||"").toUpperCase().includes("ART. 10"));
    if(saldoSancion>0&&fechaPresentacion1419&&(articulo10Seleccionado||(beneficioSinCuota(datos)&&tiposPagoInicial.some(t=>t.includes("ART. 4 DECRETO 0240"))))){
      const minimaPresentacion=Math.max(0,Number(this.sancionMinima(Number(fechaPresentacion1419.slice(0,4))||Number(datos.anio||0))||0));
      saldoSancion=Math.max(saldoSancion,minimaPresentacion);
    }
    let fechaUltimaActualizacionSancion=fechaSancion;
    let detalleActualizacionSancion=[];
    let advertenciasSancion=[];
    // Años de actualización de sanción ya aplicados. La sanción solo debe
    // actualizarse una vez por cada vigencia anual, aunque existan varios
    // pagos dentro del mismo año.
    const aniosActualizacionSancionAplicados=new Set();

    let saldoIntereses=0;
    let excedenteTotal=0;
    let primerBeneficioDecretoUsado=false;
    const detalle=[];

    const esBeneficioDecreto=tipo=>{
      const t=String(tipo||"").toUpperCase();
      return t.includes("ART. 20 DECRETO 1474")
        ||t.includes("ART. 21 DECRETO 1474")
        ||t.includes("ART. 3 DECRETO 0240")
        ||t.includes("ART. 4 DECRETO 0240")
        ||t.includes("DECRETO 1419");
    };

    const calcularInteresesAntesPago=(pago)=>{
      let liquidado=0;
      const tramos=[];
      const porVto=[];

      for(const v of saldosVto){
        let valor=0;
        let tramoVto=[];

        if(v.saldo>0 && pago.fecha>v.fecha){
          const tipoInteres=String(pago.tipo||"").toUpperCase().includes("ART. 9 DECRETO 1419")&&String(v.fecha)>"2026-08-10"?"TASA DIAN":pago.tipo;
          const especial=this.tasaEspecial(tipoInteres,pago.fecha,{fechaVencimiento:v.fecha,valorPago:pago.valor});

          if(especial.requiereDato){
            tramoVto=[{
              vto:v.id,
              base:Number(v.saldo||0),
              valor:null,
              metodologia:"BENEFICIO_REQUIERE_IBC",
              advertencia:"El artículo 45 de la Ley 2155 exige IBC histórico; el motor no lo sustituye por la TIM."
            }];
          }else if(especial.tasa!=null && Number(especial.tasa)===0){
            tramoVto=[{vto:v.id,base:Number(v.saldo||0),valor:0,metodologia:"TASA_ESPECIAL_CERO",dias:diasEntre(v.fecha,pago.fecha),desde:v.fecha,hasta:pago.fecha,tasa:0,aplica:true}];
          }else if(Number(especial.tasa)!==0){
            let tasaFija=null;
            const factor=Number(especial.factor||1);
            if(especial.factor===1&&especial.tasa!=null)tasaFija=Number(especial.tasa);

            const ih=this.interesParaPago(v.saldo,v.fecha,pago.fecha,{
              tipo:"TASA DIAN",
              factor,
              tasaFija,
              divisorPagoHistorico
            });

            if(ih.valor==null){
              tramoVto=[{
                vto:v.id,
                base:Number(v.saldo||0),
                valor:null,
                metodologia:ih.metodologia,
                advertencia:"No hay tasa histórica suficiente para cerrar este tramo."
              }];
            }else{
              valor=Number(ih.valor||0);
              tramoVto=(ih.tramos||[{
                vto:v.id,
                valor:valor,
                metodologia:ih.metodologia,
                dias:ih.dias,
                desde:v.fecha,
                hasta:pago.fecha,
                tasa:ih.tasa
              }]).map(t=>({...t,base:Number(v.saldo||0)}));
            }
          }
        }

        liquidado+=valor;
        tramos.push(...tramoVto);
        porVto.push({
          id:v.id,
          interes:Math.max(0,Number(valor||0)),
          tramos:tramoVto
        });
      }

      return {
        // Conservamos el valor exacto para reglas especiales de TDJ <= $1.000.
        // La salida liquidado continúa redondeada a $1.000 como exige el motor
        // histórico, por lo que esto no altera los cálculos ordinarios.
        liquidado:roundMil(liquidado),
        liquidadoExacto:Math.max(0,Number(liquidado||0)),
        tramos,
        porVto
      };
    };

    // LIQUIDACIÓN SIN PAGOS: permite conocer la obligación completa a la fecha
    // de corte sin crear un pago ficticio. El impuesto permanece íntegro;
    // intereses y sanción se actualizan hasta la fecha de corte.
    if(pagos.length===0){
      if(!fechaCorte) throw new Error("Debe existir una fecha de corte para liquidar una obligación sin pagos.");

      let interesesSinPagos=0;
      const detalleInteresesSinPagos=[];
      for(const v of saldosVto){
        if(v.saldo<=0 || fechaCorte<=v.fecha) continue;
        const ih=this.interesParaPago(v.saldo,v.fecha,fechaCorte,{tipo:"TASA DIAN",factor:1,tasaFija:null,divisorPagoHistorico});
        if(ih.valor==null){
          advertenciasSancion.push("No hay tasa histórica suficiente para cerrar el tramo de intereses de la obligación a la fecha de corte.");
          continue;
        }
        interesesSinPagos+=Number(ih.valor||0);
        const tramosFuente=Array.isArray(ih.tramos)&&ih.tramos.length?ih.tramos:[{
          vto:v.id, valor:Number(ih.valor||0), metodologia:ih.metodologia,
          dias:ih.dias, desde:v.fecha, hasta:fechaCorte, tasa:ih.tasa
        }];
        const tramosReporte=tramosFuente.map((t,idx)=>{
          let valorTramo=Number(t.interes??t.valor);
          // interesExcelPost2012 devuelve el valor total en `ih.valor` y deja
          // los tramos como trazabilidad de fechas/tasa. Cuando existe un solo
          // tramo, ese valor total es exactamente el interés que debe mostrarse
          // en la columna INTERÉS del soporte.
          if(!Number.isFinite(valorTramo) || valorTramo===0){
            if(tramosFuente.length===1){
              valorTramo=Number(ih.valor||0);
            }else if(Number.isFinite(Number(t.tasa)) && Number(t.dias||0)>0){
              valorTramo=roundMil(Number(v.saldo||0)*Number(t.tasa)/(divisorPagoHistorico&&v.fecha<"2012-12-26"?this.diasDelAnio(fechaCorte):this.diasDelAnio(t.desde||v.fecha))*Number(t.dias||0));
            }else{
              valorTramo=0;
            }
          }
          return {
            ...t,
            base:Number(v.saldo||0),
            vto:v.id,
            valor:valorTramo,
            interes:valorTramo
          };
        });
        // Si un tramo histórico no expone tasa/valor individual, no se debe
        // presentar $0 cuando el motor sí determinó un interés total. En ese
        // caso se conserva un único renglón consolidado para el soporte.
        if(tramosReporte.length>1 && tramosReporte.every(t=>Number(t.interes||0)===0) && Number(ih.valor||0)>0){
          detalleInteresesSinPagos.push({
            vto:v.id, base:Number(v.saldo||0), valor:Number(ih.valor||0), interes:Number(ih.valor||0),
            metodologia:ih.metodologia, dias:Number(ih.dias||0), desde:v.fecha, hasta:fechaCorte, tasa:ih.tasa??null
          });
        }else{
          detalleInteresesSinPagos.push(...tramosReporte);
        }
      }
      saldoIntereses=roundMil(interesesSinPagos);

      if(saldoSancion>0 && fechaSancion && fechaCorte>fechaSancion){
        const act=this.actualizadorSancion.calcular(saldoSancion,fechaSancion,fechaCorte,{aniosExcluir:[]});
        if((saldosVto.length||act.tramos?.some(t=>t.aplicado&&Number(t.ipc)>0))&&act.valor>saldoSancion) saldoSancion=act.valor;
        if(act.tramos?.length){
          act.tramos.forEach(t=>aniosActualizacionSancionAplicados.add(Number(t.anio)));
          // Normalizar la trazabilidad para los informes. El módulo de
          // actualización conserva saldoInicial/saldoFinal; el soporte de
          // liquidación expone además saldoAntes/saldoDespues para mantener
          // la misma estructura de las liquidaciones con pagos.
          const actReporte={
            ...act,
            tramos:(act.tramos||[]).map(t=>({
              ...t,
              saldoAntes:Number(t.saldoAntes??t.saldoInicial??0),
              saldoDespues:Number(t.saldoDespues??t.saldoFinal??0),
              anioInflacion:Number(t.anioInflacion??(Number(t.anio||0)-1))
            }))
          };
          detalleActualizacionSancion.push({fechaCorte,...actReporte});
          fechaUltimaActualizacionSancion=act.tramos.at(-1)?.hasta||fechaUltimaActualizacionSancion;
          advertenciasSancion.push(...(act.advertencias||[]));
        }
      }

      const impuestoSinPagos=saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0);
      const actualizacionSancionAcumulada=roundMil(detalleActualizacionSancion.reduce((total,x)=>
        total+Number(x.tramos?.reduce((a,t)=>a+Number(t.actualizacion||0),0)||0),0));
      return {
        vencimientos:saldosVto, impuesto:impuestoSinPagos, intereses:saldoIntereses,
        sancion:Math.max(0,saldoSancion),
        total:impuestoSinPagos+saldoIntereses+Math.max(0,saldoSancion),
        excedente:0, ultimo:null, detalle:[], interesesPorCuota:detalleInteresesSinPagos,
        advertencias:[...validacion.advertencias,...advertenciasSancion], beneficiosAplicados:[],
        reglaObligacion:validacion.regla, validacionObligacion:validacion,
        verificacionObligacion:this.verificarImpuestoPlastico(datos), fechaCorte, sinPagos:true,
        sancionActualizacion:{fechaBase:fechaSancion,fechaUltimaActualizacion:fechaUltimaActualizacionSancion,
          saldoOriginal:roundMil(sancionBaseOriginal),saldoFinal:roundMil(saldoSancion),
          actualizacionAcumulada:actualizacionSancionAcumulada,tramos:detalleActualizacionSancion,
          metodoAcumulacion:"SUMA_DE_ACTUALIZACIONES_APLICADAS"}
      };
    }

    for(const pago of pagos){
      const especial=this.tasaEspecial(pago.tipo,pago.fecha,{vencimientos:this.normalizarVencimientos(datos),valorPago:pago.valor});
      // Trazabilidad de actualización de sanción específica de este pago.
      // Se conserva separada del acumulado general para que PDF y Excel
      // puedan mostrar exactamente dónde, cuándo y cuánto se actualizó.
      const actualizacionSancionPago={
        aplicada:false,
        fechaPago:pago.fecha,
        saldoAntes:roundMil(saldoSancion),
        saldoDespues:roundMil(saldoSancion),
        actualizacionTotal:0,
        tramos:[],
        eventos:[]
      };

      // Interés vigente para cada vencimiento antes de imputar el pago.
      // La deuda de interés solo se genera sobre vencimientos ya exigibles.
      const intCalc=calcularInteresesAntesPago(pago);
      // REGLA DE IMPUTACIÓN DE SANCIÓN — SEPARACIÓN TRADICIONAL / SIMPLE.
      // SIMPLE (4-6 cuotas): conservar íntegramente la regla preexistente.
      // ORDINARIO (1-3 cuotas): un pago posterior al vencimiento de cualquier
      // cuota exigible participa en la sanción declarada aunque se haya pagado
      // antes de la fecha de presentación/sanción. Se conserva también el
      // tratamiento previo de pagos desde la fecha de presentación.
      // La causación/actualización de intereses y sanción no se modifica aquí.
      const pagoPosteriorVencimientoOrdinario=saldosVto.some(v=>
        Boolean(v.fecha) && pago.fecha>v.fecha
      );
      const sancionHabilitadaPorFecha=esSimplePorAnticipos
        ? true
        : (
            datos.tieneSancion==="SI"
            && sancionBaseOriginal>0
            && Boolean(fechaSancionReal)
            && (pago.fecha>=fechaSancionReal || pagoPosteriorVencimientoOrdinario)
          );

      // Sin cuota de impuesto, los pagos y títulos previos también abonan a la
      // sanción. No altera la elegibilidad ni las fechas de los beneficios.
      const abonoPrevioSoloSancion=pago.fecha<fechaSancionReal
        && saldosVto.length===0 && beneficioSinCuota(datos);

      // ACTUALIZACIÓN INDEPENDIENTE DE SANCIÓN (Art. 867-1 E.T.).
      // La sanción base es definitiva: primero se actualiza únicamente el
      // saldo pendiente, y después se procesa el pago. Nunca se reconstruye
      // la sanción desde la base tributaria ni desde la sanción mínima.
      // En liquidación privada la actualización anual no se ejecuta antes de
      // la fecha efectiva de primera actualización (1 de enero del año siguiente
      // a aquel en que se completó un año desde la fecha base). Esto se controla
      // aquí además del módulo ActualizadorSancion para impedir cualquier camino
      // alterno que pueda actualizar una sanción privada dentro del primer año.
      const esLiquidacionPrivada=String(datos.tipoLiquidacion||"").toUpperCase()==="PRIVADA";
      const fechaPrimeraActualizacionPrivada=fechaSancion
        ?`${Number(this.actualizadorSancion.sumarUnAnio(fechaSancion).slice(0,4))+1}-01-01`
        :"";
      const puedeActualizarSancionPrivada=(!articulo10Seleccionado||beneficioSinCuota(datos))&&(!esLiquidacionPrivada
        ||(fechaPrimeraActualizacionPrivada && pago.fecha>=fechaPrimeraActualizacionPrivada));

      if(saldoSancion>0 && fechaSancion && pago.fecha>fechaSancion && puedeActualizarSancionPrivada){
        // IMPORTANTE: se parte siempre de la fecha original de sanción, pero
        // se excluyen las vigencias anuales ya aplicadas en pagos anteriores.
        // Así, si P2 y P3 son del mismo año, P3 NO vuelve a actualizar la
        // sanción; si el siguiente pago cae en un nuevo año, solo incorpora
        // la(s) vigencia(s) nuevas que correspondan.
        const act=this.actualizadorSancion.calcular(
          saldoSancion,
          fechaSancion,
          pago.fecha,
          {aniosExcluir:[...aniosActualizacionSancionAplicados]}
        );
        if((saldosVto.length||act.tramos?.some(t=>t.aplicado&&Number(t.ipc)>0))&&act.valor>saldoSancion){
          saldoSancion=act.valor;
          const ultimoTramo=act.tramos?.at(-1);
          fechaUltimaActualizacionSancion=ultimoTramo?.hasta||fechaUltimaActualizacionSancion;
        }
        if(act.tramos?.length){
          act.tramos.forEach(t=>aniosActualizacionSancionAplicados.add(Number(t.anio)));
          detalleActualizacionSancion.push({fechaPago:pago.fecha,...act});
          actualizacionSancionPago.aplicada=true;
          actualizacionSancionPago.tramos=act.tramos.map(t=>({
            anio:Number(t.anio),
            desde:t.desde,
            hasta:t.hasta,
            dias:Number(t.dias||0),
            saldoAntes:roundMil(t.saldoInicial||0),
            actualizacion:roundMil(t.actualizacion||0),
            saldoDespues:roundMil(t.saldoFinal||0),
            ipc:Number(t.ipc||0),
            ipcPorcentaje:Number(t.ipcPorcentaje||0),
            disponible:t.disponible!==false
          }));
          actualizacionSancionPago.actualizacionTotal=roundMil(
            actualizacionSancionPago.tramos.reduce((a,t)=>a+Number(t.actualizacion||0),0)
          );
        }
        advertenciasSancion.push(...(act.advertencias||[]));
      }

      // ART. 20 D.1474 / ART. 3 D.0240: actualizar primero y luego reducir
      // sanción + actualización al 15%. Se ejecuta una sola vez, en el primer
      // pago que seleccione uno de estos tratamientos. La sanción mínima es
      // el piso final exigido por la norma.
      if(!primerBeneficioDecretoUsado && especial.reduceSancion &&
         (String(pago.tipo||"").toUpperCase().includes("ART. 20 DECRETO 1474") ||
          String(pago.tipo||"").toUpperCase().includes("ART. 3 DECRETO 0240") ||
          String(pago.tipo||"").toUpperCase().includes("ART. 45 LEY 2155") ||
          String(pago.tipo||"").toUpperCase().includes("ART. 9 DECRETO 1419")) && saldoSancion>0){
        const esArt45=String(pago.tipo||"").toUpperCase().includes("ART. 45 LEY 2155");
        const anioMinima=esArt45?2021:this.anioSancionParaMinima(datos,true);
        const minima=Math.max(0,Number(this.sancionMinima(anioMinima)||0));
        const saldoActualizado=Number(saldoSancion||0);
        const reducido=roundMil(saldoActualizado*Number(especial.factorSancion||0.15));
        const sancionFinal=Math.max(reducido,minima);
        saldoSancion=roundMil(sancionFinal);
        primerBeneficioDecretoUsado=true;
        detalleActualizacionSancion.push({
          fechaPago:pago.fecha,
          beneficio:pago.tipo,
          saldoAntesReduccion:roundMil(saldoActualizado),
          porcentajeReduccion:Number(especial.factorSancion||0.15)*100,
          valorReducido:reducido,
          sancionMinima:minima,
          saldoDespuesReduccion:saldoSancion,
          actualizacionPrevia:roundMil(Math.max(0,saldoActualizado-sancionBaseOriginal))
        });
        actualizacionSancionPago.eventos.push({
          tipo:'REDUCCION POR BENEFICIO',
          beneficio:pago.tipo,
          saldoAntes:roundMil(saldoActualizado),
          actualizacionPrevia:roundMil(Math.max(0,saldoActualizado-sancionBaseOriginal)),
          porcentaje:Number(especial.factorSancion||0.15)*100,
          valorReducido:reducido,
          sancionMinima:minima,
          saldoDespues:roundMil(saldoSancion)
        });
      }

      // IMPORTANTE: Art. 21 D1474 y Art. 4 D0240 no alteran la sanción en este
      // la sanción dentro de este motor. La sanción declarada ya trae la
      // reducción efectuada al presentar la declaración. La única intervención
      // excepcional es el piso de sanción mínima, aplicado al iniciar la
      // obligación cuando el valor declarado era inferior a la mínima del año.
      // La actualización anual por Art. 867-1 se ejecuta independientemente.

      // Capturamos el capital vigente ANTES de aplicar el pago. Esta instantánea
      // es la fuente del detalle de intereses por cuota para pantalla, Excel y PDF.
      // No se toma desde r.vencimientos al final de la liquidación porque allí
      // los saldos ya pueden haber quedado en cero.
      const interesesPorCuota=saldosVto.map(v=>{
        const calc=intCalc.porVto.find(z=>z.id===v.id)||{};
        const tramo=(calc.tramos||[])[0]||{};
        const base=Math.max(0,Number(v.saldo||0));
        const aplica=base>0 && pago.fecha>v.fecha;
        return {
          cuota:Number(v.numero||0),
          vto:v.id,
          capitalBase:base,
          fechaVencimiento:v.fecha,
          fechaPago:pago.fecha,
          dias:aplica?Number(tramo.dias??diasEntre(v.fecha,pago.fecha)):0,
          tasa:tramo.tasa==null
            ?(aplica && especial.tasa!=null?Number(especial.tasa)*Number(especial.factor||1):
              (aplica?Number(this.tasaPorFecha(pago.fecha,"TASA DIAN")||0):0))
            :Number(tramo.tasa),
          interes:Math.max(0,Number(calc.interes||0)),
          metodologia:tramo.metodologia||
            (aplica?(especial.tasa===0?"TASA_ESPECIAL_CERO":"INTERES_SIMPLE_DIARIO_EXCEL"):"NO EXIGIBLE"),
          aplica
        };
      });

      const deudaAntes={
        impuesto:saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0),
        intereses:intCalc.liquidado,
        sancion:Math.max(0,saldoSancion)
      };

      // TDJ DE CUANTÍA MÍNIMA: todo TDJ entero mayor que $0 y menor o igual
      // a $1.000 usa una imputación especial exclusiva para títulos:
      //   1) primero intereses;
      //   2) si el interés disponible no alcanza, impuesto;
      //   3) solo si no existen intereses ni impuesto pendiente, sanción.
      // Los pagos normales no entran en esta ruta y conservan proporcionalidad.
      // Nunca se aplica más de lo adeudado y nunca se convierte en endoso si
      // todavía existe saldo que pueda recibir el título.
      const valorTDJMinimo=Number(pago.valor||0);
      const esTDJMinimo=(pago.esTDJ===true || String(pago.tdj||"").trim()!=="")
        && Number.isInteger(valorTDJMinimo)
        && valorTDJMinimo>0
        && valorTDJMinimo<=1000;
      if(esTDJMinimo){
        const valorTDJ=valorTDJMinimo;
        const interesesDisponibles=Math.max(0,Number(intCalc.liquidadoExacto ?? intCalc.liquidado ?? 0));
        const sancionDisponible=(sancionHabilitadaPorFecha||abonoPrevioSoloSancion)?Math.max(0,Number(saldoSancion||0)):0;
        const impuestoDisponible=()=>saldosVto.reduce((a,v)=>a+Math.max(0,Number(v.saldo||0)),0);

        let restante=valorTDJ;
        let aplicadoIntereses=0;
        let aplicadoSancion=0;
        let aplicadoImpuesto=0;
        const aplicacionesVto=[];

        // 1. Intereses: solo hasta el interés realmente generado/disponible.
        if(restante>0 && interesesDisponibles>0){
          aplicadoIntereses=Math.min(restante,interesesDisponibles);
          restante-=aplicadoIntereses;
          const vtoInteres=intCalc.porVto.find(x=>Number(x.interes||0)>0);
          if(vtoInteres){
            const v=saldosVto.find(x=>x.id===vtoInteres.id);
            aplicacionesVto.push({
              id:vtoInteres.id,
              aplicado:0,
              aplicadoIntereses:aplicadoIntereses,
              aplicadoSancion:0,
              saldo:Number(v?.saldo||0),
              notaAplicacion:"TDJ ≤ $1.000 — IMPUTACIÓN A INTERESES"
            });
          }
        }

        // 2. Si el interés disponible no alcanza a consumir todo el TDJ,
        // el remanente pasa al IMPUESTO antes que a la sanción. Esta prioridad
        // es exclusiva de TDJ <= $1.000. Un pago normal nunca entra aquí.
        if(restante>0){
          for(const v of saldosVto){
            if(restante<=0)break;
            const disponibleImpuesto=Math.max(0,Number(v.saldo||0));
            if(disponibleImpuesto<=0)continue;
            const aplicar=Math.min(restante,disponibleImpuesto);
            v.saldo=Math.max(0,disponibleImpuesto-aplicar);
            aplicadoImpuesto+=aplicar;
            restante-=aplicar;
            const existente=aplicacionesVto.find(x=>x.id===v.id);
            if(existente){
              existente.aplicado=Number(existente.aplicado||0)+aplicar;
              existente.saldo=v.saldo;
            }else{
              aplicacionesVto.push({
                id:v.id,
                aplicado:aplicar,
                aplicadoIntereses:0,
                aplicadoSancion:0,
                saldo:v.saldo,
                notaAplicacion:"TDJ ≤ $1.000 — IMPUTACIÓN A IMPUESTO"
              });
            }
          }
        }

        // 3. Solo si no existe interés ni impuesto pendiente, y aún queda
        // remanente, se atiende la sanción. Así se conserva la regla solicitada:
        // TDJ <= $1.000 prioriza intereses; agotado el interés, prioriza impuesto.
        if(restante>0 && sancionDisponible>0){
          aplicadoSancion=Math.min(restante,sancionDisponible);
          saldoSancion=Math.max(0,saldoSancion-aplicadoSancion);
          restante-=aplicadoSancion;
          const vtoBase=saldosVto.find(v=>Number(v.saldo||0)>0) || saldosVto[0];
          if(vtoBase){
            const existente=aplicacionesVto.find(x=>x.id===vtoBase.id);
            if(existente)existente.aplicadoSancion=Number(existente.aplicadoSancion||0)+aplicadoSancion;
            else aplicacionesVto.push({
              id:vtoBase.id,
              aplicado:0,
              aplicadoIntereses:0,
              aplicadoSancion:aplicadoSancion,
              saldo:Number(vtoBase.saldo||0),
              notaAplicacion:"TDJ ≤ $1.000 — IMPUTACIÓN A SANCIÓN"
            });
          }
        }

        // Si después de atender intereses, sanción e impuesto quedara una
        // fracción, es excedente real porque ya no existe deuda aplicable.
        const excedente=Math.max(0,restante);
        excedenteTotal+=excedente;
        saldoIntereses=roundMil(Math.max(0,interesesDisponibles-aplicadoIntereses));
        const totalAplicado=aplicadoIntereses+aplicadoSancion+aplicadoImpuesto;
        const destino=aplicadoIntereses>0?"INTERESES":(aplicadoSancion>0?"SANCIÓN":(aplicadoImpuesto>0?"IMPUESTO":"SIN DEUDA APLICABLE"));
        const aplicado={
          impuesto:Math.round(aplicadoImpuesto),
          intereses:Math.round(aplicadoIntereses),
          sancion:Math.round(aplicadoSancion),
          total:Math.round(totalAplicado),
          excedente:Math.round(excedente),
          porcentaje:0,
          tipoProporcion:`TDJ <= $1.000 — ${destino}`
        };
        actualizacionSancionPago.saldoDespues=roundMil(saldoSancion);
        const saldoImpuestoFinal=saldosVto.reduce((a,v)=>a+Math.max(0,Number(v.saldo||0)),0);
        detalle.push({
          pago,
          tasa:especial.tasa==null?this.tasaPorFecha(pago.fecha,"TASA DIAN"):especial.tasa,
          tasaVisible:especial.porCuota?null:especial.tasa==null?Number(this.tasaPorFecha(pago.fecha,"TASA DIAN")||0)*100:Number(especial.tasa)*100,
          tipoAplicado:pago.tipo||"TASA DIAN",
          beneficio:especial.beneficio?.id||null,
          notaBeneficio:especial.nota,
          interesGenerado:intCalc.liquidado,
          interesLiquidado:intCalc.liquidado,
          tramosInteres:intCalc.tramos,
          interesesPorCuota,
          deudaAntes,
          aplicado,
          excedente,
          aplicacionesVto,
          actualizacionSancion:actualizacionSancionPago,
          saldo:{
            impuesto:saldoImpuestoFinal,
            intereses:saldoIntereses,
            sancion:Math.max(0,saldoSancion),
            total:saldoImpuestoFinal+saldoIntereses+Math.max(0,saldoSancion)
          }
        });
        continue;
      }

      /*
       * PROPORCIONALIDAD GLOBAL DE LA OBLIGACIÓN EXIGIBLE:
       *
       * El Excel de referencia calcula la proporción sobre el conjunto de
       * vencimientos que ya están exigibles a la fecha del pago. Después,
       * el componente impuesto resultante se imputa en orden cronológico a
       * los vencimientos, comenzando por el más antiguo.
       *
       * Esto es distinto de calcular una proporción independiente para cada
       * vencimiento. La diferencia aparece cuando existen varios vencimientos
       * vencidos en una misma fecha de pago (caso del soporte MASSTRONIC).
       * Los vencimientos futuros siguen formando parte del saldo total, pero
       * no participan en la proporcionalidad de un pago anterior a su fecha.
       */
      const vencimientosExigibles=saldosVto.filter(v=>pago.fecha>v.fecha||(Number(v.impuesto)===0&&sancionHabilitadaPorFecha));
      // RÉGIMEN SIMPLE (4-6 anticipos): MUISCA proporciona el pago
      // sobre el capital consolidado de todas las cuotas, incluidas futuras.
      // Los intereses siguen causándose solo en las cuotas vencidas.
      // Para regímenes distintos a SIMPLE se conserva la regla histórica.
      // Privada ordinaria: antes o en el primer vencimiento, el capital pendiente
      // y la sanción declarada participan en la proporción; no se causan intereses.
      // Los TDJ > $1.000 comparten esta proporción; los de cuantía mínima ya
      // salieron por su ruta especial. SIMPLE y oficial quedan fuera.
      const esPagoAnticipadoPrivado=esLiquidacionPrivada && cantidadCuotas>=1 && cantidadCuotas<=3
        && datos.tieneSancion==="SI" && saldoSancion>0
        && saldosVto.every(v=>Boolean(v.fecha)&&pago.fecha<=v.fecha);
      const baseProporcional=(esSimplePorAnticipos||esPagoAnticipadoPrivado)?saldosVto:vencimientosExigibles;
      const impuestoExigible=baseProporcional.reduce((a,v)=>a+Math.max(0,v.saldo),0);
      const interesesExigibles=intCalc.porVto
        .filter(x=>baseProporcional.some(v=>v.id===x.id))
        .reduce((a,x)=>a+Math.max(0,Number(x.interes||0)),0);
      const deudaProporcional={
        impuesto:impuestoExigible,
        intereses:interesesExigibles,
        // La sanción solo entra en la proporcionalidad cuando la regla de
        // imputación del pago la habilita. En SIMPLE 4-6 cuotas participa desde
        // el primer anticipo; en régimen ordinario respeta la fecha de sanción.
        sancion:(sancionHabilitadaPorFecha||esPagoAnticipadoPrivado||abonoPrevioSoloSancion)?Math.max(0,saldoSancion):0
      };

      const aplicacionGlobal=this.aplicarProporcionalidad(
        Math.max(0,Number(pago.valor||0)),
        deudaProporcional
      );

      let impuestoRestante=Math.max(0,Number(aplicacionGlobal.impuesto||0));
      let interesesRestantes=Math.max(0,Number(aplicacionGlobal.intereses||0));
      let aplicadoImpuesto=0;
      let aplicadoIntereses=0;
      let aplicadoSancion=0;
      let saldoInteresesNuevo=0;
      const aplicacionesVto=[];

      // El impuesto aplicado se distribuye por vencimiento, del más antiguo
      // al más reciente. Primero se atienden los vencimientos exigibles; si
      // queda componente de impuesto por imputar, el remanente puede pasar a
      // vencimientos posteriores, tal como ocurre cuando un pago cubre por
      // completo la obligación vencida y alcanza la siguiente cuota.
      for(const v of [...vencimientosExigibles,...saldosVto.filter(v=>!vencimientosExigibles.some(e=>e.id===v.id))]){
        const interesVto=Number(
          intCalc.porVto.find(x=>x.id===v.id)?.interes||0
        );
        const impuestoAplicar=Math.min(
          Math.max(0,v.saldo),
          impuestoRestante
        );
        const interesAplicar=Math.min(
          Math.max(0,interesVto),
          interesesRestantes
        );

        v.saldo=Math.max(0,v.saldo-impuestoAplicar);
        impuestoRestante-=impuestoAplicar;
        interesesRestantes-=interesAplicar;
        aplicadoImpuesto+=impuestoAplicar;
        aplicadoIntereses+=interesAplicar;
        saldoInteresesNuevo+=Math.max(0,interesVto-interesAplicar);

        if(impuestoAplicar>0 || interesAplicar>0){
          aplicacionesVto.push({
            id:v.id,
            aplicado:Number(impuestoAplicar||0),
            aplicadoIntereses:Number(interesAplicar||0),
            aplicadoSancion:0,
            saldo:v.saldo
          });
        }
      }

      // Si el pago excede la deuda exigible que participó en la
      // proporcionalidad, el remanente puede imputarse directamente a los
      // vencimientos posteriores. Esto permite cancelar una cuota futura una
      // vez agotada la cuota vencida, como en el soporte Excel V9.5.2.
      let remanentePago=Math.max(0,
        Number(pago.valor||0)-(
          Number(aplicadoImpuesto||0)+
          Number(aplicadoIntereses||0)
        )
      );

      // La sanción debe cobrarse cuando forma parte de la deuda que el pago
      // puede atender. La corrección anterior fue demasiado restrictiva:
      // después de pagar todo el impuesto e interés de un vencimiento, ese
      // vencimiento todavía NO está completamente cancelado si conserva saldo
      // de sanción. Por eso no podemos descartar la sanción simplemente porque
      // impuesto e intereses hayan quedado en cero.
      //
      // Regla de ubicación:
      // 1) Si existe un vencimiento exigible con saldo de impuesto o intereses,
      //    la sanción se asigna al primero de ellos.
      // 2) Si todos los vencimientos exigibles ya tienen impuesto e intereses
      //    en cero, pero aún existe sanción pendiente, la sanción se asigna al
      //    primer vencimiento exigible: la deuda sigue existiendo precisamente
      //    por la sanción y no se crea una fila adicional artificial.
      // SIMPLE: la sanción proporcional también se registra en anticipos
      // sin vencimientos exigibles; usar la misma base que calculó la proporción.
      const vtosConSaldoRestante=baseProporcional.filter(v=>{
        const interesOriginal=Number(intCalc.porVto.find(x=>x.id===v.id)?.interes||0);
        const interesAplicado=Number(
          aplicacionesVto.find(x=>x.id===v.id)?.aplicadoIntereses||0
        );
        return Number(v.saldo||0)>0 || Math.max(0,interesOriginal-interesAplicado)>0;
      });
      const vtoSancion=vtosConSaldoRestante[0] ||
        (Number(saldoSancion||0)>0 ? baseProporcional[0] : null);
      if((vtoSancion||(!saldosVto.length&&(sancionHabilitadaPorFecha||abonoPrevioSoloSancion))) && Number(aplicacionGlobal.sancion||0)>0){
        aplicadoSancion=Math.min(
          Math.max(0,saldoSancion),
          Number(aplicacionGlobal.sancion||0)
        );
        saldoSancion=Math.max(0,saldoSancion-aplicadoSancion);
        const existente=vtoSancion&&aplicacionesVto.find(x=>x.id===vtoSancion.id);
        if(existente) existente.aplicadoSancion=aplicadoSancion;
        else if(vtoSancion) aplicacionesVto.push({
          id:vtoSancion.id,
          aplicado:0,
          aplicadoIntereses:0,
          aplicadoSancion,
          saldo:vtoSancion.saldo
        });
      }

      remanentePago=Math.max(0,remanentePago-aplicadoSancion);
      if(remanentePago>0){
        for(const v of saldosVto){
          if(vencimientosExigibles.some(e=>e.id===v.id))continue;
          if(remanentePago<=0)break;
          const aplicarFuturo=Math.min(Math.max(0,v.saldo),remanentePago);
          if(aplicarFuturo>0){
            v.saldo=Math.max(0,v.saldo-aplicarFuturo);
            aplicadoImpuesto+=aplicarFuturo;
            remanentePago-=aplicarFuturo;
            const existente=aplicacionesVto.find(x=>x.id===v.id);
            if(existente)existente.aplicado+=aplicarFuturo;
            else aplicacionesVto.push({id:v.id,aplicado:aplicarFuturo,aplicadoIntereses:0,aplicadoSancion:0,saldo:v.saldo});
          }
        }
      }

      saldoIntereses=roundMil(saldoInteresesNuevo);

      const aplicado={
        impuesto:Math.round(aplicadoImpuesto),
        intereses:Math.round(aplicadoIntereses),
        sancion:Math.round(aplicadoSancion),
        total:Math.round(aplicadoImpuesto+aplicadoIntereses+aplicadoSancion),
        excedente:Math.max(0,Number(pago.valor||0)-Math.round(aplicacionGlobal.total||0)),
        porcentaje:Number(aplicacionGlobal.porcentaje||0),
        tipoProporcion:aplicacionGlobal.tipoProporcion||"POR VENCIMIENTO"
      };

      const excedente=Math.max(0,Number(pago.valor||0)-aplicado.total);
      excedenteTotal+=excedente;

      // Si el redondeo o los topes de componentes impiden consumir todo el
      // pago, el remanente se conserva como excedente, nunca como deuda.
      aplicado.excedente=excedente;

      actualizacionSancionPago.saldoDespues=roundMil(saldoSancion);
      actualizacionSancionPago.actualizacionTotal=roundMil(
        Number(actualizacionSancionPago.actualizacionTotal||0)
      );

      detalle.push({
        pago,
        tasa:especial.tasa==null
          ?this.tasaPorFecha(pago.fecha,"TASA DIAN")
          :especial.tasa,
        tasaVisible:especial.porCuota?null:especial.tasa==null
          ?Number(this.tasaPorFecha(pago.fecha,"TASA DIAN")||0)*100
          :Number(especial.tasa)*100,
        tipoAplicado:pago.tipo||"TASA DIAN",
        beneficio:especial.beneficio?.id||null,
        notaBeneficio:especial.nota,
        interesGenerado:intCalc.liquidado,
        interesLiquidado:intCalc.liquidado,
        tramosInteres:intCalc.tramos,
        interesesPorCuota,
        deudaAntes,
        aplicado,
        excedente,
        aplicacionesVto,
        actualizacionSancion:actualizacionSancionPago,
        saldo:{
          impuesto:saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0),
          intereses:saldoIntereses,
          sancion:Math.max(0,saldoSancion),
          total:saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0)
            +saldoIntereses+Math.max(0,saldoSancion)
        }
      });
    }

    const fechaUltimoPagoReal=pagos.map(p=>fechaISO(p?.fecha)||"").filter(Boolean).sort().at(-1)||"";
    const hayCierreFechaCorte=Boolean(fechaCorte&&(!fechaUltimoPagoReal||fechaCorte>fechaUltimoPagoReal));
    let detalleFechaCorte=null;
    if(hayCierreFechaCorte){
      let interesesCorte=0; const interesesPorCuotaCorte=[];
      for(const v of saldosVto){
        if(Number(v.saldo||0)<=0||fechaCorte<=v.fecha)continue;
        const ih=this.interesParaPago(v.saldo,v.fecha,fechaCorte,{tipo:"TASA DIAN",factor:1,tasaFija:null,divisorPagoHistorico});
        if(ih.valor==null){advertenciasSancion.push("No hay tasa histórica suficiente para cerrar intereses a la fecha de corte.");continue;}
        interesesCorte+=Number(ih.valor||0);
        interesesPorCuotaCorte.push(...((ih.tramos&&ih.tramos.length)?ih.tramos:[{vto:v.id,base:Number(v.saldo||0),valor:Number(ih.valor||0),interes:Number(ih.valor||0),metodologia:ih.metodologia,dias:Number(ih.dias||0),desde:v.fecha,hasta:fechaCorte,tasa:ih.tasa}]).map(t=>({...t,vto:t.vto||v.id,base:Number(t.base??v.saldo??0)})));
      }
      saldoIntereses=roundMil(interesesCorte);
      const esPrivada=String(datos.tipoLiquidacion||"").toUpperCase()==="PRIVADA";
      const primeraAct=fechaSancion?`${Number(this.actualizadorSancion.sumarUnAnio(fechaSancion).slice(0,4))+1}-01-01`:"";
      const puedeAct=(!articulo10Seleccionado||beneficioSinCuota(datos))&&(!esPrivada||(primeraAct&&fechaCorte>=primeraAct));
      const actCorte={aplicada:false,fechaCorte,actualizacionTotal:0,tramos:[],saldoAntes:roundMil(saldoSancion),saldoDespues:roundMil(saldoSancion)};
      if(saldoSancion>0&&fechaSancion&&fechaCorte>fechaSancion&&puedeAct){
        const act=this.actualizadorSancion.calcular(saldoSancion,fechaSancion,fechaCorte,{aniosExcluir:[...aniosActualizacionSancionAplicados]});
        if((saldosVto.length||act.tramos?.some(t=>t.aplicado&&Number(t.ipc)>0))&&act.valor>saldoSancion)saldoSancion=act.valor;
        if(act.tramos?.length){act.tramos.forEach(t=>aniosActualizacionSancionAplicados.add(Number(t.anio)));detalleActualizacionSancion.push({fechaCorte,...act});actCorte.aplicada=true;actCorte.tramos=act.tramos.map(t=>({anio:Number(t.anio),desde:t.desde,hasta:t.hasta,dias:Number(t.dias||0),saldoAntes:roundMil(t.saldoInicial||0),actualizacion:roundMil(t.actualizacion||0),saldoDespues:roundMil(t.saldoFinal||0),ipc:Number(t.ipc||0),ipcPorcentaje:Number(t.ipcPorcentaje||0)}));actCorte.actualizacionTotal=roundMil(actCorte.tramos.reduce((a,t)=>a+Number(t.actualizacion||0),0));}
        advertenciasSancion.push(...(act.advertencias||[]));
      }
      detalleFechaCorte={pago:{id:`CORTE-${fechaCorte}`,fecha:fechaCorte,valor:0,recibo:"",tipo:"FECHA DE CORTE",esFechaCorte:true},tasa:this.tasaPorFecha(fechaCorte,"TASA DIAN"),tasaVisible:Number(this.tasaPorFecha(fechaCorte,"TASA DIAN")||0)*100,tipoAplicado:"FECHA DE CORTE",notaBeneficio:"CIERRE INFORMATIVO SIN PAGO",interesGenerado:saldoIntereses,interesLiquidado:saldoIntereses,tramosInteres:interesesPorCuotaCorte,interesesPorCuota:interesesPorCuotaCorte,deudaAntes:{impuesto:saldosVto.reduce((a,v)=>a+Math.max(0,Number(v.saldo||0)),0),intereses:saldoIntereses,sancion:saldosVto.length?roundMil(saldoSancion):saldoSancion},aplicado:{impuesto:0,intereses:0,sancion:0,total:0,excedente:0,porcentaje:0,tipoProporcion:"FECHA DE CORTE — SIN PAGO"},excedente:0,aplicacionesVto:[],esFechaCorte:true,actualizacionSancion:actCorte,saldo:{impuesto:saldosVto.reduce((a,v)=>a+Math.max(0,Number(v.saldo||0)),0),intereses:saldoIntereses,sancion:Math.max(0,saldoSancion),total:saldosVto.reduce((a,v)=>a+Math.max(0,Number(v.saldo||0)),0)+saldoIntereses+Math.max(0,saldoSancion)}};
      detalle.push(detalleFechaCorte);
    }
    const impuesto=saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0);
    const ultimo=detalleFechaCorte||detalle.at(-1)||null;

    // La actualización acumulada de sanción debe sumar las actualizaciones
    // efectivamente aplicadas antes de cada pago. No puede calcularse como
    // saldoFinal - saldoOriginal porque los pagos posteriores reducen el
    // saldo de sanción y podrían ocultar una actualización que sí ocurrió.
    const actualizacionSancionAcumulada=roundMil(
      detalle.reduce((total,x)=>
        total+Number(x.actualizacionSancion?.actualizacionTotal||0),0
      )
    );

    return {
      vencimientos:saldosVto,
      impuesto,
      intereses:saldoIntereses,
      sancion:Math.max(0,saldoSancion),
      total:impuesto+saldoIntereses+Math.max(0,saldoSancion),
      excedente:Number(excedenteTotal||0),
      ultimo,
      detalle,
      advertencias:[
        ...validacion.advertencias,
        ...advertenciasSancion,
        ...detalle.flatMap(x=>
          x.tramosInteres.filter(t=>t.advertencia).map(t=>t.advertencia)
        )
      ],
      beneficiosAplicados:[
        ...new Set(
          detalle.map(x=>x.tipoAplicado)
            .filter(t=>t&&t!=="TASA DIAN")
        )
      ],
      reglaObligacion:validacion.regla,
      validacionObligacion:validacion,
      verificacionObligacion:this.verificarImpuestoPlastico(datos),
      fechaCorte:fechaCorte||pagos.at(-1)?.fecha||null,
      sancionActualizacion:{
        fechaBase:fechaSancion,
        fechaUltimaActualizacion:fechaUltimaActualizacionSancion,
        saldoOriginal:roundMil(sancionBaseOriginal),
        saldoFinal:roundMil(saldoSancion),
        actualizacionAcumulada:actualizacionSancionAcumulada,
        tramos:detalleActualizacionSancion,
        metodoAcumulacion:"SUMA_DE_ACTUALIZACIONES_APLICADAS"
      }
    };
  }
}
