import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const pw=await import(process.env.PLAYWRIGHT_MODULE||'playwright');const chromium=pw.chromium||pw.default.chromium;
const root=path.resolve('.'),base='http://127.0.0.1:32300';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_BIN?{executablePath:process.env.CHROMIUM_BIN}:{})});
try{
 const ctx=await browser.newContext();
 await ctx.addInitScript(()=>{window.print=()=>{};});
 await ctx.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==base)return route.abort();
  if(u.pathname==='/js/supabase-config.js')return route.fulfill({contentType:'text/javascript',body:'export const SUPABASE_URL="";export const SUPABASE_ANON_KEY="";'});
  if(u.pathname==='/datos/tasas-moratorias.json')return route.fulfill({contentType:'application/json',body:JSON.stringify([{desde:'2026-01-01',hasta:'2026-12-31',metodologia:'INTERES_SIMPLE_DIARIO',tasas:{'TASA DIAN':.2727}}])});
  const f=path.resolve(root,'.'+u.pathname);if(!f.startsWith(root+path.sep))return route.abort();
  try{return route.fulfill({contentType:({'.js':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html'})[path.extname(f)]||'application/octet-stream',body:await fs.readFile(f)});}catch{return route.fulfill({status:404,body:''});}
 });
 const p=await ctx.newPage(),errors=[],alerts=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('dialog',async d=>{alerts.push(d.message());await d.accept();});
 const l=s=>p.locator(s).first(),n=x=>Number(String(x).replace(/[^0-9-]/g,''));
 const set=async(loc,v)=>loc.evaluate((el,v)=>{el.focus();el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));el.blur();},String(v));
 await p.goto(base+'/titulos.html');await l('#estadoMotorTDJ.listo').waitFor({state:'attached',timeout:30000});
 await l('[data-k="concepto"]').selectOption({label:'VENTAS'});await set(l('[data-k="anio"]'),2026);await l('[data-k="periodo"]').selectOption('5');await l('[data-k="tieneSancion"]').selectOption('NO');
 await set(l('.cuotas-mini .fecha-campo'),'23/11/2026');await set(l('[data-v="impuesto"]'),72146371);
 await l('[data-tab="pagos"]').click();if(!await p.locator('.pagos-mini tbody tr').count())await l('[data-action="agregar-pago"]').click();
 await set(l('.pagos-mini .fecha-campo'),'23/12/2026');await set(l('[data-p="valor"]'),56526000);await set(l('[data-p="recibo"]'),'4910000000001');
 await l('[data-tab="titulos"]').click();if(!await p.locator('#tablaTitulos tbody tr').count())await l('#btnAgregarTitulo').click();
 await set(l('#tablaTitulos .fecha-campo'),'21/12/2026');await set(l('[data-t="tdj"]'),'4690000000001');await set(l('[data-t="valor"]'),17212854);
 await l('.btn-calcular-tdj:visible').click();await l('#resultadoTDJ:not([hidden])').waitFor().catch(e=>{throw Error(alerts.join(' | '),{cause:e});});
 for(const [id,value] of [['resTotalTitulos',17212854],['resAplicado',17212371],['resSaldo',0],['resEndoso',483]])assert.equal(n(await l('#'+id).textContent()),value,id);
 const [pdf]=await Promise.all([p.waitForEvent('popup'),l('.tdj-pdf:visible').click()]);await pdf.locator('main.pdf-soporte').waitFor();
 const detail=await pdf.locator('.pdf-pago .pdf-tabla .total').allTextContents();
 console.log('PDF totales',detail);
 const normalized=await pdf.locator('.pdf-pago .pdf-tabla .total').evaluateAll(els=>els.map(el=>[...el.querySelectorAll('td')].map(x=>Number(x.textContent.replace(/[^0-9-]/g,'')))));
 assert.ok(normalized.some(a=>a.at(-2)===17212371&&a.at(-1)===56443000),'TDJ cronológico en PDF');
 assert.ok(normalized.some(a=>a.at(-2)===56526000&&a.at(-1)===0),'Recibo posterior y saldo cero en PDF');
 assert.ok((await pdf.locator('.pdf-excedente').allTextContents()).some(x=>x.includes('EXCEDENTE DE TÍTULO')&&n(x)===483));
 await pdf.close();
 await p.evaluate(()=>{const old=URL.createObjectURL;URL.createObjectURL=b=>{window.__xlsx323=b;return old.call(URL,b);};});
 await l('.tdj-excel:visible').click();await p.waitForFunction(()=>window.__xlsx323);
 const rows=await p.evaluate(async()=>{const {leerXlsxPrimeraHoja}=await import('./js/importador-excel.js');return leerXlsxPrimeraHoja(window.__xlsx323);});
 assert.ok(rows.some(r=>[17212854,17212371,0,483].every((v,i)=>Number(r[i])===v)),'Excel resumen');
 assert.ok(rows.some(r=>r.includes('4690000000001')&&r.some(v=>Number(v)===17212371)&&r.some(v=>Number(v)===483)),'Excel trazabilidad');
 assert.deepEqual(errors,[]);
 console.log('323: UI, PDF y Excel coinciden; endoso $483; recibo posterior sin saldo');
}finally{await browser.close();}
