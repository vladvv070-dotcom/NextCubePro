/* ============================================================
   Next Cube Pro -- the commentator
   ============================================================ */

// Commentary System
class CommentarySystem {
    constructor() {
        this.lastCommentary = '';
        this.commentaryElement = document.getElementById('commentaryText');
        this.currentMood = 'friend'; // default mood

        // Load saved mood from localStorage
        const savedMood = AppStorage.getRaw('timerMood');
        if (savedMood) {
            this.currentMood = savedMood;
        }

        this.customPhrases = this._normalizeCustomPhrases(
            AppStorage.getJSON('customPhrases', {})
        );

    } // end of constructor

    // The phrases (commentary-data.js) are loaded after the timer, see later.js
    static MOODS = ['friend', 'teaser', 'trainer', 'enemy', 'rival'];
    get moods() { return window.COMMENTARY_MOODS; }
    get moodsEn() { return window.moodsEn; }

    setMood(mood) {
        if (CommentarySystem.MOODS.includes(mood)) {
            this.currentMood = mood;
            AppStorage.setRaw('timerMood', mood);
        }
    }

    getCommentary(context) {
        let category = 'neutral';

        // Determine category based on context
        if (context.isDelete) {
            category = 'delete';
        } else if (context.isDNF) {
            category = 'dnf';
        } else if (context.isPluTwo) {
            category = 'plus_two';
        } else if (context.isNewPB) {
            category = 'pb_single';
        } else if (context.isAverageImproved) {
            category = 'pb_average';
        } else if (context.isAverageWorsened) {
            category = 'worse_average';
        } else if (context.isTargetSuccess) {
            category = 'target_success';
        } else if (context.isTargetFail) {
            category = 'target_fail';
        } else if (context.isFast) {
            category = 'fast_time';
        } else if (context.isSlow) {
            category = 'slow_time';
        }

        // Get comments from current mood, in the current UI language (falls
        // back to Russian per-mood if that mood isn't translated yet)
        const moodComments = this.getMoodBank(this.currentMood);
        // target_success/target_fail currently only have phrase banks
        // written for the "friend" mood — fall back to friend's phrasing
        // (still respecting language) so other moods don't crash on a
        // category they haven't been written for yet.
        const defaultComments = moodComments[category]
            || this.getMoodBank('friend')[category]
            || this.moods.friend[category];
        const customComments = this.customPhrases?.[this.currentMood]?.[category] || [];
        const categoryComments = [...defaultComments, ...customComments];
        let comment;

        do {
            comment = categoryComments[Math.floor(Math.random() * categoryComments.length)];
        } while (comment === this.lastCommentary && categoryComments.length > 1);

        this.lastCommentary = comment;
        return comment;
    }

    // Returns the phrase bank for a given mood in the commentary language
    // (independent from the UI language — falls back to the UI language only
    // if the person hasn't explicitly picked a commentary language). Falls
    // back to Russian for any mood not yet present in moodsEn, so commentary
    // keeps working correctly while translation work is still in progress.
    getMoodBank(mood) {
        const s = window.settingsManager?.settings;
        const lang = s?.commentaryLanguage || s?.language;
        if (lang === 'en' && this.moodsEn && this.moodsEn[mood]) return this.moodsEn[mood];
        return this.moods[mood];
    }

    _normalizeCustomPhrases(value) {
        const result = {};
        const allowedCategories = new Set([
            'neutral', 'fast_time', 'slow_time', 'pb_single', 'pb_average',
            'worse_average', 'dnf', 'plus_two', 'delete', 'target_success', 'target_fail'
        ]);
        if (!value || typeof value !== 'object' || Array.isArray(value)) return result;

        for (const [mood, categories] of Object.entries(value)) {
            if (!CommentarySystem.MOODS.includes(mood) || !categories || typeof categories !== 'object' || Array.isArray(categories)) continue;
            for (const [category, phrases] of Object.entries(categories)) {
                if (!allowedCategories.has(category) || !Array.isArray(phrases)) continue;
                const clean = [...new Set(phrases
                    .filter(phrase => typeof phrase === 'string')
                    .map(phrase => phrase.trim())
                    .filter(Boolean)
                    .map(phrase => phrase.slice(0, 300))
                )].slice(0, 50);
                if (!clean.length) continue;
                if (!result[mood]) result[mood] = {};
                result[mood][category] = clean;
            }
        }
        return result;
    }

    setCustomPhrases(value, updatedAt = Date.now()) {
        this.customPhrases = this._normalizeCustomPhrases(value);
        AppStorage.setJSON('customPhrases', this.customPhrases);
        const numericUpdatedAt = Number(updatedAt);
        const safeUpdatedAt = Number.isFinite(numericUpdatedAt) && numericUpdatedAt >= 0
            ? numericUpdatedAt
            : Date.now();
        AppStorage.setRaw('customPhrasesUpdatedAt', String(safeUpdatedAt));
        window.dispatchEvent(new CustomEvent('customphraseschange'));
    }

    addCustomPhrase(mood, category, phrase) {
        const cleanPhrase = typeof phrase === 'string' ? phrase.trim().slice(0, 300) : '';
        const allowedCategories = this._customPhraseCategoriesSet || (this._customPhraseCategoriesSet = new Set([
            'neutral', 'fast_time', 'slow_time', 'pb_single', 'pb_average',
            'worse_average', 'dnf', 'plus_two', 'delete', 'target_success', 'target_fail'
        ]));
        if (!cleanPhrase || !CommentarySystem.MOODS.includes(mood) || !allowedCategories.has(category)) return { ok: false, reason: 'invalid' };

        const existing = this.customPhrases?.[mood]?.[category] || [];
        if (existing.includes(cleanPhrase)) return { ok: false, reason: 'duplicate' };
        const totalPhrases = Object.values(this.customPhrases).reduce((moodTotal, categories) =>
            moodTotal + Object.values(categories).reduce((total, phrases) => total + phrases.length, 0), 0);
        if (existing.length >= 50 || totalPhrases >= 500) return { ok: false, reason: 'limit' };

        const next = structuredClone(this.customPhrases);
        if (!next[mood]) next[mood] = {};
        if (!next[mood][category]) next[mood][category] = [];
        next[mood][category].push(cleanPhrase);
        const updatedAt = Date.now();
        this.setCustomPhrases(next, updatedAt);
        return { ok: true, updatedAt };
    }

    removeCustomPhrase(mood, category, index) {
        const existing = this.customPhrases?.[mood]?.[category];
        if (!Array.isArray(existing) || index < 0 || index >= existing.length) return { ok: false };

        const next = structuredClone(this.customPhrases);
        next[mood][category].splice(index, 1);
        if (!next[mood][category].length) delete next[mood][category];
        if (!Object.keys(next[mood]).length) delete next[mood];
        const updatedAt = Date.now();
        this.setCustomPhrases(next, updatedAt);
        return { ok: true, updatedAt };
    }

    show(context) {
        if (!this.moods) {
            this._waiting = context; // only the last one is worth saying
            Later.load('phrases').then(() => {
                if (this._waiting) this.show(this._waiting);
                this._waiting = null;
            }, () => {});
            return;
        }
        const comment = this.getCommentary(context);
        // [[name]] in a phrase is a picture from icons.css
        const html = escapeHtml(comment).replace(/\n/g, '<br>').replace(/\[\[([a-z-]+)\]\]/g, (_, name) => uiIcon(name));

        // Desktop commentary (left panel)
        this.commentaryElement.classList.remove('updating');
        void this.commentaryElement.offsetWidth; // Force reflow
        this.commentaryElement.classList.add('updating');

        this._typeCommentary(html);
    }

    // Types the commentary out character-by-character with a blinking
    // cursor, like someone is typing it live. Tags (e.g. <br>) are
    // inserted atomically so markup never gets split mid-tag.
    _typeCommentary(html) {
        if (this._typeTimer) {
            clearTimeout(this._typeTimer);
            this._typeTimer = null;
        }

        const tokens = html.match(/<br>|<span[^>]*><\/span>|&[^;\s]+;|[^<]/gu) || [];
        this.commentaryElement.innerHTML = '';
        const cursor = document.createElement('span');
        cursor.className = 'typing-cursor';
        this.commentaryElement.appendChild(cursor);

        let i = 0;
        const typeNext = () => {
            if (i < tokens.length) {
                cursor.insertAdjacentHTML('beforebegin', tokens[i]);
                i++;
                const delay = 18 + Math.random() * 28;
                this._typeTimer = setTimeout(typeNext, delay);
            } else {
                this._typeTimer = setTimeout(() => {
                    if (cursor && cursor.parentNode) cursor.remove();
                }, 500);
            }
        };
        typeNext();
    }
}
