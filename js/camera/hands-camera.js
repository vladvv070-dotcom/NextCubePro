/* ============================================================
   Next Cube Pro -- start and stop with the hands: camera and window
   Pictures are looked at here, on the device, and thrown away at once.
   Nothing is recorded or sent. js/camera/hands-detector.js decides
   what is seen; the timer is driven in the same way as by the space key.
   ============================================================ */

const HandsCamera = (() => {
    const WIDTH = 96, CLOSE = 48;  // the whole picture and each frame, in points: light for a phone
    const SMALLEST = 0.06;         // a frame, in parts of the picture
    const HIDDEN_MS = 60 * 1000;   // the camera goes off in a forgotten tab
    const FRAMES = [{ x: 0.05, y: 0.3, w: 0.28, h: 0.5 }, { x: 0.67, y: 0.3, w: 0.28, h: 0.5 }];

    const overlay = DOM('cameraOverlay'), stage = DOM('cameraStage'), view = DOM('cameraView');
    // The whole picture on the left, the two frames next to it
    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d', { willReadFrequently: true });
    // Reads the pictures even when the window is closed: it must stay on the page
    const eye = document.createElement('video');
    eye.className = 'camera-eye';
    eye.muted = eye.playsInline = true;
    eye.setAttribute('aria-hidden', 'true');
    document.body.append(eye);

    const store = CameraSwitch;
    let zones = (store.read().zones || FRAMES).map(zone => ({ ...zone }));
    let model = HandsDetector.unpack(store.read().model, zones);
    let stream = null, asking = false, attempt = 0, problem = '';
    let last = null, seen = null, rest = null, gap = 0, lastTime = 0;
    let strangeSince = 0, shifted = false;
    let task = null; // the step of the calibration: gets every picture
    const gate = new HandsGate();

    const windowOpen = () => overlay.classList.contains('visible');
    const calibrated = () => !!model && Math.abs(store.read().aspect - aspect()) < 0.05;
    const aspect = () => eye.videoWidth / eye.videoHeight || 4 / 3;

    // ── Camera ──

    async function start() {
        const own = ++attempt, { deviceId } = store.read();
        release();
        problem = '';
        asking = true;
        render();
        const ask = device => navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { ...(device ? { deviceId: { exact: device } } : { facingMode: 'user' }), width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60 } }
        });
        try {
            if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotSupportedError');
            const got = await ask(deviceId).catch(error => {
                // The chosen camera is not there any more
                if (deviceId && ['OverconstrainedError', 'NotFoundError'].includes(error.name)) return ask('');
                throw error;
            });
            if (own !== attempt) { got.getTracks().forEach(track => track.stop()); return false; }
            stream = got;
            asking = false;
            got.getVideoTracks()[0].addEventListener('ended', () => { if (stream === got) fail('camLost'); });
            eye.srcObject = view.srcObject = got;
            await eye.play();
            if (own !== attempt) return false;
            view.play().catch(() => {});
            gate.reset();
            last = seen = rest = null;
            shifted = false;
            strangeSince = gap = lastTime = 0;
            next(own);
            listCameras();
        } catch (error) {
            if (own !== attempt) return false;
            fail({ NotAllowedError: 'camDenied', NotFoundError: 'camNone', NotReadableError: 'camBusy', AbortError: 'camBusy', NotSupportedError: 'camNoSupport' }[error.name] || 'camFailed');
            return false;
        }
        render();
        return true;
    }

    function release() {
        stream?.getTracks().forEach(track => track.stop());
        stream = null;
        eye.srcObject = view.srcObject = null;
        if (gate.held) letGo();
        gate.reset();
    }
    function stop() { attempt++; asking = false; endTask(); release(); render(); }
    function fail(key) { attempt++; asking = false; endTask(); release(); problem = tr(key); render(); }

    async function listCameras() {
        const list = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(({ kind }) => kind === 'videoinput');
        const now = stream?.getVideoTracks()[0]?.getSettings().deviceId, select = DOM('cameraSelect');
        select.replaceChildren(...list.map(({ deviceId, label }, i) => new Option(label || `${tr('camCamera')} ${i + 1}`, deviceId, false, deviceId === now)));
        DOM('cameraSelectField').classList.toggle('hidden', list.length < 2);
    }

    // ── Pictures ──

    function next(own) {
        const again = (now, info) => {
            if (own !== attempt || !stream) return;
            // When the camera took it, if the browser knows
            const taken = info?.captureTime, at = taken > now - 500 && taken <= now ? taken : now;
            try { look(at); } catch (error) { console.error(error); }
            next(own);
        };
        if (eye.requestVideoFrameCallback) return eye.requestVideoFrameCallback(again);
        // An older browser: a new picture is known by its time
        const wait = now => {
            if (own !== attempt) return;
            if (eye.currentTime === wait.time) requestAnimationFrame(wait);
            else again(now);
        };
        wait.time = eye.currentTime;
        requestAnimationFrame(wait);
    }

    function look(t) {
        if (t <= lastTime || !eye.videoWidth) return;
        if (lastTime) gap = gap ? gap + (Math.min(500, t - lastTime) - gap) * 0.05 : t - lastTime;
        lastTime = t;
        const height = Math.round(WIDTH / aspect()), { videoWidth, videoHeight } = eye;
        if (canvas.height !== Math.max(height, CLOSE) || canvas.width !== WIDTH + 2 * CLOSE) {
            canvas.width = WIDTH + 2 * CLOSE;
            canvas.height = Math.max(height, CLOSE);
            renderStage();
        }
        pen.imageSmoothingQuality = 'medium';
        pen.drawImage(eye, 0, 0, WIDTH, height);
        zones.forEach(({ x, y, w, h }, z) => pen.drawImage(eye, x * videoWidth, y * videoHeight, w * videoWidth, h * videoHeight, WIDTH + z * CLOSE, 0, CLOSE, CLOSE));
        const now = HandsDetector.sample(pen.getImageData(0, 0, WIDTH, height), zones, [0, 1].map(z => pen.getImageData(WIDTH + z * CLOSE, 0, CLOSE, CLOSE))), before = last;
        last = now;
        if (task) return task(now, before, t);
        if (!calibrated()) return;

        const seenBefore = seen;
        seen = HandsDetector.look(model, now, store.read().sensitivity, seenBefore);
        const target = windowOpen() ? trial : real, running = target.running();
        const frame = {
            t, on: seen.on,
            still: HandsDetector.still(model, now, before, seen, seenBefore),
            moved: rest ? HandsDetector.moved(model, now, rest, seen) : [false, false]
        };
        const action = gate.step(frame, { running, free: target.free() });
        if (action?.type === 'down') { rest = { zones: now.zones, gain: seen.gain, hits: seen.hits }; target.down(t); }
        else if (action?.type === 'up') target.up(action.at);
        else if (action?.type === 'cancel') target.cancel();
        else if (action?.type === 'stop') target.stop(action.at);

        if (!running && !seen.on[0] && !seen.on[1]) HandsDetector.follow(model, now, seen.gain);
        // The camera was pushed or the light is another one: everything around is different
        if (seen.strange < 0.35) { strangeSince = 0; shifted = false; }
        else if (seen.strange > 0.5 && !running) { strangeSince ||= t; if (t - strangeSince > 4000) shifted = true; }
        renderLive();
    }

    // ── What the hands drive: the timer, or the trial in the window ──

    let downAt = 0;
    const inTime = at => at - downAt >= window.timer.HOLD_DURATION;
    const letGo = () => (windowOpen() ? trial : real).cancel();

    const real = {
        running: () => window.timer.isRunning,
        free: () => !AppWindows.isOpen() && !DOM('fireMenuDropdown').classList.contains('visible'),
        down(t) {
            const { timer } = window;
            timer._waitForRelease = false; // of a key that is not pressed
            downAt = t;
            KeepAwake.touch();
            timer.handleSpaceDown(t);
        },
        up(at) {
            const { timer } = window;
            // It became green after the hands had gone
            if (timer.isHolding && !inTime(at)) return timer._cancelHold();
            timer.handleSpaceUp(at);
            timer.usesCamera = timer.isRunning;
        },
        cancel: () => { if (!window.timer.isRunning) window.timer._cancelHold(); },
        stop(at) {
            window.timer.usesCamera = true;
            window.timer.stopTimer(Math.max(window.timer.startTime, at));
        }
    };

    const trial = {
        started: 0, time: 0, held: false,
        running: () => trial.started > 0,
        free: () => true,
        down(t) { downAt = t; trial.held = true; trial.time = 0; },
        up(at) { trial.held = false; if (inTime(at)) trial.started = at; },
        cancel() { trial.held = false; },
        stop(at) { trial.time = at - trial.started; trial.started = 0; },
        reset() { trial.started = trial.time = 0; trial.held = false; }
    };

    // ── Calibration ──

    let endTask = () => {};

    // Runs one step: test(now, before, t) gives the answer when it has one
    const step = (seconds, test) => new Promise((resolve, reject) => {
        const finish = (act, value) => { clearTimeout(timer); task = null; endTask = () => {}; act(value); };
        const timer = setTimeout(() => finish(reject, new Error('time')), seconds * 1000);
        endTask = () => finish(reject, new Error('stopped'));
        task = (...picture) => { const answer = test(...picture); if (answer) finish(resolve, answer); };
    });

    // Pictures without movement one after another for some time
    function quiet(ms, good, limit) {
        let since = 0, list = [];
        return (now, before, t) => {
            const calm = before && now.zones.every((zone, z) => HandsDetector.motion(zone, before.zones[z]) < limit);
            if (!calm || !good(now)) { since = 0; list = []; return null; }
            since ||= t;
            list.push(now);
            return t - since >= ms && list.length >= 8 ? list : null;
        };
    }
    const pause = ms => { const until = performance.now() + ms; return () => performance.now() >= until; };

    async function calibrate() {
        if (!stream || task) return;
        problem = '';
        model = null;
        trial.reset();
        let part = 'empty', changes = [0, 0];
        say(part);
        try {
            await step(10, pause(2500));
            const table = await step(15, quiet(700, () => true, 9));
            const empty = HandsDetector.learnEmpty(table, zones);
            say(part = 'hands');
            const hands = await step(25, quiet(900, now => (changes = HandsDetector.changes(empty, now)).every(change => change > 0.15), Math.max(4, empty.still)));
            const learned = HandsDetector.learnHands(empty, hands);
            if (!HandsDetector.isGood(learned)) throw new Error('alike');
            say(part = 'away');
            let answer = null, last = null, since = 0, lying = 0;
            await step(12, now => { answer = HandsDetector.look(learned, now, store.read().sensitivity, answer); return !answer.on[0] || !answer.on[1]; });
            // Hands that solve must not look like hands on the table
            const until = performance.now() + 5000;
            await step(10, (now, before, t) => {
                last = answer;
                answer = HandsDetector.look(learned, now, store.read().sensitivity, last);
                const lie = answer.on.every(Boolean) && HandsDetector.still(learned, now, before, answer, last).every(Boolean);
                since = lie ? since || t : 0;
                if (since) lying = Math.max(lying, t - since);
                return lying > HandsGate.CLOSE_MS || performance.now() > until;
            });
            if (lying > HandsGate.CLOSE_MS) throw new Error('inside');
            model = learned;
            store.save({ on: true, zones, aspect: aspect(), model: HandsDetector.pack(model) });
            seen = rest = null;
            shifted = false;
            gate.reset();
        } catch (error) {
            if (error.message === 'stopped') return;
            const missing = changes.findIndex(change => change <= 0.15);
            problem = error.message === 'alike' ? tr('camAlike')
                : error.message === 'inside' ? tr('camInside')
                : part === 'empty' ? tr('camRestless')
                : part === 'away' ? tr('camStuck')
                : missing < 0 ? tr('camRestlessHands')
                : changes.every(change => change <= 0.15) ? tr('camNoHands')
                : tr(onLeft(missing) ? 'camNoLeft' : 'camNoRight');
        }
        say('');
        render();
    }

    // As the person sees it
    const onLeft = z => (zones[z].x + zones[z].w / 2 < zones[1 - z].x + zones[1 - z].w / 2) !== store.read().mirror;

    function say(part) {
        overlay.dataset.step = part;
        if (part) setStatus(tr({ empty: 'camStepEmpty', hands: 'camStepHands', away: 'camStepAway' }[part]));
        renderButtons();
    }

    // ── Frames: moved and resized with a finger, a mouse or the arrows ──

    const marks = [...stage.querySelectorAll('.camera-zone')];

    function placeFrames() {
        const { mirror } = store.read();
        stage.classList.toggle('is-mirror', mirror);
        marks.forEach((mark, z) => {
            const { x, y, w, h } = zones[z];
            Object.assign(mark.style, { left: `${(mirror ? 1 - x - w : x) * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
        });
    }

    function setFrame(z, { x, y, w, h }) {
        w = Math.min(0.6, Math.max(SMALLEST, w));
        h = Math.min(0.9, Math.max(SMALLEST, h));
        zones[z] = { w, h, x: Math.min(1 - w, Math.max(0, x)), y: Math.min(1 - h, Math.max(0, y)) };
        placeFrames();
    }
    function framesChanged() {
        model = null; // it was learned for other places
        gate.reset();
        trial.reset();
        store.save({ zones, model: null });
        render();
    }

    marks.forEach((mark, z) => {
        mark.addEventListener('pointerdown', event => {
            if (task || event.button) return;
            event.preventDefault();
            mark.focus({ preventScroll: true });
            mark.setPointerCapture(event.pointerId);
            const box = stage.getBoundingClientRect(), from = { ...zones[z] }, size = event.target.closest('i'), side = store.read().mirror ? -1 : 1;
            const { clientX, clientY } = event;
            let changed = false;
            const move = e => {
                const dx = (e.clientX - clientX) / box.width, dy = (e.clientY - clientY) / box.height;
                changed ||= Math.abs(dx) + Math.abs(dy) > 0.004;
                if (!changed) return;
                // The corner is on the right of the screen, whatever is mirrored
                const w = Math.min(0.6, Math.max(SMALLEST, from.w + dx));
                setFrame(z, size ? { ...from, w, h: from.h + dy, x: side < 0 ? from.x + from.w - w : from.x } : { ...from, x: from.x + dx * side, y: from.y + dy });
            };
            const up = () => {
                mark.removeEventListener('pointermove', move);
                for (const name of ['pointerup', 'pointercancel']) mark.removeEventListener(name, up);
                if (changed) framesChanged();
            };
            mark.addEventListener('pointermove', move);
            for (const name of ['pointerup', 'pointercancel']) mark.addEventListener(name, up);
        });
        mark.addEventListener('keydown', event => {
            const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
            if (!by || task) return;
            event.preventDefault();
            const [dx, dy] = by.map(value => value * 0.02), zone = zones[z];
            setFrame(z, event.shiftKey ? { ...zone, w: zone.w + dx, h: zone.h + dy } : { ...zone, x: zone.x + dx * (store.read().mirror ? -1 : 1), y: zone.y + dy });
            framesChanged();
        });
    });

    // ── What is on the screen ──

    const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
    const setStatus = (text, kind = '') => { setText(DOM('cameraStatus'), text); DOM('cameraStatus').dataset.kind = kind; };

    function renderStage() {
        stage.style.setProperty('--camera-aspect', String(aspect()));
        placeFrames();
    }

    // Changes with every picture, so only what is different is written
    function renderLive() {
        const target = windowOpen() ? trial : real, held = gate.held, ready = held && lastTime - downAt >= window.timer.HOLD_DURATION;
        const state = shifted ? 'shifted' : target.running() ? 'running' : ready ? 'ready' : held ? 'holding' : 'waiting';
        const chip = DOM('cameraChip');
        chip.dataset.state = state;
        [...chip.querySelectorAll('i')].forEach((dot, i) => dot.classList.toggle('is-on', !!seen?.on[onLeft(0) === (i === 0) ? 0 : 1]));
        setText(DOM('cameraChipText'), tr({ shifted: 'camChipShifted', running: 'camChipRun', ready: 'camChipReady', holding: 'camChipHold', waiting: 'camChipWait' }[state]));
        if (!windowOpen()) return;
        marks.forEach((mark, z) => mark.classList.toggle('is-on', !!seen?.on[z]));
        overlay.dataset.trial = state;
        setText(DOM('cameraTrialTime'), window.timer.formatTime(CubeStats.truncate((trial.started ? Math.max(0, performance.now() - trial.started) : trial.time) / 1000)));
        const slow = gap > 55;
        setStatus(tr({ shifted: 'camShifted', running: 'camTryRun', ready: 'camTryReady', holding: 'camTryHold', waiting: trial.time ? 'camTryDone' : slow ? 'camSlow' : 'camTryWait' }[state]), state === 'shifted' || slow && state === 'waiting' && !trial.time ? 'bad' : '');
        setText(DOM('cameraRate'), tr('camRate', { n: Math.round(1000 / gap) || 0 }));
    }

    function renderButtons() {
        const busy = !!overlay.dataset.step;
        DOM('cameraStart').classList.toggle('hidden', !!stream);
        DOM('cameraStart').disabled = asking;
        DOM('cameraCalibrate').classList.toggle('hidden', !stream);
        DOM('cameraCalibrate').disabled = busy;
        setText(DOM('cameraCalibrate'), tr(busy ? 'camCalibrating' : model ? 'camAgain' : 'camCalibrate'));
        DOM('cameraDone').classList.toggle('hidden', !stream || !model || busy);
        DOM('cameraControls').classList.toggle('hidden', !stream);
        DOM('cameraTrial').classList.toggle('hidden', !stream || !calibrated() || busy);
        for (const id of ['cameraSelect', 'cameraSensitivity']) DOM(id).disabled = busy;
    }

    function render() {
        overlay.classList.toggle('has-camera', !!stream);
        renderButtons();
        renderStage();
        DOM('cameraSensitivity').value = store.read().sensitivity;
        DOM('cameraMirror').classList.toggle('active', store.read().mirror);
        DOM('cameraMirror').setAttribute('aria-checked', String(store.read().mirror));
        if (!task) {
            if (problem) setStatus(problem, 'bad');
            else if (!stream) setStatus(tr(asking ? 'camAsk' : 'camIntro'));
            else if (!calibrated()) setStatus(tr('camPlace'));
        }
        if (!calibrated() || !stream) marks.forEach(mark => mark.classList.remove('is-on'));
        // The line above the timer
        const chip = DOM('cameraChip');
        if (stream && calibrated()) return;
        chip.dataset.state = 'off';
        chip.querySelectorAll('i').forEach(dot => dot.classList.remove('is-on'));
        setText(DOM('cameraChipText'), tr(problem ? 'camChipProblem' : asking ? 'camAsk' : stream ? 'camChipCalibrate' : 'camTurnOn'));
    }

    // ── Window and buttons ──

    function open() {
        if (gate.held) letGo();
        gate.reset();
        trial.reset();
        overlay.classList.add('visible');
        overlay.firstElementChild.scrollTop = 0;
        render();
    }
    // Closed in any way: with a ready camera the timer listens to the hands now
    new MutationObserver(() => {
        if (windowOpen() || overlay.dataset.was !== 'open') { if (windowOpen()) overlay.dataset.was = 'open'; return; }
        overlay.dataset.was = '';
        endTask();
        say('');
        gate.reset();
        trial.reset();
        if (!store.read().on || !calibrated()) stop();
    }).observe(overlay, { attributes: true, attributeFilter: ['class'] });

    function toggle() {
        const on = !store.read().on;
        if (on && !model) return open(); // turned on by the calibration
        store.save({ on });
        if (on) start().then(ok => { if (!ok || !calibrated()) open(); });
        else stop();
    }

    // The line above the timer
    async function press() {
        if (stream) return open();
        if (!model || !await start() || !calibrated()) open();
    }

    DOM('cameraStart').addEventListener('click', start);
    DOM('cameraCalibrate').addEventListener('click', calibrate);
    DOM('cameraDone').addEventListener('click', () => {
        AppWindows.close(overlay);
        if (DOM('settingsOverlay').classList.contains('visible')) AppWindows.close(DOM('settingsOverlay'));
    });
    DOM('cameraSelect').addEventListener('change', event => {
        store.save({ deviceId: event.target.value, model: null });
        model = null;
        start();
    });
    DOM('cameraSensitivity').addEventListener('input', event => store.save({ sensitivity: Math.min(5, Math.max(1, Number(event.target.value) || 3)) }));
    DOM('cameraMirror').addEventListener('click', () => { store.save({ mirror: !store.read().mirror }); render(); });
    window.addEventListener('languagechange', () => { problem = ''; render(); });

    // The pictures stopped while the hands lay there
    setInterval(() => {
        if (!gate.held || performance.now() - lastTime < 700) return;
        letGo();
        gate.reset();
        if (stream) renderLive();
    }, 250);

    let hiddenTimer = 0, sleeping = false;
    document.addEventListener('visibilitychange', () => {
        clearTimeout(hiddenTimer);
        if (document.hidden) {
            hiddenTimer = setTimeout(() => {
                if (!stream || window.timer.isRunning) return;
                sleeping = true;
                stop();
            }, HIDDEN_MS);
        } else if (sleeping) {
            sleeping = false;
            if (store.read().on) start();
        }
    });

    render();
    return { open, toggle, press, stop, get state() { return { on: !!stream, calibrated: calibrated(), seen, gap, held: gate.held, zones }; } };
})();
