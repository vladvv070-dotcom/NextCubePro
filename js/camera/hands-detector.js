/* ============================================================
   Next Cube Pro -- do both hands lie on the table?
   js/camera/hands-worker.js finds the hands: 21 points of each. Here is
   decided what they do. Hands on the table lie apart, at their places
   and with the fingers as they were shown once. Hands that solve hold the
   cube: close to each other. Only numbers here: no camera and no page.
   ============================================================ */

const HandsDetector = (() => {
    const PALM = [0, 5, 9, 13, 17], KNUCKLES = [5, 9, 13, 17], TIPS = [8, 12, 16, 20], OUTLINE = [0, 4, 5, 8, 12, 17, 20];
    const APART = 1.35;       // between the fingers of both hands, in hands: closer is a hold of the cube
    const DIFFERENT = 22;     // of 255: a point of the picture is another one

    const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const median = list => [...list].sort((a, b) => a - b)[list.length >> 1];
    const turn = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);

    // Lengths are in heights of the picture, so that a wide picture does not stretch them
    function describe(points, aspect) {
        if (!points) return null;
        const at = i => ({ x: points[i * 2] * aspect, y: points[i * 2 + 1] });
        const mean = list => list.reduce((sum, i) => ({ x: sum.x + at(i).x / list.length, y: sum.y + at(i).y / list.length }), { x: 0, y: 0 });
        const palm = mean(PALM), tips = mean(TIPS), knuckles = mean(KNUCKLES);
        let size = 0;
        for (const a of OUTLINE) for (const b of OUTLINE) size = Math.max(size, distance(at(a), at(b)));
        const all = Array.from({ length: 21 }, (_, i) => at(i)), xs = all.map(({ x }) => x / aspect), ys = all.map(({ y }) => y);
        return {
            ...palm, tips, size,
            turn: Math.atan2(tips.y - knuckles.y, tips.x - knuckles.x) * 180 / Math.PI,
            long: distance(tips, knuckles) / size, // short: the fingers point at the camera
            box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
        };
    }

    const gapOf = ([a, b]) => a && b ? distance(a.tips, b.tips) / ((a.size + b.size) / 2) : 0;

    // How the hands lie, from several pictures
    function learn(pictures) {
        const hands = [0, 1].map(z => {
            const own = pictures.map(hands => hands[z]), of = name => median(own.map(hand => hand[name]));
            return { x: of('x'), y: of('y'), size: of('size'), turn: own[own.length >> 1].turn, long: of('long') };
        });
        return { hands, gap: median(pictures.map(gapOf)) };
    }
    const isApart = hands => gapOf(hands) >= APART;

    // The part of the picture around the place of each hand
    function around({ hands }, aspect) {
        return hands.map(({ x, y, size }) => {
            const w = Math.min(1, size * 2.8 / aspect), h = Math.min(1, size * 2.8);
            return { w, h, x: Math.min(1 - w, Math.max(0, x / aspect - w / 2)), y: Math.min(1 - h, Math.max(0, y - h / 2)) };
        });
    }

    // Which hands lie as they were shown. After a solve they never lie exactly the same.
    function placed(model, hands) {
        if (hands[0] && hands[1] && gapOf(hands) < Math.max(APART, model.gap * 0.5)) return [false, false];
        return hands.map((hand, z) => {
            const rest = model.hands[z];
            if (!hand || hand.size < rest.size * 0.55 || hand.size > rest.size * 1.8) return false;
            if (Math.abs(hand.y - rest.y) > rest.size * 0.6 || Math.abs(hand.x - rest.x) > rest.size * 1.4) return false;
            return hand.long < 0.25 || rest.long < 0.25 || turn(hand.turn, rest.turn) < 65;
        });
    }

    // Which part of the place under a hand looks different in two small pictures
    function changed(a, b, [left, top, right, bottom]) {
        const { width, height } = a;
        const x0 = Math.max(0, Math.floor(left * width)), x1 = Math.min(width, Math.ceil(right * width));
        const y0 = Math.max(0, Math.floor(top * height)), y1 = Math.min(height, Math.ceil(bottom * height));
        const light = Math.min(1.4, Math.max(0.7, brightness(a) / brightness(b)));
        let different = 0, all = 0;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++, all++) if (Math.abs(a.grey[y * width + x] - b.grey[y * width + x] * light) > DIFFERENT) different++;
        return all ? different / all : 1;
    }
    // The camera changes it by itself
    function brightness(picture) {
        if (picture.mean) return picture.mean;
        let sum = 0;
        for (const value of picture.grey) sum += value;
        return picture.mean = Math.max(1, sum / picture.grey.length);
    }

    // From localStorage
    function unpack(saved) {
        const good = hand => ['x', 'y', 'size', 'turn', 'long'].every(name => Number.isFinite(hand?.[name])) && hand.size > 0;
        return saved && Array.isArray(saved.hands) && saved.hands.length === 2 && saved.hands.every(good) && saved.gap > 0 ? saved : null;
    }

    return { describe, learn, isApart, around, placed, changed, brightness, distance, unpack };
})();

/* ============================================================
   From hands to start and stop, like a real mat: both hands down and
   still -> hold; one of them leaves -> start; both came back and lie
   still -> stop. What happened is told by the hands, the exact moment by
   the pictures before: when did the place under the hand change?
   ============================================================ */

class HandsGate {
    static STILL_MS = 150;   // before the hold begins
    static LANDED_MS = 250;  // before a stop is certain
    static AWAY_MS = 250;    // after a stop the hands have to leave for so long
    static LOST_MS = 300;    // a hand may be missed for so long
    static FROZEN_MS = 600;  // without pictures for so long the start is not known

    constructor() { this.reset(); }

    reset() {
        this.frames = [];
        this.held = false;
        this.lying = [null, null];
        this.rest = null;           // the picture with the hands that lie
        this.left = [false, false]; // since the start
        this.mustLeave = true;
        this.awaySince = null;
        this.stillSince = null;     // both lie and do not move
        this.stillCount = 0;
        this.wasRunning = false;
        this.gone = null;
    }

    // frame: { t, hands: [2], placed: [2], grey, width, height }. Returns null or { type, at }.
    step(frame, { running, free }) {
        const { frames } = this, before = frames[frames.length - 1], { t, hands, placed } = frame;
        // Not found in a picture or two, but nothing has changed there: the hand still lies
        for (const z of [0, 1]) {
            const lying = this.lying[z];
            if (hands[z]) this.lying[z] = placed[z] ? { frame, hand: hands[z] } : null;
            else if (lying && t - lying.frame.t < HandsGate.LOST_MS && HandsDetector.changed(frame, lying.frame, lying.hand.box) < 0.15) {
                hands[z] = lying.hand;
                placed[z] = true;
            }
        }
        frames.push(frame);
        while (frames.length > 3 && t - frames[0].t > 2500) frames.shift();
        const both = placed[0] && placed[1];
        const still = both && before?.placed[0] && before.placed[1] && [0, 1].every(z =>
            HandsDetector.distance(hands[z], before.hands[z]) < hands[z].size * 0.25 && HandsDetector.changed(frame, before, hands[z].box) < 0.25);
        if (still) { this.stillSince ??= before.t; this.stillCount++; } else { this.stillSince = null; this.stillCount = 0; }

        if (running) {
            if (!this.wasRunning) { this.wasRunning = true; this.held = false; this.gone = null; this.left = [false, false]; }
            this.left = this.left.map((was, z) => was || !placed[z]);
            if (!still || this.left.includes(false) || this.stillCount < 2 || t - this.stillSince < HandsGate.LANDED_MS) return null;
            const at = this.landed();
            this.left = [false, false];
            this.mustLeave = true;
            this.rest = frame;
            return { type: 'stop', at };
        }
        if (this.wasRunning) { this.wasRunning = false; this.mustLeave = true; this.awaySince = null; }

        if (this.held) {
            if (!free) return this.cancel(t);
            const change = [0, 1].map(z => HandsDetector.changed(frame, this.rest, this.rest.hands[z].box));
            // A hand that got lost in the picture still lies there, if its place looks the same
            const away = [0, 1].map(z => {
                const off = !placed[z] || HandsDetector.distance(hands[z], this.rest.hands[z]) > hands[z].size * 0.25;
                return off && change[z] > 0.25 || change[z] > 0.6;
            });
            if (!away[0] && !away[1]) {
                this.gone = null;
                // The light changes slowly. The places stay: hands that creep away are noticed.
                if (still) this.rest = { ...frame, hands: this.rest.hands };
                return null;
            }
            if (!this.gone) {
                if (before && t - before.t > HandsGate.FROZEN_MS) return this.cancel(t);
                this.gone = frame; // one bad picture is not a start
                return null;
            }
            const at = this.lifted();
            this.held = false;
            this.gone = null;
            return { type: 'up', at };
        }

        if (this.mustLeave) {
            // Lost behind the cube is not gone: the place has to look different
            const gone = [0, 1].some(z => !placed[z] && (hands[z] || !this.rest || HandsDetector.changed(frame, this.rest, this.rest.hands[z].box) > 0.25));
            if (!gone) this.awaySince = null;
            else if (t - (this.awaySince ??= t) >= HandsGate.AWAY_MS) { this.mustLeave = false; this.awaySince = null; }
            return null;
        }
        if (!still || !free || t - this.stillSince < HandsGate.STILL_MS) return null;
        this.held = true;
        this.gone = null;
        this.rest = frame;
        return { type: 'down', at: t };
    }

    cancel(t) {
        this.held = false;
        this.gone = null;
        this.mustLeave = true;
        return { type: 'cancel', at: t };
    }

    // The first picture in which the place under a hand is another one
    lifted() {
        const { frames, rest, gone } = this;
        let i = frames.indexOf(gone), from = i - 1;
        while (from > 0 && gone.t - frames[from].t < 300) from--;
        while (i - 1 > from && [0, 1].some(z => HandsDetector.changed(frames[i - 1], frames[Math.max(0, from)], rest.hands[z].box) > 0.15)) i--;
        return (frames[i].t + frames[Math.max(0, i - 1)].t) / 2;
    }

    // Both lie now. Since when does the place under the later hand look like this?
    landed() {
        const { frames } = this, now = frames[frames.length - 1];
        const since = [0, 1].map(z => {
            let i = frames.length - 1;
            while (i > 0 && HandsDetector.changed(frames[i - 1], now, now.hands[z].box) < 0.3) i--;
            return i;
        });
        const i = Math.max(...since);
        return Math.min(this.stillSince, (frames[i].t + frames[Math.max(0, i - 1)].t) / 2);
    }
}
