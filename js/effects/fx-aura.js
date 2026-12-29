/* ============================================================
   Next Cube Pro -- auras: light around the digits while the timer rests
   ============================================================ */
(function () {
    const { add, TAU, clamp, smooth, rnd, pick, list } = TimerFx;
    const aura = (id, make) => add(id, { layer: 'box' }, make);

    // Light along the whole width of the digits
    const halo = (f, color, alpha, size = 1) => {
        f.c.save();
        f.c.translate(f.x, f.y);
        f.c.scale(1, (f.dh * 1.25) / (f.dw * 0.5 + f.dh * 0.9));
        f.glow(0, 0, (f.dw * 0.5 + f.dh * 0.9) * size, color, alpha);
        f.c.restore();
    };

    aura('soft-glow', f => () => {
        f.add();
        halo(f, '#4aa8ff', 0.8, 1.4);
        halo(f, '#9b7bff', 0.35 + 0.2 * Math.sin(f.t * 0.8), 0.95);
    });

    aura('breath', f => () => {
        const breath = 0.5 - 0.5 * Math.cos(f.t * TAU / 3.6);
        f.add();
        halo(f, '#2dd4bf', 0.25 + 0.65 * breath, 0.9 + 0.55 * breath);
        f.move({ scale: 1 + 0.045 * breath });
    });

    aura('waves', f => () => {
        f.add();
        halo(f, '#38bdf8', 0.35, 0.8);
        for (let i = 0; i < 4; i++) {
            const t = (f.t * 0.32 + i / 4) % 1;
            f.ring(f.x, f.y, f.dw * 0.42 + t * f.dh * 1.5, f.dh * 0.42 + t * f.dh * 0.95, f.dh * 0.016, '#5cc8ff', Math.sin(t * Math.PI) * (1 - t) * 1.3);
        }
    });

    aura('dust', f => {
        const motes = list(f.n(110), () => ({ x: rnd(-1, 1), y: rnd(-1, 1), size: rnd(0.025, 0.07), a: rnd(TAU), fast: rnd(0.2, 0.7), color: pick(['#ffe2ad', '#ffffff', '#ffd08a']) }));
        return () => {
            f.add();
            halo(f, '#d9a354', 0.6, 1.2);
            for (const o of motes) {
                const x = f.x + (o.x + Math.sin(f.t * o.fast * 0.5 + o.a) * 0.12) * (f.dw * 0.5 + f.dh * 0.9);
                const y = f.y + (((o.y - f.t * o.fast * 0.09) % 2 + 3) % 2 - 1) * f.dh * 1.1;
                const edge = 1 - Math.abs(y - f.y) / (f.dh * 1.1);
                f.spark(x, y, o.size * f.dh * 1.6, o.color, edge * (0.45 + 0.4 * Math.sin(f.t * o.fast * 4 + o.a)));
            }
        };
    });

    aura('fire-aura', f => {
        const embers = list(f.n(36), () => ({ x: rnd(-0.55, 0.55), late: rnd(1), fast: rnd(0.45, 0.9), sway: rnd(TAU) }));
        return () => {
            f.add();
            f.shader('fire', 1, 0.75);
            for (const o of embers) {
                const t = (f.t * o.fast + o.late) % 1;
                f.spark(f.x + o.x * f.dw + Math.sin(t * 6 + o.sway) * f.dh * 0.12, f.y + f.dh * (0.55 - t * 1.9), f.dh * 0.05 * (1 - t * 0.5), '#ff9a2e', Math.sin(t * Math.PI));
            }
        };
    });

    aura('ice-fog', f => {
        const flakes = list(f.n(18), () => ({ x: rnd(-1, 1), y: rnd(-0.9, 0.9), size: rnd(0.07, 0.15), late: rnd(TAU), fast: rnd(0.7, 1.5), turn: rnd(TAU) }));
        return () => {
            f.add();
            f.shader('ice', 1);
            const { c } = f;
            for (const o of flakes) {
                const alpha = Math.max(0, Math.sin(f.t * o.fast + o.late)), x = f.x + o.x * (f.dw * 0.5 + f.dh * 0.6), y = f.y + o.y * f.dh, size = o.size * f.dh;
                c.strokeStyle = f.light ? '#3b8fc9' : '#e0f5ff';
                c.lineWidth = Math.max(0.7, size * 0.09);
                c.globalAlpha = alpha * 0.9;
                c.beginPath();
                for (let i = 0; i < 6; i++) {
                    const a = o.turn + i * TAU / 6 + f.t * 0.15, px = Math.cos(a) * size, py = Math.sin(a) * size;
                    c.moveTo(x, y);
                    c.lineTo(x + px, y + py);
                    for (const side of [-0.7, 0.7]) { c.moveTo(x + px * 0.6, y + py * 0.6); c.lineTo(x + px * 0.6 + Math.cos(a + side) * size * 0.32, y + py * 0.6 + Math.sin(a + side) * size * 0.32); }
                }
                c.stroke();
                c.globalAlpha = 1;
            }
        };
    });

    aura('fireflies', f => {
        const flies = list(f.n(32), () => ({ a: rnd(TAU), b: rnd(TAU), fa: rnd(0.25, 0.6), fb: rnd(0.3, 0.75), rx: rnd(0.5, 1), ry: rnd(0.45, 1), blink: rnd(1, 2.4), color: pick(['#d9ff5a', '#a8ff60', '#ffe66b']) }));
        return () => {
            f.add();
            halo(f, '#3f7d2a', 0.45);
            for (const o of flies) {
                const at = t => [f.x + Math.sin(t * o.fa + o.a) * Math.cos(t * 0.13 + o.b) * o.rx * (f.dw * 0.5 + f.dh * 1.1), f.y + Math.sin(t * o.fb + o.b) * o.ry * f.dh * 1.05];
                const alpha = 0.18 + 0.82 * Math.max(0, Math.sin(f.t * o.blink + o.a)) ** 2;
                for (let i = 1; i < 5; i++) f.glow(...at(f.t - i * 0.09), f.dh * 0.07, o.color, alpha * 0.25 * (1 - i / 5));
                f.glow(...at(f.t), f.dh * 0.4, o.color, alpha * 0.5);
                f.spark(...at(f.t), f.dh * 0.12, o.color, alpha);
            }
        };
    });

    aura('orbits', f => {
        const ways = [['#38bdf8', 0, 1.35], ['#f472b6', 0.42, -1.05], ['#facc15', -0.42, 1.7]];
        return () => {
            const { c } = f, rx = f.dw * 0.5 + f.dh * 0.42, ry = f.dh * 0.72;
            f.add();
            halo(f, '#6366f1', 0.45);
            for (const [color, tilt, fast] of ways) {
                c.save();
                c.translate(f.x, f.y);
                c.rotate(tilt * f.dh / f.dw * 1.4);
                f.ring(0, 0, rx, ry, f.dh * 0.007, color, 0.3);
                for (let k = 0; k < 2; k++) for (let i = 16; i >= 0; i--) {
                    const a = f.t * fast + k * Math.PI + tilt * 5 - Math.sign(fast) * i * 0.055, part = 1 - i / 17;
                    f.glow(Math.cos(a) * rx, Math.sin(a) * ry, f.dh * (0.05 + 0.08 * part), color, part * part * 0.8, i === 0);
                }
                c.restore();
            }
        };
    });

    aura('black-hole', f => {
        const dust = list(f.n(50), () => ({ a: rnd(TAU), late: rnd(1), fast: rnd(0.12, 0.26) }));
        return () => {
            f.shader('hole', 1, 0.8);
            f.add();
            const size = f.dw * 0.3 + f.dh * 0.35;
            for (const o of dust) { // dust falls in
                const t = (f.t * o.fast + o.late) % 1, r = size * (2.7 - t * 1.9), a = o.a + t * 5;
                f.spark(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r * 0.36, f.dh * 0.035, '#ffd2a1', Math.sin(t * Math.PI) * 0.9);
            }
        };
    });

    aura('storm', f => {
        const arcs = list(7, () => ({ until: 0 }));
        return () => {
            const rx = f.dw * 0.5 + f.dh * 0.35, ry = f.dh * 0.66, flicker = 0.4 + 0.25 * Math.sin(f.t * 13) * Math.sin(f.t * 7.7);
            f.add();
            halo(f, '#4f46e5', flicker + 0.25, 1.1);
            for (const o of arcs) {
                if (f.t > o.until) { // a new arc somewhere else on the edge
                    const a = rnd(TAU);
                    Object.assign(o, { a, b: a + pick([-1, 1]) * rnd(0.5, 1.25), until: f.t + rnd(0.12, 0.5), rest: Math.random() < 0.25, out: rnd(0.95, 1.25) });
                }
                if (o.rest || (f.t * 30 | 0) % 7 === 0) continue;
                const point = (a, k) => [f.x + Math.cos(a) * rx * k, f.y + Math.sin(a) * ry * k];
                f.bolt(...point(o.a, o.out), ...point(o.b, 1), f.dh * 0.3, f.dh * 0.014, '#7c8cff', 0.95, 1);
                f.glow(...point(o.a, o.out), f.dh * 0.32, '#8ea2ff', 0.7, true);
                f.glow(...point(o.b, 1), f.dh * 0.32, '#8ea2ff', 0.7, true);
            }
        };
    });

    aura('aurora', f => {
        const stars = list(f.n(40), () => ({ x: rnd(-1, 1), y: rnd(-1, 1), a: rnd(TAU) }));
        return () => {
            f.add();
            f.shader('aurora', 1, 0.6);
            for (const o of stars) f.spark(f.x + o.x * (f.dw * 0.5 + f.dh), f.y + o.y * f.dh * 1.1, f.dh * 0.028, '#dff7ff', 0.35 + 0.35 * Math.sin(f.t * 1.6 + o.a));
        };
    });

    aura('galaxy', f => () => {
        f.add();
        f.shader('galaxy', 1, 0.9);
    });
})();
