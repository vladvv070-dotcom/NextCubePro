/* ============================================================
   Next Cube Pro -- solve history and subsessions
   ============================================================ */

extendClass(CubeTimer, class {
    openSolveHistory() {
        const session = this.sessions[this.currentSessionId];
        if (!session) return;

        this.populateSolveHistory();
        DOM('solveHistorySection').classList.remove('hidden');
    }

    closeSolveHistory() {
        DOM('solveHistorySection').classList.add('hidden');
    }

    populateSolveHistory() {
        const session = this.sessions[this.currentSessionId];
        const tbody = DOM('solveHistoryTableBody');
        if (!session || !tbody) return;
        this._bindSolveHistory(tbody);

        // solve id → subsession
        const subsessionOf = new Map();
        (session.subsessions || []).forEach(ss => ss.solveIds.forEach(id => subsessionOf.set(id, ss)));
        const labelled = new Set();

        const solves = session.solves;
        const results = solves.map(CubeStats.result);
        const averages = [5, 12, 100].map(count => CubeStats.rolling(results, count));
        const deleteLabel = escapeHtml(tr('delete'));

        tbody.innerHTML = solves.map((solve, index) => {
            const ss = subsessionOf.get(solve.id);
            const color = ss ? ` style="--ss-color:${escapeHtml(ss.color)}"` : '';
            let html = '';

            // Label row of a subsession, once, above its first solve
            if (ss && !labelled.has(ss.id)) {
                labelled.add(ss.id);
                const excluded = ss.excludeFromAvg ? ` · ${escapeHtml(tr('subsessionExcludedBadge'))}` : '';
                html += `<tr class="sh-subsession-label-row"${color}><td colspan="6">${escapeHtml(ss.name)}${excluded}</td></tr>`;
            }

            const rowClass = ss ? ` class="sh-in-subsession${ss.excludeFromAvg ? ' sh-excluded' : ''}"` : '';
            const targetClass = solve.targetMet === true ? 'sh-target-met' : solve.targetMet === false ? 'sh-target-missed' : '';
            const time = this.formatTime(solve.time);
            const timeText = solve.dnf ? (solve.time ? `DNF(${time})` : 'DNF') : solve.penalty ? `${time}+2` : time;
            const deleteButton = this._isSolveHonestLocked(session, solve)
                ? `<button class="solve-action-btn delete" data-action="delete" disabled title="${escapeHtml(tr('honestModeLocked'))}">${uiIcon('lock')}</button>`
                : `<button class="solve-action-btn delete" data-action="delete">${deleteLabel}</button>`;

            return html + `<tr data-index="${index}" data-solve-id="${escapeHtml(solve.id)}"${rowClass}${color}>
                <td>${solves.length - index}</td>
                <td><strong class="${targetClass}">${timeText}</strong></td>
                ${averages.map(list => `<td>${list[index] !== null ? this.formatTime(list[index]) : '–'}</td>`).join('')}
                <td>
                    <span class="solve-scramble">${escapeHtml(solve.scramble) || '–'}</span>
                    <div class="solve-actions">
                        ${deleteButton}
                        <button class="solve-action-btn penalty" data-action="penalty">+2</button>
                        <button class="solve-action-btn dnf" data-action="dnf">DNF</button>
                    </div>
                </td>
            </tr>`;
        }).join('');

        this._lastSelectedSolveIndex = null;
        this._selectedSolveIndices = new Set();
    }

    // One set of listeners for the whole table, however many rows it has.
    _bindSolveHistory(tbody) {
        if (this._solveHistoryBound) return;
        this._solveHistoryBound = true;

        tbody.addEventListener('click', (e) => {
            const row = e.target.closest('tr[data-index]');
            if (!row) return;

            const button = e.target.closest('.solve-action-btn');
            if (button) {
                e.stopPropagation();
                // By id, not by position: a sync may have changed the list.
                const index = this.solves.findIndex(solve => String(solve.id) === row.dataset.solveId);
                if (index < 0) return;
                if (button.dataset.action === 'delete') this.deleteSolveFromHistory(index);
                else if (button.dataset.action === 'penalty') this.togglePenaltyFromHistory(index);
                else if (button.dataset.action === 'dnf') this.toggleDNFFromHistory(index);
                return;
            }

            const index = Number(row.dataset.index);
            const last = this._lastSelectedSolveIndex;
            if (e.shiftKey && last !== null) {
                // Range: added to what is already selected
                tbody.querySelectorAll('tr[data-index]').forEach(r => {
                    const i = Number(r.dataset.index);
                    if (i < Math.min(index, last) || i > Math.max(index, last)) return;
                    r.classList.add('sh-selected');
                    this._selectedSolveIndices.add(i);
                });
                this._lastSelectedSolveIndex = index;
            } else if (row.classList.toggle('sh-selected')) {
                this._selectedSolveIndices.add(index);
                this._lastSelectedSolveIndex = index;
            } else {
                this._selectedSolveIndices.delete(index);
            }
        });

        tbody.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            if (this._selectedSolveIndices.size < 2) return;
            const menu = DOM('shContextMenu');
            menu.style.display = 'block';
            menu.style.left = e.pageX + 'px';
            menu.style.top  = e.pageY + 'px';
        });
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
        const closeModal = () => {
            DOM('subsessionOverlay').classList.add('hidden');
        };
        document.getElementById('subsessionModalClose')?.addEventListener('click', closeModal);
        document.getElementById('subsessionCancelBtn')?.addEventListener('click', closeModal);
        DOM('subsessionOverlay')?.addEventListener('click', (e) => {
            if (e.target === DOM('subsessionOverlay')) closeModal();
        });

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
        const count = this._selectedSolveIndices?.size || 0;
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

        // Ensure solves have stable IDs (same formula as migration in loadSessions)
        session.solves.forEach((s, i) => {
            if (!s.id) s.id = `s_${s.timestamp || i}_${i}`;
        });
        const selectedIndices = Array.from(this._selectedSolveIndices || []);
        const solveIds = selectedIndices.map(i => session.solves[i].id);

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
        this._selectedSolveIndices = new Set();
        this.populateSolveHistory();
        this.renderSubsessionStats();
        this.renderSubsessionPie();
        // Recalculate averages immediately (exclude takes effect right away)
        this.updateUI();
    }


    renderSubsessionStats() {
        const session = this.sessions[this.currentSessionId];
        const subsessions = session?.subsessions || [];
        const block = document.getElementById('subsessionsBlock');
        const list  = document.getElementById('subsessionsList');
        if (!block || !list) return;

        if (subsessions.length === 0) {
            block.style.display = 'none';
            return;
        }

        const t = (isRu())
            ? window.translations?.ru : window.translations?.en;

        block.style.display = '';
        const solveMap = new Map((session.solves || []).map(s => [s.id, s]));

        list.innerHTML = subsessions.map(ss => {
            const solves = ss.solveIds.map(id => solveMap.get(id)).filter(Boolean);
            const valid  = solves.filter(s => !s.dnf).map(s => s.time + (s.penalty || 0));
            const best   = valid.length ? Math.min(...valid) : null;
            const avg    = valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null;
            const excludedBadge = t?.subsessionExcludedBadge || 'excluded';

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
                    ${ss.excludeFromAvg ? `<span class="ss-excluded-badge">${excludedBadge}</span>` : ''}
                    <button class="ss-delete-btn" data-ssid="${escapeHtml(ss.id)}" title="${escapeHtml(tr('delete'))}">×</button>
                </div>
            `;
        }).join('');

        // Wire delete buttons
        list.querySelectorAll('.ss-delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const ssid = btn.dataset.ssid;
                session.subsessions = session.subsessions.filter(ss => ss.id !== ssid);
                this.saveSessions();
                this.renderSubsessionStats();
                this.renderSubsessionPie();
                const historySection = DOM('solveHistorySection');
                if (historySection && !historySection.classList.contains('hidden')) {
                    this.populateSolveHistory();
                }
                if (window.timer) window.timer.updateUI();
            });
        });
    }

    deleteSolveFromHistory(index) {
        const session = this.sessions[this.currentSessionId];
        const solve = session.solves[index];

        if (this._isSolveHonestLocked(session, solve)) {
            this._honestModeLockedAlert();
            return;
        }

        if (!confirm(tr('confirmDeleteSolve'))) return;

        session.solves.splice(index, 1);
        if (window.SyncTombstones) window.SyncTombstones.addDeletedSolve(solve.id);
        this.saveSessions();
        this.populateSolveHistory();
        this.updateSessionDetails();
        if (window.AppSync) window.AppSync.pushSolveDelete(solve.id);

        // Update main timer display if needed
        if (window.timer) {
            window.timer.updateUI();
        }
    }

    togglePenaltyFromHistory(index) {
        const session = this.sessions[this.currentSessionId];
        const solve = session.solves[index];
        const removedPlusTwo = solve.penalty === 2;
        if (removedPlusTwo && window.progression && !window.progression.useDnfInsurance()) return;

        if (solve.dnf) {
            solve.dnf = false;
        }

        solve.penalty = solve.penalty ? null : 2;
        if (removedPlusTwo && solve.penalty === null) {
            window.dispatchEvent(new CustomEvent('progressionevent', { detail: { type: 'plusTwoRemoved' } }));
        }
        solve.updatedAt = Date.now();
        this.saveSessions();
        this.populateSolveHistory();
        this.updateSessionDetails();
        if (window.AppSync) {
            window.AppSync.pushSolveUpdate(solve.id, {
                dnf: solve.dnf,
                penalty: solve.penalty,
                updatedAt: solve.updatedAt
            });
        }

        if (window.timer) {
            window.timer.updateUI();
        }
    }

    toggleDNFFromHistory(index) {
        const session = this.sessions[this.currentSessionId];
        const solve = session.solves[index];
        if (solve.dnf && window.progression && !window.progression.useDnfInsurance()) return;

        solve.dnf = !solve.dnf;
        if (solve.dnf) {
            solve.penalty = null;
        }
        solve.updatedAt = Date.now();

        this.saveSessions();
        this.populateSolveHistory();
        this.updateSessionDetails();
        if (window.AppSync) {
            window.AppSync.pushSolveUpdate(solve.id, {
                dnf: solve.dnf,
                penalty: solve.penalty,
                updatedAt: solve.updatedAt
            });
        }

        if (window.timer) {
            window.timer.updateUI();
        }
    }
});
