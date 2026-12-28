"""Проверка на эмуляторе: нажимает то же, что человек, и пишет, что получилось, в shots/result.txt."""
import os, re, subprocess, sys, time
PART = sys.argv[1]
import xml.etree.ElementTree as ET
os.makedirs('shots', exist_ok=True)
log = open(f'shots/result-{PART}.txt', 'w')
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
def fresh(): sh(f'am force-stop {P}'); start(); time.sleep(3)
def ready():
    for _ in range(8):
        if find('Найти во всех'): return True
        time.sleep(2)
    return False
def paint(name, flat):
    """Сколько секунд от запуска до нарисованного экрана."""
    sh(f'am force-stop {P}'); time.sleep(2); t0 = time.time(); sh(f"am start -n {P}/.HomeActivity {'--ez flat true' if flat else ''}")
    while time.time() - t0 < 40:
        t = time.time() - t0; png = adb('exec-out', 'screencap', '-p')
        if len(png) > 250000: open(f'shots/50-{name}.png', 'wb').write(png); return round(t, 1)
        time.sleep(.2)
    open(f'shots/50-{name}.png', 'wb').write(png); return None
if PART == 'ui':
    start(); ready(); time.sleep(8); shot('01-tiles')
    say('HomeActivity' in top(), 'открылся: ' + top())
    ts = [text(n) for n in nodes() if text(n) != ' | ']
    say(any(re.search('Hull|матч окончен|минута|идёт сейчас|Сегодня|Завтра|января|декабря', t) for t in ts), 'матч на плитке')
    print(ts); log.write('     тексты: ' + ' / '.join(ts)[:900] + '\n')
    tap('Вид и тема'); shot('02-settings')
    def pick(t, name):
        tap(f'^{t} '); tap('Закрыть', True); time.sleep(1); shot(name)
    pick('День', '03-tiles-day')
    tap('Вид и тема'); pick('Степь', '04-steppe-day'); say(find('Добавить \\|') is not None, 'вид «Степь» включился')
    ts = [text(n) for n in nodes() if '°' in text(n)]; say(bool(ts), 'погода: ' + ' '.join(ts))
    tap('Вид и тема'); pick('Ночь', '05-steppe-night')
    sh(f'am force-stop {P}'); sh(f'am start -n {P}/.HomeActivity')
    for i in range(5): time.sleep(.6); shot(f'06-restart-{i}')
    ready(); say(find('Добавить \\|') is not None, 'после перезапуска остался вид «Степь»')
    tap('Sport \\|'); say('SiteActivity' in top(), 'из вида «Степь» открылся Sport: ' + top())
    fresh(); ready()
    size = sh('wm size').strip()
    sh('wm size 720x1280; wm density 320'); time.sleep(4); shot('07-small-steppe'); tap('Вид и тема'); pick('Плитки', '07-small-tiles'); sh('wm size reset; wm density reset'); time.sleep(4)
    shot('07-tiles-night'); say(find('Qala Sport') is not None, 'вернулся вид «Плитки»')

    tap('Найти во всех'); sh('input text "avto"'); time.sleep(1); shot('08-search')
    say(find('Qala Avtobys') is not None and find('Матчи \\|') is None, 'поиск отбирает разделы')
    sh('input keyevent 4'); time.sleep(1)
    if find('Закрыть поиск'): sh('input keyevent 4'); time.sleep(1)
    say('HomeActivity' in top() and find('Qala Efir') is not None, 'назад закрывает поиск')

if PART == 'sites':
    start(); ready()
    tap('Добавить приложение'); tap('Моё приложение|Название'); sh('input text "Wiki"'); sh('input keyevent 61'); sh('input text "kk.wikipedia.org"'); shot('09-add')
    sh('input keyevent 4'); time.sleep(1); tap('Добавить на экран'); time.sleep(1)
    sh('input swipe 500 1500 500 500 300'); time.sleep(1); shot('10-added'); say(find('Wiki') is not None, 'своё приложение добавилось')
    tap('Wiki'); s = site('11-wiki'); say('SiteActivity' in top() and s is not None, f'своё приложение открылось, {s} с')

    def at(name, a, s): say('SiteActivity' in a and s is not None, f'{name}, {s} с, {a}')
    fresh(); ready(); tap('^( \\| )?QALA: город|QALA: город'); a = top(); at('QALA: сайт внутри лаунчера', a, site('21-qala'))
    fresh(); ready(); tap('Найти во всех'); sh('input text "sport"'); time.sleep(1); sh('input keyevent 4'); time.sleep(1); tap('Новости спорта'); a = top(); at('поиск открыл «Новости спорта»', a, site('23-section-news'))
    fresh(); ready(); tap('Найти во всех'); sh('input text "pay"'); time.sleep(1); sh('input keyevent 4'); time.sleep(1); tap('^Qala Pay'); a = top(); at('поиск открыл «Qala Pay»', a, site('24-section-pay'))

    for apk, k, pkg in [('/tmp/QALA-Sport.apk', 'Qala Sport', 'kz.qala.sport'), ('/tmp/QALA.apk', 'QALA: город', 'kz.qala.app')]:
        adb('install', '-r', apk, t=180); sh(f'pm grant {pkg} android.permission.ACCESS_FINE_LOCATION'); fresh(); ready(); tap(k); time.sleep(3)
        say(pkg in top(), f'с установленным APK открывается само приложение: {top()}'); shot('30-' + pkg)

    sh('svc wifi disable; svc data disable'); time.sleep(3); fresh(); say(ready(), 'без сети главный экран открывается'); shot('40-offline')
    sh('input swipe 500 1500 500 500 300'); time.sleep(1); tap('Wiki'); time.sleep(6); shot('41-offline-site'); say(find('(?i)повторить') is not None, 'без сети сайт предлагает «Повторить»')
if PART == 'apps':
    for k, name in [('Qala Efir', 'efir'), ('Qala Music', 'music'), ('Qala Qino', 'qino'), ('Qala Sport', 'sport')]:
        fresh(); ready(); tap(k); a = top(); s = site(f'21-{name}'); say('SiteActivity' in a and s is not None, f'{k}: сайт внутри лаунчера, {s} с, {a}')
        if name == 'music': say(find('Шалқар') is not None, 'Music открылась сразу на радио')
    sh('input keyevent 4'); time.sleep(3); shot('25-back'); say('HomeActivity' in top(), 'кнопка назад вернула на главный экран: ' + top())
if PART == 'paint':
    start(); ready(); gone = 0
    for i in range(12):
        tap('Вид и тема'); tap('^Степь ' if i % 2 == 0 else '^Плитки '); tap('^Ночь ' if i % 4 < 2 else '^День '); tap('Закрыть', True)
        if 'HomeActivity' not in top(): gone += 1; shot(f'60-gone-{i}'); start(); ready()
    say(gone == 0, f'12 переключений видов и тем подряд, вылетов: {gone}')
    shot('61-after-switching')
LL = adb('logcat', '-d', t=90).decode('utf8', 'replace').splitlines()
bad = [l for i, l in enumerate(LL) if ('FATAL EXCEPTION' in l and any(P in x for x in LL[i+1:i+3])) or ('android_asset' in l and 'CONSOLE' in l)]
for i, l in enumerate(LL):
    if 'FATAL EXCEPTION' in l: log.write('     чей сбой: ' + ' // '.join(x[60:200] for x in LL[i+1:i+4]) + '\n')
say(not bad, 'сбоев в журнале нет' if not bad else 'сбои: ' + ' // '.join(bad[:6]))
L = adb('logcat', '-b', 'all', '-d', t=90).decode('utf8', 'replace').splitlines()
with open(f'shots/log-{PART}.txt', 'w') as f:
    for i, l in enumerate(L):
        if 'app died, no saved state' in l and P in l: f.write('\n=====\n' + '\n'.join(x[:260] for x in L[max(0, i-90):i+3]) + '\n')
    f.write('\n===== kill\n' + '\n'.join(x[:300] for x in L if re.search(r'Killing \d+:|am_kill|am_proc_died|Fatal signal|WebViewUpdate|webview.*(install|replac|updat)|avc.*dala', x))[:60000])
