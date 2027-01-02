/* ============================================================
   Next Cube Pro -- marks of solves: where the seconds go
   After a solve one press says what went wrong: "F2L", "got stuck".
   The statistics compare these solves with the usual ones around them
   and tell what every mistake costs.
   Kept in solve.tags: ids from the lists below, own ones as "#text".
   ============================================================ */

const SolveTags = (() => {
    const SETS = {
        cfop: { quick: ['cross', 'f2l', 'oll', 'pll', 'stuck'], more: ['lockup', 'xcross', 'ollskip', 'pllskip', 'lucky'] },
        big: { quick: ['centers', 'edges', 'oll', 'pll', 'stuck'], more: ['cross', 'f2l', 'parity', 'lockup', 'lucky'] },
        blind: { quick: ['memo', 'exec', 'stuck'], more: ['lockup', 'lucky'] },
        other: { quick: ['mistake', 'stuck', 'lockup', 'lucky'], more: [] }
    };
    const LUCK = new Set(['xcross', 'ollskip', 'pllskip', 'lucky', 'parity']); // not a mistake
    const KNOWN = new Set(Object.values(SETS).flatMap(({ quick, more }) => [...quick, ...more]));
    const OWN_MAX = 8, OWN_LENGTH = 20;
    const ENOUGH = 3, USUAL = 5, NEAR = 20; // solves with a mark, without one, and how many of these are compared

    const setOf = discipline => /^3x3(oh)?$/.test(discipline) ? SETS.cfop : discipline === '3x3bld' ? SETS.blind
        : /^[4-7]x[4-7]$/.test(discipline) ? SETS.big : SETS.other;
    const isOwn = tag => tag.startsWith('#');
    const name = tag => isOwn(tag) ? tag.slice(1) : tr(`tag_${tag}`);
    const own = () => window.settingsManager?.settings.ownTags || [];

    // From a file or another device: only what this site could have written
    function clean(tags) {
        if (!Array.isArray(tags)) return [];
        return [...new Set(tags.filter(tag => typeof tag === 'string' && (KNOWN.has(tag) || /^#\S/.test(tag) && tag.length <= OWN_LENGTH + 1)))].slice(0, 12);
    }

    function toggle(solve, tag) {
        const tags = clean(solve.tags);
        timer._changeSolve(solve, { tags: tags.includes(tag) ? tags.filter(item => item !== tag) : [...tags, tag] });
    }

    // For the files of other timers, which only know a note
    const withNote = solve => [solve.note, ...clean(solve.tags).map(tag => `#${name(tag).replace(/\s+/g, '_')}`)].filter(Boolean).join(' ');

    const words = solve => clean(solve.tags).map(name).join(' ').toLowerCase();

    const button = (tag, tags, key = '') => `<button type="button" class="tag-chip${LUCK.has(tag) ? ' is-luck' : ''}" data-tag="${escapeHtml(tag)}" aria-pressed="${tags.includes(tag)}"${key ? ` title="${key}"` : ''}>${escapeHtml(name(tag))}</button>`;
    const labels = solve => clean(solve.tags).map(tag => `<span class="tag-label${LUCK.has(tag) ? ' is-luck' : ''}">${escapeHtml(name(tag))}</span>`).join('');

    // ── Under the digits, until the next solve begins ──

    let last = null; // id of the solve
    const current = () => last && timer.solves.find(solve => solve.id === last) || null;
    const quick = () => setOf(timer.sessions[timer.currentSessionId]?.discipline || '3x3').quick;

    function solved(solve) {
        last = window.settingsManager.settings.solveTags === false ? null : solve.id;
        render();
    }

    function forget() {
        if (!last) return;
        last = null;
        render();
    }

    function render() {
        const box = DOM('solveTags'), solve = current();
        box.classList.toggle('hidden', !solve);
        if (!solve) return;
        const tags = clean(solve.tags), shown = quick(), more = tags.filter(tag => !shown.includes(tag)).length;
        box.querySelector('.solve-tags-list').innerHTML = shown.map((tag, i) => button(tag, tags, i + 1)).join('')
            + `<button type="button" class="tag-chip" data-tags-more aria-pressed="${more > 0}" aria-label="${escapeHtml(tr('tagsMore'))}" title="${escapeHtml(tr('tagsMore'))}">${more ? `+${more}` : '…'}</button>`;
    }

    // Keys 1, 2, 3...
    function press(number) {
        const solve = current(), tag = quick()[number - 1];
        if (!solve || !tag) return false;
        toggle(solve, tag);
        return true;
    }

    // ── The card of a solve ──

    function renderCard(solve, session) {
        const tags = clean(solve.tags), { quick, more } = setOf(session.discipline || '3x3');
        const mine = [...new Set([...own(), ...tags.filter(isOwn)])];
        const offered = new Set([...quick, ...more]), strange = tags.filter(tag => !isOwn(tag) && !offered.has(tag));
        DOM('solveCardTags').innerHTML = [...quick, ...more, ...strange].map(tag => button(tag, tags)).join('')
            + mine.map(tag => `<span class="tag-own">${button(tag, tags)}${tags.includes(tag) ? '' : `<button type="button" class="tag-remove" data-tag-remove="${escapeHtml(tag)}" aria-label="${escapeHtml(tr('tagRemove', { name: name(tag) }))}">×</button>`}</span>`).join('')
            + (own().length < OWN_MAX ? `<button type="button" class="tag-chip is-new" data-tag-new>+ ${escapeHtml(tr('tagOwn'))}</button>` : '');
    }

    function keepOwn(tags) {
        settingsManager.settings.ownTags = tags;
        settingsManager.saveSettings();
    }

    async function addOwn(id) {
        const text = await AppWindows.prompt(tr('tagOwnTitle'), '', { text: tr('tagOwnText'), okText: tr('tagAdd') });
        const value = (text || '').replace(/^#+/, '').replace(/\s+/g, ' ').trim().slice(0, OWN_LENGTH).trim();
        if (!value) return;
        const tag = own().find(item => item.toLowerCase() === `#${value}`.toLowerCase()) || `#${value}`;
        if (!own().includes(tag)) keepOwn([...own(), tag]);
        // A sync may have replaced the solve while the person was typing
        const solve = timer.solves.find(item => item.id === id);
        if (solve && !clean(solve.tags).includes(tag)) toggle(solve, tag);
        timer._renderSolveCard();
    }

    // ── What a mark costs ──

    // Inverse of a small matrix (Gauss and Jordan)
    function inverse(matrix) {
        const size = matrix.length, rows = matrix.map((row, i) => [...row, ...row.map((_, k) => Number(i === k))]);
        for (let i = 0; i < size; i++) {
            const best = rows.reduce((top, row, k) => k >= i && Math.abs(row[i]) > Math.abs(rows[top][i]) ? k : top, i);
            [rows[i], rows[best]] = [rows[best], rows[i]];
            const lead = rows[i][i];
            rows[i] = rows[i].map(value => value / lead);
            rows.forEach((row, k) => { if (k !== i) rows[k] = row.map((value, at) => value - row[i] * rows[i][at]); });
        }
        return rows.map(row => row.slice(size));
    }

    // solves: newest first. Every marked solve is compared with the unmarked ones around
    // it, so getting faster over the months does not count as a mistake. Several marks on
    // one solve share its loss: the costs that fit all the solves best (least squares).
    function costs(solves) {
        const count = new Map(), all = solves.map(solve => ({ tags: clean(solve.tags), time: CubeStats.result(solve) }));
        for (const { tags } of all) for (const tag of tags) count.set(tag, (count.get(tag) || 0) + 1);
        const done = all.filter(({ time }) => Number.isFinite(time));
        const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length;
        const usual = done.flatMap(({ tags }, i) => tags.length ? [] : [i]), marked = done.flatMap(({ tags }, i) => tags.length ? [i] : []);
        const result = { solves: solves.length, marked: all.filter(({ tags }) => tags.length).length, usual: usual.length, mean: done.length ? mean(done.map(({ time }) => time)) : null, without: null, tags: [] };
        const ids = [...count.keys()], timed = ids.filter(tag => marked.some(i => done[i].tags.includes(tag)));

        const found = new Map();
        if (usual.length >= USUAL && timed.length) {
            let from = 0;
            const around = i => { // the unmarked solves nearest to this one
                while (from + NEAR < usual.length && Math.abs(usual[from + NEAR] - i) < Math.abs(usual[from] - i)) from++;
                return usual.slice(from, from + NEAR).map(at => done[at].time);
            };
            const rows = marked.map(i => ({ has: timed.map(tag => Number(done[i].tags.includes(tag))), loss: done[i].time - mean(around(i)) }));
            // The small addition: marks that always come together share the loss equally
            const turned = inverse(timed.map((_, a) => timed.map((_, b) => rows.reduce((sum, { has }) => sum + has[a] * has[b], a === b ? 0.001 : 0))));
            const right = timed.map((_, a) => rows.reduce((sum, { has, loss }) => sum + has[a] * loss, 0));
            const cost = turned.map(row => row.reduce((sum, value, b) => sum + value * right[b], 0));
            from = 0;
            const spread = [...rows.map(({ has, loss }) => loss - has.reduce((sum, value, a) => sum + value * cost[a], 0)), ...usual.map(i => done[i].time - mean(around(i)))];
            const variance = spread.reduce((sum, value) => sum + value ** 2, 0) / Math.max(1, spread.length - timed.length - 1);
            timed.forEach((tag, a) => found.set(tag, { cost: cost[a], error: Math.sqrt(variance * turned[a][a]), timed: rows.filter(({ has }) => has[a]).length }));
        }
        for (const tag of ids) {
            const { cost = 0, error = 0, timed = 0 } = found.get(tag) || {};
            const state = timed < ENOUGH ? 'few' : Math.abs(cost) < error * 1.5 ? 'unclear' : 'known';
            result.tags.push({ tag, kind: isOwn(tag) ? 'own' : LUCK.has(tag) ? 'luck' : 'mistake', count: count.get(tag), timed, state, cost, total: cost * timed });
        }
        result.tags.sort((a, b) => (b.state === 'known') - (a.state === 'known') || Math.abs(b.total) - Math.abs(a.total) || b.count - a.count);
        const lost = result.tags.filter(({ kind, state, cost }) => kind === 'mistake' && state === 'known' && cost > 0);
        if (lost.length) result.without = result.mean - lost.reduce((sum, { total }) => sum + total, 0) / done.length;
        return result;
    }

    // ── Statistics ──

    function renderStats(solves) {
        const data = costs(solves), time = value => timer.formatTime(value), box = DOM('tagsBody');
        DOM('tagsEmpty').classList.toggle('hidden', data.marked > 0);
        box.classList.toggle('hidden', !data.marked);
        if (!data.marked) return;
        const cards = [[tr('tagsNow'), time(data.mean ?? 0)], ...(data.without === null ? [] : [[tr('tagsWithout'), time(data.without), 'is-better']]), [tr('tagsMarked'), `${data.marked} / ${data.solves}`]];
        const mistakes = data.tags.filter(({ kind }) => kind === 'mistake'), worst = mistakes.find(({ state, cost }) => state === 'known' && cost > 0);
        const most = Math.max(...data.tags.map(({ state, total }) => state === 'known' ? Math.abs(total) : 0), 0.01);
        const signed = value => `${value > 0 ? '+' : '−'}${time(Math.abs(value))}`;
        const row = ({ tag, kind, count, timed, state, cost, total }) => `<div class="tag-row${kind === 'mistake' ? '' : ' is-luck'}">
            <b>${escapeHtml(name(tag))}</b><strong>${state === 'known' ? signed(cost) : '–'}</strong>
            <i><u style="width:${state === 'known' ? Math.max(3, Math.abs(total) / most * 100).toFixed(1) : 0}%"></u></i>
            <small>${escapeHtml(tr('tagsTimes', { n: count }))}</small>
            <small>${escapeHtml(state === 'known' ? tr(total > 0 ? 'tagsTotal' : 'tagsSaved', { time: time(Math.abs(total)) })
                : state === 'few' ? tr('tagsFew', { n: ENOUGH - timed }) : tr('tagsUnclear'))}</small></div>`;
        const block = (title, list) => list.length ? `<div class="stats-block"><div class="stats-block-title">${escapeHtml(title)}</div>${list.map(row).join('')}</div>` : '';
        box.innerHTML = `<div class="stats-summary">${cards.map(([label, value, tone = '']) => `<div class="stat-card ${tone}"><div class="stat-card-label">${escapeHtml(label)}</div><div class="stat-card-value">${value}</div></div>`).join('')}</div>
            ${worst || data.usual < USUAL ? `<p class="stage-advice tags-advice">${escapeHtml(worst ? tr('tagsAdvice', { name: name(worst.tag), time: time(worst.total) }) : tr('tagsNeedUsual', { n: USUAL - data.usual }))}</p>` : ''}
            ${block(tr('tagsMistakes'), mistakes)}<div class="additional-stats">${block(tr('tagsLuck'), data.tags.filter(({ kind }) => kind === 'luck'))}${block(tr('tagsMine'), data.tags.filter(({ kind }) => kind === 'own'))}</div>
            <p class="setting-description">${escapeHtml(tr('tagsHow'))}</p>`;
    }

    window.addEventListener('timer-ready', () => {
        DOM('solveTags').addEventListener('click', event => {
            const solve = current(), chip = event.target.closest('button');
            if (!solve || !chip) return;
            if ('tagsMore' in chip.dataset) timer.openSolveCard(solve.id);
            else toggle(solve, chip.dataset.tag);
        });
        DOM('solveCardTags').addEventListener('click', event => {
            const chip = event.target.closest('button'), solve = chip && timer.solves.find(item => item.id === timer._cardSolveId);
            if (!solve) return;
            const { tag, tagRemove } = chip.dataset;
            if ('tagNew' in chip.dataset) { addOwn(solve.id); return; }
            if (tagRemove) keepOwn(own().filter(item => item !== tagRemove));
            else toggle(solve, tag);
            timer._renderSolveCard();
        });
        const sw = DOM('solveTagsToggle'), show = () => {
            const on = settingsManager.settings.solveTags !== false;
            sw.classList.toggle('active', on);
            sw.setAttribute('aria-checked', on);
        };
        sw.addEventListener('click', () => {
            settingsManager.settings.solveTags = settingsManager.settings.solveTags === false;
            settingsManager.saveSettings();
            show();
            forget();
        });
        show();
        // The turns of the next scramble: the line under the digits is needed
        window.addEventListener('smartcubeturn', () => { if (!timer.isRunning) forget(); });
        window.addEventListener('languagechange', render);
    });

    return { clean, withNote, words, labels, solved, forget, render, press, renderCard, renderStats, costs };
})();
