/* Global leaderboard client. The write token stays inside the Cloudflare Worker. */
(function () {
    'use strict';
    const API_URL = 'https://nextcubepro-leaderboard-api.vladvv070.workers.dev';
    const PAGE_SIZE = 5;
    // Every publication costs Redis commands: 6, plus 8 for each changed puzzle.
    // So it goes out at most once in 10 minutes, and preferably after the player
    // has finished. A new PB (or a corrected one) does not wait for that.
    const PUBLISH_INTERVAL_MS = 10 * 60 * 1000;
    const PUBLISH_IDLE_MS = 90 * 1000;
    const RECORD_DELAY_MS = 10 * 1000;
    // Boards already seen are shown again without a request for this long.
    const CACHE_MS = 30 * 1000;
    const PUZZLES = ['2x2', '3x3', '4x4', '5x5', '6x6', '7x7', 'pyraminx', 'megaminx', 'skewb'];
    const I18N = {
        ru: {
            menu: 'Таблица лидеров',
            title: 'Таблица лидеров',
            rating: 'Рейтинг',
            puzzle: 'Головоломка',
            average: 'Среднее',
            player: 'Игрок',
            result: 'Результат',
            empty: 'В этом рейтинге пока никого нет',
            loading: 'Загрузка рейтинга…',
            offline: 'Таблица лидеров временно недоступна',
            setup: 'Сначала укажите адрес Cloudflare Worker в leaderboard.js',
            login: 'Войдите в аккаунт, чтобы отправить свой результат',
            groups: {
                coins: 'По монетам',
                streak: 'Ударный режим',
                totalSolves: 'Всего сборок',
                trainingTime: 'Время в таймере',
                pb: 'Лучшие единичные (PB Single)',
                best: 'Лучшие средние',
                current: 'Текущие средние'
            },
            contexts: {
                coins: 'Глобальный рейтинг по балансу монет',
                streak: 'Текущая непрерывная серия тренировок',
                totalSolves: 'Все сохранённые сборки аккаунта',
                trainingTime: 'Промежутки между сборками до 10 минут',
                pb: 'Лучший единичный результат',
                best: 'Лучшее среднее за всю историю',
                current: 'Среднее последних сборок'
            },
            units: { coins: ' монет', days: ' дн.', solves: ' сборок', min: 'мин', hour: 'ч' }
        },
        en: {
            menu: 'Leaderboard',
            title: 'Leaderboard',
            rating: 'Rating',
            puzzle: 'Puzzle',
            average: 'Average',
            player: 'Player',
            result: 'Result',
            empty: 'No players in this rating yet',
            loading: 'Loading leaderboard…',
            offline: 'Leaderboard is temporarily unavailable',
            setup: 'Set your Cloudflare Worker URL in leaderboard.js first',
            login: 'Sign in to publish your result',
            groups: {
                coins: 'Coins',
                streak: 'Streak',
                totalSolves: 'Total Solves',
                trainingTime: 'Time in Timer',
                pb: 'PB Single',
                best: 'Best Averages',
                current: 'Current Averages'
            },
            contexts: {
                coins: 'Global ranking by coin balance',
                streak: 'Current uninterrupted training streak',
                totalSolves: 'All saved solves on the account',
                trainingTime: 'Time gaps between solves up to 10 minutes',
                pb: 'Best single result',
                best: 'Best average in full history',
                current: 'Average of the latest solves'
            },
            units: { coins: ' coins', days: ' days', solves: ' solves', min: 'min', hour: 'h' }
        }
    };

    class LeaderboardClient {
        constructor() {
            this.group = 'coins';
            this.puzzle = '3x3';
            this.average = 'ao5';
            this.page = 0;
            this.publishTimer = null;
            this.publishDue = 0;
            this.publishRetry = false;
            this.publishing = false;
            this.changedAt = 0;
            this.firstChangeAt = 0;
            this.loadId = 0;
            this.cache = new Map();
        }
        t() {
            return I18N[(window.getLang?.() || document.documentElement.lang) === 'ru' ? 'ru' : 'en'];
        }
        el(id) { return document.getElementById(id); }
        configured() { return !API_URL.includes('YOUR-SUBDOMAIN'); }
        init() {
            this._bind();
            this.translate();
            this._renderFilters();
            window.addEventListener('languagechange', () => {
                this.translate();
                this._renderFilters();
                if (this.visible()) this.load();
            });
            window.addEventListener('sync-status', e => {
                if (e.detail?.state === 'synced') this.schedulePublish(900);
            });
            window.addEventListener('timerdatachange', () => this._changed());
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden' && this.firstChangeAt) this.publish({ leaving: true });
            });
        }
        _bind() {
            this.el('fireMenuLeaderboard')?.addEventListener('click', () => this.open());
            this.el('leaderboardClose')?.addEventListener('click', () => this.close());
            this.el('leaderboardOverlay')?.addEventListener('click', e => {
                if (e.target.id === 'leaderboardOverlay') this.close();
            });
            this.el('leaderboardGroup')?.addEventListener('change', e => {
                this.group = e.target.value;
                this.page = 0;
                this._renderFilters();
                this.load();
            });
            this.el('leaderboardPuzzle')?.addEventListener('change', e => {
                this.puzzle = e.target.value;
                this.page = 0;
                this.load();
            });
            this.el('leaderboardAverage')?.addEventListener('change', e => {
                this.average = e.target.value;
                this.page = 0;
                this.load();
            });
            this.el('leaderboardPrev')?.addEventListener('click', () => {
                if (this.page) {
                    this.page--;
                    this.load();
                }
            });
            this.el('leaderboardNext')?.addEventListener('click', () => { this.page++; this.load(); });
        }
        visible() {
            return this.el('leaderboardOverlay')?.classList.contains('visible');
        }
        open() {
            this.el('fireMenuDropdown')?.classList.remove('visible');
            this.el('leaderboardOverlay')?.classList.add('visible');
            this.translate();
            this._renderFilters();
            this.load();
            this.schedulePublish(50);
        }
        close() { this.el('leaderboardOverlay')?.classList.remove('visible'); }
        translate() {
            const t = this.t(), set = (id, v) => { if (this.el(id)) this.el(id).textContent = v; };
            set('leaderboardMenuLabel', t.menu);
            set('leaderboardTitle', t.title);
            set('leaderboardGroupLabel', t.rating);
            set('leaderboardPuzzleLabel', t.puzzle);
            set('leaderboardAverageLabel', t.average);
            set('leaderboardPlayerLabel', t.player);
            set('leaderboardResultLabel', t.result);
        }
        _setOptions(select, items, value) {
            if (!select) return;
            select.innerHTML = items.map(([v, l]) => `<option value="${v}" ${v===value?'selected':''}>${l}</option>`).join('');
        }
        _renderFilters() {
            const t = this.t();
            this._setOptions(this.el('leaderboardGroup'), Object.entries(t.groups), this.group);
            this._setOptions(this.el('leaderboardPuzzle'), PUZZLES.map(p => [p, this._puzzleName(p)]), this.puzzle);
            const averages = this.group === 'current' ? ['ao5', 'ao12', 'ao100'] : ['ao5', 'ao12', 'ao50', 'ao100'];
            if (!averages.includes(this.average)) this.average = 'ao5';
            this._setOptions(
                this.el('leaderboardAverage'),
                averages.map(v => [v, v.replace('ao', 'Ao')]),
                this.average
            );
            const puzzleNeeded = ['pb', 'best', 'current'].includes(this.group);
            this.el('leaderboardPuzzleField')?.classList.toggle('hidden', !puzzleNeeded);
            this.el('leaderboardAverageField')?.classList.toggle('hidden', !['best', 'current'].includes(this.group));
            if (this.el('leaderboardContext')) this.el('leaderboardContext').textContent = t.contexts[this.group] || '';
        }
        _puzzleName(p) {
            const names = { pyraminx: 'Pyraminx', megaminx: 'Megaminx', skewb: 'Skewb' };
            return names[p] || p.replace(/^(\d)x\d$/, '$1x$1x$1');
        }
        board() {
            if (['coins', 'streak', 'totalSolves', 'trainingTime'].includes(this.group)) return this.group;
            if (this.group === 'pb') return `pb:${this.puzzle}`;
            return `${this.group}:${this.puzzle}:${this.average}`;
        }
        async load() {
            const list = this.el('leaderboardList'), status = this.el('leaderboardStatus');
            if (!list) return;
            if (!this.configured()) {
                list.innerHTML = `<div class="leaderboard-empty">${this.t().setup}</div>`;
                this._pageState(0);
                return;
            }
            const loadId = ++this.loadId; // a slower, older answer must not replace a newer one
            const cacheKey = `${this.board()}|${this.page}`, known = this.cache.get(cacheKey);
            if (known && Date.now() - known.at < CACHE_MS) {
                status?.classList.add('hidden');
                this.renderRows(known.data.rows || []);
                this._pageState(known.data.total || 0);
                return;
            }
            list.innerHTML = Array.from({ length: 5 }, () => '<div class="leaderboard-row leaderboard-skeleton"></div>').join('');
            status?.classList.add('hidden');
            try {
                const url = new URL(`${API_URL}/leaderboard`);
                url.searchParams.set('board', this.board());
                url.searchParams.set('limit', PAGE_SIZE);
                url.searchParams.set('offset', this.page * PAGE_SIZE);
                const response = await fetch(url);
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const data = await response.json();
                this.cache.set(cacheKey, { at: Date.now() - (Number(data.age) || 0), data });
                if (loadId !== this.loadId) return;
                this.renderRows(data.rows || []);
                this._pageState(data.total || 0);
            } catch (error) {
                if (loadId !== this.loadId) return;
                console.warn('Leaderboard load failed', error);
                list.innerHTML = `<div class="leaderboard-empty">${this.t().offline}</div>`;
                this._pageState(0);
            }
        }
        renderRows(rows) {
            const list = this.el('leaderboardList');
            if (!rows.length) {
                list.innerHTML = `<div class="leaderboard-empty">${this.t().empty}</div>`;
                return;
            }
            list.innerHTML = rows.map((row, index) => {
                const title = window.progression?.getTitle?.(row.titleId);
                const titleMarkup = title ? window.progression._titleMarkup(title) : '';
                return `<article class="leaderboard-row rank-${row.rank}" style="--leaderboard-row-index:${index}"><span class="leaderboard-rank">${row.rank}</span><div class="leaderboard-player"><strong class="leaderboard-name">${escapeHtml(row.nickname||'Cuber')}</strong><span class="leaderboard-user-title">${titleMarkup}</span></div><strong class="leaderboard-result">${this.formatResult(row.score)}</strong></article>`;
            }).join('');
            window.progression?.fitTitleElements?.(list);
        }
        _pageState(total) {
            const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
            if (this.page >= pages) this.page = Math.max(0, pages - 1);
            this.el('leaderboardPage').textContent = `${this.page+1} / ${pages}`;
            this.el('leaderboardPrev').disabled = this.page === 0;
            this.el('leaderboardNext').disabled = this.page + 1 >= pages;
        }
        formatResult(score) {
            const n = Number(score) || 0, t = this.t();
            if (this.group === 'coins') return `${Math.round(n).toLocaleString()}${t.units.coins}`;
            if (this.group === 'streak') return `${Math.round(n)}${t.units.days}`;
            if (this.group === 'totalSolves') return `${Math.round(n).toLocaleString()}${t.units.solves}`;
            if (this.group === 'trainingTime') return this._duration(n);
            return this._time(n);
        }
        _time(seconds) {
            if (!Number.isFinite(seconds)) return '—';
            const m = Math.floor(seconds / 60), s = (seconds % 60).toFixed(2).padStart(5, '0');
            return m ? `${m}:${s}` : s;
        }
        _duration(ms) {
            const minutes = Math.round(ms / 60000);
            if (minutes < 60) return `${minutes} ${this.t().units.min}`;
            const hours = Math.floor(minutes / 60), rest = minutes % 60;
            return `${hours} ${this.t().units.hour} ${rest} ${this.t().units.min}`;
        }
        schedulePublish(delay = 1200, isRetry = false) {
            clearTimeout(this.publishTimer);
            this.publishRetry = isRetry;
            this.publishDue = Date.now() + delay;
            this.publishTimer = setTimeout(() => {
                this.publishTimer = null;
                this.publish({ isRetry });
            }, delay);
        }
        // Looks for a new PB 10 seconds after a change: time for a +2 or DNF.
        _changed() {
            this.changedAt = Date.now();
            this.firstChangeAt ||= this.changedAt;
            if (!this.publishTimer || this.publishDue > this.changedAt + RECORD_DELAY_MS)
                this.schedulePublish(RECORD_DELAY_MS);
        }
        // What the leaderboard has from this account: { payload, partial, at, dirty }
        _sigKey(uid) { return `leaderboardLastSig:${uid}`; }
        _sent(uid) {
            const saved = this._unstored?.uid === uid ? this._unstored.state : AppStorage.getJSON(this._sigKey(uid));
            return saved?.payload?.puzzles ? saved : null;
        }
        // With a full localStorage it is kept in memory, or every solve would send everything.
        _remember(uid, state) {
            this._unstored = AppStorage.setJSON(this._sigKey(uid), state) ? null : { uid, state };
        }
        // Differences from what was sent last. A puzzle once seen as changed stays
        // in "dirty" until it is sent, even if the change is undone here: another
        // device may have published it in the meantime.
        _changes(payload, sent) {
            const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), dirty = new Set(sent?.dirty || []);
            if (!sent) return { dirty: ['common', ...PUZZLES], record: true };
            const { puzzles, ...common } = payload, { puzzles: oldPuzzles, ...oldCommon } = sent.payload;
            if (!same(common, oldCommon)) dirty.add('common');
            for (const puzzle of PUZZLES) if (!same(puzzles[puzzle], oldPuzzles[puzzle])) dirty.add(puzzle);
            return { dirty: [...dirty], record: PUZZLES.some(p => puzzles[p]?.pb !== oldPuzzles[p]?.pb) };
        }
        // How long an ordinary change still has to wait.
        _publishWait(sent) {
            const now = Date.now(),
                settled = this.firstChangeAt
                    ? Math.min(this.changedAt + PUBLISH_IDLE_MS, this.firstChangeAt + PUBLISH_INTERVAL_MS)
                    : 0;
            const at = Math.min(Number(sent.at) || 0, now); // a clock set back must not block it for long
            return Math.max(at + PUBLISH_INTERVAL_MS, settled) - now;
        }
        // Only after a complete sync: before it this device may not have the whole
        // history yet, and its numbers would replace the real ones. A sync that
        // finishes later starts the publication itself ('synced' above).
        async publish({ isRetry = false, leaving = false } = {}) {
            if (!this.configured() || !window.timer || !window.CubeAuth?.getCurrentUser?.()) return false;
            if (!window.AppSync?.hasSynced?.() || navigator.onLine === false) return false;
            if (this.publishing) {
                if (!leaving) this.schedulePublish(RECORD_DELAY_MS);
                return false;
            }
            // Counting a long history must not disturb a solve in progress.
            if (window.timer.isRunning && !leaving) {
                this.schedulePublish(2000, isRetry);
                return false;
            }
            const uid = window.CubeAuth.getCurrentUser().uid;
            if (AppStorage.getRaw(`accountDeletionPending:${uid}`)) return false;
            this.publishing = true;
            try {
                const payload = this.metrics(),
                    sent = this._sent(uid),
                    { dirty, record } = this._changes(payload, sent);
                if (!dirty.length) {
                    this.firstChangeAt = 0;
                    return true;
                }
                if (sent && dirty.length !== (sent.dirty || []).length) this._remember(uid, { ...sent, dirty });
                const wait = record || isRetry ? 0 : this._publishWait(sent);
                if (wait > 0 && !(leaving && Date.now() - sent.at >= PUBLISH_INTERVAL_MS)) {
                    if (!leaving) this.schedulePublish(wait);
                    return false;
                }
                // Unchanged puzzles are left out only if the Worker understands that:
                // an older one would erase their results.
                const partial = !!sent?.partial;
                const body = partial
                    ? {
                        ...payload,
                        puzzles: Object.fromEntries(PUZZLES.filter(p => dirty.includes(p)).map(p => [
                            p,
                            payload.puzzles[p]
                        ]))
                    }
                    : payload;
                const changedAt = this.changedAt, token = await window.CubeAuth.getIdToken();
                const response = await fetch(`${API_URL}/publish`, {
                    method: 'POST',
                    keepalive: leaving,
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                    body: JSON.stringify(body)
                });
                // The Worker takes one publication in 8 seconds. Try once more, then leave it to the next change.
                if (response.status === 429 && !isRetry) {
                    this.schedulePublish(RECORD_DELAY_MS, true);
                    return false;
                }
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                const answer = await response.json().catch(() => ({}));
                if (partial && !answer.partial) { // the Worker was rolled back: send everything again
                    this._remember(uid, null);
                    this.schedulePublish(RECORD_DELAY_MS);
                    return false;
                }
                this._remember(uid, { payload, partial: !!answer.partial, at: Date.now(), dirty: [] });
                if (this.changedAt === changedAt) this.firstChangeAt = 0;
                this.cache.clear();
                if (this.visible()) this.load();
                return true;
            } catch (error) {
                console.warn('Leaderboard publish failed', error);
                return false;
            } finally { this.publishing = false; }
        }
        async deleteRemoteAccount() {
            if (!this.configured() || !window.CubeAuth?.getCurrentUser?.())
                throw Object.assign(new Error('auth-required'), { code: 'auth-required' });
            const token = await window.CubeAuth.getIdToken();
            const response = await fetch(`${API_URL}/delete-account`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) {
                let detail = '';
                try { detail = (await response.json()).error || ''; } catch (_) {}
                throw Object.assign(new Error(detail || `HTTP ${response.status}`), {
                    code: `worker-${response.status}`
                });
            }
            return response.json();
        }
        // A result that does not exist yet is left out: sent as null, the server
        // would read it as a time of 0.00 and put the player on top.
        // Solves timed by the camera are not exact enough and stay out.
        metrics() {
            const sessions = Object.values(window.timer.sessions || {}), stamps = [], byPuzzle = {};
            sessions.forEach(session => (session.solves || []).forEach(solve => {
                if (solve.camera) return;
                const at = Number(solve.timestamp) || 0;
                stamps.push(at);
                (byPuzzle[session.discipline || '3x3'] ||= []).push({ at, result: CubeStats.result(solve) });
            }));
            stamps.sort((a, b) => a - b);
            let trainingTime = 0;
            for (let i = 1; i < stamps.length; i++) {
                const gap = stamps[i] - stamps[i - 1];
                if (gap > 0 && gap <= 600000) trainingTime += gap;
            }
            const puzzles = {};
            for (const puzzle of PUZZLES) {
                const results = (byPuzzle[puzzle] || []).sort((a, b) => b.at - a.at).map(x => x.result); // newest first
                const stats = { best: {}, current: {} }, pb = CubeStats.min(results);
                if (pb) stats.pb = pb;
                for (const count of [5, 12, 50, 100]) {
                    if (results.length < count) break;
                    const averages = CubeStats.rolling(results, count), best = CubeStats.min(averages);
                    if (best) stats.best[`ao${count}`] = best;
                    if (count !== 50 && averages[0]) stats.current[`ao${count}`] = averages[0];
                }
                puzzles[puzzle] = stats;
            }
            const streak = window.timer._calculateStreakMetrics?.().current || 0,
                user = window.CubeAuth.getCurrentUser(),
                local = AppStorage.getJSON('authUser') || {};
            const nickname = [local.nickname, user.displayName].find(name => name && name !== user.email) || 'Cuber';
            return {
                nickname,
                titleId: window.progression?.state?.equippedTitle || null,
                global: { coins: window.progression?.coins || 0, streak, totalSolves: stamps.length, trainingTime },
                puzzles
            };
        }
    }
    window.addEventListener('timer-ready', () => {
        window.leaderboard = new LeaderboardClient();
        window.leaderboard.init();
    });
})();
