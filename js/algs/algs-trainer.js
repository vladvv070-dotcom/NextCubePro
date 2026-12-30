/* ============================================================
   Next Cube Pro -- algorithm trainer: window and practice
   ============================================================ */

// ===================== Algs Trainer: modal / step logic =====================
(function() {
    const LS_KEY = 'algsTrainerLearned';
    function getLearned() {
        return AppStorage.getJSON(LS_KEY, {});
    }
    function setLearned(obj) {
        AppStorage.setJSON(LS_KEY, obj);
    }
    // Every set of the trainer: the name in the title and its algorithms
    const OCLL = () => OLL.filter(e => e.group === 'All Edges Oriented Correctly');
    const EPLL = () => PLL.filter(e => e.group === 'Permutations of Edges Only');
    const OLS_PART = name => OLS.filter(e => e.group === name);
    const SETS = {
        OLL: { label: 'OLL', data: () => OLL },
        PLL: { label: 'PLL', data: () => PLL },
        F2L: { label: 'F2L', data: () => F2L.filter(e => e.slot === currentSlot) },
        ZZ: { label: 'ZBLL', data: () => ZZ },
        ZZ28: { label: 'OCLL + PLL', data: () => OCLL().concat(PLL) },
        ZZCOLL: { label: 'COLL + EPLL', data: () => COLL.concat(EPLL()) },
        ZZOCELL: { label: 'OCELL + CPLL', data: () => OCELL.concat(CPLL) },
        ZZLL: { label: 'ZZLL', data: () => ZZLL },
        ZZR: { label: 'ZZ-R', data: () => OCLL().concat(PLL.filter(e => ['Aa', 'Ab', 'E', 'F', 'Na', 'Nb', 'T', 'Z', 'H'].includes(e.name))) },
        ZZWV: { label: 'Winter Variation', data: () => OLS_PART('WV') },
        ZZSV: { label: 'Summer Variation', data: () => OLS_PART('SV') },
        ZZWVCP: { label: 'WVCP', data: () => WVCP },
        ZZOLS: { label: 'OLS', data: () => OLS },
        ZZCPLS: { label: 'CPLS', data: () => CPLS },
        ZZ2GLL: { label: '2GLL', data: () => GLL.concat(EPLL()) },
        ZZTSLE: { label: 'TSLE', data: () => TSLE },
        ZZTTLL: { label: 'TTLL', data: () => TTLL },
        CMLL: { label: 'CMLL', data: () => CMLL },
        CMLL2: { label: '2-Look CMLL', data: () => CMLL_2LOOK },
        SBF: { label: 'SB Front Pair', data: () => ROUX_FRONT },
        SBB: { label: 'SB Back Pair', data: () => ROUX_BACK },
        LSEEO: { label: 'EO', data: () => LSE_EO },
        LSEEOLR: { label: 'EOLR', data: () => LSE_EOLR },
        LSELR: { label: 'UL + UR', data: () => LSE_LR },
        LSEEP: { label: 'EP', data: () => LSE_EP },
        PEO: { label: 'EO', data: () => PETRUS_EO },
        PFRONT: { label: 'F2L Front Pair', data: () => PETRUS_FRONT },
        PBACK: { label: 'F2L Back Pair', data: () => PETRUS_BACK },
        PLL3: { label: '3-Look LL', data: () => PETRUS_LL.concat(EPLL()) },
    };

    const overlay = document.getElementById('algsOverlay');
    const modal = overlay ? overlay.querySelector('.algs-modal') : null;
    const backBtn = document.getElementById('algsBackBtn');
    const closeBtn = document.getElementById('algsModalClose');
    const titleEl = document.getElementById('algsModalTitle');
    const steps = {
        1: document.getElementById('algsStep1'),
        2: document.getElementById('algsStep2'),
        '2b': document.getElementById('algsStep2b'),
        '2c': document.getElementById('algsStep2c'),
        '2d': document.getElementById('algsStep2d'),
        '2e': document.getElementById('algsStep2e'),
        '2f': document.getElementById('algsStep2f'),
        '2g': document.getElementById('algsStep2g'),
        '2h': document.getElementById('algsStep2h'),
        '2i': document.getElementById('algsStep2i'),
        3: document.getElementById('algsStep3'),
        '3b': document.getElementById('algsStep3b'),
        4: document.getElementById('algsStep4'),
        5: document.getElementById('algsStepPractice'),
    };
    let stepHistory = ['1'];
    let currentSet = null;
    let currentSlot = null;
    let practiceActive = false;

    function showStep(key, pushHistory = true) {
        key = String(key);
        if (pushHistory) {
            if (stepHistory[stepHistory.length - 1] !== key) stepHistory.push(key);
        }
        Object.keys(steps).forEach(k => {
            steps[k].classList.toggle('hidden', k !== key);
        });
        backBtn.style.visibility = stepHistory.length <= 1 ? 'hidden' : 'visible';
        modal.classList.toggle('algs-fullscreen', key !== '1');
        const T = algsT();
        const setLabel = currentSet === 'F2L' && currentSlot ? `F2L · ${currentSlot}` : (SETS[currentSet]?.label || T.algorithms);
        const titles = {1: T.modalTitle, 2: T.chooseMethod, '2b': T.chooseMethod, '2c': T.chooseMethod, '2d': T.chooseMethod, '2e': T.chooseSet, '2f': T.chooseSet, '2g': T.chooseSet, '2h': T.chooseSet, '2i': T.chooseSet, 3: T.chooseSet, '3b': T.chooseSet, 4: setLabel, 5: T.practicePrefix + setLabel};
        titleEl.textContent = titles[key];
        practiceActive = (key === '5');
        if (key !== '5') Practice.stop();
        if (key === '4' && currentSet) renderAlgList(currentSet);
    }

    function goBack() {
        if (stepHistory.length <= 1) return;
        stepHistory.pop();
        const prev = stepHistory[stepHistory.length - 1];
        showStep(prev, false);
    }

    function applyAlgsStaticI18n() {
        const T = algsT();
        document.querySelectorAll('#algsOverlay [data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (T[key]) el.textContent = T[key];
        });
        document.querySelectorAll('#algsOverlay [data-cases]').forEach(el => { el.textContent = T.cases(el.dataset.cases); });
    }

    function openAlgs() {
        overlay.classList.add('visible');
        applyAlgsStaticI18n();
        stepHistory = ['1'];
        showStep('1', false);
    }
    function closeAlgs() {
        overlay.classList.remove('visible');
        practiceActive = false; // or Space would go on driving the hidden practice
        Practice.stop();
    }

    document.getElementById('fireMenuAlgsTrainer')?.addEventListener('click', () => {
        DOM('fireMenuDropdown')?.classList.remove('visible');
        openAlgs();
    });
    closeBtn?.addEventListener('click', closeAlgs);
    overlay?.addEventListener('click', (e) => { if (e.target === overlay) closeAlgs(); });
    backBtn?.addEventListener('click', goBack);

    steps[1]?.querySelectorAll('.algs-card[data-puzzle]').forEach(card => {
        card.addEventListener('click', () => showStep('2'));
    });
    steps[2]?.querySelectorAll('.algs-card[data-method]').forEach(card => {
        card.addEventListener('click', () => {
            showStep({ cfop: '3', zz: '2b', roux: '2h', petrus: '2i' }[card.dataset.method]);
        });
    });
    steps['2b']?.querySelectorAll('.algs-card[data-method]').forEach(card => {
        card.addEventListener('click', () => {
            showStep({ 'zz-a': '2c', 'zz-b': '2d', 'zz-c': '2e', 'zz-d': '2f', 'zz-ct': '2g' }[card.dataset.method]);
        });
    });
    steps['2c']?.querySelectorAll('.algs-card[data-method]').forEach(card => {
        card.addEventListener('click', () => {
            currentSlot = null;
            if (card.dataset.method === 'zz-2828') {
                currentSet = 'ZZ28';
            } else if (card.dataset.method === 'zz-coll') {
                currentSet = 'ZZCOLL';
            } else if (card.dataset.method === 'zz-full') {
                currentSet = 'ZZ';
            } else if (card.dataset.method === 'zz-ocell') {
                currentSet = 'ZZOCELL';
            }
            renderAlgList(currentSet);
            showStep('4');
        });
    });
    steps['2d']?.querySelectorAll('.algs-card[data-method]').forEach(card => {
        card.addEventListener('click', () => {
            currentSlot = null;
            if (card.dataset.method === 'zz-zzll') {
                currentSet = 'ZZLL';
            } else if (card.dataset.method === 'zz-r') {
                currentSet = 'ZZR';
            }
            renderAlgList(currentSet);
            showStep('4');
        });
    });
    ['2e', '2f', '2g', '2h', '2i'].forEach(key => steps[key]?.querySelectorAll('.algs-card[data-set]').forEach(card => {
        card.addEventListener('click', () => {
            currentSlot = null;
            currentSet = card.dataset.set;
            showStep('4');
        });
    }));
    steps[3]?.querySelectorAll('.algs-card[data-set]').forEach(card => {
        card.addEventListener('click', () => {
            currentSet = card.dataset.set;
            if (currentSet === 'F2L') {
                showStep('3b');
            } else {
                currentSlot = null;
                renderAlgList(currentSet);
                showStep('4');
            }
        });
    });
    steps['3b']?.querySelectorAll('.algs-card[data-slot]').forEach(card => {
        card.addEventListener('click', () => {
            currentSlot = card.dataset.slot;
            renderAlgList(currentSet);
            showStep('4');
        });
    });

    // ── How the cases go: algs-memory.js ──

    // Practised ones first, the hardest at the top
    const order = look => look ? look.slow + look.peeks * 3 : -1;
    const weakCases = setName => {
        const data = SETS[setName].data(), looks = AlgsMemory.review(data);
        return data.filter(entry => looks.get(entry.id)?.weak).sort((a, b) => order(looks.get(b.id)) - order(looks.get(a.id))).slice(0, 8);
    };
    const lookText = look => {
        if (!look) return '';
        const T = algsT();
        return `<div class="algs-alg-card-look${look.weak ? ' is-weak' : ''}">${look.weak ? `<b>${T.weak}</b> · ` : ''}${T.avg} ${look.average.toFixed(2)} · ${T.best} ${look.best.toFixed(2)} · ${T.times(look.count)}</div>`;
    };

    function renderAlgList(setName) {
        const T = algsT();
        const grid = document.getElementById('algsCardsGrid');
        const countEl = document.getElementById('algsListCount');
        const all = SETS[setName].data();
        let data = all;

        const learned = getLearned();
        const totalCount = data.length;
        const onlyUnlearned = DOM('algsPracticeUnlearnedOnly')?.checked;
        if (onlyUnlearned) data = data.filter(e => !learned[e.id]);
        const looks = AlgsMemory.review(all);
        const weakFirst = DOM('algsWeakFirst').checked;
        if (weakFirst) data = [...data].sort((a, b) => order(looks.get(b.id)) - order(looks.get(a.id)));
        DOM('algsStartWeak').classList.toggle('hidden', !weakCases(setName).length);

        grid.innerHTML = '';
        const learnedCount = all.filter(e => learned[e.id]).length;
        let lastGroup = null;
        data.forEach(entry => {
            if (!weakFirst && entry.groupName && entry.groupName !== lastGroup) {
                lastGroup = entry.groupName;
                const header = document.createElement('div');
                header.className = 'algs-group-header';
                header.textContent = lastGroup;
                grid.appendChild(header);
            }
            const card = document.createElement('div');
            card.className = 'algs-alg-card';
            const precondBadge = entry.precondition
                ? `<div class="algs-alg-card-precond">${uiIcon('warning')} ${escapeHtml(T.slotEmpty(entry.precondition))}</div>` : '';
            card.innerHTML = `
                <div class="algs-alg-card-left">
                    <div class="algs-alg-card-name">${entry.name}</div>
                    <div class="algs-alg-card-formula">${entry.alg}</div>
                    ${precondBadge}
                    ${lookText(looks.get(entry.id))}
                    <div class="algs-alg-card-footer">
                        <label class="algs-alg-card-learned-wrap">
                            <input type="checkbox" class="algs-alg-card-learned" data-id="${entry.id}" ${learned[entry.id] ? 'checked' : ''}>
                            <span>${T.learned}</span>
                        </label>
                        <button class="algs-alg-practice-row-btn" data-practice-id="${entry.id}">${uiIcon('play')} ${T.practiceThis}</button>
                    </div>
                </div>
                <div class="algs-alg-diagram">${AlgsDiagram.render(entry)}</div>
            `;
            grid.appendChild(card);
        });
        countEl.textContent = T.learnedCount(learnedCount, totalCount);
        grid.querySelectorAll('.algs-alg-card-learned').forEach(cb => {
            cb.addEventListener('change', () => {
                const l = getLearned();
                l[cb.dataset.id] = cb.checked;
                setLearned(l);
                renderAlgList(setName);
            });
        });
        grid.querySelectorAll('.algs-alg-practice-row-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const entry = data.find(e => e.id === btn.dataset.practiceId);
                if (!entry) return;
                Practice.startSingle(setName, entry);
                showStep(5);
            });
        });
    }

    // ===== Practice / drilling (step 5) =====
    const Practice = (function() {
        const phase0El = document.getElementById('algsPhase0');
        const phase1El = document.getElementById('algsPhase1');
        const phase2El = document.getElementById('algsPhase2');
        const phaseDoneEl = document.getElementById('algsPhaseDone');
        const phase0Text = document.getElementById('algsPhase0Text');
        const phase0Continue = document.getElementById('algsPhase0Continue');
        const phase0Back = document.getElementById('algsPhase0Back');
        const metroMoveEl = document.getElementById('algsMetronomeMove');
        const metroProgressEl = document.getElementById('algsMetronomeProgress');
        const algTextEl = document.getElementById('algsPracticeScramble');
        const timerEl = document.getElementById('algsPracticeTimer');
        const hintEl = document.getElementById('algsPracticeHint');
        const caseEl = document.getElementById('algsPracticeCase');
        const statsEl = document.getElementById('algsPracticeStats');
        const diagramEl = document.getElementById('algsPracticeDiagram');
        const setupEl = document.getElementById('algsPracticeSetup');
        const peekBtn = document.getElementById('algsPeek');
        const finishBtn = document.getElementById('algsFinishPractice');
        const doneText = document.getElementById('algsPhaseDoneText');
        const doneClose = document.getElementById('algsPhaseDoneClose');

        let mode = 'single'; // 'single' = Scenario A (metronome then drill) | 'pool' = Scenario B (drill only, mixed)
        let pool = [];
        let before = [];      // ids of the last cases
        let current = null;
        let phase = 'wait';   // 'wait' | 'run' | 'done'
        let peeked = false;
        let cube = null;      // follows the turns of a smart cube
        let nextTimeout = null;
        let startTs = 0;
        let rafId = null;
        let sessionCount = 0;
        let sessionTotal = 0;
        let sessionBest = null;
        let trainingStartTs = 0;
        let metroTimeoutId = null;

        function showPhase(el) {
            [phase0El, phase1El, phase2El, phaseDoneEl].forEach(p => p.classList.toggle('hidden', p !== el));
        }

        const byTouch = () => matchMedia('(pointer: coarse)').matches;

        function renderHint() {
            const T = algsT();
            if (cube) hintEl.textContent = phase === 'done' ? T.cubeNext : phase === 'run' ? (AlgsCube.anyAlgorithm(current) ? T.cubeRun : T.cubeRunExact) : T.cubeStart;
            else if (byTouch()) hintEl.textContent = { wait: T.tapStart, run: T.tapStop, done: T.tapNext }[phase];
            else hintEl.textContent = { wait: T.pressSpaceStart, run: T.pressSpaceStop, done: T.pressSpaceNext }[phase];
        }

        // In a mixed practice the case has to be recognized: no name, no algorithm
        function renderCase() {
            const T = algsT(), open = mode === 'single' || peeked || phase === 'done';
            algTextEl.textContent = open ? current.alg : '';
            caseEl.textContent = open ? `${current.name} · ${current.group}` : '';
            peekBtn.classList.toggle('hidden', open);
            diagramEl.classList.toggle('is-secret', !open);
            setupEl.textContent = cube ? T.cubeSetup : T.setup(AlgsCube.setup(current));
            renderHint();
        }

        function showCase() {
            clearTimeout(nextTimeout);
            cancelAnimationFrame(rafId);
            phase = 'wait';
            peeked = false;
            cube = SmartDevices.hasCube() ? AlgsCube.follow(current) : null;
            timerEl.textContent = '0.00';
            timerEl.classList.remove('running');
            // Own names of the arrow heads: those of the hidden list are not drawn
            diagramEl.innerHTML = AlgsDiagram.render(current).replace(/(\bid="|url\(#)/g, '$1drill-');
            renderCase();
        }

        function nextDrillCase() {
            current = AlgsMemory.pick(pool, before);
            if (!current) return;
            before = [...before, current.id].slice(-3);
            showCase();
        }

        function tick() {
            timerEl.textContent = Math.max(0, (performance.now() - startTs) / 1000).toFixed(2);
            rafId = requestAnimationFrame(tick);
        }

        function startTimer(at = performance.now()) {
            if (phase !== 'wait' || !current) return;
            phase = 'run';
            startTs = at;
            timerEl.classList.add('running');
            renderHint();
            rafId = requestAnimationFrame(tick);
        }

        function stopTimer(at = performance.now()) {
            if (phase !== 'run') return;
            phase = 'done';
            cancelAnimationFrame(rafId);
            const elapsed = Math.max(0, at - startTs) / 1000;
            timerEl.textContent = elapsed.toFixed(2);
            timerEl.classList.remove('running');

            sessionCount++;
            sessionTotal += elapsed;
            if (sessionBest === null || elapsed < sessionBest) sessionBest = elapsed;
            AlgsMemory.add(current.id, elapsed, peeked);
            renderCase();
            if (cube) nextTimeout = setTimeout(nextDrillCase, 1500);

            const learned = getLearned();
            if (!learned[current.id] && !peeked) {
                learned[current.id] = true;
                setLearned(learned);
            }

            renderStats();
        }

        function renderStats() {
            const avg = sessionCount ? (sessionTotal / sessionCount).toFixed(2) : '--';
            const T = algsT();
            statsEl.innerHTML = `<span>${T.solves}: ${sessionCount}</span><span>${T.avg}: ${avg}</span><span>${T.best}: ${sessionBest !== null ? sessionBest.toFixed(2) : '--'}</span>`;
        }

        // ----- Phase 1: metronome (10 full cycles through the algorithm, accelerating every 2 cycles) -----
        const metroPrevBtn = document.getElementById('algsMetroPrev');
        const metroPauseBtn = document.getElementById('algsMetroPause');
        const metroSkipBtn = document.getElementById('algsMetroSkip');
        let metroMoves = [];
        let metroDelayByCycle = [4000, 4000, 3000, 3000, 2000, 2000, 1000, 1000, 1000, 1000];
        let metroPos = 0; // linear index across all cycles: cycle = floor(pos/moves.length)+1
        let metroEntry = null;
        let metroPaused = false;
        const setMetroPauseButton = () => {
            metroPauseBtn.innerHTML = metroPaused
                ? `${uiIcon('play')} <span data-i18n="metroResume">${algsT().metroResume}</span>`
                : `${uiIcon('pause')} <span data-i18n="metroPause">${algsT().metroPause}</span>`;
        };

        function metroCycleOf(pos) { return Math.floor(pos / metroMoves.length) + 1; }

        function metroRenderCurrent() {
            const moveIdx = metroPos % metroMoves.length;
            const cycle = metroCycleOf(metroPos);
            metroMoveEl.textContent = metroMoves[moveIdx];
            metroProgressEl.textContent = algsT().cycle(Math.min(cycle, 10));
            metroMoveEl.style.animation = 'none';
            void metroMoveEl.offsetWidth; // force reflow so the animation restarts
            metroMoveEl.style.animation = '';
        }

        function metroScheduleNext() {
            if (metroPaused) return;
            const cycle = metroCycleOf(metroPos);
            if (cycle > 10) {
                showPhase(phase2El);
                beginDrillSingle(metroEntry);
                return;
            }
            metroRenderCurrent();
            const delay = metroDelayByCycle[Math.min(cycle, 10) - 1];
            metroTimeoutId = setTimeout(() => {
                metroPos++;
                metroScheduleNext();
            }, delay);
        }

        function runMetronome(entry) {
            metroEntry = entry;
            metroMoves = entry.alg.trim().split(/\s+/);
            metroPos = 0;
            metroPaused = false;
            setMetroPauseButton();
            metroScheduleNext();
        }

        metroPauseBtn?.addEventListener('click', () => {
            metroPaused = !metroPaused;
            setMetroPauseButton();
            if (metroTimeoutId) clearTimeout(metroTimeoutId);
            if (!metroPaused) metroScheduleNext();
        });
        metroPrevBtn?.addEventListener('click', () => {
            if (metroTimeoutId) clearTimeout(metroTimeoutId);
            metroPos = Math.max(0, metroPos - 1);
            metroPaused = true;
            setMetroPauseButton();
            metroRenderCurrent();
        });
        metroSkipBtn?.addEventListener('click', () => {
            if (metroTimeoutId) clearTimeout(metroTimeoutId);
            showPhase(phase2El);
            beginDrillSingle(metroEntry);
        });

        function beginDrillSingle(entry) {
            pool = [entry];
            before = [];
            current = null;
            sessionCount = 0; sessionTotal = 0; sessionBest = null;
            renderStats();
            nextDrillCase();
        }

        // Space or a tap
        function handleTimerToggle() {
            if (!current) return;
            if (phase === 'done') nextDrillCase();
            else if (phase === 'wait') { if (!cube) startTimer(); }
            // A mistake on the smart cube: the same case from the beginning
            else if (cube && AlgsCube.anyAlgorithm(current)) showCase();
            else stopTimer();
        }

        const drilling = () => practiceActive && current && !phase2El.classList.contains('hidden');

        window.addEventListener('smartcubeturn', ({ detail: { move, at } }) => {
            if (!drilling() || !cube || phase === 'done') return;
            startTimer(at);
            if (cube.turn(move)) stopTimer(at);
        });
        // Connected or lost during the practice
        window.addEventListener('smartdevicechange', () => {
            if (drilling() && phase !== 'done' && !!cube !== SmartDevices.hasCube()) showCase();
        });
        peekBtn.addEventListener('click', event => {
            event.stopPropagation();
            peeked = true;
            peekBtn.blur();
            renderCase();
        });

        function onKeyDown(e) {
            if (!practiceActive || e.code !== 'Space') return;
            const target = e.target;
            if (target && (target.closest?.('input, textarea, select, button, [contenteditable="true"]') || target.isContentEditable)) return;
            if (phase2El.classList.contains('hidden')) return; // only active during Phase 2
            e.preventDefault();
            e.stopPropagation();
            if (e.repeat) return;
            handleTimerToggle();
        }
        // Capture phase so this fires BEFORE the main app timer's spacebar handler.
        document.addEventListener('keydown', onKeyDown, true);

        // Tapping/clicking anywhere in the drill area (except the Finish button)
        // starts/stops the timer, same as Space.
        phase2El?.addEventListener('click', (e) => {
            if (!practiceActive || phase2El.classList.contains('hidden')) return;
            if (e.target.closest('button')) return;
            handleTimerToggle();
        });

        function formatMinutes(ms) {
            return (ms / 60000).toFixed(1);
        }

        // Scenario A: single algorithm — warning -> metronome (10 cycles) -> drill
        function startSingle(setName, entry) {
            mode = 'single';
            trainingStartTs = performance.now();
            phase0Text.textContent = algsT().warningText(entry.name);
            showPhase(phase0El);
            phase0Continue.onclick = () => {
                showPhase(phase1El);
                runMetronome(entry);
            };
        }

        // Scenario B: mixed pool of checked/selected algorithms — straight to drill, no metronome, no scramble.
        function start(setName, unlearnedOnly, weakOnly = false) {
            mode = 'pool';
            const data = SETS[setName].data();
            const learned = getLearned();
            pool = weakOnly ? weakCases(setName) : unlearnedOnly ? data.filter(e => !learned[e.id]) : data.slice();
            if (pool.length === 0) pool = data.slice();
            sessionCount = 0; sessionTotal = 0; sessionBest = null;
            before = [];
            current = null;
            showPhase(phase2El);
            renderStats();
            nextDrillCase();
        }

        finishBtn?.addEventListener('click', () => {
            stop();
            const totalMin = mode === 'single' ? formatMinutes(performance.now() - trainingStartTs) : null;
            const T = algsT();
            const avgStr = sessionCount ? (sessionTotal/sessionCount).toFixed(2) : '--';
            doneText.textContent = totalMin
                ? T.congrats(totalMin, sessionCount, avgStr)
                : T.sessionComplete(sessionCount, avgStr);
            showPhase(phaseDoneEl);
        });
        doneClose?.addEventListener('click', () => {
            showStepRef && showStepRef(4);
        });
        phase0Back?.addEventListener('click', () => {
            showStepRef && showStepRef(4);
        });

        function stop() {
            current = null;
            clearTimeout(nextTimeout);
            if (rafId) cancelAnimationFrame(rafId);
            if (metroTimeoutId) clearTimeout(metroTimeoutId);
        }

        let showStepRef = null;
        function setShowStepRef(fn) { showStepRef = fn; }

        return { start, startSingle, stop, setShowStepRef };
    })();
    Practice.setShowStepRef(showStep);

    document.getElementById('algsStartPractice')?.addEventListener('click', () => {
        if (!currentSet) return;
        const unlearnedOnly = DOM('algsPracticeUnlearnedOnly')?.checked;
        Practice.start(currentSet, unlearnedOnly);
        showStep(5);
    });
    DOM('algsStartWeak').addEventListener('click', () => {
        Practice.start(currentSet, false, true);
        showStep(5);
    });
    for (const id of ['algsPracticeUnlearnedOnly', 'algsWeakFirst']) DOM(id).addEventListener('change', () => {
        if (currentSet) renderAlgList(currentSet);
    });
})();
