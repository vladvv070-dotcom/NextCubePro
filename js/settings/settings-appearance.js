/* ============================================================
   Next Cube Pro -- colours, fonts, backgrounds, theme generator
   ============================================================ */

extendClass(SettingsManager, class {
    // ── Advanced Customization ────────────────────────────────────
    // Accent palette definition (18 colours)
    static get ACCENT_PALETTE() {
        return [
            { color: '#4a9eff', name: 'Blue' },
            { color: '#38bdf8', name: 'Sky' },
            { color: '#7b6fff', name: 'Violet' },
            { color: '#a855f7', name: 'Purple' },
            { color: '#ec4899', name: 'Pink' },
            { color: '#f43f5e', name: 'Rose' },
            { color: '#ef4444', name: 'Red' },
            { color: '#f97316', name: 'Orange' },
            { color: '#f59e0b', name: 'Amber' },
            { color: '#eab308', name: 'Yellow' },
            { color: '#84cc16', name: 'Lime' },
            { color: '#22c55e', name: 'Green' },
            { color: '#10b981', name: 'Emerald' },
            { color: '#14b8a6', name: 'Teal' },
            { color: '#06b6d4', name: 'Cyan' },
            { color: '#6366f1', name: 'Indigo' },
            { color: '#be123c', name: 'Crimson' },
            { color: '#94a3b8', name: 'Slate' },
        ];
    }

    static get DARK_BACKGROUNDS() {
        return [
            { id: 'none',             label: 'Default'    },
            { id: 'dark-neon',        label: 'Neon'       },
            { id: 'dark-graphite',    label: 'Graphite'   },
            { id: 'dark-deep-sea',    label: 'Deep Sea'   },
            { id: 'dark-magma',       label: 'Magma'      },
            { id: 'dark-crimson',     label: 'Crimson'    },
            { id: 'dark-amber-glow',  label: 'Amber'      },
            { id: 'dark-cobalt',      label: 'Cobalt'     },
            { id: 'dark-emerald-deep',label: 'Emerald'    },
            { id: 'dark-fuchsia',     label: 'Fuchsia'    },
            { id: 'dark-checkers',    label: 'Checkers'   },
            { id: 'dark-hologram',    label: 'Hologram'   },
            { id: 'dark-pitch',       label: 'Pitch'      },
            { id: 'dark-toxic',       label: 'Toxic'      },
            { id: 'dark-ultraviolet', label: 'UV'         },
            { id: 'dark-gan-logo',    label: 'GAN Logo'   },
        ];
    }

    static get LIGHT_BACKGROUNDS() {
        return [
            { id: 'none',              label: 'Default'    },
            { id: 'light-sky',         label: 'Sky'        },
            { id: 'light-cream',       label: 'Cream'      },
            { id: 'light-purple',      label: 'Purple'     },
            { id: 'light-cyan',        label: 'Cyan'       },
            { id: 'light-grey',        label: 'Slate'      },
            { id: 'light-tropical',    label: 'Tropical'   },
            { id: 'light-rose-l',      label: 'Rose'       },
            { id: 'light-tangerine',   label: 'Tangerine'  },
            { id: 'light-snow',        label: 'Snow'       },
            { id: 'light-mosaic',      label: 'Mosaic'     },
            { id: 'light-cotton-candy',label: 'Candy'      },
            { id: 'light-dandelion',   label: 'Dandelion'  },
            { id: 'light-opal',        label: 'Opal'       },
            { id: 'light-honeydew',    label: 'Honeydew'   },
            { id: 'light-gan-logo',    label: 'GAN Logo'   },
        ];
    }

    buildAccentPalette() {
        const palette = document.getElementById('accentPalette');
        if (!palette || palette.children.length > 0) return; // already built
        SettingsManager.ACCENT_PALETTE.forEach(({ color, name }) => {
            const swatch = document.createElement('div');
            swatch.className = 'accent-swatch';
            swatch.style.background = color;
            swatch.title = name;
            swatch.dataset.color = color;
            if (color === (this.settings.accentColor || '#4a9eff')) {
                swatch.classList.add('selected');
            }
            swatch.addEventListener('click', () => {
                this.settings.accentColor = color;
                document.querySelectorAll('.accent-swatch').forEach(s => s.classList.remove('selected'));
                swatch.classList.add('selected');
                this.applyCustomization();
                this.saveSettings();
            });
            palette.appendChild(swatch);
        });
    }

    _initThemeGenerator() {
        const input = document.getElementById('themeGenInput');
        const btn   = document.getElementById('themeGenBtn');
        const results = document.getElementById('themeGenResults');
        if (!input || !btn || !results) return;

        btn.addEventListener('click', () => {
            const query = input.value.trim();
            if (!query) return;
            const variants = this._generateThemeVariants(query);
            this._renderThemeVariants(variants, results);
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') btn.click();
        });
    }

    // Words (or their beginnings) in both languages: accent and backgrounds of each theme
    static THEME_COLOURS = [
        [/blue|син/, '#4a9eff', 'dark-cobalt dark-gan-logo dark-checkers', 'light-sky light-gan-logo light-mosaic'],
        [/cyan|голуб/, '#06b6d4', 'dark-neon dark-deep-sea dark-gan-logo', 'light-cyan light-sky light-tropical'],
        [/green|зел[её]н|салат/, '#4ade80', 'dark-emerald-deep dark-toxic dark-deep-sea', 'light-honeydew light-tropical light-snow'],
        [/\bred|красн|бордо/, '#f87171', 'dark-crimson dark-magma dark-fuchsia', 'light-rose-l light-tangerine light-cotton-candy'],
        [/orange|оранж|рыж/, '#fb923c', 'dark-magma dark-amber-glow dark-crimson', 'light-tangerine light-cream light-dandelion'],
        [/yellow|gold|ж[её]лт|золот/, '#fbbf24', 'dark-amber-glow dark-toxic dark-graphite', 'light-dandelion light-cream light-snow'],
        [/purple|violet|фиолет|сирен/, '#a78bfa', 'dark-ultraviolet dark-fuchsia dark-hologram', 'light-purple light-opal light-cotton-candy'],
        [/pink|розов/, '#f472b6', 'dark-fuchsia dark-crimson dark-hologram', 'light-cotton-candy light-rose-l light-opal'],
        [/teal|бирюз|мятн/, '#2dd4bf', 'dark-deep-sea dark-emerald-deep dark-neon', 'light-tropical light-cyan light-honeydew'],
        [/white|бел/, '#e8edf4', 'dark-graphite dark-pitch dark-checkers', 'light-snow light-mosaic light-grey'],
        [/black|ч[её]рн/, '#e8edf4', 'dark-pitch dark-graphite dark-checkers', 'light-grey light-snow light-mosaic'],
        [/gr[ae]y|сер(ый|ая|ое|ые|ого|ую)/, '#94a3b8', 'dark-graphite dark-checkers dark-pitch', 'light-grey light-snow light-mosaic']
    ];

    static THEME_STYLES = [
        [/minimal|clean|минимал|прост|чист/, 'default tech', 'dark-pitch dark-graphite none', 'light-snow none light-grey'],
        [/futur|neon|cyber|футур|неон|кибер/, 'orbitron tech', 'dark-neon dark-hologram dark-ultraviolet', 'light-cyan light-opal light-mosaic'],
        [/retro|ретро/, 'bebas rajdhani', 'dark-fuchsia dark-amber-glow dark-hologram', 'light-cream light-cotton-candy light-tangerine'],
        [/elegan|элеган|стильн/, 'playfair default', 'dark-graphite dark-pitch dark-ultraviolet', 'light-snow light-opal light-dandelion'],
        [/bold|bright|ярк|смел/, 'bebas rajdhani', 'dark-hologram dark-magma dark-toxic', 'light-cyan light-cream light-cotton-candy'],
        [/matrix|матриц|хакер/, 'mono tech', 'dark-toxic dark-emerald-deep dark-pitch', 'light-honeydew light-mosaic light-grey'],
        [/space|cosm|космо|косми|галакт/, 'orbitron tech', 'dark-ultraviolet dark-pitch dark-hologram', 'light-opal light-purple light-grey'],
        [/natur|forest|природ|лес/, 'rounded default', 'dark-emerald-deep dark-toxic dark-deep-sea', 'light-honeydew light-tropical light-dandelion'],
        [/ocean|sea|океан|мор(е|ск)/, 'default rounded', 'dark-deep-sea dark-cobalt dark-neon', 'light-tropical light-sky light-cyan'],
        [/warm|fire|т[её]пл|огн|огон/, 'rounded default', 'dark-magma dark-amber-glow dark-crimson', 'light-tangerine light-cream light-rose-l'],
        [/cold|\bice|холод|л[её]д|ледян/, 'tech default', 'dark-cobalt dark-gan-logo dark-deep-sea', 'light-sky light-cyan light-snow'],
        [/gradient|aurora|градиент|сияни/, 'default orbitron', 'dark-hologram dark-neon dark-ultraviolet', 'light-opal light-cotton-candy light-purple'],
        [/pattern|узор|клет/, 'default tech', 'dark-checkers dark-gan-logo dark-neon', 'light-mosaic light-gan-logo light-snow'],
        [/mono|code|моно|код/, 'mono', 'dark-graphite dark-pitch dark-checkers', 'light-snow light-grey light-mosaic'],
        [/\bgan\b|ган/, 'tech orbitron', 'dark-gan-logo dark-neon dark-cobalt', 'light-gan-logo light-sky light-cyan'],
        [/dark|т[её]мн/, 'default tech', 'dark-pitch dark-graphite dark-checkers', 'light-grey light-gan-logo light-purple'],
        [/light|светл/, 'default rounded', 'none dark-hologram dark-cobalt', 'light-snow none light-sky']
    ];

    // Three options: the colour decides the background, the style decides the font
    _generateThemeVariants(query) {
        const words = query.toLowerCase(), dark = this.settings.darkTheme;
        const colour = SettingsManager.THEME_COLOURS.find(([word]) => word.test(words));
        const style = SettingsManager.THEME_STYLES.find(([word]) => word.test(words));
        const backgrounds = (colour || style)?.[dark ? 2 : 3].split(' ')
            || this._someOf(dark ? SettingsManager.DARK_BACKGROUNDS : SettingsManager.LIGHT_BACKGROUNDS).map(({ id }) => id);
        const fonts = (style?.[1] || 'default tech rounded').split(' ');
        const accents = colour ? [colour[1]] : this._someOf(SettingsManager.ACCENT_PALETTE).map(({ color }) => color);
        return backgrounds.map((bg, i) => ({ bg, font: fonts[i % fonts.length], accent: accents[i % accents.length] }));
    }

    // Three different ones by chance
    _someOf(list) {
        const rest = [...list];
        return Array.from({ length: 3 }, () => rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
    }

    _renderThemeVariants(variants, container) {
        container.innerHTML = '';
        const fontLabels = { default:'Default', mono:'Mono', rounded:'Rounded', tech:'Tech', orbitron:'Futuristic', bebas:'Bold', playfair:'Elegant', rajdhani:'Timer' };
        const fontPreviews = {
            default:  { family:"'Anybody',sans-serif",        size:'1.1rem' },
            mono:     { family:"'JetBrains Mono',monospace",   size:'0.95rem' },
            rounded:  { family:"'Nunito',sans-serif",          size:'1.1rem' },
            tech:     { family:"'Space Grotesk',sans-serif",   size:'1.05rem' },
            orbitron: { family:"'Orbitron',sans-serif",        size:'0.82rem' },
            bebas:    { family:"'Bebas Neue',sans-serif",      size:'1.4rem', spacing:'0.06em' },
            playfair: { family:"'Playfair Display',serif",     size:'1.05rem' },
            rajdhani: { family:"'Rajdhani',sans-serif",        size:'1.15rem', spacing:'0.05em' },
        };

        variants.forEach((v) => {
            const fp = fontPreviews[v.font] || fontPreviews.default;
            const card = document.createElement('div');
            card.className = 'theme-gen-card';

            const bgStyle = this._bgPreview(v.bg) || `background: ${this.settings.darkTheme ? '#141928' : '#f3f8fc'};`;
            const { label } = [...SettingsManager.DARK_BACKGROUNDS, ...SettingsManager.LIGHT_BACKGROUNDS].find(({ id }) => id === v.bg);

            card.innerHTML = `
                <div class="theme-gen-preview" style="${bgStyle} border: 2px solid ${v.accent}55;">
                    <div class="theme-gen-timer" style="font-family:${fp.family};font-size:${fp.size};letter-spacing:${fp.spacing||'normal'};color:${v.accent};">12.34</div>
                </div>
                <div class="theme-gen-info">
                    <span class="theme-gen-tag">${v.bg === 'none' ? tr('fontDefault') : label}</span>
                    <span class="theme-gen-tag">${fontLabels[v.font]||v.font}</span>
                    <span class="theme-gen-swatch" style="background:${v.accent};" title="${v.accent}"></span>
                </div>
                <button class="theme-gen-apply" style="border-color:${v.accent}44;color:${v.accent};">${tr('themeApply')}</button>
            `;

            card.querySelector('.theme-gen-apply').addEventListener('click', () => {
                this.settings.customBg   = v.bg;
                this.settings.customFont = v.font;
                this.settings.accentColor = v.accent;
                this.applyCustomization();
                this.saveSettings();
                this.buildBgOptions();
                card.querySelector('.theme-gen-preview').style.outline = `2px solid ${v.accent}`;
                setTimeout(() => { card.querySelector('.theme-gen-preview').style.outline = ''; }, 900);
            });

            container.appendChild(card);
        });
    }

    // The page in small: its colours, but inside the button
    _bgPreview(id) {
        const look = window.BACKGROUNDS_DATA?.[id];
        return look ? look.btn || look.main.replace('background-attachment: fixed;', '') : '';
    }

    buildBgOptions() {
        const container = DOM('bgOptions');
        if (!container) return;
        container.innerHTML = '';

        const isDark = this.settings.darkTheme;
        const list = isDark
            ? SettingsManager.DARK_BACKGROUNDS
            : SettingsManager.LIGHT_BACKGROUNDS;

        // If current customBg belongs to the wrong theme set, reset to 'none'
        const validIds = list.map(b => b.id);
        if (!validIds.includes(this.settings.customBg)) {
            this.settings.customBg = 'none';
            if (document.body.dataset.bg) delete document.body.dataset.bg;
        }

        list.forEach(({ id, label }) => {
            const btn = document.createElement('button');
            btn.className = 'bg-btn';
            btn.dataset.bg = id;
            if (id === (this.settings.customBg || 'none')) btn.classList.add('active');
            btn.innerHTML = `<span class="bg-btn-label">${id === 'none' ? tr('fontDefault') : label}</span>`;

            btn.style.cssText = this._bgPreview(id); // 'none' is drawn by customization.css for either theme

            btn.addEventListener('click', () => {
                this.settings.customBg = id;
                this.applyCustomization();
                this.saveSettings();
                container.querySelectorAll('.bg-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
            container.appendChild(btn);
        });
    }

    applyCustomization() {
        const { accentColor, customFont, customBg } = this.settings;
        const hasCustom = accentColor || customFont !== 'default' || customBg !== 'none';

        if (hasCustom) {
            document.body.classList.add('custom-active');
        } else {
            document.body.classList.remove('custom-active');
        }

        // Accent
        const accent = accentColor || '#4a9eff';
        document.documentElement.style.setProperty('--custom-accent', accent);

        // Font
        document.body.dataset.font = customFont || 'default';

        // Background
        const bg = customBg || 'none';
        if (bg === 'none') {
            delete document.body.dataset.bg;
            const styleEl = document.getElementById('dynamic-bg-style');
            if (styleEl) styleEl.remove();
        } else {
            document.body.dataset.bg = bg;
            this._injectDynamicBackground(bg);
        }

        // The chart is painted in the colours of the theme
        if (window.timer?.solves) window.timer.drawChart();

        // Sync UI controls
        this._syncCustomUI();
    }

    _injectDynamicBackground(bgId) {
        if (!window.BACKGROUNDS_DATA || !window.BACKGROUNDS_DATA[bgId]) return;

        let styleEl = document.getElementById('dynamic-bg-style');
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'dynamic-bg-style';
            document.head.appendChild(styleEl);
        }

        const data = window.BACKGROUNDS_DATA[bgId];
        let css = '';
        const prefix = document.body.classList.contains('light-theme') ? 'body.light-theme' : 'body';

        css += `${prefix}[data-bg="${bgId}"] { --bg-tint: ${data.tint}; ${data.main} }\n`;
        if (data.before) css += `${prefix}[data-bg="${bgId}"]::before { ${data.before} }\n`;
        if (data.after) css += `${prefix}[data-bg="${bgId}"]::after { ${data.after} }\n`;
        if (data.custom) {
            const scope = `${prefix}[data-bg="${bgId}"]`;
            const scopedCustom = data.custom.replace(
                /(^|})(\s*(?:\/\*[\s\S]*?\*\/\s*)*)([^@{}][^{]*)\{/g,
                (match, boundary, comments, selectors) => {
                    const scopedSelectors = selectors
                        .split(',')
                        .map(selector => `${scope} ${selector.trim()}`)
                        .join(',\n');
                    return `${boundary}${comments}${scopedSelectors} {`;
                }
            );
            css += scopedCustom + '\n';
        }

        styleEl.textContent = css;
    }

    _syncCustomUI() {
        // Accent swatches
        const accent = this.settings.accentColor || '#4a9eff';
        document.querySelectorAll('.accent-swatch').forEach(s => {
            s.classList.toggle('selected', s.dataset.color === accent);
        });
        // Font buttons
        document.querySelectorAll('.font-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.font === (this.settings.customFont || 'default'));
        });
        // Bg buttons — only inside #bgOptions (dynamic container)
        const bgContainer = DOM('bgOptions');
        if (bgContainer) {
            bgContainer.querySelectorAll('.bg-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.bg === (this.settings.customBg || 'none'));
            });
        }
    }

    resetCustomization() {
        this.settings.accentColor = null;
        this.settings.customFont = 'default';
        this.settings.customBg = 'none';
        this.applyCustomization();
        this.saveSettings();
    }
});
