/* ============================================================
   Next Cube Pro -- scrambles

   Every scramble comes from cubing.js, the library used by the WCA's own
   tooling. It is kept in the project (vendor/cubing-0.66.1) and works
   without any other server. 2x2, 3x3, 4x4, Pyraminx and Skewb get true
   random-state scrambles; 5x5 and bigger and Megaminx get the random-move
   scrambles that the WCA prescribes for them.
   ============================================================ */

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

    // Our discipline keys -> WCA event ids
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

    // Loads the library once, with the first scramble.
    static _loadEngine() {
        if (!this._enginePromise) {
            this._enginePromise = import(new URL('vendor/cubing-0.66.1/scramble.js', document.baseURI).href);
            // Do not remember a failure: try again next time.
            this._enginePromise.catch(() => { this._enginePromise = null; });
        }
        return this._enginePromise;
    }

    // Returns the scramble, or null when the library could not be loaded.
    static async getScramble(discipline) {
        const eventId = this.WCA_EVENT_IDS[discipline] || '333';
        // Browsers do not run the library from a file opened by double click.
        if (location.protocol === 'file:') return null;
        for (const pause of [0, 1500, 5000]) {
            if (pause) await new Promise(resolve => setTimeout(resolve, pause));
            try {
                const engine = await this._loadEngine();
                const alg = await engine.randomScrambleForEvent(eventId);
                return alg.toString().split(/\s+/).filter(Boolean).join(' ');
            } catch (err) {
                console.error('Scramble not made:', err);
            }
        }
        return null;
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
