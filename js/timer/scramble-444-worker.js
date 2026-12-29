/* ============================================================
   Next Cube Pro -- 4x4 scrambles on their own thread

   Same 4x4 solver of cubing.js as before. It has a separate worker so that
   building its tables never holds up the scrambles of other puzzles.
   ============================================================ */

import { a as setInsideWorker } from '../../vendor/cubing-0.66.1/chunk-VO5UNQTR.js';
import { random444Scramble } from '../../vendor/cubing-0.66.1/search-dynamic-solve-4x4x4-KNSBAM7Q-TKRA3LGQ.js';

setInsideWorker(true); // the library refuses to search on the page's own thread

self.onmessage = async () => {
    try {
        const alg = await random444Scramble();
        self.postMessage({ scramble: alg.toString().split(/\s+/).filter(Boolean).join(' ') });
    } catch (err) {
        self.postMessage({ error: String(err) });
    }
};
