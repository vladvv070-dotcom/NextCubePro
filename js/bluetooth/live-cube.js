/* ============================================================
   Next Cube Pro -- the connected smart cube on the screen, in 3D
   Repeats every turn, and with a gyroscope the way the cube is held.
   Stands in the place of the scramble picture; a press opens it large.
   Axes here: x to the right, y up, z to the eyes.
   ============================================================ */

const LiveCube = (() => {
    const STORE = 'live_cube_hidden';
    const TURN_MS = 120, SMOOTH_MS = 45;
    const EYE = 11; // how far the eyes are, in cubies
    const LIGHT = [0.22, 0.62, 0.75];
    // The sides as ScrambleNet lists them: normal, to the right, down
    const SIDES = {
        U: [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
        L: [[-1, 0, 0], [0, 0, 1], [0, -1, 0]],
        F: [[0, 0, 1], [1, 0, 0], [0, -1, 0]],
        R: [[1, 0, 0], [0, 0, -1], [0, -1, 0]],
        B: [[0, 0, -1], [-1, 0, 0], [0, -1, 0]],
        D: [[0, -1, 0], [1, 0, 0], [0, 0, -1]]
    };
    const FX_ORDER = 'RLUDFB';
    const VIEW = { yaw: -0.5, pitch: 0.46 };

    // ── Quaternions [x, y, z, w] ──

    const mul = (a, b) => [
        a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
        a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
        a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
        a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
    ];
    const back = q => [-q[0], -q[1], -q[2], q[3]];
    const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
    const unit = q => { const length = Math.hypot(...q); return q.map(value => value / length); };
    const about = (axis, angle) => [...axis.map(value => value * Math.sin(angle / 2)), Math.cos(angle / 2)];
    const turned = (q, v) => mul(mul(q, [...v, 0]), back(q)).slice(0, 3);
    // A part of the way from one to the other, the short way round
    const towards = (from, to, part) => {
        const sign = dot(from, to) < 0 ? -1 : 1;
        return unit(from.map((value, i) => value + (to[i] * sign - value) * part));
    };

    // ── State ──

    const REST = [0, 0, 0, 1];
    let shown = null, size = 3;   // letters of the stickers on the screen
    let queue = [], part = 0;     // turns that are still to be shown
    let reading = null, base = null, held = REST; // gyroscope: now, when it was aligned, on the screen
    let view = { ...VIEW };
    let demo = null, inPlace = false, running = 0, last = 0;
    let worn = null, asked = true, drawn = 0; // a skin of js/progression/cube-skins.js; when the last picture was made

    const overlay = () => DOM('liveCubeOverlay');
    const isOpen = () => overlay().classList.contains('visible');
    const target = () => reading ? mul(back(base), reading) : REST;

    function clear() {
        shown = null;
        queue = [];
        part = 0;
        reading = base = null;
        held = REST;
        view = { ...VIEW };
    }

    // The position of the tracker; `move`: the turn that led to it
    function sync(tracker, move = null) {
        if (demo) stopDemo();
        put(tracker.size, tracker.state, move);
    }

    function put(newSize, state, move) {
        const now = queue.length ? queue[queue.length - 1].after : shown;
        if (!shown || size !== newSize) {
            size = newSize;
            shown = state;
            queue = [];
        } else if (move && SIDES[move[0]]) queue.push({ move, after: state });
        else if (now.join() !== state.join()) {
            shown = state;
            queue = [];
            part = 0;
        }
        wake();
    }

    // The library gives all brands in the axes of GAN: x red, y blue, z white
    function gyro({ x, y, z, w }) {
        const q = [x, z, -y, w];
        if (!(Math.hypot(...q) > 0.5)) return; // an empty report
        const first = !reading;
        reading = unit(q);
        base ||= reading;
        if (first) refresh();
        wake();
    }

    function align() {
        base = reading;
        view = { ...VIEW };
        wake();
    }

    // ── Drawing ──

    const places = {};
    function stickers(size) {
        return places[size] ||= Object.entries(SIDES).flatMap(([side, [normal, right, down]]) =>
            Array.from({ length: size * size }, (_, i) => {
                const u = i % size - (size - 1) / 2, v = Math.floor(i / size) - (size - 1) / 2;
                return { side, normal, right, down, at: [u, v], centre: normal.map((n, k) => n * size / 2 + right[k] * u + down[k] * v) };
            }));
    }

    const shade = (color, dark) => `rgb(${[1, 3, 5].map(at => Math.round(parseInt(color.slice(at, at + 2), 16) * (1 - dark))).join()})`;

    // One picture. `state`: letters of the stickers, `move` with `part`: a turn on its way.
    // The replay of a solve and the shop draw with it too. `time` in seconds moves the animated skins.
    function draw(canvas, { size = 3, state, move = null, part = 0, pose, skin = worn, time = performance.now() / 1000 }) {
        const width = canvas.clientWidth, height = canvas.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
        if (!width || !height || !state) return;
        const w = Math.round(width * dpr), h = Math.round(height * dpr);
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
        const c = canvas.getContext('2d');
        c.clearRect(0, 0, w, h);
        c.lineJoin = 'round';
        const scale = Math.min(w, h) / 2 / (size * 0.9);
        const eye = turned(back(pose), [0, 0, EYE]);

        const axis = move && SIDES[move[0]][0], cut = size / 2 - 1;
        const quarter = move && Math.PI / 2 * (move.includes('2') ? 2 : 1) * (move.endsWith("'") ? 1 : -1);
        const plastic = skin?.edge || '#0b0f1a';
        const inLayer = sticker => !!move && dot(sticker.centre, axis) > cut + 0.1;
        // Two bodies, the turning layer and the rest: the far one is drawn first
        const bodies = !move ? [false] : dot(eye, axis) > cut ? [false, true] : [true, false];
        for (const layer of bodies) {
            const own = layer ? about(axis, quarter * part * part * (3 - 2 * part)) : REST;
            const whole = mul(pose, own), seenFrom = turned(back(own), eye);
            const corners = (centre, right, down, half) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
                const [x, y, z] = turned(whole, centre.map((value, k) => value + (right[k] * i + down[k] * j) * half));
                const near = scale * EYE / (EYE - z);
                return [w / 2 + x * near, h / 2 - y * near];
            });
            const quad = (centre, right, down, half, color, round = 0) => {
                c.beginPath();
                for (const [x, y] of corners(centre, right, down, half)) c.lineTo(x, y);
                c.closePath();
                c.fillStyle = c.strokeStyle = color;
                c.fill();
                if (round) { c.lineWidth = round * scale; c.stroke(); }
            };
            const faces = (normal, centre) => dot(normal, seenFrom.map((value, k) => value - centre[k])) > 0;
            if (move) {
                const normal = layer ? axis.map(value => -value) : axis, centre = axis.map(value => value * cut);
                const [, right, down] = SIDES[move[0]];
                if (faces(normal, centre)) quad(centre, right, down, size / 2, plastic);
            }
            // The far sides of a clear cube are seen too, and come first
            for (const front of skin?.clear ? [false, true] : [true]) stickers(size).forEach((sticker, i) => {
                if (inLayer(sticker) !== layer || faces(sticker.normal, sticker.centre) !== front) return;
                const { centre, right, down } = sticker, normal = turned(whole, sticker.normal);
                const dark = (1 - Math.max(0, dot(normal, LIGHT))) * 0.42, color = FxCube.colors[FX_ORDER.indexOf(state[i])];
                if (!skin?.clear) quad(centre, right, down, 0.5, plastic, 0.02);
                if (!skin) return quad(centre, right, down, 0.36, shade(color, dark), 0.12);
                // The canvas is laid on the side: a tile is 0..1 in both directions
                const [a, b, e, f] = corners(centre, right, down, 0.5);
                const across = [0, 1].map(k => (b[k] - a[k] + e[k] - f[k]) / 2), along = [0, 1].map(k => (f[k] - a[k] + e[k] - b[k]) / 2);
                const from = [0, 1].map(k => (a[k] + b[k] + e[k] + f[k]) / 4 - (across[k] + along[k]) / 2);
                c.save();
                c.setTransform(...across, ...along, ...from);
                if (!front) c.globalAlpha = 0.4;
                CubeSkins.paint(c, front ? skin : { ...skin, over: null }, state[i], color, i, time, sticker.at, normal[0] * 0.5 + normal[1] * 0.3);
                if (!skin.clear) {
                    c.fillStyle = `rgba(4,8,20,${dark * (skin.flat ?? 1)})`;
                    c.fillRect(0, 0, 1, 1);
                }
                c.restore();
            });
        }
    }

    const poseOf = ({ yaw, pitch }, held = REST) => mul(mul(about([1, 0, 0], pitch), about([0, 1, 0], yaw)), held);
    const paint = canvas => draw(canvas, { size, state: shown, move: queue[0]?.move, part, pose: poseOf(view, held) });

    // The cube can be looked at from all sides
    function dragging(canvas, get, set) {
        let from = null;
        canvas.addEventListener('pointerdown', event => {
            from = { x: event.clientX, y: event.clientY, view: { ...get() } };
            canvas.setPointerCapture(event.pointerId);
        });
        canvas.addEventListener('pointermove', event => {
            if (!from) return;
            set({
                yaw: from.view.yaw + (event.clientX - from.x) * 0.01,
                pitch: Math.max(-1.5, Math.min(1.5, from.view.pitch + (event.clientY - from.y) * 0.01))
            });
        });
        for (const name of ['pointerup', 'pointercancel']) canvas.addEventListener(name, () => { from = null; });
    }

    function wake() {
        asked = true;
        if (running || document.hidden || !(inPlace || isOpen())) return;
        last = performance.now();
        running = requestAnimationFrame(frame);
    }

    function frame(now) {
        running = 0;
        const passed = Math.min(100, Math.max(0, now - last));
        last = now;
        // After a pause the old turns are not played one by one
        while (queue.length > 6) { shown = queue.shift().after; part = 0; }
        if (queue.length) {
            part += passed / TURN_MS * queue.length;
            if (part >= 1) { shown = queue.shift().after; part = queue.length ? part % 1 : 0; }
        }
        const goal = target();
        held = towards(held, goal, 1 - Math.exp(-passed / SMOOTH_MS));
        const moving = Math.abs(dot(held, goal)) < 0.9999995;
        if (!moving) held = goal;

        const open = isOpen();
        // An animated skin lives on without turns, but not during a solve: nothing may hold up the timer
        const alive = !!worn?.over && (inPlace || open) && !CubeSkins.calm();
        const seen = alive && !timer.isRunning && document.documentElement.dataset.section === 'home';
        if (!(asked || queue.length || moving || open || (seen && now - drawn > 30))) {
            if (alive) running = requestAnimationFrame(frame);
            return;
        }
        asked = false;
        drawn = now;
        if (inPlace) document.querySelectorAll('.live-cube-open canvas').forEach(paint);
        if (open) {
            paint(DOM('liveCubeCanvas'));
            const digits = DOM('liveCubeTime'), text = timer.timerDisplay.textContent;
            if (digits.textContent !== text) digits.textContent = text;
        } else if (demo) stopDemo();
        if (queue.length || moving || open || alive) running = requestAnimationFrame(frame);
    }

    // ── Example for those who have no such cube ──

    function startDemo() {
        clear();
        const tracker = new CubeTracker(3), began = performance.now();
        put(3, tracker.state);
        let before = '';
        demo = {
            turns: setInterval(() => {
                const side = [...'URFDLB'].filter(face => face !== before)[Math.floor(Math.random() * 5)];
                before = side;
                const move = side + ['', "'"][Math.floor(Math.random() * 2)];
                tracker.move(move);
                put(3, tracker.state, move);
            }, 420),
            hands: setInterval(() => {
                const t = (performance.now() - began) / 1000;
                const q = mul(about([0, 1, 0], Math.sin(t * 0.5) * 1.5), about([1, 0, 0], Math.sin(t * 0.8) * 0.7));
                gyro({ x: q[0], y: -q[2], z: q[1], w: q[3] });
            }, 40)
        };
    }

    function stopDemo() {
        clearInterval(demo.turns);
        clearInterval(demo.hands);
        demo = null;
        clear();
    }

    // ── The page ──

    function wear(skin) {
        if (worn === skin) return;
        worn = skin;
        wake();
    }

    // Called by SmartDevices after every change. `fits`: the session is about this cube
    let connected = false, fitting = false;
    function update(on, fits) {
        if (connected && !on && !demo) clear();
        connected = on;
        fitting = fits;
        if (!on && !demo && isOpen()) AppWindows.close(overlay());
        refresh();
    }

    function refresh() {
        inPlace = connected && fitting && !!shown && !demo && !AppStorage.getJSON(STORE);
        for (const box of document.querySelectorAll('.scramble-net')) {
            box.classList.toggle('is-live', inPlace);
            const old = box.querySelector('.live-cube-open');
            if (!inPlace) { old?.remove(); continue; }
            if (old) continue;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'live-cube-open';
            button.title = tr('lcOpen');
            button.setAttribute('aria-label', tr('lcOpen'));
            button.append(document.createElement('canvas'));
            button.addEventListener('click', open);
            box.append(button);
        }
        if (isOpen()) fill();
        wake();
    }

    function fill() {
        const real = connected && !demo, hint = real && SmartDevices.hint();
        DOM('liveCubeScramble').classList.toggle('hidden', !real || !fitting);
        if (real) DOM('liveCubeScramble').innerHTML = DOM('scrambleText').innerHTML;
        DOM('liveCubeTime').classList.toggle('hidden', !real || !fitting);
        DOM('liveCubeHint').textContent = demo ? tr('lcDemo') : hint || '';
        DOM('liveCubeNote').textContent = demo ? '' : tr(reading ? 'lcGyro' : 'lcNoGyro');
        DOM('liveCubeAlign').classList.toggle('hidden', demo || !reading);
        DOM('liveCubePlaceRow').classList.toggle('hidden', !!demo);
        const place = DOM('liveCubePlace'), on = !AppStorage.getJSON(STORE);
        place.classList.toggle('active', on);
        place.setAttribute('aria-checked', on);
    }

    function open() {
        if (!connected && !demo) startDemo();
        overlay().classList.add('visible');
        refresh();
    }

    window.addEventListener('timer-ready', () => {
        DOM('liveCubeFromDevices').addEventListener('click', open);
        DOM('liveCubeAlign').addEventListener('click', event => {
            align();
            event.currentTarget.blur(); // the space bar belongs to the timer
        });
        DOM('liveCubePlace').addEventListener('click', event => {
            AppStorage.setJSON(STORE, !AppStorage.getJSON(STORE));
            event.currentTarget.blur();
            refresh();
        });
        dragging(DOM('liveCubeCanvas'), () => view, next => { view = next; wake(); });
        document.addEventListener('visibilitychange', wake);
        window.addEventListener('resize', wake);
        window.addEventListener('scramblechange', refresh); // the new picture has pushed the cube out
        window.addEventListener('languagechange', () => {
            document.querySelectorAll('.live-cube-open').forEach(button => button.remove());
            refresh();
        });
    });

    // The window with a real cube does not stand in the way of a solve
    const allowsSolve = () => connected && fitting && !demo;

    return { sync, gyro, update, wear, allowsSolve, draw, poseOf, dragging, VIEW };
})();
