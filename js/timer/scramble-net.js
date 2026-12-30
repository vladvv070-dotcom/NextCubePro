/* ============================================================
   Next Cube Pro -- 2D picture of the scrambled puzzle
   Scrambling orientation by the WCA Regulations (4d): white on
   top and green in front; Pyraminx yellow at the bottom and green
   in front; Skewb white on top and green at the front left.
   Every sticker is a point in space, a move turns the points of
   its layer, so each puzzle needs only its shape and its axes.
   ============================================================ */

const ScrambleNet = (() => {
    const EPS = 1e-6;
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const scale = (a, k) => a.map(value => value * k);
    const add = (...vectors) => [0, 1, 2].map(i => vectors.reduce((sum, v) => sum + v[i], 0));
    const unit = a => scale(a, 1 / Math.hypot(...a));

    // Turn by `angle` clockwise for somebody looking at the layer from outside.
    const turn = (point, axis, angle) => {
        const cos = Math.cos(-angle), sin = Math.sin(-angle);
        return add(scale(point, cos), scale(cross(axis, point), sin), scale(axis, dot(axis, point) * (1 - cos)));
    };

    const center = points => scale(add(...points), 1 / points.length);
    const center2 = points => [0, 1].map(i => points.reduce((sum, p) => sum + p[i], 0) / points.length);

    // A face: `origin` + a·right + b·down in space, at + a·x + b·y in the picture.
    // `cells` are the sticker outlines in (a, b).
    const faceStickers = (color, { origin, right, down, at, x = [1, 0], y = [0, 1] }, cells) => cells.map(cell => ({
        color,
        point: center(cell.map(([a, b]) => add(origin, scale(right, a), scale(down, b)))),
        shape: cell.map(([a, b]) => [at[0] + a * x[0] + b * y[0], at[1] + a * x[1] + b * y[1]])
    }));

    const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
    const neg = v => scale(v, -1);
    const WCA = { white: '#ffffff', yellow: '#ffdd1c', green: '#12b04a', blue: '#1b63e0', red: '#e02330', orange: '#ff8a14' };

    // ── Cubes 2x2 – 7x7 ──
    const CUBE_FACES = {
        U: { normal: Y, right: X, down: Z, place: [1, 0], color: WCA.white },
        L: { normal: neg(X), right: Z, down: neg(Y), place: [0, 1], color: WCA.orange },
        F: { normal: Z, right: X, down: neg(Y), place: [1, 1], color: WCA.green },
        R: { normal: X, right: neg(Z), down: neg(Y), place: [2, 1], color: WCA.red },
        B: { normal: neg(Z), right: neg(X), down: neg(Y), place: [3, 1], color: WCA.blue },
        D: { normal: neg(Y), right: X, down: neg(Z), place: [1, 2], color: WCA.yellow }
    };

    const cube = size => {
        const half = size / 2, step = size * 1.07;
        const cells = [];
        for (let row = 0; row < size; row++) {
            for (let col = 0; col < size; col++) {
                const a = col - half, b = row - half;
                cells.push([[a, b], [a + 1, b], [a + 1, b + 1], [a, b + 1]]);
            }
        }
        return {
            stickers: Object.values(CUBE_FACES).flatMap(face => faceStickers(face.color, {
                origin: scale(face.normal, half),
                right: face.right,
                down: face.down,
                at: [half + face.place[0] * step, half + face.place[1] * step]
            }, cells)),
            // R, Rw = 2Rw, 3Rw … and the two suffixes
            move(token) {
                // The whole cube, for the smart cubes
                const whole = { x: 'R', y: 'U', z: 'F' }[token];
                if (whole) return { axis: CUBE_FACES[whole].normal, above: -size, angle: Math.PI / 2 };
                const match = /^(\d*)([URFDLB])(w?)(2?)('?)$/.exec(token);
                if (!match) return null;
                const [, count, face, wide, twice, back] = match;
                if (count && !wide) return null;
                const layers = wide ? Number(count || 2) : 1;
                if (layers >= size && size > 1) return null;
                return { axis: CUBE_FACES[face].normal, above: half - layers, angle: (twice ? 2 : 1) * (back ? -1 : 1) * Math.PI / 2 };
            }
        };
    };

    // ── Pyraminx ──
    const pyraminx = () => {
        const corners = { U: [0, 3, 0], L: [-Math.sqrt(6), -1, Math.SQRT2], R: [Math.sqrt(6), -1, Math.SQRT2], B: [0, -1, -2 * Math.SQRT2] };
        const h = Math.sqrt(3) / 2, gap = 0.16;
        // Front face in the middle, the other three unfolded around it.
        const front = { U: [3, 0], L: [1.5, 3 * h], R: [4.5, 3 * h] };
        const faces = [
            { color: WCA.green, map: front, shift: [0, 0] },
            { color: WCA.yellow, map: { L: front.L, R: front.R, B: [3, 6 * h] }, shift: [0, gap] },
            { color: WCA.red, map: { U: front.U, L: front.L, B: [0, 0] }, shift: [-gap * h, -gap / 2] },
            { color: WCA.blue, map: { U: front.U, R: front.R, B: [6, 0] }, shift: [gap * h, -gap / 2] }
        ];
        const stickers = faces.flatMap(({ color, map, shift }) => {
            const names = Object.keys(map);
            const cells = [];
            for (let i = 0; i < 3; i++) {
                for (let j = 0; j < 3 - i; j++) {
                    const k = 2 - i - j;
                    cells.push([[i + 1, j, k], [i, j + 1, k], [i, j, k + 1]]);
                    if (k > 0) cells.push([[i + 1, j + 1, k - 1], [i + 1, j, k], [i, j + 1, k]]);
                }
            }
            return cells.map(cell => ({
                color,
                point: center(cell.map(w => add(...names.map((name, n) => scale(corners[name], w[n] / 3))))),
                shape: cell.map(w => [0, 1].map(i => names.reduce((sum, name, n) => sum + map[name][i] * w[n] / 3, shift[i])))
            }));
        });
        return {
            stickers,
            move(token) {
                const match = /^([ULRB])('?)$/i.exec(token);
                if (!match) return null;
                const name = match[1].toUpperCase();
                // From the opposite face (-1) to the corner (3): a tip is the last third.
                return { axis: scale(corners[name], 1 / 3), above: match[1] === name ? 1 / 3 : 5 / 3, angle: (match[2] ? -1 : 1) * 2 * Math.PI / 3 };
            }
        };
    };

    // ── Skewb ──
    const skewb = () => {
        const c = Math.sqrt(3) / 2, gap = 0.07;
        const cells = [
            [[-1, 0], [0, -1], [1, 0], [0, 1]],
            [[-1, 0], [-1, -1], [0, -1]], [[0, -1], [1, -1], [1, 0]], [[1, 0], [1, 1], [0, 1]], [[0, 1], [-1, 1], [-1, 0]]
        ];
        const fallLeft = [c, 0.5], fallRight = [c, -0.5], down = [0, 1];
        const place = {
            U: { at: [4 * c, 1 - gap], x: fallLeft, y: [-c, 0.5] },
            F: { at: [3 * c - gap * c, 2.5 + gap / 2], x: fallLeft, y: down },
            R: { at: [5 * c + gap * c, 2.5 + gap / 2], x: fallRight, y: down },
            B: { at: [7 * c + 2.6 * gap * c, 1.5 - gap * 0.3], x: fallRight, y: down },
            L: { at: [c - 2.6 * gap * c, 1.5 - gap * 0.3], x: fallLeft, y: down },
            D: { at: [3 * c - gap * c, 4.5 + 2 * gap], x: fallLeft, y: down }
        };
        const axes = { U: [-1, 1, -1], R: [1, -1, -1], L: [-1, -1, 1], B: [-1, -1, -1] };
        return {
            stickers: Object.entries(CUBE_FACES).flatMap(([name, face]) => faceStickers(face.color, {
                origin: face.normal, right: face.right, down: face.down, ...place[name]
            }, cells)),
            move(token) {
                const match = /^([URLB])('?)$/.exec(token);
                return match && { axis: unit(axes[match[1]]), above: 0, angle: (match[2] ? -1 : 1) * 2 * Math.PI / 3 };
            }
        };
    };

    // ── Megaminx ──
    const megaminx = () => {
        const around = degrees => {
            const angle = degrees * Math.PI / 180;
            return scale([2 * Math.sin(angle), 1, 2 * Math.cos(angle)], 1 / Math.sqrt(5));
        };
        const normals = { U: Y, F: around(0), R: around(72), BR: around(144), BL: around(-144), L: around(-72) };
        Object.assign(normals, {
            D: neg(normals.U), B: neg(normals.F), DBL: neg(normals.R),
            DL: neg(normals.BR), DR: neg(normals.BL), DBR: neg(normals.L)
        });
        const colors = {
            U: '#ffffff', F: '#0a7a2f', R: '#dd1f1f', BR: '#1238b8', BL: '#ffc814', L: '#8a2be2',
            D: '#9a9a9a', B: '#77e01c', DBL: '#ff8433', DL: '#7fd4ff', DR: '#ffffb3', DBR: '#ff99e6'
        };

        // Outline of the 11 stickers of a pentagon whose edges are 1 away from its middle.
        const cutDepth = 0.62;
        const direction = k => [Math.sin(k * 2 * Math.PI / 5), Math.cos(k * 2 * Math.PI / 5)]; // k = 0 looks down
        const meet = (k1, d1, k2, d2) => {
            const [a, b] = direction(k1), [c, d] = direction(k2), det = a * d - b * c;
            return [(d1 * d - d2 * b) / det, (a * d2 - c * d1) / det];
        };
        const inner = 1 - cutDepth;
        const cells = [[0, 1, 2, 3, 4].map(k => meet(k, inner, k + 1, inner))];
        for (let k = 0; k < 5; k++) {
            cells.push([meet(k, 1, k + 1, 1), meet(k + 1, 1, k, inner), meet(k, inner, k + 1, inner), meet(k, 1, k + 1, inner)]);
            cells.push([meet(k, 1, k - 1, inner), meet(k, 1, k + 1, inner), meet(k, inner, k + 1, inner), meet(k, inner, k - 1, inner)]);
        }

        // Distance from the middle of the puzzle to a face, in the same units.
        const golden = (1 + Math.sqrt(5)) / 2;
        const depth = golden;
        const gap = 0.12;

        // Two flowers: U and its neighbours, D and its neighbours.
        const stickers = [];
        // `side` = -1 draws the flower upside down (its middle stands on a corner).
        const flower = (middle, petals, right, down, at, side) => {
            stickers.push(...faceStickers(colors[middle], {
                origin: scale(normals[middle], depth), right, down, at, x: [side, 0], y: [0, side]
            }, cells));
            for (const name of petals) {
                const normal = normals[name];
                const flat = unit([dot(normal, right), dot(normal, down), 0]);
                const axis = unit(cross(normals[middle], normal));
                const fold = v => turn(v, axis, -Math.acos(dot(normals[middle], normal)));
                stickers.push(...faceStickers(colors[name], {
                    origin: scale(normal, depth),
                    // The petal points the other way: its `down` edge is the shared one.
                    right: fold(add(scale(right, -flat[1]), scale(down, flat[0]))),
                    down: fold(add(scale(right, -flat[0]), scale(down, -flat[1]))),
                    at: [at[0] + side * flat[0] * (2 + gap), at[1] + side * flat[1] * (2 + gap)],
                    x: [-side * flat[1], side * flat[0]],
                    y: [-side * flat[0], -side * flat[1]]
                }, cells));
            }
        };
        flower('U', ['F', 'R', 'BR', 'BL', 'L'], X, Z, [0, 0], 1);
        flower('D', ['B', 'DBL', 'DL', 'DR', 'DBR'], X, neg(Z), [5.85, 0.66], -1);

        const nearEdge = depth - cutDepth * 2 / Math.sqrt(5);
        return {
            stickers,
            move(token) {
                if (/^U'?$/.test(token)) return { axis: normals.U, above: nearEdge, angle: (token === 'U' ? 1 : -1) * 2 * Math.PI / 5 };
                const match = /^([RD])(\+\+|--)$/.exec(token);
                // Everything but the layer of the opposite face (three pieces at the top left stay).
                return match && {
                    axis: match[1] === 'R' ? normals.DBR : normals.D,
                    above: -nearEdge,
                    angle: (match[2] === '++' ? 1 : -1) * 4 * Math.PI / 5
                };
            }
        };
    };

    const BUILDERS = {
        '2x2': () => cube(2), '3x3': () => cube(3), '4x4': () => cube(4), '5x5': () => cube(5), '6x6': () => cube(6), '7x7': () => cube(7),
        '3x3oh': () => cube(3), '3x3bld': () => cube(3), pyraminx, skewb, megaminx
    };
    const puzzles = new Map();

    const getPuzzle = name => {
        if (!puzzles.has(name)) {
            const puzzle = BUILDERS[name]();
            puzzle.moves = new Map();
            puzzles.set(name, puzzle);
        }
        return puzzles.get(name);
    };

    // For every sticker: where its colour comes from.
    const permutation = (puzzle, token) => {
        if (!puzzle.moves.has(token)) {
            const move = puzzle.move(token);
            let sources = null;
            if (move) {
                const { stickers } = puzzle;
                sources = stickers.map((_, i) => i);
                stickers.forEach((sticker, from) => {
                    if (dot(sticker.point, move.axis) < move.above + EPS) return;
                    const target = turn(sticker.point, move.axis, move.angle);
                    const to = stickers.findIndex(other => Math.hypot(...add(other.point, neg(target))) < 1e-4);
                    if (to < 0) throw new Error(`ScrambleNet: ${token} does not fit the puzzle`);
                    sources[to] = from;
                });
            }
            puzzle.moves.set(token, sources);
        }
        return puzzle.moves.get(token);
    };

    // Colours after the scramble in the order of the stickers, or null when a
    // move is unknown: no picture is better than a wrong one.
    const colorsAfter = (name, scramble) => {
        if (!BUILDERS[name]) return null;
        const puzzle = getPuzzle(name);
        let state = puzzle.stickers.map(sticker => sticker.color);
        for (const token of String(scramble || '').split(/\s+/).filter(Boolean)) {
            const sources = permutation(puzzle, token);
            if (!sources) return null;
            state = sources.map(from => state[from]);
        }
        return state;
    };

    const round = value => Math.round(value * 1000) / 1000;

    const picture = (box, shapes, stroke) => `<svg class="scramble-net-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${box.map(round).join(' ')}" stroke="#10131c" stroke-width="${stroke}" stroke-linejoin="round">${shapes}</svg>`;

    // ── Square-1 ──
    // The same picture as in the official scramble program: yellow on top and
    // red in front. Each layer has 12 places of 30 degrees, clockwise; a corner
    // takes two. The slice exchanges the right halves (places 6-11 and 12-17).
    const square1 = scramble => {
        let places = [0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7, 8, 9, 9, 10, 11, 11, 12, 13, 13, 14, 15, 15], sliceSolved = true;
        const turned = (layer, by) => layer.map((_, i) => layer[(i - by + 24) % 12]);
        const rest = String(scramble).replace(/\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)|\//g, (move, top, bottom) => {
            if (!places) return '';
            if (move !== '/') places = [...turned(places.slice(0, 12), Number(top)), ...turned(places.slice(12), Number(bottom))];
            else if ([[0, 11], [5, 6], [12, 23], [17, 18]].some(([a, b]) => places[a] === places[b])) places = null; // a corner is in the way
            else {
                places = [...places.slice(0, 6), ...places.slice(12, 18), ...places.slice(6, 12), ...places.slice(18)];
                sliceSolved = !sliceSolved;
            }
            return '';
        });
        if (!places || rest.trim()) return '';

        const sides = [WCA.blue, WCA.orange, WCA.green, WCA.red]; // left, back, right, front
        const out = 1.4, far = Math.SQRT2 * Math.cos(Math.PI / 12); // far: from the middle to the tip of a corner
        const at = (x, degrees, radius) => [x + radius * Math.cos(degrees * Math.PI / 180), radius * Math.sin(degrees * Math.PI / 180)];
        const shape = (color, points) => `<path fill="${color}" d="M${points.map(p => p.map(round).join(' ')).join('L')}Z"/>`;
        const layer = (pieces, x, start) => {
            let shapes = '';
            for (let i = 0; i < 12; i++) {
                const piece = pieces[i], up = piece < 8, from = start + i * 30, face = up ? WCA.yellow : WCA.white;
                const side = (a, ra, b, rb, color) => shape(color, [at(x, a, ra), at(x, a, ra * out), at(x, b, rb * out), at(x, b, rb)]);
                if ((piece + (up ? 0 : 1)) % 2) { // an edge
                    shapes += side(from, 1, from + 30, 1, sides[(up ? piece : 14 - piece) >> 1]) + shape(face, [[x, 0], at(x, from, 1), at(x, from + 30, 1)]);
                    continue;
                }
                const n = (up ? piece : 15 - piece) >> 1, colors = [sides[(n + 3) % 4], sides[n]];
                if (!up) colors.reverse();
                shapes += side(from, 1, from + 30, far, colors[0]) + side(from + 30, far, from + 60, 1, colors[1])
                    + shape(face, [[x, 0], at(x, from, 1), at(x, from + 30, far), at(x, from + 60, 1)]);
                i++;
            }
            return shapes;
        };
        const reach = out * far, half = reach / Math.SQRT2, edge = 2 * out * Math.sin(Math.PI / 12), corner = half - edge / 2;
        const second = 2 * reach + 0.25, middle = second / 2, y = reach + 0.2, strip = (x, width, color) => shape(color, [[x, y], [x + width, y], [x + width, y + 0.4], [x, y + 0.4]]);
        const equator = (sliceSolved ? strip(middle - half + corner, corner + edge, sides[3]) : strip(middle - half + corner, edge, sides[1])) + strip(middle - half, corner, sides[3]);
        return picture([-reach - 0.05, -reach - 0.05, 2 * reach + second + 0.1, 2 * reach + 0.75], layer(places.slice(0, 12), 0, 105) + layer(places.slice(12), second, -105) + equator, 0.05);
    };

    // ── Clock ──
    // Left: the side in front after the scramble, right: the other one.
    const CLOCK_PINS = { UL: ['UL'], UR: ['UR'], DL: ['DL'], DR: ['DR'], U: ['UL', 'UR'], D: ['DL', 'DR'], L: ['UL', 'DL'], R: ['UR', 'DR'], ALL: ['UL', 'UR', 'DL', 'DR'] };
    const CLOCK_DIALS = { UL: [0, 1, 3, 4], UR: [1, 2, 4, 5], DL: [3, 4, 6, 7], DR: [4, 5, 7, 8] };
    const clockDials = scramble => {
        let front = Array(9).fill(0), back = Array(9).fill(0), turnedOver = false;
        for (const token of String(scramble).split(/\s+/).filter(Boolean)) {
            if (token === 'y2') { [front, back] = [back, front]; turnedOver = !turnedOver; continue; }
            const match = /^(UL|UR|DL|DR|U|D|L|R|ALL)(\d+)([+-])$/.exec(token);
            if (!match) return null;
            const hours = Number(match[2]) * (match[3] === '+' ? 1 : -1);
            const moved = new Set(CLOCK_PINS[match[1]].flatMap(pin => CLOCK_DIALS[pin]));
            for (const dial of moved) {
                front[dial] = (front[dial] + hours + 144) % 12;
                // The corners go through the puzzle: seen from behind they turn the other way
                if (dial % 2 === 0 && dial !== 4) {
                    const behind = dial % 3 === 0 ? dial + 2 : dial - 2;
                    back[behind] = (back[behind] - hours + 144) % 12;
                }
            }
        }
        return { front, back, turnedOver };
    };
    const clock = scramble => {
        const dials = clockDials(scramble);
        if (!dials) return '';
        const dark = { body: '#173a8f', dial: '#8fc4ff', hand: '#0d2360', top: '#ffd21f' }, light = { body: '#8fc4ff', dial: '#173a8f', hand: '#dcecff', top: '#ff9d3c' };
        const side = (hours, x, look) => {
            let shapes = `<circle cx="${x}" cy="0" r="3.55" fill="${look.body}"/>`;
            const corners = [-1, 1].flatMap(a => [-1, 1].map(b => [x + a * 2.15, b * 2.15]));
            shapes += corners.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="1.2" fill="${look.body}"/>`).join('') + `<circle cx="${x}" cy="0" r="3.5" fill="${look.body}" stroke="none"/>`;
            hours.forEach((hour, i) => {
                const cx = x + (i % 3 - 1) * 2.15, cy = (Math.floor(i / 3) - 1) * 2.15;
                shapes += `<g transform="translate(${round(cx)} ${round(cy)})"><circle r="0.92" fill="${look.dial}"/><circle cy="-0.72" r="0.13" fill="${look.top}" stroke="none"/>`
                    + `<path transform="rotate(${hour * 30})" fill="${look.hand}" stroke="none" d="M0 -0.8L0.2 -0.05A0.2 0.2 0 1 1 -0.2 -0.05Z"/></g>`;
            });
            return shapes;
        };
        const looks = dials.turnedOver ? [light, dark] : [dark, light];
        return picture([-3.65, -3.65, 14.9, 7.3], side(dials.front, 0, looks[0]) + side(dials.back, 7.6, looks[1]), 0.07);
    };

    const svg = (name, scramble) => {
        if (name === 'sq1') return square1(scramble);
        if (name === 'clock') return clock(scramble);
        const colors = colorsAfter(name, scramble);
        return colors ? svgOf(name, colors) : '';
    };

    // One move from any position: the values of the stickers in their new places
    const turned = (name, state, token) => permutation(getPuzzle(name), token)?.map(from => state[from]) ?? null;

    const svgOf = (name, colors) => {
        const { stickers } = getPuzzle(name);
        const all = stickers.flatMap(sticker => sticker.shape);
        const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
        const minX = Math.min(...xs), minY = Math.min(...ys);
        const width = Math.max(...xs) - minX, height = Math.max(...ys) - minY;
        const edge = width * 0.006;
        const shapes = stickers.map((sticker, i) =>
            `<path fill="${colors[i]}" d="M${sticker.shape.map(p => `${round(p[0])} ${round(p[1])}`).join('L')}Z"/>`).join('');
        return `<svg class="scramble-net-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${[minX - edge, minY - edge, width + 2 * edge, height + 2 * edge].map(round).join(' ')}" stroke="#10131c" stroke-width="${round(edge)}" stroke-linejoin="round" aria-hidden="true">${shapes}</svg>`;
    };

    return { svg, svgOf, turned, colorsAfter, clockDials, stickers: name => getPuzzle(name).stickers };
})();
window.ScrambleNet = ScrambleNet;
