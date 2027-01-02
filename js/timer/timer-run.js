/* ============================================================
   Next Cube Pro -- start, stop, inspection
   ============================================================ */

extendClass(CubeTimer, class {
    // Moment of an input event on the performance.now() clock.
    _eventTime(event) {
        const now = performance.now();
        const at = Number(event?.timeStamp);
        return at > 0 && at <= now && now - at < 1000 ? at : now;
    }

    // Always in a round of the competition mode. Blindfolded there is none
    // (WCA B1a): the time runs from the first look.
    usesInspection() {
        return this.sessions[this.currentSessionId]?.discipline !== '3x3bld'
            && !!(window.settingsManager?.settings.inspection || Competition.active());
    }

    // Space / finger / mouse button pressed (the timer is not running).
    handleSpaceDown(at = performance.now()) {
        if (this.isRunning) {
            this.stopTimer(at);
            this._waitForRelease = true;
            return;
        }
        // The press that stopped the timer has to end before a new one counts.
        if (this.isHolding || this._waitForRelease) return;

        // With inspection on, the first press only starts the inspection (on
        // release); holding to start the solve happens during it.
        if (this.usesInspection() && !this.isInspecting) {
            this._inspectionPress = true;
            return;
        }

        this.isHolding = true;
        this.isReady = false;
        this.timerDisplay.classList.remove('target-met', 'target-missed');
        if (this.timerContainer) {
            this.timerContainer.style.setProperty('--hold-duration', `${this.HOLD_DURATION}ms`);
            this.timerContainer.classList.remove('ready');
            this.timerContainer.classList.add('holding');
        }
        this.holdTimeout = setTimeout(() => {
            this.isReady = true;
            this.timerDisplay.classList.add('ready');
            this.timerContainer?.classList.replace('holding', 'ready');
        }, this.HOLD_DURATION);
    }

    handleSpaceUp(at = performance.now()) {
        if (this._waitForRelease) { this._waitForRelease = false; return; }
        if (this.isRunning) return;
        if (this._inspectionPress) {
            this._inspectionPress = false;
            this.startInspection(at);
            return;
        }
        const ready = this.isHolding && this.isReady;
        this._cancelHold(); // released too early: inspection, if any, simply goes on
        if (ready) this.startTimer(at);
    }

    _cancelHold() {
        clearTimeout(this.holdTimeout);
        this.holdTimeout = null;
        this.isHolding = false;
        this.isReady = false;
        this._inspectionPress = false;
        this.timerDisplay.classList.remove('ready');
        this.timerContainer?.classList.remove('holding', 'ready');
    }

    startTimer(at = performance.now()) {
        // WCA A4d: started 15-17 s after the beginning of the inspection = +2.
        this._startPenalty = null;
        if (this.isInspecting) {
            if (this._inspectionMode() === 'wca' && at - this._inspectionStartedAt >= 15000) this._startPenalty = 2;
            this.stopInspection();
        } else {
            this._solveScramble = this.currentScramble;
        }

        this.isRunning = true;
        document.body.classList.add('is-solving'); // the links to other pages step aside
        this.usesCamera = false; // js/camera/hands-camera.js
        this.touchedAt = null;   // the hands seem to be back: the digits wait
        this.startTime = at;
        this.time = 0;
        this._cancelHold();
        this.timerDisplay.classList.remove('target-met', 'target-missed');
        this.timerDisplay.classList.add('running');
        this.hideNewBestIndicator();
        AnalysisWindow.forget();
        SolveTags.forget();
        document.addEventListener('touchstart', this._stopOnAnyTouch, { capture: true, passive: false });

        // Reset Target Time beeper state for the new solve
        this._ttNextBeepAt = undefined;
        this._ttLongBeepFired = false;

        // Hide UI if enabled
        if (window.settingsManager?.settings?.hideUiDuringSolve) {
            this._setHideUiActive(true);
        }

        // Running colour chosen in the settings; the default one is left to CSS
        // in the light theme, where it would be unreadable.
        const timerColor = this.TIMER_COLOR;
        const unreadable = document.body.classList.contains('light-theme') && timerColor === '#e8edf4';
        this.timerDisplay.style.setProperty('--running-color', timerColor);
        this.timerDisplay.classList.toggle('own-color', !unreadable);

        window.settingsManager?.playSound('start');
        this.updateTimer();
        TimerFx.started();
        KeepAwake.solve(true);
        CameraSwitch.started();
    }

    // ── Inspection ──
    // Counted from its start time, so it can neither drift nor be restarted by
    // pressing Space. WCA mode: "8 seconds" / "12 seconds" calls, +2 when the
    // solve starts after 15 s, DNF after 17 s. Training mode: starts by itself.
    _inspectionMode() {
        return window.settingsManager?.settings.inspectionMode === 'training' && !Competition.active() ? 'training' : 'wca';
    }

    startInspection(at = performance.now()) {
        this.isInspecting = true;
        KeepAwake.solve(true);
        SolveTags.forget();
        this._inspectionStartedAt = at;
        this._inspectionCalled = 0;
        this._solveScramble = this.currentScramble;
        this.timerDisplay.classList.remove('target-met', 'target-missed');
        this.timerDisplay.classList.add('inspection-countdown');
        this.updateInspection();
        this.inspectionInterval = setInterval(() => this.updateInspection(), 50);
    }

    updateInspection() {
        if (!this.isInspecting) return;
        const elapsed = (performance.now() - this._inspectionStartedAt) / 1000;
        const training = this._inspectionMode() === 'training';

        if (training && elapsed >= 15) {
            this._waitForRelease = this.isHolding;
            this.startTimer();
            return;
        }
        if (elapsed >= 17) {
            this._waitForRelease = this.isHolding;
            this._cancelHold();
            this.stopInspection();
            this.saveSolveDNF();
            return;
        }

        // WCA judges call "8 seconds" and "12 seconds".
        for (const call of [8, 12]) {
            if (elapsed >= call && this._inspectionCalled < call) {
                this._inspectionCalled = call;
                window.settingsManager?.speakInspectionWarning(call);
            }
        }

        const text = elapsed >= 15 ? '+2' : String(Math.ceil(15 - elapsed));
        if (this.timerDisplay.textContent !== text) this.timerDisplay.textContent = text;
        this.timerDisplay.classList.toggle('inspection-8', elapsed >= 8 && elapsed < 12);
        this.timerDisplay.classList.toggle('inspection-12', elapsed >= 12);
    }

    stopInspection() {
        clearInterval(this.inspectionInterval);
        this.inspectionInterval = null;
        this.isInspecting = false;
        KeepAwake.solve(false);
        this.timerDisplay.textContent = '0.00';
        this.timerDisplay.classList.remove('inspection-countdown', 'inspection-8', 'inspection-12');
    }

    // turns: what a smart cube has seen, see js/bluetooth/solve-analysis.js
    stopTimer(at = performance.now(), turns = null) {
        this.isRunning = false;
        document.body.classList.remove('is-solving');
        KeepAwake.solve(false);
        cancelAnimationFrame(this.animationFrame);
        this.time = CubeStats.truncate(Math.max(0, at - this.startTime) / 1000);
        this.timerDisplay.classList.remove('running', 'own-color');
        this.timerDisplay.textContent = this.formatTime(this.time + (this._startPenalty || 0)) + (this._startPenalty ? '+' : '');
        // The rest of this touch must not press what lies under the finger.
        setTimeout(() => document.removeEventListener('touchstart', this._stopOnAnyTouch, { capture: true }), 0);

        // Restore hidden UI
        this._setHideUiActive(false);

        window.settingsManager?.playSound('stop');

        // Save current bests before adding new solve
        this.previousBest = this.getBestTime();
        this.previousBestAo5 = this.getBestAverage(5);
        this.previousBestAo12 = this.getBestAverage(12);
        this.previousBestAo100 = this.getBestAverage(100);

        const solve = this.saveSolve(this.time, this._startPenalty, turns);
        this._startPenalty = null;
        if (turns) AnalysisWindow.solved(solve);
        CameraSwitch.solved(solve);
        SolveTags.solved(solve);
        CubeVoice.solved(solve, this.previousBest !== null && CubeStats.result(solve) < this.previousBest);

        // Target Time: flash the timer green (goal met) or red (goal missed)
        this.timerDisplay.classList.remove('target-met', 'target-missed');
        if (solve.targetMet !== null) this.timerDisplay.classList.add(solve.targetMet ? 'target-met' : 'target-missed');

        // Generate new scramble
        setTimeout(() => {
            this.generateScramble();
        }, 500);
    }

    updateTimer() {
        if (!this.isRunning) return;

        const elapsed = Math.max(0, (this.touchedAt ?? performance.now()) - this.startTime) / 1000;
        this.time = elapsed;
        this.timerDisplay.textContent = this.formatTime(CubeStats.truncate(elapsed));
        this._updateTargetTimeBeeper(elapsed);

        this.animationFrame = requestAnimationFrame(() => this.updateTimer());
    }

    // ─── Mouse Start & Hide UI ────────────────────────
    _applyMouseStartMode() {
        const s = window.settingsManager?.settings;
        const mouseStart = s?.mouseStart || false;

        // NOTE: the clickable area is `.center-column` (same element used for
        // touch start/stop below) — there is no #timerContainer in the DOM,
        // which was the reason this never fired before.
        const tc = document.querySelector('.center-column');
        if (!tc) return;

        // Remove any previously bound mouse handlers
        if (this._mouseStartDownHandler) {
            tc.removeEventListener('mousedown', this._mouseStartDownHandler);
            tc.removeEventListener('mouseup', this._mouseStartUpHandler);
            tc.removeEventListener('mouseleave', this._mouseStartLeaveHandler);
            this._mouseStartDownHandler = null;
            this._mouseStartUpHandler = null;
            this._mouseStartLeaveHandler = null;
        }

        if (mouseStart) {
            // Reuse the exact same state machine as spacebar/touch so hold delay,
            // "ready" color, inspection and hide-UI all behave identically.
            this._mouseHolding = false;

            this._mouseStartDownHandler = (e) => {
                if (e.button !== 0) return; // left click only
                if (e.target.closest('.target-time-btn, button, a, select, input')) return;
                e.preventDefault();
                this._mouseHolding = true;
                this.handleSpaceDown();
            };

            this._mouseStartUpHandler = (e) => {
                if (!this._mouseHolding) return;
                e.preventDefault();
                this._mouseHolding = false;
                this.handleSpaceUp();
            };

            this._mouseStartLeaveHandler = () => {
                // Mouse left the area mid-hold: call the start off, so we
                // neither start by accident nor get stuck "holding".
                if (this._mouseHolding && !this.isRunning) {
                    this._mouseHolding = false;
                    this._waitForRelease = false;
                    this._cancelHold();
                }
            };

            tc.addEventListener('mousedown', this._mouseStartDownHandler);
            tc.addEventListener('mouseup', this._mouseStartUpHandler);
            tc.addEventListener('mouseleave', this._mouseStartLeaveHandler);
            tc.style.cursor = 'pointer';
        } else {
            tc.style.cursor = '';
        }

        // Keep the on-screen hint ("Space..." vs "Click...") in sync
        if (window.settingsManager) {
            window.settingsManager.updateTimerHint();
        }
    }

    _setHideUiActive(active) {
        document.body.classList.toggle('solve-focus-mode',!!active);
    }
});
