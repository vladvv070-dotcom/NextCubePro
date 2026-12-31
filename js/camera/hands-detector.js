/* ============================================================
   Next Cube Pro -- are there hands in the two frames?
   No neural network. During the calibration the colours of the empty
   table and of the hands are learned; later every picture is compared
   with both. Only numbers here: no camera and no page.
   ============================================================ */

const HandsDetector = (() => {
    const GRID = 8;                      // a frame is looked at as 8x8 cells
    const BACK_X = 16, BACK_Y = 12;      // everything outside the frames, coarser
    const PALM_MIN = 0.12;               // a hand has to fill this part of its frame

    const dist = (a, i, b, j) => Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1], a[i + 2] - b[j + 2]);
    const median = list => list.sort((a, b) => a - b)[list.length >> 1];

    // Mean colour of every cell of a rectangle given in parts of the picture
    function cells({ data, width, height }, { x, y, w, h }, nx, ny, out = new Float32Array(nx * ny * 3)) {
        for (let cy = 0, o = 0; cy < ny; cy++) {
            const y0 = Math.floor((y + h * cy / ny) * height), y1 = Math.max(y0 + 1, Math.floor((y + h * (cy + 1) / ny) * height));
            for (let cx = 0; cx < nx; cx++, o += 3) {
                const x0 = Math.floor((x + w * cx / nx) * width), x1 = Math.max(x0 + 1, Math.floor((x + w * (cx + 1) / nx) * width));
                let r = 0, g = 0, b = 0, n = 0;
                for (let py = y0; py < y1 && py < height; py++) {
                    for (let px = x0, i = (py * width + x0) * 4; px < x1 && px < width; px++, i += 4) {
                        r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
                    }
                }
                if (n) { out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; }
            }
        }
        return out;
    }

    // What is kept of one picture. closer: the frames cut out larger, for hands
    // that are far from the camera
    const WHOLE = { x: 0, y: 0, w: 1, h: 1 };
    const sample = (picture, zones, closer) => ({
        zones: zones.map((zone, z) => closer ? cells(closer[z], WHOLE, GRID, GRID) : cells(picture, zone, GRID, GRID)),
        back: cells(picture, WHOLE, BACK_X, BACK_Y)
    });

    function mean(samples) {
        const average = lists => lists[0].map((_, i) => lists.reduce((sum, list) => sum + list[i], 0) / lists.length);
        return { zones: samples[0].zones.map((_, z) => average(samples.map(s => s.zones[z]))), back: average(samples.map(s => s.back)) };
    }

    // How much a frame changed between two pictures. With hits (cells with a
    // hand) only there: the person behind the hands may move.
    function motion(a, b, hitsA, hitsB) {
        let sum = 0, count = 0;
        for (let i = 0; i < a.length; i += 3) if (!hitsA || hitsA[i / 3] || hitsB[i / 3]) { sum += dist(a, i, b, i); count++; }
        return count ? sum / count : 0;
    }

    // The cells of the background that no frame touches
    function backCells(zones) {
        const list = [];
        for (let y = 0; y < BACK_Y; y++) {
            for (let x = 0; x < BACK_X; x++) {
                const inside = zones.some(z => (x + 1) / BACK_X > z.x && x / BACK_X < z.x + z.w && (y + 1) / BACK_Y > z.y && y / BACK_Y < z.y + z.h);
                if (!inside) list.push((y * BACK_X + x) * 3);
            }
        }
        return list;
    }

    // Hands make the camera change its brightness and tint: told by the background
    function tint(model, back) {
        return [0, 1, 2].map(channel => {
            const ratios = [];
            for (const i of model.outside) if (model.back[i + channel] > 20) ratios.push(back[i + channel] / model.back[i + channel]);
            return ratios.length < 12 ? 1 : Math.min(1.7, Math.max(0.6, median(ratios)));
        });
    }

    // Darker but of the same colour as the table
    function isShadow(cell, table, i) {
        const own = cell[0] * table[i] + cell[1] * table[i + 1] + cell[2] * table[i + 2];
        const k = own / (table[i] ** 2 + table[i + 1] ** 2 + table[i + 2] ** 2 + 1);
        return k > 0.45 && k < 1 && Math.hypot(cell[0] - k * table[i], cell[1] - k * table[i + 1], cell[2] - k * table[i + 2]) < 14;
    }

    // The part of a frame that is covered; with a palette only by what looks like a hand
    function covered(model, zone, now, gain) {
        const table = model.empty[zone], { palette } = model, cell = [0, 0, 0];
        const hits = new Uint8Array(now.length / 3);
        let hit = 0, changed = 0, shadows = 0;
        for (let i = 0; i < now.length; i += 3) {
            for (let c = 0; c < 3; c++) cell[c] = now[i + c] / gain[c];
            const away = dist(cell, 0, table, i);
            if (away <= model.noise) continue;
            changed++;
            const shadow = isShadow(cell, table, i);
            if (shadow) shadows++;
            if (!palette) continue;
            if (shadow && model.shadows) continue;
            let near = Infinity;
            for (let p = 0; p < palette.length; p += 3) near = Math.min(near, dist(cell, 0, palette, p));
            if (near < away && near < 70) { hits[i / 3] = 1; hit++; }
        }
        const all = now.length / 3;
        return { hits, hit: hit / all, changed: changed / all, shadows: shadows / all };
    }

    // ── Calibration ──

    // The empty table, from several pictures
    function learnEmpty(samples, zones) {
        const middle = mean(samples);
        let noise = 0, tremble = 0;
        samples.forEach((one, i) => one.zones.forEach((cellsNow, z) => {
            noise = Math.max(noise, motion(cellsNow, middle.zones[z]));
            if (i) tremble = Math.max(tremble, motion(cellsNow, samples[i - 1].zones[z]));
        }));
        return { empty: middle.zones, back: middle.back, outside: backCells(zones), noise: Math.min(40, Math.max(16, noise * 5)),
            still: Math.min(9, Math.max(2.2, tremble * 1.7)), palette: null, shadows: true };
    }

    // How much of each frame differs from the empty table
    const changes = (model, now) => {
        const gain = tint(model, now.back);
        return now.zones.map((cellsNow, z) => covered(model, z, cellsNow, gain).changed);
    };

    // The hands: their colours and how much of a frame they fill
    function learnHands(model, samples) {
        const now = mean(samples), gain = tint(model, now.back), palette = [];
        const seen = now.zones.map((cellsNow, z) => covered(model, z, cellsNow, gain));
        // On a wooden table, or in a picture without colours, a hand is like a
        // shadow; then shadows can not be told apart
        const shadows = seen.reduce((sum, s) => sum + s.shadows, 0) < 0.4 * seen.reduce((sum, s) => sum + s.changed, 0);
        now.zones.forEach((cellsNow, z) => {
            const cell = [0, 0, 0];
            for (let i = 0; i < cellsNow.length; i += 3) {
                for (let c = 0; c < 3; c++) cell[c] = cellsNow[i + c] / gain[c];
                if (dist(cell, 0, model.empty[z], i) > model.noise && !(shadows && isShadow(cell, model.empty[z], i))) palette.push(...cell);
            }
        });
        const ready = { ...model, palette, shadows };
        const hands = now.zones.map((cellsNow, z) => covered(ready, z, cellsNow, gain));
        ready.full = hands.map(({ hit }) => palette.length ? hit : 0);
        ready.hand = hands.map(({ hits }) => Array.from(hits));
        ready.near = ready.hand.map(around);
        return ready;
    }

    // The place of the hand and one cell around it: it never lies exactly the same
    const around = hand => hand.map((_, i) => {
        const x = i % GRID, y = (i - x) / GRID;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (x + dx >= 0 && x + dx < GRID && y + dy >= 0 && y + dy < GRID && hand[(y + dy) * GRID + x + dx]) return 1;
        }
        return 0;
    });

    const isGood = model => model.full.every(part => part >= PALM_MIN);

    // ── Afterwards ──

    // sensitivity 1..5: the more, the less of a hand is enough.
    // before: the answer about the picture before this one.
    function look(model, now, sensitivity, before) {
        const gain = tint(model, now.back), need = 0.825 - 0.075 * sensitivity;
        const hits = now.zones.map((cellsNow, z) => covered(model, z, cellsNow, gain).hits);
        // An arm that only crosses the frame lies elsewhere than the hand did
        const score = hits.map((list, z) => list.reduce((sum, hit, i) => sum + (hit ? model.near[z][i] ? 1 : -0.6 : 0), 0) / (GRID * GRID) / model.full[z]);
        // Two levels, so that a hand on the edge does not blink
        const on = score.map((value, z) => value >= (before?.on[z] ? need * 0.6 : need));
        let strange = 0;
        for (const i of model.outside) {
            const cell = [0, 1, 2].map(c => now.back[i + c] / gain[c]);
            if (dist(cell, 0, model.back, i) > 30) strange++;
        }
        return { on, score, hits, gain, strange: model.outside.length ? strange / model.outside.length : 0 };
    }

    // Which hands have left the place where they lay ("rest": the frames then).
    // A lifted hand may still be inside of its frame.
    const moved = (model, now, rest, seen) => now.zones.map((cellsNow, z) =>
        motion(cellsNow.map((value, i) => value / seen.gain[i % 3]), rest.zones[z].map((value, i) => value / rest.gain[i % 3]), seen.hits[z], rest.hits[z]) > Math.max(24, model.still * 6));

    // Do the hands lie still since the picture before?
    const still = (model, now, before, seen, seenBefore) => now.zones.map((cellsNow, z) =>
        !!before && !!seenBefore && motion(cellsNow, before.zones[z], seen.hits[z], seenBefore.hits[z]) < model.still * 1.4);

    // The light of the day changes slowly: an empty frame is learned a little again
    function follow(model, now, gain) {
        now.zones.forEach((cellsNow, z) => {
            const table = model.empty[z];
            for (let i = 0; i < table.length; i += 3) {
                const cell = [0, 1, 2].map(c => cellsNow[i + c] / gain[c]);
                if (dist(cell, 0, table, i) < model.noise) for (let c = 0; c < 3; c++) table[i + c] += (cell[c] - table[i + c]) * 0.02;
            }
        });
    }

    // Small enough for localStorage: colours of the cells, not a picture
    const pack = model => {
        const round = list => Array.from(list, Math.round);
        return { empty: model.empty.map(round), back: round(model.back), palette: round(model.palette), full: model.full, hand: model.hand, noise: model.noise, still: model.still, shadows: model.shadows };
    };
    function unpack(saved, zones) {
        const numbers = (list, length) => Array.isArray(list) && (!length || list.length === length) && list.every(Number.isFinite);
        if (!saved || !Array.isArray(saved.empty) || saved.empty.length !== 2 || !saved.empty.every(list => numbers(list, GRID * GRID * 3))
            || !numbers(saved.back, BACK_X * BACK_Y * 3) || !numbers(saved.palette) || !saved.palette.length || !numbers(saved.full, 2)
            || !Array.isArray(saved.hand) || saved.hand.length !== 2 || !saved.hand.every(list => numbers(list, GRID * GRID)) || !(saved.noise > 0) || !(saved.still > 0)) return null;
        return { ...saved, empty: saved.empty.map(list => Float32Array.from(list)), near: saved.hand.map(around), outside: backCells(zones) };
    }

    return { sample, motion, learnEmpty, changes, learnHands, isGood, look, moved, still, follow, pack, unpack };
})();

/* ============================================================
   From "hands are here" to start and stop, like a real mat:
   both hands down and still -> hold; one of them leaves -> start;
   both came back and lie still -> stop. The moment is taken from the
   pictures before, not from when it became certain.
   ============================================================ */

class HandsGate {
    static STILL_MS = 150;   // before the hold begins
    static LANDED_MS = 200;  // before a stop is certain
    static CLOSE_MS = 700;   // the same if the hands never left the frames
    static FROZEN_MS = 300;  // without pictures for so long the start is not known
    static BACK_MS = 400;    // how far back the start is looked for

    constructor() { this.reset(); }

    reset() {
        this.frames = [];
        this.held = false;
        this.armed = [0, 0];     // since the start each hand has moved (1) or left its frame (2)
        this.mustLeave = true;   // both hands have to leave before a new hold
        this.wasRunning = false;
        this.gone = null;
    }

    // frame: { t, on: [2], still: [2], moved: [2] }. Returns null or { type, at }.
    step(frame, { running, free }) {
        const { frames } = this, { t, on, still, moved = [false, false] } = frame;
        frames.push(frame);
        while (frames.length > 3 && t - frames[0].t > 2000) frames.shift();
        const both = on[0] && on[1], away = !on[0] && !on[1];

        if (running) {
            if (!this.wasRunning) { this.wasRunning = true; this.armed = [0, 0]; this.held = false; }
            this.armed = this.armed.map((was, z) => Math.max(was, !on[z] ? 2 : moved[z] ? 1 : 0));
            if (!both || this.armed.includes(0)) return null;
            const at = this.landed();
            if (at === null || t - at < (this.armed.includes(1) ? HandsGate.CLOSE_MS : HandsGate.LANDED_MS)) return null;
            this.armed = [0, 0];
            this.mustLeave = true;
            return { type: 'stop', at };
        }
        if (this.wasRunning) { this.wasRunning = false; this.mustLeave = true; }

        if (this.held) {
            const before = frames[frames.length - 2];
            const lie = both && !moved[0] && !moved[1];
            // Lifted while the camera gave no pictures
            if (!free || (!lie && !this.gone && before && t - before.t > HandsGate.FROZEN_MS)) { this.held = false; this.mustLeave = true; return { type: 'cancel', at: t }; }
            if (lie) { this.gone = null; return null; }
            // One bad picture is not a start
            this.gone ??= t;
            if (this.gone === t) return null;
            const at = this.left(this.gone);
            this.held = false;
            this.gone = null;
            return { type: 'up', at };
        }
        if (this.mustLeave) { if (away) this.mustLeave = false; return null; }
        if (!both || !free || !still[0] || !still[1]) return null;
        const at = this.landed();
        if (at === null || t - at < HandsGate.STILL_MS) return null;
        this.held = true;
        this.gone = null;
        return { type: 'down', at: t };
    }

    // Both lie still now: when did the last of them stop moving?
    landed() {
        const { frames } = this;
        let i = frames.length - 1;
        const quiet = frame => frame.on[0] && frame.on[1] && frame.still[0] && frame.still[1];
        if (!quiet(frames[i])) return null;
        while (i > 0 && quiet(frames[i - 1])) i--;
        // "still" compares with the picture before, so the hands were there already
        const there = Math.max(0, i - 1), before = Math.max(0, i - 2);
        return (frames[there].t + frames[before].t) / 2;
    }

    // Since the picture "gone" a hand is missing or lies elsewhere: when did it begin to move?
    left(gone) {
        const { frames } = this;
        let i = frames.findIndex(frame => frame.t === gone);
        const which = [0, 1].filter(z => !frames[i].on[z] || frames[i].moved?.[z]);
        const moves = frame => which.some(z => !frame.still[z]);
        while (i > 1 && moves(frames[i - 1]) && gone - frames[i - 1].t < HandsGate.BACK_MS) i--;
        return (frames[i].t + frames[Math.max(0, i - 1)].t) / 2;
    }
}
