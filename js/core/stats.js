/* ============================================================
   Next Cube Pro -- statistics math
   Averages used by the timer, the charts and the achievements.
   An average of N drops the best and the worst 5% of the solves, at
   least one on each side (1 of 5 and of 12, 3 of 50, 5 of 100). A DNF
   counts as the worst; more DNFs than are dropped make the whole
   average DNF (null here).
   ============================================================ */

const CubeStats = {
    // Final result of a solve in seconds; Infinity for a DNF.
    result(solve) {
        return solve.dnf ? Infinity : solve.time + (solve.penalty || 0);
    },

    // WCA 9f1: measured times are cut, not rounded, to hundredths.
    truncate(seconds) {
        return Math.floor(seconds * 100 + 1e-6) / 100;
    },

    average(results) {
        const sorted = Float64Array.from(results).sort();
        return this._trimmedMean(sorted);
    },

    _trimmedMean(sorted) {
        const n = sorted.length;
        const cut = Math.ceil(n * 0.05);
        if (n < 3 || sorted[n - 1 - cut] === Infinity) return null;
        let sum = 0;
        for (let i = cut; i < n - cut; i++) sum += sorted[i];
        return sum / (n - 2 * cut);
    },

    // out[i] = average of results[i .. i+count-1], null if DNF or incomplete.
    // Keeps one sorted window instead of re-sorting every slice, so it stays
    // fast for histories of many thousands of solves.
    rolling(results, count) {
        const out = new Array(results.length).fill(null);
        if (results.length < count) return out;
        const find = value => {
            let low = 0, high = window_.length;
            while (low < high) {
                const middle = (low + high) >> 1;
                if (window_[middle] < value) low = middle + 1; else high = middle;
            }
            return low;
        };
        const window_ = Array.from(results.slice(0, count)).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
        out[0] = this._trimmedMean(window_);
        for (let i = 1; i + count <= results.length; i++) {
            window_.splice(find(results[i - 1]), 1);
            window_.splice(find(results[i + count - 1]), 0, results[i + count - 1]);
            out[i] = this._trimmedMean(window_);
        }
        return out;
    },

    // Smallest non-null value, or null. (Not Math.min(...list): spreading a
    // very long list overflows the call stack.)
    min(values) {
        let best = null;
        for (const value of values) if (value !== null && value !== Infinity && (best === null || value < best)) best = value;
        return best;
    }
};

window.CubeStats = CubeStats;
