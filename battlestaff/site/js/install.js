// Saving the website as an app. Chrome, Edge and Samsung Internet hand over their own install button; iPhone and iPad need three taps in Safari.
import { $, icon } from './ui.js';
let offer = null; const web = typeof window !== 'undefined' && !window.claude, ua = typeof navigator === 'undefined' ? '' : navigator.userAgent || '';
const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), droid = /Android/.test(ua);
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const canSave = () => web && !installed();
if (web && typeof addEventListener === 'function') {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; dispatchEvent(new Event('app-offer')); });
  addEventListener('appinstalled', () => { offer = null; dispatchEvent(new Event('app-offer')); });
  if (navigator.serviceWorker) navigator.storage?.persist && typeof matchMedia === 'function' && installed() && navigator.storage.persist().catch(() => {});   // ask the browser not to clear the record
}
const STEPS = () => ios
  ? [!/Safari\//.test(ua) ? 'Open this page in Safari. Other apps cannot save it.' : 'Tap Share, the square with an arrow. In some versions of Safari it is behind the ••• button.', 'Scroll down and tap Add to Home Screen.', 'Tap Add. Open Battle Staff from your Home Screen from now on.']
  : droid ? ['Open the browser menu, the three dots.', 'Tap Install app or Add to Home screen.', 'Tap Install. Open Battle Staff from your Home screen.']
    : ['In Chrome or Edge, press the install icon at the right end of the address bar.', 'In Safari on a Mac, choose File, then Add to Dock.'];
export function installHtml() {
  if (!web) return '';
  if (installed()) return `<h2 id="su-app">App</h2><p>${icon('check')} You are using the saved app. It opens without a connection and updates itself when you are online.</p>`;
  return `<h2 id="su-app">Save it as an app</h2><p>It gets its own icon, opens full screen and works with no connection.</p>${offer ? '<button class="btn" id="app-go" type="button">Install the app</button>' : `<ol class="steps one">${STEPS().map(s => `<li>${s}</li>`).join('')}</ol>`}
    ${ios ? '<p class="note"><strong>Do this before you start studying.</strong> On iPhone and iPad the saved app keeps its own record, separate from Safari. If you already have progress, download a backup below, then restore it inside the app.</p>' : ''}`;
}
export function bindInstall(root, again) {
  const b = $('#app-go', root); if (b) b.onclick = async () => { const o = offer; if (!o) return again(); offer = null; await o.prompt(); await o.userChoice.catch(() => {}); again(); };
}
