/* ============================================================
   Next Cube Pro -- blinking "not synchronized" button
   Shown only to a signed-in person, and only when this device and the cloud
   really differ (see AppSync.problem). One click synchronizes. It is hidden
   during a solve together with the rest of the page (css/account.css).
   The same button offers to reload the page when a newer version is published
   (to everybody, signed in or not).
   ============================================================ */
(() => {
    // A difference that disappears by itself in a moment is not worth a signal.
    const SHOW_AFTER_MS = 4000;
    const DONE_MS = 2500;
    const FIREBASE_WAIT_MS = 15000;
    const startedAt = Date.now();
    const VERSION_CHECK_MS = 10 * 60 * 1000;
    let newVersion = false, versionCheckedAt = 0;
    let button = null, since = 0, doneUntil = 0, clicked = false;

    // The published page is the only place where the version is written. If it
    // did not change, the server answers "not modified" without the page itself.
    const versionIn = html => (/class="version-display">\s*(\d+(?:\.\d+)*)/.exec(html) || [])[1] || '';
    function isNewer(a, b) {
        const x = a.split('.').map(Number), y = b.split('.').map(Number);
        for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
        return false;
    }
    async function checkVersion() {
        if (newVersion || document.visibilityState !== 'visible' || navigator.onLine === false || window.timer?.isRunning) return;
        if (Date.now() - versionCheckedAt < VERSION_CHECK_MS) return;
        versionCheckedAt = Date.now();
        try {
            const response = await fetch(location.pathname, { cache: 'no-cache', credentials: 'same-origin' });
            const published = response.ok ? versionIn(await response.text()) : '';
            const current = document.querySelector('.version-display')?.textContent.trim() || '';
            newVersion = !!published && !!current && isNewer(published, current);
            update();
        } catch (_) { /* no connection: next time */ }
    }
    async function reloadPage() {
        // Solves are already saved in this browser; what has time also goes to the cloud.
        try { await window.AppSync?.flushEverything?.(3000); } catch (_) { /* sent after the reload */ }
        location.reload();
    }

    function build() {
        button = document.createElement('button');
        button.type = 'button';
        button.id = 'syncAlert';
        button.className = 'sync-alert hidden';
        button.innerHTML = '<span class="sync-alert-dot" aria-hidden="true"></span><span class="sync-alert-text" role="status"><b></b> <small></small></span>';
        button.addEventListener('click', async () => {
            button.blur(); // otherwise the space bar would press it instead of starting the timer
            if (clicked) return;
            clicked = true;
            const reload = button.dataset.state === 'update';
            update();
            if (reload) { reloadPage(); return; }
            const unlock = setTimeout(() => { clicked = false; update(); }, 25000);
            try { await window.AppSync?.requestSync?.({ verify: true }); }
            finally { clearTimeout(unlock); clicked = false; update(); }
        });
        // It sits in the timer box, where a press starts the timer: keep it to itself.
        ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click'].forEach(type =>
            button.addEventListener(type, event => event.stopPropagation()));
        (DOM('timerBox') || document.body).appendChild(button);
    }

    function problem() {
        // Without a connection Firebase may not load at all.
        if (!window.CubeAuth?.getCurrentUser?.()) {
            const waiting = AppStorage.getJSON('authUser')?.uid && window.PendingSync?.hasPending?.();
            return waiting && Date.now() - startedAt > FIREBASE_WAIT_MS ? 'offline' : null;
        }
        return window.AppSync?.problem?.() || null;
    }

    // [what is wrong, what to do]
    function text(state) {
        if (state === 'syncing') return [tr('syncAlertSyncing'), ''];
        if (state === 'update') return [tr('updateAlertTitle'), tr('updateAlertPress')];
        if (state === 'done') return [tr('syncAlertDone'), ''];
        if (state === 'behind') return [tr('syncAlertBehind'), tr('syncAlertPress')];
        if (state !== 'paused') return [tr('syncAlertTitle'), tr(state === 'offline' ? 'syncAlertOffline' : 'syncAlertPress')];
        const time = new Date(window.AppSync.pausedUntil()).toLocaleTimeString(getLang() === 'ru' ? 'ru-RU' : 'en-US', { hour: '2-digit', minute: '2-digit' });
        return [tr('syncAlertTitle'), tr('syncAlertPaused', { time })];
    }

    function update() {
        if (!button) return;
        const now = Date.now(), shown = !button.classList.contains('hidden');
        let state = problem();
        // A reload also synchronizes, so it comes first, but not without a connection.
        if (newVersion && state !== 'offline' && navigator.onLine !== false) {
            state = clicked ? 'syncing' : 'update';
        } else if (state) {
            since = since || now;
            doneUntil = 0;
            if (!shown && now - since < SHOW_AFTER_MS) return;
            if (clicked || (shown && window.AppSync?.isSyncing?.())) state = 'syncing';
        } else {
            since = 0;
            if (clicked) state = 'syncing';
            else if (shown && button.dataset.state !== 'done') { doneUntil = now + DONE_MS; state = 'done'; }
            else if (now < doneUntil) state = 'done';
            // Signed out: there is nothing to report.
            if (!window.CubeAuth?.getCurrentUser?.()) state = null;
        }
        button.classList.toggle('hidden', !state);
        if (!state) return;
        button.dataset.state = state;
        const value = text(state);
        ['b', 'small'].forEach((tag, i) => {
            const part = button.querySelector(tag);
            if (part.textContent !== value[i]) part.textContent = value[i];
        });
    }

    build();
    window.addEventListener('sync-status', () => setTimeout(update, 0));
    window.addEventListener('languagechange', update);
    setInterval(update, 1000);
    setTimeout(checkVersion, 5000);
    setInterval(checkVersion, 60000); // really asks once in VERSION_CHECK_MS
    document.addEventListener('visibilitychange', checkVersion);
})();
