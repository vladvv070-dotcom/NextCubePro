/* ============================================================
   Next Cube Pro -- what is loaded after the timer
   Everything the timer itself does not need: the account, the phrases,
   the charts, the algorithm trainer. In index.html these
   files stand as <script type="text/plain" data-later="group" src="...">,
   which the browser does not load by itself.
   Later.load('charts') brings a group at once, when it is needed now.
   ============================================================ */

const Later = (() => {
    const files = new Map(), groups = new Map(), loaded = new Set();

    function loadFile(tag) {
        const { src } = tag;
        if (!files.has(src)) {
            files.set(src, new Promise((resolve, reject) => {
                const script = document.createElement('script');
                if (tag.hasAttribute('data-module')) script.type = 'module';
                script.src = src;
                script.onload = resolve;
                script.onerror = () => {
                    script.remove();
                    files.delete(src); // no connection: the next time again
                    reject(new Error(`${src} did not load`));
                };
                document.head.append(script);
            }));
        }
        return files.get(src);
    }

    function load(group) {
        if (!groups.has(group)) {
            const tags = [...document.querySelectorAll(`script[data-later="${group}"]`)];
            // Fetched all at once, but each runs only when the one before it has run:
            // after a lost file the next ones would break
            for (const tag of tags.slice(1)) {
                const link = document.createElement('link');
                link.rel = 'preload';
                link.as = 'script';
                link.href = tag.src;
                document.head.append(link);
            }
            const all = tags.reduce((before, tag) => before.then(() => loadFile(tag)), Promise.resolve());
            groups.set(group, all);
            all.then(() => loaded.add(group), () => groups.delete(group));
        }
        return groups.get(group);
    }

    // The address, with its "?v=", of a file that is used in another way than as a script of the page
    const file = path => document.querySelector(`[data-file^="${path}?"]`).dataset.file;

    window.addEventListener('timer-ready', async () => {
        const quiet = group => load(group).catch(error => console.warn(error.message));
        const loadTrainer = () => load('algs').catch(() => AppWindows.notice(tr('laterFailed')));
        window.addEventListener('pagechange', event => { if (event.detail.section === 'algs') loadTrainer(); });
        // Pressed before it was loaded: the press is repeated when it is
        document.querySelector('.algs-modal').addEventListener('click', async event => {
            const button = event.target.closest('button');
            if (!button || loaded.has('algs')) return;
            event.stopImmediatePropagation();
            await loadTrainer();
            if (loaded.has('algs')) button.click();
        }, true);
        // One after another, so that a slow phone stays free for the timer
        await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 50)));
        for (const group of ['account', 'phrases', 'algs', 'charts']) {
            while (window.timer.isRunning) await new Promise(resolve => setTimeout(resolve, 1000));
            await quiet(group);
        }
    });

    return { load, file };
})();
