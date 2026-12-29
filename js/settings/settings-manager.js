/* ============================================================
   Next Cube Pro -- settings: loading, saving, the settings window
   ============================================================ */

// Translations
const translations = window.translations = TRANSLATIONS;

 // moved to translations.js
const getLangOf = settings => translations[settings.language] ? settings.language : 'en';

class SettingsManager {
    constructor() {
        this.settings = {
            holdDelay: 600,
            timerColor: '#e8edf4',
            darkTheme: true,
            sounds: false,
            showAo5: true,
            showAo12: true,
            showAo100: false,
            showSessionAvg: true,
            timerMood: 'friend',
            language: /^ru\b/i.test(navigator.language || '') ? 'ru' : 'en', // until chosen by hand
            inspection: false,
            inspectionMode: 'wca',  // 'wca' = +2 after 15 s, DNF after 17 s; 'training' = auto-start
            // Advanced Customization — reset when base theme changes
            accentColor: null,      // null = use theme default
            customFont: 'default',
            customBg: 'none',
            layout: 'classic',      // see settings-layout.js
            timeFormat: 'seconds',   // 'seconds' | 'minutes'
            clockFormat: '24',        // '24' | '12'
            timeOffset: 0,            // hours offset (-12..+14)
            weekStart: 'monday',      // 'monday' | 'sunday'
            hideUiDuringSolve: false, // hide all UI except timer while solving
            mouseStart: false,        // start/stop timer with mouse click
            targetTimeEnabled: false, // beep + color indicator when a goal time is set
            targetTime: null,         // goal time in seconds (null = not set yet)
            autoExportEnabled: false,
            autoExportEvery: 10,      // export every N solves
            autoExportFormat: 'firecube',
            autoExportUseFolder: false, // desktop only — write straight to a chosen folder
            voiceInspectionEnabled: false, // speaks "8 seconds"/"12 seconds" during inspection, like a WCA judge
            commentaryLanguage: null // null = follow UI language; 'ru'/'en' = pinned independent of it
        };

        this.loadSettings();
        window.settingsManager = this; // getLang()/tr() are already needed below
        this._lastThemeSignature = JSON.stringify([this.settings.darkTheme, this.settings.accentColor, this.settings.customFont, this.settings.customBg]);
        this.applySettings();
        this.applyTranslations();
        this.initEventListeners();
    }

    // Static texts carry their key in the page itself: data-tr="key" for the
    // text, data-tr-attr="title:key;aria-label:key" for attributes.
    applyTranslations() {
        const lang = getLangOf(this.settings);
        const t = { ...translations.en, ...translations[lang] };
        document.documentElement.lang = lang;

        document.querySelectorAll('[data-tr]').forEach(el => { el.textContent = t[el.dataset.tr]; });
        document.querySelectorAll('[data-tr-attr]').forEach(el => {
            el.dataset.trAttr.split(';').forEach(pair => {
                const [attribute, key] = pair.split(':');
                el.setAttribute(attribute, t[key]);
            });
        });

        this.updateTimerHint();
        document.querySelectorAll('.lang-btn-new').forEach(btn => btn.classList.toggle('active', btn.dataset.lang === lang));
        if (!window.commentary?.lastCommentary) {
            const welcome = translations[this.settings.commentaryLanguage || lang] || t;
            DOM('commentaryText').textContent = welcome.commentaryWelcome;
        }

        window.dispatchEvent(new CustomEvent('languagechange', { detail: { language: lang } }));
    }

    // "Space / Click / Tap to start", depending on how the timer is started
    updateTimerHint() {
        const hint = document.querySelector('.timer-hint');
        if (!hint) return;
        const isTouch = window.matchMedia?.('(pointer: coarse)').matches;
        const key = isTouch ? 'timerHintTouch' : this.settings.mouseStart ? 'timerHintMouse' : 'timerHint';
        hint.textContent = translations[getLangOf(this.settings)][key];
    }

    loadSettings() {
        const saved = AppStorage.getJSON('cubeTimerSettings');
        if (saved) {
            this.settings = { ...this.settings, ...saved };
        }
    }

    saveSettings() {
        AppStorage.setJSON('cubeTimerSettings', this.settings);
        if (window.progression) {
            window.dispatchEvent(new CustomEvent('progressionevent', { detail: { type: 'settingsChanged' } }));
            const signature = JSON.stringify([this.settings.darkTheme, this.settings.accentColor, this.settings.customFont, this.settings.customBg]);
            if (signature !== this._lastThemeSignature) {
                window.dispatchEvent(new CustomEvent('progressionevent', { detail: { type: 'themeChanged' } }));
            }
            this._lastThemeSignature = signature;
        }
    }

    applySettings() {
        // Apply theme
        if (this.settings.darkTheme) {
            document.body.classList.remove('light-theme');
        } else {
            document.body.classList.add('light-theme');
        }

        // Apply customization layer
        this.applyCustomization();

        // Where everything stands on the main screen
        this.applyLayout();

        // Apply display options
        this.updateDisplayOptions();

        // Update UI elements
        const holdDelaySlider = DOM('holdDelaySlider');
        if (holdDelaySlider) {
            holdDelaySlider.value = this.settings.holdDelay;
            this._fillSlider(holdDelaySlider);
            DOM('holdDelayValue').textContent = `${translations[getLang()].holdDelay}: ${this.settings.holdDelay} ms`;
        }

        // Update theme buttons
        document.querySelectorAll('.theme-btn').forEach(btn => {
            if ((btn.dataset.theme === 'dark' && this.settings.darkTheme) ||
                (btn.dataset.theme === 'light' && !this.settings.darkTheme)) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        const soundsToggle = DOM('soundsToggle');
        if (this.settings.sounds) {
            soundsToggle.classList.add('active');
        } else {
            soundsToggle.classList.remove('active');
        }

        // Update color picker
        document.querySelectorAll('.color-option-new').forEach(opt => {
            if (opt.dataset.color === this.settings.timerColor) {
                opt.classList.add('selected');
            } else {
                opt.classList.remove('selected');
            }
        });

        // Update checkboxes
        const showAo5Checkbox = DOM('showAo5Checkbox');
        const showAo12Checkbox = DOM('showAo12Checkbox');
        const showAo100Checkbox = DOM('showAo100Checkbox');

        if (showAo5Checkbox) showAo5Checkbox.checked = this.settings.showAo5;
        if (showAo12Checkbox) showAo12Checkbox.checked = this.settings.showAo12;
        if (showAo100Checkbox) showAo100Checkbox.checked = this.settings.showAo100;

        // Update mood cards
        document.querySelectorAll('.mood-card').forEach(card => {
            if (card.dataset.mood === this.settings.timerMood) {
                card.classList.add('active');
            } else {
                card.classList.remove('active');
            }
        });

        // Update commentary language segmented control
        const commentaryLang = this.settings.commentaryLanguage || getLangOf(this.settings);
        document.querySelectorAll('[data-clang]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.clang === commentaryLang);
        });

        // Update inspection toggle
        const inspectionToggle = DOM('inspectionToggle');
        if (inspectionToggle) {
            if (this.settings.inspection) {
                inspectionToggle.classList.add('active');
            } else {
                inspectionToggle.classList.remove('active');
            }
        }

        // Show/hide inspection mode group based on inspection toggle state
        const inspectionModeGroup = DOM('inspectionModeGroup');
        if (inspectionModeGroup) {
            inspectionModeGroup.style.display = this.settings.inspection ? 'block' : 'none';
        }

        // Update voice inspection warnings toggle
        const voiceInspectionToggle = DOM('voiceInspectionToggle');
        if (voiceInspectionToggle) {
            voiceInspectionToggle.classList.toggle('active', !!this.settings.voiceInspectionEnabled);
        }

        // Update the inspection mode; the other segmented buttons have their own keys
        document.querySelectorAll('.segmented-btn[data-imode]').forEach(btn => {
            if (btn.dataset.imode === this.settings.inspectionMode) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // Update language selector
        document.querySelectorAll('.lang-btn-new, .lang-btn').forEach(btn => {
            if (btn.dataset.lang === this.settings.language) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // Sync customization UI controls
        this._syncCustomUI();

        // Sync time format segmented control
        this._syncTimeFormatUI();
    }

    // The part of the line left of the knob has the accent colour
    _fillSlider(slider) {
        slider.style.setProperty('--fill', `${(slider.value - slider.min) / (slider.max - slider.min) * 100}%`);
    }

    _syncTimeFormatUI() {
        const fmt = this.settings.timeFormat || 'seconds';
        document.querySelectorAll('[data-fmt]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.fmt === fmt);
        });
        const preview = document.getElementById('timeFormatPreview');
        if (preview) preview.textContent = fmt === 'minutes' ? '1:05.89' : '65.89';

        // Sync clock format buttons
        const clockFmt = this.settings.clockFormat || '24';
        document.querySelectorAll('[data-clockfmt]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.clockfmt === clockFmt);
        });
        const weekStart = this.settings.weekStart || 'monday';
        document.querySelectorAll('[data-weekstart]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.weekstart === weekStart);
        });

        // Sync hideUi toggle switch
        const hideUiToggle = DOM('hideUiToggle');
        if (hideUiToggle) hideUiToggle.classList.toggle('active', !!this.settings.hideUiDuringSolve);

        // Sync mouseStart toggle switch
        const mouseStartToggle = DOM('mouseStartToggle');
        if (mouseStartToggle) mouseStartToggle.classList.toggle('active', !!this.settings.mouseStart);
    }

    updateDisplayOptions() {
        // Show/hide Ao5
        const ao5Elements = document.querySelectorAll('.averages .average-item:nth-child(1), .stat-item:nth-child(1), .best-times .best-item:nth-child(2)');
        ao5Elements.forEach(el => {
            if (this.settings.showAo5) {
                el.classList.remove('hidden');
            } else {
                el.classList.add('hidden');
            }
        });

        // Show/hide Ao12
        const ao12Elements = document.querySelectorAll('.averages .average-item:nth-child(2), .stat-item:nth-child(2), .best-times .best-item:nth-child(3)');
        ao12Elements.forEach(el => {
            if (this.settings.showAo12) {
                el.classList.remove('hidden');
            } else {
                el.classList.add('hidden');
            }
        });

        // Show/hide Session Avg
        const sessionAvgElements = document.querySelectorAll('.stat-item:nth-child(3)');
        sessionAvgElements.forEach(el => {
            if (this.settings.showSessionAvg) {
                el.classList.remove('hidden');
            } else {
                el.classList.add('hidden');
            }
        });

        // Note: Ao100 only affects main interface, not Statistics window
        // Show/hide Ao100
        const ao100AvgItem = document.getElementById('avgAo100Item');
        const ao100BestItem = document.getElementById('bestAo100Item');
        if (ao100AvgItem) ao100AvgItem.classList.toggle('hidden', !this.settings.showAo100);
        if (ao100BestItem) ao100BestItem.classList.toggle('hidden', !this.settings.showAo100);
    }

    initEventListeners() {
        this.initCustomPhrasesUI();
        this.initLayoutUI();
        // Open/Close Settings
        document.getElementById('settingsBtn').addEventListener('click', () => {
            DOM('settingsOverlay').classList.add('visible');
            // Build palette and bg options, sync all toggle states
            setTimeout(() => {
                this.buildAccentPalette();
                this.buildBgOptions();
                this._syncTimeFormatUI();
                // Re-sync inspection mode group visibility
                const inspectionModeGroup = DOM('inspectionModeGroup');
                if (inspectionModeGroup) {
                    inspectionModeGroup.style.display = this.settings.inspection ? 'block' : 'none';
                }
            }, 30);
        });

        document.getElementById('closeSettings').addEventListener('click', () => {
            this._closeCustomPhrases?.();
            DOM('settingsOverlay').classList.remove('visible');
        });

        DOM('settingsOverlay').addEventListener('click', (e) => {
            if (e.target.id === 'settingsOverlay') {
                DOM('settingsOverlay').classList.remove('visible');
            }
        });

        // Close Statistics (open is handled after timer init)
        document.getElementById('closeStatistics').addEventListener('click', () => {
            DOM('statisticsOverlay').classList.remove('visible');
        });

        DOM('statisticsOverlay').addEventListener('click', (e) => {
            if (e.target.id === 'statisticsOverlay') {
                DOM('statisticsOverlay').classList.remove('visible');
            }
        });

        // Close Sessions (open is handled after timer init)
        document.getElementById('closeSessions').addEventListener('click', () => {
            DOM('sessionsOverlay').classList.remove('visible');
        });

        DOM('sessionsOverlay').addEventListener('click', (e) => {
            if (e.target.id === 'sessionsOverlay') {
                DOM('sessionsOverlay').classList.remove('visible');
            }
        });

        // ESC key to close
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (DOM('shopConfirmOverlay')?.classList.contains('visible')) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    window.progression?.cancelPurchaseConfirmation?.();
                    return;
                }
                if (DOM('streakPrizeOverlay').classList.contains('visible')) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    window.progression?.closeStreakPrize();
                    return;
                }
                if (DOM('metalFxOverlay').classList.contains('visible')) { // it lies over the shop
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    if (window.progression?.metalFxDraft) window.progression.backToMetalLibrary();
                    else window.progression?.closeLegendaryMetal();
                    return;
                }
                if (DOM('customPhrasesLayer')?.classList.contains('visible')) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    this._closeCustomPhrases?.();
                    return;
                }
                DOM('settingsOverlay').classList.remove('visible');
                DOM('statisticsOverlay').classList.remove('visible');
                DOM('sessionsOverlay').classList.remove('visible');
                DOM('shopOverlay')?.classList.remove('visible');
                DOM('progressionOverlay')?.classList.remove('visible');
                DOM('streakOverlay')?.classList.remove('visible');
            }
        });

        // NEW: Settings Sidebar Navigation
        // (only the settings window: the shop has tabs of the same look)
        const settingsTabs = document.querySelectorAll('#settingsOverlay .settings-nav-item');
        settingsTabs.forEach(navItem => {
            navItem.addEventListener('click', () => {
                // Remove active from all nav items
                settingsTabs.forEach(item => item.classList.remove('active'));
                // Add active to clicked item
                navItem.classList.add('active');
                // On a phone the tabs are a strip that scrolls sideways
                navItem.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });

                // Hide all sections
                document.querySelectorAll('#settingsOverlay .settings-section-content').forEach(section => section.classList.remove('active'));
                // Show selected section
                const sectionId = 'section-' + navItem.dataset.section;
                document.getElementById(sectionId).classList.add('active');
            });
        });

        // Hold Delay Slider
        const holdDelaySlider = DOM('holdDelaySlider');
        if (holdDelaySlider) {
            holdDelaySlider.addEventListener('input', (e) => {
                const value = parseInt(e.target.value);
                this.settings.holdDelay = value;
                this._fillSlider(holdDelaySlider);
                DOM('holdDelayValue').textContent = `${translations[getLang()].holdDelay}: ${value} ms`;
                this.saveSettings();
            });
        }

        // NEW: Theme Buttons (Light/Dark)
        document.querySelectorAll('.theme-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const theme = btn.dataset.theme;
                this.settings.darkTheme = (theme === 'dark');

                // Update UI
                document.querySelectorAll('.theme-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                // Base theme change → reset all customization (priority rule)
                this.settings.accentColor = null;
                this.settings.customFont = 'default';
                this.settings.customBg = 'none';

                this.applySettings();
                this.saveSettings();

                // Rebuild bg options for new theme (always different set)
                setTimeout(() => this.buildBgOptions(), 30);
            });
        });

        // Advanced Customization: build palette on first open of Theme section
        document.querySelectorAll('#settingsOverlay .settings-nav-item').forEach(navItem => {
            navItem.addEventListener('click', () => {
                if (navItem.dataset.section === 'theme') {
                    setTimeout(() => { this.buildAccentPalette(); this.buildBgOptions(); }, 30);
                }
                // Always sync inspection mode group on any section switch
                const inspectionModeGroup = DOM('inspectionModeGroup');
                if (inspectionModeGroup) {
                    inspectionModeGroup.style.display = this.settings.inspection ? 'block' : 'none';
                }
            });
        });
        // Also build immediately if theme section is already active on load
        if (document.getElementById('section-theme')?.classList.contains('active')) {
            this.buildAccentPalette();
            this.buildBgOptions();
        }

        // Font buttons
        document.querySelectorAll('.font-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.settings.customFont = btn.dataset.font;
                this.applyCustomization();
                this.saveSettings();
            });
        });

        // Background buttons
        document.querySelectorAll('.bg-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.settings.customBg = btn.dataset.bg;
                this.applyCustomization();
                this.saveSettings();
            });
        });

        // Reset customization button
        // ── Theme Generator ──
        this._initThemeGenerator();

        const resetCustomBtn = document.getElementById('resetCustomBtn');
        if (resetCustomBtn) {
            resetCustomBtn.addEventListener('click', () => {
                this.resetCustomization();
            });
        }

        // NEW: Color Picker (Running Timer Color)
        document.querySelectorAll('.color-option-new').forEach(option => {
            option.addEventListener('click', () => {
                document.querySelectorAll('.color-option-new').forEach(opt => opt.classList.remove('selected'));
                option.classList.add('selected');
                this.settings.timerColor = option.dataset.color;
                this.saveSettings();
            });
        });

        // Sounds Toggle
        const soundsToggle = DOM('soundsToggle');
        if (soundsToggle) {
            soundsToggle.addEventListener('click', () => {
                this.settings.sounds = !this.settings.sounds;
                this.applySettings();
                this.saveSettings();
            });
        }

        // Inspection Toggle
        const inspectionToggle = DOM('inspectionToggle');
        if (inspectionToggle) {
            inspectionToggle.addEventListener('click', () => {
                this.settings.inspection = !this.settings.inspection;
                this.applySettings();
                this.saveSettings();
            });
        }

        // Voice Inspection Warnings Toggle
        const voiceInspectionToggle = DOM('voiceInspectionToggle');
        if (voiceInspectionToggle) {
            voiceInspectionToggle.classList.toggle('active', !!this.settings.voiceInspectionEnabled);
            voiceInspectionToggle.addEventListener('click', () => {
                this.settings.voiceInspectionEnabled = !this.settings.voiceInspectionEnabled;
                voiceInspectionToggle.classList.toggle('active', this.settings.voiceInspectionEnabled);
                this.saveSettings();

                if (this.settings.voiceInspectionEnabled) {
                    if (!('speechSynthesis' in window)) {
                        const t = translations[this.settings.language] || translations.en;
                        alert(tr('voiceInspectionUnsupported'));
                    } else {
                        // Say a quick test phrase right away, so the person doesn't
                        // have to wait for a real inspection to find out it's silent.
                        this.speakInspectionWarning(8);
                    }
                }
            });
        }

        // Inspection Mode Segmented Control
        document.querySelectorAll('.segmented-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                // Time format buttons (data-fmt)
                if (btn.dataset.fmt) {
                    this.settings.timeFormat = btn.dataset.fmt;
                    this._syncTimeFormatUI();
                    this.saveSettings();
                    // Refresh any currently visible timer display
                    if (window.timer) window.timer.updateUI();
                    return;
                }
                // Inspection mode buttons (data-imode)
                const mode = btn.dataset.imode;
                if (mode) {
                    this.settings.inspectionMode = mode;
                    document.querySelectorAll('.segmented-btn[data-imode]').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    this.saveSettings();
                    return;
                }
            });
        });

        // NEW: Display Options Checkboxes
        const showAo5Checkbox = DOM('showAo5Checkbox');
        const showAo12Checkbox = DOM('showAo12Checkbox');
        const showAo100Checkbox = DOM('showAo100Checkbox');

        if (showAo5Checkbox) {
            showAo5Checkbox.addEventListener('change', (e) => {
                this.settings.showAo5 = e.target.checked;
                this.applySettings();
                this.saveSettings();
            });
        }

        if (showAo12Checkbox) {
            showAo12Checkbox.addEventListener('change', (e) => {
                this.settings.showAo12 = e.target.checked;
                this.applySettings();
                this.saveSettings();
            });
        }

        if (showAo100Checkbox) {
            showAo100Checkbox.addEventListener('change', (e) => {
                this.settings.showAo100 = e.target.checked;
                this.applySettings();
                this.saveSettings();
            });
        }

        // NEW: Mood Cards
        document.querySelectorAll('.mood-card:not(.disabled)').forEach(card => {
            card.addEventListener('click', () => {
                const mood = card.dataset.mood;
                this.settings.timerMood = mood;

                // Update UI
                document.querySelectorAll('.mood-card').forEach(c => c.classList.remove('active'));
                card.classList.add('active');

                // Update commentary system
                if (window.commentary) {
                    window.commentary.setMood(mood);
                }

                this.saveSettings();
            });
        });

        // Commentary Language — independent from the UI language
        document.querySelectorAll('[data-clang]').forEach(btn => {
            btn.addEventListener('click', () => {
                this.settings.commentaryLanguage = btn.dataset.clang;
                document.querySelectorAll('[data-clang]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.saveSettings();
            });
        });

        // Language Selector (New Settings)
        document.querySelectorAll('.lang-btn-new').forEach(btn => {
            btn.addEventListener('click', () => {
                const lang = btn.dataset.lang;
                this.settings.language = lang;

                // Update UI
                document.querySelectorAll('.lang-btn-new').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                // Apply translations
                this.applyTranslations();
                this._applyCustomPhrasesCopy();

                this.saveSettings();

            });
        });

        // Export CSV
        document.getElementById('exportCsvBtn').addEventListener('click', () => window.timer?.exportSessionCSV());

        // Export JSON
        const exportJsonBtn = document.getElementById('exportJsonBtn');
        if (exportJsonBtn) {
            exportJsonBtn.addEventListener('click', () => window.timer?.exportData());
        }

        // Import / Export
        const importExportDataBtn = document.getElementById('importExportDataBtn');
        if (importExportDataBtn) {
            importExportDataBtn.addEventListener('click', () => {
                if (window.timer) window.timer.openImportExportModal();
            });
        }

        // Reset Data
        document.getElementById('resetDataBtn').addEventListener('click', () => {
            const t = translations[getLang()];
            if (confirm(t.resetConfirm)) {
                if (window.timer) {
                    window.timer.resetSession();
                }
            }
        });

        // ── Analytics Section ──
        window.addEventListener('languagechange', () => updateOffsetPreview());
        const updateOffsetPreview = () => {
            const offset = this.settings.timeOffset || 0;
            const fmt = this.settings.clockFormat || '24';
            const now = new Date(Date.now() + offset * 3600000);
            const h = now.getHours();
            const m = String(now.getMinutes()).padStart(2, '0');
            let display;
            if (fmt === '12') {
                const h12 = h % 12 || 12;
                const ampm = h < 12 ? 'AM' : 'PM';
                display = `${h12}:${m} ${ampm}`;
            } else {
                display = `${String(h).padStart(2, '0')}:${m}`;
            }
            const el = document.getElementById('analyticsTimePreview');
            if (el) el.textContent = `${tr('currentLabel')} ${display}`;
            const valEl = document.getElementById('analyticsOffsetValue');
            if (valEl) valEl.textContent = offset >= 0 ? `+${offset}` : `${offset}`;
        };

        // Clock format buttons
        document.querySelectorAll('[data-clockfmt]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-clockfmt]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.settings.clockFormat = btn.dataset.clockfmt;
                this.saveSettings();
                updateOffsetPreview();
            });
        });

        document.querySelectorAll('[data-weekstart]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-weekstart]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.settings.weekStart = btn.dataset.weekstart;
                this.saveSettings();
                window.timer?._renderStreakMonth?.();
            });
        });

        // Offset buttons
        const offsetMinus = document.getElementById('offsetMinus');
        const offsetPlus  = document.getElementById('offsetPlus');
        if (offsetMinus) offsetMinus.addEventListener('click', () => {
            this.settings.timeOffset = Math.max(-12, (this.settings.timeOffset || 0) - 1);
            this.saveSettings();
            updateOffsetPreview();
        });
        if (offsetPlus) offsetPlus.addEventListener('click', () => {
            this.settings.timeOffset = Math.min(14, (this.settings.timeOffset || 0) + 1);
            this.saveSettings();
            updateOffsetPreview();
        });

        // Init preview on page load
        updateOffsetPreview();
        setInterval(updateOffsetPreview, 30000); // update every 30s

        // ── Hide UI During Solve ──
        const hideUiToggle = DOM('hideUiToggle');
        if (hideUiToggle) {
            hideUiToggle.addEventListener('click', () => {
                this.settings.hideUiDuringSolve = !this.settings.hideUiDuringSolve;
                hideUiToggle.classList.toggle('active', this.settings.hideUiDuringSolve);
                this.saveSettings();
                // Notify timer of change
                if (window.timer) window.timer._applyMouseStartMode();
            });
        }

        // ── Mouse Start ──
        const mouseStartToggle = DOM('mouseStartToggle');
        if (mouseStartToggle) {
            mouseStartToggle.addEventListener('click', () => {
                this.settings.mouseStart = !this.settings.mouseStart;
                mouseStartToggle.classList.toggle('active', this.settings.mouseStart);
                this.saveSettings();
                if (window.timer) window.timer._applyMouseStartMode();
            });
        }

        // ── Auto-Export ──
        this._initAutoExportUI();
    }

    // Sets up the Auto-Export settings block: toggle, interval, format, and
    // (desktop only — File System Access API has no mobile support at all)
    // the "choose a folder" flow.
    _initAutoExportUI() {
        const toggle = document.getElementById('autoExportToggle');
        const options = document.getElementById('autoExportOptions');
        const everyInput = document.getElementById('autoExportEveryInput');
        const formatSelect = document.getElementById('autoExportFormatSelect');
        const folderRow = document.getElementById('autoExportFolderRow');
        const chooseFolderBtn = document.getElementById('autoExportChooseFolderBtn');
        const folderStatus = document.getElementById('autoExportFolderStatus');
        if (!toggle) return;

        const supportsFolderPicker = typeof window.showDirectoryPicker === 'function';
        if (folderRow) folderRow.style.display = supportsFolderPicker ? 'block' : 'none';

        // Restore current state into the UI
        toggle.classList.toggle('active', !!this.settings.autoExportEnabled);
        if (options) options.style.display = this.settings.autoExportEnabled ? 'block' : 'none';
        if (everyInput) everyInput.value = this.settings.autoExportEvery || 10;
        if (formatSelect) formatSelect.value = this.settings.autoExportFormat || 'firecube';

        if (supportsFolderPicker && folderStatus && window.timer) {
            window.timer._getAutoExportDirHandle().then(handle => {
                const t = window.timer._ieT ? window.timer._ieT() : {};
                if (handle) {
                    folderStatus.textContent = (t.autoExportFolderSet || 'Saving to: {folder}').replace('{folder}', handle.name);
                    folderStatus.classList.add('is-set');
                    DOM('autoExportFolderBtnLabel').textContent = tr('autoExportReverifyBtn');
                } else {
                    folderStatus.textContent = t.autoExportFolderUnset || 'No folder selected — files will go to Downloads';
                    folderStatus.classList.remove('is-set');
                    DOM('autoExportFolderBtnLabel').textContent = tr('autoExportChooseBtn');
                }
            });
        }

        toggle.addEventListener('click', () => {
            this.settings.autoExportEnabled = !this.settings.autoExportEnabled;
            toggle.classList.toggle('active', this.settings.autoExportEnabled);
            if (options) options.style.display = this.settings.autoExportEnabled ? 'block' : 'none';
            this.saveSettings();
        });

        if (everyInput) {
            everyInput.addEventListener('change', () => {
                const n = parseInt(everyInput.value, 10);
                this.settings.autoExportEvery = (n && n > 0) ? n : 10;
                everyInput.value = this.settings.autoExportEvery;
                this.saveSettings();
            });
        }

        if (formatSelect) {
            formatSelect.addEventListener('change', () => {
                this.settings.autoExportFormat = formatSelect.value;
                this.saveSettings();
            });
        }

        if (chooseFolderBtn && supportsFolderPicker) {
            chooseFolderBtn.addEventListener('click', async () => {
                try {
                    // If a folder was already picked, try re-confirming write
                    // access on the SAME handle first. Chrome often resets the
                    // write-permission grant back to "ask" between browser
                    // sessions (even though the folder itself is remembered),
                    // which is why auto-export can silently fall back to the
                    // browser's normal "where do you want to save" prompt.
                    // requestPermission() here runs inside a real click, so it's
                    // allowed to actually show the (much smaller) one-time
                    // access prompt instead of us needing to pick the folder
                    // again from scratch.
                    const existing = window.timer ? await window.timer._getAutoExportDirHandle() : null;
                    let handle = existing;

                    if (existing) {
                        const perm = await existing.requestPermission({ mode: 'readwrite' });
                        if (perm !== 'granted') handle = null; // denied — fall through to picking a new folder
                    }

                    if (!handle) {
                        handle = await window.showDirectoryPicker({ mode: 'readwrite' });
                        if (window.timer) await window.timer._saveAutoExportDirHandle(handle);
                    }

                    this.settings.autoExportUseFolder = true;
                    this.saveSettings();
                    if (folderStatus) {
                        const t = window.timer?._ieT ? window.timer._ieT() : {};
                        folderStatus.textContent = (t.autoExportFolderSet || 'Saving to: {folder}').replace('{folder}', handle.name);
                        folderStatus.classList.add('is-set');
                        DOM('autoExportFolderBtnLabel').textContent = tr('autoExportReverifyBtn');
                    }
                } catch (e) {
                    // User cancelled the picker/permission prompt — nothing to do.
                }
            });
        }
    }
}
