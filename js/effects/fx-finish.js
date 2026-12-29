/* ============================================================
   Next Cube Pro -- effects for the end of every solve
   ============================================================ */
(function () {
    const { add, TAU, clamp, lerp, smooth, out, rnd, pick, list } = TimerFx;
    const finish = (id, time, make, layer = 'front') => add(id, { layer, time }, make);

    finish('time-stamp', 1.3, f => {
        const dots = list(60, () => [rnd(-1, 1), rnd(-1, 1), rnd(0.01, 0.045)]);
        return () => {
            const { c } = f, hit = out(f.t / 0.16, 2), k = 1 - smooth(0.72, 1, f.p), size = lerp(2.1, 1, hit), jolt = f.t > 0.16 ? Math.exp(-(f.t - 0.16) * 14) * 0.05 : 0;
            f.move({ scale: lerp(1.5, 1, hit) - jolt, turn: -0.05 * k * hit });
            const w = f.dw * 0.5 + f.dh * 0.32, h = f.dh * 0.66;
            c.save();
            c.translate(f.x, f.y);
            c.rotate(-0.05);
            c.scale(size, size);
            c.globalAlpha = hit * k;
            c.strokeStyle = '#f43f5e';
            for (const [grow, wide] of [[0, 0.055], [-0.1, 0.018]]) {
                c.lineWidth = f.dh * wide;
                c.beginPath();
                c.roundRect ? c.roundRect(-w - grow * f.dh, -h - grow * f.dh, (w + grow * f.dh) * 2, (h + grow * f.dh) * 2, f.dh * 0.14) : c.rect(-w, -h, w * 2, h * 2);
                c.stroke();
            }
            c.globalCompositeOperation = 'destination-out'; // worn ink
            for (const [x, y, r] of dots) { c.beginPath(); c.arc(Math.sign(x) * w * (0.4 + Math.abs(x) * 0.6), Math.sign(y) * h * (0.9 + Math.abs(y) * 0.12), r * f.dh, 0, TAU); c.fill(); }
            c.restore();
            f.ring(f.x, f.y, f.dw * 0.5 + out(f.p * 2) * f.dh, f.dh * 0.6 + out(f.p * 2) * f.dh * 0.6, f.dh * 0.02, '#fb7185', f.t > 0.14 ? (1 - clamp(f.p * 2)) * 0.6 : 0);
        };
    });

    finish('shine', 1.1, f => {
        const layer = document.createElement('canvas'), text = f.text('#ffffff');
        layer.width = text.canvas.width;
        layer.height = text.canvas.height;
        const stars = list(7, i => ({ x: rnd(-0.5, 0.5), y: rnd(-0.4, 0.4), late: 0.15 + i * 0.09 }));
        return () => {
            const c = layer.getContext('2d'), w = layer.width, h = layer.height, x = lerp(-0.4, 1.4, smooth(0, 0.75, f.p)) * w;
            c.globalCompositeOperation = 'source-over';
            c.clearRect(0, 0, w, h);
            const light = c.createLinearGradient(x - h * 0.55, 0, x + h * 0.55, h * 0.4);
            light.addColorStop(0, 'rgba(255,214,102,0)');
            light.addColorStop(0.35, 'rgba(255,205,80,.9)');
            light.addColorStop(0.5, f.light ? '#ffd24a' : '#ffffff');
            light.addColorStop(0.65, 'rgba(120,200,255,.9)');
            light.addColorStop(1, 'rgba(120,200,255,0)');
            c.fillStyle = light;
            c.fillRect(0, 0, w, h);
            c.globalCompositeOperation = 'destination-in';
            c.drawImage(text.canvas, 0, 0);
            f.c.drawImage(layer, f.x - text.w / 2, f.y - text.h / 2, text.w, text.h);
            f.add();
            f.glow(f.x + (x / w - 0.5) * text.w, f.y, f.dh * 1.1, '#ffe9b0', 0.4 * Math.sin(clamp(f.p * 1.33) * Math.PI));
            for (const o of stars) {
                const t = clamp((f.t - o.late) / 0.4);
                f.star(f.x + o.x * f.dw, f.y + o.y * f.dh, f.dh * 0.3 * Math.sin(t * Math.PI), t, '#ffffff', Math.sin(t * Math.PI), 4, 0.1);
            }
        };
    });

    finish('light-wave', 1.1, f => () => {
        const { c } = f, reach = f.card ? f.w * 0.62 : Math.min(f.w * 0.6, f.dw * 1.9), k = Math.sin(clamp(f.p) * Math.PI), go = lerp(-reach, reach, smooth(0, 1, f.p));
        f.add();
        for (let i = 0; i < 26; i++) {
            const x = f.x + go - i * f.dh * 0.085, tall = f.dh * (1.45 - i * 0.03) * (0.8 + 0.2 * Math.sin(i * 0.9 + f.t * 9));
            const light = c.createLinearGradient(0, f.y - tall, 0, f.y + tall);
            light.addColorStop(0, 'rgba(56,189,248,0)');
            light.addColorStop(0.5, `rgba(${i < 4 ? '215,245,255' : '70,170,255'},${k * 0.6 * (1 - i / 26) ** 1.6})`);
            light.addColorStop(1, 'rgba(129,140,248,0)');
            c.fillStyle = light;
            c.fillRect(x, f.y - tall, f.dh * 0.09, tall * 2);
        }
        f.move({ y: -0.09 * Math.exp(-((go / f.dw) ** 2) * 7) });
    });

    finish('bubbles', 1.7, f => {
        const bubbles = list(f.n(38), () => ({ x: rnd(-0.65, 0.65), late: rnd(0.55), up: rnd(1.2, 2.6), size: rnd(0.06, 0.2), sway: rnd(TAU), tint: pick(['120,215,255', '190,170,255', '150,255,225']) }));
        return () => {
            const { c } = f;
            for (const o of bubbles) {
                const t = (f.t - o.late) / 1.1;
                if (t <= 0 || t >= 1) continue;
                const x = f.x + o.x * f.dw + Math.sin(t * 7 + o.sway) * f.dh * 0.09, y = f.y + f.dh * (0.6 - o.up * t), pop = smooth(0.88, 1, t), r = o.size * f.dh * (0.6 + t * 0.5) * (1 + pop * 0.5);
                const body = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
                body.addColorStop(0, `rgba(${o.tint},.08)`);
                body.addColorStop(0.75, `rgba(${o.tint},.16)`);
                body.addColorStop(1, `rgba(${o.tint},.85)`);
                c.globalAlpha = (1 - pop) * Math.min(1, t * 6);
                c.fillStyle = body;
                c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
                c.fillStyle = 'rgba(255,255,255,.9)';
                c.beginPath(); c.ellipse(x - r * 0.38, y - r * 0.42, r * 0.2, r * 0.12, -0.7, 0, TAU); c.fill();
                c.globalAlpha = 1;
            }
        };
    });

    finish('assemble', 1.25, f => {
        const dots = f.points(f.n(1500)).map(([x, y]) => { const a = rnd(TAU), r = rnd(0.8, 3.4) * f.dh; return { x, y, fx: x + Math.cos(a) * r, fy: y + Math.sin(a) * r, late: rnd(0.25), color: pick(['#7dd3fc', '#38bdf8', '#e0f2fe', '#a78bfa']) }; });
        return () => {
            const { c } = f, size = Math.max(1, f.dh * 0.026), shown = smooth(0.72, 0.9, f.p);
            f.move({ alpha: shown });
            f.add();
            for (const o of dots) {
                const t = clamp((f.t - o.late) / 0.65), go = t * t * (3 - 2 * t), swirl = (1 - go) * 1.6, s = Math.sin(swirl), k = Math.cos(swirl);
                const dx = lerp(o.fx, o.x, go), dy = lerp(o.fy, o.y, go);
                c.globalAlpha = Math.min(1, t * 5) * (1 - shown);
                c.fillStyle = f.tone(o.color);
                c.fillRect(f.x + dx * k - dy * s, f.y + dx * s + dy * k, size, size);
            }
            c.globalAlpha = 1;
            f.glow(f.x, f.y, f.dw * 0.8, '#38bdf8', Math.sin(smooth(0.6, 1, f.p) * Math.PI) * 0.6);
        };
    });

    finish('paint', 1.7, f => {
        const colors = ['#ff3d71', '#ffc21a', '#19c37d', '#2f8bff', '#a855f7', '#ff7a1a'];
        const blots = list(f.n(26), i => {
            const a = i / 26 * TAU * 3 + rnd(-0.3, 0.3), far = rnd(0.5, 1);
            return { x: Math.cos(a) * (f.dw * 0.5 + f.dh * far), y: Math.sin(a) * f.dh * (0.55 + far * 0.7), size: rnd(0.1, 0.3), color: colors[i % 6], late: rnd(0.18), drip: Math.random() < 0.5 ? rnd(0.2, 0.7) : 0, bumps: list(9, () => rnd(0.72, 1.3)), drops: list(5, () => [rnd(TAU), rnd(1.3, 2.3), rnd(0.08, 0.22)]) };
        });
        return () => {
            const { c } = f;
            c.globalAlpha = 1 - smooth(0.7, 1, f.p);
            for (const o of blots) {
                const t = (f.t - o.late) / 0.28;
                if (t <= 0) continue;
                const go = out(t, 3), x = f.x + o.x * go, y = f.y + o.y * go, r = o.size * f.dh * (t < 1 ? 0.5 + 0.5 * go : 1);
                c.fillStyle = o.color;
                c.beginPath();
                for (let i = 0; i <= 9; i++) {
                    const point = j => { const a = (j % 9) / 9 * TAU; return [x + Math.cos(a) * r * o.bumps[j % 9], y + Math.sin(a) * r * o.bumps[j % 9]]; };
                    const [ax, ay] = point(i), [bx, by] = point(i + 1);
                    if (!i) c.moveTo((ax + bx) / 2, (ay + by) / 2);
                    else c.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
                }
                c.fill();
                for (const [a, far, size] of o.drops) { c.beginPath(); c.arc(x + Math.cos(a) * r * far * go, y + Math.sin(a) * r * far * go, r * size, 0, TAU); c.fill(); }
                if (o.drip && t > 1) { const long = o.drip * f.dh * out((t - 1) / 5, 2), w = r * 0.17; c.fillRect(x - w, y, w * 2, r * 0.8 + long); c.beginPath(); c.arc(x, y + r * 0.8 + long, w * 1.25, 0, TAU); c.fill(); }
                c.fillStyle = 'rgba(255,255,255,.4)';
                c.beginPath(); c.ellipse(x - r * 0.3, y - r * 0.35, r * 0.22, r * 0.12, -0.6, 0, TAU); c.fill();
            }
            c.globalAlpha = 1;
        };
    });

    finish('glass', 1.5, f => {
        const shards = list(f.n(80), () => {
            const x = rnd(-0.55, 0.55) * f.dw, y = rnd(-0.5, 0.5) * f.dh, a = Math.atan2(y * 2, x) + rnd(-0.4, 0.4), speed = rnd(1.5, 7) * f.dh;
            return { x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.8 - f.dh, size: rnd(0.07, 0.3) * f.dh, a: rnd(TAU), spin: rnd(-8, 8), flip: rnd(TAU), fast: rnd(3, 9), shape: list(3, i => [i / 3 * TAU + rnd(-0.5, 0.5), rnd(0.5, 1.1)]) };
        });
        return () => {
            const { c } = f, k = 1 - smooth(0.6, 1, f.p);
            f.add();
            f.glow(f.x, f.y, f.dw, '#cfe9ff', Math.exp(-f.t * 12) * 0.9);
            f.normal();
            f.move({ scale: 1 + 0.12 * Math.exp(-f.t * 9) });
            for (const o of shards) {
                o.vy += 9 * f.dh * f.dt;
                o.vx *= Math.exp(-f.dt);
                o.x += o.vx * f.dt;
                o.y += o.vy * f.dt;
                const flip = Math.cos(f.t * o.fast + o.flip), shine = Math.abs(flip) > 0.9;
                c.save();
                c.translate(f.x + o.x, f.y + o.y);
                c.rotate(o.a + o.spin * f.t);
                c.scale(1, flip || 0.01);
                c.globalAlpha = k * (shine ? 1 : 0.7);
                c.fillStyle = shine ? '#ffffff' : 'rgba(140,205,255,.45)';
                c.strokeStyle = f.light ? '#6f9cc4' : '#d8efff';
                c.lineWidth = f.dh * 0.012;
                c.beginPath();
                for (const [a, r] of o.shape) c.lineTo(Math.cos(a) * r * o.size, Math.sin(a) * r * o.size);
                c.closePath();
                c.fill();
                c.stroke();
                c.restore();
            }
        };
    });

    finish('glitch', 0.95, f => {
        let next = 0, cuts = [];
        return () => {
            const { c } = f, k = 1 - f.p, text = f.text('#ffffff');
            if (f.t >= next) { // another picture 18 times a second
                next = f.t + 0.055;
                let y = 0;
                cuts = [];
                while (y < 1) { const tall = rnd(0.04, 0.2); cuts.push([y, Math.min(tall, 1 - y), Math.random() < 0.6 ? rnd(-0.32, 0.32) * k : 0]); y += tall; }
            }
            const on = Math.random() < 0.85 * k + 0.1 && f.p < 0.9;
            f.move({ alpha: on ? 0 : 1 });
            if (!on) return;
            f.add();
            for (const [color, shift] of [['#ff2b5e', -0.05], ['#21e6ff', 0.05], [f.ink, 0]]) {
                const { canvas } = f.text(color);
                for (const [y, tall, dx] of cuts) c.drawImage(canvas, 0, y * canvas.height, canvas.width, Math.max(1, tall * canvas.height), f.x - text.w / 2 + (dx + shift * (0.4 + k)) * f.dh, f.y - text.h / 2 + y * text.h, text.w, tall * text.h);
            }
            for (let i = 0; i < 7; i++) { c.globalAlpha = rnd(0.2, 0.8) * k; c.fillStyle = pick(['#ff2b5e', '#21e6ff', '#f5f749']); c.fillRect(f.x + rnd(-0.75, 0.6) * f.dw, f.y + rnd(-0.7, 0.7) * f.dh, rnd(0.1, 0.8) * f.dh, rnd(0.015, 0.07) * f.dh); }
            c.globalAlpha = 1;
        };
    });

    finish('time-freeze', 2, f => {
        const crystals = list(f.card ? 22 : 34, i => ({ a: i / (f.card ? 22 : 34) * TAU + rnd(-0.1, 0.1), long: rnd(0.35, 0.95), late: rnd(0.2) }));
        const grow = (x, y, a, long, depth) => {
            const { c } = f, ex = x + Math.cos(a) * long, ey = y + Math.sin(a) * long;
            c.moveTo(x, y);
            c.lineTo(ex, ey);
            if (depth) for (const at of [0.35, 0.6, 0.82]) for (const side of [-1, 1]) grow(lerp(x, ex, at), lerp(y, ey, at), a + side * 1.05, long * 0.32 * (1.2 - at), depth - 1);
        };
        return () => {
            const { c, dh } = f, k = 1 - smooth(0.78, 1, f.p), ice = out(f.t / 0.55, 3), r = dh * 1.22;
            f.add();
            f.glow(f.x, f.y, f.dw * 1.2, '#7dd3fc', 0.5 * k * ice);
            c.save(); // the clock slows down and stops
            c.translate(f.x, f.y);
            c.strokeStyle = f.tone('#bae6fd');
            c.lineCap = 'round';
            c.globalAlpha = 0.6 * k * ice;
            c.lineWidth = dh * 0.03;
            c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
            for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, big = i % 5 === 0; c.lineWidth = dh * (big ? 0.03 : 0.01); c.beginPath(); c.moveTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94); c.lineTo(Math.cos(a) * r * (big ? 0.82 : 0.89), Math.sin(a) * r * (big ? 0.82 : 0.89)); c.stroke(); }
            const hand = 7 * out(f.t / 0.8, 3) - 1.2;
            c.globalAlpha = 0.75 * k * ice;
            for (const [a, long, wide] of [[hand, 0.78, 0.022], [hand / 12 + 2.4, 0.55, 0.045]]) { c.lineWidth = dh * wide; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r * long, Math.sin(a) * r * long); c.stroke(); }
            c.restore();
            c.strokeStyle = f.light ? '#4f9fd8' : '#e0f2fe'; // frost grows from the digits
            c.lineWidth = Math.max(0.7, dh * 0.012);
            c.lineCap = 'round';
            c.globalAlpha = 0.95 * k;
            c.beginPath();
            for (const o of crystals) { const t = out((f.t - o.late) / 0.6, 3); if (t > 0) grow(f.x + Math.cos(o.a) * (f.dw * 0.5 + dh * 0.05), f.y + Math.sin(o.a) * dh * 0.55, o.a, o.long * dh * t, 2); }
            c.stroke();
            c.globalAlpha = 1;
            f.stamp(f.light ? '#1f86c9' : '#bfe9ff', 0, 0, 1, 0.8 * k * ice);
        };
    });

    finish('meteor', 1.8, f => {
        const hit = 0.5, from = f.card ? [f.w * 0.98, -f.dh * 0.2] : [f.x + f.dw * 0.8 + f.dh * 2.2, f.y - f.dh * 3.6], sparks = list(f.n(90), () => { const a = rnd(-Math.PI, 0.25); return { a, speed: rnd(1.5, 7.5), size: rnd(0.05, 0.15), color: pick(['#ffd08a', '#ff8a1f', '#ff4d1a']) }; });
        const rocks = list(f.n(20), () => ({ a: rnd(-Math.PI, 0), speed: rnd(2, 5.5), size: rnd(0.04, 0.12), spin: rnd(-8, 8) }));
        return () => {
            const tx = f.x + f.dw * 0.12, ty = f.y - f.dh * 0.1;
            f.add();
            if (f.t < hit) {
                const t = (f.t / hit) ** 1.6;
                for (let i = 22; i >= 0; i--) {
                    const at = Math.max(0, t - i * 0.022), x = lerp(from[0], tx, at) + rnd(-1, 1) * i * f.dh * 0.006, y = lerp(from[1], ty, at) + rnd(-1, 1) * i * f.dh * 0.006, k = 1 - i / 23;
                    f.glow(x, y, f.dh * (0.16 + 0.36 * k), i < 5 ? '#ffd58a' : i < 12 ? '#ff8a1f' : '#d9381e', k * 0.7);
                }
                const x = lerp(from[0], tx, t), y = lerp(from[1], ty, t);
                f.normal();
                f.star(x, y, f.dh * 0.2, f.t * 9, '#5b3a2a', 1, 7, 0.82);
                f.add();
                f.spark(x, y, f.dh * 0.32, '#ffb15a', 0.75);
                return;
            }
            const t = f.t - hit, k = 1 - t / 1.3, shake = Math.exp(-t * 5) * 0.13;
            f.move({ x: rnd(-shake, shake), y: rnd(-shake, shake), scale: 1 - 0.1 * Math.exp(-t * 9) });
            f.veil('#fff1d6', Math.exp(-t * 17) * 0.6);
            f.glow(tx, ty, f.dh * (1.5 + 3 * out(t * 2)), '#ff8a1f', Math.exp(-t * 4));
            f.ring(tx, ty, f.dh * 4.4 * out(t * 1.1), f.dh * 2.3 * out(t * 1.1), f.dh * 0.06 * k, '#ffc27a', k * k);
            for (const o of sparks) { const go = out(t / 1.1, 2) * o.speed * f.dh * 0.62; f.spark(tx + Math.cos(o.a) * go, ty + Math.sin(o.a) * go + t * t * f.dh * 2.6, o.size * f.dh * k, o.color, k); }
            f.normal();
            for (const o of rocks) f.star(tx + Math.cos(o.a) * o.speed * t * f.dh, ty + Math.sin(o.a) * o.speed * t * f.dh + t * t * f.dh * 5.5, o.size * f.dh, o.spin * t, '#8b5e46', smooth(0, 0.3, k), 6, 0.75);
        };
    });

    finish('cube-solve', 2.6, f => {
        const cube = new FxCube.Cube(7);
        return () => {
            const { c, dh } = f, come = out(f.t / 0.35, 3), leave = smooth(0.88, 1, f.p), done = clamp((f.t - 0.2) / 1.45) * 7, solved = clamp((f.t - 1.65) / 0.5);
            const size = dh * 1.42 * (0.6 + 0.4 * come) * (1 + 0.1 * Math.sin(solved * Math.PI));
            f.add();
            f.glow(f.x, f.y, dh * 2.6, '#4aa8ff', 0.55 * come * (1 - leave));
            if (solved > 0) { f.ring(f.x, f.y, dh * (0.9 + 2.6 * out(solved)), dh * (0.9 + 1.6 * out(solved)), dh * 0.04, '#ffe08a', 1 - solved); f.glow(f.x, f.y, dh * 2.6, '#ffd257', Math.sin(solved * Math.PI) * 0.8); }
            f.normal();
            c.globalAlpha = come * (1 - leave) * 0.92;
            cube.draw(c, f.x, f.y, size, FxCube.pose(-0.55, 0.7 + f.t * 0.85, 0), done);
            c.globalAlpha = 1;
        };
    }, 'box');

    finish('hologram', 1.7, f => {
        const bits = list(f.n(90), () => { const a = rnd(TAU); return { a, far: rnd(0.6, 3.6), size: rnd(0.03, 0.1), color: pick(['#22e6ff', '#7af7ff', '#ff4fd8', '#8b7bff']) }; });
        return () => {
            const { c, dh } = f, k = 1 - f.p, go = out(f.p, 3);
            f.add();
            for (let i = 0; i < 5; i++) { // copies of the digits fly apart
                const t = clamp(go * 1.2 - i * 0.1);
                if (t > 0) f.stamp(i % 2 ? '#ff4fd8' : '#22e6ff', (i % 2 ? 1 : -1) * t * dh * 0.12, 0, 1 + t * (0.3 + i * 0.22), (1 - t) * 0.6 * k);
            }
            f.glow(f.x, f.y, f.dw, '#22e6ff', k ** 3 * 0.7);
            for (let i = 0; i < 3; i++) {
                const t = clamp(f.p * 1.5 - i * 0.16);
                if (!t) continue;
                const rx = f.dw * 0.4 + out(t) * dh * 2.2, ry = dh * 0.35 + out(t) * dh * 1.15;
                c.setLineDash([dh * 0.16, dh * 0.09]);
                c.lineDashOffset = f.t * dh * (i % 2 ? 2 : -2);
                f.ring(f.x, f.y, rx, ry, dh * 0.018, i % 2 ? '#ff4fd8' : '#22e6ff', (1 - t) * 0.9);
                c.setLineDash([]);
            }
            for (const o of bits) {
                const r = go * o.far * dh, size = o.size * dh * (1 - f.p * 0.6);
                c.globalAlpha = k * (Math.random() < 0.85 ? 1 : 0.2);
                c.fillStyle = o.color;
                c.fillRect(f.x + Math.cos(o.a) * (r + f.dw * 0.3) - size / 2, f.y + Math.sin(o.a) * r * 0.75 - size / 2, size, size);
            }
            c.globalAlpha = 0.16 * k; // lines of the projector
            c.fillStyle = '#22e6ff';
            for (let y = f.y - dh * 0.75 + (f.t * dh * 0.5) % (dh * 0.09); y < f.y + dh * 0.75; y += dh * 0.09) c.fillRect(f.x - f.dw * 0.6, y, f.dw * 1.2, dh * 0.018);
            c.globalAlpha = 1;
        };
    });
})();
