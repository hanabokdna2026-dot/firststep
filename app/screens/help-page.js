/** 사용법을 화면으로 열기 (#help, #help/항목) — 설정에서 */
import Storage from '../storage.js';
import { setTheme } from '../ui.js';
import { createHelp } from '../help.js';

export default function renderHelp({ navigateTo, params }) {
  setTheme('paper');
  return createHelp({ topic: params[0] || null, onClose: () => navigateTo(Storage.isOnboardingDone() ? '#settings' : '#welcome') });
}
