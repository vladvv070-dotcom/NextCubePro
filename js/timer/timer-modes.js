/* ============================================================
   Next Cube Pro -- target time and honest mode
   ============================================================ */

extendClass(CubeTimer, class {
    // Target time window
    _initTargetTimeUI() {
        // ── Target Time ──
        const targetTimeBtn = DOM('targetTimeBtn');
        const targetTimeOverlay = document.getElementById('targetTimeOverlay');
        const targetTimeToggle = document.getElementById('targetTimeToggle');
        const targetTimeInput = document.getElementById('targetTimeInput');

        const openTargetTimeModal = () => {
            const s = window.settingsManager.settings;
            targetTimeToggle.classList.toggle('active', !!s.targetTimeEnabled);
            targetTimeInput.value = s.targetTime ? this.formatTime(s.targetTime) : '';
            targetTimeOverlay.classList.add('visible');
            setTimeout(() => targetTimeInput.focus(), 50);
        };

        if (targetTimeBtn) targetTimeBtn.addEventListener('click', openTargetTimeModal);

        if (targetTimeToggle) {
            targetTimeToggle.addEventListener('click', () => {
                targetTimeToggle.classList.toggle('active');
            });
        }

        const closeTargetTimeModal = () => targetTimeOverlay.classList.remove('visible');

        const targetTimeCancel = document.getElementById('targetTimeCancel');
        if (targetTimeCancel) targetTimeCancel.addEventListener('click', closeTargetTimeModal);

        const targetTimeSave = document.getElementById('targetTimeSave');
        if (targetTimeSave) {
            targetTimeSave.addEventListener('click', () => {
                const enabled = targetTimeToggle.classList.contains('active');
                const parsed = this._parseGoalTimeInput(targetTimeInput.value);

                if (enabled && !parsed) {
                    alert(tr('invalidTime'));
                    return;
                }

                // A bare number like "1700" is technically valid (1700
                // seconds = 28:20), but that's an unusual single-solve goal
                // and often means someone meant to type something shorter.
                // Double-check before saving instead of silently accepting it.
                if (enabled && parsed && parsed.time > 300) {
                    if (!confirm(tr('goalTooBig', { time: this.formatTime(parsed.time) }))) return;
                }

                const s = window.settingsManager.settings;
                s.targetTimeEnabled = enabled;
                if (parsed) s.targetTime = parsed.time;
                window.settingsManager.saveSettings();

                this._updateTargetTimeBtn();
                closeTargetTimeModal();
            });
        }
    }

    // Honest mode window
    _initHonestModeUI() {
        // ── Honest Mode ──
        const honestModeBtn = DOM('honestModeBtn');
        const honestModeOverlay = DOM('honestModeOverlay');
        const hmIdleState = document.getElementById('hmIdleState');
        const hmActiveState = document.getElementById('hmActiveState');
        const honestModeMinutesInput = document.getElementById('honestModeMinutesInput');
        const hmCountdownDisplay = DOM('hmCountdownDisplay');

        const openHonestModeModal = () => {
            const session = this.sessions[this.currentSessionId];
            const active = session && session.honestMode;

            if (active) {
                hmIdleState.style.display = 'none';
                hmActiveState.style.display = 'block';
                this._refreshHonestModeCountdownDisplay();
            } else {
                hmIdleState.style.display = 'block';
                hmActiveState.style.display = 'none';
                honestModeMinutesInput.value = '';
            }

            honestModeOverlay.classList.add('visible');
            if (!active) setTimeout(() => honestModeMinutesInput.focus(), 50);
        };

        if (honestModeBtn) honestModeBtn.addEventListener('click', openHonestModeModal);

        const closeHonestModeModal = () => honestModeOverlay.classList.remove('visible');

        const honestModeCancel = document.getElementById('honestModeCancel');
        if (honestModeCancel) honestModeCancel.addEventListener('click', closeHonestModeModal);

        const honestModeStart = document.getElementById('honestModeStart');
        if (honestModeStart) {
            honestModeStart.addEventListener('click', () => {
                const parsed = this._parseHonestModeMinutes(honestModeMinutesInput.value);
                if (!parsed || parsed.time <= 0) {
                    alert(tr('honestModeMinutesPrompt'));
                    return;
                }
                this.startHonestMode(parsed.time);
                closeHonestModeModal();
            });
        }

        // Just closes the modal — Honest Mode itself can't be stopped early,
        // that would defeat the point. It only ends when the timer runs out.
        const honestModeCloseActive = DOM('honestModeCloseActive');
        if (honestModeCloseActive) {
            honestModeCloseActive.addEventListener('click', closeHonestModeModal);
        }
    }

    _refreshHonestModeCountdownDisplay() {
        const display = DOM('hmCountdownDisplay');
        if (!display) return;
        const session = this.sessions[this.currentSessionId];
        if (!session || !session.honestMode) return;

        const remaining = Math.max(0, session.honestMode.endsAt - Date.now());
        const m = Math.floor(remaining / 60000);
        const s = Math.floor((remaining % 60000) / 1000);
        display.textContent = `${m}:${String(s).padStart(2, '0')}`;
    }

    // Refreshes the Target Time pill and the goal label near the timer,
    // to reflect current settings.
    _updateTargetTimeBtn() {
        const btn = DOM('targetTimeBtn');
        const label = document.getElementById('targetTimeBtnLabel');
        const goalLabel = document.getElementById('targetTimeGoalLabel');

        const s = window.settingsManager?.settings;
        const lang = getLang();
        const t = translations[lang] || translations.en;
        const isSet = s && s.targetTimeEnabled && s.targetTime > 0;

        const text = isSet ? this.formatTime(s.targetTime) : (t.targetTimeLabel || 'Target Time');

        if (btn && label) {
            label.textContent = text;
            btn.classList.toggle('active', !!isSet);
        }

        if (goalLabel) {
            if (isSet) {
                const usesMinutes = s.targetTime >= 60;
                const timeStr = this.formatTime(s.targetTime);
                const display = (!usesMinutes && Number.isInteger(s.targetTime))
                    ? String(s.targetTime) : timeStr;
                const unit = usesMinutes ? '' : ` ${t.secAbbrev || 'sec'}`;
                goalLabel.textContent = `${t.targetGoalPrefix || 'Goal:'} ${display}${unit}`;
                goalLabel.style.display = 'block';
            } else {
                goalLabel.style.display = 'none';
            }
        }
    }

    // Target Time: beeps faster and faster as elapsed time approaches the goal,
    // then one long beep exactly at the goal, then silence — makes it obvious
    // the goal was missed without having to look at the timer.
    _updateTargetTimeBeeper(elapsed) {
        const s = window.settingsManager?.settings;
        if (!s || !s.targetTimeEnabled || !s.targetTime || s.targetTime <= 0) return;

        const target = s.targetTime;
        const warnWindow = Math.min(5, target * 0.5); // seconds before target when beeping starts
        const remaining = target - elapsed;

        if (remaining <= 0) {
            if (!this._ttLongBeepFired) {
                this._ttLongBeepFired = true;
                window.settingsManager.playTargetBeep('long');
            }
            return;
        }

        if (remaining > warnWindow) return;

        if (this._ttNextBeepAt === undefined || elapsed >= this._ttNextBeepAt) {
            window.settingsManager.playTargetBeep('short');
            const ratio = Math.max(0, remaining / warnWindow); // 1 (far) -> 0 (close)
            const interval = 0.12 + 0.68 * ratio; // seconds until next beep, shrinks as we approach target
            this._ttNextBeepAt = elapsed + interval;
        }
    }

    // ════════════════════════════════════════════════════════════
    // Honest Mode
    // ════════════════════════════════════════════════════════════
    // A timed run where solves can't be deleted or edited while it's active
    // (but +2/DNF stay available). Implemented as an auto-created subsession
    // (green stripe in Solve History) whose solves get locked only while
    // session.honestMode is set; once it ends (timer runs out or user stops
    // it early) the lock lifts immediately — the subsession itself stays
    // forever as a visual record, it just stops being "in progress".

    // Called right after a new solve is added to a session, while its Honest
    // Mode run (if any) is still active — tags the solve into that subsession.
    _registerSolveInHonestMode(session, solve) {
        if (!session || !session.honestMode) return;
        const ss = (session.subsessions || []).find(s => s.id === session.honestMode.subsessionId);
        if (ss) ss.solveIds.push(solve.id);
    }

    // True if this solve currently can't be deleted/edited because it belongs
    // to an in-progress Honest Mode run.
    _isSolveHonestLocked(session, solve) {
        if (!session || !session.honestMode || !solve) return false;
        const ss = (session.subsessions || []).find(s => s.id === session.honestMode.subsessionId);
        return !!ss && ss.solveIds.includes(solve.id);
    }

    _honestModeLockedAlert() {
        alert(tr('honestModeLocked'));
    }

    _honestModeSessionLabel(count) {
        return count === 0 ? 'HONEST MODE' : `HONEST MODE ${count + 1}`;
    }

    startHonestMode(minutes) {
        const session = this.sessions[this.currentSessionId];
        if (!session || !minutes || minutes <= 0) return;

        if (!session.subsessions) session.subsessions = [];
        const existingHonestCount = session.subsessions.filter(ss => ss.name.startsWith('HONEST MODE')).length;

        const subsession = {
            id: `ss_honest_${Date.now()}`,
            name: this._honestModeSessionLabel(existingHonestCount),
            color: '#4ade80', // green — matches the existing subsession palette
            excludeFromAvg: false, // honest solves count toward the real average by default
            solveIds: []
        };
        session.subsessions.push(subsession);

        session.honestMode = {
            subsessionId: subsession.id,
            endsAt: Date.now() + Math.round(minutes * 60 * 1000)
        };

        this.saveSessions();
        if (window.sessionsManager) {
            window.sessionsManager.populateSolveHistory();
            window.sessionsManager.renderSubsessionStats();
            window.sessionsManager.renderSubsessionPie();
        }
        this._updateHonestModeBtn();
        this._startHonestModeTicker();
    }

    // Ends the CURRENT session's active Honest Mode run, whether it expired
    // naturally or the user stopped it early. The subsession stays; only the
    // active lock is cleared.
    endHonestMode() {
        const session = this.sessions[this.currentSessionId];
        if (session) {
            session.honestMode = null;
            this.saveSessions();
        }
        if (this._honestModeInterval) {
            clearInterval(this._honestModeInterval);
            this._honestModeInterval = null;
        }
        this._updateHonestModeBtn();
        if (window.sessionsManager) window.sessionsManager.populateSolveHistory();
    }

    _startHonestModeTicker() {
        if (this._honestModeInterval) clearInterval(this._honestModeInterval);
        this._honestModeInterval = setInterval(() => {
            const session = this.sessions[this.currentSessionId];
            if (!session || !session.honestMode) {
                clearInterval(this._honestModeInterval);
                this._honestModeInterval = null;
                return;
            }
            if (session.honestMode.endsAt <= Date.now()) {
                this.endHonestMode();
            } else {
                this._updateHonestModeBtn();
            }
        }, 1000);
    }

    // Refreshes the Honest Mode pill to reflect the CURRENTLY SELECTED
    // session's state — call this on session switch too.
    _updateHonestModeBtn() {
        const btn = DOM('honestModeBtn');
        const label = document.getElementById('honestModeBtnLabel');

        const session = this.sessions[this.currentSessionId];
        const lang = getLang();
        const t = translations[lang] || translations.en;
        const active = session && session.honestMode;

        let text;
        if (active) {
            const remaining = Math.max(0, session.honestMode.endsAt - Date.now());
            const m = Math.floor(remaining / 60000);
            const s = Math.floor((remaining % 60000) / 1000);
            text = `${m}:${String(s).padStart(2, '0')}`;
        } else {
            text = t.honestModeLabel || 'Honest Mode';
        }

        if (btn && label) {
            label.textContent = text;
            btn.classList.toggle('active', !!active);
        }

        const overlay = DOM('honestModeOverlay');
        if (overlay && overlay.classList.contains('visible')) {
            this._refreshHonestModeCountdownDisplay();
        }
    }

    // Parses the Target Time goal field. Deliberately NOT the same convention
    // as _parseTimeInput: there, bare digits are csTimer-style digit-entry
    // (last 2 digits = hundredths), which is right for typing a stopwatch
    // reading but wrong for a goal — someone typing "15" here means "15
    // whole seconds", not 0.15s. So here, bare digits are just seconds.
    //   "15"       -> 15s
    //   "15.5"     -> 15.5s
    //   "1:30"     -> 90s
    _parseGoalTimeInput(input) {
        if (input === null) return null;
        let str = input.trim();
        if (str === '') return null;

        str = str.replace(',', '.');
        let totalSeconds = null;

        if (str.includes(':')) {
            const parts = str.split(':');
            const secPart = parseFloat(parts.pop());
            if (isNaN(secPart)) return null;
            let minutes = 0;
            for (const p of parts) {
                const n = parseInt(p, 10);
                if (isNaN(n)) return null;
                minutes = minutes * 60 + n;
            }
            totalSeconds = minutes * 60 + secPart;
        } else {
            // Covers both "15" and "15.5" — a bare number is just that many seconds.
            const n = parseFloat(str);
            if (isNaN(n)) return null;
            totalSeconds = n;
        }

        if (totalSeconds === null || isNaN(totalSeconds) || totalSeconds <= 0) return null;
        return { dnf: false, time: totalSeconds };
    }

    // Honest Mode's duration field is in MINUTES, not seconds — this needs
    // its own parser rather than reusing _parseGoalTimeInput (which used to
    // be shared here and caused real confusion: a bare "1700" would be read
    // as 1700 seconds by that parser, then treated as 1700 MINUTES by
    // startHonestMode, i.e. nearly 28 hours). A bare number here is always
    // whole minutes; "mm:ss" style input isn't meaningful for a duration
    // field, so it isn't supported.
    _parseHonestModeMinutes(input) {
        if (input === null) return null;
        const str = input.trim().replace(',', '.');
        if (str === '') return null;

        const n = parseFloat(str);
        if (isNaN(n) || n <= 0) return null;
        if (n > 300) return null; // sanity cap: 5 hours is already generous for one session

        return { time: n };
    }
});
