/* ============================================================
   Next Cube Pro -- keyboard shortcuts
   ============================================================ */

// ══════════════════════════════════════════
// HotkeyManager — keyboard navigation & hotkeys
// ══════════════════════════════════════════
class HotkeyManager {
    constructor() {
        // ── state ──
        this.kbNavActive = false;      // keyboard-navigation mode on/off
        this.settingsFocus = 'sidebar'; // 'sidebar' | 'content'
        this.sidebarIndex = 0;          // active nav item index in settings sidebar
        this.contentIndex = 0;          // active element index inside settings section
        this.solveHistoryIndex = -1;    // focused row in solve history table (-1 = none)
        this.sessionListIndex = 0;      // focused row in sessions list
        this.sessionsFocus = 'list';    // 'list' | 'history' — current focus level in Sessions

        // DOM refs (resolved lazily after DOMContentLoaded)
        this.hintEl = document.getElementById('hotkeyHint');

        // Show hint briefly on load so user knows hotkeys exist
        this._showHintBrief();

        this._initListeners();
    }

    // ── helpers ──────────────────────────────

    _isTyping() {
        const tag = document.activeElement?.tagName;
        return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    }

    _isTimerBusy() {
        return window.timer && (window.timer.isRunning || window.timer.isInspecting || window.timer.isHolding);
    }

    _overlayVisible(id) {
        return document.getElementById(id)?.classList.contains('visible');
    }

    _toggleOverlay(id, openFn) {
        if (this._overlayVisible(id)) {
            document.getElementById(id).classList.remove('visible');
            // Clear focus and reset nav state on close
            this._clearAllFocus();
            if (id === 'settingsOverlay') {
                this.settingsFocus = 'sidebar';
                this.sidebarIndex = 0;
                this.contentIndex = 0;
            }
            if (id === 'sessionsOverlay') {
                this.sessionListIndex = 0;
                this.solveHistoryIndex = -1;
                this.sessionsFocus = 'list';
            }
        } else {
            if (openFn) openFn();
            else document.getElementById(id).classList.add('visible');
        }
    }

    // ── keyboard-nav mode ─────────────────────

    _activateKbNav() {
        if (this.kbNavActive) return;
        this.kbNavActive = true;
        document.body.classList.add('kb-nav-active');
        this.hintEl?.classList.add('visible');
    }

    _deactivateKbNav() {
        if (!this.kbNavActive) return;
        this.kbNavActive = false;
        document.body.classList.remove('kb-nav-active');
        this.hintEl?.classList.remove('visible');
        this._clearAllFocus();
    }

    _showHintBrief() {
        setTimeout(() => {
            this.hintEl?.classList.add('visible');
            setTimeout(() => this.hintEl?.classList.remove('visible'), 3000);
        }, 800);
    }

    // ── focus ring helpers ────────────────────

    _clearAllFocus() {
        document.querySelectorAll('.kb-focus').forEach(el => el.classList.remove('kb-focus'));
        this.solveHistoryIndex = -1;
    }

    _focusEl(el) {
        this._clearAllFocus();
        if (el) el.classList.add('kb-focus');
    }

    // ── settings keyboard navigation ──────────

    _getNavItems() {
        return [...document.querySelectorAll('#settingsOverlay .settings-nav-item')];
    }

    _getContentFocusables() {
        // All interactive elements in the active settings section
        const activeSection = document.querySelector('#settingsOverlay .settings-section-content.active');
        if (!activeSection) return [];
        return [...activeSection.querySelectorAll(
            'button:not([disabled]), input[type="range"], input[type="checkbox"], .toggle-switch, .theme-btn, .color-option-new, .mood-card:not(.disabled), .lang-btn-new, .segmented-btn'
        )].filter(el => {
            const style = window.getComputedStyle(el);
            return style.display !== 'none' && style.visibility !== 'hidden';
        });
    }

    _navigateSettings(key) {
        const navItems = this._getNavItems();

        if (this.settingsFocus === 'sidebar') {
            if (key === 'ArrowUp') {
                this.sidebarIndex = Math.max(0, this.sidebarIndex - 1);
                this._focusEl(navItems[this.sidebarIndex]);
            } else if (key === 'ArrowDown') {
                // If no focus shown yet (first arrow press), just show it at current index
                const hasFocus = navItems.some(n => n.classList.contains('kb-focus'));
                if (!hasFocus) {
                    this._focusEl(navItems[this.sidebarIndex]);
                } else {
                    this.sidebarIndex = Math.min(navItems.length - 1, this.sidebarIndex + 1);
                    this._focusEl(navItems[this.sidebarIndex]);
                }
            } else if (key === 'ArrowRight' || key === 'Enter') {
                // If nothing focused yet, focus first item first
                const hasFocus = navItems.some(n => n.classList.contains('kb-focus'));
                if (!hasFocus) {
                    this._focusEl(navItems[this.sidebarIndex]);
                    return;
                }
                // Activate the nav item and move focus to content
                navItems[this.sidebarIndex]?.click();
                this.settingsFocus = 'content';
                this.contentIndex = 0;
                setTimeout(() => {
                    this._focusEl(this._getContentFocusables()[0]);
                }, 50);
            }
        } else { // content
            const focusables = this._getContentFocusables();
            if (key === 'ArrowUp') {
                this.contentIndex = Math.max(0, this.contentIndex - 1);
                this._focusEl(focusables[this.contentIndex]);
            } else if (key === 'ArrowDown') {
                this.contentIndex = Math.min(focusables.length - 1, this.contentIndex + 1);
                this._focusEl(focusables[this.contentIndex]);
            } else if (key === 'ArrowLeft') {
                // Return to sidebar
                this.settingsFocus = 'sidebar';
                this._focusEl(navItems[this.sidebarIndex]);
            } else if (key === 'Enter' || key === 'ArrowRight') {
                const el = focusables[this.contentIndex];
                if (el) el.click();
                // Re-focus after click (state may have changed)
                setTimeout(() => {
                    const updated = this._getContentFocusables();
                    const next = updated[this.contentIndex] || updated[updated.length - 1];
                    this._focusEl(next);
                }, 50);
            }
        }
    }

    // ── sessions list keyboard navigation ─────

    _getSessionItems() {
        return [...document.querySelectorAll('#sessionsList .session-item')];
    }

    _focusSessionItem(index) {
        const items = this._getSessionItems();
        if (!items.length) return;
        this.sessionListIndex = Math.max(0, Math.min(items.length - 1, index));
        this._activateKbNav();
        this._clearAllFocus();
        items[this.sessionListIndex].classList.add('kb-focus');
        items[this.sessionListIndex].scrollIntoView({ block: 'nearest' });
    }

    _navigateSessions(key) {
        if (this.sessionsFocus === 'history') {
            // ══ LEVEL 2: Solve History rows ══
            const rows = this._getSolveRows();

            if (key === 'ArrowLeft') {
                // ← go back to session list
                this.sessionsFocus = 'list';
                this.solveHistoryIndex = -1;
                this._clearAllFocus();
                // Close solve history panel
                const timer = window.timer || window.sessionsManager;
                timer?.closeSolveHistory();
                // Re-focus the session list item
                setTimeout(() => {
                    const items = this._getSessionItems();
                    const activeIdx = items.findIndex(i => i.classList.contains('active'));
                    this.sessionListIndex = activeIdx >= 0 ? activeIdx : this.sessionListIndex;
                    if (items[this.sessionListIndex]) {
                        this._activateKbNav();
                        items[this.sessionListIndex].classList.add('kb-focus');
                        items[this.sessionListIndex].scrollIntoView({ block: 'nearest' });
                    }
                }, 30);
                return;
            }

            if (!rows.length) return;

            if (key === 'ArrowUp') {
                if (this.solveHistoryIndex < 0) {
                    // First arrow press — jump to first row
                    this._focusSolveRow(0);
                } else {
                    this._focusSolveRow(Math.max(0, this.solveHistoryIndex - 1));
                }
            } else if (key === 'ArrowDown') {
                if (this.solveHistoryIndex < 0) {
                    this._focusSolveRow(0);
                } else {
                    this._focusSolveRow(this.solveHistoryIndex + 1);
                }
            } else if (key === 'Delete' || key === 'Backspace') {
                if (this.solveHistoryIndex >= 0) {
                    const prevIdx = this.solveHistoryIndex;
                    this._solveRowAction('delete');
                    setTimeout(() => {
                        const newRows = this._getSolveRows();
                        if (!newRows.length) {
                            // No rows left — go back to list
                            this.sessionsFocus = 'list';
                            this.solveHistoryIndex = -1;
                            this._clearAllFocus();
                        } else {
                            this._focusSolveRow(Math.max(0, prevIdx - 1));
                        }
                    }, 250);
                }
            } else if (key.toLowerCase() === 'd') {
                if (this.solveHistoryIndex >= 0) {
                    const idx = this.solveHistoryIndex;
                    this._solveRowAction('dnf');
                    // Re-focus after DOM refresh
                    setTimeout(() => this._focusSolveRow(idx), 100);
                }
            } else if (key === '+' || key === 'NumpadAdd') {
                if (this.solveHistoryIndex >= 0) {
                    const idx = this.solveHistoryIndex;
                    this._solveRowAction('penalty');
                    setTimeout(() => this._focusSolveRow(idx), 100);
                }
            } else if (key.toLowerCase() === 'e') {
                if (this.solveHistoryIndex >= 0) {
                    this._solveRowAction('edit');
                }
            }

        } else {
            // ══ LEVEL 1: Session list ══
            const items = this._getSessionItems();
            if (!items.length) return;

            if (key === 'ArrowUp') {
                const hasFocus = items.some(i => i.classList.contains('kb-focus'));
                if (!hasFocus) {
                    // First arrow: start at active session
                    const activeIdx = items.findIndex(i => i.classList.contains('active'));
                    this.sessionListIndex = activeIdx >= 0 ? activeIdx : 0;
                } else {
                    this.sessionListIndex = Math.max(0, this.sessionListIndex - 1);
                }
                this._focusSessionItem(this.sessionListIndex);

            } else if (key === 'ArrowDown') {
                const hasFocus = items.some(i => i.classList.contains('kb-focus'));
                if (!hasFocus) {
                    const activeIdx = items.findIndex(i => i.classList.contains('active'));
                    this.sessionListIndex = activeIdx >= 0 ? activeIdx : 0;
                } else {
                    this.sessionListIndex = Math.min(items.length - 1, this.sessionListIndex + 1);
                }
                this._focusSessionItem(this.sessionListIndex);

            } else if (key === 'Enter') {
                // Enter on session list → switch to that session
                if (items[this.sessionListIndex]) {
                    items[this.sessionListIndex].click();
                    // Re-focus after click re-renders list
                    setTimeout(() => {
                        const updated = this._getSessionItems();
                        const activeIdx = updated.findIndex(i => i.classList.contains('active'));
                        this.sessionListIndex = activeIdx >= 0 ? activeIdx : 0;
                        this._focusSessionItem(this.sessionListIndex);
                    }, 50);
                }

            } else if (key === 'ArrowRight') {
                // → enter Solve History of the focused session
                // First make sure we actually have a kb-focus on a session item
                const hasFocus = items.some(i => i.classList.contains('kb-focus'));
                if (!hasFocus) {
                    // No focus yet — just show the focus ring, don't open history
                    const activeIdx = items.findIndex(i => i.classList.contains('active'));
                    this.sessionListIndex = activeIdx >= 0 ? activeIdx : 0;
                    this._focusSessionItem(this.sessionListIndex);
                    return;
                }

                const item = items[this.sessionListIndex];
                const timer = window.timer || window.sessionsManager;
                if (!timer) return;

                // Switch session if needed, then open history
                if (item && !item.classList.contains('active')) {
                    item.click();
                    // Wait for session switch to complete
                    setTimeout(() => {
                        timer.openSolveHistory();
                        this.sessionsFocus = 'history';
                        this.solveHistoryIndex = -1;
                        setTimeout(() => {
                            const rows = this._getSolveRows();
                            if (rows.length) this._focusSolveRow(0);
                        }, 100);
                    }, 150);
                } else {
                    // Already active session — open immediately
                    timer.openSolveHistory();
                    this.sessionsFocus = 'history';
                    this.solveHistoryIndex = -1;
                    setTimeout(() => {
                        const rows = this._getSolveRows();
                        if (rows.length) this._focusSolveRow(0);
                    }, 80);
                }
            }
        }
    }

    _getSolveRows() {
        return [...document.querySelectorAll('#solveHistoryTableBody tr')];
    }

    _focusSolveRow(index) {
        const rows = this._getSolveRows();
        if (!rows.length) return;
        this.solveHistoryIndex = Math.max(0, Math.min(rows.length - 1, index));
        this._activateKbNav(); // ensure kb-nav is active
        // Clear focus WITHOUT resetting solveHistoryIndex
        document.querySelectorAll('.kb-focus').forEach(el => el.classList.remove('kb-focus'));
        const row = rows[this.solveHistoryIndex];
        row.classList.add('kb-focus');
        row.scrollIntoView({ block: 'nearest' });
        // Show action buttons only for focused row, hide others
        rows.forEach((r, i) => {
            r.querySelectorAll('.solve-actions').forEach(a => {
                a.style.opacity = i === this.solveHistoryIndex ? '1' : '';
            });
        });
    }

    _solveRowAction(action) {
        const rows = this._getSolveRows();
        if (this.solveHistoryIndex < 0 || !rows[this.solveHistoryIndex]) return;
        const row = rows[this.solveHistoryIndex];
        const btn = row.querySelector(`[data-action="${action}"]`);
        if (btn) btn.click();
    }

    // ── main listener ─────────────────────────

    _initListeners() {
        // Deactivate kb-nav on mouse click
        document.addEventListener('mousedown', (e) => {
            // Don't deactivate kb-nav if clicking inside an overlay (sessions, settings, stats)
            const insideOverlay = e.target.closest('.overlay, .sessions-overlay, .settings-overlay, .statistics-overlay, #sessionsOverlay, #settingsOverlay, #statisticsOverlay');
            if (!insideOverlay) this._deactivateKbNav();
        });

        document.addEventListener('keydown', (e) => {
            // Browser shortcuts (Ctrl+D, Ctrl+S, Alt+...) are not ours.
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            // Latin letter of the pressed key, also on a Russian layout.
            const letter = /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : (/^Key([A-Z])$/.exec(e.code)?.[1] || '').toLowerCase();

            // ── activate nav mode on arrow keys ──
            if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
                this._activateKbNav();
            }

            // ── ESC: close hint / deactivate ──
            if (e.key === 'Escape') {
                if (this._isTyping()) return;
                this._clearAllFocus();
                this.settingsFocus = 'sidebar';
                this.sidebarIndex = 0;
                this.contentIndex = 0;
                this.sessionListIndex = 0;
                this.solveHistoryIndex = -1;
                this.sessionsFocus = 'list';
                this._deactivateKbNav();
                return; // ESC overlay-close already handled in SettingsManager
            }

            // ══ SETTINGS OVERLAY OPEN ══
            if (this._overlayVisible('settingsOverlay')) {
                if (this._isTyping()) return;
                if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(e.key)) {
                    e.preventDefault();
                    this._navigateSettings(e.key);
                }
                return; // don't fire hotkeys while settings open
            }

            // ══ SESSIONS OVERLAY OPEN ══
            if (this._overlayVisible('sessionsOverlay')) {
                // Allow typing in inputs inside the overlay (e.g. new session name)
                if (this._isTyping() && !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].includes(e.key)) return;
                if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].includes(e.key) ||
                    ['d','e'].includes(letter) || e.key === '+' ||
                    e.key === 'Delete' || e.key === 'Backspace') {
                    e.preventDefault();
                    this._navigateSessions(letter || e.key);
                }
                return;
            }

            // ── never intercept when typing in a field ──
            if (this._isTyping()) return;

            // ══ STATISTICS OVERLAY OPEN ══
            if (this._overlayVisible('statisticsOverlay')) return;
            if (this._overlayVisible('shopConfirmOverlay')) return;
            if (this._overlayVisible('progressionOverlay')) {
                if (letter === 'n') {
                    e.preventDefault();
                    DOM('progressionOverlay')?.classList.remove('visible');
                }
                return;
            }
            if (this._overlayVisible('shopOverlay')) {
                if (letter === 'm') {
                    e.preventDefault();
                    DOM('shopOverlay')?.classList.remove('visible');
                }
                return;
            }

            // Any other window on top of the timer.
            if (CubeTimer.isOverlayOpen()) return;

            // ══ GLOBAL HOTKEYS (main screen only) ══
            // Block hotkeys during timer running or inspection
            if (this._isTimerBusy() || e.repeat) return;

            const key = e.key;

            // Section toggles
            if (letter === 's') {
                e.preventDefault();
                this._toggleOverlay('sessionsOverlay', () => window.timer?.openSessions());
                return;
            }
            if (letter === 'n') {
                e.preventDefault();
                window.progression?.open('achievements');
                return;
            }
            if (letter === 'm') {
                e.preventDefault();
                window.progression?.openShop();
                return;
            }
            if (letter === 'c') {
                e.preventDefault();
                this._toggleOverlay('statisticsOverlay', () => window.timer?.openStatistics());
                return;
            }

            // Solve actions (last solve)
            if (key === 'Delete' || key === 'Backspace') {
                e.preventDefault();
                window.timer?.deleteSolve();
                return;
            }
            if (letter === 'd') {
                e.preventDefault();
                window.timer?.markDNF();
                return;
            }
            if (key === '+' || key === 'NumpadAdd' || (e.code === 'NumpadAdd')) {
                e.preventDefault();
                window.timer?.addPenalty();
                return;
            }
            if (letter === 'e') {
                e.preventDefault();
                window.timer?.editSolve();
                return;
            }
        });
    }
}
