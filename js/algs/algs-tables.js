/* ============================================================
   Next Cube Pro -- lists of algorithms in the article of the page
   The names and the sequences stand in the page (tools/stamp.js); the
   pictures are drawn when a list is opened.
   ============================================================ */

document.addEventListener('toggle', async event => {
    const table = event.target;
    if (!table.open || !table.matches?.('.alg-table') || table.dataset.drawn) return;
    table.dataset.drawn = '1';
    try {
        await Later.load('algs');
    } catch {
        delete table.dataset.drawn; // no connection: the next time again
        return;
    }
    const entries = { OLL, PLL }[table.dataset.table];
    for (const row of table.querySelectorAll('[data-case]')) {
        row.firstElementChild.innerHTML = AlgsDiagram.render(entries.find(entry => entry.id === row.dataset.case));
    }
}, true);
