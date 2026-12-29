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
            { id: 'dark-gradient',    label: 'Gradient'   },
            { id: 'dark-pattern',     label: 'Dots'       },
            { id: 'dark-minimal',     label: 'Minimal'    },
            { id: 'dark-red',         label: 'Red Glow'   },
            { id: 'dark-violet',      label: 'Violet'     },
            { id: 'dark-neon',        label: 'Neon'       },
            { id: 'dark-graphite',    label: 'Graphite'   },
            // ── 100 new dark backgrounds ──
            { id: 'dark-aurora',      label: 'Aurora'     },
            { id: 'dark-nebula',      label: 'Nebula'     },
            { id: 'dark-cosmos',      label: 'Cosmos'     },
            { id: 'dark-midnight',    label: 'Midnight'   },
            { id: 'dark-deep-sea',    label: 'Deep Sea'   },
            { id: 'dark-eclipse',     label: 'Eclipse'    },
            { id: 'dark-void',        label: 'Void'       },
            { id: 'dark-abyss',       label: 'Abyss'      },
            { id: 'dark-starfield',   label: 'Starfield'  },
            { id: 'dark-galaxy',      label: 'Galaxy'     },
            { id: 'dark-ember',       label: 'Ember'      },
            { id: 'dark-lava',        label: 'Lava'       },
            { id: 'dark-magma',       label: 'Magma'      },
            { id: 'dark-copper',      label: 'Copper'     },
            { id: 'dark-rust',        label: 'Rust'       },
            { id: 'dark-infrared',    label: 'Infrared'   },
            { id: 'dark-sunset',      label: 'Sunset'     },
            { id: 'dark-crimson',     label: 'Crimson'    },
            { id: 'dark-amber-glow',  label: 'Amber'      },
            { id: 'dark-volcano',     label: 'Volcano'    },
            { id: 'dark-arctic',      label: 'Arctic'     },
            { id: 'dark-ice',         label: 'Ice'        },
            { id: 'dark-teal-depths', label: 'Teal'       },
            { id: 'dark-ocean',       label: 'Ocean'      },
            { id: 'dark-aqua',        label: 'Aqua'       },
            { id: 'dark-sapphire',    label: 'Sapphire'   },
            { id: 'dark-cobalt',      label: 'Cobalt'     },
            { id: 'dark-steel',       label: 'Steel'      },
            { id: 'dark-slate-glow',  label: 'Slate'      },
            { id: 'dark-frost',       label: 'Frost'      },
            { id: 'dark-forest',      label: 'Forest'     },
            { id: 'dark-matrix',      label: 'Matrix'     },
            { id: 'dark-jungle',      label: 'Jungle'     },
            { id: 'dark-emerald-deep',label: 'Emerald'    },
            { id: 'dark-lime-glow',   label: 'Lime'       },
            { id: 'dark-mint',        label: 'Mint'       },
            { id: 'dark-hunter',      label: 'Hunter'     },
            { id: 'dark-cypress',     label: 'Cypress'    },
            { id: 'dark-seaweed',     label: 'Seaweed'    },
            { id: 'dark-bio',         label: 'Bio'        },
            { id: 'dark-amethyst',    label: 'Amethyst'   },
            { id: 'dark-orchid',      label: 'Orchid'     },
            { id: 'dark-rose-dark',   label: 'Rose'       },
            { id: 'dark-fuchsia',     label: 'Fuchsia'    },
            { id: 'dark-plum',        label: 'Plum'       },
            { id: 'dark-magenta',     label: 'Magenta'    },
            { id: 'dark-mulberry',    label: 'Mulberry'   },
            { id: 'dark-lavender',    label: 'Lavender'   },
            { id: 'dark-indigo-deep', label: 'Indigo'     },
            { id: 'dark-grape',       label: 'Grape'      },
            { id: 'dark-grid',        label: 'Grid'       },
            { id: 'dark-hex',         label: 'Hex'        },
            { id: 'dark-cross',       label: 'Cross'      },
            { id: 'dark-lines',       label: 'Lines'      },
            { id: 'dark-diamonds',    label: 'Diamonds'   },
            { id: 'dark-weave',       label: 'Weave'      },
            { id: 'dark-circuit',     label: 'Circuit'    },
            { id: 'dark-mesh',        label: 'Mesh'       },
            { id: 'dark-stripes',     label: 'Stripes'    },
            { id: 'dark-checkers',    label: 'Checkers'   },
            { id: 'dark-aurora-2',    label: 'Aurora II'  },
            { id: 'dark-prism',       label: 'Prism'      },
            { id: 'dark-oil',         label: 'Oil Slick'  },
            { id: 'dark-northern',    label: 'Northern'   },
            { id: 'dark-borealis',    label: 'Borealis'   },
            { id: 'dark-aurora-3',    label: 'Aurora III' },
            { id: 'dark-spectrum',    label: 'Spectrum'   },
            { id: 'dark-electric',    label: 'Electric'   },
            { id: 'dark-hologram',    label: 'Hologram'   },
            { id: 'dark-plasma',      label: 'Plasma'     },
            { id: 'dark-charcoal',    label: 'Charcoal'   },
            { id: 'dark-obsidian',    label: 'Obsidian'   },
            { id: 'dark-jet',         label: 'Jet'        },
            { id: 'dark-onyx',        label: 'Onyx'       },
            { id: 'dark-pitch',       label: 'Pitch'      },
            { id: 'dark-ink',         label: 'Ink'        },
            { id: 'dark-dim',         label: 'Dim'        },
            { id: 'dark-shade',       label: 'Shade'      },
            { id: 'dark-shadow',      label: 'Shadow'     },
            { id: 'dark-dusk',        label: 'Dusk'       },
            { id: 'dark-cyberpunk',   label: 'Cyberpunk'  },
            { id: 'dark-retrowave',   label: 'Retrowave'  },
            { id: 'dark-vaporwave',   label: 'Vaporwave'  },
            { id: 'dark-synthwave',   label: 'Synthwave'  },
            { id: 'dark-outrun',      label: 'Outrun'     },
            { id: 'dark-glitch',      label: 'Glitch'     },
            { id: 'dark-stealth',     label: 'Stealth'    },
            { id: 'dark-carbon',      label: 'Carbon'     },
            { id: 'dark-tungsten',    label: 'Tungsten'   },
            { id: 'dark-midnight-2',  label: 'Midnight II'},
            { id: 'dark-titan',       label: 'Titan'      },
            { id: 'dark-matrix-2',    label: 'Matrix II'  },
            { id: 'dark-deep-blue',   label: 'Deep Blue'  },
            { id: 'dark-midnight-rose',label:'Night Rose' },
            { id: 'dark-toxic',       label: 'Toxic'      },
            { id: 'dark-ultraviolet', label: 'UV'         },
            { id: 'dark-phosphor',    label: 'Phosphor'   },
            { id: 'dark-solar',       label: 'Solar'      },
            { id: 'dark-moonlight',   label: 'Moonlight'  },
            { id: 'dark-gan-cube',    label: 'GAN Cube'   },
            { id: 'dark-gan-logo',    label: 'GAN Logo'   },
        ];
    }

    static get LIGHT_BACKGROUNDS() {
        return [
            { id: 'none',              label: 'Default'    },
            { id: 'light-blue',        label: 'Blue'       },
            { id: 'light-silver',      label: 'Ivory'      },
            { id: 'light-sky',         label: 'Sky'        },
            { id: 'light-glass',       label: 'Glass'      },
            { id: 'light-cream',       label: 'Cream'      },
            { id: 'light-purple',      label: 'Purple'     },
            { id: 'light-cyan',        label: 'Cyan'       },
            { id: 'light-grey',        label: 'Slate'      },
            // ── 100 new light backgrounds ──
            { id: 'light-azure',       label: 'Azure'      },
            { id: 'light-cobalt-l',    label: 'Cobalt'     },
            { id: 'light-navy-l',      label: 'Navy'       },
            { id: 'light-periwinkle',  label: 'Periwinkle' },
            { id: 'light-denim',       label: 'Denim'      },
            { id: 'light-cornflower',  label: 'Cornflower' },
            { id: 'light-iceblue',     label: 'Ice Blue'   },
            { id: 'light-powder',      label: 'Powder'     },
            { id: 'light-steel-l',     label: 'Steel'      },
            { id: 'light-horizon',     label: 'Horizon'    },
            { id: 'light-sage',        label: 'Sage'       },
            { id: 'light-mint-l',      label: 'Mint'       },
            { id: 'light-spring',      label: 'Spring'     },
            { id: 'light-fern',        label: 'Fern'       },
            { id: 'light-meadow',      label: 'Meadow'     },
            { id: 'light-jade',        label: 'Jade'       },
            { id: 'light-pistachio',   label: 'Pistachio'  },
            { id: 'light-eucalyptus',  label: 'Eucalyptus' },
            { id: 'light-celery',      label: 'Celery'     },
            { id: 'light-tropical',    label: 'Tropical'   },
            { id: 'light-lilac',       label: 'Lilac'      },
            { id: 'light-lavender-l',  label: 'Lavender'   },
            { id: 'light-violet-l',    label: 'Violet'     },
            { id: 'light-mauve',       label: 'Mauve'      },
            { id: 'light-blush',       label: 'Blush'      },
            { id: 'light-rose-l',      label: 'Rose'       },
            { id: 'light-orchid-l',    label: 'Orchid'     },
            { id: 'light-wisteria',    label: 'Wisteria'   },
            { id: 'light-amethyst-l',  label: 'Amethyst'   },
            { id: 'light-plum-l',      label: 'Plum'       },
            { id: 'light-peach',       label: 'Peach'      },
            { id: 'light-apricot',     label: 'Apricot'    },
            { id: 'light-cantaloupe',  label: 'Cantaloupe' },
            { id: 'light-honey',       label: 'Honey'      },
            { id: 'light-butter',      label: 'Butter'     },
            { id: 'light-lemon',       label: 'Lemon'      },
            { id: 'light-sunshine',    label: 'Sunshine'   },
            { id: 'light-tangerine',   label: 'Tangerine'  },
            { id: 'light-melon',       label: 'Melon'      },
            { id: 'light-sorbet',      label: 'Sorbet'     },
            { id: 'light-snow',        label: 'Snow'       },
            { id: 'light-paper',       label: 'Paper'      },
            { id: 'light-cotton',      label: 'Cotton'     },
            { id: 'light-chalk',       label: 'Chalk'      },
            { id: 'light-pearl',       label: 'Pearl'      },
            { id: 'light-linen',       label: 'Linen'      },
            { id: 'light-parchment',   label: 'Parchment'  },
            { id: 'light-alabaster',   label: 'Alabaster'  },
            { id: 'light-ghost',       label: 'Ghost'      },
            { id: 'light-mist',        label: 'Mist'       },
            { id: 'light-grid',        label: 'Grid'       },
            { id: 'light-dots',        label: 'Dots'       },
            { id: 'light-lines-l',     label: 'Lines'      },
            { id: 'light-diamonds-l',  label: 'Diamonds'   },
            { id: 'light-cross-l',     label: 'Cross'      },
            { id: 'light-weave-l',     label: 'Weave'      },
            { id: 'light-hex-l',       label: 'Hex'        },
            { id: 'light-stripes-l',   label: 'Stripes'    },
            { id: 'light-mesh-l',      label: 'Mesh'       },
            { id: 'light-mosaic',      label: 'Mosaic'     },
            { id: 'light-aqua-l',      label: 'Aqua'       },
            { id: 'light-seafoam',     label: 'Seafoam'    },
            { id: 'light-turquoise',   label: 'Turquoise'  },
            { id: 'light-teal-l',      label: 'Teal'       },
            { id: 'light-glacier',     label: 'Glacier'    },
            { id: 'light-lake',        label: 'Lake'       },
            { id: 'light-pool',        label: 'Pool'       },
            { id: 'light-breeze',      label: 'Breeze'     },
            { id: 'light-crystal',     label: 'Crystal'    },
            { id: 'light-riviera',     label: 'Riviera'    },
            { id: 'light-sunrise',     label: 'Sunrise'    },
            { id: 'light-rainbow',     label: 'Rainbow'    },
            { id: 'light-cotton-candy',label: 'Candy'      },
            { id: 'light-sherbet',     label: 'Sherbet'    },
            { id: 'light-bubblegum',   label: 'Bubblegum'  },
            { id: 'light-frosted',     label: 'Frosted'    },
            { id: 'light-nordic',      label: 'Nordic'     },
            { id: 'light-forest-l',    label: 'Forest'     },
            { id: 'light-desert',      label: 'Desert'     },
            { id: 'light-blossom',     label: 'Blossom'    },
            { id: 'light-seafloor',    label: 'Seafloor'   },
            { id: 'light-sandstone',   label: 'Sandstone'  },
            { id: 'light-dusk-l',      label: 'Dusk'       },
            { id: 'light-bloom',       label: 'Bloom'      },
            { id: 'light-willow',      label: 'Willow'     },
            { id: 'light-dandelion',   label: 'Dandelion'  },
            { id: 'light-morning',     label: 'Morning'    },
            { id: 'light-twilight',    label: 'Twilight'   },
            { id: 'light-dawn',        label: 'Dawn'       },
            { id: 'light-cloud',       label: 'Cloud'      },
            { id: 'light-aurora-l',    label: 'Aurora'     },
            { id: 'light-opal',        label: 'Opal'       },
            { id: 'light-vanilla',     label: 'Vanilla'    },
            { id: 'light-spa',         label: 'Spa'        },
            { id: 'light-zen',         label: 'Zen'        },
            { id: 'light-petal',       label: 'Petal'      },
            { id: 'light-honeydew',    label: 'Honeydew'   },
            { id: 'light-champagne',   label: 'Champagne'  },
            { id: 'light-porcelain',   label: 'Porcelain'  },
            { id: 'light-gan-cube',    label: 'GAN Cube'   },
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

    _parseThemeQuery(query) {
        const q = query.toLowerCase();

        const colorMap = {
            blue:    { accent: '#4a9eff', bgs: ['dark-deep-blue','dark-cobalt','dark-ocean','dark-sapphire','light-azure','light-cobalt-l','light-navy-l'] },
            cyan:    { accent: '#06b6d4', bgs: ['dark-teal-depths','dark-aqua','dark-arctic','dark-ice','light-teal-l','light-aqua-l','light-crystal'] },
            green:   { accent: '#4ade80', bgs: ['dark-forest','dark-matrix','dark-emerald-deep','dark-jungle','light-sage','light-mint-l','light-jade'] },
            red:     { accent: '#f87171', bgs: ['dark-lava','dark-crimson','dark-volcano','dark-rust','light-rose-l','light-bloom','light-blossom'] },
            orange:  { accent: '#fb923c', bgs: ['dark-ember','dark-magma','dark-copper','dark-sunset','light-peach','light-apricot','light-tangerine'] },
            yellow:  { accent: '#fbbf24', bgs: ['dark-amber-glow','dark-solar','dark-titan','light-honey','light-butter','light-sunshine','light-dandelion'] },
            purple:  { accent: '#a78bfa', bgs: ['dark-amethyst','dark-grape','dark-indigo-deep','dark-lavender','light-lilac','light-lavender-l','light-amethyst-l'] },
            pink:    { accent: '#f472b6', bgs: ['dark-rose-dark','dark-orchid','dark-fuchsia','dark-magenta','light-blush','light-rose-l','light-cotton-candy'] },
            white:   { accent: '#e8edf4', bgs: ['dark-charcoal','dark-obsidian','dark-carbon','light-snow','light-paper','light-chalk','light-alabaster'] },
            black:   { accent: '#e8edf4', bgs: ['dark-void','dark-pitch','dark-jet','dark-obsidian','dark-abyss'] },
            teal:    { accent: '#2dd4bf', bgs: ['dark-teal-depths','dark-deep-sea','dark-seaweed','light-seafoam','light-turquoise','light-teal-l'] },
            violet:  { accent: '#8b5cf6', bgs: ['dark-ultraviolet','dark-nebula','dark-plum','dark-eclipse','light-violet-l','light-wisteria','light-plum-l'] },
        };

        const styleMap = {
            minimal:     { fonts: ['default','tech'],      bgs: ['dark-minimal','dark-dim','dark-shade','light-zen','light-paper','light-mist'] },
            minimalist:  { fonts: ['default','tech'],      bgs: ['dark-minimal','dark-dim','dark-shade','light-zen','light-paper','light-mist'] },
            futuristic:  { fonts: ['orbitron','tech'],     bgs: ['dark-electric','dark-cyberpunk','dark-hologram','dark-circuit','dark-neon'] },
            retro:       { fonts: ['bebas','rajdhani'],    bgs: ['dark-retrowave','dark-synthwave','dark-vaporwave','dark-outrun'] },
            elegant:     { fonts: ['playfair','default'],  bgs: ['dark-moonlight','dark-obsidian','light-pearl','light-champagne','light-porcelain'] },
            bold:        { fonts: ['bebas','rajdhani'],    bgs: ['dark-gradient','dark-plasma','dark-electric'] },
            neon:        { fonts: ['orbitron','tech'],     bgs: ['dark-neon','dark-electric','dark-glitch','dark-cyberpunk','dark-plasma'] },
            dark:        { fonts: [],                      bgs: ['dark-void','dark-abyss','dark-obsidian','dark-jet','dark-pitch'] },
            light:       { fonts: [],                      bgs: ['light-snow','light-cotton','light-pearl','light-mist','light-cloud'] },
            cosmic:      { fonts: ['orbitron','tech'],     bgs: ['dark-galaxy','dark-nebula','dark-cosmos','dark-starfield','dark-aurora'] },
            nature:      { fonts: ['rounded','default'],   bgs: ['dark-forest','dark-jungle','dark-emerald-deep','light-sage','light-meadow','light-fern'] },
            warm:        { fonts: ['rounded','default'],   bgs: ['dark-ember','dark-sunset','dark-copper','light-peach','light-honey','light-sunrise'] },
            cold:        { fonts: ['tech','default'],      bgs: ['dark-arctic','dark-ice','dark-frost','light-glacier','light-breeze','light-cloud'] },
            gradient:    { fonts: [],                      bgs: ['dark-gradient','dark-aurora','dark-borealis','dark-prism','light-rainbow','light-aurora-l'] },
            mono:        { fonts: ['mono'],                bgs: ['dark-graphite','dark-carbon','dark-charcoal','light-chalk','light-zen'] },
            clean:       { fonts: ['default','tech'],      bgs: ['dark-minimal','dark-slate-glow','light-snow','light-mist','light-cotton'] },
            matrix:      { fonts: ['mono','tech'],         bgs: ['dark-matrix','dark-matrix-2','dark-bio','dark-circuit'] },
            ocean:       { fonts: ['default','rounded'],   bgs: ['dark-ocean','dark-deep-sea','dark-aqua','light-lake','light-pool','light-riviera'] },
            space:       { fonts: ['orbitron','tech'],     bgs: ['dark-cosmos','dark-galaxy','dark-nebula','dark-void','dark-starfield'] },
            aurora:      { fonts: ['default','orbitron'],  bgs: ['dark-aurora','dark-aurora-2','dark-aurora-3','dark-borealis','dark-northern'] },
            pattern:     { fonts: [],                      bgs: ['dark-grid','dark-circuit','dark-mesh','dark-hex','light-grid','light-dots','light-hex-l'] },
        };

        let colorData = null, styleData = null;
        const isDark = this.settings.darkTheme;

        for (const [key, val] of Object.entries(colorMap)) {
            if (q.includes(key)) { colorData = val; break; }
        }
        for (const [key, val] of Object.entries(styleMap)) {
            if (q.includes(key)) { styleData = val; break; }
        }

        let bgCandidates = [];
        if (colorData) bgCandidates.push(...colorData.bgs);
        if (styleData) bgCandidates.push(...styleData.bgs);

        if (isDark) {
            bgCandidates = bgCandidates.filter(b => !b.startsWith('light-'));
            if (!bgCandidates.length) bgCandidates = ['dark-gradient','dark-minimal','dark-electric','dark-aurora','dark-ocean'];
        } else {
            bgCandidates = bgCandidates.filter(b => b.startsWith('light-') || b === 'none');
            if (!bgCandidates.length) bgCandidates = ['light-azure','light-sage','light-mist','light-frosted','light-pearl'];
        }

        bgCandidates = [...new Set(bgCandidates)];
        let fontCandidates = styleData?.fonts || [];
        if (!fontCandidates.length) fontCandidates = ['default','tech','rounded','mono','orbitron'];
        const accent = colorData?.accent || null;

        return { bgCandidates, fontCandidates, accent, isDark };
    }

    _generateThemeVariants(query) {
        const { bgCandidates, fontCandidates, accent, isDark } = this._parseThemeQuery(query);
        const allAccents = ['#4a9eff','#4ade80','#f87171','#fbbf24','#fb923c','#a78bfa','#f472b6','#06b6d4','#2dd4bf','#e8edf4'];
        const variants = [];
        const usedBgs = new Set();

        for (let i = 0; i < 3; i++) {
            const remaining = bgCandidates.filter(b => !usedBgs.has(b));
            const bg = remaining.length
                ? remaining[Math.floor(i * remaining.length / 3)] || remaining[0]
                : bgCandidates[i % bgCandidates.length] || 'none';
            usedBgs.add(bg);
            const font = fontCandidates[i % fontCandidates.length] || 'default';
            const ac = accent || allAccents[i % allAccents.length];
            variants.push({ bg, font, accent: ac, isDark });
        }
        return variants;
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

            const bgStyle = this._getPreviewBgStyle(v.bg);

            card.innerHTML = `
                <div class="theme-gen-preview" style="${bgStyle} border: 2px solid ${v.accent}55;">
                    <div class="theme-gen-timer" style="font-family:${fp.family};font-size:${fp.size};letter-spacing:${fp.spacing||'normal'};color:${v.accent};">12.34</div>
                </div>
                <div class="theme-gen-info">
                    <span class="theme-gen-tag">${v.bg.replace(/^(dark|light)-/,'').replace(/-/g,' ')}</span>
                    <span class="theme-gen-tag">${fontLabels[v.font]||v.font}</span>
                    <span class="theme-gen-swatch" style="background:${v.accent};" title="${v.accent}"></span>
                </div>
                <button class="theme-gen-apply" style="border-color:${v.accent}44;color:${v.accent};">Apply</button>
            `;

            card.querySelector('.theme-gen-apply').addEventListener('click', () => {
                this.settings.customBg   = v.bg;
                this.settings.fontFamily  = v.font;
                this.settings.accentColor = v.accent;
                this.applyCustomization();
                this.saveSettings();
                this.buildBgOptions();
                document.querySelectorAll('.font-btn').forEach(b => b.classList.toggle('active', b.dataset.font === v.font));
                document.querySelectorAll('.color-swatch').forEach(b => b.classList.toggle('active', b.dataset.color === v.accent));
                card.querySelector('.theme-gen-preview').style.outline = `2px solid ${v.accent}`;
                setTimeout(() => { card.querySelector('.theme-gen-preview').style.outline = ''; }, 900);
            });

            container.appendChild(card);
        });
    }

    _getPreviewBgStyle(bgId) {
        const map = {
            'none':              'background:#111827;',
            'dark-gradient':     'background:linear-gradient(135deg,#0a0e1a,#1a1f35);',
            'dark-minimal':      'background:#0d1117;',
            'dark-neon':         'background:linear-gradient(135deg,#0a0e1a,#1a1f35);',
            'dark-graphite':     'background:#1a1a2e;',
            'dark-electric':     'background:radial-gradient(ellipse at 30% 30%,#080020,#020810);',
            'dark-aurora':       'background:radial-gradient(ellipse at 20% 20%,#0a2a1a,#030d1a);',
            'dark-aurora-2':     'background:radial-gradient(ellipse at 20% 20%,#001a18,#020c0e);',
            'dark-aurora-3':     'background:radial-gradient(ellipse at 20% 30%,#001414,#000a0a);',
            'dark-nebula':       'background:radial-gradient(ellipse at 30% 30%,#1a0030,#050010);',
            'dark-galaxy':       'background:radial-gradient(ellipse at 30% 30%,#180028,#04000e);',
            'dark-cosmos':       'background:linear-gradient(135deg,#000008,#040418);',
            'dark-void':         'background:radial-gradient(ellipse at 50% 0%,#0a0820,#000000);',
            'dark-abyss':        'background:linear-gradient(135deg,#020408,#010206);',
            'dark-ocean':        'background:radial-gradient(ellipse at 20% 30%,#001428,#000814);',
            'dark-deep-sea':     'background:radial-gradient(ellipse at 40% 40%,#001828,#000c18);',
            'dark-aqua':         'background:radial-gradient(ellipse at 30% 30%,#001a24,#000c12);',
            'dark-arctic':       'background:radial-gradient(ellipse at 30% 30%,#002030,#001018);',
            'dark-ice':          'background:radial-gradient(ellipse at 30% 30%,#001828,#00080e);',
            'dark-frost':        'background:radial-gradient(ellipse at 30% 30%,#001020,#000610);',
            'dark-cobalt':       'background:radial-gradient(ellipse at 30% 30%,#000c20,#000610);',
            'dark-sapphire':     'background:radial-gradient(ellipse at 30% 30%,#001428,#000814);',
            'dark-deep-blue':    'background:radial-gradient(ellipse at 30% 30%,#000824,#000412);',
            'dark-teal-depths':  'background:radial-gradient(ellipse at 30% 30%,#001c20,#000e10);',
            'dark-forest':       'background:radial-gradient(ellipse at 30% 30%,#001c08,#000e04);',
            'dark-matrix':       'background:radial-gradient(ellipse at 50% 0%,#001400,#000a02);',
            'dark-jungle':       'background:radial-gradient(ellipse at 30% 30%,#001a04,#000c02);',
            'dark-emerald-deep': 'background:radial-gradient(ellipse at 30% 30%,#001e14,#00100a);',
            'dark-lava':         'background:radial-gradient(ellipse at 30% 30%,#2a0800,#100302);',
            'dark-crimson':      'background:radial-gradient(ellipse at 30% 30%,#240010,#0c0005);',
            'dark-volcano':      'background:radial-gradient(ellipse at 30% 30%,#2a0400,#0f0100);',
            'dark-ember':        'background:radial-gradient(ellipse at 20% 30%,#2a1200,#0e0500);',
            'dark-sunset':       'background:radial-gradient(ellipse at 30% 30%,#280a10,#0e0508);',
            'dark-amethyst':     'background:radial-gradient(ellipse at 30% 30%,#1c001e,#08000e);',
            'dark-grape':        'background:radial-gradient(ellipse at 30% 30%,#100020,#080010);',
            'dark-ultraviolet':  'background:radial-gradient(ellipse at 30% 30%,#080020,#030010);',
            'dark-plum':         'background:radial-gradient(ellipse at 30% 30%,#10001a,#06000a);',
            'dark-cyberpunk':    'background:linear-gradient(135deg,#060210,#0a0218);',
            'dark-retrowave':    'background:radial-gradient(ellipse at 50% 0%,#1a0028,#04000c);',
            'dark-synthwave':    'background:radial-gradient(ellipse at 30% 30%,#180028,#04000e);',
            'dark-hologram':     'background:radial-gradient(ellipse at 30% 30%,#020610,#001010);',
            'dark-plasma':       'background:radial-gradient(ellipse at 30% 30%,#0c0020,#060008);',
            'dark-glitch':       'background:linear-gradient(135deg,#04001a,#00080e);',
            'dark-matrix-2':     'background:radial-gradient(ellipse at 50% 0%,#001400,#000800);',
            'dark-circuit':      'background:#040810;',
            'dark-grid':         'background:#080c14;',
            'dark-mesh':         'background:#080a12;',
            'dark-hex':          'background:#060a12;',
            'dark-charcoal':     'background:linear-gradient(135deg,#111,#181818);',
            'dark-obsidian':     'background:linear-gradient(135deg,#050505,#080808);',
            'dark-carbon':       'background:linear-gradient(135deg,#080808,#0c0c0c);',
            'dark-dim':          'background:linear-gradient(135deg,#0e0e14,#111118);',
            'dark-shade':        'background:linear-gradient(135deg,#0a0a12,#0d0d16);',
            'dark-moonlight':    'background:radial-gradient(ellipse at 30% 30%,#080c10,#040608);',
            'dark-slate-glow':   'background:radial-gradient(ellipse at 30% 30%,#0c1018,#080a0e);',
            'dark-borealis':     'background:radial-gradient(ellipse at 20% 20%,#001820,#010810);',
            'dark-northern':     'background:radial-gradient(ellipse at 20% 20%,#001c10,#000e08);',
            'dark-bio':          'background:radial-gradient(ellipse at 30% 30%,#041c08,#020e04);',
            'dark-seaweed':      'background:radial-gradient(ellipse at 30% 30%,#001810,#000c08);',
            'dark-amber-glow':   'background:radial-gradient(ellipse at 30% 30%,#201000,#0b0700);',
            'dark-solar':        'background:radial-gradient(ellipse at 30% 30%,#1c1400,#0e0800);',
            'dark-titan':        'background:radial-gradient(ellipse at 30% 30%,#141400,#080a00);',
            'dark-midnight':     'background:radial-gradient(ellipse at 30% 30%,#050a2a,#000510);',
            'dark-midnight-2':   'background:radial-gradient(ellipse at 30% 30%,#000820,#000210);',
            'dark-copper':       'background:radial-gradient(ellipse at 30% 30%,#1e1000,#0a0600);',
            'dark-rust':         'background:radial-gradient(ellipse at 30% 40%,#200800,#0c0400);',
            'dark-magma':        'background:radial-gradient(ellipse at 40% 40%,#281000,#0d0200);',
            'light-azure':       'background:linear-gradient(135deg,#eff6ff,#bfdbfe);',
            'light-cobalt-l':    'background:linear-gradient(135deg,#eff8ff,#bfdbfe);',
            'light-navy-l':      'background:linear-gradient(135deg,#f0f4ff,#c7d2fe);',
            'light-sage':        'background:linear-gradient(135deg,#f0fdf4,#bbf7d0);',
            'light-mint-l':      'background:linear-gradient(135deg,#f0fdfb,#99f6e4);',
            'light-lilac':       'background:linear-gradient(135deg,#faf5ff,#e9d5ff);',
            'light-lavender-l':  'background:linear-gradient(135deg,#f5f3ff,#ddd6fe);',
            'light-peach':       'background:linear-gradient(135deg,#fff7f0,#fed7aa);',
            'light-apricot':     'background:linear-gradient(135deg,#fff5ef,#fdba74);',
            'light-rose-l':      'background:linear-gradient(135deg,#fff1f2,#fda4af);',
            'light-blush':       'background:linear-gradient(135deg,#fff0f5,#fda4af);',
            'light-snow':        'background:#ffffff;',
            'light-paper':       'background:#fafaf8;',
            'light-chalk':       'background:#f8f8f8;',
            'light-pearl':       'background:linear-gradient(135deg,#fefeff,#f5f3ff);',
            'light-mist':        'background:linear-gradient(135deg,#f5f8ff,#dbeafe);',
            'light-cloud':       'background:linear-gradient(135deg,#f8f9ff,#bfdbfe);',
            'light-frosted':     'background:linear-gradient(135deg,#f8f8ff,#e0e7ff);',
            'light-cotton':      'background:linear-gradient(135deg,#fdfeff,#f0f9ff);',
            'light-zen':         'background:linear-gradient(135deg,#f8fafb,#e2e8f0);',
            'light-teal-l':      'background:linear-gradient(135deg,#f0fdf9,#6ee7b7);',
            'light-aqua-l':      'background:linear-gradient(135deg,#f0fefe,#a5f3fc);',
            'light-turquoise':   'background:linear-gradient(135deg,#f0fdfd,#99f6e4);',
            'light-seafoam':     'background:linear-gradient(135deg,#f0fefc,#6ee7b7);',
            'light-lake':        'background:linear-gradient(135deg,#eff8ff,#7dd3fc);',
            'light-pool':        'background:linear-gradient(135deg,#f0f9ff,#7dd3fc);',
            'light-riviera':     'background:linear-gradient(135deg,#edf8ff,#7dd3fc);',
            'light-glacier':     'background:linear-gradient(135deg,#f0f9fe,#bae6fd);',
            'light-crystal':     'background:linear-gradient(135deg,#f0fbff,#67e8f9);',
            'light-honey':       'background:linear-gradient(135deg,#fffaf0,#fde68a);',
            'light-butter':      'background:linear-gradient(135deg,#fffef0,#fef08a);',
            'light-sunshine':    'background:linear-gradient(135deg,#fffde8,#fde047);',
            'light-dandelion':   'background:linear-gradient(135deg,#fffde0,#fde047);',
            'light-rainbow':     'background:linear-gradient(135deg,#fdf0ff,#c4b5fd 50%,#bfdbfe);',
            'light-aurora-l':    'background:linear-gradient(135deg,#f0feff,#a5f3fc 60%,#c4b5fd);',
            'light-cotton-candy':'background:linear-gradient(135deg,#fff0fb,#f9a8d4);',
            'light-sunrise':     'background:linear-gradient(135deg,#fff8f0,#fca5a5);',
            'light-grid':        'background:#f8faff;',
            'light-dots':        'background:#f8f9fc;',
            'light-hex-l':       'background:#f9fafd;',
            'light-champagne':   'background:linear-gradient(135deg,#fffbf0,#fde68a);',
            'light-porcelain':   'background:linear-gradient(135deg,#fafbff,#e0e7ff);',
            'light-jade':        'background:linear-gradient(135deg,#f0fdf8,#6ee7b7);',
            'light-meadow':      'background:linear-gradient(135deg,#f3fef3,#86efac);',
            'light-fern':        'background:linear-gradient(135deg,#f0fdf4,#86efac);',
            'light-amethyst-l':  'background:linear-gradient(135deg,#f7f0ff,#e9d5ff);',
            'light-wisteria':    'background:linear-gradient(135deg,#f8f0ff,#ddd6fe);',
            'light-plum-l':      'background:linear-gradient(135deg,#faf0ff,#d8b4fe);',
            'light-violet-l':    'background:linear-gradient(135deg,#fdf4ff,#e9d5ff);',
            'light-blossom':     'background:linear-gradient(135deg,#fff0f5,#fda4af);',
            'light-bloom':       'background:linear-gradient(135deg,#fff0f0,#fca5a5);',
            'light-tangerine':   'background:linear-gradient(135deg,#fff4ee,#fb923c);',
            'light-sandstone':   'background:linear-gradient(135deg,#fdf5e8,#fde68a);',
        };
        return map[bgId] || (bgId.startsWith('light-') ? 'background:#f0f4ff;' : 'background:#0a0e1a;');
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

        const classicCount = isDark ? 8 : 9;
        const isExpanded = this._bgGroupExpanded === true;

        const visibleList = isExpanded ? list : list.slice(0, classicCount);

        visibleList.forEach(({ id, label }) => {
            const btn = document.createElement('button');
            btn.className = 'bg-btn';
            btn.dataset.bg = id;
            if (id === (this.settings.customBg || 'none')) btn.classList.add('active');
            btn.innerHTML = `<span class="bg-btn-label">${id === 'none' ? tr('fontDefault') : label}</span>`;

            if (id !== 'none' && window.BACKGROUNDS_DATA?.[id]) { // 'none' is drawn by customization.css for either theme
                const bgData = window.BACKGROUNDS_DATA[id];
                if (bgData.btn || bgData.main) {
                    btn.style.cssText = bgData.btn || bgData.main;
                }
            }

            btn.addEventListener('click', () => {
                this.settings.customBg = id;
                this.applyCustomization();
                this.saveSettings();
                container.querySelectorAll('.bg-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
            container.appendChild(btn);
        });

        // Show more / Show less button
        const remaining = list.length - classicCount;
        const toggleBtn = document.createElement('button');
        toggleBtn.className = 'bg-show-more-btn';
        toggleBtn.innerHTML = isExpanded
            ? `${tr('showLess')} ${uiIcon('caret-up')}`
            : `${tr('showMore', { n: remaining })} ${uiIcon('caret-down')}`;
        toggleBtn.addEventListener('click', () => {
            this._bgGroupExpanded = !isExpanded;
            this.buildBgOptions();
        });
        container.appendChild(toggleBtn);
    }

    applyCustomization() {
        const { accentColor, customFont, customBg } = this.settings;
        const hasCustom = accentColor || customFont !== 'default' || customBg !== 'none';

        if (hasCustom) {
            document.body.classList.add('custom-active');
        } else {
            document.body.classList.remove('custom-active');
        }

        // Accent + timer glow
        const accent = accentColor || '#4a9eff';
        document.documentElement.style.setProperty('--custom-accent', accent);

        // Compute timer-glow from accent hex → rgba(r,g,b, 0.3)
        const glow = this._hexToRgba(accent, 0.3);
        document.documentElement.style.setProperty('--timer-glow', glow);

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

        // Sync UI controls
        this._syncCustomUI();
    }

    // Convert #rrggbb / #rgb to rgba(r,g,b,a)
    _hexToRgba(hex, alpha) {
        const h = hex.replace('#', '');
        let r, g, b;
        if (h.length === 3) {
            r = parseInt(h[0]+h[0], 16);
            g = parseInt(h[1]+h[1], 16);
            b = parseInt(h[2]+h[2], 16);
        } else {
            r = parseInt(h.slice(0,2), 16);
            g = parseInt(h.slice(2,4), 16);
            b = parseInt(h.slice(4,6), 16);
        }
        return `rgba(${r},${g},${b},${alpha})`;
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

        if (data.main) css += `${prefix}[data-bg="${bgId}"] { ${data.main} }\n`;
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
        // Restore default timer glow
        document.documentElement.style.setProperty('--timer-glow', 'rgba(74, 158, 255, 0.3)');
        this.applyCustomization();
        this.saveSettings();
    }
});
