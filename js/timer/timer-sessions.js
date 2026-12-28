/* ============================================================
   Next Cube Pro -- sessions: storage and the sessions window
   ============================================================ */

extendClass(CubeTimer, class {
    // Reads the saved history. Whatever is in storage, the result is always a
    // usable session map, and unreadable data is never overwritten unseen.
    loadSessions() {
        const KEY = 'cubeTimerSessions';
        const raw = AppStorage.getRaw(KEY);
        const usable = value => !!value && typeof value === 'object' && !Array.isArray(value)
            && Object.values(value).some(session => session && typeof session === 'object');

        let saved = AppStorage.getJSON(KEY);
        if (!usable(saved)) {
            if (raw && raw !== '{}' && raw !== 'null') {
                // Damaged data: keep the original text for recovery.
                console.error('Saved sessions could not be read; a copy is kept in cubeTimerSessionsDamaged');
                AppStorage.setRaw('cubeTimerSessionsDamaged', raw);
            }
            saved = this._loadSafetySnapshot(usable);
        }
        const { sessions, changed } = this._normalizeSessions(saved);
        if (changed) AppStorage.setJSON(KEY, sessions);
        this.rememberSessionMeta(sessions);
        return sessions;
    }

    // The safety snapshot written by sync.js. Used only when the main copy is
    // missing or damaged, only for the same account, and without anything the
    // user deleted after it was made.
    _loadSafetySnapshot(usable) {
        const snapshot = AppStorage.getJSON('cubeTimerSessionsSafetyBackup');
        const info = AppStorage.getJSON('cubeTimerSessionsSafetyBackupInfo') || {};
        if (!usable(snapshot)) return null;
        if (!info.uid || info.uid !== AppStorage.getRaw('lastSyncedUid')) return null;
        const deletedSolves = new Set(AppStorage.getJSON('deletedSolveIds', []).map(e => e.id));
        const deletedSessions = new Set(AppStorage.getJSON('deletedSessionIds', []).map(e => e.id));
        const restored = {};
        Object.entries(snapshot).forEach(([id, session]) => {
            if (!session || deletedSessions.has(id)) return;
            restored[id] = { ...session, solves: (Array.isArray(session.solves) ? session.solves : []).filter(s => s && !deletedSolves.has(s.id)) };
        });
        return restored;
    }

    // Repairs a session map in place of trusting it: fills in fields missing in
    // data from older versions and drops entries that are not sessions/solves.
    _normalizeSessions(saved) {
        const sessions = {};
        let changed = false;
        Object.entries(saved || {}).forEach(([sessionId, s]) => {
            if (!s || typeof s !== 'object') { changed = true; return; }
            sessions[sessionId] = s;
            if (s.id !== sessionId) { s.id = sessionId; changed = true; }
            if (!s.discipline) { s.discipline = '3x3'; changed = true; }
            if (!Array.isArray(s.subsessions)) { s.subsessions = []; changed = true; }
            const solves = Array.isArray(s.solves) ? s.solves : [];
            const valid = solves.filter(solve => solve && typeof solve === 'object' && (solve.dnf || Number.isFinite(solve.time)));
            if (valid.length !== solves.length || solves !== s.solves) { s.solves = valid; changed = true; }

            // Honest Mode: if it was active but its time ran out while the app
            // was closed, end it (the subsession itself stays).
            if (s.honestMode && s.honestMode.endsAt <= Date.now()) { s.honestMode = null; changed = true; }

            // Stable ids for solves from versions that had none.
            s.solves.forEach((solve, i) => {
                if (!solve.id) { solve.id = `s_${solve.timestamp || i}_${i}`; changed = true; }
            });

            // Subsessions of a very old version pointed at solves by ids that no
            // longer exist; those links cannot be recovered.
            s.subsessions.forEach(ss => {
                if (!Array.isArray(ss.solveIds)) { ss.solveIds = []; changed = true; }
                if (ss.solveIds.some(id => String(id).startsWith('solve_'))) { ss.solveIds = []; changed = true; }
            });
        });
        if (!sessions['no-session']) { sessions['no-session'] = CubeTimer.defaultSession(); changed = true; }
        return { sessions, changed };
    }

    loadCurrentSessionId() {
        const saved = AppStorage.getRaw('cubeTimerCurrentSession');
        return saved && this.sessions[saved] ? saved : 'no-session';
    }

    // Swaps the whole history (account switch, or a change made in another tab).
    replaceSessions(sessions, currentSessionId, { save = true } = {}) {
        this.sessions = this._normalizeSessions(sessions).sessions;
        if (currentSessionId && this.sessions[currentSessionId]) this.currentSessionId = currentSessionId;
        if (!this.sessions[this.currentSessionId]) this.currentSessionId = 'no-session';
        this.rememberSessionMeta();
        if (save) this.saveSessions();
        this.renderSessionsList();
        this.updateSessionDetails();
        this.updateUI();
    }

    // The session a new solve goes to. Never returns nothing: a finished solve
    // must not get lost because the current session has disappeared.
    _targetSession() {
        if (!this.sessions[this.currentSessionId]) {
            if (!this.sessions['no-session']) this.sessions['no-session'] = CubeTimer.defaultSession();
            this.currentSessionId = 'no-session';
        }
        const session = this.sessions[this.currentSessionId];
        if (!Array.isArray(session.solves)) session.solves = [];
        return session;
    }

    // Session metadata = everything except the solves. When it changes, the
    // session gets a metaUpdatedAt stamp, and sync.js lets the later edit win.
    _sessionMetaText(session) {
        const { solves, metaUpdatedAt, ...meta } = session;
        return JSON.stringify(meta);
    }
    rememberSessionMeta(sessions = this.sessions) {
        this._knownSessionMeta = new Map(Object.entries(sessions).map(([id, s]) => [id, this._sessionMetaText(s)]));
    }
    _stampChangedSessions() {
        Object.entries(this.sessions).forEach(([id, session]) => {
            const text = this._sessionMetaText(session);
            if (this._knownSessionMeta.get(id) === text) return;
            session.metaUpdatedAt = Date.now();
            this._knownSessionMeta.set(id, text);
        });
    }

    saveSessions() {
        this._stampChangedSessions();
        // The safety snapshot in sync.js doubles the space used. If the main
        // cache no longer fits, drop the snapshot and retry instead of
        // silently losing the save.
        if (!AppStorage.setJSON('cubeTimerSessions', this.sessions)) {
            try {
                ['cubeTimerSessionsSafetyBackup', 'cubeTimerSessionsSafetyBackupInfo', 'cubeTimerSessionsDamaged'].forEach(key => localStorage.removeItem(key));
            } catch (_) { /* storage is blocked: reported below */ }
            if (!AppStorage.setJSON('cubeTimerSessions', this.sessions)) {
                console.error('Could not save sessions: localStorage is full or blocked');
                if (!this._storageWarningShown) {
                    this._storageWarningShown = true;
                    window.progression?._toast?.(tr('storageFull'), 'error');
                }
            }
        }
        AppStorage.setRaw('cubeTimerCurrentSession', this.currentSessionId);
        // Uploads only session metadata, and only if it changed. Solves go
        // one by one through window.AppSync.pushNewSolve / pushSolveUpdate /
        // pushSolveDelete, called right where each action happens.
        window.queueAutoPush?.();
    }

    // Two open tabs share one saved history. Without this, the tab that saves
    // last would erase the solves made in the other one.
    _watchOtherTabs() {
        window.addEventListener('storage', (e) => {
            if (e.key !== 'cubeTimerSessions' || !e.newValue) return;
            try { this.replaceSessions(JSON.parse(e.newValue), null, { save: false }); }
            catch (error) { console.error('Could not take over the change from another tab:', error); }
        });
    }

    openSessions() {
        DOM('shopConfirmOverlay')?.classList.remove('visible');
        DOM('shopOverlay')?.classList.remove('visible');
        DOM('progressionOverlay')?.classList.remove('visible');
        DOM('sessionsOverlay')?.classList.add('visible');
        try { this.renderSessionsList(); }
        catch (error) { console.error('Could not render sessions list:', error); }
        try { this.updateSessionDetails(); }
        catch (error) { console.error('Could not render session details:', error); }

        // Setup session action buttons
        document.getElementById('newSessionBtn').onclick = () => this.createNewSession();
        DOM('renameSessionBtn').onclick = () => this.renameSession();
        document.getElementById('resetSessionBtn').onclick = () => this.resetCurrentSession();
        DOM('deleteSessionBtn').onclick = () => this.deleteCurrentSession();
        document.getElementById('exportSessionBtn').onclick = () => this.exportSessionCSV();

        // Setup solve history click handler
        const solvesElement = DOM('sessionSolves');
        if (solvesElement) {
            solvesElement.classList.add('clickable');
            solvesElement.onclick = () => this.openSolveHistory();
        }

        // Setup close solve history button
        const closeSolveHistory = document.getElementById('closeSolveHistory');
        if (closeSolveHistory) {
            closeSolveHistory.onclick = () => {
                this.closeSolveHistory();
                // Reset keyboard nav focus level back to session list
                if (window.hotkeyManager) {
                    window.hotkeyManager.sessionsFocus = 'list';
                    window.hotkeyManager.solveHistoryIndex = -1;
                    window.hotkeyManager._clearAllFocus();
                    // Re-focus the active session item
                    setTimeout(() => {
                        const items = window.hotkeyManager._getSessionItems();
                        const activeIdx = items.findIndex(i => i.classList.contains('active'));
                        window.hotkeyManager.sessionListIndex = activeIdx >= 0 ? activeIdx : 0;
                        if (window.hotkeyManager.kbNavActive) {
                            window.hotkeyManager._focusSessionItem(window.hotkeyManager.sessionListIndex);
                        }
                    }, 50);
                }
            };
        }
    }

    _sessionLabel(session) {
        return session.isDefault ? tr('noSession') : (session.name || tr('sessionDefaultName'));
    }

    renderSessionsList() {
        const container = document.getElementById('sessionsList');
        if (!container) return;
        container.innerHTML = '';
        const sessionTranslations = translations[getLang()] || translations.en;

        Object.entries(this.sessions).forEach(([sessionId, session]) => {
            if (!session || typeof session !== 'object') return;
            session.id = sessionId;
            session.solves = Array.isArray(session.solves) ? session.solves : [];
            session.subsessions = Array.isArray(session.subsessions) ? session.subsessions : [];
            const item = document.createElement('div');
            item.className = 'session-item';
            if (sessionId === this.currentSessionId) {
                item.classList.add('active');
            }
            if (session.isDefault) {
                item.classList.add('no-session');
            }

            const icon = session.isDefault ? '○' : '●';
            const count = session.solves.length;
            const discipline = session.discipline || '3x3';
            const disciplineLabel = ScrambleGenerator.getLabel(discipline);
            // Show short label: strip " Cube" suffix for compactness
            const shortLabel = disciplineLabel.replace(' Cube', '');
            const displayName = this._sessionLabel(session);
            const countTemplate = sessionTranslations.solvesCount || '{n} solves';
            const countLabel = countTemplate.replace('{n}', count);

            item.innerHTML = `
                <div class="session-item-name">
                    <span class="session-item-icon">${icon}</span>
                    <span>${escapeHtml(displayName)}</span>
                    <span class="session-discipline-badge">${shortLabel}</span>
                </div>
                <div class="session-item-count">${countLabel}</div>
            `;

            item.onclick = () => {
                this.switchSession(sessionId);
            };

            container.appendChild(item);
        });
    }

    switchSession(sessionId) {
        if (!sessionId || !this.sessions[sessionId]) {
            console.warn('Session switch ignored: unknown session', sessionId);
            return;
        }
        this.currentSessionId = sessionId;
        this.saveSessions();
        this.renderSessionsList();
        this.updateSessionDetails();
        this.updateUI();

        // Generate scramble for new session's discipline
        this.generateScramble();

        // Update solve history if it's open
        if (!DOM('solveHistorySection').classList.contains('hidden')) {
            this.populateSolveHistory();
        }

        // Honest Mode is per-session: reflect whichever session we just
        // switched to, and (re)start/stop the countdown ticker accordingly.
        this._updateHonestModeBtn();
        if (this.sessions[sessionId]?.honestMode) {
            this._startHonestModeTicker();
        } else if (this._honestModeInterval) {
            clearInterval(this._honestModeInterval);
            this._honestModeInterval = null;
        }
    }

    updateSessionDetails() {
        const session = this.sessions[this.currentSessionId];
        if (!session) return;
        const sessionTranslations = translations[getLang()] || translations.en;
        session.solves = Array.isArray(session.solves) ? session.solves : [];
        session.subsessions = Array.isArray(session.subsessions) ? session.subsessions : [];

        document.getElementById('sessionDetailsTitle').textContent = this._sessionLabel(session);
        document.getElementById('sessionDetailsSubtitle').textContent = session.isDefault
            ? sessionTranslations.defaultSession
            : sessionTranslations.solvesCount.replace('{n}', session.solves.length);

        const solves = session.solves;
        const validSolves = solves.filter(s => !s.dnf);
        const best = validSolves.length > 0 ? Math.min(...validSolves.map(s => s.time + (s.penalty || 0))) : null;
        const ao5 = this.calculateAverageForSession(solves, 5);
        const ao12 = this.calculateAverageForSession(solves, 12);
        const ao100 = this.calculateAverageForSession(solves, 100);
        const avg = validSolves.length > 0 ?
            validSolves.reduce((sum, s) => sum + s.time + (s.penalty || 0), 0) / validSolves.length : null;

        DOM('sessionSolves').textContent = solves.length;
        document.getElementById('sessionBest').textContent = best !== null ? this.formatTime(best) : '--';
        document.getElementById('sessionAo5').textContent = ao5 !== null ? this.formatTime(ao5) : '--';
        document.getElementById('sessionAo12').textContent = ao12 !== null ? this.formatTime(ao12) : '--';
        document.getElementById('sessionAo100').textContent = ao100 !== null ? this.formatTime(ao100) : '--';
        document.getElementById('sessionAvg').textContent = avg !== null ? this.formatTime(avg) : '--';

        // Enable/disable buttons
        const isDefault = session.isDefault;
        DOM('renameSessionBtn').disabled = isDefault;
        DOM('deleteSessionBtn').disabled = isDefault;
    }

    calculateAverageForSession(solves, count) {
        if (solves.length < count) return null;
        return this.calculateAverageForSubset(solves.slice(0, count));
    }

    createNewSession() {
        // Show custom modal instead of prompt()
        const overlay = document.getElementById('newSessionOverlay');
        const nameInput = document.getElementById('newSessionName');
        const disciplineSelect = document.getElementById('newSessionDiscipline');
        const createBtn = document.getElementById('newSessionCreate');
        const cancelBtn = document.getElementById('newSessionCancel');

        // Pre-fill default name
        nameInput.value = `${tr('sessionDefaultName')} ${Object.keys(this.sessions).length}`;
        disciplineSelect.value = '3x3';

        overlay.classList.add('visible');
        setTimeout(() => nameInput.focus(), 60);

        const doCreate = () => {
            const name = nameInput.value.trim();
            if (!name) { nameInput.focus(); return; }
            const discipline = disciplineSelect.value;

            const id = 'session-' + Date.now();
            this.sessions[id] = {
                id,
                name,
                solves: [],
                isDefault: false,
                discipline,
                createdAt: Date.now()
            };

            overlay.classList.remove('visible');
            cleanup();
            this.switchSession(id);
        };

        const doCancel = () => {
            overlay.classList.remove('visible');
            cleanup();
        };

        const onKey = (e) => {
            if (e.key === 'Enter') doCreate();
            if (e.key === 'Escape') doCancel();
        };

        createBtn.addEventListener('click', doCreate);
        cancelBtn.addEventListener('click', doCancel);
        document.addEventListener('keydown', onKey);

        const cleanup = () => {
            createBtn.removeEventListener('click', doCreate);
            cancelBtn.removeEventListener('click', doCancel);
            document.removeEventListener('keydown', onKey);
        };
    }

    renameSession() {
        const session = this.sessions[this.currentSessionId];
        if (session.isDefault) return;

        const newName = prompt(tr('promptSessionName'), session.name)?.trim();
        if (!newName) return;

        session.name = newName;
        this.saveSessions();
        this.renderSessionsList();
        this.updateSessionDetails();
    }

    resetCurrentSession() {
        const session = this.sessions[this.currentSessionId];
        if (!confirm(tr('confirmResetSession', { name: this._sessionLabel(session), n: session.solves.length }))) return;

        // Cloud-friendly reset: one metadata write instead of one delete per solve.
        if (window.AppSync?.resetSessionSolves) window.AppSync.resetSessionSolves(session); else session.solves = [];
        this.saveSessions();
        this.renderSessionsList();
        this.updateSessionDetails();
        this.updateUI();
    }

    deleteCurrentSession() {
        const session = this.sessions[this.currentSessionId];
        if (session.isDefault) return;

        if (!confirm(tr('confirmDeleteSession', { name: this._sessionLabel(session), n: session.solves.length }))) return;

        const removedSolveCount = (session.solves || []).length;
        delete this.sessions[this.currentSessionId];
        if (window.SyncTombstones) window.SyncTombstones.addDeletedSession(this.currentSessionId, removedSolveCount);
        this.currentSessionId = 'no-session';
        this.saveSessions();
        this.renderSessionsList();
        this.updateSessionDetails();
        this.updateUI();
        DOM('sessionsOverlay').classList.remove('visible');
    }

    exportSessionCSV() {
        const session = this.sessions[this.currentSessionId];
        if (session.solves.length === 0) {
            alert(tr('nothingToExport'));
            return;
        }

        // CSV Headers
        let csv = 'Solve #,Time (final),Raw Time,Penalty,Scramble,Timestamp\n';

        // Add rows
        session.solves.slice().reverse().forEach((solve, index) => {
            const solveNum = index + 1;
            let finalTime, rawTime, penalty;

            if (solve.dnf) {
                finalTime = 'DNF';
                rawTime = this.formatTime(solve.time);
                penalty = 'DNF';
            } else if (solve.penalty) {
                finalTime = this.formatTime(solve.time + solve.penalty);
                rawTime = this.formatTime(solve.time);
                penalty = '+2';
            } else {
                finalTime = this.formatTime(solve.time);
                rawTime = this.formatTime(solve.time);
                penalty = 'none';
            }

            const timestamp = solve.timestamp ? new Date(solve.timestamp).toISOString() : '';
            const scramble = `"${String(solve.scramble || '').replace(/"/g, '""')}"`;

            csv += `${solveNum},${finalTime},${rawTime},${penalty},${scramble},${timestamp}\n`;
        });

        // Download
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${session.name.replace(/[^\p{L}\p{N}]+/gu, '_')}-${Date.now()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    resetSession() {
        const session = this.sessions[this.currentSessionId];
        if (confirm(tr('confirmResetSession', { name: this._sessionLabel(session), n: session.solves.length }))) {
            if (window.AppSync?.resetSessionSolves) window.AppSync.resetSessionSolves(session); else session.solves = [];
            this.hideNewBestIndicator();
            this.saveSessions();
            this.updateUI();
            DOM('settingsOverlay').classList.remove('visible');
        }
    }
});
