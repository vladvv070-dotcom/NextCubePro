/* ============================================================
   Next Cube Pro -- a solve with a smart cube, stage by stage
   Only calculation. Every turn of the cube is kept with its time in
   solve.turns, a short text: "U0R'cU2b" = U at 0.00, R' 0.12 s later,
   U 0.83 s after that (hundredths of a second, base 36).
   From the scramble and the turns come the stages: CFOP (cross, four
   pairs, OLL, PLL) or Roux (two blocks, CMLL, LSE).
   ============================================================ */

const SolveAnalysis = (() => {
    const FACES = 'ULFRBD';                 // the order of ScrambleNet
    const OPPOSITE = { U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F' };
    const SOLVED = [...FACES].flatMap(face => Array(9).fill(face));

    // ── The text with the turns ──

    // turns: [{ move: 'R' | "R'" | 'R2', ms }]
    function pack(turns) {
        let last = 0;
        return turns.flatMap(({ move, ms }) => {
            const at = Math.max(last, Math.floor(ms / 10 + 1e-6)), gap = at - last;
            last = at;
            const face = move[0], back = move.includes("'") && !move.includes('2') ? "'" : '';
            return [`${face}${back}${gap.toString(36)}`, ...(move.includes('2') ? [`${face}0`] : [])];
        }).join('');
    }

    function unpack(text) {
        if (typeof text !== 'string' || !/^(?:[URFDLB]'?[0-9a-z]+)+$/.test(text)) return null;
        let at = 0;
        return [...text.matchAll(/([URFDLB])('?)([0-9a-z]+)/g)].map(([, face, back, gap]) => ({ move: face + back, ms: (at += parseInt(gap, 36)) * 10 }));
    }

    // csTimer keeps "R@0 U'@120 …" as the fifth field of a solve
    const toCstimer = text => (unpack(text) || []).map(({ move, ms }) => `${move}@${ms}`).join(' ');

    function fromCstimer(text) {
        const parts = typeof text === 'string' ? text.trim().split(/\s+/).map(part => /^([URFDLB](?:2|')?)@(\d+)$/.exec(part)) : [];
        return parts.length && parts.every(Boolean) ? pack(parts.map(([, move, ms]) => ({ move, ms: Number(ms) }))) : '';
    }

    // ── Positions ──

    // Where every sticker comes from after a move, also x and y of the whole cube
    const places = SOLVED.map((_, i) => i), moves = {};
    const permutation = token => moves[token] ??= ScrambleNet.turned('3x3', places, token);
    const apply = (state, token) => { const from = permutation(token); return from && from.map(i => state[i]); };

    // Stickers of one piece: { stickers: [places], faces: 'UFR' }
    let pieces = null;
    function getPieces() {
        if (pieces) return pieces;
        const found = new Map();
        ScrambleNet.stickers('3x3').forEach(({ point }, i) => {
            const key = point.map(value => Math.max(-1, Math.min(1, Math.round(value)))).join();
            if (!found.has(key)) found.set(key, []);
            found.get(key).push(i);
        });
        const all = [...found.values()].map(stickers => ({ stickers, faces: stickers.map(i => SOLVED[i]).join('') }));
        return pieces = { edges: all.filter(piece => piece.stickers.length === 2), corners: all.filter(piece => piece.stickers.length === 3) };
    }
    const isHome = (state, piece) => piece.stickers.every(i => state[i] === SOLVED[i]);
    const areHome = (state, list) => list.every(piece => isHome(state, piece));
    const has = (piece, ...faces) => faces.every(face => piece.faces.includes(face));

    // The 24 ways to hold the cube: { from, name: { face of the cube -> face for the eyes } }
    let holds = null;
    function getHolds() {
        if (holds) return holds;
        const found = new Map([[places.join(), places]]);
        for (const from of found.values()) {
            for (const token of ['x', 'y']) {
                const next = permutation(token).map(i => from[i]);
                if (!found.has(next.join())) found.set(next.join(), next);
            }
        }
        return holds = [...found.values()].map(from => ({
            from,
            name: Object.fromEntries([...FACES].map((face, i) => [SOLVED[from[i * 9 + 4]], face]))
        }));
    }
    const hold = (state, { from, name }) => from.map(i => name[state[i]]);
    const holdWith = faces => getHolds().find(({ name }) => Object.entries(faces).every(([face, seen]) => name[face] === seen));

    // ── Names of the cases of the last layer ──

    const topLayer = () => [...getPieces().edges, ...getPieces().corners].filter(piece => has(piece, 'U')).flatMap(piece => piece.stickers).sort((a, b) => a - b);
    let top = null;

    // The same case looks the same from all four sides
    function caseKey(state, kind, cross) {
        top ??= topLayer();
        const sides = getHolds().filter(({ name }) => name[cross] === 'D').map(way => hold(state, way));
        const looks = kind === 'OLL'
            ? sides.map(side => top.map(i => side[i] === 'U' ? 1 : 0).join(''))
            : sides.flatMap(side => [0, 1, 2, 3].map(count => {
                for (let i = 0; i < count; i++) side = apply(side, 'U');
                return top.map(i => side[i]).join('');
            }));
        return looks.sort()[0];
    }

    // Algorithms use r, M, y2 …: written with moves ScrambleNet knows
    function simpleMoves(alg) {
        const slices = { M: ['Lw', "L'"], E: ['Dw', "D'"], S: ['Fw', "F'"] };
        const result = [];
        for (const [, face, wide, twice, back] of alg.matchAll(/([URFDLBurfdlbMESxyz])(w?)(2?)('?)/g)) {
            const times = twice ? 2 : back ? 3 : 1;
            const one = slices[face] || (/[xy]/.test(face) ? [face] : face === 'z' ? ['x', 'y', 'x', 'x', 'x'] : [face.toUpperCase() + (wide || face !== face.toUpperCase() ? 'w' : '')]);
            for (let i = 0; i < times; i++) result.push(...one);
        }
        return result;
    }

    const names = {};
    function getNames(kind) {
        if (names[kind]) return names[kind];
        const list = kind === 'OLL' ? OLL : PLL, map = new Map();
        for (const entry of list) {
            let state = SOLVED;
            for (const token of simpleMoves(entry.alg).reverse()) {
                // Back: three times the same way, or once with the other sign
                if (/^[xy]$/.test(token)) for (let i = 0; i < 3; i++) state = apply(state, token);
                else state = apply(state, token.endsWith("'") ? token.slice(0, -1) : `${token}'`);
            }
            const name = Object.fromEntries([...FACES].map((face, i) => [state[i * 9 + 4], face]));
            const label = kind === 'OLL' ? entry.id.replace(/^OLL/, '') : entry.name;
            map.set(caseKey(state.map(color => name[color]), kind, 'D'), label);
        }
        return names[kind] = map;
    }

    // ── Stages ──

    const firstIndex = (count, test, from = 0) => {
        for (let i = from; i < count; i++) if (test(i)) return i;
        return -1;
    };

    // For one colour of the cross: when the cross, the pairs and OLL were ready
    function cfop(states, cross) {
        const { edges, corners } = getPieces(), topFace = OPPOSITE[cross];
        const crossEdges = edges.filter(edge => has(edge, cross));
        const pairs = corners.filter(corner => has(corner, cross)).map(corner =>
            [corner, edges.find(edge => [...edge.faces].every(face => face !== cross && has(corner, face)))]);
        const crossAt = states.map(state => areHome(state, crossEdges));
        const pairsAt = states.map((state, i) => crossAt[i] ? pairs.filter(pair => areHome(state, pair)).length : 0);
        const marks = [firstIndex(states.length, i => crossAt[i])];
        for (let count = 1; count <= 4; count++) marks.push(firstIndex(states.length, i => pairsAt[i] >= count, Math.max(0, marks[count - 1])));
        const start = FACES.indexOf(topFace) * 9;
        const oll = firstIndex(states.length, i => pairsAt[i] === 4 && states[i].slice(start, start + 9).every(color => color === topFace), marks[4]);
        return { cross, marks, oll };
    }

    // Blocks of Roux move together with the middle layer, so they are looked for
    // after every common turn of both sides. The turns are not made on every
    // position: it is known beforehand where each sticker would come from.
    let rouxWays = null;
    function getRouxWays() {
        if (rouxWays) return rouxWays;
        const { edges, corners } = getPieces(), ways = [];
        const after = (from, token) => permutation(token).map(i => from[i]);
        const check = (list, from) => list.flatMap(piece => piece.stickers).map(i => [from[i], SOLVED[i]]);
        for (const left of ['L', 'U', 'F']) {
            const right = OPPOSITE[left], turned = [places];
            for (let i = 1; i < 4; i++) turned.push(after(after(turned[i - 1], left), `${right}'`));
            for (const bottom of FACES) {
                if (bottom === left || bottom === right) continue;
                const block = side => [...edges, ...corners].filter(piece => has(piece, side) && !has(piece, OPPOSITE[bottom]));
                ways.push({
                    left, right, bottom,
                    turned: turned.map(from => {
                        const tops = [from];
                        for (let i = 1; i < 4; i++) tops.push(after(tops[i - 1], OPPOSITE[bottom]));
                        return { [left]: check(block(left), from), [right]: check(block(right), from), corners: tops.map(top => check(corners, top)) };
                    })
                });
            }
        }
        return rouxWays = ways;
    }

    // Only positions before `limit` matter: later it is not Roux any more
    function roux(states, limit) {
        const fits = (state, list) => { for (const [i, color] of list) if (state[i] !== color) return false; return true; };
        let best = null;
        for (const { left, right, bottom, turned } of getRouxWays()) {
            const both = i => turned.filter(way => fits(states[i], way[left]) && fits(states[i], way[right]));
            const second = firstIndex(limit, i => both(i).length > 0);
            if (second < 0) continue;
            const cmll = firstIndex(limit, i => both(i).some(way => way.corners.some(list => fits(states[i], list))), second);
            // Blocks can come together by chance: the right ones lead to CMLL first
            if (cmll < 0 || (best && (cmll > best.cmll || (cmll === best.cmll && second >= best.second)))) continue;
            const firsts = [left, right].map(side => ({ side, at: firstIndex(limit, i => turned.some(way => fits(states[i], way[side]))) }));
            const first = firsts[0].at <= firsts[1].at ? firsts[0] : firsts[1];
            best = { bottom, side: first.side, first: first.at, second, cmll };
        }
        return best;
    }

    // R R = R2: turns of one face without another between them are one move
    function joinMoves(turns) {
        const list = [];
        turns.forEach(({ move, ms }, i) => {
            const last = list[list.length - 1], amount = move.endsWith("'") ? 3 : 1;
            // Two turns the same way; R R' stays two moves: the hand did both
            if (last && last.face === move[0] && last.amount === amount && last.count === 1) {
                Object.assign(last, { amount: 2, count: 2, to: i + 1 });
            } else list.push({ face: move[0], amount, count: 1, from: i, to: i + 1, ms });
        });
        return list;
    }

    // How to turn the whole cube from white top, green front to this hold: "x2 y'"
    function rotationTo(from) {
        const turn = (start, tokens) => tokens.reduce((now, token) => permutation(token).map(i => now[i]), start);
        const three = token => [token, token, token];
        const first = [['', []], ['x', ['x']], ['x2', ['x', 'x']], ["x'", three('x')], ['z', ['x', 'y', ...three('x')]], ["z'", ['x', ...three('y'), ...three('x')]]];
        const second = [['', []], ['y', ['y']], ['y2', ['y', 'y']], ["y'", three('y')]];
        for (const [a, one] of first) {
            for (const [b, two] of second) if (turn(places, [...one, ...two]).join() === from.join()) return [a, b].filter(Boolean).join(' ');
        }
        return '';
    }

    // Moves per second along the solve, smoothed: points { ms, tps }
    function speedOf(list, length, count = 120) {
        const WIDTH = 450, step = length / (count - 1);
        const near = (a, b) => Math.exp(-(((a - b) / WIDTH) ** 2) / 2);
        return Array.from({ length: count }, (_, i) => {
            let space = 0;
            for (let k = 0; k < count; k++) space += near(i * step, k * step) * step;
            return { ms: i * step, tps: list.reduce((sum, move) => sum + near(i * step, move.ms), 0) / (space / 1000) };
        });
    }

    // null when the turns do not solve this scramble
    function calculate(scramble, text) {
        const turns = unpack(text), tokens = (scramble || '').split(/\s+/).filter(Boolean);
        if (!turns || !tokens.length || !turns.length) return null;
        let state = SOLVED;
        for (const token of tokens) if (!(state = apply(state, token))) return null;
        const states = [state];
        for (const { move } of turns) states.push(state = apply(state, move));
        if (state.some((color, i) => color !== SOLVED[i])) return null;

        const end = turns.length;
        // The colour whose first two layers were ready before the others. One without
        // an early cross can come a turn sooner by chance, so it has to be clearly first.
        const late = ({ marks }) => marks[0] > marks[4] * 0.6 && marks[4] > 0;
        const rank = item => item.marks[4] + (late(item) ? 3 : 0);
        const best = [...FACES].map(face => cfop(states, face)).reduce((a, b) => rank(b) < rank(a) ? b : a);
        const blocks = roux(states, best.marks[4]);
        let method = 'cfop', way, plan;
        if (blocks) {
            method = 'roux';
            way = holdWith({ [blocks.bottom]: 'D', [blocks.side]: 'L' });
            plan = [['fb', blocks.first], ['sb', blocks.second], ['cmll', blocks.cmll], ['lse', end]];
        } else {
            const { cross, marks, oll } = best;
            const front = 'FURBL'.split('').find(face => face !== cross && face !== OPPOSITE[cross]);
            way = holdWith({ [cross]: 'D', [front]: 'F' });
            plan = [['oll', oll], ['pll', end]];
            // Other methods have no cross of their own: only the first two layers together
            if (late(best)) { method = 'other'; plan.unshift(['f2l', marks[4]]); }
            else plan.unshift(['cross', marks[0]], ...marks.slice(1).map((mark, i) => [`pair${i + 1}`, mark]));
        }

        const at = index => index ? turns[index - 1].ms : 0;
        const list = joinMoves(turns);
        const seen = ({ face, amount }) => way.name[face] + ['', '', '2', "'"][amount];
        const stage = (key, from, to) => {
            const own = list.filter(move => move.from >= from && move.from < to);
            const start = at(from), stop = at(to), think = to > from ? turns[from].ms - start : 0;
            return { key, from, to, start, end: stop, ms: stop - start, think, act: stop - start - think, moves: own.length };
        };
        let from = 0;
        const parts = plan.map(([key, to]) => { const part = stage(key, from, Math.max(from, to)); from = part.to; return part; });

        let stages = parts;
        if (method === 'cfop') {
            const pairs = parts.slice(1, 5), sum = field => pairs.reduce((total, pair) => total + pair[field], 0);
            stages = [parts[0], {
                key: 'f2l', from: pairs[0].from, to: pairs[3].to, start: pairs[0].start, end: pairs[3].end,
                ms: sum('ms'), think: sum('think'), act: sum('act'), moves: sum('moves'), pairs
            }, ...parts.slice(5)];
        }
        if (method !== 'roux') {
            for (const [key, kind] of [['oll', 'OLL'], ['pll', 'PLL']]) {
                const part = stages.find(item => item.key === key);
                if (part.to > part.from) part.name = getNames(kind).get(caseKey(states[part.from], kind, best.cross)) || null;
            }
        }

        // The longest wait between two turns, and in which part it was
        let pause = null;
        for (let i = 1; i < end; i++) {
            const ms = turns[i].ms - turns[i - 1].ms;
            if (!pause || ms > pause.ms) pause = { ms, index: i, part: parts.find(part => i >= part.from && i < part.to)?.key };
        }
        const ms = turns[end - 1].ms;
        return {
            method, stages, parts, turns, pause, ms,
            moves: list.map(move => ({ text: seen(move), from: move.from, to: move.to, ms: move.ms })),
            tps: ms ? list.length / (ms / 1000) : 0,
            hold: way.name,
            from: way.from,
            scramble: tokens
        };
    }

    // The same solve is asked for many times: list, card, statistics
    const known = new Map();
    function of(solve) {
        if (!solve?.turns || !solve.scramble) return null;
        const key = `${solve.scramble}|${solve.turns}`;
        if (!known.has(key)) {
            if (known.size > 300) known.clear();
            let result = null;
            try { result = calculate(solve.scramble, solve.turns); }
            catch (error) { console.warn('Solve analysis:', error); }
            known.set(key, result);
        }
        return known.get(key);
    }

    // Only what the statistics need: a long history of whole results is too big
    const short = new Map();
    function brief(solve) {
        const saved = short.get(solve.turns);
        if (saved?.scramble === solve.scramble) return saved.result;
        const full = of(solve), result = full && {
            method: full.method, ms: full.ms, tps: full.tps, moves: full.moves.length,
            stages: full.stages.map(({ key, name, ms, think, act, moves }) => ({ key, name, ms, think, act, moves }))
        };
        short.set(solve.turns, { scramble: solve.scramble, result });
        return result;
    }

    return { pack, unpack, toCstimer, fromCstimer, of, brief, getNames, rotationTo, speedOf };
})();
window.SolveAnalysis = SolveAnalysis;
