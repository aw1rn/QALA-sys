"""Проверка на эмуляторе: нажимает то же, что человек, и пишет, что получилось, в shots/result.txt."""
import os, re, subprocess, time
import xml.etree.ElementTree as ET
os.makedirs('shots', exist_ok=True)
log = open('shots/result.txt', 'w')
P = 'kz.qala.dala'
def say(ok, what):
    line = ('OK   ' if ok else 'FAIL ') + what
    print(line, flush=True); log.write(line + '\n'); log.flush()
def adb(*a, t=60):
    try: return subprocess.run(['adb', *a], capture_output=True, timeout=t).stdout
    except subprocess.TimeoutExpired: return b''
def sh(c, t=60): return adb('shell', c, t=t).decode('utf8', 'replace')
def shot(n): open(f'shots/{n}.png', 'wb').write(adb('exec-out', 'screencap', '-p'))
def nodes():
    for _ in range(4):
        sh('rm -f /sdcard/d.xml; uiautomator dump /sdcard/d.xml')
        x = sh('cat /sdcard/d.xml')
        try:
            r = [n.attrib for n in ET.fromstring(x[x.index('<'):]).iter('node')]
            if len(r) > 3: return r
        except Exception: pass
        time.sleep(1.5)
    return []
def text(n): return (n.get('text') or '') + ' | ' + (n.get('content-desc') or '')
def find(what, last=False):
    hit = [n for n in nodes() if re.search(what, text(n))]
    return (hit[-1] if last else hit[0]) if hit else None
def tap(what, last=False):
    n = find(what, last)
    if not n: say(False, f'не нашёл на экране: {what}'); return False
    a, b, c, d = map(int, re.findall(r'\d+', n['bounds']))
    sh(f'input tap {(a+c)//2} {(b+d)//2}'); time.sleep(1.6); return True
def top():
    m = re.search(r'topResumedActivity=.*?\s(\S+/\S+)', sh('dumpsys activity activities')) or re.search(r'mResumedActivity.*?\s(\S+/\S+)', sh('dumpsys activity activities'))
    return m.group(1).rstrip('}') if m else '?'
def start(): sh(f'am start -W -n {P}/.HomeActivity'); time.sleep(3)
def home():
    for _ in range(6):
        if 'HomeActivity' in top() and P in top(): return
        sh('input keyevent 4'); time.sleep(1.5)
    start()
def site(name, secs=100):
    """Ждёт, пока заставка уйдёт."""
    t0 = time.time()
    while time.time() - t0 < secs:
        time.sleep(4)
        ns = nodes()
        if ns and not any(n.get('resource-id', '').endswith(':id/splash') for n in ns):
            time.sleep(4); shot(name); return round(time.time() - t0)
    shot(name); return None

say('Success' in adb('install', '-r', 'out/Dala-Launcher.apk', t=180).decode(), 'установка Dala')
sh('settings put system screen_off_timeout 1800000'); sh(f'pm grant {P} android.permission.ACCESS_FINE_LOCATION')
adb('logcat', '-c')
start(); time.sleep(14); shot('01-tiles')
say('HomeActivity' in top(), 'открылся: ' + top())
ts = [n.get('text') for n in nodes() if n.get('text')]
say(any(re.search(r'^−?\d+°$', t) for t in ts), 'погода: ' + '; '.join(t for t in ts if 'Астана' in t or '°' in t))
print(ts)
log.write('     тексты: ' + ' / '.join(ts)[:900] + '\n')
tap('Вид и тема'); shot('02-settings')
def pick(t, name):
    tap(f'^{t} '); tap('Закрыть', True); time.sleep(1); shot(name)
pick('День', '03-tiles-day')
tap('Вид и тема'); pick('Степь', '04-steppe-day'); say(find('Добавить \\|') is not None, 'вид «Степь» включился')
tap('Вид и тема'); pick('Ночь', '05-steppe-night')
sh(f'am force-stop {P}'); start(); time.sleep(3); shot('06-after-restart'); say(find('Добавить \\|') is not None, 'после перезапуска остался вид «Степь»')
tap('Вид и тема'); pick('Плитки', '07-tiles-night'); say(find('Qala Sport') is not None, 'вернулся вид «Плитки»')

tap('Найти во всех'); sh('input text "qala"'); time.sleep(1); shot('08-search'); say(find('Карта города') is not None, 'поиск нашёл разделы QALA')
sh('input keyevent 4'); time.sleep(1); 
if find('Что найти|Закрыть поиск'): sh('input keyevent 4'); time.sleep(1)
say('HomeActivity' in top() and find('Qala Efir') is not None, 'назад закрывает поиск')

tap('Добавить приложение'); tap('Моё приложение|Название'); sh('input text "Wiki"'); sh('input keyevent 61'); sh('input text "kk.wikipedia.org"'); shot('09-add')
sh('input keyevent 4'); time.sleep(1); tap('Добавить на экран'); time.sleep(1); shot('10-added')

for k, name in [('Qala Efir', 'efir'), ('Qala Music', 'music'), ('Qala Qino', 'qino'), ('Qala Sport', 'sport'), ('QALA', 'qala')]:
    home(); tap(k if k != 'QALA' else '^QALA'); a = top(); time.sleep(1); shot(f'20-{name}-splash')
    s = site(f'21-{name}'); say('SiteActivity' in a and s is not None, f'{k}: сайт внутри лаунчера, {s} с, {a}')
home(); tap('Найти во всех'); sh('input text "qala"'); time.sleep(1); tap('Карта города'); s = site('22-section-map'); say(s is not None, f'поиск открыл «Карта города», {s} с')
home(); tap('Найти во всех'); sh('input text "qala"'); time.sleep(1); tap('Новости спорта'); s = site('23-section-news'); say(s is not None, f'поиск открыл «Новости спорта», {s} с')

for apk, k, pkg in [('/tmp/QALA-Sport.apk', 'Qala Sport', 'kz.qala.sport'), ('/tmp/QALA.apk', '^QALA', 'kz.qala.app')]:
    adb('install', '-r', apk, t=180); sh(f'pm grant {pkg} android.permission.ACCESS_FINE_LOCATION'); home(); start(); tap(k); time.sleep(3)
    say(pkg in top(), f'с установленным APK открывается само приложение: {top()}'); shot('30-' + pkg)

start()
sh('svc wifi disable; svc data disable'); time.sleep(3); sh(f'am force-stop {P}'); start(); time.sleep(5); shot('40-offline'); say(find('Qala Efir') is not None, 'без сети главный экран открывается')
tap('Qala Efir'); time.sleep(6); shot('41-offline-site'); say(find('Повторить') is not None, 'без сети сайт предлагает «Повторить»')
bad = [l for l in adb('logcat', '-d').decode('utf8', 'replace').splitlines() if ('FATAL EXCEPTION' in l) or ('kz.qala.dala' in l and 'Exception' in l) or ('android_asset' in l and 'CONSOLE' in l)]
say(not bad, 'сбоев в журнале нет' if not bad else 'сбои: ' + ' // '.join(bad[:6]))
