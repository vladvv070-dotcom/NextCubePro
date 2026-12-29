/* ============================================================
   Next Cube Pro -- saving, editing and deleting solves, new records
   ============================================================ */

extendClass(CubeTimer, class {
    _storeSolve(solve) {
        const session = this._targetSession();
        session.solves.unshift(solve);
        this._registerSolveInHonestMode(session, solve);
        this.saveSessions();
        this._maybeAutoExport();
        window.AppSync?.pushNewSolve(this.currentSessionId, solve);
        if (DOM('solveHistorySection')?.classList.contains('hidden') === false) this.populateSolveHistory();
    }

    saveSolve(time, penalty = null) {
        const s = window.settingsManager?.settings;
        const targetMet = (s && s.targetTimeEnabled && s.targetTime > 0)
            ? (time + (penalty || 0) <= s.targetTime)
            : null; // null = Target Time wasn't active for this solve

        const solve = this._newSolve({ time, penalty, targetMet });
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
        const now = Date.now();
        return {
            id: `s_${now}_${Math.random().toString(36).slice(2,7)}`,
            time: 0,
            timestamp: now,
            updatedAt: now,
            scramble: this._solveScramble ?? this.currentScramble ?? '',
            penalty: null,
            dnf: false,
            ...fields
        };
    }

    // Inspection expired (WCA mode): the attempt is a DNF.
    saveSolveDNF() {
        this._storeSolve(this._newSolve({ dnf: true }));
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
            if (currentAo5 !== null && this.previousAverageAo5 !== undefined) {
                if (currentAo5 < this.previousAverageAo5) {
                    context.isAverageImproved = true;
                } else if (currentAo5 > this.previousAverageAo5 * 1.1) {
                    context.isAverageWorsened = true;
                }
            }
            this.previousAverageAo5 = currentAo5;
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

    markDNF() {
        if (this.solves.length === 0) return;

        const currentSession = this.sessions[this.currentSessionId];
        if (currentSession.solves[0].dnf && window.progression && !window.progression.useDnfInsurance()) return;
        currentSession.solves[0].dnf = !currentSession.solves[0].dnf;
        if (currentSession.solves[0].dnf) {
            currentSession.solves[0].penalty = null;
        }
        currentSession.solves[0].updatedAt = Date.now();
        this.hideNewBestIndicator();
        this.saveSessions();
        this.updateUI();
        if (window.AppSync) {
            window.AppSync.pushSolveUpdate(currentSession.solves[0].id, {
                dnf: currentSession.solves[0].dnf,
                penalty: currentSession.solves[0].penalty,
                updatedAt: currentSession.solves[0].updatedAt
            });
        }

        // Trigger commentary for DNF
        if (window.commentary && currentSession.solves[0].dnf) {
            window.commentary.show({ isDNF: true });
        }
    }

    addPenalty() {
        if (this.solves.length === 0) return;
        const currentSession = this.sessions[this.currentSessionId];
        if (currentSession.solves[0].dnf) return;

        const removedPlusTwo = currentSession.solves[0].penalty === 2;
        if (removedPlusTwo && window.progression && !window.progression.useDnfInsurance()) return;
        if (removedPlusTwo) {
            currentSession.solves[0].penalty = null;
        } else {
            currentSession.solves[0].penalty = 2;
        }
        currentSession.solves[0].updatedAt = Date.now();
        if (removedPlusTwo) {
            window.dispatchEvent(new CustomEvent('progressionevent', { detail: { type: 'plusTwoRemoved' } }));
        }
        this.hideNewBestIndicator();
        this.saveSessions();
        this.updateUI();
        if (window.AppSync) {
            window.AppSync.pushSolveUpdate(currentSession.solves[0].id, {
                penalty: currentSession.solves[0].penalty,
                updatedAt: currentSession.solves[0].updatedAt
            });
        }

        // Trigger commentary for +2
        if (window.commentary && currentSession.solves[0].penalty === 2) {
            window.commentary.show({ isPluTwo: true });
        }
    }

    deleteSolve() {
        if (this.solves.length === 0) return;

        const currentSession = this.sessions[this.currentSessionId];
        if (this._isSolveHonestLocked(currentSession, currentSession.solves[0])) {
            this._honestModeLockedAlert();
            return;
        }

        if (confirm(tr('confirmDeleteLast'))) {
            const removed = currentSession.solves.shift();
            if (removed && window.SyncTombstones) window.SyncTombstones.addDeletedSolve(removed.id);
            this.hideNewBestIndicator();
            this.saveSessions();
            this.updateUI();
            if (removed && window.AppSync) window.AppSync.pushSolveDelete(removed.id);

            // Trigger commentary for delete
            if (window.commentary) {
                window.commentary.show({ isDelete: true });
            }
        }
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

    editSolve() {
        if (this.solves.length === 0) return;

        const currentSession = this.sessions[this.currentSessionId];
        if (this._isSolveHonestLocked(currentSession, currentSession.solves[0])) {
            this._honestModeLockedAlert();
            return;
        }

        const currentTime = currentSession.solves[0].dnf ? 'DNF' : this.formatTime(currentSession.solves[0].time);
        const newTime = prompt(tr('promptNewTime'), currentTime);

        if (newTime !== null) {
            const parsed = this._parseTimeInput(newTime);
            if (!parsed) {
                alert(tr('invalidTime'));
                return;
            }
            if (parsed.dnf) {
                currentSession.solves[0].dnf = true;
                currentSession.solves[0].penalty = null;
            } else {
                currentSession.solves[0].time = parsed.time;
                currentSession.solves[0].dnf = false;
                currentSession.solves[0].penalty = null;
            }
            currentSession.solves[0].updatedAt = Date.now();
            this.hideNewBestIndicator();
            this.saveSessions();
            this.updateUI();
            if (window.AppSync) {
                window.AppSync.pushSolveUpdate(currentSession.solves[0].id, {
                    time: currentSession.solves[0].time,
                    dnf: currentSession.solves[0].dnf,
                    penalty: currentSession.solves[0].penalty,
                    updatedAt: currentSession.solves[0].updatedAt
                });
            }
        }
    }
});
