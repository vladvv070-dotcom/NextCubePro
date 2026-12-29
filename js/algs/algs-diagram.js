/* ============================================================
   Next Cube Pro -- algorithm trainer: diagrams
   ============================================================ */

// Algorithm database (OLL/PLL/F2L/ZZ/COLL/OCELL/CPLL/ZZLL) moved to algs-database.js


// ===================== Algs Trainer: cube-state diagram engine =====================
// Uses the embedded cubejs engine (cube-engine.js, loaded before this file) to compute
// the true last-layer state for each algorithm and render an accurate SVG diagram in
// the classic CubeSkills style: yellow 3x3 grid + a 12-segment colored border ring
// (3 rounded segments per side — 2 corner stickers + 1 edge sticker) + arrows for any
// corner/edge permutation (PLL). OLL algs never permute, so they render with no arrows.
// ===================== Algs Trainer: translations =====================
// ALGS_I18N + algsT() moved to algs-i18n.js

const AlgsDiagram = (function() {
    const SOLVED = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';
    const COLOR = { U: '#FFEB3B', R: '#FF8C00', F: '#009E60', D: '#E8E8E8', L: '#C41E3A', B: '#1E5AA8' };
    function normalizeAlg(alg) {
        return alg.replace(/2'/g, '2');
    }
    function invertAlg(alg) {
        return normalizeAlg(alg).trim().split(/\s+/).reverse().map(mv => {
            const face = mv[0];
            const mod = mv.slice(1);
            if (mod === "'") return face;
            if (mod === '2') return face + '2';
            return face + "'";
        }).join(' ');
    }

    // U-grid position (col,row) for each U facelet index 0-8
    const U_COL = [0,1,2,0,1,2,0,1,2];
    const U_ROW = [0,0,0,1,1,1,2,2,2];
    function cellCenter(uIdx) { return [50 + 20 * U_COL[uIdx], 50 + 20 * U_ROW[uIdx]]; }

    // corner position id (0..3, URF/UFL/ULB/UBR) -> U facelet index
    const CORNER_U_IDX = [8, 6, 0, 2];
    // edge position id (0..3, UR/UF/UL/UB) -> U facelet index
    const EDGE_U_IDX = [5, 7, 3, 1];

    // 12 border segments, [x, y, w, h, facelet-index], reading each side left-to-right / top-to-bottom.
    // Derived directly from cubejs's cornerFacelet/edgeFacelet tables (see cube-engine.js).
    const BORDER = [
        // top: ULB-back(47), UB-back(46), UBR-back(45)
        [40, 22, 18, 10, 47], [61, 22, 18, 10, 46], [82, 22, 18, 10, 45],
        // right: UBR-right(11), UR-right(10), URF-right(9)
        [108, 40, 10, 18, 11], [108, 61, 10, 18, 10], [108, 82, 10, 18, 9],
        // bottom: URF-front(20), UF-front(19), UFL-front(18)
        [82, 108, 18, 10, 20], [61, 108, 18, 10, 19], [40, 108, 18, 10, 18],
        // left: UFL-left(38), UL-left(37), ULB-left(36)
        [22, 82, 10, 18, 38], [22, 61, 10, 18, 37], [22, 40, 10, 18, 36],
    ];

    function svgRect(x, y, w, h, color) {
        return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${color}"/>`;
    }
    function svgArrow(x1, y1, x2, y2, id, color) {
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="2.75" marker-end="url(#${id})" opacity="0.92"/>`;
    }

    // ===== Isometric F2L cube diagram (top + front + right faces) =====
    // Standard axes: a = toward R, b = toward F, c = toward D.
    const ISO_S = 22;
    const ISO_AX = Math.cos(Math.PI / 6), ISO_AY = Math.sin(Math.PI / 6);
    const ISO_BX = -Math.cos(Math.PI / 6), ISO_BY = Math.sin(Math.PI / 6);
    const ISO_OX = 130, ISO_OY = 30;
    function isoPt(x, y, z) {
        return [ISO_OX + (x * ISO_AX + y * ISO_BX) * ISO_S, ISO_OY + (x * ISO_AY + y * ISO_BY) * ISO_S + z * ISO_S];
    }
    function isoPoly(pts) { return pts.map(p => p.join(',')).join(' '); }
    // Net rotation needed so the algorithm's slot always ends up rendered at the
    // canonical Front-Right corner (where the visible F and R faces meet).
    const SLOT_REFRAME_Y = { FR: 0, BR: 1, BL: 2, FL: 3 };

    // Complete facelet tables for all 8 corners / 12 edges (derived from cube-engine.js's
    // cornerFacelet/edgeFacelet). Needed because during an algorithm the tracked pair can
    // temporarily sit anywhere on the cube, not just the U layer.
    const CORNER_ALL = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
    const EDGE_ALL = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
    // Original (persistent) cubie IDs for each slot's target corner+edge — DFR=4/FR=8 etc.
    const SLOT_CUBIE = { FR: {c: 4, e: 8}, BR: {c: 7, e: 11}, FL: {c: 5, e: 9}, BL: {c: 6, e: 10} };

    function renderIsoF2L(entry) {
        let c, str, json;
        try {
            c = Cube.fromString(SOLVED);
            c.move(invertAlg(entry.alg));
            const k = SLOT_REFRAME_Y[entry.slot] || 0;
            if (k === 1) c.move('y');
            else if (k === 2) c.move('y2');
            else if (k === 3) c.move("y'");
            str = c.asString();
            json = c.toJSON();
        } catch (e) {
            return '<div class="algs-diagram-fallback">?</div>';
        }
        // Find where the tracked corner and edge (the physical pieces that belong in this slot)
        // currently sit — anywhere on the cube — so we know which piece to keep in full color.
        const target = SLOT_CUBIE[entry.slot] || SLOT_CUBIE.FR;
        let cornerPos = -1, edgePos = -1;
        for (let i = 0; i < 8; i++) { if (json.cp[i] === target.c) cornerPos = i; }
        for (let i = 0; i < 12; i++) { if (json.ep[i] === target.e) edgePos = i; }

        // Gray out every OTHER piece that originally belongs to the U layer (i.e. carries a
        // yellow sticker) — corner identities 0-3 and edge identities 0-3 are U-layer pieces.
        // D-layer pieces (identities 4-7) and E-slice edges (identities 8-11) have no yellow
        // sticker at all, so they stay in real color regardless of the current tracked pair.
        const grayed = new Set();
        for (let i = 0; i < 8; i++) {
            if (i === cornerPos) continue;
            if (json.cp[i] < 4) CORNER_ALL[i].forEach(f => grayed.add(f));
        }
        for (let i = 0; i < 12; i++) {
            if (i === edgePos) continue;
            if (json.ep[i] < 4) EDGE_ALL[i].forEach(f => grayed.add(f));
        }
        function pieceColor(idx) {
            if (grayed.has(idx)) return '#8a8a8a';
            return COLOR[str[idx]] || '#999';
        }
        let svg = `<svg viewBox="55 15 150 155" class="algs-diagram-svg" xmlns="http://www.w3.org/2000/svg">`;
        // TOP face (U): row = yi, col = xi
        for (let xi = 0; xi < 3; xi++) for (let yi = 0; yi < 3; yi++) {
            const idx = 0 + yi * 3 + xi;
            const poly = [isoPt(xi,yi,0), isoPt(xi+1,yi,0), isoPt(xi+1,yi+1,0), isoPt(xi,yi+1,0)];
            svg += `<polygon points="${isoPoly(poly)}" fill="${pieceColor(idx)}" stroke="#111" stroke-width="1"/>`;
        }
        // FRONT face (F): row = zi, col = xi, at y=3.
        for (let xi = 0; xi < 3; xi++) for (let zi = 0; zi < 3; zi++) {
            const idx = 18 + zi * 3 + xi;
            const color = pieceColor(idx);
            const poly = [isoPt(xi,3,zi), isoPt(xi+1,3,zi), isoPt(xi+1,3,zi+1), isoPt(xi,3,zi+1)];
            svg += `<polygon points="${isoPoly(poly)}" fill="${color}" stroke="#111" stroke-width="1"/>`;
        }
        // RIGHT face (R): row = zi, col = (2-yi), at x=3.
        for (let yi = 0; yi < 3; yi++) for (let zi = 0; zi < 3; zi++) {
            const idx = 9 + zi * 3 + (2 - yi);
            const color = pieceColor(idx);
            const poly = [isoPt(3,yi,zi), isoPt(3,yi+1,zi), isoPt(3,yi+1,zi+1), isoPt(3,yi,zi+1)];
            svg += `<polygon points="${isoPoly(poly)}" fill="${color}" stroke="#111" stroke-width="1"/>`;
        }
        svg += '</svg>';
        return svg;
    }

    // The state an algorithm solves, held as before its first move. Rotations and
    // wide turns move the centres, so the cube is turned first to bring them back.
    const TURNS = [];
    for (const a of ['', 'x', 'x2', "x'", 'z', "z'"]) for (const b of ['', 'y', 'y2', "y'"]) TURNS.push(`${a} ${b}`.trim());
    function solvedBy(alg) {
        const inverse = invertAlg(alg);
        for (const turn of TURNS) {
            const cube = new Cube();
            cube.move(`${turn} ${inverse}`.trim());
            if (cube.center.every((face, i) => face === i)) return cube;
        }
        return null;
    }

    // ===== Last slot together with the last layer: top, front and right faces,
    // and the upper stickers of the back and left faces laid out around the top =====
    const DIM = '#5d6675';
    const LAST_CORNERS = [0, 1, 2, 3, 4];
    function renderLastSlot(entry) {
        const cube = solvedBy(entry.alg);
        if (!cube) return '<div class="algs-diagram-fallback">?</div>';
        const { cp, co, ep, eo } = cube.toJSON(), str = cube.asString(), view = entry.view, color = {};
        // what: 'full' = all stickers, 'up' = only where the yellow one looks
        const paint = (cells, piece, turn, what) => cells.forEach((f, i) => {
            color[f] = what === 'full' ? COLOR[str[f]] : i === turn ? COLOR.U : DIM;
        });
        CORNER_ALL.forEach((cells, i) => {
            const last = cp[i] < 4;
            const what = view === 'twist' && LAST_CORNERS.includes(i) ? 'up' : last && view === 'orient' ? 'up' : 'full';
            paint(cells, cp[i], co[i], what);
        });
        EDGE_ALL.forEach((cells, i) => paint(cells, ep[i], eo[i], ep[i] < 4 && view !== 'full' ? 'up' : 'full'));
        return isoCube(f => color[f] || COLOR[str[f]]) + '</svg>';
    }

    // The cube itself; at(facelet) gives the colour. The caller closes the svg
    function isoCube(at, viewBox = '50 10 160 160') {
        const cell = (points, f) => `<polygon points="${isoPoly(points)}" fill="${at(f)}" stroke="#111" stroke-width="1" stroke-linejoin="round"/>`;
        let svg = `<svg viewBox="${viewBox}" class="algs-diagram-svg" xmlns="http://www.w3.org/2000/svg">`;
        for (let a = 0; a < 3; a++) {
            svg += cell([isoPt(a, -0.62, 0), isoPt(a + 1, -0.62, 0), isoPt(a + 1, -0.16, 0), isoPt(a, -0.16, 0)], 47 - a); // back
            svg += cell([isoPt(-0.62, a, 0), isoPt(-0.16, a, 0), isoPt(-0.16, a + 1, 0), isoPt(-0.62, a + 1, 0)], 36 + a); // left
            for (let b = 0; b < 3; b++) {
                svg += cell([isoPt(a, b, 0), isoPt(a + 1, b, 0), isoPt(a + 1, b + 1, 0), isoPt(a, b + 1, 0)], b * 3 + a); // top
                svg += cell([isoPt(a, 3, b), isoPt(a + 1, 3, b), isoPt(a + 1, 3, b + 1), isoPt(a, 3, b + 1)], 18 + b * 3 + a); // front
                svg += cell([isoPt(3, a, b), isoPt(3, a + 1, b), isoPt(3, a + 1, b + 1), isoPt(3, a, b + 1)], 9 + b * 3 + 2 - a); // right
            }
        }
        return svg;
    }

    // ===== Roux: the blocks are home, the M slice may stand anywhere =====
    const CORNERS_TOP = [0, 1, 2, 3], M_EDGES = [0, 1, 2, 3, 5, 7];
    const homeBlocks = cube => cube.center[1] === 1 && cube.center[4] === 4;
    function rouxState(entry, home) {
        const inverse = invertAlg(`${entry.alg}${entry.view === 'eolr' ? " U' M2 U" : ''}`);
        for (const turn of TURNS) {
            const cube = new Cube();
            cube.move(`${turn} ${inverse}`.trim());
            if (homeBlocks(cube) && home(cube)) return cube;
        }
        return null;
    }
    const inPlace = (cube, corners, edges) => corners.every(i => cube.cp[i] === i && !cube.co[i]) && edges.every(i => cube.ep[i] === i && !cube.eo[i]);

    // Bottom layer seen through the cube, same directions as the top view
    const BOTTOM = [33, 34, 35, 30, 31, 32, 27, 28, 29];
    function bottomPlan(at, x, y, s, columns = [0, 1, 2]) {
        let svg = svgRect(x - 1, y - 1, s * columns.length + 2, s * 3 + 2, '#111'); // white stickers stay visible on a light card
        BOTTOM.forEach((f, i) => {
            const col = columns.indexOf(i % 3);
            if (col >= 0) svg += svgRect(x + s * col, y + s * Math.floor(i / 3), s, s, at(f));
        });
        return svg;
    }

    // Last pair of the second block; the back slot is shown turned to the front
    function renderRouxPair(entry) {
        const back = entry.view === 'pair-back', bottom = entry.id.startsWith('SB');
        const cube = rouxState(entry, c => inPlace(c, back ? [4, 5, 6] : [5, 6, 7], back ? [4, 6, 8, 9, 10] : [4, 6, 9, 10, 11]));
        if (!cube) return '<div class="algs-diagram-fallback">?</div>';
        if (back) cube.move('y');
        const { cp, ep, center } = cube.toJSON(), str = cube.asString(), free = new Set();
        cp.forEach((piece, i) => { if (piece < 4) CORNER_ALL[i].forEach(f => free.add(f)); });
        const loose = bottom ? M_EDGES : CORNERS_TOP; // in Petrus only the last layer is free
        ep.forEach((piece, i) => { if (loose.includes(piece)) EDGE_ALL[i].forEach(f => free.add(f)); });
        if (bottom) center.forEach((face, i) => { if (face !== 1 && face !== 4) free.add(i * 9 + 4); });
        const at = f => free.has(f) ? DIM : COLOR[str[f]];
        if (!bottom) return isoCube(at) + '</svg>';
        let svg = isoCube(at, '50 10 172 172') + bottomPlan(at, 182, 145, 10);
        svg += back ? svgRect(174, 156, 5, 8, at(43)) + svgRect(215, 156, 5, 8, at(16)) : svgRect(193, 137, 8, 5, at(52));
        return svg + '</svg>';
    }

    // Petrus step 3: the 2x2x3 block in colour, edges that have to be turned over in pink
    const BAD = '#FF4FD8';
    function renderBadEdges(entry) {
        const cube = solvedBy(entry.alg);
        if (!cube) return '<div class="algs-diagram-fallback">?</div>';
        const { cp, ep, eo } = cube.toJSON(), str = cube.asString(), color = {};
        cp.forEach((piece, i) => { if (piece !== 5 && piece !== 6) CORNER_ALL[i].forEach(f => { color[f] = DIM; }); });
        ep.forEach((piece, i) => { if (![5, 6, 7, 9, 10].includes(piece)) EDGE_ALL[i].forEach(f => { color[f] = eo[i] ? BAD : DIM; }); });
        return isoCube(f => color[f] || COLOR[str[f]]) + '</svg>';
    }

    // CMLL: only the corners matter. Last six edges: top and, beside it, the M column of the bottom
    function renderRouxTop(entry) {
        const view = entry.view, last = view !== 'cmll' && view !== 'corners-top';
        const cube = rouxState(entry, c => inPlace(c, [4, 5, 6, 7], [4, 6, 8, 9, 10, 11]));
        if (!cube) return '<div class="algs-diagram-fallback">?</div>';
        const { cp, co, ep, eo, center } = cube.toJSON(), str = cube.asString(), color = {};
        const full = cells => cells.forEach(f => { color[f] = COLOR[str[f]]; });
        CORNERS_TOP.forEach(i => {
            if (!last || view === 'lr' || view === 'ep') full(CORNER_ALL[i]);
        });
        if (last) {
            M_EDGES.forEach(i => {
                const isLR = ep[i] === 0 || ep[i] === 2;
                if (view === 'ep' || (isLR && view !== 'eo')) return full(EDGE_ALL[i]);
                color[EDGE_ALL[i][eo[i]]] = COLOR.U;
            });
            [0, 3].forEach(i => { color[i * 9 + 4] = view === 'ep' ? COLOR[str[i * 9 + 4]] : COLOR.U; });
        }
        if (view === 'corners-top') [1, 3, 4, 5, 7].forEach(f => { color[f] = COLOR.U; });
        const at = f => color[f] || DIM;
        let svg = `<svg viewBox="${last ? '14 6 140 140' : '14 14 112 112'}" class="algs-diagram-svg" xmlns="http://www.w3.org/2000/svg">`;
        for (let i = 0; i < 9; i++) svg += svgRect(40 + 20 * U_COL[i], 40 + 20 * U_ROW[i], 20, 20, at(i));
        for (const [x, y, w, h, f] of BORDER) svg += svgRect(x, y, w, h, at(f));
        if (last) svg += bottomPlan(at, 130, 40, 20, [1]) + svgRect(131, 22, 18, 10, at(52)) + svgRect(131, 108, 18, 10, at(25));
        return svg + '</svg>';
    }

    function render(entry) {
        if (entry.slot) return renderIsoF2L(entry);
        if (!window.Cube) return '<div class="algs-diagram-fallback">3D</div>';
        if (/^pair/.test(entry.view)) return renderRouxPair(entry);
        if (entry.view === 'bad-edges') return renderBadEdges(entry);
        if (['cmll', 'corners-top', 'eo', 'eolr', 'lr', 'ep'].includes(entry.view)) return renderRouxTop(entry);
        if (entry.view && entry.view !== 'top') return renderLastSlot(entry);
        let c, str, json;
        try {
            if (entry.view) c = solvedBy(entry.alg);
            else {
                c = Cube.fromString(SOLVED);
                c.move(invertAlg(entry.alg));
            }
            str = c.asString();
            json = c.toJSON();
        } catch (e) {
            return '<div class="algs-diagram-fallback">?</div>';
        }
        // F2L: this diagram shows where the corner+edge pair currently sits in the top
        // layer before insertion (not a last-layer solved-state check like OLL/PLL).
        // (last-layer top-view diagram for OLL/PLL only — F2L uses renderIsoF2L above)

        let svg = `<svg viewBox="0 0 140 140" class="algs-diagram-svg" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <marker id="arrC-${entry.id}" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M0,0 L6,3 L0,6 Z" fill="#7a1020"/>
                </marker>
                <marker id="arrE-${entry.id}" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                    <path d="M0,0 L6,3 L0,6 Z" fill="#0d3b8c"/>
                </marker>
            </defs>`;

        // 3x3 grid (real colors from the pre-alg / recognition state)
        for (let i = 0; i < 9; i++) {
            const col = U_COL[i], row = U_ROW[i];
            const color = COLOR[str[i]] || '#999';
            svg += svgRect(40 + 20 * col, 40 + 20 * row, 20, 20, color);
        }
        // 12-segment border ring
        for (const [x, y, w, h, idx] of BORDER) {
            svg += svgRect(x, y, w, h, COLOR[str[idx]] || '#999');
        }

        // arrows for any corner/edge permutation (PLL) — corners in dark red, edges in dark blue
        // so double-cycle cases (e.g. G-perms) read as two distinct cycles instead of a tangled mess.
        for (let i = 0; i < 4; i++) {
            if (json.cp[i] !== i) {
                const [x1,y1] = cellCenter(CORNER_U_IDX[i]);
                const [x2,y2] = cellCenter(CORNER_U_IDX[json.cp[i]]);
                svg += svgArrow(x1, y1, x2, y2, 'arrC-' + entry.id, '#7a1020');
            }
        }
        for (let i = 0; i < 4; i++) {
            if (json.ep[i] !== i) {
                const [x1,y1] = cellCenter(EDGE_U_IDX[i]);
                const [x2,y2] = cellCenter(EDGE_U_IDX[json.ep[i]]);
                svg += svgArrow(x1, y1, x2, y2, 'arrE-' + entry.id, '#0d3b8c');
            }
        }

        svg += '</svg>';
        return svg;
    }

    return { render, invertAlg };
})();
