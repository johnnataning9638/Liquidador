import {beneficioSinCuota, esArt3_0240} from "./beneficio-solo-sancion-306.js?v=16.33.311";
import {fechaISO,roundMil,diasEntre} from "./utilidades.js?v=16.33.122";
import {MotorLiquidacion} from "./motor-liquidacion.js?v=16.33.311";
import {requiereProyeccionBeneficio,calcularConProyeccionesBeneficio} from './proyeccion-beneficio-276.js?v=16.33.311';

/**
 * MOTOR DE LIQUIDACIÓN OFICIAL
 *
 * Este módulo es independiente del motor privado. Extiende únicamente los
 * métodos auxiliares comunes; NO modifica la lógica de MotorLiquidacion.
 *
 * Reglas principales:
 * 1. La imputación de pagos conserva la misma metodología del motor privado.
 * 2. Los intereses siguen la misma tasa/metodología privada, pero excluyen
 *    el período suspendido por el parágrafo 2 del art. 634 E.T.
 * 3. La suspensión empieza después de dos años desde la admisión de la
 *    demanda y termina con la ejecutoria de la providencia definitiva.
 * 4. La sanción oficial se actualiza independientemente de los intereses,
 *    tomando como fecha base la fecha de sanción/presentación registrada en
 *    el formulario. La primera actualización se aplica el 1 de enero
 *    siguiente a esa fecha y continúa anualmente, acumulativamente por IPC.
 */
export class MotorLiquidacionOficial extends MotorLiquidacion{
  constructor(opciones={}){
    super(opciones);
    // Solo el liquidador individual habilita esta regla; otros consumidores conservan la histórica.
    this.tasaPagoOficialIndividual=opciones.tasaPagoOficialIndividual===true;
    this.redondeoSancionOficialIndividual=opciones.redondeoSancionOficialIndividual===true;
  }
  validarObligacion(datos){
    const base=super.validarObligacion(datos);
    const errores=[...base.errores];
    const advertencias=[...base.advertencias];
    const tipo=String(datos.tipoLiquidacion||"").trim().toUpperCase();
    if(tipo!=="OFICIAL"){
      errores.push("El motor de liquidación oficial solo puede ejecutarse con tipo OFICIAL.");
      return {...base,errores,advertencias,valida:false};
    }
    const auto=fechaISO(datos.fechaAutoAdmisorio)||"";
    const prov=fechaISO(datos.fechaProvidenciaDefinitiva)||"";
    if(auto&&prov&&prov<auto) errores.push("La fecha de providencia definitiva no puede ser anterior a la fecha de auto admisorio.");
    if(auto&&prov){
      const suspension=this.sumarAnos(auto,2);
      if(prov<suspension) advertencias.push("La providencia definitiva ocurre antes de cumplirse los dos años; no se genera período de suspensión de intereses.");
    }
    return {...base,errores,advertencias,valida:errores.length===0};
  }

  sumarAnos(iso,anios){
    const [y,m,d]=String(iso).slice(0,10).split("-").map(Number);
    if(!y||!m||!d)return "";
    const ultimo=new Date(Date.UTC(y+anios,m,0)).getUTCDate();
    return `${y+anios}-${String(m).padStart(2,"0")}-${String(Math.min(d,ultimo)).padStart(2,"0")}`;
  }

  sumarDias(iso,dias){
    const d=new Date(`${String(iso).slice(0,10)}T00:00:00Z`);
    if(Number.isNaN(d.getTime()))return "";
    d.setUTCDate(d.getUTCDate()+Number(dias||0));
    return d.toISOString().slice(0,10);
  }

  interesOficial(base,fechaVto,fechaPago,{tipo="TASA DIAN",factor=1,tasaFija=null,auto="",providencia="",usarTasaPago=this.tasaPagoOficialIndividual}={}){
    const vto=fechaISO(fechaVto),pago=fechaISO(fechaPago),adm=fechaISO(auto),prov=fechaISO(providencia);
    if(!vto||!pago||pago<=vto||Number(base)<=0)return {valor:0,dias:0,metodologia:null,tramos:[]};

    const finDosAnos=adm?this.sumarAnos(adm,2):"";
    const suspensionDesde=finDosAnos?this.sumarDias(finDosAnos,1):"";
    const haySuspension=!!(suspensionDesde&&prov&&prov>=suspensionDesde);
    const tramos=[];
    // Resolver una sola tasa con la fecha real del pago (o corte sin pago),
    // no con la fecha de finalización de cada fase judicial.
    const tasaPago=usarTasaPago?(tasaFija!=null?Number(tasaFija):this.tasaPorFecha(pago,tipo)):null;

    // El divisor también pertenece al año del pago real, no al cierre judicial del tramo.
    const divisorPago=usarTasaPago?this.diasDelAnio(pago):null;
    const agregarTramo=(desde,hasta,permitir)=>{
      if(!permitir||!desde||!hasta||hasta<=desde)return 0;
      const dias=diasEntre(desde,hasta);
      const tasaAplicada=Number.isFinite(tasaPago)?tasaPago*Number(factor||1):null;
      const ih=usarTasaPago
        ?(tasaAplicada!=null?{valor:roundMil(Number(base)*tasaAplicada/divisorPago*dias),dias,tasa:tasaAplicada,metodologia:"INTERES_SIMPLE_DIARIO_EXCEL",tramos:[{desde,hasta,dias,tasa:tasaAplicada,metodologia:"INTERES_SIMPLE_DIARIO_EXCEL"}]}:{valor:null,dias,metodologia:"INTERES_SIMPLE_DIARIO_EXCEL",tramos:[]})
        :this.interesParaPago(base,desde,hasta,{tipo,factor,tasaFija});
      if(ih.valor==null){
        tramos.push({desde,hasta,dias:diasEntre(desde,hasta),valor:null,metodologia:ih.metodologia,advertencia:"No hay tasa histórica suficiente para cerrar este tramo."});
        return null;
      }
      const ts=ih.tramos||[];
      if(ts.length===1){
        tramos.push({...ts[0],desde:ts[0].desde||desde,hasta:ts[0].hasta||hasta,valor:Number(ih.valor||0)});
      }else if(ts.length){
        // Para tramos históricos múltiples, conserva la información temporal
        // y distribuye el valor calculado de cada subtramo cuando la tasa está
        // disponible. Esto evita perder el valor monetario en los informes.
        for(const t of ts){
          const dias=Number(t.dias||0),tasa=Number(t.tasa||0);
          const valorSub=dias>0&&Number.isFinite(tasa)?roundMil(Number(base)*tasa/this.diasDelAnio(t.hasta||hasta)*dias):0;
          tramos.push({...t,desde:t.desde||desde,hasta:t.hasta||hasta,valor:valorSub});
        }
      }else tramos.push({desde,hasta,dias:ih.dias,tasa:ih.tasa,valor:ih.valor,metodologia:ih.metodologia});
      return Number(ih.valor||0);
    };

    // Si la demanda fue admitida, los intereses continúan hasta cumplir dos
    // años. El período posterior a esa fecha queda suspendido hasta la
    // ejecutoria de la providencia definitiva.
    if(haySuspension){
      const corteSuspension=suspensionDesde;
      const finPrimerTramo=pago<=corteSuspension?pago:corteSuspension;
      const v1=agregarTramo(vto,finPrimerTramo,true);
      let total=v1==null?null:v1;
      if(pago>corteSuspension&&prov&&pago>prov){
        const v2=agregarTramo(prov,pago,true);
        if(v2==null)total=null; else if(total!=null)total+=v2;
      }
      const dias1=Math.max(0,diasEntre(vto,finPrimerTramo));
      const diasSusp=(pago>corteSuspension?Math.max(0,diasEntre(corteSuspension,prov||pago)):0);
      const dias2=(pago>prov?Math.max(0,diasEntre(prov,pago)):0);
      tramos.push({
        tipo:"SUSPENSION_INTERESES",
        desde:corteSuspension,
        hasta:prov||pago,
        dias:diasSusp,
        valor:0,
        metodologia:"SUSPENSION_ART_634_PAR_2",
        suspendido:true
      });
      tramos.sort((a,b)=>String(a.desde||"").localeCompare(String(b.desde||"")));
      return {valor:total==null?null:roundMil(total),dias:dias1+dias2,metodologia:"INTERES_OFICIAL_CON_SUSPENSION_ART_634",tramos};
    }

    const v=agregarTramo(vto,pago,true);
    return {valor:v==null?null:roundMil(v),dias:diasEntre(vto,pago),metodologia:"INTERES_OFICIAL",tramos};
  }

  actualizarSancionOficial(saldoInicial,fechaFirmeza,fechaCorte,{aniosAplicados=[],redondeoExceso=this.redondeoSancionOficialIndividual}={}){
    let saldo=Math.max(0,Number(saldoInicial||0));
    const base=fechaISO(fechaFirmeza),corte=fechaISO(fechaCorte);
    const tramos=[]; const advertencias=[];
    const valorReporte=v=>redondeoExceso?Number(v||0):roundMil(v);
    if(!saldo||!base||!corte||corte<=base)return {saldoInicial:valorReporte(saldoInicial),valor:valorReporte(saldo),actualizacion:0,fechaBase:base,fechaCorte:corte,tramos,advertencias};
    const excl=new Set((aniosAplicados||[]).map(Number));
    // Fórmula solicitada: SA = VS * (1 + IPC/365)^n, aplicada cada 1 de enero.
    // Se conserva fechaSancion como base por instrucción del usuario.
    // Primer tramo: días transcurridos desde esa fecha hasta el 31 de diciembre
    // (sin contar el día inicial). Después: años completos de 365 o 366 días.
    // El divisor es siempre 365 y la tasa diaria no se redondea.
    const primerAnio=Number(base.slice(0,4))+1;
    const ultimoAnio=Number(corte.slice(0,4));
    for(let anio=primerAnio;anio<=ultimoAnio;anio++){
      if(excl.has(anio))continue;
      const fechaAplicacion=`${anio}-01-01`;
      if(fechaAplicacion>corte)continue;
      const fila=this.actualizadorSancion.ipcPorAnio(anio-1);
      const ipc=Number(fila?.inflacion??fila?.inflacionTotal3??0);
      const antes=saldo;
      const inicioPeriodo=anio===primerAnio?base:`${anio-1}-01-01`;
      const finPeriodo=`${anio-1}-12-31`;
      const dias=anio===primerAnio?diasEntre(base,finPeriodo):diasEntre(inicioPeriodo,fechaAplicacion);
      const formula={metodologia:"OFICIAL_CAPITALIZACION_DIARIA_275",fechaAplicacion,inicioPeriodo,finPeriodo,dias,tasaDiaria:ipc/365,...(redondeoExceso?{redondeoExceso:true}:{})};
      if(ipc>0){
        if(redondeoExceso){
          // Conservar precisión entre vigencias; el exceso al millar se aplica
          // una sola vez al terminar la actualización del pago o corte.
          saldo=dias>0?antes*Math.pow(1+ipc/365,dias):antes;
        }else saldo=roundMil(antes*Math.pow(1+ipc/365,dias));
        const actualizacion=saldo-antes;
        tramos.push({anio,desde:fechaAplicacion,hasta:`${anio}-12-31`,ipc,ipcPorcentaje:ipc*100,saldoInicial:antes,actualizacion,saldoFinal:saldo,disponible:true,aplicado:true,anioInflacion:anio-1,...formula});
      }else{
        advertencias.push(`No existe IPC cargado para ${anio-1}; no se actualizó la sanción oficial en ${anio}.`);
        tramos.push({anio,desde:fechaAplicacion,hasta:`${anio}-12-31`,ipc:0,ipcPorcentaje:0,saldoInicial:antes,actualizacion:0,saldoFinal:saldo,disponible:false,aplicado:false,anioInflacion:anio-1,...formula});
      }
    }
    if(redondeoExceso){
      const ultimo=tramos.findLastIndex(t=>t.aplicado&&t.dias>0&&t.saldoFinal>t.saldoInicial);
      if(ultimo>=0){
        const sinRedondeo=saldo;
        // No subir otro millar por un residuo de coma flotante en un múltiplo exacto.
        const miles=sinRedondeo/1000;
        const entero=Math.round(miles);
        saldo=(Math.abs(miles-entero)<=Number.EPSILON*Math.max(1,Math.abs(miles))*4?entero:Math.ceil(miles))*1000;
        const t=tramos[ultimo];
        t.saldoSinRedondeo=sinRedondeo;
        t.ajusteRedondeo=saldo-sinRedondeo;
        t.saldoFinal=saldo;
        t.actualizacion=saldo-t.saldoInicial;
        // Un IPC ausente posterior no cambia la deuda ni la trazabilidad.
        for(let i=ultimo+1;i<tramos.length;i++){
          tramos[i].saldoInicial=saldo;
          tramos[i].saldoFinal=saldo;
          tramos[i].actualizacion=0;
        }
      }
    }
    return {saldoInicial:valorReporte(saldoInicial),valor:valorReporte(saldo),actualizacion:valorReporte(saldo-(Number(saldoInicial)||0)),fechaBase:base,fechaCorte:corte,tramos,advertencias};
  }

  calcular(datos){
    if(requiereProyeccionBeneficio(datos))return calcularConProyeccionesBeneficio(this,datos);
    const validacion=this.validarObligacion(datos);
    if(validacion.errores.length)throw new Error(validacion.errores.join(" "));

    const vencimientos=this.normalizarVencimientos(datos);
    const esSimple=(vencimientos.length>=4&&vencimientos.length<=6)||/SIMPLE/.test(String(datos.concepto||"").toUpperCase());
    const redondeoExceso=this.redondeoSancionOficialIndividual&&!esSimple;
    const valorSancionReporte=v=>redondeoExceso?Number(v||0):roundMil(v);
    const fechaCorte=this.resolverFechaCorte(datos);
    const pagos=[...(datos.pagos||[])]
      .map((p,i)=>({...p,fecha:fechaISO(p.fecha),valor:Number(p.valor||0),ordenOriginal:i}))
      .filter(p=>p.fecha&&(p.valor>0||(datos._sinProyecciones276&&p.esConsultaBeneficio276===true))&&(fechaCorte?! (p.fecha>fechaCorte):true))
      .sort((a,b)=>a.fecha.localeCompare(b.fecha)||a.ordenOriginal-b.ordenOriginal);

    const saldosVto=vencimientos.map((v,i)=>({...v,numero:Number(v.numero||i+1),saldo:Math.max(0,Number(v.impuesto||0))}));
    const sancionBaseOriginal=datos.tieneSancion==="SI"?Number(datos.valorSancion||0):0;
    const fechaSancionReal=fechaISO(datos.fechaSancion)||"";
    const fechaSancion=fechaSancionReal||saldosVto[0]?.fecha||"";
    // LIQUIDACIÓN OFICIAL: conservar la fecha de sanción/presentación como
    // fecha base de actualización, como en la lógica anterior.
    const fechaFirmezaSancion=fechaSancion;
    let saldoSancion=sancionBaseOriginal;
    const tipo1419Inicial=(datos.pagos||[]).map(p=>String(p?.tipo||"").toUpperCase());
    const articulo10Seleccionado=tipo1419Inicial.some(t=>t.includes("DECRETO 1419")&&t.includes("ART. 10"));
    if(saldoSancion>0){
      const fechaPresentacion=fechaSancion;
      const anioMinima=articulo10Seleccionado&&fechaPresentacion?Number(fechaPresentacion.slice(0,4)):(Number(fechaSancion.slice(0,4))||Number(datos.anio||0));
      const minima=this.sancionMinima(anioMinima);
      if(minima>0&&saldoSancion<minima)saldoSancion=minima;
    }
    let saldoIntereses=0,excedenteTotal=0,primerBeneficio1419Usado=false;
    let detalleActualizacionSancion=[]; let advertenciasSancion=[];
    const aniosActualizacionSancionAplicados=new Set();
    const idVtoSancion=saldosVto[0]?.id||null;
    const detalle=[];
    const auto=fechaISO(datos.fechaAutoAdmisorio)||"";
    const providencia=fechaISO(datos.fechaProvidenciaDefinitiva)||"";

    const calcularInteresesAntesPago=(pago)=>{
      let liquidado=0;const tramos=[];const porVto=[];
      for(const v of saldosVto){
        let valor=0,tramoVto=[];
        if(v.saldo>0&&pago.fecha>v.fecha){
          const tipoInteres=String(pago.tipo||"").toUpperCase().includes("ART. 9 DECRETO 1419")&&String(v.fecha)>"2026-08-10"?"TASA DIAN":pago.tipo;
          const especial=this.tasaEspecial(tipoInteres,pago.fecha,{fechaVencimiento:v.fecha,valorPago:pago.valor});
          if(especial.requiereDato){
            tramoVto=[{vto:v.id,base:Number(v.saldo||0),valor:null,metodologia:"BENEFICIO_REQUIERE_IBC",advertencia:"El tratamiento seleccionado requiere IBC histórico; no se sustituye por la TIM."}];
          }else if(especial.tasa!=null&&Number(especial.tasa)===0){
            tramoVto=[{vto:v.id,base:Number(v.saldo||0),valor:0,metodologia:"TASA_ESPECIAL_CERO",dias:diasEntre(v.fecha,pago.fecha),desde:v.fecha,hasta:pago.fecha,tasa:0,aplica:true}];
          }else{
            let tasaFija=null;const factor=Number(especial.factor||1);
            if(especial.factor===1&&especial.tasa!=null)tasaFija=Number(especial.tasa);
            // El SIMPLE (4 a 6 anticipos o concepto SIMPLE) conserva íntegramente la regla previa.
            const esSimple=(saldosVto.length>=4&&saldosVto.length<=6)||/SIMPLE/.test(String(datos.concepto||"").toUpperCase());
            const ih=this.interesOficial(v.saldo,v.fecha,pago.fecha,{tipo:"TASA DIAN",factor,tasaFija,auto,providencia,usarTasaPago:this.tasaPagoOficialIndividual&&!esSimple});
            if(ih.valor==null){
              tramoVto=[{vto:v.id,base:Number(v.saldo||0),valor:null,metodologia:ih.metodologia,advertencia:"No hay tasa histórica suficiente para cerrar este tramo."},...(ih.tramos||[])];
            }else{
              valor=Number(ih.valor||0);
              tramoVto=(ih.tramos||[]).map(t=>({...t,base:Number(v.saldo||0)}));
              if(!tramoVto.length)tramoVto=[{vto:v.id,valor,metodologia:ih.metodologia,dias:ih.dias,desde:v.fecha,hasta:pago.fecha,tasa:ih.tasa}];
            }
          }
        }
        liquidado+=valor;tramos.push(...tramoVto);porVto.push({id:v.id,interes:Math.max(0,Number(valor||0)),tramos:tramoVto});
      }
      return {liquidado:roundMil(liquidado),tramos,porVto};
    };

    // LIQUIDACIÓN OFICIAL SIN PAGOS: al presionar CALCULAR, la fecha de corte
    // permite conocer intereses y sanción actualizada aunque no exista ningún
    // valor de pago. La fecha base de sanción es fechaSancion.
    if(pagos.length===0){
      if(!fechaCorte) throw new Error("Debe existir una fecha de corte para liquidar una obligación oficial sin pagos.");
      const calcCorte=calcularInteresesAntesPago({fecha:fechaCorte,valor:0,tipo:"TASA DIAN"});
      saldoIntereses=roundMil(calcCorte.liquidado||0);
      if(saldoSancion>0&&fechaFirmezaSancion&&fechaCorte>fechaFirmezaSancion){
        const act=this.actualizarSancionOficial(saldoSancion,fechaFirmezaSancion,fechaCorte,{aniosAplicados:[],redondeoExceso});
        if((saldosVto.length||act.tramos?.some(t=>t.aplicado&&Number(t.ipc)>0))&&act.valor>saldoSancion)saldoSancion=act.valor;
        if(act.tramos?.length){
          detalleActualizacionSancion.push({fechaCorte,...act});
          advertenciasSancion.push(...(act.advertencias||[]));
        }
      }
      const impuestoSinPagos=saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0);
      const trazasSancionOficial=detalleActualizacionSancion.flatMap(x=>Array.isArray(x.tramos)?x.tramos:[]);
      return {tipoLiquidacion:"OFICIAL",vencimientos:saldosVto,impuesto:impuestoSinPagos,intereses:saldoIntereses,sancion:Math.max(0,saldoSancion),total:impuestoSinPagos+saldoIntereses+Math.max(0,saldoSancion),excedente:0,ultimo:null,detalle:[],interesesPorCuota:calcCorte.porVto||[],advertencias:[...validacion.advertencias,...advertenciasSancion],beneficiosAplicados:[],reglaObligacion:validacion.regla,validacionObligacion:validacion,verificacionObligacion:this.verificarImpuestoPlastico(datos),fechaCorte,sinPagos:true,sancionActualizacion:{fechaBase:fechaFirmezaSancion,fechaUltimaActualizacion:trazasSancionOficial.at(-1)?.desde||fechaFirmezaSancion,saldoOriginal:valorSancionReporte(sancionBaseOriginal),saldoFinal:valorSancionReporte(saldoSancion),actualizacionAcumulada:redondeoExceso?trazasSancionOficial.reduce((a,t)=>a+Number(t.actualizacion||0),0):roundMil(Math.max(0,saldoSancion-sancionBaseOriginal),),tramos:trazasSancionOficial,detallePagos:detalleActualizacionSancion,regla:"OFICIAL — ART. 867-1 E.T. — 1 DE ENERO DE CADA AÑO"}};
    }

    for(const pago of pagos){
      const especial=this.tasaEspecial(pago.tipo,pago.fecha,{vencimientos:this.normalizarVencimientos(datos),valorPago:pago.valor});
      const actualizacionSancionPago={aplicada:false,fechaPago:pago.fecha,saldoAntes:valorSancionReporte(saldoSancion),saldoDespues:valorSancionReporte(saldoSancion),actualizacionTotal:0,tramos:[],eventos:[]};
      const intCalc=calcularInteresesAntesPago(pago);
      // REGLA DE IMPUTACIÓN DE SANCIÓN — RÉGIMEN TRADICIONAL (1, 2 Y 3 CUOTAS):
      // La sanción solo puede participar cuando el funcionario indicó
      // REGLA DE IMPUTACIÓN DE SANCIÓN — SEPARACIÓN TRADICIONAL / SIMPLE.
      // RÉGIMEN SIMPLE (4, 5 Y 6 CUOTAS): esta actualización NO modifica su
      // lógica existente. Se conserva el comportamiento SIMPLE anterior.
      // RÉGIMEN TRADICIONAL (1, 2 Y 3 CUOTAS): el único corte para decidir si
      // el pago puede recibir sanción es la FECHA DE SANCIÓN/PRESENTACIÓN.
      // La fecha de vencimiento NO participa en esta decisión.
      const cantidadCuotas=saldosVto.length;
      const esSimplePorAnticipos=cantidadCuotas>=4&&cantidadCuotas<=6;
      const sancionHabilitadaPorFecha=esSimplePorAnticipos
        ? true
        : (
            datos.tieneSancion==="SI"
            && sancionBaseOriginal>0
            && Boolean(fechaSancionReal)
            && pago.fecha>=fechaSancionReal
          );

      // Sin cuota de impuesto, los pagos y títulos previos también abonan a la
      // sanción. No altera la elegibilidad ni las fechas de los beneficios.
      const abonoPrevioSoloSancion=pago.fecha<fechaSancionReal
        && saldosVto.length===0 && beneficioSinCuota(datos);

      if((!articulo10Seleccionado||beneficioSinCuota(datos))&&saldoSancion>0&&fechaFirmezaSancion&&pago.fecha>fechaFirmezaSancion){
        const act=this.actualizarSancionOficial(saldoSancion,fechaFirmezaSancion,pago.fecha,{aniosAplicados:[...aniosActualizacionSancionAplicados],redondeoExceso});
        if((saldosVto.length||act.tramos?.some(t=>t.aplicado&&Number(t.ipc)>0))&&act.valor>saldoSancion)saldoSancion=act.valor;
        if(act.tramos?.length){
          act.tramos.forEach(t=>aniosActualizacionSancionAplicados.add(Number(t.anio)));
          detalleActualizacionSancion.push({fechaPago:pago.fecha,...act});
          actualizacionSancionPago.aplicada=act.tramos.some(t=>t.aplicado);
          actualizacionSancionPago.tramos=act.tramos.map(t=>({...t,saldoAntes:valorSancionReporte(t.saldoInicial),saldoDespues:valorSancionReporte(t.saldoFinal)}));
          actualizacionSancionPago.actualizacionTotal=valorSancionReporte(actualizacionSancionPago.tramos.reduce((a,t)=>a+Number(t.actualizacion||0),0));
        }
        advertenciasSancion.push(...(act.advertencias||[]));
      }

      if(sancionHabilitadaPorFecha&&!primerBeneficio1419Usado&&especial.reduceSancion&&
         (String(pago.tipo||"").toUpperCase().includes("DECRETO 1419") ||
          (beneficioSinCuota(datos)&&esArt3_0240(pago.tipo)) ||
          String(pago.tipo||"").toUpperCase().includes("ART. 45 LEY 2155"))&&saldoSancion>0){
        const esArt45=String(pago.tipo||"").toUpperCase().includes("ART. 45 LEY 2155");
        const anioMinima=esArt45?2021:(Number(fechaSancion.slice(0,4))||Number(datos.anio||0));
        const minima=Math.max(0,Number(this.sancionMinima(anioMinima)||0));
        const saldoAntes=Number(saldoSancion||0);
        const reducido=roundMil(saldoAntes*Number(especial.factorSancion||0.15));
        saldoSancion=roundMil(Math.max(reducido,minima));
        primerBeneficio1419Usado=true;
        detalleActualizacionSancion.push({fechaPago:pago.fecha,beneficio:pago.tipo,saldoAntesReduccion:roundMil(saldoAntes),porcentajeReduccion:Number(especial.factorSancion||0.15)*100,valorReducido:reducido,sancionMinima:minima,saldoDespuesReduccion:saldoSancion,actualizacionPrevia:roundMil(Math.max(0,saldoAntes-sancionBaseOriginal))});
        actualizacionSancionPago.eventos.push({tipo:"REDUCCION POR BENEFICIO",beneficio:pago.tipo,saldoAntesReduccion:roundMil(saldoAntes),saldoAntes:roundMil(saldoAntes),actualizacionPrevia:roundMil(Math.max(0,saldoAntes-sancionBaseOriginal)),porcentajeReduccion:Number(especial.factorSancion||0.15)*100,porcentaje:Number(especial.factorSancion||0.15)*100,valorReducido:reducido,sancionMinima:minima,saldoDespuesReduccion:saldoSancion,saldoDespues:saldoSancion});
      }

      const interesesPorCuota=saldosVto.map(v=>{
        const calc=intCalc.porVto.find(z=>z.id===v.id)||{};
        const tramosInteres=calc.tramos||[];
        const primer=(tramosInteres.find(t=>t.tipo!=="SUSPENSION_INTERESES")||tramosInteres[0]||{});
        const base=Math.max(0,Number(v.saldo||0));
        const aplica=base>0&&pago.fecha>v.fecha;
        const tramosNormales=tramosInteres.filter(t=>t.tipo!=="SUSPENSION_INTERESES");
        const tramoSuspension=tramosInteres.find(t=>t.tipo==="SUSPENSION_INTERESES")||null;
        const tramo1=tramosNormales.length?tramosNormales.filter(t=>!tramoSuspension||String(t.hasta||"")<=String(tramoSuspension.desde||"")):[];
        const tramo2=tramosNormales.length?tramosNormales.filter(t=>tramoSuspension&&String(t.desde||"")>=String(tramoSuspension.hasta||"") ):[];
        return {cuota:Number(v.numero||0),vto:v.id,capitalBase:base,fechaVencimiento:v.fecha,fechaPago:pago.fecha,dias:aplica?Number(calc.interes?tramosNormales.reduce((a,t)=>a+Number(t.dias||0),0):0):0,tasa:primer.tasa==null?(aplica?Number(this.tasaPorFecha(pago.fecha,"TASA DIAN")||0):0):Number(primer.tasa),interes:Math.max(0,Number(calc.interes||0)),metodologia:tramosInteres.some(t=>t.tipo==="SUSPENSION_INTERESES")?"INTERES_OFICIAL_CON_SUSPENSION_ART_634":(primer.metodologia||(aplica?"INTERES_OFICIAL":"NO EXIGIBLE")),aplica,suspensionAplicada:!!tramoSuspension,tramos:[...tramosInteres],tramoInteres1:tramo1,tramoSuspension:tramoSuspension,tramoInteres2:tramo2,diasInteres1:tramo1.reduce((a,t)=>a+Number(t.dias||0),0),interes1:tramo1.reduce((a,t)=>a+Number(t.valor||0),0),diasSuspension:tramoSuspension?Number(tramoSuspension.dias||0):0,interesSuspension:0,diasInteres2:tramo2.reduce((a,t)=>a+Number(t.dias||0),0),interes2:tramo2.reduce((a,t)=>a+Number(t.valor||0),0),fechaCumplimientoDosAnos:tramoSuspension?this.sumarAnos(auto,2):null,fechaInicioSuspension:tramoSuspension?this.sumarDias(this.sumarAnos(auto,2),1):null,fechaFinSuspension:tramoSuspension?this.sumarDias(providencia,-1):null,fechaReanudacionIntereses:tramo2.length?(tramo2[0].desde||providencia):null};
      });

      const deudaAntes={impuesto:saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0),intereses:intCalc.liquidado,sancion:Math.max(0,saldoSancion)};
      // TDJ de cuantía mínima: solo los títulos <= $1.000 usan esta ruta.
      // Prioridad exclusiva del TDJ: INTERESES -> IMPUESTO -> SANCIÓN.
      // Los pagos normales no entran en este bloque y mantienen la
      // proporcionalidad ordinaria del motor.
      const valorTDJMinimo=Number(pago.valor||0);
      const esTDJMinimo=String(pago.tdj||"").trim()!=="" && Number.isInteger(valorTDJMinimo) && valorTDJMinimo>0 && valorTDJMinimo<=1000;
      if(esTDJMinimo){
        const valorTDJ=Number(pago.valor||0);
        const interesesDisponibles=Math.max(0,Number(intCalc.liquidado||0));
        let restante=valorTDJ;
        let aplicadoIntereses=Math.min(restante,interesesDisponibles);
        restante-=aplicadoIntereses;
        let aplicadoImpuesto=0;
        let aplicadoSancion=0;
        const aplicacionesVto=[];
        if(aplicadoIntereses>0){
          const vtoInteres=intCalc.porVto.find(x=>Number(x.interes||0)>0);
          if(vtoInteres){
            const v=vencimientos.find(x=>x.id===vtoInteres.id);
            aplicacionesVto.push({id:vtoInteres.id,aplicado:0,aplicadoIntereses:aplicadoIntereses,aplicadoSancion:0,saldo:v?.saldo??0});
          }
        }
        // Si el interés disponible no alcanza, el remanente va a impuesto.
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
            aplicacionesVto.push({id:v.id,aplicado:aplicar,aplicadoIntereses:0,aplicadoSancion:0,saldo:v.saldo});
          }
        }
        // Solo si no existe interés ni impuesto pendiente, se atiende sanción.
        if(restante>0 && saldoSancion>0){
          aplicadoSancion=Math.min(restante,saldoSancion);
          saldoSancion=Math.max(0,saldoSancion-aplicadoSancion);
          restante-=aplicadoSancion;
          const vtoBase=saldosVto.find(v=>Number(v.saldo||0)>0)||saldosVto[0];
          if(vtoBase){
            const existente=aplicacionesVto.find(x=>x.id===vtoBase.id);
            if(existente)existente.aplicadoSancion=Number(existente.aplicadoSancion||0)+aplicadoSancion;
            else aplicacionesVto.push({id:vtoBase.id,aplicado:0,aplicadoIntereses:0,aplicadoSancion:aplicadoSancion,saldo:vtoBase.saldo});
          }
        }
        saldoIntereses=Math.max(0,interesesDisponibles-aplicadoIntereses);
        const excedente=Math.max(0,restante);
        excedenteTotal+=excedente;
        const aplicado={impuesto:Math.round(aplicadoImpuesto),intereses:Math.round(aplicadoIntereses),sancion:Math.round(aplicadoSancion),total:Math.round(aplicadoImpuesto+aplicadoIntereses+aplicadoSancion),excedente,porcentaje:0,tipoProporcion:"TDJ <= $1.000 — INTERESES -> IMPUESTO -> SANCIÓN"};
        actualizacionSancionPago.saldoDespues=valorSancionReporte(saldoSancion);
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
            impuesto:saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0),
            intereses:saldoIntereses,
            sancion:Math.max(0,saldoSancion),
            total:saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0)+saldoIntereses+Math.max(0,saldoSancion)
          }
        });
        continue;
      }

      const vencimientosExigibles=saldosVto.filter(v=>pago.fecha>v.fecha||(Number(v.impuesto)===0&&sancionHabilitadaPorFecha));
      const impuestoExigible=vencimientosExigibles.reduce((a,v)=>a+Math.max(0,v.saldo),0);
      const interesesExigibles=intCalc.porVto.filter(x=>vencimientosExigibles.some(v=>v.id===x.id)).reduce((a,x)=>a+Math.max(0,Number(x.interes||0)),0);
      const deudaProporcional={impuesto:impuestoExigible,intereses:interesesExigibles,sancion:(sancionHabilitadaPorFecha||abonoPrevioSoloSancion)?Math.max(0,saldoSancion):0};
      const aplicacionGlobal=this.aplicarProporcionalidad(Math.max(0,Number(pago.valor||0)),deudaProporcional);
      let impuestoRestante=Math.max(0,Number(aplicacionGlobal.impuesto||0));
      let interesesRestantes=Math.max(0,Number(aplicacionGlobal.intereses||0));
      let aplicadoImpuesto=0,aplicadoIntereses=0,aplicadoSancion=0,saldoInteresesNuevo=0;
      const aplicacionesVto=[];

      for(const v of [...vencimientosExigibles,...saldosVto.filter(v=>!vencimientosExigibles.some(e=>e.id===v.id))]){
        const interesVto=Number(intCalc.porVto.find(x=>x.id===v.id)?.interes||0);
        const impuestoAplicar=Math.min(Math.max(0,v.saldo),impuestoRestante);
        const interesAplicar=Math.min(Math.max(0,interesVto),interesesRestantes);
        v.saldo=Math.max(0,v.saldo-impuestoAplicar);
        impuestoRestante-=impuestoAplicar;interesesRestantes-=interesAplicar;aplicadoImpuesto+=impuestoAplicar;aplicadoIntereses+=interesAplicar;saldoInteresesNuevo+=Math.max(0,interesVto-interesAplicar);
        if(impuestoAplicar>0||interesAplicar>0)aplicacionesVto.push({id:v.id,aplicado:Number(impuestoAplicar||0),aplicadoIntereses:Number(interesAplicar||0),aplicadoSancion:0,saldo:v.saldo});
      }

      let remanentePago=Math.max(0,Number(pago.valor||0)-(Number(aplicadoImpuesto||0)+Number(aplicadoIntereses||0)));
      const vtoSancion=sancionHabilitadaPorFecha
        ?(vencimientosExigibles.find(v=>v.id===idVtoSancion)||vencimientosExigibles[0]||null)
        :null;
      if((vtoSancion||(!saldosVto.length&&(sancionHabilitadaPorFecha||abonoPrevioSoloSancion)))&&Number(aplicacionGlobal.sancion||0)>0){
        aplicadoSancion=Math.min(Math.max(0,saldoSancion),Number(aplicacionGlobal.sancion||0));
        saldoSancion=Math.max(0,saldoSancion-aplicadoSancion);
        const existente=vtoSancion&&aplicacionesVto.find(x=>x.id===vtoSancion.id);
        if(existente)existente.aplicadoSancion=aplicadoSancion;else if(vtoSancion)aplicacionesVto.push({id:vtoSancion.id,aplicado:0,aplicadoIntereses:0,aplicadoSancion,saldo:vtoSancion.saldo});
      }
      remanentePago=Math.max(0,remanentePago-aplicadoSancion);
      if(remanentePago>0){
        for(const v of saldosVto){
          if(vencimientosExigibles.some(e=>e.id===v.id))continue;
          if(remanentePago<=0)break;
          const aplicarFuturo=Math.min(Math.max(0,v.saldo),remanentePago);
          if(aplicarFuturo>0){v.saldo=Math.max(0,v.saldo-aplicarFuturo);aplicadoImpuesto+=aplicarFuturo;remanentePago-=aplicarFuturo;const existente=aplicacionesVto.find(x=>x.id===v.id);if(existente)existente.aplicado+=aplicarFuturo;else aplicacionesVto.push({id:v.id,aplicado:aplicarFuturo,aplicadoIntereses:0,aplicadoSancion:0,saldo:v.saldo});}
        }
      }
      saldoIntereses=roundMil(saldoInteresesNuevo);
      const aplicado={impuesto:Math.round(aplicadoImpuesto),intereses:Math.round(aplicadoIntereses),sancion:Math.round(aplicadoSancion),total:Math.round(aplicadoImpuesto+aplicadoIntereses+aplicadoSancion),excedente:0,porcentaje:Number(aplicacionGlobal.porcentaje||0),tipoProporcion:aplicacionGlobal.tipoProporcion||"POR VENCIMIENTO"};
      const excedente=Math.max(0,Number(pago.valor||0)-aplicado.total);excedenteTotal+=excedente;aplicado.excedente=excedente;
      actualizacionSancionPago.saldoDespues=valorSancionReporte(saldoSancion);
      detalle.push({pago,tasa:especial.tasa==null?this.tasaPorFecha(pago.fecha,"TASA DIAN"):especial.tasa,tasaVisible:especial.porCuota?null:especial.tasa==null?Number(this.tasaPorFecha(pago.fecha,"TASA DIAN")||0)*100:Number(especial.tasa)*100,tipoAplicado:pago.tipo||"TASA DIAN",beneficio:especial.beneficio?.id||null,notaBeneficio:especial.nota,interesGenerado:intCalc.liquidado,interesLiquidado:intCalc.liquidado,tramosInteres:intCalc.tramos,interesesPorCuota,deudaAntes,aplicado,excedente,aplicacionesVto,actualizacionSancion:actualizacionSancionPago,saldo:{impuesto:saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0),intereses:saldoIntereses,sancion:Math.max(0,saldoSancion),total:saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0)+saldoIntereses+Math.max(0,saldoSancion)}});
    }

    let detalleFechaCorte=null;
    if(fechaCorte&&fechaCorte>pagos.at(-1)?.fecha){
      const corte=calcularInteresesAntesPago({fecha:fechaCorte,valor:0,tipo:"TASA DIAN"});
      saldoIntereses=roundMil(corte.liquidado);
      const actualizacion={aplicada:false,fechaCorte,tramos:[],actualizacionTotal:0,saldoAntes:valorSancionReporte(saldoSancion),saldoDespues:valorSancionReporte(saldoSancion)};
      if(saldoSancion>0&&fechaFirmezaSancion&&fechaCorte>fechaFirmezaSancion&&(!articulo10Seleccionado||beneficioSinCuota(datos))){
        const act=this.actualizarSancionOficial(saldoSancion,fechaFirmezaSancion,fechaCorte,{aniosAplicados:[...aniosActualizacionSancionAplicados],redondeoExceso});
        if(saldosVto.length||act.tramos?.some(t=>t.aplicado&&Number(t.ipc)>0))saldoSancion=act.valor;
        for(const t of act.tramos||[])if(t.aplicado)aniosActualizacionSancionAplicados.add(Number(t.anio));
        advertenciasSancion.push(...(act.advertencias||[]));
        actualizacion.aplicada=Number(act.actualizacion||0)>0;
        actualizacion.actualizacionTotal=Number(act.actualizacion||0);
        actualizacion.tramos=act.tramos||[];
        actualizacion.saldoDespues=valorSancionReporte(saldoSancion);
        detalleActualizacionSancion.push({fechaCorte,...act});
      }
      const saldo={impuesto:saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0),intereses:saldoIntereses,sancion:Math.max(0,saldoSancion)};
      saldo.total=saldo.impuesto+saldo.intereses+saldo.sancion;
      detalleFechaCorte={pago:{id:`CORTE-${fechaCorte}`,fecha:fechaCorte,valor:0,tipo:"FECHA DE CORTE",esFechaCorte:true},esFechaCorte:true,tipoAplicado:"FECHA DE CORTE",notaBeneficio:"CIERRE INFORMATIVO SIN PAGO",deudaAntes:{...saldo},saldo,aplicado:{impuesto:0,intereses:0,sancion:0,total:0,excedente:0},excedente:0,aplicacionesVto:[],tramosInteres:corte.tramos||[],interesesPorCuota:corte.porVto||[],interesLiquidado:saldoIntereses,interesGenerado:saldoIntereses,actualizacionSancion:actualizacion};
      detalle.push(detalleFechaCorte);
    }
    const impuesto=saldosVto.reduce((a,v)=>a+Math.max(0,v.saldo),0);const ultimo=detalle.at(-1)||null;
    return {tipoLiquidacion:"OFICIAL",vencimientos:saldosVto,impuesto,intereses:saldoIntereses,sancion:Math.max(0,saldoSancion),total:impuesto+saldoIntereses+Math.max(0,saldoSancion),excedente:Number(excedenteTotal||0),ultimo,detalle,advertencias:[...validacion.advertencias,...advertenciasSancion,...detalle.flatMap(x=>x.tramosInteres.filter(t=>t.advertencia).map(t=>t.advertencia))],beneficiosAplicados:[...new Set(detalle.map(x=>x.tipoAplicado).filter(t=>t&&t!=="TASA DIAN"))],reglaObligacion:validacion.regla,validacionObligacion:validacion,verificacionObligacion:this.verificarImpuestoPlastico(datos),fechaCorte:fechaCorte||pagos.at(-1)?.fecha||null,suspensionIntereses:{fechaAutoAdmisorio:auto,fechaCumplimientoDosAnos:auto?this.sumarAnos(auto,2):null,fechaInicioSuspension:auto?this.sumarDias(this.sumarAnos(auto,2),1):null,fechaFinSuspension:providencia?this.sumarDias(providencia,-1):null,fechaReanudacionIntereses:providencia||null,fechaEjecutoriaProvidencia:providencia||null,aplicada:!!(auto&&providencia&&providencia>=this.sumarDias(this.sumarAnos(auto,2),1))},sancionActualizacion:{fechaBase:fechaFirmezaSancion,fechaUltimaActualizacion:detalleActualizacionSancion.at(-1)?.fechaPago||fechaFirmezaSancion,saldoOriginal:valorSancionReporte(sancionBaseOriginal),saldoFinal:valorSancionReporte(saldoSancion),actualizacionAcumulada:redondeoExceso?detalleActualizacionSancion.flatMap(x=>x.tramos||[]).reduce((a,t)=>a+Number(t.actualizacion||0),0):roundMil(Math.max(0,saldoSancion-sancionBaseOriginal)),tramos:detalleActualizacionSancion}};
  }
}
