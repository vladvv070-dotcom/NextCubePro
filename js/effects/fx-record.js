/* ============================================================
   Next Cube Pro -- effects for a new best single
   ============================================================ */
(function () {
    const { add, TAU, clamp, lerp, smooth, out, rnd, pick, list } = TimerFx;
    const BRIGHT = ['#ff4d6d', '#ffd166', '#06d6a0', '#4aa8ff', '#b388ff', '#ff9f43'];

    add('confetti', { layer: 'front', time: 3.4 }, f => {
        const from = f.dw * 0.62;
        const papers = list(f.n(190), i => {
            const side = i % 2 ? 1 : -1, angle = -Math.PI / 2 - side * rnd(0.05, 0.75), speed = rnd(5, 13.5) * f.dh;
            return { x: f.x + side * from, y: f.y + f.dh * 0.5, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, w: rnd(0.06, 0.13), h: rnd(0.1, 0.2), turn: rnd(TAU), spin: rnd(-9, 9), flip: rnd(TAU), fast: rnd(6, 14), color: pick(BRIGHT), round: Math.random() < 0.25 };
        });
        return () => {
            const { c, dt, dh } = f;
            for (const o of papers) {
                const slow = Math.exp(-dt * 1.9);
                o.vx *= slow;
                o.vy = o.vy * slow + 9 * dh * dt;
                o.x += (o.vx + Math.sin(f.t * 3 + o.flip) * dh * 0.5) * dt;
                o.y += o.vy * dt;
                o.turn += o.spin * dt;
                c.save();
                c.globalAlpha = 1 - smooth(0.75, 1, f.p);
                c.translate(o.x, o.y);
                c.rotate(o.turn);
                c.scale(1, Math.cos(f.t * o.fast + o.flip));
                c.fillStyle = o.color;
                if (o.round) { c.beginPath(); c.arc(0, 0, o.w * dh * 0.6, 0, TAU); c.fill(); }
                else c.fillRect(-o.w * dh / 2, -o.h * dh / 2, o.w * dh, o.h * dh);
                c.restore();
            }
        };
    });

    add('gold-sparks', { layer: 'front', time: 2.4 }, f => {
        const sparks = list(f.n(210), () => {
            const angle = rnd(TAU), speed = rnd(1.5, 9) * f.dh;
            return { x: f.x + rnd(-0.5, 0.5) * f.dw, y: f.y + rnd(-0.2, 0.2) * f.dh, vx: Math.cos(angle) * speed * 1.2, vy: Math.sin(angle) * speed - 2 * f.dh, life: rnd(0.7, 2.2), late: rnd(0.25), size: rnd(0.012, 0.035), color: pick(['#ffd34d', '#ffb020', '#fff0b3', '#ff8a1f']) };
        });
        return () => {
            f.add();
            f.glow(f.x, f.y, f.dw * 1.1, '#ffb020', (1 - out(f.p * 2)) * 0.8);
            for (const o of sparks) {
                const t = f.t - o.late;
                if (t < 0 || t > o.life) continue;
                const slow = Math.exp(-f.dt * 1.4);
                o.vx *= slow;
                o.vy = o.vy * slow + 7 * f.dh * f.dt;
                o.x += o.vx * f.dt;
                o.y += o.vy * f.dt;
                const alpha = (1 - t / o.life) * (0.7 + 0.3 * Math.sin(f.t * 40 + o.life * 9));
                f.line(o.x, o.y, o.x - o.vx * 0.035, o.y - o.vy * 0.035, o.size * f.dh, o.color, alpha);
                f.spark(o.x, o.y, o.size * f.dh * 4, o.color, alpha);
            }
        };
    });

    add('flash', { layer: 'front', time: 1.9 }, f => {
        const rays = list(18, i => ({ angle: i / 18 * TAU + rnd(-0.1, 0.1), wide: rnd(0.03, 0.1), long: rnd(0.7, 1.2) }));
        return () => {
            const { c, x, y, dh } = f, k = 1 - f.p, reach = dh * 7 * out(f.p * 1.6);
            f.add();
            f.move({ scale: 1 + 0.14 * Math.exp(-f.t * 5) });
            f.glow(x, y, dh * 6 * out(f.p * 3), '#fff2c4', k * k);
            f.glow(x, y, dh * 9 * out(f.p * 2), '#4aa8ff', k * k * 0.55);
            for (const o of rays) {
                const angle = o.angle + f.t * 0.25, end = reach * o.long;
                const light = c.createRadialGradient(x, y, 0, x, y, Math.max(1, end));
                light.addColorStop(0, `rgba(255,244,205,${0.75 * k})`);
                light.addColorStop(1, 'rgba(255,214,120,0)');
                c.fillStyle = light;
                c.beginPath();
                c.moveTo(x, y);
                c.lineTo(x + Math.cos(angle - o.wide) * end, y + Math.sin(angle - o.wide) * end);
                c.lineTo(x + Math.cos(angle + o.wide) * end, y + Math.sin(angle + o.wide) * end);
                c.fill();
            }
            f.reveal(smooth(0.12, 0.4, f.p));
        };
    });

    add('stars', { layer: 'front', time: 2.4 }, f => {
        const stars = list(f.n(34), i => ({ angle: i * 2.4 + rnd(0.4), far: rnd(0.75, 3.4), size: rnd(0.1, 0.34), late: rnd(0.5), spin: rnd(-3, 3), color: pick(['#ffd34d', '#ffe999', '#ffb938']) }));
        return () => {
            for (const o of stars) {
                const t = clamp((f.t - o.late) / 1.6);
                if (!t || t === 1) continue;
                const go = out(t, 4), x = f.x + Math.cos(o.angle) * (f.dw * 0.35 + o.far * f.dh * go), y = f.y + Math.sin(o.angle) * (o.far * 0.75 * f.dh * go) + t * t * f.dh * 0.5;
                const size = o.size * f.dh * Math.min(1, t * 6) * (1 - smooth(0.6, 1, t));
                f.add();
                f.glow(x, y, size * 2.6, '#ffc83d', 0.45);
                f.normal();
                f.star(x, y, size, o.spin * t * 2, o.color);
            }
        };
    });

    add('fireworks', { layer: 'front', time: 3.9 }, f => {
        const reach = f.card ? 1 : 1.5;
        const shells = list(f.card ? 7 : 9, i => ({
            late: i * (f.card ? 0.31 : 0.25), x: f.x + (i % 2 ? 1 : -1) * rnd(0.3, 1.25) * f.dw * reach, y: f.y - rnd(-0.3, 1.5) * f.dh * reach, color: BRIGHT[i % BRIGHT.length], second: pick(['#ffffff', '#ffe08a']),
            parts: list(f.n(95), j => { const angle = rnd(TAU), speed = (j % 3 ? rnd(0.85, 1) : rnd(0.3, 0.7)) * 2; return { dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed, blink: rnd(TAU) }; })
        }));
        return () => {
            f.add();
            for (const s of shells) {
                const t = f.t - s.late;
                if (t < 0) continue;
                const rise = 0.5;
                if (t < rise) {
                    const go = out(t / rise, 2), y = lerp(f.h + 10, s.y, go);
                    f.line(s.x, y, s.x, y + f.dh * 0.5 * (1 - go) + 2, f.dh * 0.03, '#ffd9a0', 0.8);
                    f.spark(s.x, y, f.dh * 0.13, '#ffd9a0');
                    continue;
                }
                const b = (t - rise) / 1.2;
                if (b > 1) continue;
                f.glow(s.x, s.y, f.dh * 2.4, s.color, (1 - out(b * 3)) * 0.8);
                for (const o of s.parts) {
                    const at = (part, pull) => [s.x + o.dx * f.dh * out(part, 3), s.y + o.dy * f.dh * out(part, 3) + pull * part * part * f.dh * 0.8];
                    const [x, y] = at(b, 1), [px, py] = at(Math.max(0, b - 0.07), 1), alpha = (1 - b) ** 1.3 * (b > 0.55 ? 0.6 + 0.4 * Math.sin(f.t * 45 + o.blink) : 1);
                    f.line(px, py, x, y, f.dh * 0.028, s.color, alpha * 0.9);
                    f.spark(x, y, f.dh * 0.095, b > 0.45 ? s.second : s.color, alpha);
                }
            }
        };
    });

    add('coin-rain', { layer: 'front', time: 3.6 }, f => {
        const src = './images/shop/coin.png', wide = f.card ? f.w / 2 : Math.min(f.w / 2, f.dw * 1.7), floor = Math.min(f.h - f.dh * 0.15, f.y + f.dh * 2.4);
        const coins = list(f.n(48), () => ({ x: f.x + rnd(-1, 1) * wide, y: f.y - f.dh * rnd(2.5, 4), vy: rnd(1, 3) * f.dh, vx: rnd(-0.4, 0.4) * f.dh, size: rnd(0.2, 0.4) * f.dh, late: rnd(1.5), flip: rnd(TAU), spin: rnd(4, 9), turn: rnd(-0.4, 0.4), hits: 0 }));
        f.image(src, 0, 0, 0, 0, 0, 0);
        return () => {
            for (const o of coins) {
                if (f.t < o.late) continue;
                o.vy += 13 * f.dh * f.dt;
                o.y += o.vy * f.dt;
                o.x += o.vx * f.dt;
                if (o.y > floor && o.vy > 0 && o.hits < 3) { o.vy *= -0.42; o.hits++; o.y = floor; }
                const wide = Math.abs(Math.cos(f.t * o.spin + o.flip));
                f.image(src, o.x, o.y, o.size * Math.max(0.14, wide), o.size, o.turn, 1 - smooth(0.82, 1, f.p));
                if (wide > 0.96) { f.add(); f.star(o.x - o.size * 0.2, o.y - o.size * 0.2, o.size * 0.5, 0, '#fffbe0', 0.9 * (1 - smooth(0.8, 1, f.p)), 4, 0.12); f.normal(); }
            }
        };
    });

    add('ribbon', { layer: 'front', time: 3.4 }, f => {
        const words = isRu() ? 'НОВЫЙ РЕКОРД' : 'NEW RECORD';
        const glitter = list(f.n(46), () => ({ x: rnd(-1, 1), y: rnd(-1, 1), late: rnd(0.3, 2.2), size: rnd(0.08, 0.2) }));
        return () => {
            const { c, dh } = f, open = out((f.t - 0.05) / 0.55, 4), leave = smooth(0.85, 1, f.p), y = f.y + dh * 0.92;
            const half = Math.max(f.dw * 0.62, dh * 1.35) * open, tall = dh * 0.23, wave = x => Math.sin(x / dh * 1.8 + f.t * 3.2) * dh * 0.035;
            f.add();
            f.glow(f.x, y, half * 1.5, '#ffb020', 0.5 * open * (1 - leave));
            f.normal();
            c.globalAlpha = 1 - leave;
            for (const side of [-1, 1]) { // the tails behind
                const x = f.x + side * half * 0.9, end = side * dh * 0.62 * open;
                c.fillStyle = '#a51d2d';
                c.beginPath();
                c.moveTo(x, y - tall * 0.55 + wave(x));
                c.lineTo(x + end, y - tall * 0.55 + wave(x + end));
                c.lineTo(x + end * 0.72, y + tall * 0.55 + wave(x + end));
                c.lineTo(x + end, y + tall * 1.65 + wave(x + end));
                c.lineTo(x, y + tall * 1.65 + wave(x));
                c.fill();
            }
            const body = c.createLinearGradient(0, y - tall, 0, y + tall);
            body.addColorStop(0, '#ff5a5f');
            body.addColorStop(0.5, '#e02f44');
            body.addColorStop(1, '#b91c34');
            c.fillStyle = body;
            c.beginPath();
            for (let i = 0; i <= 24; i++) { const x = f.x - half + half * i / 12; c.lineTo(x, y - tall + wave(x)); }
            for (let i = 24; i >= 0; i--) { const x = f.x - half + half * i / 12; c.lineTo(x, y + tall + wave(x)); }
            c.fill();
            c.strokeStyle = '#ffd766';
            c.lineWidth = dh * 0.018;
            for (const edge of [-0.78, 0.78]) {
                c.beginPath();
                for (let i = 0; i <= 24; i++) { const x = f.x - half + half * i / 12; c.lineTo(x, y + tall * edge + wave(x)); }
                c.stroke();
            }
            if (open > 0.5) {
                c.save();
                c.globalAlpha = smooth(0.6, 1, open) * (1 - leave);
                c.fillStyle = '#fff';
                c.font = `800 ${dh * 0.235}px Manrope, sans-serif`;
                c.textAlign = 'center';
                c.textBaseline = 'middle';
                c.fillText(words, f.x, y + wave(f.x) + dh * 0.012, half * 1.8);
                c.restore();
            }
            c.globalAlpha = 1;
            f.add();
            for (const o of glitter) {
                const t = (f.t - o.late) / 0.7;
                if (t > 0 && t < 1) f.star(f.x + o.x * half * 1.15, y + o.y * dh * 0.45, o.size * dh * Math.sin(t * Math.PI), t, '#ffe9a8', Math.sin(t * Math.PI), 4, 0.14);
            }
        };
    });

    add('cube-rain', { layer: 'front', time: 3.8 }, f => {
        const wide = f.card ? f.w / 2 : Math.min(f.w / 2, f.dw * 1.8);
        const cubes = list(f.n(24), () => ({ x: f.x + rnd(-1, 1) * wide, y: f.y - f.dh * rnd(2.6, 4), vy: rnd(1.4, 2.6) * f.dh, size: rnd(0.26, 0.62) * f.dh, late: rnd(1.9), a: rnd(TAU), b: rnd(TAU), da: rnd(-2.4, 2.4), db: rnd(-2.4, 2.4) })).sort((a, b) => a.size - b.size);
        return () => {
            f.c.globalAlpha = 1 - smooth(0.85, 1, f.p);
            for (const o of cubes) {
                if (f.t < o.late) continue;
                o.vy += 2.6 * f.dh * f.dt;
                o.y += o.vy * f.dt;
                if (o.y < f.h + o.size) FxCube.solid(f.c, o.x, o.y, o.size, FxCube.pose(o.a + o.da * f.t, o.b + o.db * f.t, 0));
            }
        };
    });

    add('supernova', { layer: 'front', time: 3 }, f => {
        const embers = list(f.n(90), () => ({ angle: rnd(TAU), far: rnd(1.5, 9), size: rnd(0.03, 0.09), color: pick(['#ffd9a0', '#8fd3ff', '#ff9ad5', '#ffffff']) }));
        return () => {
            const k = 1 - f.p, shake = Math.exp(-f.t * 3) * 0.07;
            f.move({ x: rnd(-shake, shake), y: rnd(-shake, shake), scale: 1 + 0.18 * Math.exp(-f.t * 4) });
            f.veil('#050310', smooth(0, 0.05, f.p) * k * 0.45);
            f.add();
            f.shader('nova', 1);
            f.veil('#fff6e0', Math.max(0, 1 - f.t * 7) * 0.75);
            f.reveal(smooth(0.04, 0.2, f.p));
            f.add();
            for (const o of embers) {
                const go = out(f.p, 2.4) * o.far * f.dh;
                f.spark(f.x + Math.cos(o.angle) * go, f.y + Math.sin(o.angle) * go, o.size * f.dh, o.color, k * (0.5 + 0.5 * Math.sin(f.t * 20 + o.far * 9)));
            }
        };
    });

    add('thunder', { layer: 'front', time: 2.7 }, f => {
        const strikes = [0.08, 0.5, 0.74, 1.35].map(at => ({ at, from: rnd(-0.9, 0.9) * f.dw, to: rnd(-0.35, 0.35) * f.dw }));
        const sparks = [];
        let next = 0;
        return () => {
            const { dh } = f;
            f.light = false; // it makes its own darkness
            f.veil('#050817', 0.5 * smooth(0, 0.04, f.p) * (1 - smooth(0.75, 1, f.p)));
            f.reveal(1);
            f.add();
            let shake = 0;
            for (const s of strikes) {
                const t = f.t - s.at;
                if (t < 0 || t > 0.42) continue;
                const k = 1 - t / 0.42;
                if (!s.hit) {
                    s.hit = true;
                    for (let i = 0; i < f.n(22); i++) { const angle = rnd(-Math.PI, 0); sparks.push({ x: f.x + s.to, y: f.y - dh * 0.35, vx: Math.cos(angle) * rnd(1, 6) * dh, vy: Math.sin(angle) * rnd(1, 5) * dh, life: rnd(0.3, 0.8), t: 0 }); }
                }
                shake = Math.max(shake, k * 0.06);
                f.veil('#b9d4ff', k ** 4 * 0.4);
                if (f.t >= next || !s.points) s.points = true;
                f.bolt(f.x + s.from, -10, f.x + s.to, f.y - dh * 0.35, f.y * 0.16 + dh * 0.2, dh * 0.028, '#6aa5ff', k * (Math.random() < 0.8 ? 1 : 0.4), 3);
                f.glow(f.x + s.to, f.y - dh * 0.3, dh * 1.9, '#7db4ff', k);
            }
            f.move({ x: rnd(-shake, shake), y: rnd(-shake, shake) });
            if (f.t > 0.1 && f.t < 2.3) for (let i = 0; i < 2; i++) { // current runs over the digits
                const x = f.x + rnd(-0.5, 0.5) * f.dw, y = f.y + rnd(-0.4, 0.4) * dh;
                f.bolt(x, y, x + rnd(-0.8, 0.8) * dh, y + rnd(-0.4, 0.4) * dh, dh * 0.14, dh * 0.011, '#8fbcff', 0.75 * (1 - f.p));
            }
            for (const o of sparks) {
                o.t += f.dt;
                if (o.t > o.life) continue;
                o.vy += 11 * dh * f.dt;
                o.x += o.vx * f.dt;
                o.y += o.vy * f.dt;
                f.spark(o.x, o.y, dh * 0.07, '#9cc7ff', 1 - o.t / o.life);
            }
        };
    });

    // The dragon flies in, goes round the digits and leaves
    add('dragon', { layer: 'front', time: 5.2 }, f => {
        const rx = f.dw * 0.5 + f.dh * 0.52, ry = f.dh * (f.card ? 1.02 : 1.12), count = 74, step = 0.058;
        const embers = [];
        const at = a => {
            const away = Math.max(0, -a) * 0.9 + Math.max(0, a - TAU * 1.42) * 1.1;
            return [f.x + Math.cos(a - 2.4) * rx * (1 + away), f.y + Math.sin(a - 2.4) * ry * (1 + away) + Math.sin(a * 5) * f.dh * 0.075];
        };
        return () => {
            const { c, dh } = f, head = lerp(-1.2, TAU * 2.05, f.p);
            const spine = list(count, i => at(head - i * step));
            const angle = i => { const [ax, ay] = spine[Math.max(0, i - 1)], [bx, by] = spine[Math.min(count - 1, i + 1)]; return Math.atan2(ay - by, ax - bx); };
            const wide = i => dh * 0.165 * Math.min(1, 0.72 + i * 0.03) * (1 - (i / count) ** 1.7) + dh * 0.012;
            f.add();
            for (let i = 0; i < count; i += 6) f.glow(...spine[i], dh * 0.55, '#ff9a1f', 0.22);
            f.normal();
            for (let i = count - 1; i > 0; i--) {
                const [x, y] = spine[i], w = wide(i), a = angle(i);
                c.save();
                c.translate(x, y);
                c.rotate(a);
                if (i % 2 === 0) { // the comb along the back
                    c.fillStyle = '#ff6a1a';
                    c.beginPath();
                    c.moveTo(w * 0.7, -w * 0.7);
                    c.quadraticCurveTo(-w * 0.2, -w * 1.3, -w * 1.1, -w * 1.95);
                    c.quadraticCurveTo(-w * 0.75, -w * 1.1, -w * 0.6, -w * 0.6);
                    c.fill();
                }
                const skin = c.createLinearGradient(0, -w, 0, w);
                skin.addColorStop(0, '#b45309');
                skin.addColorStop(0.3, '#fbbf24');
                skin.addColorStop(0.62, '#fff3bf');
                skin.addColorStop(1, '#d97706');
                c.fillStyle = skin;
                c.beginPath();
                c.ellipse(0, 0, w * 0.95, w, 0, 0, TAU);
                c.fill();
                c.strokeStyle = 'rgba(120,53,15,.55)'; // a scale
                c.lineWidth = Math.max(0.6, w * 0.1);
                c.beginPath();
                c.arc(-w * 0.15, -w * 0.1, w * 0.72, -1.25, 1.25);
                c.stroke();
                c.restore();
            }
            for (const i of [14, 36]) for (const side of [1, -1]) { // legs
                const [x, y] = spine[i], w = wide(i), a = angle(i) + Math.sin(f.t * 7 + i + side) * 0.25;
                c.save();
                c.translate(x, y);
                c.rotate(a);
                c.strokeStyle = side > 0 ? '#f59e0b' : '#b45309';
                c.lineCap = c.lineJoin = 'round';
                c.lineWidth = w * 0.5;
                c.beginPath();
                c.moveTo(0, w * 0.5);
                c.lineTo(-w * 1.1 * side, w * 1.7);
                c.lineTo(-w * 0.1 * side, w * 2.4);
                c.stroke();
                c.lineWidth = w * 0.17;
                c.strokeStyle = '#fff3bf';
                for (const claw of [-0.5, 0, 0.5]) { c.beginPath(); c.moveTo(-w * 0.1 * side, w * 2.4); c.lineTo(w * (0.35 + claw * 0.2), w * (2.65 + claw * 0.6)); c.stroke(); }
                c.restore();
            }
            const [hx, hy] = spine[0], s = dh * 0.21; // the head looks along the way
            c.save();
            c.translate(hx, hy);
            c.rotate(angle(0));
            if (Math.cos(angle(0)) < 0) c.scale(1, -1);
            c.lineCap = 'round';
            for (const k of [0, 1, 2, 3, 4]) { // the mane
                c.fillStyle = k % 2 ? '#ff8a1f' : '#ef4444';
                const wave = Math.sin(f.t * 9 + k) * 0.2;
                c.beginPath();
                c.moveTo(-s * 0.1, -s * 0.8 + k * s * 0.36);
                c.quadraticCurveTo(-s * 1.4, -s * (1.3 - k * 0.6) + wave * s, -s * (2.5 - Math.abs(k - 2) * 0.3), -s * (1.1 - k * 0.55 - wave));
                c.quadraticCurveTo(-s * 1.2, -s * (0.6 - k * 0.42), -s * 0.1, -s * 0.3 + k * s * 0.3);
                c.fill();
            }
            c.strokeStyle = '#fff3bf'; // horns
            c.lineWidth = s * 0.2;
            for (const horn of [0, 0.32]) { c.beginPath(); c.moveTo(-s * (0.1 + horn), -s * 0.7); c.quadraticCurveTo(-s * (0.7 + horn), -s * 1.5, -s * (1.7 + horn), -s * (1.6 - horn)); c.stroke(); }
            const face = c.createLinearGradient(0, -s, 0, s);
            face.addColorStop(0, '#f59e0b');
            face.addColorStop(0.55, '#fde68a');
            face.addColorStop(1, '#d97706');
            c.fillStyle = '#7f1d1d'; // the open mouth
            c.beginPath(); c.moveTo(s * 0.2, s * 0.15); c.lineTo(s * 1.75, s * 0.1); c.lineTo(s * 1.45, s * 0.6); c.lineTo(s * 0.2, s * 0.6); c.fill();
            c.fillStyle = face;
            c.beginPath(); // jaw
            c.moveTo(-s * 0.3, s * 0.35); c.quadraticCurveTo(s * 0.7, s * 0.6, s * 1.55, s * 0.5); c.quadraticCurveTo(s * 1.4, s * 0.9, s * 0.5, s * 0.95); c.quadraticCurveTo(-s * 0.4, s * 0.95, -s * 0.6, s * 0.4); c.fill();
            c.beginPath(); // skull and snout
            c.moveTo(-s * 0.85, -s * 0.1); c.quadraticCurveTo(-s * 0.6, -s * 1.02, s * 0.2, -s * 0.85); c.quadraticCurveTo(s * 0.7, -s * 0.72, s * 0.95, -s * 0.38); c.quadraticCurveTo(s * 1.5, -s * 0.62, s * 1.95, -s * 0.25); c.quadraticCurveTo(s * 2.05, s * 0.15, s * 1.7, s * 0.22); c.quadraticCurveTo(s * 0.6, s * 0.3, s * 0.1, s * 0.5); c.quadraticCurveTo(-s * 0.7, s * 0.6, -s * 0.85, -s * 0.1); c.fill();
            c.strokeStyle = '#92400e';
            c.lineWidth = s * 0.07;
            c.stroke();
            c.fillStyle = '#fff'; // teeth
            for (const tooth of [0.75, 1.1, 1.45]) { c.beginPath(); c.moveTo(s * tooth, s * 0.2); c.lineTo(s * (tooth + 0.2), s * 0.2); c.lineTo(s * (tooth + 0.1), s * 0.46); c.fill(); }
            c.fillStyle = '#7f1d1d';
            c.beginPath(); c.arc(s * 1.75, -s * 0.22, s * 0.1, 0, TAU); c.fill();
            c.fillStyle = '#fff'; // the eye
            c.beginPath(); c.ellipse(s * 0.42, -s * 0.36, s * 0.27, s * 0.18, 0.3, 0, TAU); c.fill();
            c.fillStyle = '#dc2626';
            c.beginPath(); c.arc(s * 0.48, -s * 0.34, s * 0.13, 0, TAU); c.fill();
            c.strokeStyle = '#92400e';
            c.lineWidth = s * 0.16;
            c.beginPath(); c.moveTo(s * 0.05, -s * 0.66); c.lineTo(s * 0.78, -s * 0.5); c.stroke();
            c.strokeStyle = '#fbbf24'; // whiskers
            c.lineWidth = s * 0.09;
            for (const side of [-1, 1]) { c.beginPath(); c.moveTo(s * 1.7, -s * 0.1); c.bezierCurveTo(s * 2.3, side * s * 0.9, s * 0.9, side * s * (1.5 + Math.sin(f.t * 6) * 0.3), -s * 0.7, side * s * 1.75); c.stroke(); }
            c.restore();
            if (embers.length < f.n(90)) embers.push({ x: hx + rnd(-s, s), y: hy + rnd(-s, s), vx: rnd(-0.5, 0.5) * dh, vy: rnd(-1.1, -0.2) * dh, t: 0, life: rnd(0.5, 1.2) });
            f.add();
            for (const o of embers) {
                o.t += f.dt;
                if (o.t > o.life) continue;
                o.x += o.vx * f.dt;
                o.y += o.vy * f.dt;
                f.spark(o.x, o.y, dh * 0.06, '#ffb020', 1 - o.t / o.life);
            }
        };
    });

    add('trophy', { layer: 'front', time: 3.8 }, f => {
        const glitter = list(f.n(50), () => ({ angle: rnd(TAU), far: rnd(0.5, 1.6), late: rnd(0.4, 2.8), size: rnd(0.1, 0.24) }));
        const cup = (c, s) => { // drawn in units of its own height
            const gold = c.createLinearGradient(-0.4, 0, 0.4, 0);
            for (const [at, color] of [[0, '#b45309'], [0.22, '#fbbf24'], [0.4, '#fffbe0'], [0.55, '#fcd34d'], [0.8, '#d98e06'], [1, '#92400e']]) gold.addColorStop(at, color);
            c.scale(s, s);
            c.lineCap = 'round';
            for (const side of [-1, 1]) for (const [wide, color] of [[0.085, '#92400e'], [0.055, '#fbbf24'], [0.018, '#fff3bf']]) { // handles
                c.strokeStyle = color;
                c.lineWidth = wide;
                c.beginPath();
                c.moveTo(side * 0.27, -0.36);
                c.bezierCurveTo(side * 0.58, -0.44, side * 0.54, -0.02, side * 0.19, 0.03);
                c.stroke();
            }
            c.fillStyle = gold;
            c.beginPath(); // bowl
            c.moveTo(-0.33, -0.46);
            c.bezierCurveTo(-0.32, -0.08, -0.22, 0.12, -0.06, 0.17);
            c.lineTo(0.06, 0.17);
            c.bezierCurveTo(0.22, 0.12, 0.32, -0.08, 0.33, -0.46);
            c.fill();
            c.beginPath(); // stem and foot
            c.moveTo(-0.055, 0.14); c.quadraticCurveTo(-0.03, 0.26, -0.17, 0.34); c.lineTo(0.17, 0.34); c.quadraticCurveTo(0.03, 0.26, 0.055, 0.14);
            c.fill();
            c.fillStyle = '#92400e';
            c.beginPath(); c.ellipse(0, -0.46, 0.33, 0.055, 0, 0, TAU); c.fill();
            c.strokeStyle = '#fff3bf';
            c.lineWidth = 0.018;
            c.stroke();
            c.fillStyle = '#2a1608'; // the stand
            c.fillRect(-0.2, 0.34, 0.4, 0.13);
            c.fillStyle = '#4b2a12';
            c.fillRect(-0.24, 0.45, 0.48, 0.05);
            c.fillStyle = '#fcd34d';
            c.fillRect(-0.1, 0.375, 0.2, 0.055);
        };
        return () => {
            const { c, dh } = f, come = out((f.t - 0.1) / 0.8, 4), leave = smooth(0.87, 1, f.p), show = Math.min(1, come * 2) * (1 - leave);
            const y = f.y - dh * 0.42 + dh * 1.3 * (1 - come) + Math.sin(f.t * 2.4) * dh * 0.03, size = dh * 1.5;
            f.move({ y: 0.72 * come * (1 - leave), scale: 1 - 0.3 * come * (1 - leave) });
            f.add();
            for (let i = 0; i < 14; i++) {
                const angle = i / 14 * TAU + f.t * 0.35, long = dh * (i % 2 ? 2.7 : 2) * come, light = c.createRadialGradient(f.x, y, dh * 0.2, f.x, y, Math.max(1, long));
                light.addColorStop(0, `rgba(255,214,110,${0.5 * show})`);
                light.addColorStop(1, 'rgba(255,190,60,0)');
                c.fillStyle = light;
                c.beginPath();
                c.moveTo(f.x, y);
                c.lineTo(f.x + Math.cos(angle - 0.12) * long, y + Math.sin(angle - 0.12) * long);
                c.lineTo(f.x + Math.cos(angle + 0.12) * long, y + Math.sin(angle + 0.12) * long);
                c.fill();
            }
            f.glow(f.x, y, dh * 1.7, '#ffc83d', 0.7 * show);
            f.normal();
            c.save();
            c.globalAlpha = show;
            c.translate(f.x, y);
            c.rotate(Math.sin(f.t * 1.7) * 0.04);
            cup(c, size);
            c.restore();
            f.star(f.x, y - size * 0.2, size * 0.12, 0, '#fffbe0', show);
            f.add();
            const gleam = (f.t * 0.7) % 1;
            f.star(f.x - size * 0.2, y - size * 0.34, size * 0.16 * Math.sin(gleam * Math.PI), gleam, '#ffffff', show, 4, 0.1);
            for (const o of glitter) {
                const t = (f.t - o.late) / 0.8;
                if (t > 0 && t < 1) f.star(f.x + Math.cos(o.angle) * o.far * dh * 1.3, y + Math.sin(o.angle) * o.far * dh, o.size * dh * Math.sin(t * Math.PI), t, '#fff1b8', show * Math.sin(t * Math.PI), 4, 0.13);
            }
        };
    });
})();
