/* ============================================================
   Next Cube Pro -- start and stop with the hands: the switch
   The camera code itself is loaded only by those who turned it on.
   The camera never starts by itself when the page is opened.
   ============================================================ */

const CameraSwitch = (() => {
    const KEY = 'cameraTimer'; // { on, deviceId, mirror, sensitivity, zones, aspect, model }
    let saved = null;

    const read = () => saved ||= { on: false, deviceId: '', mirror: true, sensitivity: 3, zones: null, aspect: 0, model: null, ...AppStorage.getJSON(KEY) };
    function save(change) {
        Object.assign(read(), change);
        AppStorage.setJSON(KEY, saved);
        render();
    }

    function render() {
        const { on } = read();
        DOM('cameraToggle').classList.toggle('active', on);
        DOM('cameraToggle').setAttribute('aria-checked', String(on));
        DOM('cameraChip').classList.toggle('hidden', !on);
        if (on && !DOM('cameraChipText').textContent) DOM('cameraChipText').textContent = tr('camTurnOn');
    }

    // name: what to do when the code is there
    const use = name => Later.load('camera').then(() => HandsCamera[name](), () => AppWindows.notice(tr('laterFailed')));

    window.addEventListener('timer-ready', () => {
        DOM('cameraToggle').addEventListener('click', () => use('toggle'));
        DOM('cameraSetup').addEventListener('click', () => use('open'));
        DOM('cameraChip').addEventListener('click', () => use('press'));
        window.addEventListener('languagechange', () => { if (typeof HandsCamera === 'undefined') DOM('cameraChipText').textContent = ''; render(); });
        render();
    });

    return { read, save };
})();
