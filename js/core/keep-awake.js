/* ============================================================
   Next Cube Pro -- the screen stays on during a solve
   On phones and tablets also for five minutes after the last touch:
   scrambling a big puzzle takes long, and nobody touches the screen.
   Without a limit while the smart cube is used by voice (hold).
   Browsers that can not do this simply go on as before.
   ============================================================ */

const KeepAwake = (() => {
    const AFTER_TOUCH_MS = 5 * 60 * 1000;
    const LONGEST_SOLVE_MS = 60 * 60 * 1000; // a timer that was forgotten
    const AGAIN_MS = 15 * 1000; // the browser refused: asked again after this time
    let solveUntil = 0, touchUntil = 0, held = false, refused = false;
    let lock = null, asking = false, check = 0;
    const until = () => held ? Infinity : Math.max(solveUntil, touchUntil);

    function setRefused(value) {
        if (refused === value) return;
        refused = value;
        window.dispatchEvent(new CustomEvent('keepawakechange'));
    }

    async function update() {
        clearTimeout(check);
        const left = until() - Date.now();
        if (left <= 0) {
            lock?.release().catch(() => {});
            lock = null;
            return;
        }
        check = setTimeout(update, Math.min(left, held && !lock ? AGAIN_MS : 2 ** 31 - 1));
        if (lock || asking || document.visibilityState !== 'visible') return;
        asking = true;
        try {
            const own = lock = await navigator.wakeLock.request('screen');
            // The browser takes it back when the page is hidden
            own.addEventListener('release', () => {
                if (lock !== own) return;
                lock = null;
                if (held) setTimeout(update, 1000);
            });
            setRefused(false);
        } catch (_) { setRefused(true); /* battery saver: not allowed now */ }
        asking = false;
        if (until() <= Date.now() || held && lock) update();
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
        // On until it is switched off
        hold(on) {
            if (held === on || !('wakeLock' in navigator)) return;
            held = on;
            update();
        },
        state: () => !('wakeLock' in navigator) ? 'impossible' : held && refused ? 'refused' : lock ? 'on' : 'off',
        solve(running) {
            if (!('wakeLock' in navigator)) return;
            solveUntil = running ? Date.now() + LONGEST_SOLVE_MS : 0;
            update();
        }
    };
})();
