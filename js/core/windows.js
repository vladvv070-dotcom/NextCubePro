/* ============================================================
   Next Cube Pro -- common behaviour of all windows
   One rule for every window: Escape, the cross and a press beside
   the window close only the topmost one. A page (js/core/site-pages.js)
   counts as the lowest window: Escape leads from it to the timer.
   Also here: own questions and messages instead of those of the
   browser, small menus and "Deleted / Undo".
   ============================================================ */

const AppWindows = (() => {
    const SELECTOR = '.settings-overlay, .statistics-overlay, .sessions-overlay, .new-session-overlay, .site-page, .subsession-overlay, .export-img-overlay, .menu-layer';

    const press = id => () => DOM(id)?.click();
    // Windows that need more than taking away the class "visible".
    const CLOSE = {
        shopConfirmOverlay: () => window.progression?.cancelPurchaseConfirmation(),
        streakPrizeOverlay: () => window.progression?.closeStreakPrize(),
        metalFxOverlay: () => {
            if (window.progression?.metalFxDraft) window.progression.backToMetalLibrary();
            else window.progression?.closeLegendaryMetal();
        },
        settingsOverlay: overlay => {
            if (DOM('customPhrasesLayer')?.classList.contains('visible')) window.settingsManager?._closeCustomPhrases();
            else hide(overlay);
        },
        sessionsOverlay: overlay => {
            if (window.timer?.isSelectingSolves) window.timer.setSolveSelection(false);
            else hide(overlay);
        },
        algsPage: () => {
            const back = DOM('algsBackBtn');
            if (getComputedStyle(back).visibility !== 'hidden') back.click();
            else SitePages.back();
        },
        bluetoothPage: () => SitePages.back(),
        aboutPage: () => SitePages.back(),
        privacyPage: () => SitePages.back(),
        // Its inner pages (nickname, log out, deletion) go back to the first one.
        authAccountOverlay: overlay => {
            const page = [...overlay.querySelectorAll('.new-session-modal > div')].find(view => !view.classList.contains('hidden'));
            page?.querySelector('.new-session-btn.cancel[id$="CancelBtn"], #authAccountCloseBtn')?.click();
        },
        subsessionOverlay: press('subsessionModalClose'),
        exportImgOverlay: press('exportImgClose'),
        askOverlay: press('askCancel'),
        menuLayer: () => closeMenu()
    };

    const isVisible = el => el.matches('.subsession-overlay, .export-img-overlay')
        ? !el.classList.contains('hidden')
        : el.classList.contains('visible');

    function hide(overlay) {
        overlay.classList.remove('visible');
        // A field of a hidden window must not keep the keyboard.
        if (overlay.contains(document.activeElement)) document.activeElement.blur();
    }

    // The window the person sees above all others, or null.
    function top() {
        let best = null, bestZ = -Infinity;
        for (const el of document.querySelectorAll(SELECTOR)) {
            if (!isVisible(el)) continue;
            const z = Number(getComputedStyle(el).zIndex) || 0;
            if (z >= bestZ) { best = el; bestZ = z; }
        }
        return best;
    }

    function close(overlay) {
        (CLOSE[overlay.id] || hide)(overlay);
        if (!top()) document.activeElement?.blur?.();
    }

    // ── Escape, the cross, a press beside the window ──

    window.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.isComposing || document.querySelector('.fx-cover')) return;
        const more = DOM('fireMenuDropdown'), context = DOM('shContextMenu');
        let handled = true;
        if (context?.style.display === 'block') context.style.display = 'none';
        else {
            const overlay = top();
            if (overlay) close(overlay);
            else if (more?.classList.contains('visible')) DOM('fireMenuBtn').click();
            else handled = false;
        }
        if (!handled) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        window.hotkeyManager?.windowClosed();
    }, true);

    // Text selected with the mouse up to the edge of the window must not close it,
    // so the press has to begin beside the window as well.
    let pressedOn = null;
    document.addEventListener('pointerdown', event => { pressedOn = event.target; }, true);
    document.addEventListener('click', event => {
        const cross = event.target.closest?.('[data-close-window]');
        const overlay = cross ? cross.closest(SELECTOR) : event.target;
        if (!overlay?.matches?.(SELECTOR) || overlay.matches('.site-page') || !isVisible(overlay)) return;
        if (cross || pressedOn === overlay) close(overlay);
    });

    // ── Questions and messages ──

    let answer = null; // resolves the open question

    function ask({ title, text = '', value = null, okText, cancelText, danger = false, notice = false }) {
        answer?.(null);
        const overlay = DOM('askOverlay'), input = DOM('askInput'), ok = DOM('askOk'), cancel = DOM('askCancel');
        const typed = value !== null;
        DOM('askTitle').textContent = title;
        DOM('askText').textContent = text;
        DOM('askText').classList.toggle('hidden', !text);
        DOM('askField').classList.toggle('hidden', !typed);
        input.value = value ?? '';
        input.setAttribute('aria-label', title);
        ok.textContent = okText || 'OK';
        ok.classList.toggle('danger', danger);
        ok.classList.toggle('primary', !danger);
        cancel.textContent = cancelText || tr('cancel');
        cancel.classList.toggle('hidden', notice);
        overlay.classList.add('visible');
        setTimeout(() => { if (typed) { input.focus(); input.select(); } else ok.focus(); }, 40);

        return new Promise(resolve => {
            const finish = result => {
                if (answer !== finish) return;
                answer = null;
                hide(overlay);
                resolve(result);
            };
            answer = finish;
            ok.onclick = () => finish(typed ? input.value : true);
            cancel.onclick = () => finish(null);
            input.onkeydown = event => {
                if (event.key !== 'Enter' || event.isComposing) return;
                event.preventDefault();
                ok.click();
            };
        });
    }

    // ── Small menus: { label, icon, note, active, danger, disabled, separator, run } ──

    let menuOwner = null;

    function openMenu(owner, items, { title = '', className = '' } = {}) {
        if (menuOwner === owner) return closeMenu();
        closeMenu();
        const layer = document.createElement('div');
        layer.className = 'menu-layer visible';
        layer.id = 'menuLayer';
        const menu = document.createElement('div');
        menu.className = `app-menu ${className}`.trim();
        menu.setAttribute('role', 'menu');
        // A choice: a name and small buttons beside it, all in one line
        const choice = (item, i) => `<div class="app-menu-item app-menu-choice">${uiIcon(item.icon)}<span class="app-menu-label">${escapeHtml(item.label)}</span>${item.choice.map((one, k) =>
            `<button type="button" role="menuitemradio" aria-checked="${!!one.active}" lang="${one.lang}" title="${one.title}" data-item="${i}" data-choice="${k}">${one.label}</button>`).join('')}</div>`;
        menu.innerHTML = (title ? `<div class="app-menu-title">${escapeHtml(title)}</div>` : '') + items.map((item, i) => `
            ${item.separator ? '<div class="app-menu-divider"></div>' : ''}
            ${item.choice ? choice(item, i) : `<button type="button" role="menuitem" class="app-menu-item${item.active ? ' active' : ''}${item.danger ? ' danger' : ''}" data-item="${i}"${item.disabled ? ' disabled' : ''}>
                ${item.icon ? uiIcon(item.icon) : ''}<span class="app-menu-label">${escapeHtml(item.label)}</span>
                ${item.note ? `<small>${escapeHtml(item.note)}</small>` : ''}
            </button>`}`).join('');
        menu.addEventListener('click', event => {
            const button = event.target.closest('[data-item]');
            if (!button) return;
            closeMenu();
            const item = items[Number(button.dataset.item)];
            (item.choice?.[button.dataset.choice] || item).run();
        });
        menu.addEventListener('keydown', event => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
            if (!step) return;
            event.preventDefault();
            event.stopPropagation();
            const buttons = [...menu.querySelectorAll('button:not(:disabled)')];
            buttons[(buttons.indexOf(document.activeElement) + step + buttons.length) % buttons.length]?.focus();
        });
        layer.append(menu);
        document.body.append(layer);

        // Under the button if there is room, otherwise above it
        const at = owner.getBoundingClientRect(), gap = 6, edge = 8;
        const below = innerHeight - at.bottom - gap - edge, above = at.top - gap - edge;
        const down = below >= Math.min(menu.offsetHeight, 260) || below >= above;
        menu.style.maxHeight = `${Math.max(120, down ? below : above)}px`;
        const left = at.left + at.width / 2 > innerWidth / 2 ? at.right - menu.offsetWidth : at.left;
        menu.style.left = `${Math.max(edge, Math.min(left, innerWidth - menu.offsetWidth - edge))}px`;
        menu.style.top = `${down ? at.bottom + gap : at.top - gap - menu.offsetHeight}px`;
        menuOwner = owner;
        owner.setAttribute('aria-expanded', 'true');
        const first = menu.querySelector('.active') || menu.querySelector('button:not(:disabled)');
        first?.focus({ preventScroll: true });
        first?.scrollIntoView({ block: 'nearest' });
    }

    function closeMenu() {
        DOM('menuLayer')?.remove();
        menuOwner?.setAttribute('aria-expanded', 'false');
        menuOwner = null;
    }
    window.addEventListener('resize', closeMenu);

    // ── "Deleted / Undo" ──

    let undo = null; // { undo, done, timer }

    function offerUndo(text, { onUndo, onDone, seconds = 7 }) {
        finishUndo();
        const bar = DOM('undoBar');
        DOM('undoText').textContent = text;
        bar.style.setProperty('--undo-time', `${seconds}s`);
        bar.classList.remove('visible');
        void bar.offsetWidth; // starts the line from the beginning
        bar.classList.add('visible');
        undo = { onUndo, onDone, timer: setTimeout(finishUndo, seconds * 1000) };
    }

    function endUndo(action) {
        if (!undo) return;
        const current = undo;
        undo = null;
        clearTimeout(current.timer);
        DOM('undoBar').classList.remove('visible');
        DOM('undoButton').blur();
        current[action]?.();
    }
    const finishUndo = () => endUndo('onDone');

    // The page may be closed for good: nothing is left half done.
    window.addEventListener('pagehide', finishUndo);
    document.addEventListener('visibilitychange', () => { if (document.hidden) finishUndo(); });
    window.addEventListener('timer-ready', () => {
        DOM('undoButton').addEventListener('click', () => endUndo('onUndo'));
    });

    return {
        top, close, openMenu, closeMenu, offerUndo, finishUndo,
        isOpen: () => top() !== null,
        // true / false
        confirm: (title, options = {}) => ask({ title, ...options }).then(Boolean),
        // the text, or null
        prompt: (title, value = '', options = {}) => ask({ title, value, ...options }),
        notice: (title, text = '') => ask({ title, text, notice: true })
    };
})();

window.AppWindows = AppWindows;
