/* ============================================================
   Next Cube Pro -- algorithm trainer: the case as a cube
   Turns that put a case on a cube, and a smart cube in the trainer.
   The case lives on the screen only: the turns of the real cube are
   made on it, so nothing has to be set up between two cases.
   ============================================================ */

const AlgsCube = (() => {
    const FACES = 'ULFRBD';
    const SOLVED = [...FACES].flatMap(face => Array(9).fill(face));
    // Where a face of the hand is after the whole cube was turned
    const SPIN = {
        x: { U: 'F', F: 'D', D: 'B', B: 'U', L: 'L', R: 'R' },
        y: { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D' },
        z: { U: 'L', L: 'D', D: 'R', R: 'U', F: 'F', B: 'B' }
    };
    // r is L and a turn of the whole cube; M is R L' and a turn of the whole cube
    const WIDE = { r: ['L', 'x', 1], l: ['R', 'x', -1], u: ['D', 'y', 1], d: ['U', 'y', -1], f: ['B', 'z', 1], b: ['F', 'z', -1] };
    const SLICE = { M: ['R', 'L', 'x', -1], E: ['U', 'D', 'y', -1], S: ['B', 'F', 'z', 1] };

    const straight = () => Object.fromEntries([...FACES].map(face => [face, face]));
    const spin = (hold, axis) => Object.fromEntries([...FACES].map(face => [face, hold[SPIN[axis][face]]]));

    // The same algorithm as quarter turns of a cube that is never turned as a whole
    function faceTurns(alg) {
        let hold = straight();
        const turns = [];
        const turn = (face, amount) => {
            amount = (amount + 4) % 4;
            for (let i = 0; i < (amount === 3 ? 1 : amount); i++) turns.push(hold[face] + (amount === 3 ? "'" : ''));
        };
        const whole = (axis, amount) => { for (let i = 0; i < (amount + 4) % 4; i++) hold = spin(hold, axis); };
        for (const [, letter, w, twice, back] of alg.matchAll(/([URFDLBurfdlbMESxyz])(w?)(2?)('?)/g)) {
            const amount = (twice ? 2 : 1) * (back ? -1 : 1), key = w ? letter.toLowerCase() : letter;
            if (SPIN[key]) whole(key, amount);
            else if (WIDE[key]) { const [face, axis, way] = WIDE[key]; turn(face, amount); whole(axis, way * amount); }
            else if (SLICE[key]) { const [a, b, axis, way] = SLICE[key]; turn(a, amount); turn(b, -amount); whole(axis, way * amount); }
            else turn(key, amount);
        }
        return turns;
    }

    const inverse = turns => [...turns].reverse().map(turn => turn.endsWith("'") ? turn[0] : `${turn}'`);
    const apply = (state, turn) => ScrambleNet.turned('3x3', state, turn);

    // R R = R2, R R' = nothing
    function shorten(turns) {
        const list = [];
        for (const turn of turns) {
            const amount = turn.endsWith("'") ? 3 : 1, last = list[list.length - 1];
            if (last?.face !== turn[0]) list.push({ face: turn[0], amount });
            else if (!(last.amount = (last.amount + amount) % 4)) list.pop();
        }
        return list.map(({ face, amount }) => face + ['', '', '2', "'"][amount]).join(' ');
    }

    const setup = entry => shorten(inverse(faceTurns(entry.alg)));
    const caseState = entry => inverse(faceTurns(entry.alg)).reduce(apply, SOLVED);

    // ── Is the case done? ──

    const kindOf = entry => /^(OLL|F2L)/.exec(entry.id)?.[1] || 'exact';
    // OLL and F2L are over with any algorithm; the rest has to be solved whole
    const anyAlgorithm = entry => kindOf(entry) !== 'exact' || PLL.includes(entry);

    const upper = i => i < 9 || (i >= 9 && i < 45 && (i - 9) % 9 < 3); // the last layer
    const lowerDone = state => state.every((color, i) => upper(i) || color === SOLVED[i]);
    function isDone(state, kind) {
        if (!lowerDone(state)) return false;
        if (kind === 'F2L') return true;
        if (!state.slice(0, 9).every(color => color === 'U')) return false;
        if (kind === 'OLL') return true;
        for (let i = 0; i < 4; i++) {
            if (state.every((color, place) => color === SOLVED[place])) return true;
            state = apply(state, 'U');
        }
        return false;
    }

    // Nobody knows how the cube is held, so all 24 ways are followed at once
    function follow(entry) {
        const holds = new Map(), queue = [straight()], start = caseState(entry), kind = kindOf(entry);
        for (const hold of queue) {
            const key = Object.values(hold).join('');
            if (holds.has(key)) continue;
            holds.set(key, hold);
            queue.push(spin(hold, 'x'), spin(hold, 'y'));
        }
        const cubes = [...holds.values()].map(hold => ({ hold, state: start }));
        return {
            // true when the case is done
            turn(move) {
                for (const cube of cubes) cube.state = apply(cube.state, cube.hold[move[0]] + move.slice(1));
                return cubes.some(({ state }) => isDone(state, kind));
            }
        };
    }

    return { faceTurns, setup, caseState, isDone, kindOf, anyAlgorithm, follow };
})();
window.AlgsCube = AlgsCube;
