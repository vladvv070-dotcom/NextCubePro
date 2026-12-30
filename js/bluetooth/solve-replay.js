/* ============================================================
   Next Cube Pro -- plays a solve again on a 3D cube
   Draws with the live cube (live-cube.js), so both look the same.
   ============================================================ */

class SolveReplay {
    static TURN_MS = 130;
    static START = -400; // a moment to look at the scramble before the first turn

    constructor(canvas, onChange) {
        this.canvas = canvas;
        this.onChange = onChange;
        this.speed = 1;
        this.view = { ...LiveCube.VIEW };
        LiveCube.dragging(canvas, () => this.view, view => { this.view = view; this.draw(); });
    }

    load(analysis) {
        this.pause();
        this.turns = analysis.turns;
        this.length = analysis.ms;
        this.view = { ...LiveCube.VIEW };
        // The cube is shown the way it was held: the cross at the bottom
        this.moves = analysis.turns.map(({ move }) => analysis.hold[move[0]] + move.slice(1));
        const turned = (state, token) => ScrambleNet.turned('3x3', state, token);
        const start = analysis.scramble.reduce(turned, [...'ULFRBD'].flatMap(face => Array(9).fill(face)));
        this.states = [analysis.from.map(i => start[i])];
        for (const move of this.moves) this.states.push(turned(this.states[this.states.length - 1], move));
        this.seek(SolveReplay.START);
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
        if (!this.turns) return;
        const done = this.done, next = this.turns[done];
        let part = 0;
        if (next && this.playing) {
            const gap = Math.max(1, next.ms - (done ? this.turns[done - 1].ms : SolveReplay.START));
            const long = Math.min(SolveReplay.TURN_MS, gap);
            part = Math.max(0, Math.min(0.999, (this.ms - next.ms + long) / long));
        }
        LiveCube.draw(this.canvas, { state: this.states[done], move: part ? this.moves[done] : null, part, pose: LiveCube.poseOf(this.view) });
    }
}
