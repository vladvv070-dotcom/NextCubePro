/* ============================================================
   Next Cube Pro -- effects for the start of a solve
   Short, and the digits stay readable.
   ============================================================ */
(function () {
    const { add, TAU, clamp, lerp, smooth, out, rnd, pick, list } = TimerFx;
    const start = (id, time, make) => add(id, { layer: 'front', time }, make);

    function roundRect(c, x, y, w, h, r) {
        c.beginPath();
        c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r);
        c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r);
        c.arcTo(x, y, x + w, y, r);
        c.closePath();
    }

    start('ripple', 1.3, f => () => {
        f.add();
        for (let i = 0; i < 3; i++) {
            const t = clamp((f.t - i * 0.16) / 0.95);
            if (t > 0) f.ring(f.x, f.y + f.dh * 0.55, f.dw * 0.2 + out(t) * f.dh * 2.4, f.dh * (0.05 + out(t) * 0.52), f.dh * 0.02 * (1.3 - t), '#6fd3ff', (1 - t) * 0.95);
        }
    });

    start('frame-flash', 0.9, f => () => {
        const { c, panel } = f, k = 1 - f.p, grow = out(f.p) * f.dh * 0.22, inset = f.card ? f.dh * 0.25 : 0;
        f.add();
        for (const [width, alpha] of [[0.3, 0.1], [0.14, 0.25], [0.035, 1]]) {
            roundRect(c, panel.x + inset - grow, panel.y + inset - grow, panel.w - inset * 2 + grow * 2, panel.h - inset * 2 + grow * 2, f.dh * 0.2 + grow);
            c.globalAlpha = alpha * k ** 1.4;
            c.lineWidth = f.dh * width;
            c.strokeStyle = '#48f59a';
            c.stroke();
        }
        c.globalAlpha = 1;
        f.glow(f.x, f.y, f.dw, '#48f59a', k ** 3 * 0.45);
    });

    start('punch', 0.75, f => {
        const lines = list(16, i => ({ a: i / 16 * TAU + rnd(-0.1, 0.1), long: rnd(0.25, 0.6) }));
        return () => {
            f.move({ scale: 1 + 0.24 * Math.exp(-f.t * 6) * Math.cos(f.t * 19) });
            f.add();
            for (const o of lines) {
                const t = out(f.p, 4), rx = f.dw * 0.5 + t * f.dh * 0.95, ry = f.dh * 0.45 + t * f.dh * 0.7, k = 1 - f.p;
                f.line(f.x + Math.cos(o.a) * rx, f.y + Math.sin(o.a) * ry, f.x + Math.cos(o.a) * (rx + o.long * f.dh * k), f.y + Math.sin(o.a) * (ry + o.long * f.dh * k), f.dh * 0.03 * k + 0.4, '#e8f4ff', k);
            }
        };
    });

    start('smoke', 1.6, f => {
        const puffs = list(f.n(80), i => ({ side: i % 2 ? 1 : -1, x: rnd(0.5), far: rnd(0.2, 2.6), up: rnd(-0.05, 1), size: rnd(0.35, 0.9), late: rnd(0.25), color: pick(['#9fb3cc', '#c4d2e4', '#7f93ad']) }));
        return () => {
            for (const o of puffs) {
                const t = clamp((f.t - o.late) / 1.3), go = out(t, 3);
                if (t > 0) f.glow(f.x + o.side * (o.x * f.dw + o.far * f.dh * go), f.y + f.dh * (0.55 - o.up * go * t), o.size * f.dh * (0.4 + go * 0.9), o.color, (1 - t) ** 1.4 * 0.5);
            }
        };
    });

    start('shockwave', 1, f => {
        const dust = list(f.n(70), () => ({ a: rnd(TAU), far: rnd(1.4, 4.6), size: rnd(0.03, 0.08) }));
        return () => {
            const k = 1 - f.p, r = out(f.p, 3) * f.dh * 5.2, shake = Math.exp(-f.t * 7) * 0.07;
            f.move({ x: rnd(-shake, shake), y: rnd(-shake, shake) });
            f.add();
            f.ring(f.x, f.y, r + f.dw * 0.3, r * 0.78 + f.dh * 0.2, f.dh * 0.075 * k + 0.5, '#8fd0ff', k ** 1.4);
            f.ring(f.x, f.y, r * 0.8 + f.dw * 0.3, r * 0.62 + f.dh * 0.2, f.dh * 0.025, '#ffffff', k * k * 0.7);
            f.glow(f.x, f.y, f.dh * 3 * out(f.p * 2), '#4aa8ff', k ** 4 * 0.8);
            for (const o of dust) {
                const go = out(f.p, 2.5) * o.far * f.dh;
                f.spark(f.x + Math.cos(o.a) * (go + f.dw * 0.3), f.y + Math.sin(o.a) * (go * 0.78 + f.dh * 0.2), o.size * f.dh, '#b5deff', k);
            }
        };
    });

    start('fire-start', 1.3, f => {
        const flames = list(f.n(230), () => ({ x: rnd(-0.58, 0.58), late: rnd(0.5), life: rnd(0.45, 0.85), up: rnd(1, 2.6), size: rnd(0.22, 0.5), sway: rnd(TAU) }));
        return () => {
            f.add();
            f.glow(f.x, f.y + f.dh * 0.5, f.dw * 0.9, '#ff5a14', Math.sin(Math.min(1, f.p * 1.1) * Math.PI) * 0.6);
            for (const o of flames) {
                const t = (f.t - o.late) / o.life;
                if (t <= 0 || t >= 1) continue;
                const color = t < 0.25 ? '#ffe28a' : t < 0.55 ? '#ff9a1f' : '#e8380d';
                f.glow(f.x + o.x * f.dw + Math.sin(t * 5 + o.sway) * f.dh * 0.1, f.y + f.dh * (0.62 - o.up * t * (0.6 + 0.4 * t)), o.size * f.dh * (1 - t * 0.65), color, Math.sin(Math.sqrt(t) * Math.PI) * 0.6);
            }
        };
    });

    start('grinder', 1.1, f => {
        const sparks = list(f.n(260), i => {
            const side = i % 2 ? 1 : -1, angle = rnd(0.05, 1.05), speed = rnd(3, 10) * f.dh;
            return { x: f.x + side * rnd(0.05, 0.5) * f.dw, y: f.y + f.dh * 0.46, vx: side * Math.cos(angle) * speed, vy: -Math.sin(angle) * speed * 0.55, late: rnd(0.5), life: rnd(0.25, 0.6), t: 0 };
        });
        return () => {
            f.add();
            f.glow(f.x, f.y + f.dh * 0.46, f.dw * 0.6, '#ff9a2e', (1 - f.p) * 0.55);
            for (const o of sparks) {
                if (f.t < o.late || o.t > o.life) continue;
                o.t += f.dt;
                o.vy += 16 * f.dh * f.dt;
                o.x += o.vx * f.dt;
                o.y += o.vy * f.dt;
                const k = 1 - o.t / o.life;
                f.line(o.x, o.y, o.x - o.vx * 0.03, o.y - o.vy * 0.03, f.dh * 0.026, k > 0.5 ? '#fff0b8' : '#ff9a2e', k);
            }
        };
    });

    start('speed-lines', 0.95, f => {
        const lines = list(f.n(56), () => ({ y: rnd(-1.4, 1.4), late: rnd(0.35), long: rnd(0.8, 3.2), wide: rnd(0.012, 0.045), color: pick(['#22d3ee', '#f472b6', '#a78bfa', '#38bdf8']), way: rnd(1.1, 2) }));
        return () => {
            const reach = f.card ? f.w * 0.7 : Math.min(f.w * 0.7, f.dw * 2.4);
            f.add();
            for (const o of lines) {
                const t = (f.t - o.late) * o.way / 0.95;
                if (t <= 0 || t >= 1) continue;
                const x = f.x + lerp(-reach, reach, t), y = f.y + o.y * f.dh, long = o.long * f.dh, k = Math.sin(t * Math.PI) * (Math.abs(o.y) < 0.45 ? 0.35 : 1);
                f.line(x - long, y, x, y, o.wide * f.dh * 3.5, o.color, k * 0.22);
                f.line(x - long * 0.8, y, x, y, o.wide * f.dh, o.color, k);
                f.spark(x, y, o.wide * f.dh * 5, o.color, k);
            }
        };
    });

    start('hyperspace', 1.6, f => {
        const stars = list(f.n(240), () => ({ a: rnd(TAU), z: rnd(0.12, 1), color: pick(['#ffffff', '#a9d6ff', '#c9b8ff', '#7cc4ff']) }));
        return () => {
            f.light = false; // it makes its own darkness
            const k = 1 - smooth(0.6, 1, f.p), long = smooth(0, 0.35, f.p) * 0.55;
            f.veil('#02040d', smooth(0, 0.12, f.p) * k * 0.72);
            f.add();
            f.glow(f.x, f.y, f.dh * 4, '#3b82f6', k * smooth(0, 0.4, f.p) * 0.5);
            for (const o of stars) {
                const far = f.far * 1.25, a = (o.z + f.t * f.t * 0.75) % 1, b = Math.max(0, a - long * a);
                const r = a * a * far + f.dh * 0.75, r0 = b * b * far + f.dh * 0.75;
                f.line(f.x + Math.cos(o.a) * r0, f.y + Math.sin(o.a) * r0, f.x + Math.cos(o.a) * r, f.y + Math.sin(o.a) * r, f.dh * (0.008 + 0.022 * a), o.color, k * Math.min(1, a * 1.8));
            }
            f.clear(1);
        };
    });

    start('portal', 1.5, f => {
        const drops = list(f.n(60), () => ({ a: rnd(TAU), late: rnd(0.7), life: rnd(0.4, 0.8), out: rnd(0.2, 1.1) }));
        return () => {
            f.light = false; // it makes its own darkness
            f.veil('#070212', Math.sin(f.p * Math.PI) * 0.4);
            f.add();
            f.shader('portal', 1, 0.6);
            for (const o of drops) {
                const t = (f.t - o.late - 0.2) / o.life;
                if (t <= 0 || t >= 1) continue;
                const a = o.a + t * 1.6, k = 1 + o.out * t;
                f.spark(f.x + Math.cos(a) * (f.dw * 0.5 + f.dh * 0.55) * k, f.y + Math.sin(a) * f.dh * 1.35 * k, f.dh * 0.07, '#a78bfa', 1 - t);
            }
            f.clear(smooth(0.15, 0.3, f.p) * 0.9);
        };
    });

    // Glass broken by a blow: rays from the digits, rings across them, the pieces fall
    start('crack', 1.8, f => {
        const rays = 15, reach = f.card ? f.far * 1.15 : Math.min(f.far * 1.1, f.dh * 6.5), rings = [0, 0.13, 0.27, 0.46, 0.7, 1], hole = [f.dw * 0.5, f.dh * 0.5];
        const angles = list(rays, i => (i + rnd(-0.32, 0.32)) / rays * TAU);
        const net = angles.map(angle => rings.map((ring, i) => {
            const a = angle + (i ? rnd(-0.07, 0.07) : 0), r = i ? (ring + rnd(-0.045, 0.045)) * reach : 0;
            return [f.x + Math.cos(a) * (hole[0] + r), f.y + Math.sin(a) * (hole[1] + r * 0.85), ring];
        }));
        const pieces = [];
        net.forEach((ray, i) => {
            const next = net[(i + 1) % rays];
            for (let k = 0; k < rings.length - 1; k++) {
                const corners = [ray[k], next[k], next[k + 1], ray[k + 1]], halves = Math.random() < 0.55 ? [[corners[0], corners[1], corners[2]], [corners[0], corners[2], corners[3]]] : [corners];
                for (const points of halves) {
                    const x = points.reduce((sum, point) => sum + point[0], 0) / points.length, y = points.reduce((sum, point) => sum + point[1], 0) / points.length;
                    pieces.push({ x, y, points: points.map(([px, py]) => [px - x, py - y]), from: rings[k] * 0.8, late: 0.55 + rings[k] * 0.3 + rnd(0.18), spin: rnd(-2.2, 2.2), tint: rnd(0.02, 0.17), push: rnd(-0.6, 0.6) });
                }
            }
        });
        return () => {
            const { c, dh } = f, open = out(f.t / 0.28, 2), shake = Math.exp(-f.t * 8) * 0.12;
            f.move({ x: rnd(-shake, shake), y: rnd(-shake, shake) });
            f.add();
            f.veil('#dcecff', Math.exp(-f.t * 16) * 0.6);
            f.normal();
            c.lineJoin = 'round';
            for (const o of pieces) {
                const seen = clamp((open - o.from) * 6);
                if (!seen) continue;
                const t = Math.max(0, f.t - o.late), gone = smooth(0.35, 0.95, t);
                if (gone === 1) continue;
                c.save();
                c.translate(o.x + o.push * t * dh, o.y + t * t * dh * 5.5);
                c.rotate(o.spin * t);
                c.scale(1 - t * 0.35, 1 - t * 0.35);
                c.globalAlpha = seen * (1 - gone);
                c.beginPath();
                o.points.forEach(([x, y]) => c.lineTo(x, y));
                c.closePath();
                c.fillStyle = `rgba(165,210,255,${o.tint + (t ? 0.08 : 0)})`;
                c.fill();
                c.strokeStyle = 'rgba(8,16,34,.55)';
                c.lineWidth = dh * 0.034;
                c.stroke();
                c.strokeStyle = f.light ? '#5d7ba6' : '#e9f4ff';
                c.lineWidth = Math.max(0.7, dh * 0.011);
                c.stroke();
                c.restore();
            }
        };
    });

    // ── The rocket: painted once, nose at (0, 0), engines at (0, 1) in units of its height ──
    const ROCKET = { wide: 0.36, body: 0.05, side: 0.088, booster: 0.031 };

    function paintRocket(height) {
        const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
        canvas.width = Math.ceil(height * ROCKET.wide);
        canvas.height = Math.ceil(height * 1.02);
        c.translate(canvas.width / 2, 0);
        c.scale(height, height);
        const tube = (x, half, colors = ['#2f3947', '#9aa8b9', '#ffffff', '#dbe3ec', '#7d8b9d', '#252d39']) => {
            const metal = c.createLinearGradient(x - half, 0, x + half, 0);
            [0, 0.17, 0.36, 0.55, 0.82, 1].forEach((at, n) => metal.addColorStop(at, colors[n]));
            return metal;
        };
        const dark = ['#05070b', '#2b3442', '#5c6a7e', '#333d4c', '#141a23', '#040609'];
        const nozzle = (x, half) => {
            c.fillStyle = tube(x, half, dark);
            c.beginPath();
            c.moveTo(x - half * 0.5, 0.955); c.lineTo(x + half * 0.5, 0.955);
            c.quadraticCurveTo(x + half * 0.7, 0.975, x + half, 1); c.lineTo(x - half, 1);
            c.quadraticCurveTo(x - half * 0.7, 0.975, x - half * 0.5, 0.955);
            c.fill();
        };
        const { body, side, booster } = ROCKET;

        c.fillStyle = '#1b222d'; // fins, half in the shade
        for (const k of [-1, 1]) {
            c.beginPath();
            c.moveTo(k * (side + booster * 0.8), 0.83); c.lineTo(k * 0.165, 0.93); c.lineTo(k * 0.165, 0.965); c.lineTo(k * (side + booster * 0.8), 0.94);
            c.fill();
        }
        nozzle(0, 0.036);
        for (const k of [-1, 1]) nozzle(k * side, 0.025);

        for (const k of [-1, 1]) { // side boosters
            const x = k * side;
            c.fillStyle = tube(x, booster);
            c.beginPath();
            c.moveTo(x - booster, 0.96); c.lineTo(x - booster, 0.53);
            c.bezierCurveTo(x - booster, 0.49, x - booster * 0.35, 0.455, x + k * -0.006, 0.44);
            c.bezierCurveTo(x + booster * 0.35, 0.455, x + booster, 0.49, x + booster, 0.53);
            c.lineTo(x + booster, 0.96);
            c.fill();
            c.fillStyle = tube(x, booster, dark);
            c.fillRect(x - booster, 0.54, booster * 2, 0.022);
            c.fillRect(x - booster, 0.915, booster * 2, 0.045);
        }

        c.fillStyle = tube(0, body); // the main body
        c.fillRect(-body, 0.19, body * 2, 0.77);
        c.beginPath(); // the nose is a little wider
        c.moveTo(-body, 0.235); c.lineTo(-0.06, 0.212); c.lineTo(-0.06, 0.125);
        c.bezierCurveTo(-0.058, 0.07, -0.026, 0.018, 0, 0);
        c.bezierCurveTo(0.026, 0.018, 0.058, 0.07, 0.06, 0.125);
        c.lineTo(0.06, 0.212); c.lineTo(body, 0.235);
        c.fillStyle = tube(0, 0.06);
        c.fill();
        c.fillStyle = tube(0, body, dark); // between the stages
        c.fillRect(-body, 0.4, body * 2, 0.055);
        c.fillRect(-body, 0.915, body * 2, 0.045);
        c.fillStyle = tube(0, body, ['#062a55', '#1467c4', '#58b4ff', '#2b86e8', '#0d4a94', '#041d3d']);
        c.fillRect(-body, 0.388, body * 2, 0.012);
        c.fillRect(-body, 0.455, body * 2, 0.012);
        c.strokeStyle = 'rgba(20, 28, 40, 0.35)'; // seams
        c.lineWidth = 0.0022;
        for (const [x, half, rows] of [[0, body, [0.27, 0.335, 0.53, 0.61, 0.69, 0.77, 0.85]], [-side, booster, [0.65, 0.74, 0.83]], [side, booster, [0.65, 0.74, 0.83]]]) for (const y of rows) {
            c.beginPath(); c.moveTo(x - half, y); c.lineTo(x + half, y); c.stroke();
        }
        c.beginPath(); c.moveTo(0.004, 0.02); c.lineTo(0.004, 0.225); c.stroke();
        c.save(); // the name along the body
        c.translate(0, 0.685);
        c.rotate(-Math.PI / 2);
        c.scale(0.001, 0.001);
        c.font = '800 46px Manrope, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = '#16325c';
        c.fillText('NEXT CUBE', 0, 2);
        c.restore();
        c.fillStyle = '#10161f'; // clamps that hold the boosters
        for (const k of [-1, 1]) for (const y of [0.58, 0.88]) c.fillRect(k > 0 ? body * 0.92 : -side + booster * 0.9, y, side - booster * 0.9 - body * 0.92, 0.012);

        c.globalCompositeOperation = 'source-atop'; // the fire lights it from below
        const warm = c.createLinearGradient(0, 0.62, 0, 1);
        warm.addColorStop(0, 'rgba(255,130,30,0)');
        warm.addColorStop(1, 'rgba(255,140,40,0.6)');
        c.fillStyle = warm;
        c.fillRect(-1, 0.6, 2, 0.45);
        return canvas;
    }

    // Three clouds of smoke, lit from above
    let clouds;
    const paintClouds = () => clouds ||= list(3, () => {
        const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
        canvas.width = canvas.height = 160;
        const lumps = list(46, () => { const a = rnd(TAU), far = Math.sqrt(rnd(1)) * 46; return { x: 80 + Math.cos(a) * far, y: 80 + Math.sin(a) * far * 0.9, r: rnd(13, 29) }; });
        for (const o of lumps.sort((a, b) => b.y - a.y)) {
            const light = clamp(1 - (o.y - 34) / 95), tone = [96, 106, 122].map((v, n) => Math.round(lerp(v, [236, 240, 247][n], light)));
            const paint = c.createRadialGradient(o.x - o.r * 0.2, o.y - o.r * 0.35, 0, o.x, o.y, o.r);
            paint.addColorStop(0, `rgba(${tone},0.6)`);
            paint.addColorStop(0.55, `rgba(${tone},0.34)`);
            paint.addColorStop(1, `rgba(${tone},0)`);
            c.fillStyle = paint;
            c.fillRect(0, 0, 160, 160);
        }
        return canvas;
    });

    start('rocket', 2.3, f => {
        const high = f.dh * (f.card ? 1.75 : 2.1), rocket = paintRocket(high * Math.max(1, Math.min(devicePixelRatio || 1, 2))), smoke = paintClouds();
        const x = f.x + f.dw * 0.5 + f.dh * (f.card ? 0.45 : 0.65), floor = f.y + f.dh * (f.card ? 1.15 : 1.05), puffs = [];
        let owed = 0;
        const fire = (c, at, y, wide, long) => { // hottest in the middle
            for (const [w, l, stops] of [
                [1.5, 1, ['rgba(255,110,20,0.55)', 'rgba(255,70,10,0.25)', 'rgba(255,40,0,0)']],
                [0.95, 0.78, ['rgba(255,190,70,0.9)', 'rgba(255,140,30,0.5)', 'rgba(255,90,0,0)']],
                [0.5, 0.5, ['rgba(255,255,245,1)', 'rgba(255,240,190,0.9)', 'rgba(255,200,90,0)']]
            ]) {
                const paint = c.createLinearGradient(0, y, 0, y + long * l);
                stops.forEach((color, n) => paint.addColorStop(n / 2, color));
                c.fillStyle = paint;
                c.beginPath();
                c.moveTo(at - wide * w * 0.6, y);
                c.bezierCurveTo(at - wide * w * 1.25, y + long * l * 0.3, at - wide * w * 0.5, y + long * l * 0.7, at, y + long * l);
                c.bezierCurveTo(at + wide * w * 0.5, y + long * l * 0.7, at + wide * w * 1.25, y + long * l * 0.3, at + wide * w * 0.6, y);
                c.fill();
            }
        };
        return () => {
            const { c } = f, go = Math.max(0, f.t - 0.4), power = smooth(0, 0.3, f.t), end = floor - f.dh * 0.16 - (go * go * 3.4 + go ** 3 * 2.2) * f.dh * (f.card ? 0.8 : 1);
            const shake = (1 - clamp(go * 2)) * power * rnd(-0.01, 0.01) * f.dh, high0 = end - high, gone = end + high < -f.dh;
            if (!gone && f.t < 1.5) for (owed += f.dt * 75; owed >= 1; owed--) {
                const low = go < 0.35, from = Math.min(floor, end + f.dh * rnd(0.1, 0.5));
                puffs.push({ x: x + rnd(-0.12, 0.12) * f.dh, y: from, vx: rnd(-1, 1) * f.dh * (low ? 2.3 : 0.18), vy: low ? rnd(-0.25, 0.02) * f.dh : rnd(0.1, 0.5) * f.dh, size: rnd(0.3, 0.5) * f.dh, turn: rnd(TAU), spin: rnd(-0.7, 0.7), look: pick(smoke), t: 0, life: rnd(0.8, 1.35) });
            }
            for (const o of puffs) {
                o.t += f.dt;
                if (o.t > o.life) continue;
                const k = o.t / o.life, size = o.size * (0.7 + out(k) * 1.6);
                o.x += o.vx * f.dt * Math.exp(-o.t * 3.4);
                o.y += o.vy * f.dt * Math.exp(-o.t * 2);
                c.save();
                c.globalAlpha = Math.min(1, o.t * 12) * (1 - k) ** 1.3 * 0.62;
                c.translate(o.x, o.y);
                c.rotate(Math.sin(o.turn) * 0.5 + o.spin * o.t);
                c.drawImage(o.look, -size / 2, -size / 2, size, size);
                c.restore();
                if (o.t < 0.28) { f.add(); f.glow(o.x, o.y, size * 0.5, '#ff8a2a', (1 - o.t / 0.28) * 0.4); f.normal(); }
            }
            if (gone) return;
            const long = high * (0.3 + 0.28 * clamp(go * 2)) * power * rnd(0.88, 1.08);
            f.add();
            f.glow(x, end + long * 0.25, high * 0.42 * power, '#ff7a1c', 0.5 * power);
            for (const k of [-1, 1]) fire(c, x + shake + k * ROCKET.side * high, end - high * 0.004, high * 0.026, long * 0.82);
            fire(c, x + shake, end - high * 0.004, high * 0.038, long);
            f.normal();
            c.drawImage(rocket, x + shake - high * ROCKET.wide / 2, high0, high * ROCKET.wide, high * 1.02);
            f.add();
            f.glow(x, end + high * 0.015, high * 0.13 * power, '#ffe2a0', 0.75 * power);
            f.normal();
        };
    });
})();
