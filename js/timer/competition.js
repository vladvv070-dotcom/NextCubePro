/* ============================================================
   Next Cube Pro -- competition mode: one round as at a WCA competition
   Attempts are usual solves of the session with the name of their round
   in solve.round ("r_1767100000000_ao5"), so penalties, deletion and the
   cloud work as always. Results are counted from the solves every time.
   ============================================================ */

const Competition = (() => {
    const STORE = 'competitionRound'; // { id, sessionId } of the round that goes on
    const COUNT = { ao5: 5, mo3: 3, bo3: 3 };
    const formatOf = discipline => ['6x6', '7x7'].includes(discipline) ? 'mo3' : discipline === '3x3bld' ? 'bo3' : 'ao5';

    let shown = null;    // id of the finished round in the window
    let opening = null;
    let finished = null; // the round finished last: { id, sessionId }

    // ── Counting ──

    const hundredths = solve => { const result = CubeStats.result(solve); return result === Infinity ? Infinity : Math.round(result * 100); };
    const mean = list => list.includes(Infinity) ? Infinity : Math.round(list.reduce((sum, value) => sum + value, 0) / list.length);
    const text = value => value === Infinity ? 'DNF' : timer.formatTime(value / 100);

    // solves: from the first attempt to the last
    function count(id, solves) {
        const format = id.split('_')[2], size = COUNT[format];
        if (!size) return null;
        solves = solves.slice(0, size);
        const values = solves.map(hundredths), sorted = [...values].sort((a, b) => a === b ? 0 : a < b ? -1 : 1);
        const round = { id, format, size, solves, values, done: solves.length === size, best: sorted[0], dropped: [] };
        if (round.done) {
            if (format === 'ao5') {
                const low = values.indexOf(sorted[0]), high = values.lastIndexOf(sorted[4]);
                // All the same: two different attempts are left out all the same
                round.dropped = low === high ? [0, 4] : [low, high];
                round.result = mean(sorted.slice(1, 4));
            } else round.result = format === 'mo3' ? mean(sorted) : sorted[0];
        } else if (format === 'ao5' && solves.length === 4) {
            round.possible = [mean(sorted.slice(0, 3)), mean(sorted.slice(1, 4))];
        }
        return round;
    }

    const attemptsOf = (session, id) => session.solves.filter(solve => solve.round === id).sort((a, b) => a.timestamp - b.timestamp);

    function find(id) {
        for (const session of Object.values(timer.sessions)) {
            const solves = attemptsOf(session, id);
            if (solves.length) return { ...count(id, solves), discipline: session.discipline || '3x3' };
        }
        return null;
    }

    // Finished rounds of one puzzle, new ones first
    function history(discipline) {
        const rounds = new Map();
        for (const session of Object.values(timer.sessions)) {
            if ((session.discipline || '3x3') !== discipline) continue;
            for (const solve of session.solves) {
                if (typeof solve.round !== 'string') continue;
                if (!rounds.has(solve.round)) rounds.set(solve.round, []);
                rounds.get(solve.round).push(solve);
            }
        }
        return [...rounds].map(([id, solves]) => count(id, solves.sort((a, b) => a.timestamp - b.timestamp)))
            .filter(round => round?.done).map(round => ({ ...round, discipline }))
            .sort((a, b) => b.solves[0].timestamp - a.solves[0].timestamp);
    }

    const isRecord = round => round.result !== Infinity && history(round.discipline)
        .every(other => other.id === round.id || other.format !== round.format || other.solves[0].timestamp > round.solves[0].timestamp || other.result > round.result);

    // ── The round that goes on ──

    // Only in the session where it was started
    function active() {
        const saved = AppStorage.getJSON(STORE);
        return saved?.id && saved.sessionId === timer.currentSessionId ? saved.id : null;
    }

    const current = () => {
        const id = active();
        return id && count(id, attemptsOf(timer.sessions[timer.currentSessionId], id));
    };

    const discipline = () => timer.sessions[timer.currentSessionId]?.discipline || '3x3';
    const tag = () => { const id = active(); return id ? { round: id } : {}; };

    async function start() {
        const other = AppStorage.getJSON(STORE);
        if (other?.id && timer.sessions[other.sessionId] && !await AppWindows.confirm(tr('compReplace'))) return;
        AppStorage.setJSON(STORE, { id: `r_${Date.now()}_${formatOf(discipline())}`, sessionId: timer.currentSessionId });
        shown = null;
        AppWindows.close(DOM('competitionOverlay'));
        timer.generateScramble(); // nobody has seen the first scramble
        renderChip();
    }

    async function stop() {
        if (!await AppWindows.confirm(tr('compStopAsk'))) return;
        finished = null;
        AppStorage.setJSON(STORE, null);
        renderChip();
        render();
    }

    function changed() {
        // An attempt of the round just finished was deleted: the round goes on
        if (finished && !AppStorage.getJSON(STORE)?.id) {
            const solves = timer.sessions[finished.sessionId]?.solves.filter(solve => solve.round === finished.id).length;
            if (solves && solves < COUNT[finished.id.split('_')[2]]) {
                AppStorage.setJSON(STORE, finished);
                clearTimeout(opening);
            }
        }
        const round = current();
        if (round?.done) {
            finished = { id: round.id, sessionId: timer.currentSessionId };
            AppStorage.setJSON(STORE, null);
            shown = round.id;
            clearTimeout(opening);
            // A moment to see the last time first
            opening = setTimeout(() => { if (!timer.isRunning && !timer.isInspecting && !AppWindows.top()) open(); }, 1500);
        }
        renderChip();
        render();
    }

    // ── The page ──

    const formatName = round => tr(`compFormat_${round.format}`);
    const attempt = (round, i) => {
        // As in the protocol: the whole time, with a plus after a penalty
        const value = text(round.values[i]) + (round.values[i] !== Infinity && round.solves[i].penalty ? '+' : '');
        return round.dropped.includes(i) ? `(${value})` : value;
    };

    function renderChip() {
        const round = current(), chip = DOM('competitionChip');
        chip.classList.toggle('hidden', !round);
        if (round) DOM('competitionChipText').textContent = tr('compAttempt', { n: Math.min(round.solves.length + 1, round.size), all: round.size });
    }

    const rows = round => Array.from({ length: round.size }, (_, i) => `<div class="comp-attempt${round.dropped.includes(i) ? ' is-dropped' : ''}">
        <span>${i + 1}</span><b>${i < round.solves.length ? escapeHtml(attempt(round, i)) : '—'}</b></div>`).join('');

    function render() {
        if (!DOM('competitionOverlay').classList.contains('visible')) return;
        const running = current(), finished = !running && shown ? find(shown) : null;
        const done = finished?.done ? finished : null;
        DOM('compIdle').classList.toggle('hidden', !!(running || done));
        DOM('compRunning').classList.toggle('hidden', !running);
        DOM('compDone').classList.toggle('hidden', !done);
        const puzzle = done?.discipline || discipline(), name = timer._puzzleLabel({ discipline: puzzle });
        DOM('competitionTitle').textContent = done ? tr('compResult') : tr('compTitle');

        if (running) {
            DOM('compRunningAbout').textContent = `${name} · ${formatName(running)}`;
            DOM('compRunningList').innerHTML = rows(running);
            const { possible } = running;
            DOM('compPossible').textContent = possible ? tr('compPossible', { best: text(possible[0]), worst: text(possible[1]) }) : '';
        } else if (done) {
            DOM('compDoneAbout').textContent = `${name} · ${formatName(done)}`;
            DOM('compDoneTime').textContent = text(done.result);
            DOM('compRecord').classList.toggle('hidden', !isRecord(done));
            DOM('compDoneList').innerHTML = rows(done);
            DOM('compDoneBest').textContent = done.format === 'bo3' ? '' : tr('compBest', { time: text(done.best) });
        } else {
            const format = formatOf(puzzle);
            DOM('compPuzzle').textContent = `${name} · ${tr(`compFormat_${format}`)}`;
            DOM('compRules').innerHTML = [
                tr(`compRule_${format}`), tr(puzzle === '3x3bld' ? 'compRuleBlind' : 'compRuleInspection'), tr('compRulePenalty')
            ].map(rule => `<li>${escapeHtml(rule)}</li>`).join('');
        }

        const list = history(puzzle), box = DOM('compHistory');
        box.classList.toggle('hidden', !list.length || !!running);
        const best = CubeStats.min(list.filter(round => round.format === formatOf(puzzle)).map(round => round.result));
        DOM('compHistoryList').innerHTML = list.slice(0, 30).map(round => `<button type="button" class="comp-round${round.id === done?.id ? ' is-open' : ''}" data-round="${escapeHtml(round.id)}">
            <b class="${round.result === best ? 'is-best' : ''}">${text(round.result)}</b>
            <span>${escapeHtml(round.solves.map((_, i) => attempt(round, i)).join('  '))}</span>
            <time>${new Date(round.solves[0].timestamp).toLocaleDateString(isRu() ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short' })}</time></button>`).join('');
    }

    function open() {
        DOM('competitionOverlay').classList.add('visible');
        render();
        DOM('competitionOverlay').querySelector('.new-session-modal').scrollTop = 0;
    }

    // ── Picture ──

    function draw(round) {
        const canvas = document.createElement('canvas'), c = canvas.getContext('2d'), W = 1080, H = 1350;
        canvas.width = W; canvas.height = H;
        const css = getComputedStyle(document.documentElement);
        const ui = css.getPropertyValue('--font-ui').trim() || 'sans-serif', digits = css.getPropertyValue('--font-digits').trim() || ui;
        const back = c.createLinearGradient(0, 0, W, H);
        back.addColorStop(0, '#101a2e'); back.addColorStop(0.6, '#141728'); back.addColorStop(1, '#2a2150');
        c.fillStyle = back; c.fillRect(0, 0, W, H);
        const write = (value, x, y, size, color, { font = ui, weight = 600, align = 'center', width = W - 160 } = {}) => {
            c.font = `${weight} ${size}px ${font}`;
            const long = c.measureText(value).width;
            if (long > width) c.font = `${weight} ${Math.floor(size * width / long)}px ${font}`;
            c.fillStyle = color; c.textAlign = align; c.fillText(value, x, y);
        };
        write('Next Cube Pro', W / 2, 120, 46, '#60a5fa', { weight: 700 });
        write(`${timer._puzzleLabel(round)} · ${formatName(round)}`, W / 2, 196, 40, '#94a3b8');
        write(text(round.result), W / 2, 420, 210, '#f1f5f9', { font: digits, weight: 700 });
        if (isRecord(round)) write(tr('compRecord'), W / 2, 500, 40, '#4ade80', { weight: 700 });
        const step = round.size === 5 ? 118 : 160;
        round.solves.forEach((_, i) => {
            const y = 560 + i * step, out = round.dropped.includes(i);
            c.fillStyle = 'rgba(148, 163, 184, 0.10)';
            c.beginPath(); c.roundRect(120, y, W - 240, step - 18, 22); c.fill();
            const base = y + (step - 18) / 2 + 17;
            write(String(i + 1), 168, base, 40, '#64748b', { font: digits, align: 'left' });
            write(attempt(round, i), W - 168, base, 52, out ? '#94a3b8' : '#f1f5f9', { font: digits, weight: 700, align: 'right' });
        });
        const date = new Date(round.solves[0].timestamp).toLocaleDateString(isRu() ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
        write(date, 120, H - 80, 34, '#94a3b8', { align: 'left', width: 420 });
        write('nextcubepro.com', W - 120, H - 80, 34, '#60a5fa', { align: 'right', width: 420 });
        return canvas;
    }

    async function share(send) {
        const round = shown && find(shown);
        if (!round?.done) return;
        await document.fonts?.ready;
        const blob = await new Promise(resolve => draw(round).toBlob(resolve, 'image/png'));
        const file = new File([blob], `nextcubepro_${round.discipline}_${round.format}.png`, { type: 'image/png' });
        if (send) {
            try { await navigator.share({ files: [file] }); }
            catch (error) { if (error.name !== 'AbortError') AppWindows.notice(tr('compShareFailed')); }
            return;
        }
        const link = document.createElement('a'), url = URL.createObjectURL(file);
        link.href = url;
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    window.addEventListener('timer-ready', () => {
        DOM('fireMenuCompetition').addEventListener('click', () => { shown = null; open(); });
        DOM('competitionChip').addEventListener('click', open);
        DOM('compStart').addEventListener('click', start);
        DOM('compAgain').addEventListener('click', start);
        DOM('compContinue').addEventListener('click', () => AppWindows.close(DOM('competitionOverlay')));
        DOM('compStop').addEventListener('click', stop);
        DOM('compSave').addEventListener('click', () => share(false));
        const canShare = !!navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] });
        DOM('compShare').classList.toggle('hidden', !canShare);
        DOM('compShare').addEventListener('click', () => share(true));
        DOM('compHistoryList').addEventListener('click', event => {
            const row = event.target.closest('[data-round]');
            if (!row) return;
            shown = row.dataset.round;
            open();
        });
        window.addEventListener('timerdatachange', changed);
        for (const name of ['scramblechange', 'languagechange']) window.addEventListener(name, () => { renderChip(); render(); });
        renderChip();
    });

    return { active, tag, count, changed };
})();
window.Competition = Competition;
