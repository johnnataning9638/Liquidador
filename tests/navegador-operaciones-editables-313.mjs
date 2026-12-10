import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(process.env.TEST_SITE_DIR||'dist');
const live=process.env.TEST_BASE_URL;
const origin=live||'http://127.0.0.1:23513';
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
  const focus=async(input,esperado)=>{
    await input.focus();
    assert.equal(await input.inputValue(),esperado,'Al regresar se ve la operación, no el resultado');
  };
  const volverYEditar=async(input,primera,segunda,n1,n2)=>{
    await operacion(input,primera,n1,'Enter');
    await input.blur();
    await focus(input,primera);
    await operacion(input,segunda,n2,'Enter');
    await input.blur();
    await focus(input,segunda);
    await input.blur();
    await cop(input,n2);
  };
  for(const multiple of [false,true]){
    await page.goto(origin+(multiple?'/titulos.html':'/liquidacion.html')+(live?'?v=16.33.313':''));
    await first(multiple?'#estadoMotorTDJ.listo':'#estadoSistema.listo').waitFor({state:'attached',timeout:30000});
    const cuota=first('[data-v="impuesto"]');
    const sancion=first(multiple?'[data-k="valorSancion"]':'#valorSancion');
    await first(multiple?'[data-k="tieneSancion"]':'#tieneSancion').selectOption('SI');
    await volverYEditar(cuota,'10 + 10','10 + 10 + 5',20,25);
    await volverYEditar(sancion,'800.000 + 200.000','800.000 + 200.000 + 500.000',1000000,1500000);
    await focus(sancion,'800.000 + 200.000 + 500.000');
    const previo=alerts.length;
    await operacion(sancion,'800.000 / 0',1500000,'Enter');
    assert.equal(alerts.length,previo+1);
    await sancion.blur();
    await focus(sancion,'800.000 + 200.000 + 500.000');
    await digitarImporte(sancion,'1500000'); // Mismo resultado, pero digitado directamente.
    await sancion.focus();
    await cop(sancion,1500000);
    await sancion.blur();
    await operacion(cuota,'20-20',0,'Tab');
    await focus(cuota,'20-20');
    await cuota.blur();
    await cop(cuota,0);
    // Remontar las tablas conserva expresiones de la fila existente.
    await first(multiple?'[data-action="agregar-cuota"]':'#btnAgregarCuota').click();
    await focus(cuota,'20-20');
    await cuota.blur();
    await first('[data-tab="pagos"]').click();
    const tabla=multiple?'.pagos-mini':'#tablaPagos';
    const agregar=multiple?'[data-action="agregar-pago"]':'#btnAgregarPago';
    const valor=multiple?'[data-p="valor"]':'[data-k="valor"]';
    if(!await first(tabla+' '+valor).count())await first(agregar).click();
    const pago=first(tabla+' '+valor);
    await volverYEditar(pago,'8.000 + 2.000','8.000 + 2.000 - 500',10000,9500);
    await first(agregar).click();
    await focus(pago,'8.000 + 2.000 - 500');
    await pago.blur();
    let titulo;
    if(multiple){
      await first('[data-tab="titulos"]').click();
      await first('#btnAgregarTitulo').click();
      titulo=first('#tablaTitulos [data-t="valor"]');
    }else{
      const fila=page.locator('#tablaPagos tbody tr').last();
      await digitarImporte(fila.locator('[data-k="tdj"]'),'4690000000001');
      titulo=fila.locator('[data-k="valor"]');
    }
    await volverYEditar(titulo,'40 + 60','40 + 60 + 50',100,150);
  }
  assert.deepEqual(errors,[]);
  console.log('Operaciones editables en cuotas, pagos, títulos y sanción en ambos módulos.');
}finally{await browser.close();}
