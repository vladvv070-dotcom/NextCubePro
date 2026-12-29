/* ============================================================
   Next Cube Pro -- a small Rubik's cube for the effects
   ============================================================ */
(function () {
    const COLORS = ['#e5202b', '#ff7a14', '#ffffff', '#ffd60a', '#16a34a', '#1d5fe0']; // R L U D F B
    const NORMALS = [[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]];

    const turn = (axis, angle) => {
        const c = Math.cos(angle), s = Math.sin(angle);
        return axis === 0 ? [1, 0, 0, 0, c, -s, 0, s, c] : axis === 1 ? [c, 0, s, 0, 1, 0, -s, 0, c] : [c, -s, 0, s, c, 0, 0, 0, 1];
    };
    const apply = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
    const mul = (a, b) => [0, 3, 6].flatMap(r => [0, 1, 2].map(c => a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6]));
    const pose = (x, y, z) => mul(turn(0, x), mul(turn(1, y), turn(2, z)));

    function quad(c, x, y, corners, color) {
        c.fillStyle = color;
        c.beginPath();
        corners.forEach(([px, py]) => c.lineTo(x + px, y + py));
        c.closePath();
        c.fill();
    }

    // Corners of a square on a face: centre (u, v) and half size, in cube units
    function square(normal, away, u, v, half) {
        const axis = normal.findIndex(Boolean), [a, b] = [0, 1, 2].filter(i => i !== axis);
        return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
            const point = [0, 0, 0];
            point[axis] = normal[axis] * away;
            point[a] = u + i * half;
            point[b] = v + j * half;
            return point;
        });
    }

    // Darker when the face looks away
    function shade(c, x, y, corners, z) {
        const dark = (1 - z) * 0.45;
        if (dark > 0.03) quad(c, x, y, corners, `rgba(4,8,20,${dark.toFixed(3)})`);
    }

    // A solved cube as one body: cheap enough for many of them
    function solid(c, x, y, size, m) {
        const project = points => points.map(point => apply(m, point).map(value => value * size / 3));
        NORMALS.forEach((normal, face) => {
            const z = apply(m, normal)[2];
            if (z <= 0.02) return;
            quad(c, x, y, project(square(normal, 1.5, 0, 0, 1.5)), '#0b0f1a');
            for (let i = 0; i < 9; i++) quad(c, x, y, project(square(normal, 1.5, i % 3 - 1, Math.floor(i / 3) - 1, 0.42)), COLORS[face]);
            shade(c, x, y, project(square(normal, 1.5, 0, 0, 1.5)), z);
        });
    }

    // A cube whose layers can turn
    class Cube {
        constructor(count) {
            this.cubies = [];
            for (let i = 0; i < 27; i++) {
                const at = [i % 3 - 1, Math.floor(i / 3) % 3 - 1, Math.floor(i / 9) - 1];
                if (at.some(Boolean)) this.cubies.push({ at, home: at, m: [1, 0, 0, 0, 1, 0, 0, 0, 1] });
            }
            this.moves = [];
            let last = -1;
            for (let i = 0; i < count; i++) {
                const axis = (last + 1 + Math.floor(Math.random() * 2)) % 3;
                const move = { axis, layer: Math.random() < 0.5 ? -1 : 1, way: Math.random() < 0.5 ? -1 : 1 };
                last = axis;
                this.rotate(move, 1);
                this.moves.unshift({ ...move, way: -move.way });
            }
        }

        rotate({ axis, layer, way }) {
            const m = turn(axis, way * Math.PI / 2);
            for (const cubie of this.cubies) {
                if (cubie.at[axis] !== layer) continue;
                cubie.at = apply(m, cubie.at).map(Math.round);
                cubie.m = mul(m, cubie.m).map(Math.round);
            }
        }

        // done: how many of the moves are made, with a part of the next one
        draw(c, x, y, size, m, done) {
            while (this.moves.length && done - (this.made || 0) >= 1) { this.rotate(this.moves.shift()); this.made = (this.made || 0) + 1; }
            const move = this.moves[0], part = move ? done - (this.made || 0) : 0;
            const layer = move && turn(move.axis, move.way * Math.PI / 2 * part * part * (3 - 2 * part));
            const body = this.cubies.map(cubie => {
                const turned = move && cubie.at[move.axis] === move.layer ? mul(m, layer) : m;
                return { cubie, turned, z: apply(turned, cubie.at)[2] };
            }).sort((a, b) => a.z - b.z);
            for (const { cubie, turned } of body) {
                const own = mul(turned, cubie.m), centre = apply(turned, cubie.at);
                const project = points => points.map(point => apply(own, point).map((value, i) => (value + centre[i]) * size / 3));
                NORMALS.forEach((normal, face) => {
                    const z = apply(own, normal)[2];
                    if (z <= 0.02) return;
                    const corners = project(square(normal, 0.5, 0, 0, 0.5));
                    quad(c, x, y, corners, '#0b0f1a');
                    const axis = normal.findIndex(Boolean);
                    if (cubie.home[axis] === normal[axis]) quad(c, x, y, project(square(normal, 0.5, 0, 0, 0.42)), COLORS[face]);
                    shade(c, x, y, corners, z);
                });
            }
        }
    }

    window.FxCube = { Cube, solid, pose, colors: COLORS };
})();
