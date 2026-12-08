import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {TIPO_1419} from '../js/decreto-1419.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const dir=path.resolve(process.env.TEST_SITE_DIR||'dist');
const live=process.env.TEST_BASE_URL;
const base=live||'http://127.0.0.1:23510';
const old=process.env.EXPECT_OLD==='1';
const browser=await chromium.launch(process.env.CHROMIUM_BIN?{executablePath:process.env.CHROMIUM_BIN}:{});
try{
 const ctx=await browser.newContext();
 ctx.setDefaultTimeout(12000);
 await ctx.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.origin!==base)return route.abort();
  if(live)return route.continue();
  if(u.pathname==='/js/supabase-config.js')return route.fulfill({contentType:'text/javascript',body:'export const SUPABASE_URL="";export const SUPABASE_ANON_KEY="";'});
  const f=path.resolve(dir,'.'+u.pathname);
  if(!f.startsWith(dir+path.sep))return route.abort();
  const mime={'.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html'};
  try{return await route.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body:await fs.readFile(f)});}
  catch{return route.fulfill({status:404,body:''});}
 });
 const page=await ctx.newPage(),dialogs=[],errors=[];
 page.on('dialog',async d=>{console.error(d.message());dialogs.push(d.message());await d.accept();});
 page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
 page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
 const l=s=>page.locator(s).first();
 const set=async(locator,value)=>locator.evaluate((el,v)=>{
  el.focus();el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));el.blur();
 },value);
 const n=s=>Number(String(s||'').replace(/[^0-9-]/g,''));
 for(const multi of [false,true]){
  const k=s=>l(multi?'[data-k="'+s+'"]':'#'+s);
  await page.goto(base+(multi?'/titulos.html':'/liquidacion.html')+(live?'?v=16.33.311':''));
  await l(multi?'#estadoMotorTDJ.listo':'#estadoSistema.listo').waitFor({state:'attached',timeout:30000});
  await k('concepto').selectOption({label:(await k('concepto').locator('option').allTextContents()).find(x=>/RETENCI[ÓO]N/i.test(x))});
  await set(k('anio'),'2026');
  await k('periodo').selectOption('1');
  await k('tieneSancion').selectOption('SI');
  if(!multi)await l('#tipoLiquidacion').selectOption('PRIVADA');
  await set(k('valorSancion'),'2500000');
  await set(l(multi?'.obligacion-card .compact-grid .fecha-campo':'#fechaSancion'),'18/02/2026');
  await set(l(multi?'.cuotas-mini .fecha-campo':'.fecha-vto'),'17/02/2026');
  await set(l('[data-v="impuesto"]'),'50000000');
  await l('[data-tab="pagos"]').click();
  const pagos=[['15/07/2026',15000000,'4910000000001',''],['21/07/2026',15000000,'4910000000002','']];
  const titulos=[['18/07/2026',34099163,'','4690000000001'],['29/07/2026',14794449,'','4690000000002']];
  const regs=multi?pagos:[...pagos,...titulos];
  for(const [i,[fecha,valor,recibo,tdj]] of regs.entries()){
   const filas=page.locator(multi?'.pagos-mini tbody tr':'#tablaPagos tbody tr');
   while(await filas.count()<=i)await l(multi?'[data-action="agregar-pago"]':'#btnAgregarPago').click();
   const row=filas.nth(i), a=field=>row.locator(multi?'[data-p="'+field+'"]':'[data-k="'+field+'"]');
   if(tdj)await set(a('tdj'),tdj);
   if(recibo)await set(a('recibo'),recibo);
   await set(row.locator(multi?'.fecha-campo':'.fecha-pago'),fecha);
   await set(a('valor'),String(valor));
   if(tdj)await a('tipo').selectOption(TIPO_1419.ART9);
  }
  if(multi){
   await l('[data-tab="titulos"]').click();
   for(const [i,[fecha,valor,,tdj]] of titulos.entries()){
    await l('#btnAgregarTitulo').click();
    const row=page.locator('#tablaTitulos tbody tr').nth(i);
    await set(row.locator('[data-t="tdj"]'),tdj);
    await set(row.locator('.fecha-campo'),fecha);
    await set(row.locator('[data-t="valor"]'),String(valor));
    await row.locator('.tdj-beneficio-select').selectOption(TIPO_1419.ART9);
   }
  }
  await l(multi?'.btn-calcular-tdj:visible':'.btn-calcular-normal:visible').click();
  await l(multi?'#resultadoTDJ:not([hidden])':'[data-pane="resultados"].active').waitFor().catch(e=>{throw Error(dialogs.join(' | '),{cause:e});});
  const saldo=n(await l(multi?'#resSaldo':'#rSaldoTotalFooter').textContent());
  console.log("before export",multi,saldo);
  await page.evaluate(()=>{
   window.__pdf='';
   window.open=()=>({document:{readyState:'complete',open(){},write(html){window.__pdf=html;},close(){}},focus(){},print(){}});
  });
  await l(multi?'.tdj-pdf:visible':'#btnExportarPdf').click();
  await page.waitForFunction(()=>window.__pdf.length>0);
  const popup=await ctx.newPage();
  await popup.setContent(await page.evaluate(()=>window.__pdf));
  const windowTitle=await popup.title();
  assert.equal(windowTitle,multi?(old?"Soporte Liquidación TDJ - Títulos":"Soporte Liquidación Múltiple"):(old?"Soporte Liquidación DIAN":"Soporte Liquidación Individual"));
  const sections=await popup.locator('main.pdf-soporte > section.pdf-hoja').evaluateAll(els=>Object.fromEntries(els.map(el=>[
   el.querySelector('.pdf-titulo')?.textContent.trim(),{
    grid:Object.fromEntries([...el.querySelectorAll('.pdf-resumen-grid > div')].map(div=>[div.querySelector('b')?.textContent,div.querySelector('strong')?.textContent])),
    total:el.querySelector('tfoot th:last-child')?.textContent,rows:el.querySelectorAll('tbody tr').length,text:el.textContent
   }
  ])));
  const summary=sections['RESUMEN FINAL DE LA LIQUIDACIÓN'];
  const consolidado=sections['CONSOLIDACIÓN FINAL DE EXCEDENTES DE PAGOS'];
  const endoso=sections['RESUMEN FINAL — TÍTULOS Y ENDOSO'];
  assert.ok(summary&&consolidado&&endoso,Object.keys(sections).join(' | '));
  const e=n(endoso.grid['TOTAL ENDOSO']),ex=n(summary.grid['EXCEDENTE TOTAL']),p=n(consolidado.total),rows=consolidado.rows;
  console.log({multi,saldo,endoso:e,excedente:ex,pagos:p,rows});
  assert.equal(saldo,0);
  assert.equal(e,24367612);
  assert.equal(ex,old&&multi?0:e);
  assert.equal(p,old&&!multi?e:0);
  assert.equal(rows,old&&!multi?4:2);
  if(!old)assert.doesNotMatch(consolidado.text,/469000000000[12]/);
  if(process.env.ARTIFACT_DIR)await popup.pdf({path:path.join(process.env.ARTIFACT_DIR,(multi?'multiple':'individual')+'.pdf'),printBackground:true});
  await popup.close();
 }
 assert.deepEqual(dialogs,[]);
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
