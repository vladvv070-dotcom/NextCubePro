/* ============================================================
   Next Cube Pro -- scrambles

   Every scramble comes from cubing.js, the library used by the WCA's own
   tooling. It is kept in the project (vendor/cubing-0.66.1) and works
   without any other server. 2x2, 3x3, 4x4, Pyraminx and Skewb get true
   random-state scrambles, and so do Square-1 and Clock; 5x5 and bigger and Megaminx get the random-move
   scrambles that the WCA prescribes for them.

   4x4 is the only slow one: the library first builds a table of 31 million
   positions (seconds, again on every visit) and then searches for up to a
   second. So a few 4x4 scrambles are always kept ready, see Scramble444.
   ============================================================ */

// Address of the worker, with the version of this file so that updates reach it.
const SCRAMBLE_444_WORKER = document.currentScript.src.replace('scrambles.js', 'scramble-444-worker.js');

const Scramble444 = {
    KEY: 'readyScrambles444',
    SIZE: 10,
    _worker: null,
    _busy: false,
    _broken: false,    // the worker cannot run in this browser
    _used: false,      // 4x4 was asked for on this visit
    _waiting: [],      // requests that came while nothing was ready

    _ready() {
        const list = AppStorage.getJSON(this.KEY, []);
        return Array.isArray(list) ? list.filter(s => typeof s === 'string' && s) : [];
    },

    // A ready scramble at once, or the next one the worker makes.
    get() {
        this._used = true;
        const ready = this._ready(), scramble = ready.shift();
        if (scramble && AppStorage.setJSON(this.KEY, ready)) {
            this.fill();
            return Promise.resolve(scramble);
        }
        return new Promise((resolve, reject) => {
            this._waiting.push({ resolve, reject });
            this.fill();
        });
    },

    // Makes scrambles one by one, on another thread, until enough are ready.
    fill() {
        if (this._busy) return;
        if (this._broken) return this._fail(new Error('no 4x4 worker'));
        if (!this._waiting.length && this._ready().length >= this.SIZE) {
            if (!this._used) this._stop(); // frees the memory of the tables
            return;
        }
        try {
            if (!this._worker) {
                this._worker = new Worker(SCRAMBLE_444_WORKER, { type: 'module' });
                this._worker.onmessage = e => this._made(e.data);
                this._worker.onerror = e => this._fail(e);
            }
            this._busy = true;
            this._worker.postMessage('next');
        } catch (err) {
            this._fail(err);
        }
    },

    _made({ scramble, error }) {
        if (!scramble) return this._fail(error);
        this._busy = false;
        if (this._waiting.length) {
            // Only the last request is still shown on the screen, the others are outdated.
            this._waiting.splice(0).forEach(w => w.resolve(scramble));
        } else if (!AppStorage.setJSON(this.KEY, this._ready().concat(scramble))) {
            return; // the browser does not let us store anything
        }
        this.fill();
    },

    _fail(err) {
        this._broken = true;
        this._stop();
        this._waiting.splice(0).forEach(w => w.reject(err));
    },

    _stop() {
        this._worker?.terminate();
        this._worker = null;
        this._busy = false;
    }
};

// Prepare them in advance, once the page itself has settled.
if (location.protocol !== 'file:') {
    window.addEventListener('load', () => setTimeout(() => Scramble444.fill(), 2000));
}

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
            '3x3oh':    { label: '3x3 OH'    },
            '3x3bld':   { label: '3x3 BLD'   },
            'sq1':      { label: 'Square-1'  },
            'clock':    { label: 'Clock'     },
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
            '3x3oh':    '333oh',
            '3x3bld':   '333bf',
            'sq1':      'sq1',
            'clock':    'clock',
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
        if (discipline === '4x4') {
            try {
                return await Scramble444.get();
            } catch (err) {
                console.warn('4x4 worker did not start, using the library directly:', err);
            }
        }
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
