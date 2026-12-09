import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { startTranslator } from './i18n';

/**
 * Android/TV қосымшасында (Capacitor) интерфейс dist-тен ашылады, ал деректер
 * компьютердегі QALA серверінде. Сол себепті нативті қабықта алдымен сервер
 * мекенжайын сұраймыз, сақтаймыз да, сол мекенжайға өтеміз (онда бәрі бір тектен).
 */
type Cap = { isNativePlatform?: () => boolean };
const isNative = (() => {
  try {
    return (window as unknown as { Capacitor?: Cap }).Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
})();

const SERVER_KEY = 'qala_server_url';
const savedServer = (() => {
  try {
    return window.localStorage.getItem(SERVER_KEY) || '';
  } catch {
    return '';
  }
})();

function normalizeUrl(raw: string): string {
  let u = raw.trim().replace(/\s+/g, '');
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
  return u.replace(/\/+$/, '');
}

function renderConnectScreen() {
  document.title = 'QALA — подключение';
  const root = document.getElementById('root');
  if (!root) return;
  root.innerHTML = `
    <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;
                font-family:system-ui,sans-serif;background:#0f1115;color:#f1f3f5">
      <div style="width:100%;max-width:440px;background:#171a21;border:1px solid #262b36;border-radius:22px;padding:28px">
        <div style="font-size:26px;font-weight:800;letter-spacing:-0.5px">QALA</div>
        <p style="margin:8px 0 20px;color:#9aa4b2;font-size:14px;line-height:1.5">
          Введите адрес сервера QALA (компьютер в вашей сети). Например:
          <b style="color:#cfd6e0">http://192.168.1.50:3000</b>
        </p>
        <input id="qsrv" inputmode="url" autocapitalize="off" autocorrect="off" spellcheck="false"
               placeholder="192.168.1.50:3000"
               value="${savedServer}"
               style="width:100%;box-sizing:border-box;padding:14px 16px;border-radius:14px;border:1px solid #2b313c;
                      background:#0f1115;color:#fff;font-size:17px;outline:none" />
        <div id="qerr" style="color:#ff7a90;font-size:13px;min-height:18px;margin:8px 2px"></div>
        <button id="qgo" style="width:100%;padding:15px;border:0;border-radius:14px;background:#1f6feb;color:#fff;
                                font-size:17px;font-weight:700;cursor:pointer">Подключиться</button>
        <p style="margin:16px 0 0;color:#6b7482;font-size:12px;line-height:1.5">
          Адрес компьютера виден в QALA при запуске, или в «Пуск → cmd → ipconfig» (строка IPv4).
          Компьютер и телевизор должны быть в одной сети Wi-Fi.
        </p>
      </div>
    </div>`;
  const input = document.getElementById('qsrv') as HTMLInputElement | null;
  const errEl = document.getElementById('qerr');
  const go = () => {
    const url = normalizeUrl(input?.value || '');
    if (!url || !/^https?:\/\/[^/]+/i.test(url)) {
      if (errEl) errEl.textContent = 'Введите адрес вида 192.168.1.50:3000';
      return;
    }
    try {
      window.localStorage.setItem(SERVER_KEY, url);
    } catch {
      /* ignore */
    }
    window.location.href = url + '/';
  };
  document.getElementById('qgo')?.addEventListener('click', go);
  input?.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key === 'Enter') go();
  });
  input?.focus();
}

// Толық (standalone) APK-да бет жергілікті сервер арқылы http(s)-пен ашылады —
// онда бәрі бір тектен болады, сондықтан мекенжай сұраудың қажеті жоқ.
const servedOverHttp = /^https?:$/.test(window.location.protocol);

if (isNative && !servedOverHttp && !savedServer) {
  // Жұқа клиент, бірінші іске қосу: сервер мекенжайын сұраймыз
  renderConnectScreen();
} else if (isNative && !servedOverHttp && savedServer) {
  // Жұқа клиент: сақталған серверге өтеміз
  window.location.replace(savedServer + '/');
} else {
  // Android TV экранын анықтаймыз (үлкен альбомдық экран + курсор жоқ, немесе TV UA):
  // 10-фут интерфейс — ірі қаріп, D-pad фокус шеңберлері, шеттен қию маржасы.
  try {
    const ua = navigator.userAgent || '';
    const uaTv = /\b(TV|BRAVIA|AFT[A-Z]|AndroidTV|Android TV|GoogleTV|SMART-?TV|NetCast|Web0S|Tizen|DENN)\b/i.test(ua);
    const bigNoHover =
      window.matchMedia('(min-width: 900px)').matches &&
      window.matchMedia('(hover: none)').matches &&
      window.matchMedia('(orientation: landscape)').matches;
    if (uaTv || bigNoHover) document.documentElement.setAttribute('data-tv', '1');
  } catch {
    /* ignore */
  }
  // Әдеттегі веб / PWA
  registerSW({ immediate: true });
  startTranslator();
  createRoot(document.getElementById('root')!).render(<App />);
}
