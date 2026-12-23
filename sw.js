/**
 * 인터넷이 없을 때도 앱이 열리게 하고, 알림을 받는 곳 (서비스 워커)
 *
 * - 앱 파일과 말씀: 새것을 먼저 받고, 안 되면 저장해 둔 것을 씀
 * - 글꼴·소리·그림: 한 번 받으면 저장해 둔 것을 씀
 * - 앱을 고치면 아래 CACHE_VERSION 번호를 올릴 것
 */

// 알림 받기 (Firebase) — 불러오지 못해도 앱을 미리 받아 두는 일은 그대로 하게 감쌈
try {
  importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js');
  firebase.initializeApp({
    apiKey: "AIzaSyCQenR46EhF8BCkGLZPZ6UOL1qruxZK6XM",
    authDomain: "firststep-app-73a1c.firebaseapp.com",
    projectId: "firststep-app-73a1c",
    storageBucket: "firststep-app-73a1c.firebasestorage.app",
    messagingSenderId: "933745057465",
    appId: "1:933745057465:web:8a0cadcf772be0828f8568"
  });
  // 서버는 data로만 보내고 (두 번 뜨지 않게) 여기서 알림을 띄움
  firebase.messaging().onBackgroundMessage((payload) => {
    const data = payload.data || {};
    return self.registration.showNotification(data.title || '풍성한 첫걸음', {
      body: data.body || '오늘 말씀을 읽을 시간입니다.',
      icon: './icons/icon-192.png',
      badge: './icons/badge-72.png',
      tag: data.kind === 'letter' ? 'firststep-letter' : 'firststep-meeting',
      data: data,
    });
  });
} catch (e) {
  console.warn('알림을 준비하지 못함:', e);
}

// 알림을 누르면 앱 열기 — 이끄미의 글 알림이면 모임 화면으로
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const scope = self.registration.scope;
  const target = scope + ((event.notification.data && event.notification.data.kind === 'letter') ? '#group' : '');
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((list) => {
      for (const client of list) {
        if (client.url.startsWith(scope) && 'focus' in client) {
          return client.focus().then((c) => (target !== scope && c && c.navigate ? c.navigate(target).catch(() => c) : c));
        }
      }
      return clients.openWindow ? clients.openWindow(target) : null;
    })
  );
});

// 앱을 고칠 때마다 이 번호를 올림
const CACHE_VERSION = 'firststep-v45';
// 글꼴과 소리는 잘 바뀌지 않으니 따로 두고 번호가 올라가도 지우지 않음
const MEDIA_CACHE = 'firststep-media-1';

// 한 번 열면 인터넷 없이도 모든 말씀을 읽을 수 있게 미리 받아 두는 것들
const APP_FILES = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css',
  './app/catch-up.js',
  './app/cloud.js',
  './app/content.js',
  './app/export-book.js',
  './app/firebase-config.js',
  './app/firebase-core.js',
  './app/group-ui.js',
  './app/help.js',
  './app/main.js',
  './app/push-notifications.js',
  './app/screens/account.js',
  './app/screens/flow.js',
  './app/screens/group.js',
  './app/screens/help-page.js',
  './app/screens/home.js',
  './app/screens/journey.js',
  './app/screens/letter.js',
  './app/screens/record.js',
  './app/screens/role.js',
  './app/screens/settings.js',
  './app/screens/still.js',
  './app/screens/times.js',
  './app/screens/welcome.js',
  './app/screens/write.js',
  './app/session-complete.js',
  './app/storage.js',
  './app/sync-meta.js',
  './app/tabs.js',
  './app/time.js',
  './app/ui.js',
  './data/lessons.json',
  './data/guides.json',
  './data/john1.json',
  './data/john2.json',
  './data/john3.json',
  './data/john4.json',
  './data/john5.json',
  './data/john6.json',
  './data/john7.json',
  './data/john8.json',
  './data/john9.json',
  './data/john10.json',
  './data/john11.json',
  './data/john12.json',
  './data/john13.json',
  './data/john14.json',
  './data/john15.json',
  './data/john16.json',
  './data/john17.json',
  './data/john18.json',
  './data/john19.json',
  './data/john20.json',
  './data/john21.json',
];
const MEDIA_FILES = [
  './assets/fonts/FirststepSans.woff2',
  './assets/fonts/RIDIBatang.woff2',
  './assets/sounds/bell-medium.mp3',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const app = await caches.open(CACHE_VERSION);
    await app.addAll(APP_FILES.map(u => new Request(u, { cache: 'reload' })));
    const media = await caches.open(MEDIA_CACHE);
    for (const u of MEDIA_FILES) if (!await media.match(u)) await media.add(u);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION && k !== MEDIA_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function fromMedia(request) {
  const cache = await caches.open(MEDIA_CACHE);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.status === 200) cache.put(request, res.clone());
  return res;
}

// 소리는 아이폰이 조금씩 나누어 달라고 하므로(Range) 저장해 둔 것에서 잘라 줌
async function audioRange(request) {
  const m = /bytes=(\d+)-(\d*)/.exec(request.headers.get('range') || '');
  const full = await fromMedia(new Request(request.url));
  if (!m || full.status !== 200) return full;
  const buf = await full.arrayBuffer();
  const start = +m[1], end = Math.min(m[2] ? +m[2] : buf.byteLength - 1, buf.byteLength - 1);
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' },
  });
}

// 앱 파일: 늘 새것을 먼저 받고, 인터넷이 없거나 4초 넘게 걸리면 저장해 둔 것을 씀
async function fromNetwork(event) {
  const cache = await caches.open(CACHE_VERSION);
  const saved = () => cache.match(event.request, { ignoreSearch: true })
    .then(hit => hit || (event.request.mode === 'navigate' ? cache.match('./index.html') : undefined));
  const net = fetch(event.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
    if (res.ok) event.waitUntil(cache.put(event.request.url.split('?')[0], res.clone()));
    return res;
  });
  net.catch(() => {});
  try {
    const slow = new Promise(r => setTimeout(r, 4000)).then(saved);
    const first = await Promise.race([net, slow]);
    return first || await net;
  } catch (e) {
    const hit = await saved();
    if (hit) return hit;
    throw e;
  }
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Firebase SDK (주소에 판 번호가 있어 바뀌지 않음) — 한 번 받으면 저장해 둔 것을 씀
  if (url.origin === 'https://www.gstatic.com' && url.pathname.startsWith('/firebasejs/10.13.2/')) {
    event.respondWith(fromMedia(request));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (/\.mp3$/.test(url.pathname)) { event.respondWith(audioRange(request)); return; }
  if (/\.(woff2?|png|svg|ico)$/.test(url.pathname)) { event.respondWith(fromMedia(request)); return; }
  event.respondWith(fromNetwork(event));
});
