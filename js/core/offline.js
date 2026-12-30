/* ============================================================
   Next Cube Pro -- the site opens without a connection
   Starts sw.js, which keeps a copy of the site in this browser, and
   tells in the settings whether the copy is ready.
   ============================================================ */

(() => {
    const version = document.querySelector('.version-display').textContent.trim();
    // On the own computer the copy would hide fresh changes of the files.
    // To try it there: localStorage.setItem('offlineTest', '1')
    const own = ['localhost', '127.0.0.1'].includes(location.hostname);
    const possible = 'serviceWorker' in navigator && 'caches' in window && !!version
        && (own ? AppStorage.getRaw('offlineTest') === '1' : location.protocol === 'https:');
    let failed = false;

    async function render() {
        const status = DOM('offlineStatus');
        const ready = possible && await caches.has(`ncp-page-${version}`).catch(() => false) && !!navigator.serviceWorker.controller;
        status.textContent = tr(ready ? 'offlineReady' : possible && !failed ? 'offlineLoading' : 'offlineImpossible');
        status.classList.toggle('is-set', ready);
    }

    async function start() {
        try {
            await navigator.serviceWorker.register(`sw.js?v=${version}`, { updateViaCache: 'none' });
            const worker = (await navigator.serviceWorker.ready).active;
            // Fonts and pictures this page has already loaded without the worker
            const used = performance.getEntriesByType('resource').map(entry => entry.name);
            worker.postMessage({ keep: used });
        } catch (error) {
            failed = true;
            console.warn('The site was not saved for use without a connection:', error);
        }
        render();
    }

    window.addEventListener('timer-ready', () => {
        DOM('settingsBtn').addEventListener('click', render);
        window.addEventListener('languagechange', render);
        render();
    });
    if (!possible) return;
    navigator.serviceWorker.addEventListener('controllerchange', render);
    const later = () => setTimeout(start, 1500);
    if (document.readyState === 'complete') later();
    else window.addEventListener('load', later);
})();
