/* ============================================================
   Next Cube Pro -- the timer: main class (continued in the timer-*.js files)
   ============================================================ */

class CubeTimer {
    constructor() {
        this.time = 0;
        this.isRunning = false;
        this.isHolding = false;
        this.holdTimeout = null;
        this.isReady = false;
        this.startTime = 0;
        this.animationFrame = null;

        // Inspection state
        this.isInspecting = false;
        this.inspectionInterval = null;
        this._waitForRelease = false;   // the press that stopped the timer is still down
        this._inspectionPress = false;  // the press that will start the inspection

        // Sessions management
        this.sessions = this.loadSessions();
        this.currentSessionId = this.loadCurrentSessionId();

        // Track previous bests for comparison
        // Initialize from existing solves so first new solve doesn't always trigger "New Best"
        this.previousBest = this.getBestTime();
        this.previousBestAo5 = this.getBestAverage(5);
        this.previousBestAo12 = this.getBestAverage(12);
        this.previousBestAo100 = this.getBestAverage(100);

        this.timerDisplay = document.getElementById('timerDisplay');
        this.timerContainer = this.timerDisplay?.closest('.timer-container');
        this.solvesList = document.getElementById('solvesList');
        this.titleStrip = document.getElementById('titleStrip');
        this.recordTitle = document.getElementById('recordTitle');
        this._scrambleRequestId = 0;
        this.currentScramble = null; // null while a new one is being generated
        this.initEventListeners();
        this.generateScramble();
        this.updateUI();
        this.drawChart();
        // Another window size or another version of the interface
        new ResizeObserver(() => this.drawChart()).observe(document.getElementById('progressChart'));
        this._applyMouseStartMode(); // Apply mouse/keyboard mode on load
        this._updateTargetTimeBtn();
        this._updateHonestModeBtn();
        if (this.sessions[this.currentSessionId]?.honestMode) {
            this._startHonestModeTicker();
        }
    }

    static defaultSession() {
        return {
            id: 'no-session',
            name: 'No Session',
            solves: [],
            subsessions: [],
            isDefault: true,
            discipline: '3x3',
            honestMode: null
        };
    }

    get solves() {
        return this.sessions[this.currentSessionId]?.solves || [];
    }

    set solves(value) {
        if (this.sessions[this.currentSessionId]) {
            this.sessions[this.currentSessionId].solves = value;
            this.saveSessions();
        }
    }

    get HOLD_DURATION() {
        return window.settingsManager ? window.settingsManager.settings.holdDelay : 600;
    }

    get TIMER_COLOR() {
        return window.settingsManager ? window.settingsManager.settings.timerColor : '#e8edf4';
    }

    initEventListeners() {
        // Keyboard: hold Space to start, any key stops. Everything the timer
        // measures uses the time of the event itself, not of its handling.
        const isFormControl = target => !!target && (
            target.closest?.('input, textarea, select, button, [contenteditable="true"]') || target.isContentEditable
        );
        document.addEventListener('keydown', (e) => {
            if (this.isRunning) {
                const systemKey = /^F\d+$/.test(e.key) || ['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'NumLock'].includes(e.key);
                if (systemKey || e.ctrlKey || e.metaKey || e.altKey) return;
                // The key that stopped the timer must not do anything else
                // (D would mark the fresh solve as DNF, Space would click a button).
                e.preventDefault();
                e.stopImmediatePropagation();
                if (e.repeat) return;
                this.stopTimer(this._eventTime(e));
                if (e.code === 'Space') this._waitForRelease = true;
                return;
            }
            if (e.key === 'Escape' && this.isInspecting && !CubeTimer.isOverlayOpen()) {
                e.stopImmediatePropagation();
                this._cancelHold();
                this.stopInspection();
                return;
            }
            if (e.code !== 'Space' || isFormControl(e.target) || CubeTimer.isOverlayOpen()) return;
            e.preventDefault();
            if (!e.repeat) this.handleSpaceDown();
        });

        document.addEventListener('keyup', (e) => {
            if (e.code !== 'Space') return;
            if (this.isHolding || this._waitForRelease || this._inspectionPress) {
                e.preventDefault();
                this.handleSpaceUp(this._eventTime(e));
            }
        });

        // Leaving the window while holding must not start or block the timer.
        window.addEventListener('blur', () => {
            this._cancelHold();
            this._waitForRelease = false;
        });

        // A button or list that was just used with the mouse keeps the focus and
        // would swallow the next Space. Keyboard users keep their focus.
        document.addEventListener('click', (e) => {
            if (e.detail > 0 && !CubeTimer.isOverlayOpen()) e.target.closest?.('button')?.blur();
        });

        // Touch control (mobile) — tap/hold to start/stop, mirrors spacebar behavior
        const touchArea = document.querySelector('.center-column');
        if (touchArea) {
            let touchActive = false;

            touchArea.addEventListener('touchstart', (e) => {
                if (this.isRunning) return; // see _stopOnAnyTouch
                if (e.target.closest('.target-time-btn, button, a, select, input, .new-scramble-btn')) return;
                // With the "More" menu open the tap only closes it.
                if (DOM('fireMenuDropdown')?.classList.contains('visible')) return;
                e.preventDefault();
                touchActive = true;
                this.handleSpaceDown();
            }, { passive: false });

            touchArea.addEventListener('touchend', (e) => {
                if (!touchActive) return;
                e.preventDefault();
                touchActive = false;
                this.handleSpaceUp(this._eventTime(e));
            }, { passive: false });

            touchArea.addEventListener('touchcancel', () => {
                touchActive = false;
                this._cancelHold();
            });
        }
        // While a solve is running the whole screen is the stop button.
        this._stopOnAnyTouch = (e) => {
            if (!this.isRunning) return;
            e.preventDefault();
            e.stopPropagation();
            this.stopTimer(this._eventTime(e));
        };

        // Statistics button
        const statsBtn = document.getElementById('statisticsBtn');
        if (statsBtn) {
            statsBtn.addEventListener('click', () => {
                this.openStatistics();
            });
        }

        // Sessions button
        const sessionsBtn = document.getElementById('sessionsBtn');
        if (sessionsBtn) {
            sessionsBtn.addEventListener('click', () => {
                this.openSessions();
            });
        }

        // Button controls
        document.getElementById('newScrambleBtn').addEventListener('click', () => {
            this.generateScramble();
        });

        DOM('streakButton')?.addEventListener('click', () => this.openStreakCalendar());
        DOM('streakPrevMonth')?.addEventListener('click', () => {
            this._streakCalendarMonth?.setMonth(this._streakCalendarMonth.getMonth() - 1);
            this._renderStreakMonth();
        });
        DOM('streakNextMonth')?.addEventListener('click', () => {
            if (!this._streakCalendarMonth) return;
            this._streakCalendarMonth.setMonth(this._streakCalendarMonth.getMonth() + 1);
            this._renderStreakMonth();
        });
        DOM('streakCloseIcon')?.addEventListener('click', () => {
            DOM('streakOverlay')?.classList.remove('visible');
        });
        DOM('streakOverlay')?.addEventListener('click', (e) => {
            if (e.target.id === 'streakOverlay') e.currentTarget.classList.remove('visible');
        });

        document.getElementById('dnfBtn').addEventListener('click', () => {
            this.markDNF();
        });

        document.getElementById('plusTwoBtn').addEventListener('click', () => {
            this.addPenalty();
        });

        document.getElementById('deleteBtn').addEventListener('click', () => {
            this.deleteSolve();
        });

        document.getElementById('editBtn').addEventListener('click', () => {
            this.editSolve();
        });

        document.getElementById('fireMenuImportExport').addEventListener('click', () => this.openImportExportModal());

        const importResultCloseBtn = document.getElementById('importResultCloseBtn');
        if (importResultCloseBtn) {
            importResultCloseBtn.addEventListener('click', () => {
                DOM('importResultOverlay').classList.remove('visible');
            });
        }

        const ieCloseBtn = document.getElementById('ieCloseBtn');
        if (ieCloseBtn) {
            ieCloseBtn.addEventListener('click', () => {
                DOM('importExportOverlay').classList.remove('visible');
            });
        }

        this._initAccountUI();

        const ieOverlay = DOM('importExportOverlay');
        if (ieOverlay) {
            ieOverlay.addEventListener('click', (e) => {
                const exportBtn = e.target.closest('[data-export]');
                const importBtn = e.target.closest('[data-import]');
                if (exportBtn) this._handleExportChoice(exportBtn.dataset.export);
                else if (importBtn) this._handleImportChoice(importBtn.dataset.import);
            });
        }

        this._initSessionsUI();

        this._initSolveCard();

        this._initTargetTimeUI();

        this._initHonestModeUI();
    }

    // True while any window (settings, shop, dialogs...) covers the timer.
    static isOverlayOpen() {
        return AppWindows.isOpen();
    }

    formatTime(seconds) {
        const hundredths = Math.round(seconds * 100);
        if (window.settingsManager?.settings.timeFormat === 'minutes' && hundredths >= 6000) {
            const rest = ((hundredths % 6000) / 100).toFixed(2).padStart(5, '0');
            return `${Math.floor(hundredths / 6000)}:${rest}`;
        }
        return (hundredths / 100).toFixed(2);
    }

    getBestTime(solves = this.solves) {
        return CubeStats.min(solves.map(CubeStats.result));
    }

    // After a language switch: everything the timer draws itself.
    _refreshTexts() {
        this._updateAuthBtnUI?.();
        this._updateTargetTimeBtn();
        this._updateHonestModeBtn();
        this.updateUI();
        const settings = window.settingsManager;
        settings?.buildBgOptions();
        if (DOM('holdDelayValue') && settings) DOM('holdDelayValue').textContent = `${tr('holdDelay')}: ${settings.settings.holdDelay} ms`;
    }

    updateUI() {
        SolveTags.render();
        // Update last 5 solves
        const last5 = this.solves.slice(0, 5);
        const solvesHTML = [];

        for (let i = 0; i < 5; i++) {
            if (i < last5.length) {
                const solve = last5[i];
                let timeStr;
                let classes = '';

                if (solve.dnf) {
                    timeStr = 'DNF';
                    classes = 'dnf';
                } else if (solve.penalty) {
                    const totalTime = solve.time + solve.penalty;
                    timeStr = `${this.formatTime(totalTime)} (+2)`;
                    classes = 'plus-two';
                } else {
                    timeStr = this.formatTime(solve.time);
                }

                solvesHTML.push(`
                    <li class="solve-item is-solve" title="${escapeHtml(tr('openSolve'))}" data-solve-id="${escapeHtml(solve.id)}">
                        <span class="solve-number">${i + 1}.</span>
                        <span class="solve-time ${classes}">${timeStr}</span>
                    </li>
                `);
            } else {
                solvesHTML.push(`
                    <li class="solve-item">
                        <span class="solve-number">${i + 1}.</span>
                        <span class="solve-time" style="color: var(--text-muted);">--</span>
                    </li>
                `);
            }
        }

        this.solvesList.innerHTML = solvesHTML.join('');
        this._updateSessionSwitchBtn();
        this.updateActivityStreakButton();

        // Calculate and update averages and best times
        this.updateAverages();
        this.updateBestTimes();
        this.drawChart();
        window.progression?.scheduleEvaluation('ui');
    }

    updateAverages() {
        const ao5 = this.calculateAverage(5);
        const ao12 = this.calculateAverage(12);
        const ao100 = this.calculateAverage(100);
        const sessionAvg = this.calculateSessionAverage();

        // Update left column
        const avgElements = document.querySelectorAll('.averages .average-value');
        avgElements[0].textContent = ao5 !== null ? this.formatTime(ao5) : '--';
        avgElements[1].textContent = ao12 !== null ? this.formatTime(ao12) : '--';

        // Update Ao100 in left column
        const avgAo100Value = document.getElementById('avgAo100Value');
        if (avgAo100Value) avgAo100Value.textContent = ao100 !== null ? this.formatTime(ao100) : '--';

        // Update bottom stats
        const statValues = document.querySelectorAll('.stat-value');
        statValues[0].textContent = ao5 !== null ? this.formatTime(ao5) : '--';
        statValues[1].textContent = ao12 !== null ? this.formatTime(ao12) : '--';
        statValues[2].textContent = sessionAvg !== null ? this.formatTime(sessionAvg) : '--';
    }

    updateBestTimes() {
        const best = this.getBestTime();
        const bestAo5 = this.getBestAverage(5);
        const bestAo12 = this.getBestAverage(12);
        const bestAo100 = this.getBestAverage(100);

        const bestElements = document.querySelectorAll('.best-times .best-value');
        bestElements[0].textContent = best !== null ? this.formatTime(best) : '--';
        bestElements[1].textContent = bestAo5 !== null ? this.formatTime(bestAo5) : '--';
        bestElements[2].textContent = bestAo12 !== null ? this.formatTime(bestAo12) : '--';

        // Update Ao100 in right column
        const bestAo100Value = document.getElementById('bestAo100Value');
        if (bestAo100Value) bestAo100Value.textContent = bestAo100 !== null ? this.formatTime(bestAo100) : '--';
    }

    getBestAverage(count, solves = this._countedSolves()) {
        return CubeStats.min(CubeStats.rolling(solves.map(CubeStats.result), count));
    }

    // Solves that take part in the averages (without excluded subsessions).
    _countedSolves() {
        const excluded = this._getExcludedSolveIds();
        return excluded.size > 0 ? this.solves.filter(s => !excluded.has(s.id)) : this.solves;
    }

    // Returns Set of solve IDs that are excluded from session averages
    _getExcludedSolveIds(session = this.sessions[this.currentSessionId]) {
        const excluded = new Set();
        (session?.subsessions || []).forEach(ss => {
            if (ss.excludeFromAvg) ss.solveIds.forEach(id => excluded.add(id));
        });
        return excluded;
    }

    calculateAverage(count) {
        const eligible = this._countedSolves();
        if (eligible.length < count) return null;
        return this.calculateAverageForSubset(eligible.slice(0, count));
    }

    calculateAverageForSubset(solves) {
        return CubeStats.average(solves.map(CubeStats.result));
    }

    calculateSessionAverage() {
        const excluded = this._getExcludedSolveIds();
        const validSolves = this.solves.filter(s => !s.dnf && !excluded.has(s.id));
        if (validSolves.length === 0) return null;

        const sum = validSolves.reduce((acc, s) => acc + s.time + (s.penalty || 0), 0);
        return sum / validSolves.length;
    }

    async generateScramble() {
        const session = this.sessions[this.currentSessionId];
        const discipline = session?.discipline || '3x3';
        // A scramble takes a moment to make, so show a placeholder first.
        const el = DOM('scrambleText');
        const requestId = ++this._scrambleRequestId;
        this.currentScramble = null;
        if (el) el.textContent = '...';
        this._showScrambleNet(discipline, null);
        window.dispatchEvent(new CustomEvent('scramblechange'));
        const scramble = await ScrambleGenerator.getScramble(discipline);
        // Ignore stale results if the discipline changed while we were waiting.
        if (requestId !== this._scrambleRequestId) return;
        this.currentScramble = scramble;
        // A Square-1 turn like "(1, 0)" stays on one line
        if (el) el.textContent = scramble?.replace(/, /g, ',\u00a0') ?? tr(location.protocol === 'file:' ? 'scrambleOnlySite' : 'scrambleFailed');
        this._showScrambleNet(discipline, scramble);
        window.dispatchEvent(new CustomEvent('scramblechange'));
    }

    // 2D picture of the scrambled puzzle; the old one is dimmed while a new scramble is made.
    _showScrambleNet(discipline, scramble) {
        const picture = scramble ? ScrambleNet.svg(discipline, scramble) : null;
        document.querySelectorAll('.scramble-net').forEach(el => {
            el.classList.toggle('waiting', !scramble);
            el.dataset.puzzle = discipline;
            // How to hold the puzzle differs; translations.js reads the key again when the language changes
            const label = { sq1: 'scrambleNetSquare1', clock: 'scrambleNetClock' }[discipline] || 'scrambleNet';
            el.dataset.trAttr = el.dataset.trAttr.replace(/scrambleNet\w*/g, label);
            for (const name of ['title', 'aria-label']) if (el.hasAttribute(name)) el.setAttribute(name, tr(label));
            if (scramble) el.innerHTML = picture;
        });
        if (scramble) {
            const length = scramble.length > 230 ? 'huge' : scramble.length > 100 ? 'long' : 'short';
            document.querySelector('.scramble-section').dataset.length = length;
        }
    }
}
