/* ============================================================
   Next Cube Pro -- the user's own commentator phrases
   ============================================================ */

extendClass(SettingsManager, class {
    _customPhrasesCopy() {
        const ru = this.settings.language === 'ru';
        return ru ? {
            openTitle: 'Добавить свои фразы',
            openDesc: 'Личные реплики для каждого режима и события',
            title: 'Свои фразы комментатора',
            subtitle: 'Они добавляются к встроенным фразам — стандартные реплики не пропадут.',
            mood: 'Режим бота', category: 'Категория события', phrase: 'Фраза',
            placeholder: 'Напишите, что должен сказать бот…', add: 'Добавить фразу',
            listTitle: 'Добавленные фразы', listHint: 'Показаны фразы только для выбранного режима и категории.',
            empty: 'Здесь пока нет своих фраз.', remove: 'Удалить',
            added: 'Фраза добавлена', removed: 'Фраза удалена', duplicate: 'Такая фраза уже есть',
            invalid: 'Введите фразу', limit: 'Достигнут лимит пользовательских фраз',
            synced: 'Сохранено и отправлено в синхронизацию', local: 'Сохранено на этом устройстве',
            back: 'Вернуться к настройкам'
        } : {
            openTitle: 'Add your own phrases',
            openDesc: 'Personal replies for every bot mood and event',
            title: 'Your commentary phrases',
            subtitle: 'They are added to the built-in collection — default phrases remain available.',
            mood: 'Bot mood', category: 'Event category', phrase: 'Phrase',
            placeholder: 'Type what the bot should say…', add: 'Add phrase',
            listTitle: 'Added phrases', listHint: 'Only phrases for the selected mood and category are shown.',
            empty: 'No custom phrases here yet.', remove: 'Delete',
            added: 'Phrase added', removed: 'Phrase deleted', duplicate: 'This phrase already exists',
            invalid: 'Enter a phrase', limit: 'The custom phrase limit has been reached',
            synced: 'Saved and sent to sync', local: 'Saved on this device',
            back: 'Back to settings'
        };
    }

    _customPhraseCategories() {
        const ru = this.settings.language === 'ru';
        const labels = ru ? {
            neutral: 'Обычный результат', fast_time: 'Быстрое время', slow_time: 'Медленное время',
            pb_single: 'Новый личный рекорд', pb_average: 'Новый рекорд среднего',
            worse_average: 'Среднее ухудшилось', dnf: 'DNF', plus_two: 'Штраф +2',
            delete: 'Удаление результата', target_success: 'Цель достигнута', target_fail: 'Цель не достигнута'
        } : {
            neutral: 'Regular result', fast_time: 'Fast time', slow_time: 'Slow time',
            pb_single: 'New personal best', pb_average: 'New average PB',
            worse_average: 'Average got worse', dnf: 'DNF', plus_two: '+2 penalty',
            delete: 'Solve deleted', target_success: 'Target reached', target_fail: 'Target missed'
        };
        return Object.entries(labels);
    }

    _applyCustomPhrasesCopy() {
        const copy = this._customPhrasesCopy();
        const set = (id, value) => { const el = DOM(id); if (el) el.textContent = value; };
        set('customPhrasesOpenTitle', copy.openTitle);
        set('customPhrasesOpenDesc', copy.openDesc);
        set('customPhrasesTitle', copy.title);
        set('customPhrasesSubtitle', copy.subtitle);
        set('customPhrasesMoodLabel', copy.mood);
        set('customPhrasesCategoryLabel', copy.category);
        set('customPhrasesTextLabel', copy.phrase);
        set('addCustomPhrase', copy.add);
        set('customPhrasesListTitle', copy.listTitle);
        set('customPhrasesListHint', copy.listHint);
        const input = DOM('customPhrasesInput');
        if (input) input.placeholder = copy.placeholder;
        const closeButton = DOM('closeCustomPhrases');
        if (closeButton) closeButton.setAttribute('aria-label', copy.back);

        const moodLabels = translations[this.settings.language] || translations.en;
        const moodNames = {
            friend: moodLabels.moodFriend,
            teaser: moodLabels.moodTeaser,
            trainer: moodLabels.moodTrainer,
            enemy: moodLabels.moodEnemy,
            rival: moodLabels.moodRival
        };
        const moodSelect = DOM('customPhrasesMood');
        if (moodSelect) {
            [...moodSelect.options].forEach(option => {
                if (moodNames[option.value]) option.textContent = moodNames[option.value];
            });
        }

        const categorySelect = DOM('customPhrasesCategory');
        if (categorySelect) {
            const selected = categorySelect.value || 'neutral';
            categorySelect.replaceChildren(...this._customPhraseCategories().map(([value, label]) => {
                const option = document.createElement('option');
                option.value = value;
                option.textContent = label;
                return option;
            }));
            categorySelect.value = this._customPhraseCategories().some(([value]) => value === selected) ? selected : 'neutral';
        }
    }

    _renderCustomPhrases() {
        if (!window.commentary) return;
        const mood = DOM('customPhrasesMood')?.value || 'friend';
        const category = DOM('customPhrasesCategory')?.value || 'neutral';
        const phrases = window.commentary.customPhrases?.[mood]?.[category] || [];
        const list = DOM('customPhrasesList');
        const copy = this._customPhrasesCopy();
        if (!list) return;
        list.replaceChildren();
        DOM('customPhrasesCount').textContent = String(phrases.length);

        if (!phrases.length) {
            const empty = document.createElement('div');
            empty.className = 'custom-phrases-empty';
            empty.textContent = copy.empty;
            list.appendChild(empty);
            return;
        }

        phrases.forEach((phrase, index) => {
            const row = document.createElement('div');
            row.className = 'custom-phrase-row';
            const text = document.createElement('p');
            text.textContent = phrase;
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'custom-phrase-remove';
            remove.textContent = copy.remove;
            remove.dataset.index = String(index);
            row.append(text, remove);
            list.appendChild(row);
        });
    }

    _setCustomPhrasesMessage(message, isError = false) {
        const el = DOM('customPhrasesMessage');
        if (!el) return;
        el.textContent = message;
        el.classList.toggle('error', isError);
    }

    initCustomPhrasesUI() {
        const layer = DOM('customPhrasesLayer');
        if (!layer || layer.dataset.initialized) return;
        layer.dataset.initialized = 'true';
        this._applyCustomPhrasesCopy();

        const open = () => {
            this._applyCustomPhrasesCopy();
            DOM('customPhrasesMood').value = this.settings.timerMood || 'friend';
            this._setCustomPhrasesMessage('');
            this._renderCustomPhrases();
            layer.classList.add('visible');
            layer.setAttribute('aria-hidden', 'false');
            setTimeout(() => DOM('customPhrasesInput')?.focus(), 180);
        };
        const close = () => {
            layer.classList.remove('visible');
            layer.setAttribute('aria-hidden', 'true');
            DOM('customPhrasesInput').value = '';
            this._setCustomPhrasesMessage('');
        };

        DOM('openCustomPhrases').addEventListener('click', open);
        DOM('closeCustomPhrases').addEventListener('click', close);
        DOM('customPhrasesMood').addEventListener('change', () => this._renderCustomPhrases());
        DOM('customPhrasesCategory').addEventListener('change', () => this._renderCustomPhrases());

        const addPhrase = async () => {
            const copy = this._customPhrasesCopy();
            const result = window.commentary?.addCustomPhrase(
                DOM('customPhrasesMood').value,
                DOM('customPhrasesCategory').value,
                DOM('customPhrasesInput').value
            );
            if (!result?.ok) {
                this._setCustomPhrasesMessage(copy[result?.reason] || copy.invalid, true);
                return;
            }
            DOM('customPhrasesInput').value = '';
            this._renderCustomPhrases();
            const synced = await window.AppSync?.pushCustomPhrasesNow?.();
            this._setCustomPhrasesMessage(`${copy.added}. ${synced ? copy.synced : copy.local}`);
        };

        DOM('addCustomPhrase').addEventListener('click', addPhrase);
        DOM('customPhrasesInput').addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                addPhrase();
            }
        });

        DOM('customPhrasesList').addEventListener('click', async (e) => {
            const button = e.target.closest('.custom-phrase-remove');
            if (!button) return;
            const copy = this._customPhrasesCopy();
            const result = window.commentary?.removeCustomPhrase(
                DOM('customPhrasesMood').value,
                DOM('customPhrasesCategory').value,
                Number(button.dataset.index)
            );
            if (!result?.ok) return;
            this._renderCustomPhrases();
            const synced = await window.AppSync?.pushCustomPhrasesNow?.();
            this._setCustomPhrasesMessage(`${copy.removed}. ${synced ? copy.synced : copy.local}`);
        });

        window.addEventListener('customphraseschange', () => this._renderCustomPhrases());
        this._closeCustomPhrases = close;
    }
});
