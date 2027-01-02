/* ============================================================
   Next Cube Pro -- a smart cube without looking at the screen
   The site says aloud that the scramble is right, the time of the
   solve, a lost connection. While a device is connected, the screen
   does not go dark: the browser stops the page together with it.
   ============================================================ */

const CubeVoice = (() => {
    const WRONG_AFTER_MS = 900; // a wrong turn that stays, not one in the middle of a double turn
    const LOW_BATTERY = 15;
    let wrongSaid = false, wrongLater = 0, batterySaid = false;

    const on = () => window.settingsManager?.settings.cubeVoice === true;
    const active = () => on() && SmartDevices.connected();
    const say = (key, vars) => settingsManager.speak(tr(key, vars));

    // "12, 34" is read in Russian as two numbers; English voices read 12.34 well
    function spoken(seconds) {
        const hundredths = Math.floor(seconds * 100 + 1e-6), minutes = Math.floor(hundredths / 6000);
        const whole = Math.floor(hundredths % 6000 / 100), rest = String(hundredths % 100).padStart(2, '0');
        if (!isRu()) return `${minutes ? `${minutes} minute${minutes > 1 ? 's' : ''} ` : ''}${whole}.${rest}`;
        const last = minutes % 10, teen = minutes % 100 > 10 && minutes % 100 < 20;
        const word = !teen && last === 1 ? 'минута' : !teen && last > 1 && last < 5 ? 'минуты' : 'минут';
        return `${minutes ? `${minutes} ${word} ` : ''}${whole}, ${rest[0] === '0' ? `ноль ${rest[1]}` : rest}`;
    }

    function hold() {
        KeepAwake.hold(active());
        showNote();
    }

    // ── What happened, from js/bluetooth/smart-devices.js and the timer ──

    function connected(kind) {
        batterySaid = false;
        if (on()) say(kind === 'cube' ? 'cvCubeOn' : 'cvTimerOn');
        hold();
    }

    function lost(kind) {
        scrambling(0);
        hold();
        if (!on()) return;
        say(kind === 'cube' ? 'cvCubeLost' : 'cvTimerLost');
        navigator.vibrate?.([200, 100, 200]);
    }

    // Disconnected by hand
    function released() {
        scrambling(0);
        hold();
    }

    function ready() {
        scrambling(0);
        if (active()) say('cvReady');
    }

    // wrong: how many moves lead back; begun: a cube that is only turned for fun is not corrected
    function scrambling(wrong, begun = false) {
        clearTimeout(wrongLater);
        if (!wrong) wrongSaid = false;
        else if (begun && !wrongSaid && active()) wrongLater = setTimeout(() => { wrongSaid = true; say('cvWrong'); }, WRONG_AFTER_MS);
    }

    function battery(level) {
        if (batterySaid || !(level <= LOW_BATTERY) || !active()) return;
        batterySaid = true;
        say('cvBattery', { n: level });
    }

    function solved(solve, record) {
        if (!active()) return;
        if (solve.dnf) return say('cvDnf');
        say(record ? 'cvRecord' : 'cvTime', { time: spoken(solve.time + (solve.penalty || 0)) + (solve.penalty ? `, ${tr('cvPlusTwo')}` : '') });
    }

    // ── The switch on the page "Bluetooth" ──

    function showNote() {
        const note = DOM('cubeVoiceNote'), canSpeak = 'speechSynthesis' in window;
        const text = !on() ? '' : !canSpeak ? 'voiceInspectionUnsupported' : !settingsManager.hasVoice() ? 'cvNoVoice'
            : { impossible: 'cvScreenImpossible', refused: 'cvScreenRefused' }[KeepAwake.state()] || '';
        note.textContent = text ? tr(text) : '';
        note.classList.toggle('hidden', !text);
    }

    window.addEventListener('timer-ready', () => {
        const sw = DOM('cubeVoiceToggle'), show = () => {
            sw.classList.toggle('active', on());
            sw.setAttribute('aria-checked', on());
            showNote();
        };
        sw.addEventListener('click', () => {
            settingsManager.settings.cubeVoice = !on();
            settingsManager.saveSettings();
            hold();
            show();
            if (on()) say('cvTest'); // heard at once: the sound of the phone may be off
            else window.speechSynthesis?.cancel();
        });
        show();
        window.addEventListener('keepawakechange', showNote);
        window.addEventListener('languagechange', showNote);
        window.speechSynthesis?.addEventListener?.('voiceschanged', showNote);
        // An iPhone speaks only after something was said during a touch
        document.addEventListener('pointerup', () => { if (on()) settingsManager.speak(' ', { quiet: true }); }, { once: true });
    });

    return { active, connected, lost, released, ready, scrambling, battery, solved, spoken };
})();
