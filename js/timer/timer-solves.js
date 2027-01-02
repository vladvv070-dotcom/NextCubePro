/* ============================================================
   Next Cube Pro -- saving, editing and deleting solves, new records
   ============================================================ */

extendClass(CubeTimer, class {
    _storeSolve(solve) {
        const session = this._targetSession();
        session.solves.unshift(solve);
        this._registerSolveInHonestMode(session, solve);
        this.saveSessions();
        window.AutoSave?.solveAdded();
        window.AppSync?.pushNewSolve(this.currentSessionId, solve);
        this.refreshSessionsWindow();
    }

    saveSolve(time, penalty = null, turns = null) {
        const s = window.settingsManager?.settings;
        const targetMet = (s && s.targetTimeEnabled && s.targetTime > 0)
            ? (time + (penalty || 0) <= s.targetTime)
            : null; // null = Target Time wasn't active for this solve

        const solve = this._newSolve({ time, penalty, targetMet, ...(turns && { turns }) });
        this._storeSolve(solve);
        this.updateUI();
        this.checkNewRecords(time);

        // Trigger commentary
        if (window.commentary) {
            this.triggerCommentary();
        }
        return solve;
    }

    // The scramble is the one shown when the solve (or its inspection) began;
    // empty if it had not been generated yet.
    _newSolve(fields) {
        const now = Date.now(), camera = this.usesCamera;
        this.usesCamera = false;
        return {
            id: `s_${now}_${Math.random().toString(36).slice(2,7)}`,
            time: 0,
            timestamp: now,
            updatedAt: now,
            scramble: this._solveScramble ?? '',
            penalty: null,
            dnf: false,
            ...Competition.tag(),
            ...(camera && { camera: true }), // measured by a camera: not for the leaderboard
            ...fields
        };
    }

    // Inspection expired (WCA mode): the attempt is a DNF.
    saveSolveDNF() {
        const solve = this._newSolve({ dnf: true });
        this._storeSolve(solve);
        CubeVoice.solved(solve, false);
        this.timerDisplay.textContent = 'DNF';
        this.updateUI();

        // Trigger commentary with DNF context
        if (window.commentary) {
            window.commentary.show({ isDNF: true });
        }

        // Generate new scramble
        setTimeout(() => {
            this.generateScramble();
        }, 500);
    }

    checkNewRecords(time) {
        const messages = [];

        // Check single best - only if ACTUALLY better
        const currentBest = this.getBestTime();
        if (currentBest !== null && (this.previousBest === null || currentBest < this.previousBest)) {
            messages.push('single');
        }

        // Check Ao5 best - only if we have enough solves and it's better
        if (this.solves.length >= 5) {
            const currentBestAo5 = this.getBestAverage(5);
            if (currentBestAo5 !== null && (this.previousBestAo5 === null || currentBestAo5 < this.previousBestAo5)) {
                messages.push('ao5');
            }
        }

        // Check Ao12 best
        if (this.solves.length >= 12) {
            const currentBestAo12 = this.getBestAverage(12);
            if (currentBestAo12 !== null && (this.previousBestAo12 === null || currentBestAo12 < this.previousBestAo12)) {
                messages.push('ao12');
            }
        }

        // Check Ao100 best
        if (this.solves.length >= 100) {
            const currentBestAo100 = this.getBestAverage(100);
            if (currentBestAo100 !== null && (this.previousBestAo100 === null || currentBestAo100 < this.previousBestAo100)) {
                messages.push('ao100');
            }
        }

        TimerFx.finished(messages.includes('single'));

        // Show messages sequentially
        if (messages.length > 0) {
            this.showNewBestMessages(messages);
        }
    }

    showNewBestMessages(messages) {
        const initialDelay = 2500; // wait 2.5s after the record before starting the slide-in animation
        const holdDuration = 5000; // each record label stays visible for 5s
        messages.forEach((message, index) => {
            setTimeout(() => {
                this.showNewBestIndicator(message);
            }, initialDelay + index * holdDuration);
        });
    }

    showNewBestIndicator(key) {
        if (!this.titleStrip || !this.recordTitle) return;

        const lang = getLang();
        const t = translations[lang] || translations.en;
        const textMap = {
            single: t.newBestSingle,
            ao5: t.newBestAo5,
            ao12: t.newBestAo12,
            ao100: t.newBestAo100
        };
        const message = textMap[key];
        if (!message) return;

        this.recordTitle.textContent = message;
        this.titleStrip.classList.add('showing-record');
        requestAnimationFrame(()=>{
            this.recordTitle.style.fontSize='';
            const wrap=this.titleStrip.closest('.title-strip-wrap');
            const available=Math.max(1,(wrap?.clientWidth||this.recordTitle.clientWidth)-12);
            const range=document.createRange();range.selectNodeContents(this.recordTitle);
            const naturalWidth=range.getBoundingClientRect().width;
            if(naturalWidth>available){
                const naturalSize=parseFloat(getComputedStyle(this.recordTitle).fontSize)||18;
                this.recordTitle.style.fontSize=`${Math.max(8,naturalSize*(available/naturalWidth)*.92).toFixed(2)}px`;
            }
            range.detach?.();
        });

        clearTimeout(this._newBestTimeout);
        this._newBestTimeout = setTimeout(() => {
            this.titleStrip.classList.remove('showing-record');
        }, 5000);
    }

    hideNewBestIndicator() {
        clearTimeout(this._newBestTimeout);
        if (this.titleStrip) this.titleStrip.classList.remove('showing-record');
    }

    triggerCommentary() {
        if (this.solves.length === 0) return;

        const lastSolve = this.solves[0];
        const sessionAvg = this.calculateSessionAverage();

        // Build context for commentary
        const context = {
            isDelete: false,
            isDNF: lastSolve.dnf,
            isPluTwo: lastSolve.penalty === 2,
            isNewPB: false,
            isAverageImproved: false,
            isAverageWorsened: false,
            isTargetSuccess: false,
            isTargetFail: false,
            isFast: false,
            isSlow: false
        };

        // Check if new PB
        const best = this.getBestTime();
        if (best !== null && this.previousBest !== null && best < this.previousBest) {
            context.isNewPB = true;
        }

        // Check average trends (if we have enough data)
        if (this.solves.length >= 5 && sessionAvg !== null) {
            const currentAo5 = this.calculateAverage(5);
            // The average before this solve
            const counted = this._countedSolves();
            const previousAo5 = counted.length > 5 ? this.calculateAverageForSubset(counted.slice(1, 6)) : null;
            if (currentAo5 !== null && previousAo5 !== null) {
                if (currentAo5 < previousAo5) {
                    context.isAverageImproved = true;
                } else if (currentAo5 > previousAo5 * 1.1) {
                    context.isAverageWorsened = true;
                }
            }
        }

        // Check Target Time result — only when the solve actually had a
        // target set (targetMet is null if Target Time wasn't active).
        // Skipped if a higher-priority category already applies (PB,
        // average trend, DNF, +2), so those keep their own spotlight.
        if (!context.isDNF && !context.isPluTwo && !context.isNewPB
            && !context.isAverageImproved && !context.isAverageWorsened
            && lastSolve.targetMet !== null && lastSolve.targetMet !== undefined) {
            if (lastSolve.targetMet) {
                context.isTargetSuccess = true;
            } else {
                context.isTargetFail = true;
            }
        }

        // Check if fast or slow (compared to session average)
        if (!context.isDNF && sessionAvg !== null && this.solves.length >= 3) {
            const currentTime = lastSolve.time + (lastSolve.penalty || 0);
            if (currentTime < sessionAvg * 0.85) {
                context.isFast = true;
            } else if (currentTime > sessionAvg * 1.15) {
                context.isSlow = true;
            }
        }

        window.commentary.show(context);
    }

    // Saves a change of one solve, shows it everywhere and sends it to the cloud.
    _changeSolve(solve, fields) {
        const before = CubeStats.result(solve);
        Object.assign(solve, fields, { updatedAt: Date.now() });
        this._updateTargetMet(solve, before);
        if (solve === this.solves[0]) {
            this.hideNewBestIndicator();
            for (const [name, met] of [['target-met', true], ['target-missed', false]]) {
                if (!this.isRunning && !this.isInspecting) this.timerDisplay.classList.toggle(name, solve.targetMet === met);
            }
        }
        this.saveSessions();
        this.updateUI();
        this.refreshSessionsWindow();
        const { time, dnf, penalty, updatedAt } = solve;
        window.AppSync?.pushSolveUpdate(solve.id, { time, dnf, penalty, updatedAt });
    }

    // The goal of that day is not saved with the solve. A worse result cannot turn a
    // miss into a success, nor a better one the other way; else today's goal decides.
    _updateTargetMet(solve, before) {
        if (typeof solve.targetMet !== 'boolean') return;
        const result = CubeStats.result(solve), goal = window.settingsManager?.settings.targetTime;
        if (result === before) return;
        if (result === Infinity) solve.targetMet = false;
        else if (goal > 0 && solve.targetMet === (result > before)) solve.targetMet = result <= goal;
    }

    // An attempt that ended in the inspection has no time to go back to.
    _hasNoTime(solve) {
        if (!solve.dnf || solve.time > 0) return false;
        AppWindows.notice(tr('dnfWithoutTime'));
        return true;
    }

    // False if the penalty stays: taking one away costs an insurance from the shop.
    toggleDNF(solve) {
        if (this._hasNoTime(solve)) return false;
        if (solve.dnf && window.progression && !window.progression.useDnfInsurance()) return false;
        this._changeSolve(solve, solve.dnf ? { dnf: false } : { dnf: true, penalty: null });
        return true;
    }

    togglePlusTwo(solve) {
        if (this._hasNoTime(solve)) return false;
        const remove = solve.penalty === 2;
        if ((remove || solve.dnf) && window.progression && !window.progression.useDnfInsurance()) return false;
        this._changeSolve(solve, { dnf: false, penalty: remove ? null : 2 });
        if (remove) window.dispatchEvent(new CustomEvent('progressionevent', { detail: { type: 'plusTwoRemoved' } }));
        return true;
    }

    // Buttons and keys of the main screen: the last solve
    markDNF() {
        const solve = this.solves[0];
        if (solve && this.toggleDNF(solve) && solve.dnf) window.commentary?.show({ isDNF: true });
    }

    addPenalty() {
        const solve = this.solves[0];
        if (!solve || solve.dnf) return;
        if (this.togglePlusTwo(solve) && solve.penalty === 2) window.commentary?.show({ isPluTwo: true });
    }

    deleteSolve() {
        const solve = this.solves[0];
        if (solve && this.removeSolve(solve)) window.commentary?.show({ isDelete: true });
    }

    // Deletes at once and offers "Undo"; the cloud hears of it only afterwards.
    removeSolve(solve) {
        const session = this.sessions[this.currentSessionId];
        if (this._isSolveHonestLocked(session, solve)) {
            this._honestModeLockedAlert();
            return false;
        }
        AppWindows.finishUndo();
        const index = session.solves.indexOf(solve);
        if (index < 0) return false;
        const sessionId = this.currentSessionId, nextId = session.solves[index + 1]?.id;
        const showChange = () => {
            this.hideNewBestIndicator();
            this.saveSessions();
            this.updateUI();
            this.refreshSessionsWindow();
            Competition.changed(); // at once: the event comes only when "Undo" is gone
        };

        session.solves.splice(index, 1);
        SyncTombstones.holdSolve(solve.id);
        showChange();
        AppWindows.offerUndo(tr('solveDeleted', { time: this.solveText(solve) }), {
            onUndo: () => {
                // Looked up again: a sync may have replaced the list meanwhile.
                const solves = this.sessions[sessionId]?.solves;
                if (!SyncTombstones.restoreSolve(solve.id) || !solves) return;
                if (!solves.some(s => s.id === solve.id)) {
                    const at = nextId ? solves.findIndex(s => s.id === nextId) : solves.length;
                    solves.splice(at < 0 ? 0 : at, 0, solve);
                }
                showChange();
            },
            onDone: () => {
                SyncTombstones.commitSolve(solve.id);
                // Another open tab could have brought it back
                const solves = this.sessions[sessionId]?.solves;
                const back = solves?.findIndex(s => s.id === solve.id) ?? -1;
                if (back >= 0) { solves.splice(back, 1); showChange(); }
            }
        });
        return true;
    }

    // "12.34", "12.34+2", "DNF(12.34)"
    solveText(solve) {
        const time = this.formatTime(solve.time);
        return solve.dnf ? (solve.time ? `DNF(${time})` : 'DNF') : solve.penalty ? `${time}+2` : time;
    }

    // Parses time entered in the Edit prompt. Accepts:
    //   "DNF"           -> DNF
    //   "15.68"         -> 15.68s (explicit decimal, comma also accepted: "15,68")
    //   "1:02.36"       -> 62.36s (explicit mm:ss.xx)
    //   "1568"          -> 15.68s (digits only: last 2 = hundredths, next 2 = seconds, rest = minutes)
    //   "10236"         -> 1:02.36 = 62.36s (same rule, just more digits)
    // This mirrors csTimer's own digit-entry convention, so it should feel
    // familiar to anyone migrating from there — no need to type separators.
    _parseTimeInput(input) {
        if (input === null) return null;
        let str = input.trim();
        if (str === '') return null;
        if (str.toUpperCase() === 'DNF') return { dnf: true, time: 0 };

        // Normalize comma decimal separator
        str = str.replace(',', '.');

        let totalSeconds = null;

        if (str.includes(':')) {
            // Explicit m:ss.xx (or h:mm:ss.xx) format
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
        } else if (str.includes('.')) {
            // Explicit decimal seconds, e.g. "15.68"
            const n = parseFloat(str);
            if (isNaN(n)) return null;
            totalSeconds = n;
        } else if (/^\d+$/.test(str)) {
            // Pure digits, no separators: csTimer-style digit entry.
            const digits = str;
            const hundredths = parseInt(digits.slice(-2).padStart(2, '0'), 10);
            let rest = digits.slice(0, -2);
            const seconds = parseInt((rest.slice(-2) || '0').padStart(2, '0'), 10);
            rest = rest.slice(0, -2);
            const minutes = rest ? parseInt(rest, 10) : 0;
            totalSeconds = minutes * 60 + seconds + hundredths / 100;
        } else {
            return null;
        }

        if (totalSeconds === null || isNaN(totalSeconds) || totalSeconds <= 0) return null;
        return { dnf: false, time: totalSeconds };
    }

    async editSolve(solve = this.solves[0]) {
        if (!solve) return;
        if (this._isSolveHonestLocked(this.sessions[this.currentSessionId], solve)) {
            this._honestModeLockedAlert();
            return;
        }
        const text = await AppWindows.prompt(tr('promptNewTime'), solve.dnf ? 'DNF' : this.formatTime(solve.time), { okText: tr('authChangeNicknameSaveBtn') });
        if (text === null) return;
        const parsed = this._parseTimeInput(text);
        if (!parsed) {
            AppWindows.notice(tr('invalidTime'));
            return;
        }
        // A sync may have replaced the object while the person was typing.
        const current = this.solves.find(s => s.id === solve.id);
        if (!current || (current.dnf && parsed.dnf)) return;
        // A +2 stays; a time instead of a DNF costs an insurance, as everywhere
        if (current.dnf && window.progression && !window.progression.useDnfInsurance()) return;
        this._changeSolve(current, parsed.dnf ? { dnf: true, penalty: null } : { time: parsed.time, dnf: false });
    }
});
