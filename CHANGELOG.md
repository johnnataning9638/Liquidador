## 16.33.323 · 2026-12-24

- TDJ privada ordinaria: conservar el monto exacto del título cuando el redondeo hacia abajo deja hasta $1.000 de saldo, siempre que la simulación cronológica exacta cierre la deuda y preserve los recibos. Caso de referencia: título $17.212.854, aplicación $17.212.371, endoso $483; recibo posterior $56.526.000 íntegro, saldo cero. No cambia fórmulas, individual, SIMPLE, beneficios ni TDJ mínimos.
- Reversión: commit base 17197a2c6a5e6f34dd61da91dbdf8f8ff9066623.

## 16.33.322 · 2026-12-23

- DIAN individual oficial ordinaria: conservar precisión entre vigencias y redondear por exceso al millar únicamente al terminar la actualización del pago o corte. Conciliar trazas y soportes. Casos sintéticos de referencia: $253.109.000 y $6.002.000. Sin cambios de IPC, días, fórmula, privada, SIMPLE, TDJ, intereses ni beneficios.
- Reversión: commit base c4916b7b5a769119c2470783f3027a91cf4ed05c.

## 16.33.321 · 2026-12-23

- DIAN individual, liquidación oficial ordinaria: redondear al millar habitual el incremento anual de sanción y por exceso el saldo resultante. Conservar el saldo sin actualización y los múltiplos exactos. Caso de referencia: $5.341.050 a $6.002.000. Trazabilidad exacta y explicación en PDF/Excel; no cambia privada, SIMPLE, TDJ, intereses ni beneficios.
- Reversión: commit base 5a8124dce2d4538c1e3f4c28ed0a9a35fb0b700a.

## 16.33.320 · 2026-12-23

- DIAN y TDJ: en liquidación privada con vencimiento anterior al 26/12/2012, todos los tramos de interés simple y compuesto usan 365/366 según el año de cada pago, título o fecha de corte informativa. Se conservan tasas históricas, segmentación, redondeos, beneficios y proporcionalidad; sin cambios de cálculo en oficial ni privada moderna.
- Reversión: commit base 7e1608653466e480a57718bce325cbf4dd6e4097.

## 16.33.319 · 2026-12-23

- DIAN y TDJ: títulos mayores de $1.000 antes o en el primer vencimiento de obligaciones privadas ordinarias de 1–3 cuotas participan en la misma proporción impuesto/sanción que los pagos. Sin causación de intereses antes o en vencimiento. Se preservan prioridad, cronología, régimen SIMPLE, liquidación oficial y títulos de cuantía mínima.
- Reversión: commit base 53651211caa53d3056554be9229267deebb711a7.

## 16.33.318 · 2026-12-22

- Liquidación oficial individual: divisor anual de la fecha real del pago o corte en todos los tramos; mantiene tasa de pago, factor, días, suspensión y redondeo a miles. Privada, SIMPLE y TDJ sin modificaciones de cálculo.
- Reversión: commit base b1638aa8d128303a780b86301c49076b7615934f.

## 16.33.317 · 2026-12-22

- Tasa de fecha de pago en ambos tramos de liquidación oficial individual; privada, SIMPLE y múltiple intactos.

## 16.33.316 · 2026-12-22

- Importación PDF 1116: reconoce PRODUCTOS ULTRAPROCESADOS y saldo IMPUESTO A LOS PROD (113), exclusivamente para el impuesto correspondiente. Lector compartido DIAN/TDJ, sin cambios de cálculo, parámetros tributarios ni Supabase.
- Prueba de regresión con datos sintéticos y verificación local del PDF original, sin publicar datos del contribuyente.
- Reversión: commit base 1cf83c887d5f5afe0d9ceeff524e1615d103a622.

## 16.33.315 · 2026-12-17

- PDF individual y múltiple: los resúmenes de liquidación, excedentes, títulos y avisos comparten hoja cuando caben. Se preserva el salto inicial y la paginación dinámica para tablas extensas, sin cambios de cálculos ni estructura de detalle.
- Reversión: commit base 60d0b511ccb1cc8c60c04debaa0b50d6b177539f.

## 16.33.314 · 2026-12-17

- PDF individual y múltiple: altura dinámica y continuación de tablas en páginas sucesivas, sin recortar filas ni repetir totales. Se mantienen las plantillas, distribución, encabezados, colores, cálculos y la exportación Excel.
- Reversión: commit base 904cce7afaee83a5113ac01216fb68d0bf01a421. Sin cambios de datos ni Supabase.

## 16.33.313 · 2026-12-09

- Cuotas, pagos, títulos y sanción muestran la operación editable al enfocar el campo en ambos módulos. Al confirmar vuelven a mostrar el importe; los cálculos, exportaciones y guardados reciben el valor numérico. Las operaciones se conservan en la sesión de captura, no se guardan en los soportes.

## 16.33.312 · 2026-12-09

- Cuotas, pagos y títulos de ambos módulos aceptan cadenas de suma, resta, multiplicación y división al presionar Enter o salir del campo. Los importes normales y el motor mantienen su comportamiento.

## 16.33.311 · 2026-12-08

- Las ventanas de exportación PDF se titulan «Soporte Liquidación Individual» y «Soporte Liquidación Múltiple». Conservan el prefijo NIT, el contenido PDF y todos los cálculos.

## 16.33.310 · 2026-12-08

- PDF múltiple: el resumen final suma excedentes de pagos y endoso autorizado por el resultado, sin duplicar títulos. PDF individual: el consolidado de pagos excluye títulos, conservados en su cuadro de endoso. Sin cambios de cálculo.

## 16.33.309 · 2026-12-08

- Distingue los títulos temporales en cero de las consultas de beneficios cuando solo hay sanción. Conserva la prioridad de pagos y las validaciones de fechas para pagos y títulos reales.

## 16.33.308 · 2026-12-08

- Abona títulos anteriores a la fecha de sanción cuando no hay cuota de impuesto. Conserva la prioridad de pagos, las fórmulas de actualización y los requisitos de beneficios.

## 16.33.307

- Abona los pagos anteriores a la fecha de sanción cuando no hay cuota de impuesto. Individual y múltiple, privada y oficial; sin cambiar títulos, validación de beneficios ni la fórmula de actualización.

## 16.33.306 · 2026-12-08

- Habilita beneficios 1419 y 0240 para obligaciones con solo sanción y cuota en blanco. El funcionario verifica y elige mora, omisa o corrección. Conserva la actualización de sanción y el tratamiento con impuesto.

## 16.33.305 — 2026-12-06
- DIAN individual: ocultar avisos informativos del calendario cuando no haya fecha disponible; conservar consulta válida, fechas importadas, validaciones, motores y TDJ. Reversión: 6b1388d.

## 16.33.304 — 2026-12-04
- Solo sanción sin impuesto ni vencimiento: conservar cada peso de pagos y TDJ entre actualizaciones anuales; privada y oficial. Sin cambios en liquidaciones con cuotas, SIMPLE, parámetros ni Supabase.

## 16.33.303 — 2026-12-04
- PDF DIAN y TDJ (ordinario y SIMPLE): obligación, año y período en la consolidación final de excedentes de pagos; encabezado Recibo de pago. Sin cambios de importes, títulos ni cálculos.
- Reversión: commit base fad9ecb. Sin migraciones Supabase.

## 16.33.302 — 2026-12-02
- Importación PDF 1116: reconoce Impuesto a la Riqueza, incluso descripción truncada, saldo 101 condicionado al concepto Riqueza. Ambos módulos comparten lector. Sin cambios de motor ni Supabase.

## 16.33.301 — 2026-11-30
- Privada ordinaria: pagos normales anteriores o iguales al primer vencimiento incluyen impuesto y sanción en la proporcionalidad, sin intereses antes de mora. Se conservan SIMPLE, oficial y reglas de títulos.

## 16.33.300 — 2026-11-27
- Importación PDF 1116: reconoce PRODUCTOS PLASTICOS y el concepto de saldo IMPUESTO NACIONAL P (111), exclusivamente para dicho impuesto. Ambos módulos comparten el lector. Sin cambios de cálculo, reglas tributarias ni Supabase.
- Regresión de identificación, capital, fecha y rechazo de conceptos ajenos; reversión mediante el commit base 00ec5b9.

## 16.33.299 — 2026-11-23
- Nota de responsabilidad en el inicio, debajo de los módulos, y encima de las pestañas de DIAN y TDJ. Estilo oscuro en inicio y claro en ambos liquidadores; texto accesible y adaptable a móvil.
- Cambio exclusivamente de presentación y versionado. Sin alteraciones de cálculos, parámetros, beneficios, importaciones, exportaciones o Supabase. Regresión de alcance y permanencia de la nota.
- Auditoría: reconciliadas las huellas de app y core TDJ con el código de producción 16.33.298 (los valores anteriores correspondían a 16.33.286, commit 074c8a6); se conservan las referencias históricas. Los controles históricos revierten solo instantáneas exactas previamente aprobadas y los controles de caché leen la versión vigente. Ningún cambio operativo.

## 16.33.298 — 2026-11-22
- PDF individual y múltiple: el capital base explícito de una cuota cancelada permanece en cero; no se sustituye por el impuesto original. Cambio exclusivo de presentación, sin alterar motores, intereses, proporcionalidad ni Supabase.
- Regresión específica de 1 a 6 cuotas para ambos módulos.

## 16.33.297 — 2026-11-18 (preparación; pendiente integración multimedia y despliegue)
- Inicio: sección «INSTRUCCIONES DEL LIQUIDADOR» en el encabezado de MÓDULOS, con accesos al instructivo, Liquidación individual y Liquidación múltiple, cada uno en una pestaña independiente.
- Nuevos visores `recursos/instructivo.html` y `recursos/video.html`, con diseño adaptable y reproductor HTML5. El visor PDF oculta controles de descarga, pero no puede impedir por completo guardar el recurso desde el navegador.
- Videos derivados del tutorial original: individual 389,57 s; múltiple 483,92 s. Cada tutorial presenta solo su modalidad, incluye un tercer ejercicio de proyección explicado con capturas originales del aplicativo y conserva un cierre específico sobre beneficios, TIM, IPC y sanciones. PDF de 13 páginas. Los nuevos tramos son demostraciones explicativas sobre capturas reales, no grabaciones de una nueva operación en vivo del aplicativo.
- Versión visible, parámetros de caché, `version.json` y `runtime-manifest.json` ajustados a 16.33.297. Sin modificaciones de los motores tributarios, pagos, TDJ, importaciones, exportaciones o configuración Supabase.
- Auditoría de archivos locales: ambos MP4 contienen H.264 + AAC y decodifican sin errores con FFmpeg; PDF legible de 13 páginas; ZIP de 3 archivos sin errores CRC.
- Los tres recursos ya están incorporados al repositorio. Se deben verificar rutas, construcción y resultados de CI antes de la publicación.
- Supabase: el proyecto Liquidador figura ACTIVE_HEALTHY, sin migración necesaria. Render: despliegue pendiente de selección de workspace y de completar archivos.

### Auditoría complementaria (2026-11-18)
- Workspace Render confirmado: `AI-Liquidador`; servicio `liquidador-de-obligaciones-tributarias`, publicación automática desde `main`, último despliegue LIVE de 16.33.296.
- `runtime-manifest.json` exige los tres binarios; test `tests/recursos-ayuda-297.mjs` integrado al flujo `audit-estabilidad.yml` para comprobar presencia y firmas del PDF/MP4. Comprueba existencia, estructura y firmas de recursos.
- GitHub Actions: regresión de limpieza global TDJ y de importadores decimales aprobadas; otras tres suites presentan fallos, dos de ellos ya presentes en `main` antes de esta rama. No se declaran aprobadas las regresiones globales.
- Código de `js/tdj.js`: cambiaron exclusivamente los parámetros `?v=16.33.297` de las importaciones y la navegación de reinicio; no se modificó ningún algoritmo tributario.
- La publicación en Render sigue sujeta a revisión de CI y pruebas web. No se actualizaron tablas, funciones ni otros objetos Supabase.

### Validación de carga GitHub (2026-11-19)
- Se recibieron videos llamados `Tutorial_liquidador_individual_25MB.mp4` y `Tutorial_liquidador_multiple_25MB.mp4` (23.206.326 y 22.949.736 bytes); sus blobs se asociaron a los nombres correctos requeridos por los visores, sin alterar los bytes.
- El usuario confirmó expresamente que estos dos MP4 son los correctos y definitivos. La diferencia de tamaño respecto a una compresión previa no implica error.
- El test verifica existencia, tamaño mínimo, firmas de archivo y concordancia de rutas, sin imponer huellas de un paquete distinto.
- Las ejecuciones nuevas de GitHub confirman aprobadas las regresiones de limpieza TDJ e importadores decimales; el proceso de publicación debe evaluar los fallos históricos de CI.

### Pruebas de integración de recursos confirmados (2026-11-19)
- El usuario confirmó que los dos videos subidos al repositorio son los recursos definitivos. Los nombres se normalizaron sin alterar su contenido.
- La validación `tests/recursos-ayuda-297.mjs` finalizó correctamente en GitHub Actions: archivos presentes, firmas y rutas coincidentes.
- Validación sintáctica JavaScript y construcción de Render `node scripts/preparar-sitio.mjs`: **aprobadas**; los cinco archivos de visualización/media se copiaron correctamente a `dist/recursos/`.
- Regresiones de limpieza global TDJ e importadores decimales: **aprobadas**.
- Las suites de auditoría general e importación sin IA siguen fallando debido a pruebas de versiones heredadas, también identificadas en la rama `main`. Por política del repositorio, no se publica producción hasta aclarar estos bloqueos.

## 16.33.296 — 2026-11-12
- Sincronización de versión de ambos módulos (individual y múltiple), sus referencias de caché y metadatos.
- Sin cambios en cálculos, importaciones, exportaciones, reglas ni funcionalidad.
- Versión anterior de referencia: 16.33.295; revisión base: fddb9fe9735aeed5779f2eb4bde9a9af7e031345.

## 16.33.286 — 2026-11-06
- Exportaciones PDF y Excel de liquidación individual y múltiple: NIT registrado al inicio del nombre, sin duplicación y sin marcador SIN_NIT cuando falta.
- Se conservan las liquidaciones, datos, cálculos y formato de los documentos; el PDF utiliza el título de impresión para sugerir el nombre de archivo.

## 16.33.285 — Lectura del código compacto en Microsoft Print to PDF (2026-11-04)

- Reconoce imágenes del código compacto reducidas y comprimidas por la impresora PDF de Windows. Verifica la firma y la integridad antes de recuperar los datos.

## 16.33.284 — Código compacto al final del PDF (2026-11-04)

- Añade un código de recuperación de 12 mm a la derecha, después del último resumen de DIAN y TDJ, cuando los datos comprimidos caben en un código.
- Conserva las referencias internas para los archivos de mayor tamaño y la lectura de los formatos de recuperación anteriores y del formulario 1116.

## 16.33.283 — Recuperación PDF sin código visible (2026-11-04)

- Guardar como PDF desde Chromium conserva los datos de recuperación como referencias internas sin añadir páginas ni elementos visibles.
- Se siguen leyendo los PDF previos con la matriz de recuperación y el Generador de Cuotas 1116.

## 16.33.282 — Recuperación desde PDF (2026-11-04)

- Los soportes DIAN y TDJ incorporan páginas de recuperación con los datos de captura.
- Importar PDF recupera la primera obligación en DIAN y todas en TDJ, con los títulos originales.
- El Generador de Cuotas mantiene su reconocimiento y destino habitual. Los PDF anteriores sin bloque de recuperación no se restauran por esta ruta.

## 16.33.281 — Art. 45 Ley 2155: tasa visible TDJ (2026-11-03)

- Títulos TDJ muestran la tasa final exacta de la tabla reducida de 2021 que ya usa el motor, con dos decimales y sin recalcularla desde TIM.
- Si falta fecha TDJ se solicita ingresarla; si la fecha no tiene tasa parametrizada se informa claramente, sin usar tasa DIAN como sustituto.
- Prueba cruzada de los once meses contra el motor vigente; cálculos, beneficios, sanciones, pagos y exportaciones intactos.

## 16.33.280 — Equivalencia RETENCIÓN en importación PDF (2026-11-03)

- Los generadores de cuotas 1116 de retención en la fuente admiten filas con descripción IMPUESTO o RETENCIÓN para capturar el valor del tributo.
- Se conservan la validación de naturaleza débito, cuotas, fecha, pesos, sanción, rechazo de conceptos no reconocidos y los destinos de importación.
- Sin cambios a motores matemáticos, beneficios, pagos, títulos, exportaciones ni Supabase.

## 16.33.279 — Pegado y destino de importación (2026-11-03)

- DIAN y TDJ: pegado de texto o tablas de Excel en todos los recuadros, incluso al sustituir un PDF pendiente; se conserva arrastrar/pegar PDF.
- TDJ: PDF en Datos/Pagos respeta el selector de cada pestaña; Títulos tiene selector PDF propio cuando hay varias obligaciones.
- Una obligación: asignación automática. Dos o más: elección explícita obligatoria; sin asignación automática por coincidencia.
- Sin cambios a motores, beneficios, cálculos, PDF de resultados, exportaciones ni Supabase.

## 16.33.278 — PDF sin rótulo DIAN (2026-11-03)

- Eliminado el rótulo DIAN del extremo izquierdo de los encabezados PDF: detalle, cortes, solo sanción, resúmenes, excedentes y cierre TDJ.
- Ambos módulos, SIMPLE/ordinario y privada/oficial. Se conservan títulos centrados, fecha y estructura de la página.
- Sin cambios de cálculo, parámetros, beneficios, importación, Excel ni Supabase.

## 16.33.277 — Beneficio en el cuadro principal (2026-11-02)

- Fecha y beneficio con valor vacío/cero se reflejan directamente en deuda y saldo, con aplicado cero, como con $1 sin descontar ese peso.
- DIAN privada, oficial y TDJ usan el mismo resultado en pantalla, PDF y Excel; eliminado el resumen adicional de beneficio.
- Consultas independientes y pagos/títulos reales preservados; no cambia la fórmula oficial 275 ni los parámetros.

## 16.33.276 — Proyección con beneficio sin abono (2026-11-02)

- Fecha y beneficio con valor cero o vacío generan una proyección independiente de impuesto, intereses, sanción y total a pagar.
- Conserva aplicado y excedente en cero. No modifica saldos contables, pagos reales, títulos ni otras consultas.
- DIAN privada, oficial y TDJ muestran la misma proyección en pantalla, PDF y Excel; los datos originales se conservan para reimportación.
- Reutiliza las reglas vigentes de cada motor, incluidos actualización oficial 275, mínimos, beneficios y suspensión de intereses. Una consulta inválida se informa sin sustituir su beneficio por tasa DIAN.

## 16.33.275 — Fórmula de sanción oficial (2026-11-02)

- Opción Oficial: SA = VS × (1 + IPC/365)^n, sin redondear la tasa diaria, con redondeo monetario al millar por actualización.
- Mantiene Fecha sanción como base y aplica el 1 de enero siguiente. Primer tramo hasta el 31 de diciembre, excluyendo el día inicial; siguientes años completos de 365/366 días.
- Conserva IPC del año anterior, saldos, exclusión de años ya aplicados, sanción mínima, beneficios y suspensión de intereses.
- PDF y Excel muestran fórmula, período y días reales. Motor privado intacto. No representa un cambio de fecha base ni una nueva interpretación normativa.

## 16.33.274 — Importación exclusivamente PDF (2026-11-02)

- Botón Importar PDF en las seis pestañas DIAN/TDJ; se exige adjuntar el Generador de Cuotas y se mantiene el azul claro.
- Retirada completa del lector web DIAN, complemento, descarga y mensajes relacionados. Sin instalaciones adicionales.
- Lectura PDF local de identificación, impuesto, cuotas y sanción; conserva los pagos existentes, los importadores habituales y los cálculos.
- Documento sin impuesto permite solo sanción sin cuota ficticia. Se conserva la limpieza del adjunto y la selección de destino TDJ.

## 16.33.273 — Importación independiente web y PDF (2026-11-02)

- Botón azul claro Importar web - PDF en las seis pestañas DIAN/TDJ, reutilizando los recuadros existentes.
- Generador 1116 leído localmente: identificación, impuesto, año, período, cuotas y sanción; fechas del PDF prioritarias, solo sanción sin cuota ficticia.
- Complemento opcional para leer la obligación abierta DIAN al pulsar el botón: recibos de Documentos Fuente sin descargas, duplicados ni mezcla de contribuyentes.
- Archivo transitorio liberado al importar; Importar habitual lo descarta. Motores, reglas, texto/Excel y Supabase intactos.
- Validación de identidad, destinos TDJ, importes y fechas; errores sin aplicar lecturas parciales. Documentación y límites en docs/importacion-web-pdf-273.md.

## 16.33.272 — Orden cronológico de beneficios (2026-11-02)

- Consulta DIAN y TDJ ordenada por fecha de inicio de aplicación, del más reciente al más antiguo.
- Orden único para seleccionables y automáticos; los filtros y los beneficios futuros conservan el mismo criterio.
- Variantes sin fecha propia usan la referencia documentada del mismo beneficio; registros sin fecha al final, sin inventar vigencias. Empates estables.
- Sin cambios en el registro normativo, fórmulas, tasas, cálculos ni Supabase.

## 16.33.271 — Carga de parámetros TDJ (2026-11-02)

- Corrige el ReferenceError al dibujar el panel de tasas TDJ: se presenta la TIM de cada fila, sin consultar un pago u obligación inexistentes.
- La inicialización puede completar los paneles TIM/IPC y mostrar el indicador verde; los fallos reales de carga conservan su estado de error.
- Prueba de navegador del estado del indicador, excepciones atrapadas, histórico de tasas completo, IPC y cálculo TDJ; comparación con DIAN.
- Fórmulas, motores, fuentes de parámetros, beneficios y Supabase intactos. Cambio de presentación trazable y reversible.

## 16.33.270 — Reinicio de filtros de Beneficios (2026-11-02)

- Al reabrir la consulta en DIAN y TDJ, se borra la búsqueda, se selecciona Todos y se muestra el catálogo completo desde el inicio.
- Verificado al cerrar con el botón, Escape o el fondo de la ventana.
- Sin cambios en beneficios, cálculos, importaciones, exportaciones ni Supabase.

## 16.33.269 — Consulta de beneficios DIAN y TDJ (2026-11-02)

- Botón Beneficios a la izquierda del indicador de parámetros en ambos liquidadores; ventana con búsqueda, filtros, cuatro columnas, fuentes oficiales y condiciones.
- Catálogo generado desde datos/beneficios.json: 12 opciones seleccionables y 3 tratamientos automáticos. Incluye la opción histórica IBC + 2 identificada como el mismo beneficio.
- Cada registro nuevo aparece automáticamente en la consulta. Una opción nueva del selector sin ficha también se muestra con sus condiciones pendientes; las reglas automáticas nuevas deben registrarse en la misma fuente.
- Metadatos de consulta separados de las propiedades de cálculo; motores, tasas, importadores, exportaciones, datos de liquidación y Supabase intactos.
- Consulta accesible por teclado, cierre con Escape y retorno de foco, desplazamiento móvil y reintento de carga.

## 16.33.268 — Ley 2155 artículos 45 y 48 (2026-10-29)

- Art. 45: activar reducción del 20 % de sanción con piso mínimo legal 2021 en liquidación privada y oficial, una sola vez por obligación; preserva el cálculo previo de interés IBC reducido.
- Art. 48 parágrafo 2: IBC certificado SFC 2021-09 a 2022-03 sobre pagos efectivos desde 14/09/2021 hasta 31/03/2022, solo en vencimientos exigibles al 30/06/2021 como criterio conservador de elegibilidad; obligaciones mixtas se evalúan por cuota. Otros beneficios seleccionados se preservan.
- Retira la selección manual del art. 48 en DIAN y TDJ, mantiene la importación histórica de tipos y la evidencia del motivo en notas de resultados/PDF.
- Pruebas matemáticas nuevas para ambos motores y ventanas; diferencias del motor documentadas con fixture reversible, hashes nuevos y referencia histórica intacta.
- La existencia de mérito ejecutivo, los demás requisitos de favorabilidad en cobro y la validez del beneficio deben verificarse con la documentación del expediente; la fecha de vencimiento no sustituye un concepto jurídico.

## 16.33.267 — 2026-10-29

- Aplicación automática Ley 2010 art.120 par.2: pagos reales 27/12/2019–21/05/2020 sobre vencimientos anteriores al 27/12/2019, usando IBC certificado + 2 puntos.
- Caso abc: 20,910%, intereses 352.000 y excedente 2.648.000; redondeo e imputación conservados.
- Vista TDJ alineada con IBC general del Decreto 688; se conserva el 50% exclusivamente manual. Tasas por cuota en obligaciones mixtas, sin inferir elegibilidad por el año gravable.

## 16.33.266 — 2026-10-29

- Agregada opción manual DECRETO 688 — ART. 1 — 50% INTERÉS CORRIENTE en DIAN, pagos TDJ y títulos por obligación.
- IBC certificado mensual × 50%, con precisión de 9,095% para mayo de 2020. Elegibilidad a cargo del funcionario; fechas válidas 22/05–30/11/2020.
- Selección conservada al importar y exportar Excel; tipo y tasa visibles en PDF. Sin reducción de sanción ni aplicación automática del 50%; tratamiento general IBC, TIM y otros beneficios conservados.

## 16.33.265 — 2026-10-29

- Incorporada tabla interna independiente de IBC de consumo y ordinario: 25 meses de diciembre de 2019 a diciembre de 2021, sin puntos adicionales ni descuentos.
- Cotejo exacto con certificado histórico oficial SFC: tasas, vigencias, fechas y resoluciones; huella SHA-256 y filas de origen conservadas.
- Conciliadas 7 tasas IBC del Decreto 688 y 11 tasas reducidas del artículo 45 de la Ley 2155 con su redondeo vigente.
- Motores y parámetros existentes sin cambios; esta versión no activa las nuevas reglas automáticas ni la selección del 50%. Supabase sin modificaciones.

## 16.33.264 — 2026-10-29

- DIAN: retirados Sanción mínima del año y Beneficio sanción.
- TDJ: retirados Beneficio sanción y Valor sanción con beneficio; cuotas inmediatamente debajo de los campos principales.
- Eliminadas funciones, eventos y estado exclusivos de estos controles. Los archivos Excel conservan las posiciones heredadas mediante columnas reservadas vacías e ignoran el dato retirado al importar.
- Sin cambios en motores, reglas por pago, IPC, TIM ni datos y actualización automática UVT en Supabase.

## 16.33.263 — 2026-10-28

- Histórico oficial de sanción mínima ampliado de 21 a 39 años (1988–2026), con los 21 importes previos idénticos y sin inventar UVT anteriores a 2006.
- Tabla central `uvt_liquidador` con trazabilidad, restricciones de integridad, lectura pública de años vigentes e inserción exclusiva del servidor. DIAN y TDJ consultan la misma fuente con respaldo local y caché de parámetros verificados.
- Actualizador anual DIAN: precarga de diciembre, primeros diez días hábiles de enero, festivos colombianos y reintentos si falta el año. No sobrescribe históricos ni aplica años futuros antes del 1 de enero.
- Mantener cron de las 05:00 Colombia y ejecución independiente de TIM/IPC/UVT; incorporar autenticación interna del programador y registro UVT. No cambian los motores ni las reglas de liquidación.
- Probar histórico, redondeo, vigencias, caídas de fuentes, futura UVT sin despliegue, permisos, UI/PDF/XLSX y recuperación.

## 16.33.262 — 2026-10-28

- Sincronizar la versión visible de DIAN y TDJ, la guardia de URL y la acción de reinicio TDJ con los recursos publicados. Estos indicadores aún conservaban 16.33.259.
- Agregar regresión que exige coincidencia entre `version.json`, el pie de página y la versión de URL después de cargar cada módulo.
- Conservar las sanciones mínimas DIAN corregidas en 261 y todos los cálculos.

## 16.33.261 — 2026-10-28

- Corregir sanción mínima de 2006 a $201.000; 2011 a $251.000; 2012 a $260.000; 2013 a $268.000; 2020 a $356.000; 2021 a $363.000; 2022 a $380.000 y 2023 a $424.000.
- Conservar los otros 13 años y los valores UVT. DIAN y TDJ consumen la misma tabla `datos/uvt.json`; no cambian fórmulas, beneficios, tasas ni IPC.
- Documentar fuentes oficiales y agregar regresión de los 21 años, motores privado/oficial, interfaz y límites del beneficio.

## 16.33.260 — 2026-10-28

- Art. 4 del Decreto 0240/2026: en régimen ordinario se habilita la sanción en proporcionalidad únicamente cuando el pago sea posterior al vencimiento de una cuota con impuesto.
- Se conserva régimen simple sin cambios de lógica, así como los demás beneficios; se sincronizan las rutas de carga de DIAN y TDJ.
- Pendiente: validar pruebas integrales y despliegue de producción antes de publicar.

## 16.33.255 — 2026-10-27

- TDJ: soporte completo de solo sanción sin pagos con la misma plantilla y estilos de DIAN; pantalla y PDF.
- Mostrar desglose de intereses, detalle IPC/actualización, saldos y condición sin pagos antes del resumen TDJ habitual.
- DIAN, motores, fórmulas y Excel intactos; pruebas de paridad y alcance exclusivo, recuperación y casos con movimientos.

## 16.33.254 — 2026-10-27

- Corregir captura manual de solo sanción con cuotas completamente vacías y sin fecha en DIAN/TDJ.
- Validar sanción por su propio valor/fecha; aplicar pagos y títulos sin cuota ficticia.
- Importar Excel sin cuotas elimina capital previo del formulario; conservar corte y actualización vigente.
- Pruebas del formulario nuevo, caso RENTA 2022/sanción 2.500.000 del 01/01/2023, privada/oficial, PDF y round-trip XLSX.

## 16.33.253 — 2026-10-27

- DIAN y TDJ: permitir cuotas de capital cero o vacío cuando existe sanción; mantener intereses de capital en cero.
- Conservar fechas de corte sin valor en la cronología de pagos y títulos, incluyendo recuperación Excel.
- Cierre posterior al último pago en motor oficial con sus reglas existentes; sin cambio en proporcionalidad ni beneficios.
- Pruebas de sanción privada/oficial, IPC, movimientos mezclados, corte cronológico, PDF y Excel.

## 16.33.252 — 2026-10-26
- TDJ: conservar fechas de corte con valor cero, sin recibo ni TDJ, al importar el Excel DIAN.
- Conservar el corte durante el cálculo sin títulos reales y generar la liquidación PDF sin movimientos antes del resumen, incluso usando la fecha calculada cuando no hay corte explícito.
- Corregir escala porcentual de la tasa en el encabezado de proyección y etiquetar sus intereses como intereses a fecha de corte.
- Motores, cálculo DIAN, distribución de pagos/títulos y endosos intactos. Sin cambios de Supabase ni dependencias.
- Reproducido con Excel del usuario: antes solo dos resúmenes; después liquidación detallada, corte conservado y coherencia UI/PDF/XLSX.
- 37 controles locales aprobados. Chromium: caso del usuario y sintético con corte anterior/sin corte, más seis suites de regresión DIAN/TDJ.

## 16.33.251 — 2026-10-26
- PDF DIAN sin pagos: eliminar referencia a `x` inexistente al presentar tasas; corrige alerta y vista previa vacía.
- Sin cambios en motores, importadores, Excel, parámetros ni Supabase; franja verde conservada.
- Regresión específica privada/oficial, tasas múltiples/nulas y comprobación de resultados intactos.
- 36 controles CI locales aprobados y pruebas Chromium: PDF sin pagos privada/oficial, coherencia UI/PDF/XLSX y regresión de pagos/reimportación DIAN/TDJ.
- Actualizados hashes y controles históricos para admitir únicamente la franja verde ya autorizada y esta corrección; motores intactos frente a 16.33.250.

# 16.33.249

- TDJ: generar siempre el resumen final y la consolidacion de pagos, aunque no haya titulos ni movimientos. Conservar el formato de cierre y las tablas de actualizacion y reduccion de sancion.
- Mostrar saldo y sancion del resultado ya calculado; preservar ceros validos y evitar reconstruir deuda desde pagos historicos. Titulos y endoso solo si existen.
- Conservar motores, beneficios, tasas, IPC, importacion, Excel, persistencia y cierre SIMPLE. Pruebas con los cuatro Excel originales, casos adicionales y auditoria exacta del alcance.

# 16.33.248

- Corrección matemática autorizada: retirar redistribuirSancionSimple, que forzaba sanción después de aplicar la proporción y descontaba saldos varias veces. El motor conserva su reparto proporcional original.
- En cuatro a seis cuotas, registrar la sanción proporcional sobre la misma base de anticipos, también antes o el día del primer vencimiento.
- Caso de control: deuda $430.000 y pago $10.000; aplicar $9.000 a impuesto y $1.000 a sanción, con saldo $391.000 + $29.000 = $420.000.
- Conservar fórmula de proporción/redondeo, TDJ mínimos, beneficios, tasas, IPC y motor oficial. Prueba de conservación ahora obligatoria en CI y auditoría exacta del alcance autorizado.

# 16.33.247

- TDJ: el indicador de TIM del 31/03/2026 reconoce la tasa mensual de marzo ya utilizada por el motor, aunque el tramo histórico termine el día 30. Las tasas derivadas vuelven a mostrarse.
- No se extienden tasas a meses sin parametrizar ni se modifican cálculos, beneficios, tablas, exportaciones o Supabase.

# 16.33.246

- Retirar cuatro notas históricas de RELEASES y dos comprobantes antiguos de integración/despliegue Render. El historial permanece recuperable en Git.
- Conservar las pruebas, AGENTS.md, .agents, CHANGELOG, auditoría técnica y guía de operación TIM/IPC.
- Sin cambios funcionales en DIAN/TDJ, cálculos, beneficios, sanciones, importación, exportación ni Supabase. Los 51 recursos públicos se conservan.

# 16.33.245

- DIAN: valor y fecha de sanción, incluido el calendario, bloqueados si Tiene sanción está vacío o en NO; habilitados con SI. Se conservan los valores al alternar y el comportamiento del tipo de liquidación.
- Sin cambios en cálculos, beneficios, TDJ, exportaciones, TIM, IPC ni Supabase.
- Pruebas de estados, importación, limpieza por pestaña y regresión.

# 16.33.244

- DIAN: retirar únicamente el panel Auditoría y trazabilidad y su código informativo. Colores Excel, protección de pegado, cálculos y soportes de la versión publicada 16.33.243 conservados.

# 16.33.243

- Pegado único en los cuadros de pagos de DIAN y TDJ: captura literal del portapapeles sin propagación múltiple de eventos.
- Sin cambios en motores tributarios, cálculos o importación de títulos.

# 16.33.242

- Auditoría conservadora de GitHub, Render y Supabase. Se conservan pruebas, documentación operativa y módulos activos.
- Se sincroniza la versión pública y parámetros de caché de las páginas, sin cambios en cálculos, motores ni estructura de datos.
- Los sufijos históricos de módulos activos se mantienen para no alterar dependencias.

# 16.33.241

- Encabezados DIAN/TDJ centrados respecto a la pantalla, con adaptación de navegación en pantallas pequeñas. Sin cambios funcionales.

# 16.33.240

- DIAN: excedentes nominales completos en indicador y soportes PDF/Excel, incluso si el cálculo reservó parte de un TDJ para pagos posteriores.
- TDJ: detalle PDF informativo del título íntegro posterior a la cancelación, con deuda, aplicación y saldo en cero.
- Motores, sanciones, beneficios, IPC/TIM y limpieza por pestaña sin cambios.

# Cambios

## 16.33.239 — Limpieza controlada y parámetros TIM/IPC
- Se retiran 111 archivos históricos o desconectados, incluidas 83 notas anteriores recuperables en Git; se conserva la nota vigente.
- Manifiesto público de 51 recursos, paquete dist y comprobación de integridad de 35 módulos activos contra la versión aprobada.
- TIM mensual SFC e IPC anual de diciembre DANE: consultas independientes, reintentos, validación de período, dry-run, registro del resultado y conservación de registros existentes ante discrepancias.
- Se preserva el cron diario 05:00 Colombia y se amplía su timeout. Se evita duplicar períodos de TIM.
- Respaldo local de octubre sincronizado con la TIM oficial ya registrada (26,59%).
- Motores, beneficios, exportadores, importadores y limpieza por pestaña conservados. La corrección de redistribución de sanción queda expresamente pendiente por decisión del usuario.


## 16.33.238 — Navegación y acciones DIAN
- Se agrega Ir a liquidación de TDJ junto a Módulo de inicio, con el mismo diseño y enlace directo.
- Datos y vencimientos y Pagos incorporan Exportar Excel y Exportar PDF con el orden y diseño de Resultados.
- Los botones nuevos usan los exportadores existentes mediante clases compartidas, sin duplicar identificadores.
- Se conservan intactas las funciones de Limpiar Datos, Limpiar Pagos y su conexión por pestaña. Pruebas antes y después verifican la conservación de datos y pagos respectivamente.
- Regresión de navegación, diseño escritorio/móvil, PDF y Excel desde las tres pestañas y controles vigentes.


## 16.33.237 — Navegación superior TDJ
- Se retira la navegación inferior de TDJ en todas sus pestañas.
- Ir a liquidación de obligaciones se ubica a la derecha de Módulo de inicio en el encabezado, usando las mismas clases y diseño del botón existente.
- En móvil ambos enlaces conservan el diseño accesible de Inicio y se adaptan al ancho.
- Pruebas: posición y estilos del encabezado en escritorio/móvil, navegación efectiva a DIAN e Inicio y regresiones de importación, cálculo, exportación y limpieza.


## 16.33.236 — Barras de acciones TDJ como DIAN
- Las tres pestañas TDJ comparten el orden Importar Excel, Exportar Excel, Exportar PDF, Limpiar y Calcular liquidación.
- Se reutilizan clases de DIAN para tamaño, tipografía, colores, espaciado y adaptación móvil; se retiran estilos duplicados de las barras TDJ.
- Se conservan clases de eventos e identificadores, importaciones, exportaciones, limpieza y motores.
- Prueba de navegador compara estilos computados de cada botón con DIAN en escritorio y móvil, además de la regresión funcional PDF/XLSX vigente.


## 16.33.235 — Botones de exportación DIAN
- En Resultados DIAN, Exportar Excel y Exportar PDF quedan después de Importar Excel en la barra inferior.
- Se elimina el recuadro Soportes de la liquidación; se conserva el aviso de exportación accesible.
- Se mantienen identificadores y manejadores de exportación, cálculos, importadores y diseño TDJ.
- Validación en navegador: orden, ausencia del recuadro, accesibilidad móvil, PDF y Excel con NIT y saldo esperados; regresiones vigentes.


## 16.33.234 - 2026-10-24

- DIAN: un Excel TDJ con inventario de títulos reconocido y vacío ya no cancela la carga de cuotas, fechas e impuestos. Se conserva el rechazo de filas de títulos que no puedan reconocerse.
- Se reproduce y verifica la recuperación de seis anticipos, pagos y ausencia de títulos con el archivo local del usuario, además de una prueba pública con datos ficticios. Verificados los recorridos DIAN → Excel → DIAN y DIAN → Excel → TDJ.
- No modifica TDJ, motores de cálculo, tasas ni datos de Supabase. Versiones de entrada y visibles sincronizadas en 16.33.234.

## 16.33.233 - 2026-10-24

- DIAN y TDJ: se retiran los cinco botones Importar IA, sus indicadores, la conexión al motor IA y el envío de ejemplos. Se conserva el importador normal.
- TDJ: si los pagos posteriores cierran completamente la obligación sin el título actual, este conserva su nominal para otra obligación o endoso. Se impide usar el detalle de otro título cuando el actual queda excluido.
- El caso crítico conserva su expectativa: títulos $31.000.000, aplicado $16.548.000, endoso $14.452.000; el cuarto título conserva $10.000.000.
- Versiones visibles, entradas, estilos y módulos modificados sincronizados. Pruebas nuevas de importación, prioridad, PDF, Excel, recálculo y trazabilidad. Se conservan las pruebas críticas existentes.
- Auditoría y alcance en `docs/auditoria-16.33.233.md`. No requiere migraciones ni cambios de datos en Supabase.

## 16.33.210 - 2026-10-20

- Exclusivamente TDJ: la tabla visual de tasas de cada título/obligación usa la misma información efectiva del motor, inicialmente JSON local y después las tasas sincronizadas desde Supabase.
- Se elimina el fetch independiente del JSON en el componente visual, origen de porcentajes desactualizados con títulos de octubre y beneficios derivados.
- Al importar títulos pegados se mantiene por defecto TASA DIAN en todas las obligaciones y el funcionario puede elegir individualmente otro tratamiento; la importación de Excel recupera las selecciones existentes.
- Si faltan tasas realmente, se conserva la advertencia de dato no parametrizado sin fabricar porcentajes. No se alteran motores matemáticos, pagos, endoso ni exportaciones.


## 16.33.209 - 2026-10-19

- TDJ: presentar mensaje idéntico al aviso del Liquidador DIAN cuando se intenten artículos 9 o 10 sobre títulos con fecha no permitida, tanto al cambiar el beneficio como al editar la fecha.
- TDJ: proteger exclusivamente el campo «PEGUE DATOS DE TDJ / TÍTULOS» frente a eventos de pegado duplicados; conservar exactamente los registros y respetar texto/cursor seleccionados.
- Importadores normales/IA, motores matemáticos, pagos, beneficios y endosos sin alteraciones funcionales.
- Regresiones automáticas del cuadro de pegado (cinco títulos, dobles eventos, pegado legítimo repetido, aislamiento de otros campos) y del mensaje.


## 16.33.208 - 2026-10-19

- TDJ: homologación del mensaje explicativo cuando se seleccionan los artículos 9 o 10 con fecha de constitución no autorizada. Continúa la selección automática TASA DIAN.
- TDJ: corrección aislada del cálculo proporcional sobre sanción reducida por artículo 9 cuando los títulos preceden a la fecha de sanción: el motor TDJ debe considerar el saldo efectivo reducido y no una sanción nominal antigua al asignar un título.
- TDJ: preservar íntegros los pagos normales, imputar sucesivamente los títulos en las obligaciones registradas, evitar remanentes ficticios con deuda y mantener conservación nominal del título.
- Pruebas reproducibles: tres obligaciones, pagos intercalados, dos títulos de fechas diferentes/iguales, cuatro títulos y tratamientos mixtos artículo 9 / TASA DIAN con parámetros TIM/UVT reales.
- Motores matemáticos compartidos, módulo DIAN y reglas de beneficios/fechas sin modificaciones.


## 16.33.207 - 2026-10-19

- TDJ: para títulos con fecha futura sin TIM oficial parametrizada, el campo visual muestra el último porcentaje TIM conocido, claramente rotulado como REFERENCIA y con su mes de origen; nunca se presenta como porcentaje oficial de la fecha futura ni alimenta los cálculos.
- DIAN: alerta al intentar elegir artículos 9/10 para TDJ con fecha no permitida; se mantiene conversión automática a TASA DIAN.
- Sin cambios en motores de cálculo, proporciones, endoso ni elegibilidad de beneficios.


## 16.33.206 - 2026-10-19

- Extensión al Liquidador DIAN de la elegibilidad temporal de títulos identificados por TDJ Nº para artículos 9 y 10 Decreto 1419.
- Se reutilizan ventanas TDJ: hasta 09/08/2026 inclusive y del 17/09/2026 al 19/11/2026 inclusive.
- Fechas no elegibles convierten selección del título a TASA DIAN, reflejada en la UI y cálculo/exportación.
- Pagos ordinarios sin TDJ permanecen sujetos a sus reglas vigentes, independientes de esta actualización.
- Sin cambios en motores matemáticos compartidos ni reglas de proporcionalidad y endoso.


## 16.33.205 - 2026-10-19

- Exclusivamente TDJ: artículos 9 y 10 elegibles por constitución hasta 09/08/2026 (inclusive) o entre 17/09/2026 y 19/11/2026 (inclusive).
- TDJ del 10/08/2026 al 16/09/2026, o posteriores al 19/11/2026: aplicación TASA DIAN; los requisitos restantes siguen evaluándose por obligación.
- Sin alteraciones de cálculos compartidos DIAN, imputación cronológica, pago, sanción o endoso.
- Validaciones automáticas de límites, recuperación Excel y continuidad de casos históricos TDJ.


## 16.33.204 - 2026-10-19

- TDJ únicamente: conservar por separado el valor nominal utilizado por el motor y el valor efectivamente aplicado de cada título.
- Reconstruir cronológicamente el motor con los valores de origen para evitar saldo ficticio y endoso simultáneos en el caso Juanca (ART. 9, dos obligaciones y dos títulos).
- Mantener la imputación y trazabilidad efectiva; el importe de simulación no aumenta el monto aplicado ni el endoso.
- Regresión específica: reproducción del error de $1.337.000 y verificación de identidad de tasas, dos títulos y conservación de valor.


## 16.33.203 - 2026-10-19

- Exclusivamente TDJ: transmitir identidad explícita y tasa por título y obligación desde la captura al cálculo y a la recuperación XLSX.
- Registrar la aplicación parcial antes de detener el recorrido de una obligación; el siguiente título continúa sobre su saldo.
- Separar las simulaciones de prioridad de pagos del cursor global histórico compartido con DIAN.
- Conservar los cinco pagos reales del escenario probado, y usar solo el recurso necesario de los títulos.
- Mantener el cierre técnico existente hasta $1.000, documentar su cargo al remanente del título y reflejar el saldo cerrado en el resumen.
- Excel incorpora la matriz completa de tipos y tasas, incluso para combinaciones sin aplicación.
- Resumen PDF lee totales tanto en celdas TH como TD; los errores de cálculo invalidan resultados anteriores.
- Los archivos de motor compartidos, la fórmula de proporcionalidad y el módulo DIAN permanecen sin cambios.

Validación local: diez casos de integración TDJ, exportación XLSX binaria, regresión matemática existente (33 aserciones), sintaxis y controles de estabilidad. El diagnóstico histórico de conservación SIMPLE continúa fuera de este alcance y no se presenta como corregido.
