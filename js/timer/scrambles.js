/* ============================================================
   Next Cube Pro -- scrambles
   ============================================================ */

// ══════════════════════════════════════════════════════════════
// WCA-Compatible Scramble Engine  (CubeTimer 0.9.1)
// Inspired by TNoodle architecture — strategy pattern per discipline
// ══════════════════════════════════════════════════════════════

// ── Utility ──────────────────────────────────────────────────
const _rnd = (n) => Math.floor(Math.random() * n);

const _pick = (arr) => arr[_rnd(arr.length)];

// ── Base: WCA Cube Generator ──────────────────────────────────
// Core WCA rule: faces grouped by axis.
// After a move on axis X, the NEXT move on axis X must be the opposite face.
// After that, no further move on axis X until a different axis is used.
// This exactly mirrors TNoodle's cube scramble model.
class WCA_CubeGenerator {
    // Subclasses define face groups and slice moves
    static get FACE_GROUPS() {
        // [ [face1, face2], ... ] — face1 and face2 share the same axis
        return [ ['R','L'], ['U','D'], ['F','B'] ];
    }

    // Outer-layer modifiers (WCA standard)
    static get OUTER_MODS() { return ["", "'", "2"]; }

    // Wide-move layers and their modifier sets (overridden in big-cube subclasses)
    static get WIDE_MOVES() { return []; }

    // Total scramble length
    static get LENGTH() { return 20; }

    static generate() {
        const groups = this.FACE_GROUPS;
        const outerMods = this.OUTER_MODS;
        const wideMoves = this.WIDE_MOVES;
        const length = this.LENGTH;

        // Map each face to its group index and partner
        const faceGroup = {};   // face -> groupIndex
        const facePartner = {}; // face -> opposite face in group
        groups.forEach(([a, b], idx) => {
            faceGroup[a] = idx;  faceGroup[b] = idx;
            facePartner[a] = b;  facePartner[b] = a;
        });

        const allFaces = groups.flat();
        const result = [];

        let lastGroupIdx = -1;   // axis used in last move
        let lastFace = '';       // exact face used in last move
        let sameAxisCount = 0;   // consecutive moves on same axis

        for (let i = 0; i < length; i++) {
            let face;

            // Try to pick a valid face
            const available = allFaces.filter(f => {
                const gIdx = faceGroup[f];
                if (gIdx !== lastGroupIdx) return true;          // different axis → always ok
                if (sameAxisCount >= 2) return false;            // 3rd move on same axis → forbidden
                if (f === lastFace) return false;                // same face → forbidden
                if (f === facePartner[lastFace]) return true;    // opposite face → ok (once)
                return false;
            });

            if (available.length === 0) {
                // Fallback: pick any face from a different axis
                const otherGroups = allFaces.filter(f => faceGroup[f] !== lastGroupIdx);
                face = _pick(otherGroups.length ? otherGroups : allFaces);
            } else {
                face = _pick(available);
            }

            const gIdx = faceGroup[face];
            if (gIdx === lastGroupIdx) {
                sameAxisCount++;
            } else {
                sameAxisCount = 1;
            }
            lastGroupIdx = gIdx;
            lastFace = face;

            // Wide move chance (for big cubes): decide if this face gets a wide variant
            const wideForFace = wideMoves.filter(w => w.face === face);
            let moveStr;
            if (wideForFace.length && Math.random() < wideForFace[0].chance) {
                const w = _pick(wideForFace);
                const layer = _pick(w.layers); // e.g. 'Rw', '3Rw', '2Uw' — already contains 'w'
                const mod = _pick(outerMods);  // '', "'", '2'
                moveStr = layer + mod;          // correct: 'Rw', 'Rw\'', 'Rw2', '3Rw2' etc.
            } else {
                moveStr = face + _pick(outerMods);
            }

            result.push(moveStr);
        }

        return result.join(' ');
    }
}

// ── 3×3 ──────────────────────────────────────────────────────
// WCA: 20 moves, no same-axis triple, standard outer moves only
class WCA_3x3 extends WCA_CubeGenerator {
    static get LENGTH() { return 20; }
}

// ── 2×2 ──────────────────────────────────────────────────────
// WCA: 9–11 moves, only 3 independent faces (R,U,F)
// (L,D,B are equivalent by symmetry; 2x2 is solved in one corner's reference)
class WCA_2x2 extends WCA_CubeGenerator {
    static get FACE_GROUPS() { return [ ['R'], ['U'], ['F'] ]; } // single-face groups
    static get LENGTH() { return 10; }

    static generate() {
        const faces = ['R','U','F'];
        const mods  = ["","'","2"];
        const result = [];
        let last = '';
        for (let i = 0; i < this.LENGTH; i++) {
            let f;
            do { f = _pick(faces); } while (f === last);
            result.push(f + _pick(mods));
            last = f;
        }
        return result.join(' ');
    }
}

// ── 4×4 ──────────────────────────────────────────────────────
// WCA: 40–45 moves. Outer moves + one inner-slice layer per axis (2-3 = Rw/Uw etc)
// Wide moves use Rw notation (2-slice wide = Rw, same as 2Rw).
class WCA_4x4 extends WCA_CubeGenerator {
    static get LENGTH() { return 40; }
    static get WIDE_MOVES() {
        return [
            { face: 'R', layers: ['Rw'],  chance: 0.45 },
            { face: 'L', layers: ['Rw'],  chance: 0.30 },
            { face: 'U', layers: ['Uw'],  chance: 0.45 },
            { face: 'D', layers: ['Uw'],  chance: 0.30 },
            { face: 'F', layers: ['Fw'],  chance: 0.35 },
            { face: 'B', layers: ['Fw'],  chance: 0.25 },
        ];
    }
}

// ── 5×5 ──────────────────────────────────────────────────────
// WCA: 60 moves. Outer + Rw (2-slice) + 3Rw (3-slice inner)
class WCA_5x5 extends WCA_CubeGenerator {
    static get LENGTH() { return 60; }
    static get WIDE_MOVES() {
        return [
            { face: 'R', layers: ['Rw', '3Rw'], chance: 0.5 },
            { face: 'L', layers: ['Rw', '3Rw'], chance: 0.35 },
            { face: 'U', layers: ['Uw', '3Uw'], chance: 0.5 },
            { face: 'D', layers: ['Uw', '3Uw'], chance: 0.35 },
            { face: 'F', layers: ['Fw', '3Fw'], chance: 0.4 },
            { face: 'B', layers: ['Fw', '3Fw'], chance: 0.3 },
        ];
    }
}

// ── 6×6 ──────────────────────────────────────────────────────
// WCA: 80 moves. Outer + 2Rw + 3Rw
class WCA_6x6 extends WCA_CubeGenerator {
    static get LENGTH() { return 80; }
    static get WIDE_MOVES() {
        return [
            { face: 'R', layers: ['2Rw', '3Rw'], chance: 0.5 },
            { face: 'L', layers: ['2Rw', '3Rw'], chance: 0.35 },
            { face: 'U', layers: ['2Uw', '3Uw'], chance: 0.5 },
            { face: 'D', layers: ['2Uw', '3Uw'], chance: 0.35 },
            { face: 'F', layers: ['2Fw', '3Fw'], chance: 0.4 },
            { face: 'B', layers: ['2Fw', '3Fw'], chance: 0.3 },
        ];
    }
}

// ── 7×7 ──────────────────────────────────────────────────────
// WCA: 100 moves. Outer + 2Rw + 3Rw + 4Rw
class WCA_7x7 extends WCA_CubeGenerator {
    static get LENGTH() { return 100; }
    static get WIDE_MOVES() {
        return [
            { face: 'R', layers: ['2Rw', '3Rw', '4Rw'], chance: 0.55 },
            { face: 'L', layers: ['2Rw', '3Rw', '4Rw'], chance: 0.4 },
            { face: 'U', layers: ['2Uw', '3Uw', '4Uw'], chance: 0.55 },
            { face: 'D', layers: ['2Uw', '3Uw', '4Uw'], chance: 0.4 },
            { face: 'F', layers: ['2Fw', '3Fw', '4Fw'], chance: 0.45 },
            { face: 'B', layers: ['2Fw', '3Fw', '4Fw'], chance: 0.35 },
        ];
    }
}

// ── Pyraminx ─────────────────────────────────────────────────
// WCA: 11 moves total.
// Main moves: U L R B (tips optional, appended at end)
// No same-face repeat. Tips: u l r b (1 move each, random inclusion)
class WCA_Pyraminx {
    static generate() {
        const mainFaces = ['U','L','R','B'];
        const mods = ["", "'"];
        const tipFaces = ['u','l','r','b'];

        // 9 main moves (avoiding same face twice in a row)
        const moves = [];
        let last = '';
        for (let i = 0; i < 9; i++) {
            let f;
            do { f = _pick(mainFaces); } while (f === last);
            moves.push(f + _pick(mods));
            last = f;
        }

        // 0–2 random tip moves (WCA allows 0–4 but avg is ~1–2)
        const tipCount = _rnd(3); // 0,1,2
        const shuffledTips = [...tipFaces].sort(() => Math.random() - 0.5).slice(0, tipCount);
        const tipMoves = shuffledTips.map(t => t + _pick(mods));

        return [...moves, ...tipMoves].join(' ');
    }
}

// ── Skewb ────────────────────────────────────────────────────
// WCA: 11 moves. 4 independent corner moves: R L U B (no same-face repeat)
// Skewb moves act on corners, not faces.
class WCA_Skewb {
    static generate() {
        const faces = ['R','L','U','B'];
        const mods = ["", "'"];
        const result = [];
        let last = '';
        for (let i = 0; i < 11; i++) {
            let f;
            do { f = _pick(faces); } while (f === last);
            result.push(f + _pick(mods));
            last = f;
        }
        return result.join(' ');
    }
}

// ── Megaminx ─────────────────────────────────────────────────
// WCA official notation: rows of alternating R++/R--/D++/D-- ×5 + U/U' turn
// 7 rows × (5 face moves + 1 turn) = 42 visible moves displayed in 7 lines
class WCA_Megaminx {
    static generate() {
        const rMoves = ['R++', 'R--'];
        const dMoves = ['D++', 'D--'];
        const turns  = ['U',   "U'"];
        const rows = 7;
        const lines = [];

        for (let r = 0; r < rows; r++) {
            const row = [];
            // Alternate R/D moves: R D R D R, then turn
            for (let i = 0; i < 5; i++) {
                row.push(i % 2 === 0 ? _pick(rMoves) : _pick(dMoves));
            }
            row.push(_pick(turns));
            lines.push(row.join(' '));
        }

        return lines.join('\n');
    }
}

// ══════════════════════════════════════════════════════════════
// ScrambleGenerator — public API / strategy router
// Keeps getLabel() and DISCIPLINES for UI / session display
// ══════════════════════════════════════════════════════════════
class ScrambleGenerator {
    // Discipline registry — used for labels + UI dropdown
    static get DISCIPLINES() {
        return {
            '3x3':      { label: '3x3 Cube'  },
            '2x2':      { label: '2x2 Cube'  },
            '4x4':      { label: '4x4 Cube'  },
            '5x5':      { label: '5x5 Cube'  },
            '6x6':      { label: '6x6 Cube'  },
            '7x7':      { label: '7x7 Cube'  },
            'pyraminx': { label: 'Pyraminx'  },
            'skewb':    { label: 'Skewb'     },
            'megaminx': { label: 'Megaminx'  },
        };
    }

    // Maps our internal discipline keys to the WCA event IDs used by
    // cubing.js (https://github.com/cubing/cubing.js), the scramble
    // library maintained by a WCA Board member and used by the WCA's
    // own tooling. For 2x2/3x3/4x4/pyraminx/skewb it generates true
    // random-state scrambles (same method as the official TNoodle
    // program); for 5x5+ and megaminx it uses WCA's specified
    // random-move algorithms — i.e. exactly what a real competition uses.
    static get WCA_EVENT_IDS() {
        return {
            '3x3':      '333',
            '2x2':      '222',
            '4x4':      '444',
            '5x5':      '555',
            '6x6':      '666',
            '7x7':      '777',
            'pyraminx': 'pyram',
            'skewb':    'skewb',
            'megaminx': 'minx',
        };
    }

    // Strategy map — discipline key → local fallback generator class
    // (only used if the cubing.js engine fails to load, e.g. offline)
    static get STRATEGIES() {
        return {
            '3x3':      WCA_3x3,
            '2x2':      WCA_2x2,
            '4x4':      WCA_4x4,
            '5x5':      WCA_5x5,
            '6x6':      WCA_6x6,
            '7x7':      WCA_7x7,
            'pyraminx': WCA_Pyraminx,
            'skewb':    WCA_Skewb,
            'megaminx': WCA_Megaminx,
        };
    }

    // Lazily loads the cubing.js scramble module once and reuses it.
    static _loadEngine() {
        if (location.protocol === 'file:') {
            return Promise.reject(new Error('file-protocol'));
        }
        if (!this._enginePromise) {
            this._enginePromise = import('https://cdn.cubing.net/v0/js/cubing/scramble');
            // Do not remember a failure: try again for the next scramble.
            this._enginePromise.catch(() => { this._enginePromise = null; });
        }
        return this._enginePromise;
    }

    // Public API — used by CubeTimer.generateScramble().
    // Async: returns Promise<string>. Tries the real WCA engine first,
    // falls back to the local approximate generator if that's unavailable
    // (e.g. no internet connection).
    static async getScramble(discipline) {
        const eventId = this.WCA_EVENT_IDS[discipline] || '333';
        try {
            // A stalled connection must not leave the user without a scramble.
            const alg = await Promise.race([
                this._loadEngine().then(engine => engine.randomScrambleForEvent(eventId)),
                new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 12000))
            ]);
            return this._normalize(alg.toString());
        } catch (err) {
            if (err?.message !== 'file-protocol') {
                console.error('WCA scramble engine unavailable, using local fallback generator:', err);
            }
            return this._fallbackScramble(discipline);
        }
    }

    // Local approximate generator (random-move, not random-state) — only
    // used as an offline fallback when the real engine can't be loaded.
    static _fallbackScramble(discipline) {
        const strategy = this.STRATEGIES[discipline] || WCA_3x3;
        return this._normalize(strategy.generate());
    }

    // Defensive normalizer — catches any remaining malformed wide-move tokens
    // Valid wide-move pattern: optional-digit + Face + w + optional-modifier
    // e.g. Rw, Rw', Rw2, 3Rw, 3Rw', 2Uw2
    static _normalize(scramble) {
        return scramble.split(/[ \n]+/).map(token => {
            if (!token) return null;
            // Only invalid pattern is double-w (ww) — fix by collapsing
            if (/ww+/.test(token)) {
                token = token.replace(/ww+/g, 'w');
            }
            return token;
        }).filter(Boolean).join(' ');
    }

    // Display label for badge / dropdown
    static getLabel(discipline) {
        return (this.DISCIPLINES[discipline] || { label: discipline }).label;
    }

    // All registered discipline keys
    static get keys() {
        return Object.keys(this.DISCIPLINES);
    }
}
