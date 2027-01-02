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
        this.refreshSessionsWindow();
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
        this._historyLimit = 0; // the history starts from the newest solves
        this.setSolveSelection(false);
        this._showSessionsPage('list');
        DOM('sessionsOverlay').classList.add('visible');
        this.refreshSessionsWindow();
        DOM('sessionsList').querySelector('.active')?.scrollIntoView({ block: 'nearest' });
    }

    // Everything in the sessions window, if it is open.
    refreshSessionsWindow() {
        if (!DOM('sessionsOverlay')?.classList.contains('visible')) return;
        for (const part of ['renderSessionsList', 'updateSessionDetails', 'populateSolveHistory']) {
            try { this[part](); }
            catch (error) { console.error('Sessions window:', part, error); }
        }
    }

    // A phone shows either the list or one session; a computer both.
    _showSessionsPage(page) {
        DOM('sessionsOverlay').dataset.page = page;
    }

    _initSessionsUI() {
        DOM('newSessionBtn').addEventListener('click', () => this.createNewSession());
        DOM('sessionsBackBtn').addEventListener('click', () => {
            this.setSolveSelection(false);
            this._showSessionsPage('list');
        });
        DOM('sessionMenuBtn').addEventListener('click', () => this._openSessionMenu());
        DOM('sessionSwitchBtn').addEventListener('click', () => this._openSessionSwitcher());
        DOM('newSessionCreate').addEventListener('click', () => this._createSessionFromForm());
        DOM('newSessionCancel').addEventListener('click', () => DOM('newSessionOverlay').classList.remove('visible'));
        DOM('newSessionName').addEventListener('keydown', event => {
            if (event.key === 'Enter' && !event.isComposing) this._createSessionFromForm();
        });
    }

    // Rarely needed actions of the chosen session
    _openSessionMenu() {
        const session = this.sessions[this.currentSessionId], fixed = !!session.isDefault;
        AppWindows.openMenu(DOM('sessionMenuBtn'), [
            { label: tr('rename'), icon: 'pencil-line', disabled: fixed, run: () => this.renameSession() },
            { label: tr('exportSession'), icon: 'download-simple', disabled: !session.solves.length, run: () => this.exportSessionCSV() },
            { label: tr('resetSession'), icon: 'arrow-counter-clockwise', disabled: !session.solves.length, danger: true, separator: true, run: () => this.resetCurrentSession() },
            { label: tr('deleteSession'), icon: 'trash', disabled: fixed, danger: true, run: () => this.deleteCurrentSession() }
        ]);
    }

    // The button above the scramble: another session in two presses
    _openSessionSwitcher() {
        const sessions = Object.entries(this.sessions).filter(([, session]) => session && typeof session === 'object');
        AppWindows.openMenu(DOM('sessionSwitchBtn'), [
            ...sessions.map(([id, session]) => ({
                label: this._sessionLabel(session),
                note: `${this._puzzleLabel(session)} · ${session.solves?.length || 0}`,
                active: id === this.currentSessionId,
                run: () => { if (id !== this.currentSessionId) this.switchSession(id); }
            })),
            { label: tr('newSession'), icon: 'plus', separator: true, run: () => this.createNewSession() },
            { label: tr('allSessions'), icon: 'folders', run: () => this.openSessions() }
        ], { title: tr('sessionsTitle'), className: 'session-switch-menu' });
    }

    _updateSessionSwitchBtn() {
        const session = this.sessions[this.currentSessionId];
        if (!session) return;
        DOM('sessionSwitchName').textContent = this._sessionLabel(session);
        DOM('sessionSwitchPuzzle').textContent = this._puzzleLabel(session);
    }

    _puzzleLabel(session) {
        return ScrambleGenerator.getLabel(session.discipline || '3x3').replace(' Cube', '');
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

            const count = session.solves.length;
            const shortLabel = this._puzzleLabel(session);
            const displayName = this._sessionLabel(session);
            const countTemplate = sessionTranslations.solvesCount || '{n} solves';
            const countLabel = countTemplate.replace('{n}', count);

            item.innerHTML = `
                <div class="session-item-name">
                    <span class="session-item-text">${escapeHtml(displayName)}</span>
                    <span class="session-discipline-badge">${escapeHtml(shortLabel)}</span>
                </div>
                <div class="session-item-count">${countLabel}</div>
            `;

            item.onclick = () => {
                if (sessionId !== this.currentSessionId) this.switchSession(sessionId);
                this._showSessionsPage('details');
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
        this._historyLimit = 0;
        this._noteQuery = DOM('solveNoteSearch').value = '';
        this.setSolveSelection(false);
        this.hideNewBestIndicator();
        this.saveSessions();
        this.refreshSessionsWindow();
        this.updateUI();

        // Generate scramble for new session's discipline
        this.generateScramble();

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
        document.getElementById('sessionDetailsSubtitle').textContent = this._puzzleLabel(session)
            + (session.isDefault ? ` · ${sessionTranslations.defaultSession}` : '');

        const solves = session.solves;
        const validSolves = solves.filter(s => !s.dnf);
        const best = validSolves.length > 0 ? Math.min(...validSolves.map(s => s.time + (s.penalty || 0))) : null;
        // The same solves count here as on the main screen and in the statistics
        const counted = this._countedSolves();
        const ao5 = this.calculateAverageForSession(counted, 5);
        const ao12 = this.calculateAverageForSession(counted, 12);
        const ao100 = this.calculateAverageForSession(counted, 100);
        const avg = this.calculateSessionAverage();

        DOM('sessionSolves').textContent = solves.length;
        document.getElementById('sessionBest').textContent = best !== null ? this.formatTime(best) : '--';
        document.getElementById('sessionAo5').textContent = ao5 !== null ? this.formatTime(ao5) : '--';
        document.getElementById('sessionAo12').textContent = ao12 !== null ? this.formatTime(ao12) : '--';
        document.getElementById('sessionAo100').textContent = ao100 !== null ? this.formatTime(ao100) : '--';
        document.getElementById('sessionAvg').textContent = avg !== null ? this.formatTime(avg) : '--';
    }

    calculateAverageForSession(solves, count) {
        if (solves.length < count) return null;
        return this.calculateAverageForSubset(solves.slice(0, count));
    }

    createNewSession() {
        DOM('newSessionName').value = `${tr('sessionDefaultName')} ${Object.keys(this.sessions).length}`;
        DOM('newSessionDiscipline').value = this.sessions[this.currentSessionId]?.discipline || '3x3';
        DOM('newSessionOverlay').classList.add('visible');
        setTimeout(() => { DOM('newSessionName').focus(); DOM('newSessionName').select(); }, 60);
    }

    _createSessionFromForm() {
        const name = DOM('newSessionName').value.trim();
        if (!name) { DOM('newSessionName').focus(); return; }
        const id = 'session-' + Date.now();
        this.sessions[id] = {
            id,
            name,
            solves: [],
            isDefault: false,
            discipline: DOM('newSessionDiscipline').value,
            createdAt: Date.now()
        };
        DOM('newSessionOverlay').classList.remove('visible');
        this.switchSession(id);
        this._showSessionsPage('details');
    }

    async renameSession() {
        const id = this.currentSessionId;
        if (this.sessions[id].isDefault) return;
        const newName = (await AppWindows.prompt(tr('promptSessionName'), this.sessions[id].name, { okText: tr('authChangeNicknameSaveBtn') }))?.trim();
        const session = this.sessions[id];
        if (!newName || !session) return;

        session.name = newName;
        this.saveSessions();
        this.refreshSessionsWindow();
        this._updateSessionSwitchBtn();
    }

    // Solves of a running honest mode cannot be removed together with the session either.
    _isSessionHonestLocked(session) {
        if (!session?.solves?.some(solve => this._isSolveHonestLocked(session, solve))) return false;
        this._honestModeLockedAlert();
        return true;
    }

    async resetCurrentSession() {
        const id = this.currentSessionId, before = this.sessions[id];
        if (this._isSessionHonestLocked(before)) return;
        const agreed = await AppWindows.confirm(tr('confirmResetSession', { name: this._sessionLabel(before), n: before.solves.length }), { okText: tr('resetSession'), danger: true });
        AppWindows.finishUndo();
        const session = this.sessions[id];
        if (!agreed || !session) return;

        // Cloud-friendly reset: one metadata write instead of one delete per solve.
        if (window.AppSync?.resetSessionSolves) window.AppSync.resetSessionSolves(session); else session.solves = [];
        this.hideNewBestIndicator();
        this.saveSessions();
        this.refreshSessionsWindow();
        this.updateUI();
    }

    async deleteCurrentSession() {
        const id = this.currentSessionId, before = this.sessions[id];
        if (before.isDefault || this._isSessionHonestLocked(before)) return;
        const agreed = await AppWindows.confirm(tr('confirmDeleteSession', { name: this._sessionLabel(before), n: before.solves.length }), { okText: tr('deleteSession'), danger: true });
        AppWindows.finishUndo();
        const session = this.sessions[id];
        if (!agreed || !session) return;

        const removedSolveCount = (session.solves || []).length;
        delete this.sessions[id];
        if (window.SyncTombstones) window.SyncTombstones.addDeletedSession(id, removedSolveCount);
        this.switchSession('no-session');
        this._showSessionsPage('list');
    }

    exportSessionCSV() {
        const session = this.sessions[this.currentSessionId];
        if (session.solves.length === 0) {
            AppWindows.notice(tr('nothingToExport'));
            return;
        }

        // CSV Headers
        let csv = 'Solve #,Time (final),Raw Time,Penalty,Scramble,Timestamp,Note\n';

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

            // A table program must not take a note like "=1+1" for a formula
            const words = SolveTags.withNote(solve);
            const note = words ? `"${words.replace(/^(?=[=+\-@])/, "'").replace(/"/g, '""')}"` : '';

            csv += `${solveNum},${finalTime},${rawTime},${penalty},${scramble},${timestamp},${note}\n`;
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
});
