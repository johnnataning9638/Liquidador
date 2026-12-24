"""Cotejo independiente contra el certificado SFC conservado, sin dependencias."""
from pathlib import Path
from decimal import Decimal, ROUND_HALF_UP
import datetime as dt
import hashlib
import json
import re
import subprocess
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
TABLE = ROOT / 'datos/interes-bancario-corriente.json'
SOURCE = ROOT / 'tests/fixtures/sfc-interes-20261029.xlsx'
NS = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}

def date(value):
    return (dt.datetime(1899, 12, 30) + dt.timedelta(days=int(value))).date().isoformat()

def bp(value):
    return int((Decimal(value) * 10000).quantize(Decimal('1'), rounding=ROUND_HALF_UP))

def main():
    rows = json.loads(TABLE.read_text(encoding='utf-8'))
    assert len(rows) == 25
    assert rows[0]['desde'] == '2019-12-01'
    assert rows[-1]['hasta'] == '2021-12-31'
    assert len({r['desde'] for r in rows}) == 25
    digest = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    with zipfile.ZipFile(SOURCE) as book:
        shared = [''.join(x.itertext()) for x in ET.fromstring(book.read('xl/sharedStrings.xml')).findall('s:si', NS)]
        official = {}
        for row in ET.fromstring(book.read('xl/worksheets/sheet1.xml')).findall('s:sheetData/s:row', NS):
            cells = {}
            for cell in row:
                v = cell.find('s:v', NS)
                value = v.text if v is not None else ''
                if cell.attrib.get('t') == 's':
                    value = shared[int(value)]
                cells[re.sub(r'\d', '', cell.attrib['r'])] = value
            # Columna E = consumo y ordinario desde la cabecera de la fila 275.
            if 275 < int(row.attrib['r']) < 427 and cells.get('C', '').isdigit() and cells.get('E'):
                official[date(cells['C'])] = (cells, int(row.attrib['r']))
    for index, record in enumerate(rows):
        cells, number = official[record['desde']]
        assert record['modalidad'] == 'CONSUMO_Y_ORDINARIO'
        assert record['hasta'] == date(cells['D'])
        assert record['tasa_puntos_basicos'] == bp(cells['E']) == bp(str(record['tasa_efectiva_anual']))
        assert record['resolucion'] == cells['A']
        assert record['fecha_resolucion'] == date(cells['B'])
        assert record['fuente_fila'] == number
        assert record['documento_sha256'] == digest
        assert record['fuente_url'].startswith('https://www.superfinanciera.gov.co/')
        if index:
            assert dt.date.fromisoformat(rows[index-1]['hasta']) + dt.timedelta(days=1) == dt.date.fromisoformat(record['desde'])

    # Neutralizar exclusivamente el beneficio manual autorizado 266 antes del control histórico.
    patches = json.loads((ROOT / 'tests/fixtures/cambios-688-manual-266.json').read_text(encoding='utf-8'))
    def historical(file):
        text = (ROOT / file).read_text(encoding='utf-8')
        # Revertir solo los archivos 323 exactos por hash.
        approved323 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes323=', 1)[1].split(';', 1)[0])
        if file in approved323 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved323[file]:
            text = subprocess.check_output(['git', 'show', '17197a2c6a5e6f34dd61da91dbdf8f8ff9066623:' + file], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir solo los archivos 322 exactos por hash.
        approved322 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes322=', 1)[1].split(';', 1)[0])
        if file in approved322 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved322[file]:
            text = subprocess.check_output(['git', 'show', 'c4916b7b5a769119c2470783f3027a91cf4ed05c:' + file], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir solo los archivos 321 exactos por hash.
        approved321 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes321=', 1)[1].split(';', 1)[0])
        if file in approved321 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved321[file]:
            text = subprocess.check_output(['git', 'show', '5a8124dce2d4538c1e3f4c28ed0a9a35fb0b700a:' + file], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir solo los archivos 320 exactos por hash.
        approved320 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes320=', 1)[1].split(';', 1)[0])
        if file in approved320 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved320[file]:
            text = subprocess.check_output(['git', 'show', '7e1608653466e480a57718bce325cbf4dd6e4097:' + file], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir solo los archivos 319 exactos por hash.
        approved319 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes319=', 1)[1].split(';', 1)[0])
        if file in approved319 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved319[file]:
            text = subprocess.check_output(['git', 'show', '53651211caa53d3056554be9229267deebb711a7:' + file], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir solo los archivos 318 exactos por hash.
        approved318 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes318=', 1)[1].split(';', 1)[0])
        if file in approved318 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved318[file]:
            text = subprocess.check_output(['git', 'show', 'b1638aa8d128303a780b86301c49076b7615934f:' + file], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir solo el cambio oficial individual 317 exacto por hash.
        approved317 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes317=', 1)[1].split(';', 1)[0])
        if file in approved317 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved317[file]:
            text = subprocess.check_output(
                ['git', 'show', '0d20da0b218c7831cea81e542fbc82b0b0c4d0ff:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir únicamente archivos exactos autorizados en la revisión 313.
        approved313 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes313=', 1)[1].split(';', 1)[0])
        if file in approved313 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved313[file]:
            text = subprocess.check_output(
                ['git', 'show', 'f4e6d0041cde69f9946a49a7c29ce8968c6ca4ce:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir únicamente archivos exactos autorizados en la revisión 312.
        approved312 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes312=', 1)[1].split(';', 1)[0])
        if file in approved312 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved312[file]:
            text = subprocess.check_output(
                ['git', 'show', '016824d90cccf87299dbe5f65a7147288b1d64cc:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir únicamente archivos exactos autorizados en la revisión 311.
        approved311 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes311=', 1)[1].split(';', 1)[0])
        if file in approved311 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved311[file]:
            text = subprocess.check_output(
                ['git', 'show', '24f2d07f4053bc0830fccba57ad6131a0fda4828:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir únicamente archivos exactos autorizados en la revisión 310.
        approved310 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes310=', 1)[1].split(';', 1)[0])
        if file in approved310 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved310[file]:
            text = subprocess.check_output(
                ['git', 'show', '8b9676d8202788d4dae0fd1464dcbc0cc2841b57:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir únicamente archivos exactos autorizados en la revisión 309.
        approved309 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes309=', 1)[1].split(';', 1)[0])
        if file in approved309 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved309[file]:
            text = subprocess.check_output(
                ['git', 'show', '79030db12c4f826e11bdd7bab85538493c2bc90d:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir únicamente archivos exactos autorizados en la revisión 308.
        approved308 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes308=', 1)[1].split(';', 1)[0])
        if file in approved308 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved308[file]:
            text = subprocess.check_output(
                ['git', 'show', 'ccce07bf005404ab7de3f0dcf306762d41da7a65:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir únicamente archivos exactos autorizados en la revisión 307.
        approved307 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes307=', 1)[1].split(';', 1)[0])
        if file in approved307 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved307[file]:
            text = subprocess.check_output(
                ['git', 'show', '1fd81b67637448cf78c6525c45b0c1730a938b62:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir únicamente archivos exactos autorizados en la revisión 306.
        approved306 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes306=', 1)[1].split(';', 1)[0])
        if file in approved306 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved306[file]:
            text = subprocess.check_output(
                ['git', 'show', 'f607525fe3877380bcef8886f2fecb9849560c28:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir únicamente archivos exactos autorizados en la revisión 305.
        approved305 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes305=', 1)[1].split(';', 1)[0])
        if file in approved305 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved305[file]:
            text = subprocess.check_output(
                ['git', 'show', '6b1388d7545901855e9993d2ba55f2b1299913ba:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        # Revertir únicamente archivos exactos autorizados en la revisión 304.
        approved304 = json.loads((ROOT / 'tests/revertir-versiones-286-a-299.mjs').read_text(encoding='utf-8').split('const hashes304=', 1)[1].split(';', 1)[0])
        if file in approved304 and hashlib.sha256(text.encode('utf-8')).hexdigest() == approved304[file]:
            text = subprocess.check_output(
                ['git', 'show', '7bbb23b1441247300e4d95c44acb3b8c5bcf5269:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        if file in ('js/motor-liquidacion.js', 'js/motor-liquidacion-base.js'):
            approved301 = subprocess.check_output(
                ['git', 'show', 'f48ceeb2bc65fe53d8afe762ff3891edad0ceb41:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
            if text == approved301:
                text = subprocess.check_output(
                    ['git', 'show', 'fb3c700caf6f03f411a77ff499cfefca96ce88d7:' + file],
                    cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        if file == 'js/motor-liquidacion-base.js':
            # La proporcionalidad ordinaria se corrigió después de 285.
            # Verificar primero el motor exacto desplegado en 298, sin
            # aceptar cambios nuevos, y reconstruir solo la versión histórica.
            approved = subprocess.check_output(
                ['git', 'show', '7cdeafe0c02d137c03df3a226cc3bb4f0ce3aca8:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
            assert text == approved, file + ': motor vigente intacto'
            text = subprocess.check_output(
                ['git', 'show', '9b122a0ec236598e864d0f5d007d7c63cab242f7:' + file],
                cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        patches278 = json.loads((ROOT / 'tests/fixtures/cambios-logo-278.json').read_text(encoding='utf-8'))
        for before, after in reversed(patches278.get(file, [])):
            assert text.count(after) == 1, file
            text = text.replace(after, before, 1)
        patches277 = json.loads((ROOT / 'tests/fixtures/cambios-cuadro-277.json').read_text(encoding='utf-8'))
        for before, after in reversed(patches277.get(file, [])):
            assert text.count(after) == 1, file
            text = text.replace(after, before, 1)
        patches276 = json.loads((ROOT / 'tests/fixtures/cambios-proyeccion-276.json').read_text(encoding='utf-8'))
        for before, after in reversed(patches276.get(file, [])):
            assert text.count(after) == 1, file
            text = text.replace(after, before, 1)
        # Neutralizar solo la fórmula oficial 275 antes de cotejar el IBC histórico.
        patches275 = json.loads((ROOT / 'tests/fixtures/cambios-sancion-oficial-275.json').read_text(encoding='utf-8'))
        for before, after in reversed(patches275.get(file, [])):
            assert text.count(after) == 1, file
            text = text.replace(after, before, 1)
        patches274 = json.loads((ROOT / 'tests/fixtures/cambios-solo-pdf-274.json').read_text(encoding='utf-8'))
        for before, after in reversed(patches274.get(file, [])):
            assert text.count(after) == 1, file
            text = text.replace(after, before, 1)
        patches273 = json.loads((ROOT / 'tests/fixtures/cambios-importacion-273.json').read_text(encoding='utf-8'))
        for before, after in reversed(patches273.get(file, [])):
            assert text.count(after) == 1, file
            text = text.replace(after, before, 1)
        patches271 = json.loads((ROOT / 'tests/fixtures/cambios-panel-tasas-271.json').read_text(encoding='utf-8'))
        for before, after in reversed(patches271.get(file, [])):
            assert text.count(after) == 1, file
            text = text.replace(after, before, 1)
        patches269 = json.loads((ROOT / 'tests/fixtures/cambios-catalogo-269.json').read_text(encoding='utf-8'))
        for before, after in reversed(patches269.get(file, [])):
            assert text.count(after) == 1, file
            text = text.replace(after, before, 1)
        # Revertir primero las modificaciones posteriores a 267, sin omitir ni relajar
        # la comparación histórica de los motores con el commit de referencia.
        patches268 = json.loads((ROOT / 'tests/fixtures/cambios-ley2155-268.json').read_text(encoding='utf-8'))
        for before, after in reversed(patches268.get(file, [])):
            assert text.count(after) == 1, file
            text = text.replace(after, before, 1)
        patches267 = json.loads((ROOT / 'tests/fixtures/cambios-favorabilidad-267.json').read_text(encoding='utf-8'))
        for before, after in reversed(patches267.get(file, [])):
            assert text.count(after) == 1, file
            text = text.replace(after, before, 1)
        for before, after in reversed(patches.get(file, [])):
            assert text.count(after) == 1, file
            text = text.replace(after, before, 1)
        return text
    # Integridad: la incorporación 265 no modificó ningún motor ni tabla vigente.
    for file in ['js/motor-liquidacion.js', 'js/motor-liquidacion-base.js', 'js/motor-liquidacion-oficial.js', 'datos/tasas-moratorias.json', 'datos/beneficios.json', 'datos/ipc.json', 'datos/uvt.json']:
        before = subprocess.check_output(['git', 'show', '9791324:' + file], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
        assert historical(file) == before, file
    code = historical('js/motor-liquidacion-base.js')
    reduced = [Decimal(x) for x in re.search(r'const reducidas2021=\[([^]]+)', code).group(1).split(',')]
    ibc688 = {int(m): Decimal(v) for m, v in re.findall(r'(\d+):([\d.]+)', re.search(r'const ibc688=\{([^}]+)', code).group(1))}
    checked45 = checked688 = 0
    for row in rows:
        rate = Decimal(row['tasa_puntos_basicos']) / 100
        month = int(row['desde'][5:7])
        if '2020-05-01' <= row['desde'] <= '2020-11-01':
            assert rate == ibc688[month]
            checked688 += 1
        if row['desde'] >= '2021-02-01':
            assert (rate * Decimal('.2')).quantize(Decimal('.01'), rounding=ROUND_HALF_UP) == reduced[month-2]
            checked45 += 1
    assert checked45 == 11 and checked688 == 7
    print('IBC 265 OK: 25/25 certificados SFC, cero diferencias, 7 IBC 688 y 11 tasas art.45 conciliadas; motores intactos')

if __name__ == '__main__':
    main()
