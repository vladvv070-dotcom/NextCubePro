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

    start('rocket', 1.9, f => {
        const puffs = [], x = f.x + f.dw * 0.5 + f.dh * 0.55, floor = f.y + f.dh * 0.95, size = f.dh * 0.5;
        return () => {
            const { c } = f, go = Math.max(0, f.t - 0.35), y = floor - size * 0.9 - go * go * f.dh * (f.card ? 3.2 : 6.5), shake = go ? 0 : rnd(-0.012, 0.012) * f.dh;
            if (f.t < 1.2) for (let i = 0; i < 3; i++) puffs.push({ x: x + rnd(-0.08, 0.08) * f.dh, y: Math.min(floor, y + size * 0.95), vx: rnd(-1.4, 1.4) * f.dh * (go > 0.35 ? 0.25 : 1), vy: rnd(-0.1, 0.25) * f.dh, size: rnd(0.14, 0.3) * f.dh, t: 0, hot: rnd(0.12, 0.25) });
            for (const o of puffs) {
                o.t += f.dt;
                if (o.t > 1.1) continue;
                o.x += o.vx * f.dt * Math.exp(-o.t * 3);
                o.y += o.vy * f.dt;
                f.glow(o.x, o.y, o.size * (0.8 + o.t * 1.9), '#aab8cc', (1 - o.t / 1.1) * 0.42);
                if (o.t < o.hot) { f.add(); f.glow(o.x, o.y, o.size, '#ff8a1f', 1 - o.t / o.hot); f.normal(); }
            }
            c.save();
            c.translate(x + shake, y);
            c.scale(size, size);
            const flame = 0.75 + rnd(0.3); // fire
            for (const [wide, long, color] of [[0.26, 1.15, '#ff5a14'], [0.18, 0.85, '#ffb020'], [0.09, 0.5, '#fff6d0']]) {
                c.fillStyle = color;
                c.beginPath();
                c.moveTo(-wide, 0.72);
                c.quadraticCurveTo(-wide * 0.8, 0.72 + long * flame * 0.6, 0, 0.72 + long * flame);
                c.quadraticCurveTo(wide * 0.8, 0.72 + long * flame * 0.6, wide, 0.72);
                c.fill();
            }
            c.fillStyle = '#ef4444'; // fins
            for (const side of [-1, 1]) { c.beginPath(); c.moveTo(side * 0.26, 0.15); c.quadraticCurveTo(side * 0.68, 0.4, side * 0.6, 0.9); c.lineTo(side * 0.22, 0.66); c.fill(); }
            const metal = c.createLinearGradient(-0.35, 0, 0.35, 0);
            metal.addColorStop(0, '#94a3b8');
            metal.addColorStop(0.4, '#ffffff');
            metal.addColorStop(1, '#a8b6ca');
            c.fillStyle = metal;
            c.beginPath();
            c.moveTo(0, -1);
            c.bezierCurveTo(0.5, -0.5, 0.42, 0.3, 0.22, 0.75);
            c.lineTo(-0.22, 0.75);
            c.bezierCurveTo(-0.42, 0.3, -0.5, -0.5, 0, -1);
            c.fill();
            c.fillStyle = '#ef4444'; // the nose
            c.beginPath(); c.moveTo(0, -1); c.quadraticCurveTo(0.24, -0.75, 0.29, -0.52); c.quadraticCurveTo(0, -0.42, -0.29, -0.52); c.quadraticCurveTo(-0.24, -0.75, 0, -1); c.fill();
            c.fillStyle = '#334155';
            c.beginPath(); c.arc(0, -0.12, 0.17, 0, TAU); c.fill();
            c.fillStyle = '#5cc8ff';
            c.beginPath(); c.arc(0, -0.12, 0.12, 0, TAU); c.fill();
            c.restore();
        };
    });
})();
