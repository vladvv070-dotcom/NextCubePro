/* ============================================================
   Next Cube Pro -- backgrounds for the time of a solve
   Always dark and calm; the place of the digits is a little darker.
   ============================================================ */
(function () {
    const { add, TAU, rnd, pick, list } = TimerFx;
    const background = (id, make, options = {}) => add(id, { layer: 'back', ...options }, f => {
        const draw = make(f);
        return () => {
            draw(f);
            if (options.keep) return;
            const { c } = f, r = f.dw * 0.5 + f.dh * 1.5, shade = c.createRadialGradient(0, 0, 0, 0, 0, r);
            shade.addColorStop(0, 'rgba(4,7,16,.55)');
            shade.addColorStop(0.45, 'rgba(4,7,16,.34)');
            shade.addColorStop(1, 'rgba(4,7,16,0)');
            f.normal();
            c.fillStyle = shade;
            c.translate(f.x, f.y);
            c.scale(1, 0.62);
            c.fillRect(-r, -r, r * 2, r * 2);
        };
    });
    // Sizes on the page do not depend on the digits: a card shows the same picture, smaller
    const unit = f => f.card ? 0.42 : Math.min(1.2, Math.max(0.75, f.w / 1300));
    const sky = (f, top, bottom) => {
        const paint = f.c.createLinearGradient(0, 0, 0, f.h);
        paint.addColorStop(0, top);
        paint.addColorStop(1, bottom);
        return () => { f.normal(); f.c.fillStyle = paint; f.c.fillRect(0, 0, f.w, f.h); };
    };

    // What does not move is painted once
    const still = (f, paint) => {
        const canvas = document.createElement('canvas'), { c } = f;
        canvas.width = Math.max(1, Math.round(f.w));
        canvas.height = Math.max(1, Math.round(f.h));
        f.c = canvas.getContext('2d');
        paint();
        f.c = c;
        return () => { f.normal(); c.drawImage(canvas, 0, 0, f.w, f.h); };
    };

    background('calm-gradient', f => () => f.shader('gradient', 1, 0.25));

    background('floating-dots', f => {
        const base = sky(f, '#0a1124', '#10183a'), u = unit(f);
        const dots = list(f.n(f.card ? 45 : 90), () => ({ x: rnd(1), y: rnd(1), r: rnd(3, 18) * u, a: rnd(TAU), fast: rnd(0.006, 0.02), color: pick(['#4aa8ff', '#7c6fff', '#2dd4bf']) }));
        return () => {
            base();
            f.add();
            for (const o of dots) f.glow((o.x + Math.sin(f.t * 0.2 + o.a) * 0.02) * f.w, (((o.y - f.t * o.fast) % 1 + 1) % 1 * 1.1 - 0.05) * f.h, o.r * 2, o.color, 0.6 + 0.3 * Math.sin(f.t * 0.7 + o.a));
        };
    });

    background('quiet-rain', f => {
        const base = sky(f, '#0a0f1c', '#14213a'), u = unit(f);
        const drops = list(f.n(f.card ? 90 : 230), () => ({ x: rnd(1.15), y: rnd(1), z: rnd(0.35, 1) }));
        const rings = list(f.n(f.card ? 6 : 16), () => ({ x: rnd(1), y: rnd(0.86, 0.99), late: rnd(1) }));
        return () => {
            base();
            for (const o of drops) {
                const y = ((o.y + f.t * o.z * 0.85) % 1) * 1.15 * f.h, x = o.x * f.w - y * 0.08, long = 46 * u * o.z;
                f.line(x, y - long, x - long * 0.08, y, 1.9 * u * o.z, '#a9cdf5', 0.6 * o.z);
            }
            for (const o of rings) { const t = (f.t * 0.8 + o.late) % 1; f.ring(o.x * f.w, o.y * f.h, t * 34 * u, t * 9 * u, 1.3 * u, '#a9cdf5', (1 - t) * 0.7); }
        };
    });

    background('soft-waves', f => {
        const base = sky(f, '#0a1024', '#0d2140');
        const waves = [['#1d4ed8', 0.52, 0.055, 1.1, 0.35], ['#2563eb', 0.62, 0.05, 1.5, -0.45], ['#0891b2', 0.72, 0.045, 2, 0.55], ['#0e7490', 0.82, 0.04, 2.6, -0.7]];
        return () => {
            const { c } = f;
            base();
            for (const [color, level, tall, many, fast] of waves) {
                c.globalAlpha = 0.34;
                c.fillStyle = color;
                c.beginPath();
                c.moveTo(0, f.h);
                for (let i = 0; i <= 48; i++) { const x = i / 48; c.lineTo(x * f.w, f.h * (level + tall * Math.sin(x * many * TAU + f.t * fast) + tall * 0.4 * Math.sin(x * many * 2.3 * TAU - f.t * fast * 1.4))); }
                c.lineTo(f.w, f.h);
                c.fill();
            }
            c.globalAlpha = 1;
        };
    });

    background('starry-sky', f => {
        const night = sky(f, '#040714', '#121a3c'), u = unit(f);
        const stars = list(f.n(f.card ? 150 : 260), () => ({ x: rnd(1), y: rnd(1), r: rnd(1) ** 3 * 5 * u + 1.6 * u, a: rnd(TAU), fast: rnd(0.4, 1.8), color: pick(['#ffffff', '#cfe2ff', '#ffe9c7']) }));
        const band = list(f.n(f.card ? 12 : 26), i => ({ part: rnd(1), off: rnd(-0.1, 0.1), r: rnd(0.1, 0.22), color: pick(['#3b4fa8', '#5b3f9c', '#29568f']) }));
        const base = still(f, () => {
            night();
            f.add();
            for (const o of band) f.glow(o.part * f.w, f.h * (0.85 - o.part * 0.7 + o.off), o.r * f.w, o.color, 0.3);
            for (let i = 0; i < (f.card ? 60 : 260); i++) f.spark(rnd(f.w), rnd(f.h), rnd(1.4, 3) * u, '#dfe9ff', rnd(0.3, 0.8));
        });
        let fall = { at: 1.2 };
        return () => {
            base();
            f.add();
            for (const o of stars) f.spark(o.x * f.w, o.y * f.h, o.r * 1.7, o.color, 0.55 + 0.4 * Math.sin(f.t * o.fast + o.a));
            const t = (f.t - fall.at) / 0.8;
            if (t > 1) fall = { at: f.t + rnd(2.5, 6), x: rnd(0.2, 0.95), y: rnd(0.02, 0.35) };
            else if (t > 0) {
                const x = ((fall.x ?? 0.75) - t * 0.22) * f.w, y = (fall.y ?? 0.12) * f.h + t * 0.12 * f.w, k = Math.sin(t * Math.PI);
                for (let i = 0; i < 14; i++) f.glow(x + i * 0.0055 * f.w, y - i * 0.003 * f.w, 5 * u * (1 - i / 15), '#cfe6ff', k * (1 - i / 14));
                f.spark(x, y, 9 * u, '#ffffff', k);
            }
        };
    });

    background('snowfall', f => {
        const base = sky(f, '#0b1326', '#1f3154'), u = unit(f);
        const flakes = list(f.n(f.card ? 130 : 300), () => ({ x: rnd(1), y: rnd(1), z: rnd(0.25, 1), a: rnd(TAU) }));
        return () => {
            base();
            for (const o of flakes) f.glow((((o.x + Math.sin(f.t * 0.5 + o.a) * 0.018 * o.z + f.t * 0.006) % 1) + 0) * f.w, ((o.y + f.t * 0.055 * (0.4 + o.z)) % 1 * 1.06 - 0.03) * f.h, (2.6 + 9 * o.z * o.z) * u, '#eef6ff', 0.45 + 0.55 * o.z);
        };
    });

    background('matrix', f => {
        const size = Math.max(7, Math.round(18 * unit(f))), signs = 'アイウエオカキクケコサシスセソタチツテトナニヌネノRUFLDB0123456789';
        const columns = list(Math.ceil(f.w / size), () => ({ y: rnd(-1, 1) * f.h, fast: rnd(4, 11) * size }));
        f.c.fillStyle = '#020806';
        f.c.fillRect(0, 0, f.w, f.h);
        return () => { // nothing is erased, the old signs only grow darker
            const { c } = f;
            f.veil('#020806', 0.06);
            c.font = `600 ${size * 0.9}px "JetBrains Mono", monospace`;
            columns.forEach((o, i) => {
                const before = Math.floor(o.y / size);
                o.y += o.fast * f.dt;
                const x = i * size, near = Math.abs(x - f.x) < f.dw * 0.5 + f.dh * 0.4;
                for (let row = before + 1; row <= Math.floor(o.y / size); row++) {
                    const dim = near && Math.abs(row * size - f.y) < f.dh * 0.8 ? 0.22 : 0.85;
                    c.globalAlpha = dim;
                    c.fillStyle = Math.random() < 0.12 ? '#d8ffe6' : '#25d36a';
                    c.fillText(signs[Math.floor(rnd(signs.length))], x, row * size);
                }
                if (o.y > f.h + size * 8) o.y = -rnd(20) * size;
            });
            c.globalAlpha = 1;
        };
    }, { keep: true });

    background('neon-grid', f => {
        const u = unit(f), floor = f.h * 0.6, night = sky(f, '#0a0420', '#2a0b4a');
        const stars = list(f.n(70), () => [rnd(1), rnd(0.5), rnd(TAU)]);
        const base = still(f, () => {
            const { c } = f, r = Math.min(f.w, f.h) * 0.27;
            night();
            f.add();
            f.glow(f.w / 2, floor, r * 2.6, '#ff3d9a', 0.4);
            f.normal();
            c.save(); // the sun behind the horizon
            c.beginPath();
            c.rect(0, 0, f.w, floor);
            c.clip();
            const sun = c.createLinearGradient(0, floor - r * 1.15, 0, floor);
            sun.addColorStop(0, '#ffd25e');
            sun.addColorStop(0.55, '#ff5d8f');
            sun.addColorStop(1, '#b52bd6');
            c.fillStyle = sun;
            c.globalAlpha = 0.85;
            for (let i = 0; i < 9; i++) { // cut into stripes
                c.save();
                c.beginPath();
                const y = floor - r * 1.15 + i * r * 0.13;
                c.rect(0, i ? y : 0, f.w, i ? r * 0.13 * (1 - i * 0.075) : y + r * 0.13);
                c.clip();
                c.beginPath(); c.arc(f.w / 2, floor - r * 0.12, r, 0, TAU); c.fill();
                c.restore();
            }
            c.restore();
            c.globalAlpha = 1;
            c.fillStyle = '#0c0322';
            c.fillRect(0, floor, f.w, f.h - floor);
        });
        return () => {
            base();
            f.add();
            for (const [x, y, a] of stars) if (Math.abs(x - 0.5) > 0.25 || y < 0.28) f.spark(x * f.w, y * f.h, 2.6 * u, '#ffffff', 0.45 + 0.35 * Math.sin(f.t + a));
            for (let i = 0; i < 18; i++) { const z = (i + f.t * 0.85 % 1) / 18, y = floor + (f.h - floor) * z ** 2.4 * 1.05; f.line(0, y, f.w, y, (0.5 + 2 * z) * u, '#e23bff', 0.15 + z * 0.65); }
            for (let i = -16; i <= 16; i++) f.line(f.w / 2 + i * f.w * 0.018, floor, f.w / 2 + i * f.w * 0.17, f.h, 1.2 * u, '#7a4dff', 0.55);
            f.line(0, floor, f.w, floor, 2 * u, '#ff8be0', 0.9);
        };
    });

    background('space-flight', f => {
        const u = unit(f), stars = list(f.n(f.card ? 220 : 360), () => ({ x: rnd(-0.7, 0.7), y: rnd(-0.7, 0.7), z: rnd(0.05, 1), color: pick(['#ffffff', '#bcd8ff', '#ffe0bd', '#d6c8ff']) }));
        return () => {
            f.shader('nebula', 1, 0.25);
            f.add();
            for (const o of stars) {
                o.z -= f.dt * 0.15;
                if (o.z < 0.03) Object.assign(o, { z: 1, x: rnd(-0.7, 0.7), y: rnd(-0.7, 0.7) });
                const at = z => [f.x + o.x / z * f.w * 0.32, f.y + o.y / z * f.w * 0.32], [x, y] = at(o.z), k = 1 - o.z;
                if (x < -20 || x > f.w + 20 || y < -20 || y > f.h + 20) continue;
                const [px, py] = at(o.z + 0.012);
                f.line(px, py, x, y, (0.6 + 1.9 * k) * u, o.color, k * 0.6);
                f.spark(x, y, (1.8 + 7 * k * k) * u, o.color, k);
            }
        };
    });

    background('plasma', f => () => f.shader('plasma', 1, f.card ? 0.6 : 0.25));

    background('light-ocean', f => {
        const u = unit(f), motes = list(f.n(f.card ? 24 : 60), () => ({ x: rnd(1), y: rnd(1), r: rnd(1.5, 5) * u, a: rnd(TAU), fast: rnd(0.01, 0.03) }));
        return () => {
            f.shader('ocean', 1, f.card ? 0.7 : 0.4);
            f.add();
            for (const o of motes) f.spark((o.x + Math.sin(f.t * 0.3 + o.a) * 0.015) * f.w, (((o.y - f.t * o.fast) % 1 + 1) % 1) * f.h, o.r, '#a5f3fc', 0.35 + 0.25 * Math.sin(f.t + o.a));
        };
    });

    background('cube-tunnel', f => () => f.shader('tunnel', 1, f.card ? 1 : 0.6));
})();
