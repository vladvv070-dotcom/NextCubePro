/* ============================================================
   Next Cube Pro -- plays a solve again on a small cube
   Draws with the cube of the effects (js/effects/fx-cube.js).
   ============================================================ */

class SolveReplay {
    // The faces in the space of FxCube: right, down, to the eyes
    static AXIS = { R: [1, 0, 0], L: [-1, 0, 0], U: [0, -1, 0], D: [0, 1, 0], F: [0, 0, 1], B: [0, 0, -1] };
    static TURN_MS = 130;
    static START = -400; // a moment to look at the scramble before the first turn

    constructor(canvas, onChange) {
        this.canvas = canvas;
        this.onChange = onChange;
        this.speed = 1;
        this.view = { x: -0.5, y: 0.62 };
        this._drag();
    }

    load(analysis) {
        this.pause();
        this.turns = analysis.turns;
        this.scramble = analysis.scramble;
        this.length = analysis.ms;
        // The cube is shown the way it was held: the cross at the bottom
        const seen = face => SolveReplay.AXIS[analysis.hold[face]];
        const [right, down, front] = [seen('R'), seen('D'), seen('F')];
        this.frame = [0, 1, 2].flatMap(i => [right[i], down[i], front[i]]);
        this.cube = null;
        this.seek(SolveReplay.START);
    }

    static move(token) {
        const axis = SolveReplay.AXIS[token[0]], index = axis.findIndex(Boolean);
        return { axis: index, layer: axis[index], way: axis[index] * (token.endsWith("'") ? -1 : 1) };
    }

    // Brings the cube to the position after `count` turns
    _place(count) {
        if (!this.cube || this.count > count) {
            this.cube = new FxCube.Cube(0);
            for (const token of this.scramble) {
                const move = SolveReplay.move(token.replace('2', ''));
                for (let i = 0; i < (token.includes('2') ? 2 : 1); i++) this.cube.rotate(move);
            }
            this.count = 0;
        }
        while (this.count < count) this.cube.rotate(SolveReplay.move(this.turns[this.count++].move));
    }

    seek(ms) {
        this.ms = Math.max(SolveReplay.START, Math.min(this.length, ms));
        this.draw();
        this.onChange?.(this);
    }

    // The next or the previous turn, whole
    step(way) {
        this.pause();
        const { done, turns } = this;
        this.seek(way > 0 ? turns[Math.min(done, turns.length - 1)].ms : done > 1 ? turns[done - 2].ms : SolveReplay.START);
    }

    // Turns that are finished at this moment
    get done() {
        let count = 0;
        while (count < this.turns.length && this.turns[count].ms <= this.ms) count++;
        return count;
    }

    play() {
        if (this.playing) return;
        if (this.ms >= this.length) this.ms = SolveReplay.START;
        this.playing = true;
        let last = performance.now();
        const frame = now => {
            if (!this.playing) return;
            this.ms = Math.min(this.length, this.ms + Math.max(0, now - last) * this.speed);
            last = now;
            if (this.ms >= this.length) this.playing = false;
            this.draw();
            this.onChange?.(this);
            if (this.playing) this.request = requestAnimationFrame(frame);
        };
        this.request = requestAnimationFrame(frame);
        this.onChange?.(this);
    }

    pause() {
        this.playing = false;
        cancelAnimationFrame(this.request);
    }

    draw() {
        const box = this.canvas.clientWidth, dpr = Math.min(3, window.devicePixelRatio || 1), size = Math.round(box * dpr);
        if (!size || !this.turns) return;
        if (this.canvas.width !== size) this.canvas.width = this.canvas.height = size;
        const done = this.done, next = this.turns[done], c = this.canvas.getContext('2d');
        this._place(done);
        let part = 0;
        if (next && this.playing) {
            const gap = Math.max(1, next.ms - (done ? this.turns[done - 1].ms : SolveReplay.START));
            const long = Math.min(SolveReplay.TURN_MS, gap);
            part = Math.max(0, Math.min(0.999, (this.ms - next.ms + long) / long));
        }
        this.cube.moves = part ? [SolveReplay.move(next.move)] : [];
        this.cube.made = 0;
        c.clearRect(0, 0, size, size);
        const { x, y } = this.view, pose = FxCube.pose(x, y, 0), f = this.frame;
        const m = [0, 3, 6].flatMap(r => [0, 1, 2].map(col => pose[r] * f[col] + pose[r + 1] * f[col + 3] + pose[r + 2] * f[col + 6]));
        this.cube.draw(c, size / 2, size / 2, size * 0.58, m, part);
    }

    // The cube can be looked at from all sides
    _drag() {
        let from = null;
        this.canvas.addEventListener('pointerdown', event => {
            from = { x: event.clientX, y: event.clientY, view: { ...this.view } };
            this.canvas.setPointerCapture(event.pointerId);
        });
        this.canvas.addEventListener('pointermove', event => {
            if (!from) return;
            this.view = {
                x: Math.max(-1.5, Math.min(1.5, from.view.x - (event.clientY - from.y) * 0.01)),
                y: from.view.y + (event.clientX - from.x) * 0.01
            };
            this.draw();
        });
        for (const name of ['pointerup', 'pointercancel']) this.canvas.addEventListener(name, () => { from = null; });
    }
}
