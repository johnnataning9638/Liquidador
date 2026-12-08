import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
import {ART4_OMISA_0240,ART4_CORRECCION_0240} from '../js/beneficio-solo-sancion-306.js';
import {TIPO_1419} from '../js/decreto-1419.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=path.resolve(process.env.TEST_SITE_DIR||'dist');
const b=await chromium.launch(process.env.CHROMIUM_BIN?{executablePath:process.env.CHROMIUM_BIN}:{});
const live=process.env.TEST_BASE_URL;
const url=live||'http://127.0.0.1:23432';
const ctx=await b.newContext();
ctx.setDefaultTimeout(10000);
await ctx.route('**/*',async route=>{
 const u=new URL(route.request().url());
 if(u.origin!==url)return route.abort();
 if(live)return route.continue();
 if(u.pathname==='/js/supabase-config.js')return route.fulfill({contentType:'text/javascript',body:'export const SUPABASE_URL="";export const SUPABASE_ANON_KEY="";'});
 const f=path.resolve(dir,'.'+u.pathname);
 if(!f.startsWith(dir+path.sep))return route.abort();
 const mime={'.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'};
 try{await route.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body:await fs.readFile(f)});}
 catch{await route.fulfill({status:404,body:''});}
});
try{
const p=await ctx.newPage(),dialogs=[],errors=[];
p.on('dialog',async d=>{dialogs.push(d.message());await d.accept();});
p.on('pageerror',e=>errors.push(e.message));
const l=s=>p.locator(s).first(),num=s=>Number(String(s||'').replace(/\D/g,''));
const set=async(s,v)=>l(s).evaluate((el,v)=>{el.focus();el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));el.blur();},v);
for(const modo of ['PRIVADA','OFICIAL','TDJ','TDJ OFICIAL']){
 const tdj=modo.startsWith('TDJ');
 const casos=[
  [TIPO_1419.ART9,'10/08/2026','17/09/2026',1400000],
  [TIPO_1419.ART10_OMISO,'17/09/2026','17/09/2026',9900000],
  [TIPO_1419.ART10_CORRECCION,'19/11/2026','19/11/2026',9900000],
  ['ART. 3 DECRETO 0240 DE 2026','31/12/2025','13/03/2026',modo==='OFICIAL'?1456000:1400000],
  [ART4_OMISA_0240,'13/03/2026','13/03/2026',9900000],
  [ART4_CORRECCION_0240,'30/04/2026','30/04/2026',9900000]
 ];
 if(modo==='TDJ')casos.push([ART4_OMISA_0240,'13/03/2026','13/03/2026',9900000,true],[TIPO_1419.ART9,'10/08/2026','17/09/2026',1400000,true]);
 if(modo==='TDJ OFICIAL')casos.length=0;
 casos.push(['TASA DIAN','17/09/2026','07/07/2026',25033000,false,25413000,380000]);
 casos.push(['TASA DIAN','18/09/2026','18/07/2026',18413000,true,25413000,7000000]);
 if(tdj)casos.push([TIPO_1419.ART10_CORRECCION,'18/09/2026','18/07/2026',16413000,true,25413000,7000000,true]);
 for(const [tipo,sancion,pago,saldo,esTitulo,valorSancion=10000000,valorPago=100000,conReciboPosterior=false] of casos){
  const k=s=>tdj?'[data-k="'+s+'"]':'#'+s;
  dialogs.length=0;
  await p.goto(url+(tdj?'/titulos.html':'/liquidacion.html'));
  await l(tdj?'#estadoMotorTDJ.listo':'#estadoSistema.listo').waitFor({state:'attached',timeout:40000});
  await l(k('concepto')).selectOption('RENTA');await set(k('anio'),'2025');
  await l(k('periodo')).selectOption('1');
  await l(k('tieneSancion')).selectOption('SI');
  if(!tdj)await l('#tipoLiquidacion').selectOption(modo);
  await set(k('valorSancion'),String(valorSancion));
  await set(tdj?'.obligacion-card .compact-grid .fecha-campo':'#fechaSancion',sancion);
  if(tdj&&(tipo==='TASA DIAN'||conReciboPosterior)){
    await l('[data-modo-solo-sancion]').selectOption(modo==='TDJ OFICIAL'?'OFICIAL':'PRIVADA');
  }
  assert.equal(await l(tdj?'.cuotas-mini .fecha-campo':'.fecha-vto').inputValue(),'');
  assert.equal(await l('[data-v="impuesto"]').inputValue(),'');
  if(conReciboPosterior){
    await l('[data-tab="pagos"]').click();
    if(!await p.locator('.pagos-mini tbody tr').count())await l('[data-action="agregar-pago"]').click();
    await set('.pagos-mini .fecha-campo','19/09/2026');
    await set('[data-p="valor"]','2000000');
    await l('[data-p="tipo"]').selectOption(TIPO_1419.ART10_CORRECCION);
  }
  if(esTitulo&&tdj){
    await l('[data-tab="titulos"]').click();
    await l('#btnAgregarTitulo').click();
    await set('#tablaTitulos [data-t="tdj"]','306000001');
    await set('#tablaTitulos .fecha-campo',pago);
    await set('#tablaTitulos [data-t="valor"]',String(valorPago));
    await l('#tablaTitulos .tdj-beneficio-select').selectOption(tipo);
  }else{
  await l('[data-tab="pagos"]').click();
  if(!await p.locator(tdj?'.pagos-mini tbody tr':'#tablaPagos tbody tr').count())await l(tdj?'[data-action="agregar-pago"]':'#btnAgregarPago').click();
  if(esTitulo)await set('[data-k="tdj"]','308000001');
  await set(tdj?'.pagos-mini .fecha-campo':'.fecha-pago',pago);
  await set(tdj?'[data-p="valor"]':'[data-k="valor"]',String(valorPago));
  await l(tdj?'[data-p="tipo"]':'[data-k="tipo"]').selectOption(tipo);
  if(tdj)await l('[data-tab="titulos"]').click();
  }
  await l(tdj?'.btn-calcular-tdj:visible':'.btn-calcular-normal:visible').click();
  await l(tdj?'#resultadoTDJ:not([hidden])':'[data-pane="resultados"].active').waitFor().catch(e=>{throw Error(modo+' '+tipo+' '+dialogs.join(' | '),{cause:e});});
  const resultado=num(await l(tdj?'#resSaldoSancion':'#rSaldoSancion').textContent());
  // La revisión de IPC oficial del fixture usa los parámetros reales del sitio.
  if(modo==='OFICIAL'&&tipo.includes('ART. 3 DECRETO 0240'))assert.ok(resultado>=1400000&&resultado<1550000,String(resultado));
  else assert.equal(resultado,saldo,modo+' '+tipo+' '+JSON.stringify(dialogs));
  assert.equal(num(await l(tdj?'#resSaldoImpuesto':'#rSaldoImpuesto').textContent()),0);
  assert.equal(num(await l(tdj?'#resSaldo':'#rSaldoTotalFooter').textContent()),resultado);
  assert.deepEqual(dialogs,[]);
  console.log(modo,tipo,resultado);
 }
}
assert.deepEqual(errors,[]);
}finally{await b.close();}
