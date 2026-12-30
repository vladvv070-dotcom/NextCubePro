/* ============================================================
   Next Cube Pro -- automatic saving of solves
   Every N solves, without any question:
   - a copy goes into this browser (always, on every device);
   - a file goes into the folder chosen once (Chrome, Edge, Opera,
     also on Android). A download can not do that: the browser asks
     "where to save" if its settings say so.
   Browsers without folders: a usual download. iPhone and iPad let
   no site write files by itself, so there it is the copies and the
   button "Save now".
   ============================================================ */

const AutoSave = (() => {
    const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const MODE = typeof window.showDirectoryPicker === 'function' ? 'folder' : IOS ? 'copies' : 'download';
    const FILE_COUNT = 'autoSaveUnsaved', COPY_COUNT = 'autoSaveSinceCopy';

    const settings = () => window.settingsManager?.settings || {};
    const every = () => Math.max(1, parseInt(settings().autoExportEvery, 10) || 10);
    const count = key => Number(AppStorage.getRaw(key)) || 0;
    const setCount = (key, n) => AppStorage.setRaw(key, String(n));
    const solvesIn = sessions => Object.values(sessions || {}).reduce((n, s) => n + (s?.solves?.length || 0), 0);
    const owner = () => AppStorage.getRaw('lastSyncedUid') || '';
    const two = n => String(n).padStart(2, '0');
    const day = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
    const clock = d => `${two(d.getHours())}-${two(d.getMinutes())}-${two(d.getSeconds())}`;

    // ── Storage: the folder and the copies ──

    function store(name, mode, action) {
        return new Promise((resolve, reject) => {
            const open = indexedDB.open('firecube-autoexport', 2);
            open.onupgradeneeded = () => {
                for (const key of ['handles', 'copies']) {
                    if (!open.result.objectStoreNames.contains(key)) open.result.createObjectStore(key);
                }
            };
            open.onerror = () => reject(open.error);
            open.onsuccess = () => {
                const db = open.result;
                db.onversionchange = () => db.close();
                const tx = db.transaction(name, mode), request = action(tx.objectStore(name));
                tx.oncomplete = () => { db.close(); resolve(request?.result); };
                tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
            };
        });
    }

    // ── Copies in this browser ──
    // The key says all that a list needs: "time|solves|account".

    const parseKey = key => {
        const [at, solves, uid] = String(key).split('|');
        return { key, at: Number(at), solves: Number(solves), uid };
    };
    async function copies() {
        const keys = await store('copies', 'readonly', s => s.getAllKeys());
        return keys.map(parseKey).filter(c => c.uid === owner()).sort((a, b) => b.at - a.at);
    }

    async function makeCopy() {
        const solves = solvesIn(window.timer.sessions);
        if (!solves) return;
        const text = JSON.stringify({ sessions: window.timer.sessions, currentSessionId: window.timer.currentSessionId });
        await store('copies', 'readwrite', s => s.put(text, `${Date.now()}|${solves}|${owner()}`));
        setCount(COPY_COUNT, 0);
        // Stay: the last three, and the last one of each of the five latest days
        const days = new Set(), old = (await copies()).filter((copy, i) => {
            const date = day(new Date(copy.at)), firstOfDay = !days.has(date) && days.size < 5;
            if (firstOfDay) days.add(date);
            return i >= 3 && !firstOfDay;
        });
        if (old.length) await store('copies', 'readwrite', s => { old.forEach(copy => s.delete(copy.key)); });
    }

    async function restore(copy) {
        const yes = await AppWindows.confirm(tr('copiesRestoreTitle', { date: when(copy.at) }), { text: tr('copiesRestoreText'), okText: tr('copiesRestoreBtn') });
        if (!yes) return;
        const text = await store('copies', 'readonly', s => s.get(copy.key));
        const have = new Set(Object.values(window.timer.sessions).flatMap(s => s.solves.map(solve => window.timer._solveIdBase(solve.id))));
        // New ids: an id that was deleted once is removed again by the synchronization
        const missing = window.timer._parseFireCubeJson(text).map(session => {
            const newIds = new Map();
            const solves = session.solves.filter(solve => !have.has(window.timer._solveIdBase(solve.id))).map(solve => {
                const id = `s_copy_${solve.timestamp || Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
                newIds.set(solve.id, id);
                return { ...solve, id };
            });
            return { ...session, ownFile: false, newIds, solves };
        }).filter(session => session.solves.length);
        if (!missing.length) return AppWindows.notice(tr('copiesNothingMissing'));
        window.timer._finishImport(tr('copiesLabel'), missing);
    }

    const when = at => new Date(at).toLocaleString(isRu() ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

    async function showCopies(button) {
        const list = await copies().catch(() => []);
        if (!list.length) return AppWindows.notice(tr('copiesEmpty'), tr('copiesEmptyText', { n: every() }));
        AppWindows.openMenu(button, list.map(copy => ({ label: when(copy.at), note: tr('solvesCount', { n: copy.solves }), run: () => restore(copy) })), { title: tr('copiesChoose') });
    }

    // ── Files ──

    let folder = null; // FileSystemDirectoryHandle
    let state = 'none'; // none, ask (the browser took the access back), ready, failed

    async function checkFolder() {
        if (MODE !== 'folder') return;
        folder = await store('handles', 'readonly', s => s.get('dir')).catch(() => null) || null;
        const access = folder ? await folder.queryPermission({ mode: 'readwrite' }).catch(() => 'prompt') : null;
        state = !folder ? 'none' : access === 'granted' ? 'ready' : 'ask';
    }

    async function writeToFolder(file) {
        const [, base, ext] = file.name.match(/^(.*)(\.\w+)$/);
        let name = `${base}-${day(new Date())}${ext}`;
        const size = new Blob([file.text]).size;
        // One file a day. It is left alone if it holds far more than there is now
        // (the data of the site was cleared, another account): then a file beside it.
        const before = await folder.getFileHandle(name).then(h => h.getFile()).catch(error => {
            if (error.name !== 'NotFoundError') throw error;
            return null;
        });
        if (before && size < before.size * 0.8) name = name.replace(ext, `-${clock(new Date())}${ext}`);
        const handle = await folder.getFileHandle(name, { create: true });
        const stream = await handle.createWritable(); // the old file stays until close()
        try {
            await stream.write(file.text);
            await stream.close();
        } catch (error) {
            await stream.abort?.().catch(() => {});
            throw error;
        }
    }

    const buildFile = () => window.timer.buildExport(settings().autoExportFormat);
    const datedName = file => file.name.replace(/(\.\w+)$/, `-${day(new Date())}-${clock(new Date())}$1`);

    async function saveFile() {
        if (!solvesIn(window.timer.sessions)) return false;
        const solvesBefore = count(FILE_COUNT), file = buildFile();
        if (MODE === 'folder') {
            if (state !== 'ready') return false;
            try { await writeToFolder(file); }
            catch (error) {
                console.error('Autosave could not write the file:', error);
                await checkFolder();
                if (state === 'ready') state = 'failed'; // moved, deleted, no space
                return false;
            }
        } else if (MODE === 'download') {
            window.timer._downloadFile(datedName(file), file.text, file.mime);
        } else return false;
        // Solves made while the file was written are not in it
        setCount(FILE_COUNT, Math.max(0, count(FILE_COUNT) - solvesBefore));
        AppStorage.setRaw('autoSaveLastAt', String(Date.now()));
        return true;
    }

    // One after another: two writes at once would spoil each other
    let queue = Promise.resolve();
    const inQueue = job => (queue = queue.then(job, job).catch(error => { console.error('Autosave:', error); return false; }));

    async function saveIfDue() {
        if (count(COPY_COUNT) >= every()) await makeCopy().catch(error => console.error('Autosave copy:', error));
        if (settings().autoExportEnabled && MODE !== 'copies' && count(FILE_COUNT) >= every()) {
            if (!await saveFile()) remind();
        }
        render();
    }

    function solveAdded() {
        setCount(COPY_COUNT, count(COPY_COUNT) + 1);
        if (settings().autoExportEnabled) setCount(FILE_COUNT, count(FILE_COUNT) + 1);
        if (count(COPY_COUNT) >= every() || count(FILE_COUNT) >= every()) setTimeout(() => inQueue(saveIfDue), 400);
    }

    // ── The folder: chosen or allowed again, only by a press ──

    async function connectFolder({ change = false } = {}) {
        try {
            if (folder && !change && state === 'ask') {
                if (await folder.requestPermission({ mode: 'readwrite' }) !== 'granted') return;
            } else {
                const chosen = await window.showDirectoryPicker({ id: 'autosave', mode: 'readwrite', startIn: 'documents' });
                if (await chosen.queryPermission({ mode: 'readwrite' }) !== 'granted'
                    && await chosen.requestPermission({ mode: 'readwrite' }) !== 'granted') return;
                folder = chosen;
                await store('handles', 'readwrite', s => s.put(chosen, 'dir'));
            }
            state = 'ready';
        } catch (error) {
            if (error.name !== 'AbortError') AppWindows.notice(tr('autoSaveFolderError'), tr('autoSaveFolderErrorText'));
            return;
        }
        hideReminder();
        await inQueue(saveFile); // shows at once that it works
        render();
    }

    async function saveNow() {
        await inQueue(makeCopy);
        if (!solvesIn(window.timer.sessions)) return AppWindows.notice(tr('autoSaveNothing'));
        if (MODE === 'folder' && (state === 'ready' || settings().autoExportEnabled)) {
            if (state !== 'ready') return connectFolder();
            await inQueue(saveFile);
            return render();
        }
        const file = buildFile(), name = datedName(file);
        // On iPhone the share menu has "Save to Files"
        if (MODE === 'copies') {
            const shared = new File([file.text], name, { type: file.mime });
            if (navigator.canShare?.({ files: [shared] })) {
                try { return await navigator.share({ files: [shared] }); }
                catch (error) { if (error.name === 'AbortError') return; }
            }
        }
        window.timer._downloadFile(name, file.text, file.mime);
    }

    // ── Reminder: files are switched on, but there is nowhere to write ──

    let dismissed = false;
    function remind() {
        if (MODE !== 'folder' || state === 'ready' || dismissed) return;
        DOM('autoSaveText').textContent = state === 'ask' ? tr('autoSaveAsk', { folder: folder.name }) : tr(state === 'failed' ? 'autoSaveFailed' : 'autoSaveNoFolder');
        DOM('autoSaveAllow').textContent = tr(state === 'ask' ? 'autoSaveAllow' : 'autoExportChooseBtn');
        DOM('autoSaveBar').classList.add('visible');
    }
    const hideReminder = () => DOM('autoSaveBar').classList.remove('visible');

    // ── Settings ──

    function render() {
        const on = !!settings().autoExportEnabled, files = on && MODE !== 'copies';
        DOM('autoExportToggleRow').classList.toggle('hidden', MODE === 'copies');
        DOM('autoExportToggle').classList.toggle('active', on);
        DOM('autoExportToggle').setAttribute('aria-checked', String(on));
        DOM('autoExportFolderRow').classList.toggle('hidden', !files);
        DOM('autoSaveIosNote').classList.toggle('hidden', MODE !== 'copies');
        DOM('autoExportFolderDesc').classList.toggle('hidden', MODE !== 'folder');
        DOM('autoExportEveryInput').value = every();
        DOM('autoExportFormatSelect').value = settings().autoExportFormat || 'firecube';
        DOM('autoExportChooseFolderBtn').classList.toggle('hidden', MODE !== 'folder');
        DOM('autoExportFolderBtnLabel').textContent = tr(state === 'ask' ? 'autoSaveAllow' : state === 'ready' ? 'autoSaveChangeFolder' : 'autoExportChooseBtn');
        const status = DOM('autoExportFolderStatus'), last = Number(AppStorage.getRaw('autoSaveLastAt')) || 0;
        const text = MODE === 'download' ? tr('autoSaveDownloads')
            : state === 'ready' ? tr('autoExportFolderSet', { folder: folder.name })
            : state === 'ask' ? tr('autoSaveAsk', { folder: folder.name })
            : tr(state === 'failed' ? 'autoSaveFailed' : 'autoExportFolderUnset');
        status.textContent = text + (last && (state === 'ready' || MODE === 'download') ? ` · ${tr('autoSaveLast', { date: when(last) })}` : '');
        status.classList.toggle('is-set', state === 'ready');
        status.classList.toggle('is-problem', MODE === 'folder' && state !== 'ready');
    }

    async function init() {
        const change = (key, value) => { settings()[key] = value; window.settingsManager.saveSettings(); render(); };
        DOM('autoExportToggle').addEventListener('click', () => {
            const on = !settings().autoExportEnabled;
            setCount(FILE_COUNT, 0);
            change('autoExportEnabled', on);
            if (!on) hideReminder();
            else if (MODE === 'folder' && state !== 'ready') connectFolder();
        });
        DOM('autoExportEveryInput').addEventListener('change', event => {
            const n = parseInt(event.target.value, 10);
            change('autoExportEvery', n > 0 ? Math.min(n, 1000) : 10);
        });
        DOM('autoExportFormatSelect').addEventListener('change', event => change('autoExportFormat', event.target.value));
        DOM('autoExportChooseFolderBtn').addEventListener('click', () => connectFolder({ change: state === 'ready' }));
        DOM('autoSaveNowBtn').addEventListener('click', saveNow);
        DOM('autoSaveCopiesBtn').addEventListener('click', event => showCopies(event.currentTarget));
        DOM('autoSaveAllow').addEventListener('click', event => { event.currentTarget.blur(); connectFolder(); });
        DOM('autoSaveLater').addEventListener('click', event => { event.currentTarget.blur(); dismissed = true; hideReminder(); });
        DOM('settingsBtn')?.addEventListener('click', render);
        window.addEventListener('languagechange', () => { render(); if (DOM('autoSaveBar').classList.contains('visible')) remind(); });

        await checkFolder();
        render();
        if (settings().autoExportEnabled) remind();
        // The page was closed before the last save was finished
        inQueue(saveIfDue);
        // Asks the browser not to clear the data of the site when space runs low
        if (solvesIn(window.timer.sessions)) navigator.storage?.persist?.().catch(() => {});
    }
    window.addEventListener('timer-ready', init);

    return {
        solveAdded,
        // The account was deleted: its copies go too
        async forget(uid) {
            const keys = await store('copies', 'readonly', s => s.getAllKeys());
            await store('copies', 'readwrite', s => { keys.filter(key => parseKey(key).uid === (uid || '')).forEach(key => s.delete(key)); });
        }
    };
})();

window.AutoSave = AutoSave;
