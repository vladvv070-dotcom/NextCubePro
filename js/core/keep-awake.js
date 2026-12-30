/* ============================================================
   Next Cube Pro -- the screen stays on during a solve
   On phones and tablets also for five minutes after the last touch:
   scrambling a big puzzle takes long, and nobody touches the screen.
   Browsers that can not do this simply go on as before.
   ============================================================ */

const KeepAwake = (() => {
    const AFTER_TOUCH_MS = 5 * 60 * 1000;
    const LONGEST_SOLVE_MS = 60 * 60 * 1000; // a timer that was forgotten
    let solveUntil = 0, touchUntil = 0;
    let lock = null, asking = false, check = 0;

    async function update() {
        clearTimeout(check);
        const left = Math.max(solveUntil, touchUntil) - Date.now();
        if (left <= 0) {
            lock?.release().catch(() => {});
            lock = null;
            return;
        }
        check = setTimeout(update, left);
        if (lock || asking || document.visibilityState !== 'visible') return;
        asking = true;
        try {
            const own = lock = await navigator.wakeLock.request('screen');
            // The browser takes it back when the page is hidden
            own.addEventListener('release', () => { if (lock === own) lock = null; });
        } catch (_) { /* battery saver: not allowed now */ }
        asking = false;
        if (Math.max(solveUntil, touchUntil) <= Date.now()) update();
    }

    if ('wakeLock' in navigator) {
        document.addEventListener('visibilitychange', update);
        if (matchMedia('(pointer: coarse)').matches) {
            document.addEventListener('pointerdown', () => { touchUntil = Date.now() + AFTER_TOUCH_MS; update(); }, { capture: true, passive: true });
        }
    }

    return {
        // Turns of a smart cube count like touches
        touch() {
            if (!('wakeLock' in navigator)) return;
            touchUntil = Date.now() + AFTER_TOUCH_MS;
            update();
        },
        solve(running) {
            if (!('wakeLock' in navigator)) return;
            solveUntil = running ? Date.now() + LONGEST_SOLVE_MS : 0;
            update();
        }
    };
})();
