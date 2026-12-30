/* ============================================================
   Next Cube Pro -- engine of the timer effects

   An effect is registered with TimerFx.add(id, options, make). make(f) is
   called when it begins and returns a function that draws one frame. The
   same code draws the timer and the cards of the shop: all sizes are taken
   from the digits (f.dh is their height, f.dw their width).

   Where an effect is drawn (options.layer):
     front -- over the whole page;
     box   -- inside the panel of the timer, behind the digits;
     back  -- behind the page, while the timer runs.
   options.time -- length in seconds; without it the effect goes on and on.
   ============================================================ */
(function () {
    const TAU = Math.PI * 2;
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const lerp = (a, b, part) => a + (b - a) * part;
    // 0 before a, 1 after b, smooth between them
    const smooth = (a, b, value) => { const x = clamp((value - a) / (b - a)); return x * x * (3 - 2 * x); };
    const out = (x, power = 3) => 1 - (1 - clamp(x)) ** power;
    const rnd = (min = 1, max) => max === undefined ? Math.random() * min : min + Math.random() * (max - min);
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const list = (count, make) => Array.from({ length: Math.max(1, Math.round(count)) }, (_, index) => make(index));

    const effects = new Map();
    const players = new Set();

    // Weak devices get fewer particles and a coarser picture
    let quality = matchMedia('(pointer: coarse)').matches ? 0.65 : (navigator.hardwareConcurrency || 8) <= 4 ? 0.85 : 1;
    let slowFrames = 0;
    const level = () => Economy.on ? Math.min(quality, 0.4) : quality;

    // ── Pictures of light, painted once for every colour ──
    const sprites = new Map();
    function sprite(color, core) {
        const key = color + core;
        if (sprites.has(key)) return sprites.get(key);
        const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
        canvas.width = canvas.height = 64;
        const light = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        if (core) {
            light.addColorStop(0, '#fff');
            light.addColorStop(0.16, '#fff');
            light.addColorStop(0.3, color);
        } else light.addColorStop(0, color);
        light.addColorStop(1, 'transparent');
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, 64, 64);
        // "transparent" is black without alpha: keep the colour, fade only the alpha
        const pixels = ctx.getImageData(0, 0, 64, 64), data = pixels.data;
        const [r, g, b] = rgb(color);
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
            const at = (y * 64 + x) * 4, far = clamp(Math.hypot(x - 31.5, y - 31.5) / 32);
            const white = core ? clamp(1 - far / 0.32) : 0;
            data[at] = lerp(r, 255, white);
            data[at + 1] = lerp(g, 255, white);
            data[at + 2] = lerp(b, 255, white);
            data[at + 3] = 255 * (1 - far) ** 2 * (core ? 1 : 0.9);
        }
        ctx.putImageData(pixels, 0, 0);
        sprites.set(key, canvas);
        return canvas;
    }

    function rgb(color) {
        const value = parseInt(color.slice(1), 16);
        return [value >> 16, value >> 8 & 255, value & 255];
    }

    // The same colour, deep enough to be seen on a white page
    const deep = new Map();
    function deepen(color) {
        if (!deep.has(color)) {
            const parts = rgb(color), light = (parts[0] * 0.3 + parts[1] * 0.59 + parts[2] * 0.11) / 255, grey = Math.min(...parts);
            let strong = parts;
            if (light > 0.45) {
                const pure = parts.map(value => value - grey * 0.8), most = Math.max(...pure), warm = parts[0] === Math.max(...parts);
                strong = Math.max(...parts) - grey < 45 ? [140, 160, 190] : pure.map((value, i) => value / most * 232 * (warm && i === 1 ? 0.78 : 1));
            }
            deep.set(color, '#' + strong.map(value => Math.round(clamp(value, 0, 255)).toString(16).padStart(2, '0')).join(''));
        }
        return deep.get(color);
    }

    const pictures = new Map();
    function picture(src) {
        if (!pictures.has(src)) {
            const image = new Image();
            image.src = src;
            pictures.set(src, image);
        }
        return pictures.get(src);
    }

    // ── What an effect gets to draw with ──
    class Frame {
        constructor(canvas, source, host) {
            Object.assign(this, { canvas, source, host, c: canvas.getContext('2d'), t: 0, p: 0, dt: 0.016 });
        }

        // number of particles for this device
        n(count) { return Math.max(1, Math.round(count * level())); }

        // Light adds up on a dark page; on a light one it would turn white
        add() { this.c.globalCompositeOperation = this.light ? 'source-over' : 'lighter'; }
        normal() { this.c.globalCompositeOperation = 'source-over'; }

        tone(color) { return this.light ? deepen(color) : color; }

        glow(x, y, radius, color, alpha = 1, core = false) {
            if (alpha <= 0.004 || radius <= 0) return;
            color = this.tone(color);
            core = core && !this.light;
            this.c.globalAlpha = Math.min(1, alpha);
            this.c.drawImage(sprite(color, core), x - radius, y - radius, radius * 2, radius * 2);
            this.c.globalAlpha = 1;
        }

        spark(x, y, radius, color, alpha = 1) { this.glow(x, y, radius, color, alpha, true); }

        line(x1, y1, x2, y2, width, color, alpha = 1) {
            if (alpha <= 0.004) return;
            const { c } = this;
            c.globalAlpha = Math.min(1, alpha);
            c.strokeStyle = this.tone(color);
            c.lineWidth = width;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(x1, y1);
            c.lineTo(x2, y2);
            c.stroke();
            c.globalAlpha = 1;
        }

        // An ellipse with a glow
        ring(x, y, rx, ry, width, color, alpha = 1) {
            if (alpha <= 0.004 || rx <= 0 || ry <= 0) return;
            const { c } = this;
            c.strokeStyle = this.tone(color);
            for (const [size, part] of [[5, 0.12], [2.4, 0.25], [1, 1]]) {
                c.globalAlpha = Math.min(1, alpha) * part;
                c.lineWidth = width * size;
                c.beginPath();
                c.ellipse(x, y, rx, ry, 0, 0, TAU);
                c.stroke();
            }
            c.globalAlpha = 1;
        }

        star(x, y, radius, turn, color, alpha = 1, points = 5, inner = 0.45) {
            if (alpha <= 0.004) return;
            const { c } = this;
            c.globalAlpha = Math.min(1, alpha);
            c.fillStyle = this.tone(color);
            c.beginPath();
            for (let i = 0; i < points * 2; i++) {
                const r = i % 2 ? radius * inner : radius, a = turn + i * Math.PI / points - Math.PI / 2;
                c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
            }
            c.fill();
            c.globalAlpha = 1;
        }

        // Lightning between two points
        bolt(x1, y1, x2, y2, rough, width, color, alpha = 1, branches = 0) {
            let points = [[x1, y1], [x2, y2]];
            for (let step = 0, size = rough; step < 5; step++, size *= 0.52) {
                const next = [points[0]];
                for (let i = 1; i < points.length; i++) {
                    const [ax, ay] = points[i - 1], [bx, by] = points[i];
                    const length = Math.hypot(bx - ax, by - ay) || 1, shift = rnd(-size, size);
                    next.push([(ax + bx) / 2 - (by - ay) / length * shift, (ay + by) / 2 + (bx - ax) / length * shift], points[i]);
                }
                points = next;
            }
            this.path(points, width, color, alpha);
            for (let i = 0; i < branches; i++) {
                const [bx, by] = points[Math.floor(rnd(4, points.length - 6))];
                const angle = Math.atan2(y2 - y1, x2 - x1) + rnd(-1, 1), length = Math.hypot(x2 - x1, y2 - y1) * rnd(0.12, 0.32);
                this.bolt(bx, by, bx + Math.cos(angle) * length, by + Math.sin(angle) * length, rough * 0.35, width * 0.5, color, alpha * 0.7);
            }
        }

        // A glowing broken line
        path(points, width, color, alpha = 1) {
            const { c } = this;
            color = this.tone(color);
            c.lineJoin = c.lineCap = 'round';
            c.beginPath();
            points.forEach(([x, y]) => c.lineTo(x, y));
            for (const [size, part, stroke] of [[7, 0.14, color], [3, 0.4, color], [1, 1, this.light ? color : '#ffffff']]) {
                c.globalAlpha = Math.min(1, alpha) * part;
                c.lineWidth = width * size;
                c.strokeStyle = stroke;
                c.stroke();
            }
            c.globalAlpha = 1;
        }

        // Covers the canvas with a colour
        veil(color, alpha) {
            if (alpha <= 0.004) return;
            this.c.globalAlpha = Math.min(1, alpha);
            this.c.fillStyle = color;
            this.c.fillRect(0, 0, this.w, this.h);
            this.c.globalAlpha = 1;
        }

        // Takes away what covers the digits: exactly over them, or softly around them
        reveal(alpha) {
            this.c.globalCompositeOperation = 'destination-out';
            this.stamp('#ffffff', 0, 0, 1, alpha);
            this.normal();
        }

        clear(alpha) {
            const { c } = this;
            c.save();
            c.globalCompositeOperation = 'destination-out';
            c.translate(this.x, this.y);
            c.scale(1, this.dh * 1.1 / (this.dw * 0.5 + this.dh * 0.6));
            for (let i = 0; i < 2; i++) this.glow(0, 0, (this.dw * 0.5 + this.dh * 0.6) * 1.35, '#ffffff', alpha);
            c.restore();
        }

        image(src, x, y, width, height, turn = 0, alpha = 1) {
            const image = picture(src);
            if (!image.naturalWidth || alpha <= 0.004) return;
            const { c } = this;
            c.save();
            c.globalAlpha = Math.min(1, alpha);
            c.translate(x, y);
            c.rotate(turn);
            c.drawImage(image, -width / 2, -height / 2, width, height);
            c.restore();
        }

        // Moves the digits themselves for this frame; x and y in digit heights
        move({ x = 0, y = 0, scale = 1, turn = 0, alpha = 1 }) {
            moves.set(this.host, [`translate(${(x * this.dh).toFixed(2)}px, ${(y * this.dh).toFixed(2)}px) scale(${scale.toFixed(4)}) rotate(${turn.toFixed(4)}rad)`, alpha.toFixed(3), (1 - clamp((y - 0.04) / 0.2)).toFixed(3)]);
        }

        // A copy of the digits in one colour (canvas); draw it with stamp()
        text(color = this.ink) {
            this._texts ||= new Map();
            if (this._texts.has(color)) return this._texts.get(color);
            const margin = Math.ceil(this.dh * 0.2);
            const box = { width: this.source.offsetWidth + margin * 2, height: this.source.offsetHeight + margin * 2, ratio: Math.min(devicePixelRatio || 1, 2) };
            const canvas = document.createElement('canvas');
            SkinCanvas.drawMask(canvas, this.source, box);
            const ctx = canvas.getContext('2d');
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalCompositeOperation = 'source-in';
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            const text = { canvas, w: box.width, h: box.height, ratio: box.ratio };
            this._texts.set(color, text);
            return text;
        }

        stamp(color, dx = 0, dy = 0, scale = 1, alpha = 1) {
            if (alpha <= 0.004) return;
            const text = this.text(color), w = text.w * scale, h = text.h * scale;
            this.c.globalAlpha = Math.min(1, alpha);
            this.c.drawImage(text.canvas, this.x + dx - w / 2, this.y + dy - h / 2, w, h);
            this.c.globalAlpha = 1;
        }

        // Random points inside the digits, from their centre
        points(count) {
            const { canvas, w, h, ratio } = this.text(this.ink);
            const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
            const found = [], step = Math.max(1, Math.round(canvas.height / 60));
            for (let y = 0; y < canvas.height; y += step) for (let x = 0; x < canvas.width; x += step) {
                if (data[(y * canvas.width + x) * 4 + 3] > 120) found.push([x / ratio - w / 2, y / ratio - h / 2]);
            }
            return found.length ? list(count, () => pick(found)) : [[0, 0]];
        }

        // A picture made by the graphics card, see fx-shaders.js
        shader(name, alpha = 1, detail = 0.5) {
            if (alpha > 0.004) FxShaders.draw(this, name, alpha, detail * (Economy.on ? 0.5 : quality < 1 ? 0.75 : 1));
        }
    }

    // ── One effect that is being shown ──
    class Player {
        constructor(effect, { canvas, source, host, view, onEnd }) {
            Object.assign(this, { effect, canvas, source, host, view, onEnd, shown: view !== 'card' });
            this.frame = new Frame(canvas, source, host);
            this.last = 0;
            this.wait = 0;
            this.measure();
            this.begin();
            players.add(this);
            if (view === 'card') cards.observe(canvas);
            else {
                this.resize = new ResizeObserver(() => {
                    const [w, h] = this.size();
                    if (w === this.frame.w && h === this.frame.h) return;
                    this.measure();
                    if (!effect.time) this.begin();
                });
                this.resize.observe(canvas);
            }
            run();
        }

        size() { return [this.canvas.clientWidth, this.canvas.clientHeight]; }

        measure() {
            const { canvas, view } = this, [w, h] = this.size();
            const ratio = view === 'back' ? 1 : Math.min(devicePixelRatio || 1, Economy.on ? 1 : view === 'front' ? 1.5 : 2) * (quality < 1 && view === 'front' ? 0.75 : 1);
            canvas.width = Math.max(1, Math.round(w * ratio));
            canvas.height = Math.max(1, Math.round(h * ratio));
            this.ratio = ratio;
            Object.assign(this.frame, { w, h, far: Math.hypot(w, h) / 2 });
            this.place();
        }

        // Where the digits are. offsetLeft and offsetTop do not see how an effect moves them.
        place() {
            const f = this.frame, { source, host, view } = this, { w, h } = f;
            let x = w / 2, y = h / 2, panel = { x: 0, y: 0, w, h };
            if (view !== 'card') {
                x = host.offsetLeft + source.offsetLeft + source.offsetWidth / 2;
                y = host.offsetTop + source.offsetTop + source.offsetHeight / 2;
            }
            if (view === 'front' || view === 'back') {
                const box = host.parentElement, area = box.getBoundingClientRect();
                x += area.left + box.clientLeft;
                y += area.top + box.clientTop;
                panel = { x: area.left, y: area.top, w: area.width, h: area.height };
            }
            Object.assign(f, {
                x, y, panel, dw: source.offsetWidth, dh: Math.max(8, source.offsetHeight), card: view === 'card',
                light: view !== 'card' && view !== 'back' && document.body.classList.contains('light-theme')
            });
            f.ink = f.light ? '#172033' : '#e8edf4';
        }

        begin() {
            const f = this.frame;
            this.place();
            f.t = f.p = 0;
            f._texts = null;
            this.draw = this.effect.make(f);
        }

        step(now) {
            if (!this.canvas.isConnected) { this.stop(); return; } // the shop was redrawn
            if (!this.shown || this.view === 'card' && TimerFx.trial) { this.last = 0; return; }
            const since = this.last ? now - this.last : 16;
            if (this.view === 'back' && this.last && since < 30) return; // calmer for the battery
            this.last = now;
            const f = this.frame, { c } = f, { time } = this.effect;
            f.dt = Math.min(0.05, since / 1000);
            f.t += f.dt;
            if (time && f.t >= time) {
                if (this.view !== 'card') { this.stop(); return; }
                // A card plays it again and again
                c.setTransform(1, 0, 0, 1, 0, 0);
                c.clearRect(0, 0, this.canvas.width, this.canvas.height);
                if (f.t > time + 0.7) this.begin();
                return;
            }
            f.p = time ? f.t / time : 0;
            if (this.view !== 'card') this.place();
            c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
            c.globalAlpha = 1;
            c.globalCompositeOperation = 'source-over';
            if (!this.effect.keep) c.clearRect(0, 0, f.w, f.h);
            c.save();
            this.draw(f);
            c.restore();
        }

        stop() {
            if (!players.delete(this)) return;
            this.resize?.disconnect();
            if (this.view === 'card') cards.unobserve(this.canvas);
            else this.canvas.remove();
            this.onEnd?.();
        }
    }

    // Only the cards that can be seen are drawn
    const cards = new IntersectionObserver(entries => entries.forEach(entry => {
        for (const player of players) if (player.canvas === entry.target) player.shown = entry.isIntersecting;
        run();
    }));

    // ── The clock of all effects ──
    const moves = new Map();
    let moved = new Set(), ticking = 0, before = 0;

    function run() { ticking ||= requestAnimationFrame(tick); }

    function tick(now) {
        ticking = 0;
        moves.clear();
        for (const player of [...players]) {
            try { player.step(now); } catch (error) {
                console.error(`Effect ${player.effect.id}:`, error);
                player.stop();
            }
        }
        for (const [host, [transform, alpha, hint]] of moves) {
            host.style.transform = transform;
            host.style.opacity = alpha;
            host.parentElement?.style.setProperty('--fx-hint', hint); // the text under the digits makes room for them
        }
        for (const host of moved) if (!moves.has(host)) {
            host.style.transform = host.style.opacity = '';
            host.parentElement?.style.removeProperty('--fx-hint');
        }
        moved = new Set(moves.keys());

        // Many slow frames in a row: simpler pictures from now on
        const spent = now - before;
        before = now;
        if (spent > 26 && spent < 250) slowFrames++;
        else slowFrames = Math.max(0, slowFrames - 0.5);
        if (slowFrames > 40 && quality > 0.35) { quality *= 0.75; slowFrames = 0; }

        if ([...players].some(player => player.shown) || moved.size) run();
    }

    // ── The timer ──
    const OFF_KEY = 'timerEffects'; // of this device only
    const TimerFx = {
        TAU, clamp, lerp, smooth, out, rnd, pick, list,
        equipped: {}, // category -> id
        aura: null,
        back: null,
        shot: null,

        add(id, options, make) { effects.set(id, { id, ...options, make }); },
        get(id) { return effects.get(id); },
        get size() { return effects.size; },
        get quality() { return level(); },
        get players() { return players; },

        get enabled() {
            const saved = AppStorage.getRaw(OFF_KEY);
            return saved ? saved === 'on' : !matchMedia('(prefers-reduced-motion: reduce)').matches;
        },
        set enabled(on) {
            AppStorage.setRaw(OFF_KEY, on ? 'on' : 'off');
            this.sync();
        },

        equip(equipped = {}) {
            this.equipped = equipped;
            if (!this.display) this._watch();
            this.sync();
        },

        _watch() {
            this.display = document.getElementById('timerDisplay');
            this.box = this.display.closest('.timer-container');
            const sync = new MutationObserver(() => this.sync());
            for (const element of [this.display, this.box]) sync.observe(element, { attributes: true, attributeFilter: ['class'] });
        },

        _play(id, view, onEnd) {
            const effect = effects.get(id);
            if (!effect) return null;
            const canvas = document.createElement('canvas');
            canvas.className = `fx-canvas fx-${view}`;
            canvas.setAttribute('aria-hidden', 'true');
            if (view === 'box') this.box.prepend(canvas);
            else document.body.appendChild(canvas);
            return new Player(effect, { canvas, source: this.display, host: this.display.parentElement, view, onEnd });
        },

        _drop(name) {
            const player = this[name];
            this[name] = null;
            player?.stop();
        },

        // The effects that go on: the aura when the timer rests, the background when it runs.
        // Orange, green and the inspection count are signals, nothing is drawn around them.
        sync() {
            if (!this.display) return;
            const { display, box, trial } = this, on = this.enabled || !!trial;
            const running = display.classList.contains('running');
            const signal = box.matches('.holding, .ready') || display.classList.contains('inspection-countdown');
            if (signal) this._drop('shot'); // the digits must be readable now
            const aura = trial ? trial.category === 'aura' && trial.id : on && !running && !signal && this.equipped.aura;
            const back = trial ? trial.category === 'background' && trial.id : on && running && this.equipped.background;
            for (const [name, id, view] of [['aura', aura, 'box'], ['back', back, 'back']]) {
                if ((this[name]?.effect.id || '') === (id || '')) continue;
                this._drop(name);
                if (id) this[name] = this._play(id, view);
            }
            if (document.body.classList.contains('fx-running') !== !!this.back) document.body.classList.toggle('fx-running');
        },

        // One short effect; the next one takes its place
        _shoot(id, onEnd) {
            this._drop('shot');
            const effect = effects.get(id);
            if (!effect) { onEnd?.(); return; }
            this.shot = this._play(id, effect.layer === 'box' ? 'box' : 'front', () => { this.shot = null; onEnd?.(); });
        },

        // After the current work: an effect must never hold up the timer
        started() {
            this._drop('shot');
            if (this.enabled && this.equipped.start) setTimeout(() => this._shoot(this.equipped.start));
        },
        finished(isRecord) {
            const id = isRecord && this.equipped.record || this.equipped.finish;
            this._drop('shot');
            if (this.enabled && id) setTimeout(() => this._shoot(id));
        },

        // "Show on the timer" in the shop
        try(category, id, done) {
            this.trial = { category, id };
            const end = () => { if (this.trial) { clearTimeout(wait); this.trial = null; this._drop('shot'); this.sync(); done(); } };
            let wait = 0;
            this.sync();
            if (category === 'aura' || category === 'background') wait = setTimeout(end, 6000);
            else wait = setTimeout(() => this._shoot(id, () => { wait = setTimeout(end, 350); }), 350);
            return end;
        },

        // Cards: <div class="skin-stage fx-stage" data-fx="id">
        previews(host) {
            host?.querySelectorAll('[data-fx]').forEach(stage => {
                const effect = effects.get(stage.dataset.fx), canvas = stage.querySelector('canvas');
                if (!effect || stage._fx) return;
                stage._fx = new Player(effect, { canvas, source: stage.querySelector('.skin-digits'), host: stage.querySelector('.skin-demo'), view: 'card' });
            });
        },
        markup(id) {
            const over = effects.get(id)?.layer === 'front' ? ' is-front' : '';
            return `<div class="skin-stage fx-stage${over}" data-fx="${id}"><canvas aria-hidden="true"></canvas><span class="skin-demo"><span class="skin-digits">12.34</span></span></div>`;
        }
    };
    window.TimerFx = TimerFx;
})();
