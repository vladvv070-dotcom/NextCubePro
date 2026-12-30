/* ============================================================
   Next Cube Pro -- the stages of a solve on the page
   The line above the timer after a solve with a smart cube, the window
   with the replay, the bar in the card of a solve and the page "Stages"
   of the statistics. The numbers come from solve-analysis.js.
   ============================================================ */

const AnalysisWindow = (() => {
    // For those who have no smart cube yet
    const SAMPLE = { id: 'sample', scramble: 'U R B\' R\' B R B R2 U\' R B R B\' R\' B\' U R\' U\' R B\' R B2 R\' B U B U\' B\' L B L\' B\' D B D\' B2 D B2 D\' B D\' F L2 D R F D', turns: 'D\'0F\'hR\'oD\'pLpLnF\'iDmB\'16DhBfBkD\'eBjBeDdB\'jD\'jB1pLkB\'kL\'kB2qUiB\'dU\'fB\'zRdBhBeR\'eBiBeRiB\'fR\'eR1iBcR\'cB\'cR\'cUeRdU\'bB1bRcBbR\'aB\'bR\'aU9RbRbB\'aR\'aB\'bR8BdR\'9U\'9' };
    const COLOR = { cross: '#60a5fa', f2l: '#4ade80', oll: '#fbbf24', pll: '#f472b6', fb: '#60a5fa', sb: '#4ade80', cmll: '#fbbf24', lse: '#f472b6' };
    const colorOf = key => COLOR[key.startsWith('pair') ? 'f2l' : key];
    const stageName = key => key.startsWith('pair') ? tr('saPair', { n: key.slice(4) }) : tr(`saStage_${key}`);
    const seconds = ms => (Math.round(ms / 10) / 100).toFixed(2);
    const caseName = part => part.name ? `${part.key.toUpperCase()} ${part.name}` : stageName(part.key);

    let replay = null, shown = null, latest = null;

    const bar = (stages, total) => stages.filter(part => part.ms > 0).map(part =>
        `<i style="flex-grow:${Math.max(part.ms / total, 0.02)};background:${colorOf(part.key)}" title="${escapeHtml(stageName(part.key))} ${seconds(part.ms)}"></i>`).join('');

    // ── After a solve: one line above the digits ──

    function solved(solve) {
        latest = solve;
        renderLine();
    }

    function renderLine() {
        const line = DOM('solveSplits'), result = latest && SolveAnalysis.of(latest);
        line.classList.toggle('hidden', !result);
        if (!result) return;
        line.innerHTML = result.stages.map(part => `<span style="--stage:${colorOf(part.key)}">${escapeHtml(stageName(part.key))} <b>${(part.ms / 1000).toFixed(1)}</b></span>`).join('')
            + '<span class="ui-icon icon-caret-right" aria-hidden="true"></span>';
    }

    function forget() {
        latest = null;
        renderLine();
    }

    // ── The card of a solve ──

    function renderCard(solve) {
        const result = SolveAnalysis.of(solve), box = DOM('solveCardStages');
        box.classList.toggle('hidden', !result);
        if (!result) return;
        box.querySelector('.stage-bar').innerHTML = bar(result.stages, result.ms);
        box.querySelector('.stage-legend').innerHTML = result.stages.map(part =>
            `<span style="--stage:${colorOf(part.key)}">${escapeHtml(stageName(part.key))} <b>${seconds(part.ms)}</b></span>`).join('');
        box.querySelector('button').onclick = () => open(solve);
    }

    // ── The window ──

    function open(solve) {
        const result = SolveAnalysis.of(solve);
        if (!result) return;
        shown = { solve, result };
        DOM('analysisOverlay').classList.add('visible');
        replay ??= new SolveReplay(DOM('analysisCube'), follow);
        render();
        replay.load(result);
        DOM('analysisOverlay').querySelector('.new-session-modal').scrollTop = 0;
    }

    function render() {
        if (!shown || !DOM('analysisOverlay').classList.contains('visible')) return;
        const { solve, result } = shown, total = result.ms;
        const sample = solve === SAMPLE;
        DOM('analysisTitle').textContent = sample ? tr('saSample') : tr('saTitle');
        DOM('analysisTime').textContent = sample ? seconds(total) : timer.solveText(solve);
        const color = place => tr(`saColor_${Object.keys(result.hold).find(face => result.hold[face] === place)}`);
        DOM('analysisAbout').textContent = `${tr(`saMethod_${result.method}`)} · ${tr('saHold', { bottom: color('D'), front: color('F') })}`;

        const think = result.parts.reduce((sum, part) => sum + part.think, 0);
        DOM('analysisNumbers').innerHTML = [
            [tr('saMoves'), result.moves.length],
            [tr('saSpeed'), result.tps.toFixed(1)],
            [tr('saThink'), seconds(think)],
            [tr('saAct'), seconds(total - think)]
        ].map(([label, value]) => `<div class="stat-card"><div class="stat-card-label">${escapeHtml(label)}</div><div class="stat-card-value">${value}</div></div>`).join('');

        DOM('analysisBar').innerHTML = bar(result.stages, total) + '<b></b>';
        const { pause } = result;
        DOM('analysisPause').textContent = pause && pause.ms >= 300 ? tr('saPause', { time: seconds(pause.ms), stage: stageName(pause.part) }) : '';

        const row = (part, inner) => {
            const moves = result.moves.filter(move => move.from >= part.from && move.from < part.to);
            const empty = part.to === part.from;
            return `<button type="button" class="stage-row${inner ? ' is-inner' : ''}" data-from="${part.from}" data-to="${part.to}" data-ms="${part.start}" style="--stage:${colorOf(part.key)}">
                <span class="stage-name">${escapeHtml(caseName(part))}</span>
                <span class="stage-time">${empty ? escapeHtml(tr('saSkip')) : seconds(part.ms)}</span>
                ${empty ? '' : `<span class="stage-parts">${escapeHtml(tr('saThinkShort'))} ${seconds(part.think)} · ${escapeHtml(tr('saActShort'))} ${seconds(part.act)} · ${escapeHtml(tr('saMovesShort', { n: part.moves }))}</span>`}
                ${empty || part.pairs ? '' : `<span class="stage-moves">${moves.map(move => `<i data-turn="${move.from}">${escapeHtml(move.text)}</i>`).join(' ')}</span>`}
            </button>${(part.pairs || []).map(pair => row(pair, true)).join('')}`;
        };
        DOM('analysisStages').innerHTML = result.stages.map(part => row(part, false)).join('');
        if (replay?.turns === result.turns) follow(replay);
    }

    // The replay has moved: the clock, the mark on the bar, the move in the list
    function follow({ ms, done, playing, length }) {
        DOM('analysisClock').textContent = `${seconds(Math.max(0, ms))} / ${seconds(length)}`;
        const button = DOM('analysisPlay');
        button.querySelector('.ui-icon').className = `ui-icon ${playing ? 'icon-pause' : 'icon-play'}`;
        button.setAttribute('aria-label', tr(playing ? 'saPauseButton' : 'saPlay'));
        const start = SolveReplay.START;
        DOM('analysisSeek').value = Math.round((ms - start) / (length - start) * 1000);
        const mark = DOM('analysisBar').querySelector('b');
        if (mark) mark.style.left = `${length ? Math.max(0, ms) / length * 100 : 0}%`;
        for (const move of DOM('analysisStages').querySelectorAll('[data-turn]')) move.classList.toggle('is-done', Number(move.dataset.turn) < done);
    }

    // ── Statistics ──

    // A long history is counted in portions, so the page does not freeze
    let counting = 0;
    async function renderStats(solves) {
        const own = ++counting, all = [];
        let since = performance.now();
        for (const solve of solves) {
            if (solve.dnf || !solve.turns) continue;
            const result = SolveAnalysis.brief(solve);
            if (result) all.push(result);
            if (performance.now() - since < 30) continue;
            for (const id of ['stagesEmpty', 'stagesBody']) DOM(id).classList.add('hidden');
            DOM('stagesCounting').classList.remove('hidden');
            await new Promise(resolve => setTimeout(resolve));
            if (own !== counting) return; // another period or session is open
            since = performance.now();
        }
        DOM('stagesCounting').classList.add('hidden');
        // One method at a time: the one used most
        const count = {};
        for (const { method } of all) count[method] = (count[method] || 0) + 1;
        const method = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
        const list = all.filter(result => result.method === method);
        DOM('stagesEmpty').classList.toggle('hidden', !!list.length);
        DOM('stagesBody').classList.toggle('hidden', !list.length);
        if (!list.length) return;

        const mean = pick => list.reduce((sum, item) => sum + pick(item), 0) / list.length;
        const stages = list[0].stages.map(({ key }, i) => ({
            key,
            ms: mean(item => item.stages[i].ms), think: mean(item => item.stages[i].think), act: mean(item => item.stages[i].act),
            moves: mean(item => item.stages[i].moves), best: Math.min(...list.map(item => item.stages[i].ms))
        }));
        const total = mean(item => item.ms), think = stages.reduce((sum, part) => sum + part.think, 0);
        DOM('stagesNumbers').innerHTML = [
            [tr('saSolves'), list.length], [tr('saMean'), seconds(total)], [tr('saMoves'), mean(item => item.moves).toFixed(0)],
            [tr('saSpeed'), mean(item => item.tps).toFixed(1)], [tr('saThink'), seconds(think)], [tr('saAct'), seconds(total - think)]
        ].map(([label, value]) => `<div class="stat-card"><div class="stat-card-label">${escapeHtml(label)}</div><div class="stat-card-value">${value}</div></div>`).join('');
        DOM('stagesBar').innerHTML = bar(stages, total);
        const head = ['saStage', 'saMean', 'saShare', 'saThinkShort', 'saActShort', 'saMovesWord', 'saBest'].map(key => `<th>${escapeHtml(tr(key))}</th>`).join('');
        DOM('stagesTable').innerHTML = `<thead><tr>${head}</tr></thead><tbody>${stages.map(part => `<tr style="--stage:${colorOf(part.key)}">
            <th>${escapeHtml(stageName(part.key))}</th><td><b>${seconds(part.ms)}</b></td><td>${Math.round(part.ms / total * 100)}%</td>
            <td>${seconds(part.think)}</td><td>${seconds(part.act)}</td><td>${part.moves.toFixed(0)}</td><td>${seconds(part.best)}</td></tr>`).join('')}</tbody>`;
        const slow = stages.reduce((a, b) => b.think > a.think ? b : a);
        DOM('stagesAdvice').textContent = tr('saAdvice', { stage: stageName(slow.key), time: seconds(slow.think), part: Math.round(slow.think / think * 100) || 0 });

        // The cases that take the most time
        const cases = new Map();
        for (const { stages } of list) {
            for (const part of stages) {
                if (!part.name) continue;
                const name = caseName(part);
                if (!cases.has(name)) cases.set(name, { name, key: part.key, list: [] });
                cases.get(name).list.push(part);
            }
        }
        const rows = [...cases.values()].map(({ name, key, list }) => {
            const average = field => list.reduce((sum, part) => sum + part[field], 0) / list.length;
            return { name, key, n: list.length, ms: average('ms'), think: average('think'), act: average('act') };
        });
        for (const kind of ['oll', 'pll']) {
            const slowest = rows.filter(row => row.key === kind).sort((a, b) => b.ms - a.ms).slice(0, 7);
            const box = DOM(`stages_${kind}`);
            box.closest('.stats-block').classList.toggle('hidden', !slowest.length);
            box.innerHTML = `<thead><tr>${['saCase', 'saMean', 'saThinkShort', 'saActShort', 'saTimes'].map(key => `<th>${escapeHtml(tr(key))}</th>`).join('')}</tr></thead><tbody>${slowest.map(row =>
                `<tr style="--stage:${colorOf(kind)}"><th>${escapeHtml(row.name)}</th><td><b>${seconds(row.ms)}</b></td><td>${seconds(row.think)}</td><td>${seconds(row.act)}</td><td>${row.n}</td></tr>`).join('')}</tbody>`;
        }
    }

    window.addEventListener('timer-ready', () => {
        DOM('solveSplits').addEventListener('click', () => { if (latest) open(latest); });
        DOM('analysisPlay').addEventListener('click', () => {
            if (replay.playing) { replay.pause(); follow(replay); } else replay.play();
        });
        DOM('analysisBack').addEventListener('click', () => replay.step(-1));
        DOM('analysisNext').addEventListener('click', () => replay.step(1));
        DOM('analysisSpeed').addEventListener('click', event => {
            replay.speed = replay.speed === 1 ? 0.5 : replay.speed === 0.5 ? 0.25 : 1;
            event.currentTarget.textContent = `${replay.speed}×`;
        });
        DOM('analysisSeek').addEventListener('input', event => {
            replay.pause();
            replay.seek(SolveReplay.START + event.target.value / 1000 * (replay.length - SolveReplay.START));
        });
        DOM('analysisStages').addEventListener('click', event => {
            const row = event.target.closest('.stage-row');
            if (!row) return;
            const move = event.target.closest('[data-turn]');
            replay.pause();
            replay.seek(move ? shown.result.turns[move.dataset.turn].ms : Number(row.dataset.from) ? Number(row.dataset.ms) : SolveReplay.START);
        });
        for (const button of document.querySelectorAll('[data-analysis-sample]')) button.addEventListener('click', () => open(SAMPLE));
        // Closed in any way: the replay must not go on
        new MutationObserver(() => { if (!DOM('analysisOverlay').classList.contains('visible')) replay?.pause(); })
            .observe(DOM('analysisOverlay'), { attributeFilter: ['class'] });
        window.addEventListener('resize', () => { if (DOM('analysisOverlay').classList.contains('visible')) replay?.draw(); });
        window.addEventListener('languagechange', () => { renderLine(); render(); });
        // Deleted, or another session is open
        for (const name of ['timerdatachange', 'scramblechange']) {
            window.addEventListener(name, () => { if (latest && !timer.solves.some(solve => solve.id === latest.id)) forget(); });
        }
    });

    return { solved, forget, renderCard, renderStats, open };
})();
window.AnalysisWindow = AnalysisWindow;
