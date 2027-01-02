/* ============================================================
   Next Cube Pro -- solve history and subsessions
   ============================================================ */

extendClass(CubeTimer, class {
    populateSolveHistory() {
        const session = this.sessions[this.currentSessionId];
        const tbody = DOM('solveHistoryTableBody');
        if (!session || !tbody) return;
        this._bindSolveHistory(tbody);

        // solve id → subsession
        const subsessionOf = new Map();
        (session.subsessions || []).forEach(ss => ss.solveIds.forEach(id => subsessionOf.set(id, ss)));

        const solves = session.solves;
        const results = solves.map(CubeStats.result);
        // A long history is drawn in parts, the next one when the list is scrolled
        this._historyLimit = Math.max(this._historyLimit || 0, 150);
        // Only the solves whose note or marks have the searched words
        const query = (this._noteQuery || '').trim().toLowerCase();
        const rows = solves.map((_, index) => index).filter(index => !query || `${(solves[index].note || '').toLowerCase()} ${SolveTags.words(solves[index])}`.includes(query));
        DOM('solveNoteSearch').classList.toggle('hidden', !query && !solves.some(solve => solve.note || solve.tags?.length));
        this._history = { session, rows, subsessionOf, labelled: new Set(), averages: [5, 12, 100].map(count => CubeStats.rolling(results, count)), drawn: 0 };
        const known = new Set(solves.map(solve => String(solve.id)));
        this._selectedSolves = new Set([...(this._selectedSolves || [])].filter(id => known.has(id)));

        tbody.innerHTML = '';
        this._drawHistoryRows(this._historyLimit);
        DOM('solveHistoryEmpty').textContent = tr(query ? 'notesNotFound' : 'historyEmpty');
        DOM('solveHistoryEmpty').classList.toggle('hidden', rows.length > 0);
        DOM('solveSelectBtn').classList.toggle('hidden', solves.length < 2);
        this._updateSelectionBar();
    }

    _drawHistoryRows(until) {
        const { session, rows, subsessionOf, labelled, averages, drawn } = this._history;
        const solves = session.solves, end = Math.min(rows.length, until);
        const label = key => escapeHtml(tr(key));
        let html = '';

        for (let row = drawn; row < end; row++) {
            const index = rows[row], solve = solves[index], ss = subsessionOf.get(solve.id);
            const color = ss ? ` style="--ss-color:${escapeHtml(ss.color)}"` : '';

            // Label row of a subsession, once, above its first solve
            if (ss && !labelled.has(ss.id)) {
                labelled.add(ss.id);
                const excluded = ss.excludeFromAvg ? ` · ${label('subsessionExcludedBadge')}` : '';
                html += `<tr class="sh-subsession-label-row"${color}><td colspan="6">${escapeHtml(ss.name)}${excluded}</td></tr>`;
            }

            const rowClass = `${ss ? `sh-in-subsession${ss.excludeFromAvg ? ' sh-excluded' : ''}` : ''}${this._selectedSolves.has(String(solve.id)) ? ' sh-selected' : ''}`;
            const targetClass = solve.targetMet === true ? 'sh-target-met' : solve.targetMet === false ? 'sh-target-missed' : '';
            const locked = this._isSolveHonestLocked(session, solve) ? ` disabled title="${label('honestModeLocked')}"` : '';

            html += `<tr data-index="${index}" data-solve-id="${escapeHtml(solve.id)}" class="${rowClass}"${color}>
                <td>${solves.length - index}</td>
                <td><strong class="${targetClass}">${this.solveText(solve)}</strong>${solve.camera ? ` <span class="solve-camera" title="${label('camSolve')}">${uiIcon('camera')}</span>` : ''}</td>
                ${averages.map(list => `<td>${list[index] !== null ? this.formatTime(list[index]) : '–'}</td>`).join('')}
                <td>
                    <span class="solve-scramble">${escapeHtml(solve.scramble) || '–'}</span>
                    ${solve.note ? `<span class="solve-note">${uiIcon('pencil-line')}${escapeHtml(solve.note)}</span>` : ''}
                    ${solve.tags?.length ? `<span class="solve-tag-labels">${SolveTags.labels(solve)}</span>` : ''}
                    <div class="solve-actions">
                        <button class="solve-action-btn penalty" data-action="penalty">+2</button>
                        <button class="solve-action-btn dnf" data-action="dnf">DNF</button>
                        <button class="solve-action-btn edit" data-action="edit"${locked}>${locked ? uiIcon('lock') : label('hotkeyEdit')}</button>
                        <button class="solve-action-btn delete" data-action="delete"${locked}>${locked ? uiIcon('lock') : label('delete')}</button>
                    </div>
                </td>
            </tr>`;
        }
        this._history.drawn = end;
        DOM('solveHistoryTableBody').insertAdjacentHTML('beforeend', html);
    }

    // One set of listeners for the whole table, however many rows it has.
    _bindSolveHistory(tbody) {
        if (this._solveHistoryBound) return;
        this._solveHistoryBound = true;

        const scroller = tbody.closest('.solve-history-table-container');
        scroller.addEventListener('scroll', () => {
            if (!this._history || this._history.drawn >= this._history.rows.length) return;
            if (scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 600) return;
            this._historyLimit = this._history.drawn + 150;
            this._drawHistoryRows(this._historyLimit);
        }, { passive: true });

        tbody.addEventListener('click', (e) => {
            const row = e.target.closest('tr[data-index]');
            if (!row) return;
            // By id, not by position: a sync may have changed the list.
            const solve = this.solves.find(item => String(item.id) === row.dataset.solveId);
            if (!solve) return;

            const button = e.target.closest('.solve-action-btn');
            if (button) {
                if (button.dataset.action === 'delete') this.removeSolve(solve);
                else if (button.dataset.action === 'penalty') this.togglePlusTwo(solve);
                else if (button.dataset.action === 'dnf') this.toggleDNF(solve);
                else if (button.dataset.action === 'edit') this.editSolve(solve);
                return;
            }

            if (e.shiftKey || e.ctrlKey || e.metaKey) this.setSolveSelection(true);
            if (this.isSelectingSolves) this._selectSolve(row.dataset.solveId, e.shiftKey);
            else this.openSolveCard(solve.id);
        });

        tbody.addEventListener('contextmenu', (e) => {
            const row = e.target.closest('tr[data-index]');
            if (!row || matchMedia('(pointer: coarse)').matches) return;
            e.preventDefault();
            this.setSolveSelection(true);
            if (!this._selectedSolves.has(row.dataset.solveId)) this._selectSolve(row.dataset.solveId, false);
            if (this._selectedSolves.size < 2) return;
            const menu = DOM('shContextMenu');
            menu.style.display = 'block';
            menu.style.left = Math.min(e.clientX, innerWidth - menu.offsetWidth - 8) + 'px';
            menu.style.top  = Math.min(e.clientY, innerHeight - menu.offsetHeight - 8) + 'px';
        });

        DOM('solveNoteSearch').addEventListener('input', event => {
            this._noteQuery = event.target.value;
            this._historyLimit = 0;
            this.populateSolveHistory();
        });
        DOM('solveSelectBtn').addEventListener('click', () => this.setSolveSelection(!this.isSelectingSolves));
        DOM('solveSelectDone').addEventListener('click', () => this.setSolveSelection(false));
        DOM('solveSelectSubsession').addEventListener('click', () => this._openSubsessionModal());
    }

    // ── Choosing several solves for a subsession ──

    setSolveSelection(on) {
        if (!!this.isSelectingSolves === on) return;
        this.isSelectingSolves = on;
        this._selectedSolves = new Set();
        this._lastSelectedSolve = null;
        DOM('sessionsOverlay').classList.toggle('selecting', on);
        document.querySelectorAll('#solveHistoryTableBody .sh-selected').forEach(row => row.classList.remove('sh-selected'));
        this._updateSelectionBar();
    }

    // With Shift: everything from the solve chosen before to this one
    _selectSolve(id, range) {
        const ids = this._history.rows.map(index => String(this._history.session.solves[index].id));
        const at = ids.indexOf(id), last = ids.indexOf(this._lastSelectedSolve);
        if (range && last >= 0) ids.slice(Math.min(at, last), Math.max(at, last) + 1).forEach(item => this._selectedSolves.add(item));
        else if (!this._selectedSolves.delete(id)) this._selectedSolves.add(id);
        this._lastSelectedSolve = id;
        document.querySelectorAll('#solveHistoryTableBody tr[data-index]').forEach(row => row.classList.toggle('sh-selected', this._selectedSolves.has(row.dataset.solveId)));
        this._updateSelectionBar();
    }

    _updateSelectionBar() {
        const count = this._selectedSolves?.size || 0;
        DOM('solveSelectBar').classList.toggle('hidden', !this.isSelectingSolves);
        DOM('solveSelectBtn').textContent = tr(this.isSelectingSolves ? 'cancel' : 'selectSolves');
        DOM('solveSelectCount').textContent = count < 2 ? tr('selectSolvesHint') : tr('subsessionSolvesSelected', { n: count });
        DOM('solveSelectSubsession').disabled = count < 2;
    }

    // ── Everything about one solve ──

    _initSolveCard() {
        this.solvesList.addEventListener('click', event => {
            const id = event.target.closest('[data-solve-id]')?.dataset.solveId;
            if (id && !this.isRunning) this.openSolveCard(id);
        });
        const note = DOM('solveCardComment');
        note.addEventListener('change', () => this._saveCardNote());
        note.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) note.blur(); });
        // The phone may close the page without telling that the field was left
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden' && document.activeElement === note) this._saveCardNote();
        });
        DOM('solveCardOverlay').addEventListener('click', event => {
            const action = event.target.closest('[data-card-action]')?.dataset.cardAction;
            const solve = action && this.solves.find(item => item.id === this._cardSolveId);
            if (!solve) return;
            if (action === 'penalty') this.togglePlusTwo(solve);
            else if (action === 'dnf') this.toggleDNF(solve);
            else if (action === 'delete') {
                if (this.removeSolve(solve)) DOM('solveCardOverlay').classList.remove('visible');
                return;
            } else if (action === 'edit') {
                this.editSolve(solve).then(() => this._renderSolveCard());
                return;
            }
            this._renderSolveCard();
        });
    }

    _saveCardNote() {
        const solve = this.solves.find(item => item.id === this._cardSolveId), note = DOM('solveCardComment').value.trim();
        if (solve && note !== (solve.note || '')) this._changeSolve(solve, { note });
    }

    openSolveCard(id) {
        this._cardSolveId = id;
        if (this._renderSolveCard()) DOM('solveCardOverlay').classList.add('visible');
    }

    _renderSolveCard() {
        const session = this.sessions[this.currentSessionId], solves = session?.solves || [];
        const index = solves.findIndex(item => item.id === this._cardSolveId), solve = solves[index];
        if (!solve) { DOM('solveCardOverlay').classList.remove('visible'); return false; }

        const { timeOffset = 0, clockFormat = '24' } = window.settingsManager.settings;
        DOM('solveCardTitle').textContent = tr('solveNumber', { n: solves.length - index });
        DOM('solveCardTime').textContent = this.solveText(solve);
        DOM('solveCardTime').classList.toggle('is-dnf', !!solve.dnf);
        DOM('solveCardDate').textContent = solve.timestamp
            ? new Date(solve.timestamp + timeOffset * 3600000).toLocaleString(isRu() ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: clockFormat === '12' })
            : '';
        DOM('solveCardScramble').textContent = solve.scramble?.replace(/, /g, ',\u00a0') || tr('noScramble');
        DOM('solveCardComment').value = solve.note || '';
        let picture = '';
        try { picture = solve.scramble ? ScrambleNet.svg(session.discipline || '3x3', solve.scramble) || '' : ''; }
        catch (_) { /* an imported scramble in another notation: text only */ }
        DOM('solveCardNet').innerHTML = picture;
        DOM('solveCardNet').classList.toggle('hidden', !picture);

        AnalysisWindow.renderCard(solve);
        SolveTags.renderCard(solve, session);

        const ss = (session.subsessions || []).find(item => item.solveIds.includes(solve.id));
        const locked = this._isSolveHonestLocked(session, solve);
        const notes = [locked ? tr('honestModeLocked') : ss ? `${tr('subsessionLabel')}: ${ss.name}` : '', solve.camera ? tr('camSolve') : ''].filter(Boolean);
        DOM('solveCardNote').textContent = notes.join('. ');
        DOM('solveCardNote').classList.toggle('hidden', !notes.length);
        const button = action => DOM('solveCardOverlay').querySelector(`[data-card-action="${action}"]`);
        button('penalty').classList.toggle('active', !solve.dnf && !!solve.penalty);
        button('dnf').classList.toggle('active', !!solve.dnf);
        button('edit').disabled = button('delete').disabled = locked;
        return true;
    }

    initSubsessionUI() {
        // Close context menu on outside click
        document.addEventListener('click', (e) => {
            const menu = DOM('shContextMenu');
            if (menu && !menu.contains(e.target)) menu.style.display = 'none';
        });

        // Context menu → open modal
        document.getElementById('shContextAddSubsession')?.addEventListener('click', () => {
            DOM('shContextMenu').style.display = 'none';
            this._openSubsessionModal();
        });

        // Color picker
        document.getElementById('subsessionColors')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.subsession-color-btn');
            if (!btn) return;
            document.querySelectorAll('.subsession-color-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });

        // Close / Cancel
        const closeModal = () => DOM('subsessionOverlay').classList.add('hidden');
        document.getElementById('subsessionModalClose')?.addEventListener('click', closeModal);
        document.getElementById('subsessionCancelBtn')?.addEventListener('click', closeModal);

        // Create
        document.getElementById('subsessionCreateBtn')?.addEventListener('click', () => {
            this._createSubsession();
        });

        // Enter key in name input
        DOM('subsessionNameInput')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this._createSubsession();
        });
    }

    _openSubsessionModal() {
        const count = this._selectedSolves?.size || 0;
        if (count < 2) return;

        // Reset modal state
        DOM('subsessionNameInput').value = '';
        DOM('subsessionExcludeToggle').checked = false;
        document.querySelectorAll('.subsession-color-btn').forEach((b, i) => {
            b.classList.toggle('active', i === 0);
        });
        document.getElementById('subsessionSelectedInfo').textContent =
            tr('subsessionSolvesSelected', { n: count });

        DOM('subsessionOverlay').classList.remove('hidden');
        setTimeout(() => DOM('subsessionNameInput').focus(), 50);
    }

    _createSubsession() {
        const session = this.sessions[this.currentSessionId];
        if (!session) return;

        const name = DOM('subsessionNameInput').value.trim()
            || `${tr('subsessionDefaultName')} ${(session.subsessions?.length || 0) + 1}`;
        const color = document.querySelector('.subsession-color-btn.active')?.dataset.color || '#4a9eff';
        const excludeFromAvg = DOM('subsessionExcludeToggle').checked;

        const solveIds = session.solves.filter(s => this._selectedSolves.has(String(s.id))).map(s => s.id);
        if (!solveIds.length) return;

        if (!session.subsessions) session.subsessions = [];
        session.subsessions.push({
            id: `ss_${Date.now()}`,
            name,
            color,
            excludeFromAvg,
            solveIds
        });

        this.saveSessions();
        DOM('subsessionOverlay').classList.add('hidden');
        this.setSolveSelection(false);
        this.refreshSessionsWindow();
        // Recalculate averages immediately (exclude takes effect right away)
        this.updateUI();
    }


    renderSubsessionStats() {
        const session = this._statSession();
        const subsessions = session?.subsessions || [];
        const list = DOM('subsessionsList');
        DOM('subsessionsBlock').classList.toggle('hidden', !subsessions.length);
        DOM('subsessionsEmpty').classList.toggle('hidden', !!subsessions.length);

        const solveMap = new Map((session.solves || []).map(s => [s.id, s]));

        list.innerHTML = subsessions.map(ss => {
            const solves = ss.solveIds.map(id => solveMap.get(id)).filter(Boolean);
            const valid  = solves.filter(s => !s.dnf).map(s => s.time + (s.penalty || 0));
            const best   = valid.length ? Math.min(...valid) : null;
            const avg    = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;

            return `
                <div class="subsession-stat-card" style="--ss-color:${escapeHtml(ss.color)}" data-ssid="${escapeHtml(ss.id)}">
                    <span class="ss-name">${escapeHtml(ss.name)}</span>
                    <div class="ss-meta">
                        <div class="ss-meta-item">
                            <span class="ss-meta-label">${escapeHtml(tr('totalSolves'))}</span>
                            <span class="ss-meta-value">${solves.length}</span>
                        </div>
                        <div class="ss-meta-item">
                            <span class="ss-meta-label">${escapeHtml(tr('bestSolve'))}</span>
                            <span class="ss-meta-value">${best !== null ? this.formatTime(best) : '—'}</span>
                        </div>
                        <div class="ss-meta-item">
                            <span class="ss-meta-label">${escapeHtml(tr('mean'))}</span>
                            <span class="ss-meta-value">${avg !== null ? this.formatTime(avg) : '—'}</span>
                        </div>
                    </div>
                    ${ss.excludeFromAvg ? `<span class="ss-excluded-badge">${escapeHtml(tr('subsessionExcludedBadge'))}</span>` : ''}
                    <button class="ss-delete-btn" data-ssid="${escapeHtml(ss.id)}" title="${escapeHtml(tr('delete'))}">×</button>
                </div>
            `;
        }).join('');

        // Wire delete buttons
        list.querySelectorAll('.ss-delete-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const ss = session.subsessions.find(item => item.id === btn.dataset.ssid);
                // Without its subsession a running honest mode would lock nothing
                if (ss && session.honestMode?.subsessionId === ss.id) return this._honestModeLockedAlert();
                if (!ss || !await AppWindows.confirm(tr('confirmDeleteSubsession', { name: ss.name }), { text: tr('confirmDeleteSubsessionText'), okText: tr('delete'), danger: true })) return;
                const current = this.sessions[session.id];
                if (!current) return;
                current.subsessions = current.subsessions.filter(item => item.id !== ss.id);
                this.saveSessions();
                this._refreshStatistics();
                this.updateUI();
            });
        });
    }
});
