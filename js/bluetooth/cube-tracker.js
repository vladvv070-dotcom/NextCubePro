/* ============================================================
   Next Cube Pro -- what a smart cube looks like now (beta)
   Keeps the colours of the cube and compares them with the scramble:
   how many moves are done, what to turn back after a mistake.
   Only calculation, no Bluetooth and no page here.
   ============================================================ */

class CubeTracker {
    // The order of the faces in reports of cubes and in ScrambleNet
    static REPORT = 'URFDLB';
    static NET = 'ULFRBD';

    constructor(size) {
        this.size = size;
        this.name = `${size}x${size}`;
        this.solved = this._solvedState();
        this.state = this.solved;
        this.steps = [];
        this.done = null;  // moves of the scramble already on the cube, null: another position
        this.extra = [];   // moves made since the cube left the scramble
        this.half = false; // the first half of a double turn
    }

    _solvedState() {
        return [...CubeTracker.NET].flatMap(face => Array(this.size ** 2).fill(face));
    }

    _turn(state, token) {
        return ScrambleNet.turned(this.name, state, token);
    }

    // The same cube held in another way is the same position
    _rotations() {
        const cache = CubeTracker.rotations ||= {};
        if (!cache[this.size]) {
            const places = this.solved.map((_, i) => i), found = new Map([[places.join(), places]]);
            for (const places of found.values()) {
                for (const token of ['x', 'y']) {
                    const next = this._turn(places, token);
                    if (!found.has(next.join())) found.set(next.join(), next);
                }
            }
            cache[this.size] = [...found.values()];
        }
        return cache[this.size];
    }

    _key(state) {
        let best = null;
        for (const places of this._rotations()) {
            const key = places.map(place => state[place]).join('');
            // Odd cubes have centres: only one way to hold them is right
            if (this.size % 2) {
                const centre = Math.floor(this.size ** 2 / 2);
                if ([...CubeTracker.NET].every((face, i) => key[i * this.size ** 2 + centre] === face)) return key;
            } else if (best === null || key < best) best = key;
        }
        return best ?? state.join('');
    }

    // A report of the cube itself: 54 or 24 letters, URFDLB
    setFacelets(text) {
        const part = this.size ** 2;
        if (text.length !== part * 6 || /[^URFDLB]/.test(text)) return false;
        const next = [...CubeTracker.NET].flatMap(face => {
            const start = CubeTracker.REPORT.indexOf(face) * part;
            return [...text.slice(start, start + part)];
        });
        // Most reports only repeat what is known, or a turn or two were lost on
        // the way. Then the list of moves to turn back must not be forgotten.
        const missed = this.steps.length ? this._missed(next) : null;
        missed?.forEach(token => this._remember(token));
        this.state = next;
        this._compare(!!missed);
        return true;
    }

    // The turns between the known position and the reported one: none, one or two
    _missed(next) {
        const goal = this._key(next);
        let list = [{ state: this.state, way: [] }];
        for (let count = 0; count <= 2; count++) {
            const found = list.find(({ state }) => this._key(state) === goal);
            if (found) return found.way;
            if (count === 2) return null;
            list = list.flatMap(({ state, way }) => [...CubeTracker.NET].flatMap(face => [face, `${face}'`, `${face}2`]
                .map(token => ({ state: this._turn(state, token), way: [...way, token] }))));
        }
    }

    reset() {
        this.state = this.solved;
        this._compare();
    }

    move(token) {
        const next = this._turn(this.state, token);
        if (!next) return;
        this.state = next;
        this._remember(token);
        this._compare(true);
    }

    get isSolved() {
        const part = this.size ** 2;
        return this.state.every((color, i) => color === this.state[i - i % part]);
    }

    // `scramble` null: nothing to compare with
    setScramble(scramble) {
        const tokens = scramble ? scramble.split(/\s+/).filter(Boolean) : [];
        let state = this.solved;
        this.steps = scramble ? [{ key: this._key(state), halves: [] }] : [];
        for (const token of tokens) {
            const before = this.steps[this.steps.length - 1];
            if (/2'?$/.test(token)) {
                const single = token.replace(/2'?$/, '');
                before.single = single;
                before.halves = [single, `${single}'`].map(turn => this._key(this._turn(state, turn)));
            }
            state = this._turn(state, token);
            if (!state) { this.steps = []; break; } // a move of another puzzle
            this.steps.push({ key: this._key(state), halves: [] });
        }
        this.done = null;
        this.extra = [];
        this._compare();
    }

    get length() { return Math.max(0, this.steps.length - 1); }
    get isScrambled() { return this.length > 0 && this.done === this.length; }

    // What brings the cube back to the scramble, all the moves; empty when nothing is wrong
    get fix() {
        if (this.half || this.done === null) return [];
        // The first half of a double turn was right: only what came after it is turned back
        const first = this.extra[0], halves = this.steps[this.done]?.single;
        const wrong = first && halves === first.face && first.turns !== 2 ? this.extra.slice(1) : this.extra;
        return [...wrong].reverse().map(({ face, turns }) => face + ['', "'", '2', ''][turns]);
    }

    // The second half of a double turn, when the first one is done
    get rest() {
        return this.half && this.extra.length ? this.extra[0].face + (this.extra[0].turns === 3 ? "'" : '') : null;
    }

    static OPPOSITE = { U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F' };

    // R R = R2, R R' = nothing
    _remember(token) {
        const match = /^([URFDLB])(2?)('?)$/.exec(token);
        if (!match) return;
        const turns = match[2] ? 2 : match[3] ? 3 : 1, face = match[1];
        // R L R = R2 L: opposite sides do not disturb each other
        let at = this.extra.length - 1;
        if (this.extra[at]?.face === CubeTracker.OPPOSITE[face]) at--;
        const same = this.extra[at];
        if (same?.face !== face) this.extra.push({ face, turns });
        else if ((same.turns + turns) % 4) same.turns = (same.turns + turns) % 4;
        else this.extra.splice(at, 1);
    }

    _compare(moved = false) {
        this.half = false;
        if (!this.steps.length) return;
        const key = this._key(this.state), from = this.done ?? 0;
        let found = -1;
        this.steps.forEach((step, i) => {
            if (step.key === key && (found < 0 || Math.abs(i - from) < Math.abs(found - from))) found = i;
        });
        if (found >= 0) {
            this.done = found;
            this.extra = [];
        } else if (this.done !== null && this.steps[this.done].halves.includes(key)) this.half = true;
        else if (!moved) { this.done = null; this.extra = []; } // a report that does not fit
    }
}
