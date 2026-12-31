"""Recorrido en un celular simulado. Uso: python3 prueba.py app.apk carpeta-de-salida"""
import re, subprocess, sys, time
import xml.etree.ElementTree as ET
apk, out, PKG = sys.argv[1], sys.argv[2], 'com.kunamedios.kuerpo'
n = 0
def adb(*a, raw=False):
    r = subprocess.run(['adb', *a], capture_output=True, timeout=120).stdout
    return r if raw else r.decode(errors='ignore')
def foto(nombre):
    global n; n += 1
    print('foto', nombre, flush=True); open(f'{out}/{n:02d}-{nombre}.png', 'wb').write(adb('exec-out', 'screencap', '-p', raw=True))
def busca(t):
    adb('shell', 'uiautomator', 'dump', '/sdcard/u.xml')
    try: nodos = list(ET.fromstring(adb('exec-out', 'cat', '/sdcard/u.xml')).iter('node'))
    except ET.ParseError: return None
    if any("isn't responding" in (x.get('text') or '') for x in nodos):
        for x in nodos:
            if x.get('text') == 'Wait': toca(x.get('bounds'))
        return None
    for x in nodos:
        if t.lower() in f"{x.get('text')} {x.get('content-desc')}".lower():
            a, b, c, d = map(int, re.findall(r'\d+', x.get('bounds')))
            if c - a > 20 and d - b > 15 and b < 2300: return x.get('bounds')
def toca(b):
    a, c, d, e = map(int, re.findall(r'\d+', b)); adb('shell', 'input', 'tap', str((a + d) // 2), str((c + e) // 2)); time.sleep(2)
def espera(t, seg=60, baja=False):
    fin = time.time() + seg
    while time.time() < fin:
        b = busca(t)
        if b: return b
        if baja: adb('shell', 'input', 'swipe', '540', '1500', '540', '900', '400')
        time.sleep(1)
    foto('no-encontrado'); raise SystemExit(f'No apareció: {t}')
try:
    print(adb('install', '-r', apk)); adb('logcat', '-c')
    adb('shell', 'am', 'start', '-W', '-n', f'{PKG}/.MainActivity'); time.sleep(3); foto('abre')
    espera('Crear cuenta', 120); foto('entrar')
    toca(espera('demo gratis', baja=True)); espera('racha', 60); time.sleep(2); foto('demo-hoy')
    toca(espera('Entrenar')); time.sleep(3); foto('demo-entrenar')
    toca(espera('Progreso')); toca(espera('Compartir mi racha', baja=True)); time.sleep(5); foto('compartir')
    act = adb('shell', 'dumpsys', 'activity', 'activities')
    print('al frente:', re.findall(r'topResumedActivity.*', act)[:1])
    comparte = 'chooser' in ' '.join(re.findall(r'topResumedActivity.*', act)).lower()
    adb('shell', 'input', 'keyevent', '4'); time.sleep(2)
    adb('shell', 'svc', 'wifi', 'disable'); adb('shell', 'svc', 'data', 'disable'); time.sleep(3)
    adb('shell', 'am', 'force-stop', PKG); adb('shell', 'am', 'start', '-W', '-n', f'{PKG}/.MainActivity')
    time.sleep(8); foto('sin-internet')
    if not comparte: raise SystemExit('No abrió el menú de compartir')
    print('RECORRIDO COMPLETO')
finally:
    open(f'{out}/registro.txt', 'w').write(adb('logcat', '-d', '-t', '5000'))
