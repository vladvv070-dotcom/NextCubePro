/* ============================================================
   Next Cube Pro -- versions of the interface
   A version only says where the parts of the main screen stand
   and what shape they have: body[data-layout] in css/layouts.css.
   Colours, background and font stay as chosen in the Theme tab.
   ============================================================ */

// Small pictures for the choice: parts of a computer screen (120 × 76) and
// of a phone (38 × 76). A part is [kind, x, y, width, height, radius]:
// b block, a accent, t text, d digits of the timer, n picture of the scramble.
const LAYOUTS = {
    classic: {
        computer: [['b', 5, 5, 24, 6, 2], ['b', 5, 13, 24, 14, 2], ['b', 5, 34, 24, 36, 3], ['t', 42, 22, 36, 3], ['b', 36, 30, 48, 27, 4], ['d', 48, 38, 24, 10], ['t', 48, 62, 24, 3], ['b', 91, 5, 24, 17, 3], ['b', 91, 25, 24, 15, 3], ['b', 91, 43, 24, 27, 3], ['n', 94, 47, 18, 19]],
        phone: [['t', 4, 4, 14, 3], ['b', 4, 10, 30, 18, 2], ['n', 11, 14, 16, 12], ['b', 4, 30, 30, 26, 3], ['d', 10, 38, 18, 8], ['b', 4, 58, 30, 6, 2], ['a', 0, 68, 38, 8, 0]]
    },
    minimal: {
        computer: [['t', 5, 6, 18, 3], ['a', 88, 5, 4, 4, 2], ['a', 95, 5, 4, 4, 2], ['a', 102, 5, 4, 4, 2], ['a', 109, 5, 4, 4, 2], ['t', 30, 17, 60, 3], ['d', 22, 28, 76, 26], ['t', 42, 62, 36, 3], ['t', 47, 68, 26, 2], ['n', 97, 55, 18, 16]],
        phone: [['t', 4, 4, 14, 3], ['t', 6, 12, 26, 3], ['n', 12, 18, 14, 10], ['d', 5, 35, 28, 15], ['t', 8, 57, 22, 2], ['a', 5, 69, 3, 3, 2], ['a', 14, 69, 3, 3, 2], ['a', 22, 69, 3, 3, 2], ['a', 30, 69, 3, 3, 2]]
    },
    studio: {
        computer: [['a', 4, 5, 10, 66, 5], ['t', 19, 6, 20, 3], ['b', 19, 13, 64, 10, 4], ['b', 19, 26, 64, 31, 6], ['d', 34, 35, 34, 13], ['b', 19, 60, 64, 11, 4], ['b', 86, 13, 14, 15, 4], ['b', 102, 13, 14, 15, 4], ['b', 86, 31, 30, 16, 4], ['b', 86, 50, 30, 21, 4], ['n', 92, 53, 18, 15]],
        phone: [['t', 4, 4, 14, 3], ['b', 4, 10, 30, 16, 5], ['n', 12, 13, 14, 10], ['b', 4, 28, 30, 25, 6], ['d', 10, 36, 18, 8], ['b', 4, 55, 30, 6, 3], ['a', 4, 65, 30, 8, 4]]
    },
    tiles: {
        computer: [['t', 5, 5, 20, 3], ['b', 5, 12, 24, 30, 3], ['a', 32, 25, 56, 29, 3], ['d', 45, 33, 30, 12], ['b', 32, 12, 56, 10, 3], ['g', 91, 12, 24, 21, 3], ['a', 91, 36, 24, 18, 3], ['o', 5, 45, 24, 9, 3], ['p', 5, 57, 24, 14, 3], ['b', 32, 57, 56, 14, 3], ['b', 91, 57, 24, 14, 3], ['n', 95, 58, 16, 12]],
        phone: [['t', 4, 4, 14, 3], ['b', 4, 10, 30, 13, 3], ['a', 4, 25, 30, 20, 3], ['d', 10, 31, 18, 8], ['g', 4, 47, 14, 10, 2], ['p', 20, 47, 14, 10, 2], ['o', 4, 59, 30, 5, 2], ['b', 0, 67, 38, 9, 0]]
    },
    arena: {
        computer: [['b', 0, 0, 120, 9, 0], ['a', 0, 9, 120, 2, 0], ['t', 5, 3, 18, 3], ['t', 70, 3, 45, 3], ['b', 5, 14, 110, 7, 0], ['b', 5, 23, 110, 28, 0], ['a', 5, 23, 110, 2, 0], ['d', 26, 28, 68, 19], ['b', 5, 54, 25, 18, 0], ['b', 32, 54, 25, 18, 0], ['b', 59, 54, 30, 18, 0], ['b', 91, 54, 24, 18, 0], ['n', 95, 56, 16, 14]],
        phone: [['t', 4, 3, 14, 3], ['a', 0, 8, 38, 1, 0], ['b', 3, 11, 32, 25, 0], ['a', 3, 11, 32, 2, 0], ['d', 7, 18, 24, 11], ['b', 3, 38, 32, 5, 0], ['b', 3, 45, 32, 20, 0], ['n', 11, 50, 16, 12], ['b', 0, 68, 38, 8, 0]]
    }
};

extendClass(SettingsManager, class {
    applyLayout() {
        const layout = LAYOUTS[this.settings.layout] ? this.settings.layout : 'classic';
        const body = document.body;
        if (body.dataset.layout !== layout) {
            // Everything takes its new place at once, nothing flies across the screen
            body.classList.add('layout-switching');
            body.dataset.layout = layout;
            void body.offsetWidth;
            body.classList.remove('layout-switching');
        }
        document.querySelectorAll('.layout-card').forEach(card => {
            card.classList.toggle('active', card.dataset.layoutId === layout);
            card.setAttribute('aria-pressed', card.dataset.layoutId === layout);
        });
    }

    initLayoutUI() {
        const box = document.getElementById('layoutOptions');
        box.innerHTML = Object.keys(LAYOUTS).map(id => {
            const key = 'layout' + id[0].toUpperCase() + id.slice(1);
            return `<button class="layout-card" type="button" data-layout-id="${id}">
                <span class="layout-preview" aria-hidden="true">${this._layoutPicture(LAYOUTS[id].computer, 120)}${this._layoutPicture(LAYOUTS[id].phone, 38)}</span>
                <span class="layout-name" data-tr="${key}">${escapeHtml(tr(key))}</span>
                <span class="layout-desc" data-tr="${key}Desc">${escapeHtml(tr(key + 'Desc'))}</span>
            </button>`;
        }).join('');

        box.addEventListener('click', (e) => {
            const card = e.target.closest('.layout-card');
            if (!card) return;
            this.settings.layout = card.dataset.layoutId;
            this.applyLayout();
            this.saveSettings();
            window.dispatchEvent(new CustomEvent('progressionevent', { detail: { type: 'layoutChanged' } }));
        });
        this.applyLayout();
    }

    _layoutPicture(parts, width) {
        const shapes = parts.map(([kind, x, y, w, h, r = 1.5]) => {
            if (kind !== 'n') return `<rect class="lp-${kind}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
            // A tiny net: four faces in a row, one above and one below
            const s = Math.min(w / 4, h / 3);
            const faces = [['w', 1, 0], ['o', 0, 1], ['g', 1, 1], ['r', 2, 1], ['b', 3, 1], ['y', 1, 2]];
            const left = x + (w - s * 4) / 2, top = y + (h - s * 3) / 2;
            return faces.map(([color, column, row]) =>
                `<rect class="lp-face-${color}" x="${left + column * s + 0.2}" y="${top + row * s + 0.2}" width="${s - 0.4}" height="${s - 0.4}"/>`).join('');
        }).join('');
        return `<svg viewBox="0 0 ${width} 76">${shapes}</svg>`;
    }
});
