import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(process.env.TEST_SITE_DIR||'dist');
const live=process.env.TEST_BASE_URL;
const origin=live||'http://127.0.0.1:23512';
const browser=await chromium.launch();
try{
  const context=await browser.newContext();
  await context.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(live)return route.continue();
    if(url.pathname==='/js/supabase-config.js')return route.fulfill({contentType:'text/javascript',body:'export const SUPABASE_URL="";export const SUPABASE_ANON_KEY="";'});
    const file=path.resolve(root,'.'+url.pathname);
    if(!file.startsWith(root+path.sep))return route.abort();
    try{return await route.fulfill({contentType:{'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css'}[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});}
    catch{return route.fulfill({status:404,body:''});}
  });
  const page=await context.newPage(),alerts=[],errors=[];
  page.on('dialog',async dialog=>{alerts.push(dialog.message());await dialog.accept();});
  page.on('pageerror',err=>errors.push(err.message));
  const first=s=>page.locator(s).first();
  const cop=async(input,expected)=>{
    const handle=await input.elementHandle();
    await page.waitForFunction(([el,n])=>el.value.replace(/[^\d-]/g,'')===String(n),[handle,expected],{timeout:1500});
    await handle.dispose();
  };
  const escribir=(input,text)=>input.evaluate((el,value)=>{
    el.focus();
    el.value=value;
    el.dispatchEvent(new InputEvent('input',{bubbles:true,data:value}));
  },text);
  const digitarImporte=async(input,text)=>{
    await escribir(input,text);
    await input.dispatchEvent('change');
    await input.blur();
  };
  async function operacion(input,text,expected,key){
    await escribir(input,text);
    assert.equal(await input.inputValue(),text,'No evaluar mientras se está digitando');
    if(key)await input.press(key);else await input.blur();
    await cop(input,expected);
  }
  for(const multiple of [false,true]){
    await page.goto(origin+(multiple?'/titulos.html':'/liquidacion.html')+(live?'?v=16.33.312':''));
    await first(multiple?'#estadoMotorTDJ.listo':'#estadoSistema.listo').waitFor({state:'attached',timeout:30000});
    const cuota=first('[data-v="impuesto"]');
    assert.equal(await cuota.inputValue(),'');
    await operacion(cuota,'10 + 10 + 10 - 15',15,'Enter');
    await operacion(cuota,'10 + 5 * 2',20);
    await operacion(cuota,'20 - 20',0,'Tab');
    await digitarImporte(cuota,'');
    assert.equal(await cuota.inputValue(),'','Un campo vacío sigue vacío');
    await digitarImporte(cuota,'1234567');
    await cop(cuota,1234567);
    const alertsPrevios=alerts.length;
    await operacion(cuota,'10 / 0',1234567,'Enter');
    assert.equal(alerts.length,alertsPrevios+1);
    assert.match(alerts.at(-1),/dividir por cero/i);
    await first('[data-tab="pagos"]').click();
    const tabla=multiple?'.pagos-mini':'#tablaPagos';
    const agregar=multiple?'[data-action="agregar-pago"]':'#btnAgregarPago';
    const valor=multiple?'[data-p="valor"]':'[data-k="valor"]';
    if(!await first(tabla+' '+valor).count())await first(agregar).click();
    const pago=first(tabla+' '+valor);
    await operacion(pago,'1.000.000 + 500.000 / 2',1250000,'Tab');
    await operacion(pago,'0,7 × 90',63,'Enter');
    await operacion(pago,'100 / 4',25);
    let titulo;
    if(multiple){
      await first('[data-tab="titulos"]').click();
      if(!await first('#tablaTitulos [data-t="valor"]').count())await first('#btnAgregarTitulo').click();
      titulo=first('#tablaTitulos [data-t="valor"]');
    }else{
      await first(agregar).click();
      const fila=page.locator('#tablaPagos tbody tr').last();
      await digitarImporte(fila.locator('[data-k="tdj"]'),'4690000000001');
      titulo=fila.locator('[data-k="valor"]');
    }
    await operacion(titulo,'50 + 50',100,'Enter');
    await operacion(titulo,'25 - 20',5);
    await operacion(titulo,'25 -',5,'Tab');
    assert.match(alerts.at(-1),/operación/i);
    await operacion(titulo,'20-20',0);
    if(multiple){
      await first('#btnAgregarTitulo').click();
      await operacion(first('#tablaTitulos [data-t="valor"]'),'2000 + 500',2500,'Tab');
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Cuotas, pagos y títulos: Individual y Múltiple; Enter, Tab, salida, precedencia, valores normales, cero y errores.');
}finally{await browser.close();}
