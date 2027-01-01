/* ============================================================
   Next Cube Pro -- start and stop with the hands: camera and window
   Pictures are looked at here, on the device, and thrown away at once.
   Nothing is sent; only js/camera/solve-video.js records, if asked to. js/camera/hands-worker.js finds the hands,
   js/camera/hands-detector.js decides what they do; the timer is driven in
   the same way as by the space key.
   ============================================================ */

const HandsCamera = (() => {
    const HIDDEN_MS = 60 * 1000;   // the camera goes off in a forgotten tab
    const ELSEWHERE_MS = 3000;     // hands lie, but not where they were shown
    const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];

    const overlay = DOM('cameraOverlay'), stage = DOM('cameraStage'), view = DOM('cameraView');
    const drawing = DOM('cameraHands'), pen = drawing.getContext('2d');
    // Reads the pictures even when the window is closed: it must stay on the page
    const eye = document.createElement('video');
    eye.className = 'camera-eye';
    eye.muted = eye.playsInline = true;
    eye.setAttribute('aria-hidden', 'true');
    document.body.append(eye);

    const store = CameraSwitch;
    let model = HandsDetector.unpack(store.read().rest); // how the hands lie
    let stream = null, asking = false, attempt = 0, problem = '';
    let finder = null, ready = false, busy = false;      // the worker with the hand model
    let seen = null, gap = 0, work = 0, lastTime = 0, askedAt = 0;
    let quietSince = 0, elsewhere = false;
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
            seen = null;
            elsewhere = false;
            quietSince = gap = work = lastTime = 0;
            startFinder(own);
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
        SolveVideo.drop();
        stream?.getTracks().forEach(track => track.stop());
        stream = null;
        eye.srcObject = view.srcObject = null;
        finder?.terminate();
        finder = null;
        ready = busy = false;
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

    // ── Hands in the pictures ──

    function startFinder(own) {
        const worker = finder = new Worker(Later.file('js/camera/hands-worker.js'));
        const broken = () => { if (own === attempt) fail(ready ? 'camFailed' : 'camLoadFailed'); };
        worker.onerror = broken;
        worker.onmessage = ({ data }) => {
            if (own !== attempt) return;
            if (data.error) { console.error(data.error); return broken(); }
            if (data.ready) {
                ready = true;
                showPlaces();
                return render();
            }
            busy = false;
            try { look(data); } catch (error) { console.error(error); }
        };
        worker.postMessage({ start: true });
    }
    // A lost hand is looked for more closely at its place
    const showPlaces = () => finder?.postMessage({ places: calibrated() ? HandsDetector.around(model, aspect()) : [null, null] });

    // While a picture is looked at, the next ones are left out
    async function send(t) {
        if (!ready || busy || t <= lastTime || !eye.videoWidth) return;
        busy = true;
        askedAt = performance.now();
        const worker = finder;
        try {
            const picture = await createImageBitmap(eye);
            if (worker !== finder) return picture.close();
            worker.postMessage({ picture, t, lies: seen?.placed }, [picture]);
        } catch { if (worker === finder) busy = false; }
    }

    function next(own) {
        const again = (now, info) => {
            if (own !== attempt || !stream) return;
            // When the camera took it, if the browser knows
            const taken = info?.captureTime, at = taken > now - 500 && taken <= now ? taken : now;
            send(at);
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

    const smooth = (was, now) => was ? was + (now - was) * 0.08 : now;

    function look({ t, hands: points, grey, width, height }) {
        if (lastTime) gap = smooth(gap, Math.min(500, t - lastTime));
        work = smooth(work, performance.now() - askedAt);
        lastTime = t;
        const hands = points.map(hand => HandsDetector.describe(hand, aspect()));
        const frame = { t, hands, points, grey, width, height, placed: calibrated() ? HandsDetector.placed(model, hands) : [0, 0] };
        frame.away = calibrated() ? HandsDetector.away(model, hands, frame.placed) : [false, false];
        frame.even = calibrated() && HandsDetector.even(model, hands);
        const before = seen;
        seen = frame;
        if (task) { task(frame, before); return renderLive(); }
        if (!calibrated()) return renderLive();

        const target = windowOpen() ? trial : real, running = target.running();
        const action = gate.step(frame, { running, free: target.free() });
        if (action?.type === 'down') target.down(t);
        else if (action?.type === 'up') {
            target.up(action.at);
            // A real start: the next time the hands will lie about there
            if (target.running()) { HandsDetector.follow(model, gate.rest.hands); showPlaces(); }
        }
        else if (action?.type === 'cancel') target.cancel();
        else if (action?.type === 'touch') target.touch(action.at);
        else if (action?.type === 'on') target.touch(null);
        else if (action?.type === 'stop') target.stop(action.at);

        // The camera was moved: the hands lie, but somewhere else
        const lie = !running && frame.placed[0] + frame.placed[1] < 4 && hands.every(Boolean) && HandsDetector.isPair(hands) && calm(frame, before);
        quietSince = lie ? quietSince || t : 0;
        elsewhere = lie && t - quietSince > ELSEWHERE_MS;
        renderLive();
    }

    const calm = (now, before) => !!before && now.hands.every((hand, z) => hand && before.hands[z] && HandsDetector.distance(hand, before.hands[z]) < hand.size * 0.12);

    // ── What the hands drive: the timer, or the trial in the window ──

    let downAt = 0;
    const inTime = at => at - downAt >= window.timer.HOLD_DURATION;
    const letGo = () => (windowOpen() ? trial : real).cancel();

    // The inspection is started by the key or a touch, and the hands start the solve in it
    const needsInspection = () => window.timer.usesInspection() && !window.timer.isInspecting && !window.timer.isRunning;

    const real = {
        running: () => window.timer.isRunning,
        free: () => !AppWindows.isOpen() && !DOM('fireMenuDropdown').classList.contains('visible') && !needsInspection(),
        down(t) {
            const { timer } = window;
            timer._waitForRelease = false; // of a key that is not pressed
            downAt = t;
            KeepAwake.touch();
            timer.handleSpaceDown(t);
            SolveVideo.begin(stream); // with the hands on the table
        },
        up(at) {
            const { timer } = window;
            // It became green after the hands had gone
            if (timer.isHolding && !inTime(at)) timer._cancelHold();
            else timer.handleSpaceUp(at);
            timer.usesCamera = timer.isRunning;
            if (!timer.isRunning) SolveVideo.drop();
        },
        cancel() {
            const { timer } = window;
            timer._waitForRelease = false; // the inspection ended while the hands lay there
            if (timer.isRunning) return;
            timer._cancelHold();
            SolveVideo.drop();
        },
        touch(at) { window.timer.touchedAt = at; },
        stop(at) {
            window.timer.usesCamera = true;
            window.timer._waitForRelease = false;
            window.timer.stopTimer(Math.max(window.timer.startTime, at));
        }
    };

    const trial = {
        started: 0, time: 0, held: false, touched: null,
        running: () => trial.started > 0,
        free: () => true,
        down(t) { downAt = t; trial.held = true; trial.time = 0; },
        up(at) { trial.held = false; if (inTime(at)) trial.started = at; trial.touched = null; },
        cancel() { trial.held = false; },
        touch(at) { trial.touched = at; },
        stop(at) { trial.time = at - trial.started; trial.started = 0; },
        reset() { trial.started = trial.time = 0; trial.held = false; }
    };

    // ── Calibration: once the hands are shown as they lie before a start ──

    let endTask = () => {};

    // test(now, before) gives the answer when it has one
    const step = (seconds, test) => new Promise((resolve, reject) => {
        const finish = (act, value) => { clearTimeout(timer); task = null; endTask = () => {}; act(value); };
        const timer = setTimeout(() => finish(reject, new Error('time')), seconds * 1000);
        endTask = () => finish(reject, new Error('stopped'));
        task = (...picture) => { const answer = test(...picture); if (answer) finish(resolve, answer); };
    });

    async function calibrate() {
        if (!ready || task) return;
        problem = '';
        model = null;
        trial.reset();
        gate.reset();
        showPlaces();
        const found = [0, 0];
        let pictures = 0, apart = 0, since = 0, list = [];
        try {
            // Time to take the hand off the mouse
            const until = performance.now() + 3000;
            say('wait');
            await step(10, () => performance.now() >= until);
            say('hands');
            const lying = await step(20, (now, before) => {
                pictures++;
                now.hands.forEach((hand, z) => { if (hand) found[z]++; });
                const both = now.hands.every(Boolean) && HandsDetector.isPair(now.hands);
                if (both) apart++;
                if (!both || !calm(now, before)) { since = 0; list = []; return null; }
                since ||= now.t;
                list.push(now.hands);
                return now.t - since >= 1000 && list.length >= 5 ? list : null;
            });
            model = HandsDetector.learn(lying);
            store.save({ on: true, aspect: aspect(), rest: model });
            showPlaces();
            elsewhere = false;
            quietSince = 0;
            gate.reset();
        } catch (error) {
            if (error.message === 'stopped') return;
            const missing = found.map(count => count < pictures * 0.4);
            problem = tr(missing[0] && missing[1] ? 'camNoHands'
                : missing[0] || missing[1] ? (onLeft(missing[0] ? 0 : 1) ? 'camNoLeft' : 'camNoRight')
                : apart < pictures * 0.4 ? 'camTogether' : 'camRestlessHands');
        }
        say('');
        render();
    }

    // As the person sees it: hand 0 is on the left of the picture
    const onLeft = z => (z === 0) !== store.read().mirror;

    function say(part) {
        overlay.dataset.step = part;
        if (part) setStatus(tr(part === 'wait' ? 'camStepWait' : 'camStepHands'));
        renderButtons();
    }

    // ── What is on the screen ──

    const setText = (node, text) => { if (node.textContent !== text) node.textContent = text; };
    const setStatus = (text, kind = '') => { setText(DOM('cameraStatus'), text); DOM('cameraStatus').dataset.kind = kind; };

    function renderStage() {
        stage.style.setProperty('--camera-aspect', String(aspect()));
        stage.classList.toggle('is-mirror', store.read().mirror);
    }

    // What the camera sees: the hands, green when they lie on the table
    function drawHands() {
        const scale = devicePixelRatio || 1, width = Math.round(drawing.clientWidth * scale), height = Math.round(drawing.clientHeight * scale);
        if (drawing.width !== width || drawing.height !== height) { drawing.width = width; drawing.height = height; }
        pen.clearRect(0, 0, width, height);
        pen.lineCap = pen.lineJoin = 'round';
        seen?.points.forEach((points, z) => {
            if (!points) return;
            for (const [colour, thick] of [['rgba(0, 0, 0, 0.5)', 5], [seen.placed[z] ? '#34d399' : '#fbbf24', 3]]) {
                pen.strokeStyle = colour;
                pen.lineWidth = thick * scale;
                pen.beginPath();
                for (const bone of BONES) bone.forEach((i, n) => pen[n ? 'lineTo' : 'moveTo'](points[i * 2] * width, points[i * 2 + 1] * height));
                pen.stroke();
            }
        });
    }

    // Changes with every picture, so only what is different is written
    function renderLive() {
        if (windowOpen()) {
            drawHands();
            setText(DOM('cameraRate'), tr('camRate', { n: Math.round(1000 / gap) || 0 }));
        }
        if (task || !calibrated()) return;
        const target = windowOpen() ? trial : real, { held } = gate, green = held && lastTime - downAt >= window.timer.HOLD_DURATION;
        const state = target.running() ? 'running' : green ? 'ready' : held ? 'holding' : !windowOpen() && needsInspection() ? 'inspection' : elsewhere ? 'elsewhere'
            : gate.mustLeave && seen.placed.every(Boolean) ? 'leave' : 'waiting';
        const chip = DOM('cameraChip');
        chip.dataset.state = state;
        [...chip.querySelectorAll('i')].forEach((dot, i) => dot.classList.toggle('is-on', !!seen.placed[onLeft(0) === (i === 0) ? 0 : 1]));
        setText(DOM('cameraChipText'), tr({ running: 'camChipRun', ready: 'camChipReady', holding: 'camChipHold', elsewhere: 'camChipElsewhere', leave: 'camChipLeave', waiting: 'camChipWait', inspection: matchMedia('(pointer: coarse)').matches ? 'camChipInspectTouch' : 'camChipInspect' }[state]));
        if (!windowOpen()) return;
        overlay.dataset.trial = state;
        setText(DOM('cameraTrialTime'), window.timer.formatTime(CubeStats.truncate((trial.started ? Math.max(0, (trial.touched ?? performance.now()) - trial.started) : trial.time) / 1000)));
        const slow = state === 'waiting' && !trial.time && (work > 90 ? 'camSlowDevice' : gap > 75 ? 'camSlow' : '');
        setStatus(tr(slow || { running: 'camTryRun', ready: 'camTryReady', holding: 'camTryHold', elsewhere: 'camElsewhere', leave: trial.time ? 'camTryDone' : 'camTryLeave', waiting: trial.time ? 'camTryDone' : 'camTryWait' }[state]), slow || state === 'elsewhere' ? 'bad' : '');
    }

    function renderButtons() {
        const learning = !!overlay.dataset.step;
        DOM('cameraStart').classList.toggle('hidden', !!stream);
        DOM('cameraStart').disabled = asking;
        DOM('cameraCalibrate').classList.toggle('hidden', !stream);
        DOM('cameraCalibrate').disabled = learning || !ready;
        setText(DOM('cameraCalibrate'), tr(learning ? 'camCalibrating' : model ? 'camAgain' : 'camCalibrate'));
        DOM('cameraDone').classList.toggle('hidden', !ready || !calibrated() || learning);
        DOM('cameraControls').classList.toggle('hidden', !stream);
        DOM('cameraTrial').classList.toggle('hidden', !ready || !calibrated() || learning);
        DOM('cameraSelect').disabled = learning;
    }

    function render() {
        overlay.classList.toggle('has-camera', !!stream);
        renderButtons();
        renderStage();
        DOM('cameraMirror').classList.toggle('active', store.read().mirror);
        DOM('cameraMirror').setAttribute('aria-checked', String(store.read().mirror));
        if (!task) {
            if (problem) setStatus(problem, 'bad');
            else if (!stream) setStatus(tr(asking ? 'camAsk' : 'camIntro'));
            else if (!ready) setStatus(tr('camLoad'));
            else if (!calibrated()) setStatus(tr('camPlace'));
        }
        if (!stream) pen.clearRect(0, 0, drawing.width, drawing.height);
        // The line above the timer
        const chip = DOM('cameraChip');
        if (ready && calibrated()) return;
        chip.dataset.state = 'off';
        chip.querySelectorAll('i').forEach(dot => dot.classList.remove('is-on'));
        setText(DOM('cameraChipText'), tr(problem ? 'camChipProblem' : asking ? 'camAsk' : !stream ? 'camTurnOn' : !calibrated() ? 'camChipCalibrate' : 'camChipLoad'));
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
        store.save({ deviceId: event.target.value, rest: null });
        model = null;
        start();
    });
    DOM('cameraMirror').addEventListener('click', () => { store.save({ mirror: !store.read().mirror }); render(); });
    window.addEventListener('languagechange', () => { problem = ''; render(); });

    // The pictures stopped while the hands lay there
    setInterval(() => {
        if (!gate.held || performance.now() - lastTime < 3000) return;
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
    // A solve started by the key: its video begins here
    const solving = () => { if (stream) SolveVideo.begin(stream); };

    return { open, toggle, press, stop, solving, get state() { return { on: !!stream, ready, calibrated: calibrated(), seen, gap, work, held: gate.held }; } };
})();
