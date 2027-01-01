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

    const direction = hands => {
        const sum = of => hands.reduce((all, hand) => all + of(hand.turn * Math.PI / 180), 0);
        return Math.atan2(sum(Math.sin), sum(Math.cos)) * 180 / Math.PI;
    };

    // How the hands lie, from several pictures
    function learn(pictures) {
        const hands = [0, 1].map(z => {
            const own = pictures.map(hands => hands[z]), of = name => median(own.map(hand => hand[name]));
            return { x: of('x'), y: of('y'), size: of('size'), turn: direction(own), long: of('long') };
        });
        return { hands, gap: median(pictures.map(gapOf)) };
    }
    // Two hands at the sides of a cube, not one of them and something like a hand
    const isPair = ([a, b]) => gapOf([a, b]) >= APART && Math.max(a.size, b.size) < 2.2 * Math.min(a.size, b.size) && turn(a.turn, b.turn) < 120;

    // The part of the picture around the place of each hand
    function around({ hands }, aspect) {
        return hands.map(({ x, y, size }) => {
            const w = Math.min(1, size * 2.8 / aspect), h = Math.min(1, size * 2.8);
            return { w, h, x: Math.min(1 - w, Math.max(0, x / aspect - w / 2)), y: Math.min(1 - h, Math.max(0, y - h / 2)) };
        });
    }

    // Which hands lie: 2 as they were shown, 1 roughly so (enough for a stop, if they lie
    // still for longer), 0 not at all. After a solve they never lie exactly the same.
    function placed(model, hands) {
        const both = hands[0] && hands[1], gap = both ? gapOf(hands) : 0;
        if (both && gap < APART) return [0, 0];
        return hands.map((hand, z) => {
            const rest = model.hands[z];
            if (!hand) return 0;
            const larger = hand.size / rest.size, lower = (hand.y - rest.y) / rest.size, aside = Math.abs(hand.x - rest.x) / rest.size;
            // Fingers that point at the camera have no clear direction
            const turned = hand.long < 0.25 || rest.long < 0.25 ? 0 : turn(hand.turn, rest.turn);
            if (larger > 0.65 && larger < 1.65 && Math.abs(lower) < 0.6 && aside < 1.4 && turned < 65 && (!both || gap > model.gap * 0.4)) return 2;
            // Nearer to the camera or to the side is fine, higher or turned is a hand in the air
            return both && larger > 0.4 && larger < 2.3 && lower > -0.45 && lower < 1.6 && aside < 2.4 && turned < 65 ? 1 : 0;
        });
    }

    // Is one hand as large next to the other one as it was shown? The hand that puts the
    // cube in its place is near the camera and looks several times larger: not a start yet.
    const SKEWED = 1.7;
    function even(model, [a, b]) {
        if (!a || !b) return false;
        const skew = a.size / b.size / (model.hands[0].size / model.hands[1].size);
        return skew < SKEWED && skew > 1 / SKEWED;
    }

    // Which hands are certainly somewhere else. Not found, or something too small: not known.
    const away = (model, hands, placed) => hands.map((hand, z) => !!hand && !placed[z] && hand.size > model.hands[z].size * 0.65);

    // People move a little from solve to solve, the camera too
    function follow(model, hands) {
        const part = 0.3, mix = (from, to) => from + (to - from) * part;
        model.hands = model.hands.map((rest, z) => {
            const { x, y, size, turn: now, long } = hands[z], by = ((now - rest.turn) % 360 + 540) % 360 - 180;
            return { x: mix(rest.x, x), y: mix(rest.y, y), size: mix(rest.size, size), turn: long < 0.25 ? rest.turn : rest.turn + by * part, long: mix(rest.long, long) };
        });
        model.gap = mix(model.gap, gapOf(hands));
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
    // Not the same picture once more: a real one always has some noise
    function isOther(a, b) {
        let sum = 0;
        for (let i = 0; i < a.grey.length; i++) sum += Math.abs(a.grey[i] - b.grey[i]);
        return sum > a.grey.length * 0.05;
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

    return { describe, learn, isPair, around, placed, even, away, follow, changed, isOther, brightness, distance, unpack };
})();

/* ============================================================
   From hands to start and stop, like a real mat: both hands down and
   still -> hold; one of them leaves -> start; both came back -> the digits
   stand at once, and a moment later it is a stop (or they go on). What happened is told by the hands, the exact moment by
   the pictures before: when did the place under the hand change?
   ============================================================ */

class HandsGate {
    static STILL_MS = 150;   // before the hold begins
    static LANDED_MS = 170;  // before a stop is certain: a hand may only fly over its place
    static HIDDEN_MS = 600;  // the same, if one of them got hidden by the cube
    static ROUGH_MS = 400;   // the same, if they lie only somewhere near
    static REPEAT_MS = 250;  // the same, if the camera repeats one picture
    static AWAY_MS = 150;    // after a stop a hand has to leave for so long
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
        this.wasRunning = false;
        this.gone = null;
        this.touched = null;        // when both came back, not certain yet
    }

    // frame: { t, hands: [2], placed: [2] (0, 1 or 2), away: [2], even, grey, width, height }. Returns null or { type, at }.
    step(frame, { running, free }) {
        const { frames } = this, before = frames[frames.length - 1], { t, hands, placed } = frame;
        // Not found in a picture or two, but nothing has changed there: the hand still lies
        for (const z of [0, 1]) {
            const lying = this.lying[z];
            if (hands[z]) this.lying[z] = placed[z] ? { frame, hand: hands[z], placed: placed[z] } : null;
            else if (lying && t - lying.frame.t < HandsGate.LOST_MS && HandsDetector.changed(frame, lying.frame, lying.hand.box) < 0.15) {
                hands[z] = lying.hand;
                placed[z] = lying.placed;
            }
        }
        frames.push(frame);
        while (frames.length > 3 && t - frames[0].t > 2500) frames.shift();
        const both = placed[0] && placed[1];
        const still = both && before?.placed[0] && before.placed[1] && [0, 1].every(z =>
            HandsDetector.distance(hands[z], before.hands[z]) < hands[z].size * 0.25 && HandsDetector.changed(frame, before, hands[z].box) < 0.25);
        if (still) this.stillSince ??= before.t;
        else this.stillSince = null;

        if (running) {
            if (!this.wasRunning) { this.wasRunning = true; this.held = false; this.gone = null; this.left = [false, false]; }
            this.left = this.left.map((was, z) => was || !placed[z]);
            if (!both || this.left.includes(false)) {
                if (this.touched === null) return null;
                // Seen on the table, now not seen anywhere
                if (Math.max(...placed) === 2 && !frame.away[0] && !frame.away[1] && !this.left.includes(false)) {
                    return t - this.touched > HandsGate.HIDDEN_MS ? this.stop(frame, this.touched) : null;
                }
                this.touched = null;
                return { type: 'on', at: t };
            }
            if (this.touched === null) return { type: 'touch', at: this.touched = (before ? before.t + t : 2 * t) / 2 };
            if (!this.landedFor()) return null;
            return this.stop(frame, Math.min(this.touched, this.landed()));
        }
        if (this.wasRunning) { this.wasRunning = false; this.touched = null; this.mustLeave = true; this.awaySince = null; }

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
            // One hand that moved is enough: the cube is put in its place, and both lie down again.
            // Lost behind the cube is not gone: the place has to look different.
            if (!this.rest && both) this.rest = frame;
            const gone = !this.rest || [0, 1].some(z => placed[z] || frame.away[z]
                ? HandsDetector.distance(hands[z], this.rest.hands[z]) > hands[z].size * 0.4
                : HandsDetector.changed(frame, this.rest, this.rest.hands[z].box) > 0.25);
            if (!gone) this.awaySince = null;
            else if (t - (this.awaySince ??= t) >= HandsGate.AWAY_MS) { this.mustLeave = false; this.awaySince = null; }
            return null;
        }
        if (!still || !free || !frame.even || placed[0] + placed[1] < 4 || t - this.stillSince < HandsGate.STILL_MS) return null;
        this.held = true;
        this.gone = null;
        this.rest = frame;
        return { type: 'down', at: t };
    }

    stop(frame, at) {
        this.touched = null;
        this.left = [false, false];
        this.mustLeave = true;
        // A hidden hand lies where it was seen last
        this.rest = { ...frame, hands: frame.hands.map((hand, z) => hand || this.frames.findLast(({ placed }) => placed[z]).hands[z]) };
        return { type: 'stop', at };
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

    // Do both lie in all the last pictures, without going on?
    landedFor() {
        const { frames } = this, now = frames[frames.length - 1];
        let fresh = false, rough = now.placed[0] + now.placed[1] < 4;
        for (let i = frames.length - 2; i >= 0; i--) {
            const was = frames[i], time = now.t - was.t;
            rough ||= was.placed[0] + was.placed[1] < 4;
            if (!was.placed[0] || !was.placed[1]) return false;
            fresh ||= HandsDetector.isOther(was, now);
            if (time < (rough ? HandsGate.ROUGH_MS : fresh ? HandsGate.LANDED_MS : HandsGate.REPEAT_MS)) continue;
            return [0, 1].every(z => HandsDetector.distance(now.hands[z], was.hands[z]) < now.hands[z].size * 0.25);
        }
        return false;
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
        return (frames[i].t + frames[Math.max(0, i - 1)].t) / 2;
    }
}
