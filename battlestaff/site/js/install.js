// Saving the website as an app. Chrome, Edge and Samsung Internet hand over their own install button; iPhone and iPad need three taps in Safari.
import { $, icon } from './ui.js';
let offer = null; const web = typeof window !== 'undefined' && !window.claude, ua = typeof navigator === 'undefined' ? '' : navigator.userAgent || '';
// An iPad calls itself a Mac, so ask whether it takes touch.
const touch = () => typeof navigator !== 'undefined' && (navigator.maxTouchPoints > 1 || (typeof document !== 'undefined' && 'ontouchend' in document) || (typeof matchMedia === 'function' && matchMedia('(any-pointer:coarse)').matches));
const pad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch()), ios = /iPhone|iPod/.test(ua) || pad, droid = /Android/.test(ua), safari = /Safari\//.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|EdgiOS|Android/.test(ua);
export const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const canSave = () => web && !installed();
// Apple keeps a saved app's record apart from the browser's. Elsewhere the two share one.
export const apple = () => web && (ios || (safari && /Macintosh/.test(ua)));
export const moved = () => apple() && installed();
export const thing = () => pad ? 'iPad' : ios ? 'iPhone' : droid ? 'phone' : 'computer';
if (web && typeof addEventListener === 'function') {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; dispatchEvent(new Event('app-offer')); });
  addEventListener('appinstalled', () => { offer = null; dispatchEvent(new Event('app-offer')); });
  if (navigator.serviceWorker) navigator.storage?.persist && typeof matchMedia === 'function' && installed() && navigator.storage.persist().catch(() => {});   // ask the browser not to clear the record
}
const STEPS = () => ios
  ? [!safari ? 'Open this page in Safari. Other apps cannot save it.' : `Press the Share button, the square with an arrow pointing up. It is at the ${pad ? 'top' : 'bottom'} of the screen. In newer versions it is behind the ••• button.`, 'Slide the list up and press Add to Home Screen.', 'Press Add. A Battle Staff picture appears beside your other apps. Open it from there from now on.']
  : droid ? ['Open the browser menu, the three dots.', 'Press Install app or Add to Home screen.', 'Press Install. Open Battle Staff from your Home screen.']
    : safari ? ['In Safari, choose File, then Add to Dock.', 'Press Add. Open Battle Staff from the Dock from now on.'] : ['In Chrome or Edge, press the install icon at the right end of the address bar.', 'Press Install. Battle Staff opens in its own window.'];
export function installHtml() {
  if (!web) return '';
  if (installed()) return `<h2 id="su-app">App</h2><p>${icon('check')} You are using the saved app. It opens without a connection and updates itself when you are online.</p>${apple() ? '<p>Started in Safari before you saved it? Open the page in Safari, go to Setup and press Copy my progress. Then come back here and paste it below.</p>' : ''}`;
  return `<h2 id="su-app">Save it as an app</h2><p>It gets its own icon, opens full screen and works with no connection.</p>${offer ? '<button class="btn" id="app-go" type="button">Install the app</button>' : `<ol class="steps one">${STEPS().map(s => `<li><span>${s}</span></li>`).join('')}</ol>`}
    ${apple() ? `<p class="note"><strong>Do this before you start studying.</strong> On your ${thing()} the saved app keeps its own record, apart from Safari, so it starts empty. Already have progress? Press Copy my progress below. Then open the saved app, go to Setup, paste it and press Bring it in.</p>` : ''}`;
}
export function bindInstall(root, again) {
  const b = $('#app-go', root); if (b) b.onclick = async () => { const o = offer; if (!o) return again(); offer = null; await o.prompt(); await o.userChoice.catch(() => {}); again(); };
}
