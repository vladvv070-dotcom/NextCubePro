/* ============================================================
   Next Cube Pro -- start and stop with the hands: the switch
   The camera code itself is loaded only by those who turned it on.
   The camera never starts by itself when the page is opened.
   ============================================================ */

const CameraSwitch = (() => {
    const KEY = 'cameraTimer'; // { on, record: video of a new best, deviceId, mirror, aspect, rest: how the hands lie }
    let saved = null;

    function read() {
        if (saved) return saved;
        const { on = false, record = false, deviceId = '', mirror = true, aspect = 0, rest = null } = AppStorage.getJSON(KEY) || {};
        return saved = { on, record, deviceId, mirror, aspect, rest };
    }
    function save(change) {
        Object.assign(read(), change);
        AppStorage.setJSON(KEY, saved);
        render();
    }

    function render() {
        const { on, record } = read();
        DOM('cameraToggle').classList.toggle('active', on);
        DOM('cameraToggle').setAttribute('aria-checked', String(on));
        DOM('cameraRecordRow').classList.toggle('hidden', !on || !window.MediaRecorder);
        DOM('cameraRecord').classList.toggle('active', record);
        DOM('cameraRecord').setAttribute('aria-checked', String(record));
        DOM('cameraChip').classList.toggle('hidden', !on);
        if (on && !DOM('cameraChipText').textContent) DOM('cameraChipText').textContent = tr('camTurnOn');
    }

    // name: what to do when the code is there
    const use = name => Later.load('camera').then(() => HandsCamera[name](), () => AppWindows.notice(tr('laterFailed')));

    window.addEventListener('timer-ready', () => {
        DOM('cameraToggle').addEventListener('click', () => use('toggle'));
        DOM('cameraRecord').addEventListener('click', () => save({ record: !read().record }));
        DOM('cameraSetup').addEventListener('click', () => use('open'));
        DOM('cameraChip').addEventListener('click', () => use('press'));
        window.addEventListener('languagechange', () => { if (typeof HandsCamera === 'undefined') DOM('cameraChipText').textContent = ''; render(); });
        render();
    });

    // From the timer: the video of the solve, when the camera is on
    const started = () => { if (typeof HandsCamera !== 'undefined') HandsCamera.solving(); };
    const solved = solve => { if (typeof SolveVideo !== 'undefined') SolveVideo.solved(solve); };

    return { read, save, started, solved };
})();
