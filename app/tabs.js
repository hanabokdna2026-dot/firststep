/** 아래 탭 — 오늘 · 여정 · 기록 · 모임 (모임에 새 소식이 있으면 노란 점) */
import { icon } from './ui.js';
import { hasNews } from './sync-meta.js';

const TABS = [['today', '오늘', '#home'], ['path', '여정', '#journey'], ['note', '기록', '#record'], ['group', '모임', '#group']];

export function tabs(active, fixed = true) {
  const news = hasNews();
  return `<nav class="tabs ${fixed ? 'tabs-fixed' : ''}" aria-label="화면 고르기">
    ${TABS.map(([id, label]) => `<button data-tab="${id}" ${id === active ? 'aria-current="page"' : ''}>${icon(id, 24, id === active && id !== 'note')}${label}${id === 'group' && news ? '<i class="dot" role="img" aria-label="새 글"></i>' : ''}</button>`).join('')}
  </nav>`;
}
export function bindTabs(root, navigateTo) {
  root.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => navigateTo(TABS.find(t => t[0] === b.dataset.tab)[2])));
}
