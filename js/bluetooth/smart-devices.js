/* ============================================================
   Next Cube Pro -- smart cubes and timers (beta)
   Connects a cube or a timer and lets it run the timer of the site.
   Cube: shows how much of the scramble is done, the first turn starts
   the timer, the solved cube stops it. Timer: its own time is saved.
   The cubes themselves: vendor/smartcube.js, loaded with this page.
   ============================================================ */

const SmartDevices = (() => {
    const possible = !!navigator.bluetooth?.requestDevice;

    // kind -> { name, link, battery } of what is connected
    const devices = { cube: null, timer: null };
    let busy = null, message = '', lost = null;
    // Devices that were allowed before: connected again without the list of the browser
    const KNOWN = 'bluetooth_known', AGAIN_MS = 25000;
    const known = { cube: null, timer: null };
    let attempt = 0, late = 0;
    let step = null; // of the connecting window: { kind, state, name }
    let tracker = null, ready = false; // ready: the scramble is on the cube
    let turns = null;                  // of the solve that is running
    let whole = false;                 // the turns begin with the scramble of the page
    let asked = 0;

    const session = () => timer.sessions[timer.currentSessionId];
    const discipline = () => session()?.discipline || '3x3';
    const blindfolded = () => discipline() === '3x3bld';
    const withInspection = () => timer.usesInspection();
    // The cube takes part only when the session is about such a cube
    const cubeFits = () => !!tracker && new RegExp(`^${tracker.name}(oh|bld)?$`).test(discipline());

    // A start must not happen behind an open window. From the page of the devices it leads to the timer
    function free() {
        const top = AppWindows.top(), here = SitePages.current() === 'bluetooth';
        if (top?.id === 'liveCubeOverlay') {
            if (!LiveCube.allowsSolve()) return false;
            if (here) SitePages.go('home');
            return true;
        }
        if (!['bluetoothPage', 'bluetoothPickOverlay'].includes(top?.id)) return !top;
        if (busy) return false;
        if (top.id === 'bluetoothPickOverlay') AppWindows.close(top);
        SitePages.go('home');
        return !AppWindows.isOpen();
    }

    // ── Cube ──

    function loadLibrary() {
        if (window.SmartCubeLib) return Promise.resolve();
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = Later.file('vendor/smartcube.js');
            script.onload = resolve;
            script.onerror = () => { script.remove(); reject(new Error(tr('btNoLibrary'))); };
            document.head.append(script);
        });
    }

    // An attempt that was given up must not connect later on its own
    function stillWanted(own, link) {
        if (own === attempt) return;
        link.disconnect();
        throw new DOMException('Given up', 'AbortError');
    }

    async function connectCube(chosen, onDevice) {
        const own = attempt;
        await loadLibrary();
        const link = await SmartCubeLib.connectSmartCube({
            enableAddressSearch: true,
            device: chosen ?? undefined,
            onDevice,
            onStatus: () => {},
            // Asked once, and only when the browser does not show the address
            macAddressProvider: (device, last) => last ? askMac(device.name, '') : null
        });
        stillWanted(own, link);
        const device = { name: link.deviceName, link, battery: null };
        devices.cube = device;
        tracker = null;
        link.events$.subscribe({
            next: event => { if (devices.cube === device) onCube(event); },
            complete: () => { if (devices.cube === device) gone('cube'); }
        });
        const { capabilities } = link;
        if (capabilities.facelets) await link.sendCommand({ type: 'REQUEST_FACELETS' });
        if (capabilities.battery) await link.sendCommand({ type: 'REQUEST_BATTERY' });
    }

    function onCube(event) {
        if (event.type === 'GYRO') return LiveCube.gyro(event.quaternion);
        if (event.type === 'BATTERY') {
            devices.cube.battery = event.batteryLevel;
            CubeVoice.battery(event.batteryLevel);
            return render();
        }
        if (event.type === 'DISCONNECT') return gone('cube');
        if (event.type === 'MOVE') return onTurn(event);
        if (event.type !== 'FACELETS') return;
        const size = event.facelets.length === 24 ? 2 : 3;
        if (tracker?.size !== size) {
            tracker = new CubeTracker(size);
            tracker.setScramble(cubeFits() ? timer.currentScramble : null);
        }
        // "My cube is solved" was pressed: the reports of the cube are wrong
        if (tracker.corrected) return;
        if (tracker.setFacelets(event.facelets)) LiveCube.sync(tracker);
        afterChange();
    }

    function onTurn({ move, localTimestamp, cubeTimestamp }) {
        // A cube that has sent no picture of itself is taken as solved
        if (!tracker) {
            tracker = new CubeTracker(3);
            tracker.setScramble(cubeFits() ? timer.currentScramble : null);
        }
        KeepAwake.touch();
        const at = localTimestamp ?? performance.now();
        const start = ready && !timer.isRunning && !blindfolded() && cubeFits() && free();
        tracker.move(move);
        LiveCube.sync(tracker, move);
        // For the algorithm trainer
        if (tracker.size === 3) window.dispatchEvent(new CustomEvent('smartcubeturn', { detail: { move, at } }));
        // Started by hand counts too, if the scramble was on the cube
        if (!turns && (start || timer.isRunning)) whole = ready;
        if (start) {
            ready = false;
            timer.startTimer(at);
            turns = [];
        }
        if (timer.isRunning) (turns ||= []).push({ at, own: cubeTimestamp, move });
        afterChange();
        // A 2x2 can not tell the opposite sides apart, so it is asked itself
        if (tracker.size === 2 && !tracker.corrected && devices.cube?.link.capabilities.facelets) {
            clearTimeout(asked);
            asked = setTimeout(() => devices.cube?.link.sendCommand({ type: 'REQUEST_FACELETS' }).catch(() => {}), 120);
        }
    }

    // Bluetooth brings the turns late, some later than others, but the cube has
    // a clock of its own. Its speed is compared with ours over all the turns.
    // Gives the time of every turn since the start of the timer.
    function turnTimes() {
        const byHand = turns.map(turn => Math.max(0, turn.at - timer.startTime));
        const first = turns[0], last = turns[turns.length - 1];
        const both = turns.filter(turn => Number.isFinite(turn.own));
        if (turns.length < 8 || both.length < turns.length || first.at !== timer.startTime) return byHand;
        const mean = pick => both.reduce((sum, turn) => sum + pick(turn), 0) / both.length;
        const mOwn = mean(turn => turn.own), mAt = mean(turn => turn.at);
        let up = 0, down = 0;
        for (const turn of both) { up += (turn.own - mOwn) * (turn.at - mAt); down += (turn.own - mOwn) ** 2; }
        const speed = up / down, ms = speed * (last.own - first.own);
        // Too different: the clock of this cube is not to be trusted
        return speed > 0.9 && speed < 1.1 && Math.abs(ms - byHand[byHand.length - 1]) < 500
            ? turns.map(turn => Math.max(0, speed * (turn.own - first.own))) : byHand;
    }

    function afterChange() {
        if (timer.isRunning) {
            if (turns && cubeFits() && tracker.isSolved) {
                const times = turnTimes();
                const record = whole && tracker.size === 3 && !blindfolded()
                    ? SolveAnalysis.pack(turns.map(({ move }, i) => ({ move, ms: times[i] }))) : null;
                turns = null;
                timer.stopTimer(timer.startTime + times[times.length - 1], record);
            }
            return;
        }
        turns = null;
        const was = ready;
        ready = cubeFits() && tracker.isScrambled;
        if (ready && !was) CubeVoice.ready();
        else if (cubeFits() && !ready) CubeVoice.scrambling(tracker.fix.length, tracker.done > 1);
        if (ready && !was && withInspection() && !timer.isInspecting && free()) timer.startInspection();
        render();
    }

    // The scramble on the page has changed (null: a new one is being made)
    function onScramble() {
        CubeVoice.scrambling(0);
        ready = false;
        if (!timer.currentScramble) lost = null; // the message was seen long enough
        tracker?.setScramble(cubeFits() ? timer.currentScramble : null);
        if (timer.isRunning) return;
        ready = cubeFits() && tracker.isScrambled;
        render();
    }

    // ── Timer ──

    async function connectTimer(chosen, onDevice) {
        const own = attempt;
        const link = await SmartTimers.connect({ onEvent: onTimer, askMac, device: chosen, onDevice });
        stillWanted(own, link);
        devices.timer = { name: link.name, link, battery: null };
    }

    function onTimer({ state, ms }) {
        if (state === 'gone') return gone('timer');
        if (!devices.timer) return; // still greeting
        if (state === 'stopped') {
            if (timer.isRunning) timer.stopTimer(ms > 0 ? timer.startTime + ms : performance.now());
            return;
        }
        if (timer.isRunning) return;
        if (state === 'running') {
            if (free()) timer.startTimer();
            return;
        }
        const box = timer.timerContainer, digits = timer.timerDisplay;
        box?.classList.toggle('holding', state === 'hands');
        box?.classList.toggle('ready', state === 'ready');
        digits.classList.toggle('ready', state === 'ready');
        if (state === 'idle' && !timer.isInspecting) digits.textContent = '0.00';
        // A short touch, or its own inspection button
        if ((state === 'released' || state === 'inspection') && withInspection() && !timer.isInspecting && free()) timer.startInspection();
    }

    // ── Common ──

    async function askMac(name, value) {
        clearTimeout(late); // the person may write slowly
        const answer = await AppWindows.prompt(tr('btMacTitle'), value, { text: tr('btMacText', { name }), okText: tr('btConnect') });
        if (answer === null) throw new DOMException('Cancelled', 'AbortError');
        const mac = SmartTimers.parseMac(answer);
        if (!mac) throw new Error(tr('btMacWrong'));
        return mac.map(byte => byte.toString(16).padStart(2, '0')).join(':').toUpperCase();
    }

    // chosen: a device from before; without it the browser shows its list
    async function connect(kind, chosen = null) {
        if (busy) return;
        busy = kind;
        message = '';
        lost = null;
        attempt++;
        let device = chosen;
        DOM('bluetoothPickOverlay').classList.add('visible');
        showStep(kind, chosen ? 'connecting' : 'picking', chosen?.name);
        render();
        try {
            const work = (kind === 'cube' ? connectCube : connectTimer)(chosen, found => {
                device = found;
                showStep(kind, 'connecting', found?.name);
            });
            // A known device that is asleep or far away would be waited for too long
            await (chosen ? Promise.race([work, new Promise((_, reject) => {
                late = setTimeout(() => reject(new Error(tr('btNoAnswer'))), AGAIN_MS);
            })]) : work);
            if (device) {
                known[kind] = device;
                AppStorage.setJSON(KNOWN, { ...AppStorage.getJSON(KNOWN), [kind]: device.name });
            }
            showStep(kind, 'done', devices[kind]?.name);
            if (devices[kind]) CubeVoice.connected(kind);
            // Back to where the person came from, unless the window was closed or "Stay here" was pressed
            const own = step;
            setTimeout(() => {
                if (step !== own || AppWindows.top()?.id !== 'bluetoothPickOverlay') return;
                AppWindows.close(DOM('bluetoothPickOverlay'));
                if (SitePages.current() === 'bluetooth') SitePages.back();
            }, 2200);
        } catch (error) {
            attempt++;
            devices[kind]?.link.disconnect();
            devices[kind] = null;
            if (chosen) chosen.gatt?.disconnect();
            // The list was closed without a choice
            if (['NotFoundError', 'AbortError'].includes(error.name)) showStep(kind, 'closed');
            else {
                console.warn('Bluetooth:', error);
                message = tr('btFailed', { error: error.message.replace(/\.$/, '') });
                showStep(kind, 'failed', device?.name, error.message.replace(/\.$/, ''));
            }
        }
        clearTimeout(late);
        busy = null;
        render();
    }

    // ── The connecting window ──
    // The list of devices belongs to the browser and can not be changed by a site.
    // On a phone it covers the upper half, so this window stands below it.

    function showStep(kind, state, name = '', error = '') {
        step = { kind, state, name, error };
        renderStep();
    }

    function renderStep() {
        if (!step) return;
        const { kind, state, name, error } = step, overlay = DOM('bluetoothPickOverlay');
        overlay.dataset.state = state;
        DOM('btPickIcon').className = `ui-icon ${state === 'done' ? 'icon-check-circle' : state === 'failed' ? 'icon-warning' : kind === 'cube' ? 'icon-cube' : 'icon-timer'}`;
        DOM('btPickTitle').textContent = tr({ known: 'btPickKnown', picking: 'btPickTitle', connecting: 'btConnecting', done: 'btPickDone', failed: 'btPickFailed', closed: 'btPickClosed' }[state]);
        DOM('btPickName').textContent = state === 'known' ? known[kind].name : name || '';
        DOM('btPickText').textContent = state === 'failed' ? tr('btPickError', { error })
            : state === 'picking' ? tr(kind === 'cube' ? 'btPickCube' : 'btPickTimer')
                : state === 'connecting' ? tr('btPickWait')
                    : state === 'done' ? tr(SitePages.cameFrom() === 'algs' ? 'btPickGoAlgs' : 'btPickGoTimer') : '';
        DOM('btPickStay').classList.toggle('hidden', state !== 'done');
        DOM('btPickTips').classList.toggle('hidden', !['closed', 'failed'].includes(state));
        DOM('btPickWake').textContent = tr(kind === 'cube' ? 'btTipCube' : 'btTipTimer');
        const again = DOM('btPickAgain'), list = DOM('btPickList');
        const canAgain = !!known[kind] && ['known', 'failed', 'closed'].includes(state);
        again.classList.toggle('hidden', !canAgain);
        if (canAgain) again.textContent = tr('btConnectTo', { name: known[kind].name });
        list.classList.toggle('hidden', !['known', 'failed', 'closed'].includes(state));
        list.classList.toggle('create', !canAgain);
        list.classList.toggle('cancel', canAgain);
        list.textContent = tr(canAgain ? 'btPickOther' : 'btPickShow');
    }

    // Some browsers remember the permission after the page is closed
    async function recall() {
        const names = AppStorage.getJSON(KNOWN);
        if (!names || !navigator.bluetooth.getDevices) return;
        const list = await navigator.bluetooth.getDevices();
        for (const kind of ['cube', 'timer']) known[kind] ||= list.find(({ name }) => name && name === names[kind]) || null;
    }

    function forget(kind) {
        const device = devices[kind];
        devices[kind] = null;
        if (kind === 'cube') { tracker = null; ready = false; turns = null; }
        timer.timerContainer?.classList.remove('holding', 'ready');
        return device;
    }

    function disconnect(kind) {
        Promise.resolve(forget(kind)?.link.disconnect()).catch(() => {});
        CubeVoice.released();
        render();
    }

    function gone(kind) {
        if (!devices[kind]) return;
        lost = forget(kind).name;
        CubeVoice.lost(kind);
        render();
    }

    const LONG_FIX = 12; // more do not fit under the digits; all of them stand in the place of the scramble

    // For the line under the digits; null: the usual text
    function hint() {
        if (lost) return tr('btLost', { name: lost });
        if (devices.cube && cubeFits() && tracker.length) {
            if (ready) return tr(blindfolded() ? 'btReadyBlind' : 'btReady');
            if (tracker.done === null) return tr('btSolveFirst');
            const fix = tracker.fix;
            if (fix.length) return tr(fix.length > LONG_FIX ? 'btFixLong' : 'btFix', { n: fix.length, moves: fix.slice(0, fix.length > LONG_FIX ? 8 : LONG_FIX).join('\u00a0 ') });
            return tr('btScramble', { done: tracker.done, all: tracker.length });
        }
        return devices.timer ? tr('btTimerHint') : null;
    }

    // Moves that are done become pale, the next one is marked
    function paintScramble() {
        const el = DOM('scrambleText');
        const scramble = timer.currentScramble;
        if (!scramble) return;
        const follow = devices.cube && cubeFits() && tracker.length && tracker.done !== null;
        const fix = follow ? tracker.fix : [];
        // Wrong turns: in the place of the scramble stand the moves that lead back to it
        const box = document.querySelector('.scramble-section');
        document.body.classList.toggle('is-fixing', fix.length > 0);
        box.dataset.length = (fix.length ? fix.length > LONG_FIX : scramble.length > 100) ? (scramble.length > 230 && !fix.length) || fix.length > 60 ? 'huge' : 'long' : 'short';
        if (!follow) {
            if (el.querySelector('.scramble-move')) el.textContent = scramble;
            return;
        }
        const moves = fix.length ? fix : scramble.split(/\s+/);
        const next = fix.length ? 0 : tracker.done;
        el.innerHTML = `${fix.length ? `<b class="scramble-fix-title">${escapeHtml(tr(fix.length > LONG_FIX ? 'btFixTitleLong' : 'btFixTitle'))}</b>` : ''}<span>${moves.map((move, i) =>
            `<span class="scramble-move${i < next ? ' is-done' : i === next ? ' is-next' : ''}">${escapeHtml(i === next && !fix.length && tracker.rest || move)}</span>`).join(' ')}</span>`;
    }

    function render() {
        window.dispatchEvent(new CustomEvent('smartdevicechange'));
        settingsManager.updateTimerHint();
        document.querySelector('.timer-hint')?.classList.toggle('is-device', hint() !== null);
        paintScramble();
        LiveCube.update(!!devices.cube && !!tracker, cubeFits());
        const connected = [devices.cube, devices.timer].filter(Boolean);
        const chip = DOM('bluetoothChip');
        chip.classList.toggle('hidden', !connected.length);
        DOM('bluetoothChipText').textContent = connected.map(({ name, battery }) => name + (battery === null ? '' : ` ${battery}%`)).join(' · ');

        if (SitePages.current() !== 'bluetooth') return;
        for (const kind of ['cube', 'timer']) {
            const row = document.querySelector(`[data-device="${kind}"]`), device = devices[kind], button = row.querySelector('button');
            row.classList.toggle('is-on', !!device);
            row.querySelector('.bt-state').textContent = busy === kind ? tr('btConnecting')
                : device ? device.name + (device.battery === null ? '' : ` · ${tr('btBattery', { n: device.battery })}`) : tr('btOff');
            button.textContent = tr(device ? 'btDisconnect' : 'btConnect');
            button.disabled = !!busy || !possible;
        }
        DOM('bluetoothMessage').textContent = possible ? message : tr('btImpossible');
        DOM('bluetoothMessage').classList.toggle('hidden', possible && !message);
        DOM('bluetoothCube').classList.toggle('hidden', !devices.cube || !tracker);
        if (devices.cube && tracker) {
            const colors = { U: '#ffffff', L: '#ff8a14', F: '#12b04a', R: '#e02330', B: '#1b63e0', D: '#ffdd1c' };
            DOM('bluetoothCubeNet').innerHTML = ScrambleNet.svgOf(tracker.name, tracker.state.map(face => colors[face]));
        }
    }

    window.addEventListener('timer-ready', () => {
        window.addEventListener('pagechange', event => {
            if (event.detail.section !== 'bluetooth') return;
            render();
            // Loaded beforehand: the browser shows its list only right after a press
            if (!possible) return;
            loadLibrary().catch(() => {});
            recall().catch(() => {});
        });
        DOM('bluetoothChip').addEventListener('click', () => SitePages.go('bluetooth'));
        for (const row of document.querySelectorAll('[data-device]')) {
            const kind = row.dataset.device;
            row.querySelector('button').addEventListener('click', () => {
                if (devices[kind]) disconnect(kind);
                else if (known[kind]) {
                    DOM('bluetoothPickOverlay').classList.add('visible');
                    showStep(kind, 'known');
                }
                else connect(kind);
            });
        }
        DOM('btPickAgain').addEventListener('click', () => connect(step.kind, known[step.kind]));
        DOM('btPickList').addEventListener('click', () => connect(step.kind));
        DOM('btPickStay').addEventListener('click', () => AppWindows.close(DOM('bluetoothPickOverlay')));
        DOM('bluetoothSolved').addEventListener('click', () => {
            if (!tracker) return;
            tracker.corrected = true;
            tracker.reset();
            LiveCube.sync(tracker);
            if (devices.cube.link.capabilities.reset) devices.cube.link.sendCommand({ type: 'REQUEST_RESET' }).catch(() => {});
            afterChange();
        });
        window.addEventListener('scramblechange', onScramble);
        window.addEventListener('languagechange', () => { render(); renderStep(); });
    });

    // A connected 3x3; until it has said its size, it is taken for one
    const hasCube = () => !!devices.cube && tracker?.size !== 2;

    const connected = () => !!(devices.cube || devices.timer);

    return { hint, hasCube, connected };
})();
