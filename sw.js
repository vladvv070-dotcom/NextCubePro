/* ============================================================
   Next Cube Pro -- copy of the site for use without a connection

   The version comes with the address: js/core/offline.js registers
   "sw.js?v=2.30.0", so a new version of the site is a new worker with a new
   copy. The page and all its files with "?v=" are saved together or not at
   all. "?v=" is a print of what is in the file (tools/stamp.js), so a page
   never meets files of another version, and the files that did not change are
   taken from the copy of the version before instead of the network.

   With a connection the page itself always comes from the server, so an
   update is seen at once. Nothing else is touched: Firebase data and
   the leaderboard go past this file.
   ============================================================ */

const VERSION = new URL(self.location).searchParams.get('v');
const PAGE_CACHE = `ncp-page-${VERSION}`;
const FILE_CACHE = 'ncp-files-1'; // fonts, pictures, libraries: the same for all versions
const HOME = new URL('./', self.location).href;
// The same files in all pages, other texts. The list is checked by tools/stamp.js
const PAGES = ['', 'en/', 'algoritmy/', 'en/algorithms/', 'bluetooth-taymer/', 'en/bluetooth-timer/',
    'o-proekte/', 'en/about/', 'politika-konfidencialnosti/', 'en/privacy-policy/'].map(path => HOME + path);
const PAGE_WAIT_MS = 5000;

const LIBRARY = [
    'vendor/cubing-0.66.1/big-puzzle-orientation-KJL4OFV2-M73ICVZC.js',
    'vendor/cubing-0.66.1/chunk-2HUGOXDC.js',
    'vendor/cubing-0.66.1/chunk-6C3IN4OW.js',
    'vendor/cubing-0.66.1/chunk-FVEK3CXI.js',
    'vendor/cubing-0.66.1/chunk-KUNYYBIK.js',
    'vendor/cubing-0.66.1/chunk-REJGHR4C.js',
    'vendor/cubing-0.66.1/chunk-S6E5BKDP.js',
    'vendor/cubing-0.66.1/chunk-VO5UNQTR.js',
    'vendor/cubing-0.66.1/chunk-YH32FNTJ.js',
    'vendor/cubing-0.66.1/inside-UWSZBO4Y-UJRS2WSJ.js',
    'vendor/cubing-0.66.1/puzzle-geometry-VBL4FOQ6.js',
    'vendor/cubing-0.66.1/puzzles-dynamic-3x3x3-CMH2HHH5-UPUKISFR.js',
    'vendor/cubing-0.66.1/puzzles-dynamic-4x4x4-UFAQS3QG-QD4EZNWE.js',
    'vendor/cubing-0.66.1/puzzles-dynamic-megaminx-EFR4GQFA-XOMA7MSQ.js',
    'vendor/cubing-0.66.1/puzzles-dynamic-side-events-KF3PEOJN-Z6IW4ZRB.js',
    'vendor/cubing-0.66.1/scramble.js',
    'vendor/cubing-0.66.1/search-dynamic-sgs-side-events-5GQDHSJR-LVYGYCW3.js',
    'vendor/cubing-0.66.1/search-dynamic-solve-3x3x3-6UMZH4WB-BKQ55H7G.js',
    'vendor/cubing-0.66.1/search-dynamic-solve-4x4x4-KNSBAM7Q-TKRA3LGQ.js',
    'vendor/cubing-0.66.1/search-worker-entry.js',
    'vendor/cubing-0.66.1/twips-IMF5RNH5-TOJU2OXB.js',
    'vendor/cubing-0.66.1/twips_wasm_bg-TJNYGA2C-4JIZWC6Q-DLTH7URR.js'
];
const LOOK = [
    'fonts/manrope-latin.woff2', 'fonts/manrope-cyrillic.woff2', 'fonts/anybody-latin.woff2',
    'favicon.ico', 'manifest.json', 'images/favicon-16x16.png', 'images/favicon-32x32.png', 'images/android-chrome-192x192.png'
];
// The login library. Without it the site works too, only without the account.
const FIREBASE = 'https://www.gstatic.com/firebasejs/';
const FIREBASE_FILES = ['app', 'auth', 'firestore'].map(name => `${FIREBASE}10.13.2/firebase-${name}.js`);

const keepFile = async (cache, url) => {
    if (await cache.match(url, { ignoreVary: true })) return;
    const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (response.status !== 200) throw new Error(`${response.status} ${url}`);
    await cache.put(url, response);
};

// Is it really the file that the page asks for? Right after an update the server
// may still give the old one. The print is counted as in tools/stamp.js.
async function isGenuine(url, response) {
    const bytes = new Uint8Array(await response.clone().arrayBuffer());
    const text = bytes.filter((byte, i) => !(byte === 13 && bytes[i + 1] === 10));
    const print = new Uint8Array(await crypto.subtle.digest('SHA-256', text));
    return [...print.slice(0, 5)].map(byte => byte.toString(16).padStart(2, '0')).join('') === new URL(url).searchParams.get('v');
}

async function keepOwn(cache, url) {
    for (const mode of ['default', 'reload']) {
        const response = await fetch(url, { cache: mode });
        if (response.status === 200 && await isGenuine(url, response)) return cache.put(url, response);
    }
    throw new Error(`An old or broken file: ${url}`);
}

async function savePage() {
    const pages = await Promise.all(PAGES.map(url => fetch(url, { cache: 'reload' })));
    const texts = await Promise.all(pages.map(response => response.clone().text()));
    // Right after an update the server may still give the old page: next visit
    if (!pages.every(({ ok }, i) => ok && texts[i].includes(`class="version-display">${VERSION}<`))) throw new Error(`The page is not ${VERSION}`);
    const own = [...texts[0].matchAll(/ (?:src|href|data-file)="((?:js|css|vendor)\/[^"]+\?v=[^"]+)"/g)].map(match => match[1]);
    const cache = await caches.open(PAGE_CACHE);
    // The module for smart cubes is big and few need it: kept only when it was used
    const wanted = [...new Set(own)].filter(path => !path.startsWith('vendor/smartcube.js'));
    const missing = [];
    for (const path of own) {
        const url = new URL(path, HOME).href, saved = await caches.match(url, { ignoreVary: true });
        if (saved) await cache.put(url, saved);
        else if (wanted.includes(path)) missing.push(url);
    }
    await Promise.all(missing.map(url => keepOwn(cache, url)));
    const files = await caches.open(FILE_CACHE);
    await Promise.all([...LIBRARY, ...LOOK].map(path => keepFile(files, new URL(path, HOME).href)));
    await Promise.allSettled(FIREBASE_FILES.map(url => keepFile(files, url)));
    await Promise.all(PAGES.map((url, i) => cache.put(url, pages[i])));
}

self.addEventListener('install', event => event.waitUntil(
    savePage().then(() => self.skipWaiting(), async error => {
        await caches.delete(PAGE_CACHE);
        throw error;
    })
));

self.addEventListener('activate', event => event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('ncp-page-') && name !== PAGE_CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
})()));

// 'page' files change with the version, 'file' ones do not
function kindOf(url) {
    if (url.href.startsWith(FIREBASE)) return 'file';
    if (!url.href.startsWith(HOME)) return null;
    const path = url.href.slice(HOME.length).split(/[?#]/)[0];
    if (/^(js|css|vendor)\//.test(path) && url.searchParams.has('v')) return 'page';
    if (/^(fonts|images|vendor)\//.test(path) || path === 'favicon.ico' || path === 'manifest.json') return 'file';
    return null;
}

async function openPage(request, page) {
    const saved = await (await caches.open(PAGE_CACHE)).match(page);
    if (!saved) return fetch(request);
    const answer = fetch(request).then(response => response.status >= 500 ? saved : response, () => saved);
    // A connection so slow that it is as good as none
    return Promise.race([answer, new Promise(resolve => setTimeout(resolve, PAGE_WAIT_MS, saved))]);
}

async function openFile(request, kind) {
    const cache = await caches.open(kind === 'page' ? PAGE_CACHE : FILE_CACHE);
    const saved = await cache.match(request, { ignoreVary: true });
    if (saved) return saved;
    const response = await fetch(request);
    if (response.status !== 200) return response;
    const copy = response.clone();
    (async () => {
        if (kind === 'file' || await isGenuine(request.url, copy)) await cache.put(request, copy);
    })().catch(() => { /* no space */ });
    return response;
}

self.addEventListener('fetch', event => {
    const { request } = event, url = new URL(request.url);
    if (request.method !== 'GET' || request.headers.has('range')) return;
    // Also asked for by the code, for the text of another page: js/core/site-pages.js
    const page = (url.origin + url.pathname).replace(/index\.html$/, '');
    if (PAGES.includes(page)) return event.respondWith(openPage(request, page));
    if (request.mode === 'navigate') return;
    const kind = kindOf(url);
    if (kind) event.respondWith(openFile(request, kind));
});

self.addEventListener('message', event => {
    const urls = Array.isArray(event.data?.keep) ? event.data.keep.filter(url => kindOf(new URL(url)) === 'file') : [];
    event.waitUntil(caches.open(FILE_CACHE).then(cache => Promise.allSettled(urls.map(url => keepFile(cache, url)))));
});
