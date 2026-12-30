/* ============================================================
   Next Cube Pro -- algorithm trainer: which cases are weak
   Per case: { count, total, best } as before, and `recent`, the last
   attempts: [seconds, 1 if the algorithm had to be looked up].
   ============================================================ */

const AlgsMemory = (() => {
    const KEY = 'algsTrainerStats', KEEP = 12;
    const all = () => AppStorage.getJSON(KEY, {});

    function add(id, seconds, peeked) {
        const stats = all(), item = stats[id] || { count: 0, total: 0, best: null };
        item.count++;
        item.total += seconds;
        if (item.best === null || seconds < item.best) item.best = seconds;
        item.recent = [...(item.recent || []), [Math.round(seconds * 100) / 100, peeked ? 1 : 0]].slice(-KEEP);
        item.last = Date.now();
        stats[id] = item;
        AppStorage.setJSON(KEY, stats);
    }

    // The last five attempts tell how the case goes now
    function look(item) {
        if (!item?.count) return null;
        const recent = (item.recent || []).slice(-5);
        return {
            count: item.count, best: item.best, last: item.last || 0,
            average: recent.length ? recent.reduce((sum, [time]) => sum + time, 0) / recent.length : item.total / item.count,
            peeks: recent.length ? recent.filter(([, peeked]) => peeked).length / recent.length : 0
        };
    }

    // For a list of cases: id -> { ..., slow: how many times slower than usual, weak }
    function review(entries) {
        const stats = all(), looks = new Map(entries.map(entry => [entry.id, look(stats[entry.id])]));
        const known = [...looks.values()].filter(Boolean), sorted = known.map(item => item.average).sort((a, b) => a - b);
        const usual = sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : 0;
        for (const item of known) {
            item.slow = usual ? item.average / usual : 1;
            item.weak = item.peeks >= 0.4 || (known.length >= 3 && item.slow >= 1.25);
        }
        return looks;
    }

    // The bigger the number, the sooner the case comes again
    function weight(item) {
        if (!item) return 3;
        const days = item.last ? (Date.now() - item.last) / 86400000 : 3;
        return Math.min(6, Math.max(0.35, item.slow ** 2)) + item.peeks * 4 + Math.min(2, days / 3);
    }

    // before: ids of the last cases, they do not come at once again
    function pick(pool, before) {
        const rest = pool.filter(entry => !before.slice(-Math.min(3, pool.length - 1)).includes(entry.id));
        const list = pool.length > 1 ? rest : pool, looks = review(pool);
        const weights = list.map(entry => weight(looks.get(entry.id)));
        let point = Math.random() * weights.reduce((sum, value) => sum + value, 0);
        return list[weights.findIndex(value => (point -= value) < 0)] || list[list.length - 1];
    }

    return { add, review, weight, pick };
})();
window.AlgsMemory = AlgsMemory;
