/* ============================================================
   Next Cube Pro -- import and export of solves
   ============================================================ */

extendClass(CubeTimer, class {
    exportData() {
        const data = {
            sessions: this.sessions,
            currentSessionId: this.currentSessionId,
            exportDate: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `next-cube-pro-all-sessions-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    // ════════════════════════════════════════════════════════════
    // Import / Export — unified multi-timer system
    // ════════════════════════════════════════════════════════════
    //
    // All formats below were verified against real source code (not guessed):
    //   - csTimer:      cs0x7f/cstimer (JSON wrapped in .txt)
    //   - CubeDesk:     kash/cubedesk (DataSettings.tsx export + cstimer.ts import)
    //   - Twisty Timer: aricneto/TwistyTimer (MainActivity.java CSV export/import)
    //   - Last Cube X:  closed-source iOS app with no public spec. Export uses the
    //     csTimer format (per product instructions); import uses a best-effort,
    //     defensive CSV parser since the exact column layout isn't publicly documented.

    openImportExportModal() {
        DOM('importExportOverlay').classList.add('visible');
    }

    _escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = String(str);
        return div.innerHTML;
    }

    _ieT() {
        const lang = getLang();
        return translations[lang] || translations.en;
    }

    // ─── Shared helpers ──────────────────────────────
    _maybeParseJson(v) {
        if (typeof v !== 'string') return v;
        try { return JSON.parse(v); } catch (e) { return v; }
    }

    // Opens a file picker with no `accept` filter (some Android pickers hide
    // non-media files entirely when given a narrow/broad type list — see prior
    // fix history) and hands the raw text to the given callback.
    _pickFile(onText) {
        const input = document.createElement('input');
        input.type = 'file';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (event) => {
                const text = String(event.target.result).replace(/^\uFEFF/, '');
                onText(text, file.name);
            };
            reader.readAsText(file);
        };
        input.click();
    }

    // Tries to write directly into the folder the user picked for auto-export
    // (desktop Chrome/Edge/Opera only — the File System Access API has no
    // mobile support at all, Android has no matching system picker). Falls
    // back to a normal browser download everywhere else, which lands in the
    // Downloads folder like any other file — this is the only option on phones.
    async _downloadFile(filename, content, mime) {
        const dirHandle = await this._getAutoExportDirHandle();
        if (dirHandle) {
            try {
                const perm = await dirHandle.queryPermission({ mode: 'readwrite' });
                if (perm === 'granted') {
                    const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
                    const writable = await fileHandle.createWritable();
                    await writable.write(content);
                    await writable.close();
                    return;
                }
            } catch (e) {
                // Fall through to the normal download below (e.g. permission was
                // revoked, or the folder was moved/deleted since it was picked).
            }
        }

        const blob = new Blob([content], { type: mime || 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    }

    // ─── Auto-export folder handle (IndexedDB) ──────────────
    // FileSystemDirectoryHandle objects can't go in localStorage (not JSON),
    // but IndexedDB supports storing them directly via structured clone.
    _autoExportDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open('firecube-autoexport', 1);
            req.onupgradeneeded = () => req.result.createObjectStore('handles');
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
    }

    async _saveAutoExportDirHandle(handle) {
        const db = await this._autoExportDB();
        return new Promise((resolve, reject) => {
            const tx = db.transaction('handles', 'readwrite');
            tx.objectStore('handles').put(handle, 'dir');
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    }

    async _getAutoExportDirHandle() {
        if (!window.settingsManager?.settings?.autoExportUseFolder) return null;
        if (!('indexedDB' in window)) return null;
        try {
            const db = await this._autoExportDB();
            return await new Promise((resolve) => {
                const tx = db.transaction('handles', 'readonly');
                const req = tx.objectStore('handles').get('dir');
                req.onsuccess = () => resolve(req.result || null);
                req.onerror = () => resolve(null);
            });
        } catch (e) {
            return null;
        }
    }

    async _clearAutoExportDirHandle() {
        if (!('indexedDB' in window)) return;
        try {
            const db = await this._autoExportDB();
            const tx = db.transaction('handles', 'readwrite');
            tx.objectStore('handles').delete('dir');
        } catch (e) { /* ignore */ }
    }

    // ─── Auto-export trigger ──────────────
    // Called after every solve is saved; fires the configured export once
    // the current session's solve count is a multiple of the chosen interval.
    _maybeAutoExport() {
        const s = window.settingsManager?.settings;
        if (!s || !s.autoExportEnabled) return;

        const every = parseInt(s.autoExportEvery, 10);
        if (!every || every <= 0) return;

        const session = this.sessions[this.currentSessionId];
        if (!session || session.solves.length === 0) return;
        if (session.solves.length % every !== 0) return;

        switch (s.autoExportFormat) {
            case 'cstimer': this._exportToCstimerFormat('firecube_autoexport'); break;
            case 'cubedesk': this._exportToCubeDeskFormat(); break;
            case 'twistytimer': this._exportToTwistyTimerFormat(); break;
            default: this.exportData(); break; // 'firecube' / anything unrecognized
        }
    }

    // Takes generic parsed sessions — [{ name, disciplineRaw, discipline, unmapped, solves }] —
    // creates real sessions in this app, and shows the result modal.
    // `timerLabel` is used both for the modal title and to prefix session names.
    _finishImport(timerLabel, parsedSessions) {
        if (!parsedSessions || parsedSessions.length === 0) {
            alert(tr('importNothingFound', { timer: timerLabel }));
            return;
        }

        const newSessionIds = [];
        const sessionBreakdown = [];
        const warnings = [];
        let importedSolves = 0, skipped = 0;
        const existingSolveIds = new Set();
        Object.values(this.sessions || {}).forEach(session => (session?.solves || []).forEach(solve => {
            if (solve?.id) existingSolveIds.add(solve.id);
        }));

        for (const ps of parsedSessions) {
            if (!ps.solves || ps.solves.length === 0) continue;

            const uniqueSolves = ps.solves.filter(solve => {
                if (!solve?.id) return true;
                if (existingSolveIds.has(solve.id)) { skipped++; return false; }
                existingSolveIds.add(solve.id);
                return true;
            });
            if (!uniqueSolves.length) continue;

            uniqueSolves.sort((a, b) => b.timestamp - a.timestamp);
            importedSolves += uniqueSolves.length;
            skipped += ps.skipped || 0;

            const fullName = `${timerLabel}: ${ps.name}`;
            const id = `session-imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            this.sessions[id] = {
                id,
                name: fullName,
                solves: uniqueSolves,
                isDefault: false,
                discipline: ps.discipline || '3x3',
                createdAt: Date.now()
            };
            newSessionIds.push(id);
            sessionBreakdown.push({ name: fullName, count: uniqueSolves.length });

            if (ps.unmapped) {
                const t = this._ieT();
                const tmpl = t.sessionMarkedAs3x3 || '{session} ({puzzle}) is marked as 3x3';
                warnings.push(tmpl
                    .replace('{session}', ps.name)
                    .replace('{puzzle}', ps.disciplineRaw || '?'));
            }
        }

        if (newSessionIds.length === 0) {
            alert(tr('importNothingFound', { timer: timerLabel }));
            return;
        }

        this.currentSessionId = newSessionIds[0];
        this.saveSessions();
        this.updateUI();
        window.AppSync?.pushImportedSessions?.(newSessionIds.map(id => ({ sessionId: id, solves: this.sessions[id].solves })));

        this._showImportResult({ timerLabel, imported: importedSolves, skipped, sessions: sessionBreakdown, warnings });
    }

    // Shows the generic import summary modal: progress bar, per-session
    // breakdown, and "Session X (Puzzle) is marked as 3x3" style warnings.
    _showImportResult({ timerLabel, imported, skipped, sessions, warnings }) {
        const overlay = DOM('importResultOverlay');
        if (!overlay) return;

        const total = imported + skipped;
        const pct = total > 0 ? Math.round((imported / total) * 100) : 100;
        const t = this._ieT();

        document.getElementById('importResultBarFill').style.width = pct + '%';
        document.getElementById('importResultOkLabel').textContent =
            `${imported} ${t.cstImportedLabel || 'imported'}`;

        const skipRow = document.getElementById('importResultSkipRow');
        if (skipped > 0) {
            skipRow.style.display = 'flex';
            document.getElementById('importResultSkipLabel').textContent =
                `${skipped} ${t.cstSkippedLabel || 'skipped'}`;
        } else {
            skipRow.style.display = 'none';
        }

        const list = document.getElementById('importResultSessionsList');
        list.innerHTML = (sessions || []).map(s => `
            <div class="cst-import-session-row">
                <span class="name">${escapeHtml(s.name)}</span>
                <span class="count">+${s.count}</span>
            </div>
        `).join('');

        const warnList = document.getElementById('importResultWarningsList');
        warnList.innerHTML = (warnings || []).map(w => `
            <div class="cst-import-warning-row">${uiIcon('warning')} ${escapeHtml(w)}</div>
        `).join('');

        const titleTmpl = t.importCompleteTitle || '{timer} Import Complete';
        document.getElementById('importResultTitle').textContent = titleTmpl.replace('{timer}', timerLabel);
        overlay.classList.add('visible');
    }

    // Native Next Cube Pro JSON (the legacy internal key remains "firecube" for compatibility).
    _parseFireCubeJson(text) {
        const data = JSON.parse(text);
        const parsedSessions = [];

        if (data.sessions) {
            for (const key of Object.keys(data.sessions)) {
                const s = data.sessions[key];
                if (!s || !Array.isArray(s.solves) || s.solves.length === 0) continue;
                parsedSessions.push({
                    name: s.name || key,
                    discipline: s.discipline || '3x3',
                    solves: s.solves.map(sv => ({ ...sv }))
                });
            }
        } else if (Array.isArray(data.solves)) {
            parsedSessions.push({ name: 'Imported', discipline: '3x3', solves: data.solves });
        }

        return parsedSessions;
    }

    // ─── csTimer (.txt, JSON-wrapped) ──────────────
    // { properties: { sessionData: {...} }, session1: [...], session2: [...] }
    // Each solve: [[penalty, timeMs], scramble, comment, unixTimestampSeconds]
    //   penalty: 0 = clean, 2000 = +2, -1 = DNF
    _cstScrambleTypeToDiscipline(scrType) {
        const map = {
            '222': '2x2', '222so': '2x2', '222o': '2x2',
            '333': '3x3', '333ni': '3x3', '333fm': '3x3', '333oh': '3x3', '333custom': '3x3',
            '444': '4x4', '444bld': '4x4', '444wca': '4x4', '444ni': '4x4',
            '555': '5x5', '555wca': '5x5', '555ni': '5x5',
            '666': '6x6', '777': '7x7',
            'pyram': 'pyraminx', 'skewb': 'skewb',
            'minx': 'megaminx', 'mgmp': 'megaminx'
        };
        return map[scrType] || null;
    }

    _cstParseSolve(raw) {
        if (!Array.isArray(raw) || raw.length < 2) return null;
        const first = raw[0];
        const [pen, timeMs] = Array.isArray(first) ? first : [0, first];
        if (typeof timeMs !== 'number' || isNaN(timeMs)) return null;

        const scramble = typeof raw[1] === 'string' ? raw[1].trim() : '';
        const ts = (typeof raw[3] === 'number' && raw[3] > 0) ? raw[3] * 1000 : Date.now();
        const dnf = pen === -1;
        const penalty = (!dnf && pen > 0) ? pen / 1000 : null;

        return {
            id: `s_cst_${ts}_${Math.random().toString(36).slice(2, 7)}`,
            time: Math.max(0, timeMs) / 1000,
            timestamp: ts,
            scramble,
            penalty,
            dnf
        };
    }

    _parseCstimerTxt(text) {
        const data = JSON.parse(text);

        let sessionMeta = {};
        const props = this._maybeParseJson(data.properties);
        if (props && props.sessionData) {
            sessionMeta = this._maybeParseJson(props.sessionData) || {};
        }

        const sessionKeyRe = /^session(\d+)$/;
        const parsedSessions = [];

        for (const key of Object.keys(data)) {
            const m = key.match(sessionKeyRe);
            if (!m) continue;
            const num = m[1];

            const rawSolves = this._maybeParseJson(data[key]);
            if (!Array.isArray(rawSolves) || rawSolves.length === 0) continue;

            const meta = sessionMeta[num] || {};
            const name = meta.name || `Session ${num}`;
            const scrType = (meta.opt && meta.opt.scrType) || '333';
            const discipline = this._cstScrambleTypeToDiscipline(scrType);

            const solves = [];
            let sessionSkipped = 0;
            for (const rawSolve of rawSolves) {
                const s = this._cstParseSolve(rawSolve);
                if (s) solves.push(s); else sessionSkipped++;
            }
            if (solves.length === 0) continue;

            parsedSessions.push({
                name, solves, skipped: sessionSkipped,
                discipline: discipline || '3x3',
                disciplineRaw: scrType,
                unmapped: !discipline
            });
        }

        return parsedSessions;
    }

    // ─── CubeDesk (.txt/.json) ──────────────
    // { sessions: [{id, name, order}], solves: [{time, raw_time, cube_type, scramble,
    //   session_id, started_at, ended_at, dnf, plus_two, notes, ...}] }
    // `time` includes any +2 baked in (or is -1 for DNF); `raw_time` is the pre-penalty
    // seconds value, which is what we actually want to store.
    _cubeDeskTypeToDiscipline(cubeType) {
        const map = {
            '333': '3x3', '222': '2x2', '444': '4x4', '555': '5x5',
            '666': '6x6', '777': '7x7',
            'pyraminx': 'pyraminx', 'skewb': 'skewb', 'minx': 'megaminx'
        };
        return map[cubeType] || null;
    }

    _parseCubeDeskTxt(text) {
        const data = JSON.parse(text);
        if (!Array.isArray(data.solves)) throw new Error('Not a valid CubeDesk export');

        const nameById = {};
        (data.sessions || []).forEach(s => { nameById[s.id] = s.name; });

        const groups = {}; // key: session_id + cube_type
        for (const solve of data.solves) {
            if (typeof solve.raw_time !== 'number') continue;

            const cubeType = solve.cube_type || '333';
            const key = `${solve.session_id || 'default'}::${cubeType}`;
            if (!groups[key]) {
                const discipline = this._cubeDeskTypeToDiscipline(cubeType);
                groups[key] = {
                    name: `${nameById[solve.session_id] || solve.session_id || 'Session'} (${cubeType})`,
                    discipline: discipline || '3x3',
                    disciplineRaw: cubeType,
                    unmapped: !discipline,
                    solves: [],
                    skipped: 0
                };
            }

            const ts = typeof solve.started_at === 'number' ? solve.started_at : Date.now();
            groups[key].solves.push({
                id: `s_cd_${ts}_${Math.random().toString(36).slice(2, 7)}`,
                time: Math.max(0, solve.raw_time),
                timestamp: ts,
                scramble: solve.scramble || '',
                penalty: solve.plus_two ? 2 : null,
                dnf: !!solve.dnf
            });
        }

        return Object.values(groups);
    }

    // ─── Twisty Timer (.txt) ──────────────
    // Two shapes have been observed in the wild:
    //   1) Full backup (as documented in aricneto/TwistyTimer source): a comma
    //      header (cosmetic only) then ';'-delimited, '"'-quoted data rows:
    //      Puzzle,Category,Time(millis),Date(millis),Scramble,Penalty,Comment
    //      Penalty: 0 = none, 1 = +2 (already baked into Time), 2 = DNF
    //   2) A simpler "share/export" shape actually seen from real user files:
    //      no header at all, just 3 ';'-delimited quoted columns per line:
    //      "8.14";"R U2 F' ...";"2025-01-16T19:54:29.685+02:00"
    //      Time here is already plain decimal SECONDS, and there's no
    //      puzzle/penalty info in the file at all — the puzzle type has to be
    //      guessed from the filename (e.g. "Twisty_Timer_2x2.txt"), and every
    //      solve is treated as clean (no way to recover +2/DNF from this shape).
    _twistyTimerTypeToDiscipline(puzzle) {
        const map = {
            '222': '2x2', '333': '3x3', '444': '4x4', '555': '5x5',
            '666': '6x6', '777': '7x7',
            'pyra': 'pyraminx', 'skewb': 'skewb', 'mega': 'megaminx'
        };
        return map[(puzzle || '').toLowerCase()] || null;
    }

    // Best-effort puzzle-type guess from a filename like "Twisty_Timer_2x2.txt"
    // or "twisty timer pyraminx export.txt".
    _guessDisciplineFromFilename(fileName) {
        const name = (fileName || '').toLowerCase();
        // Using (?<!\d)...(?!\d) instead of \b: \b doesn't create a boundary
        // between "_" and a digit (underscore counts as a word character), so
        // "Twisty_Timer_2x2.txt" would otherwise fail to match "2x2".
        const patterns = [
            [/2x2x2|2x2|(?<!\d)222(?!\d)/, '2x2'],
            [/3x3x3|3x3|(?<!\d)333(?!\d)/, '3x3'],
            [/4x4x4|4x4|(?<!\d)444(?!\d)/, '4x4'],
            [/5x5x5|5x5|(?<!\d)555(?!\d)/, '5x5'],
            [/6x6x6|6x6|(?<!\d)666(?!\d)/, '6x6'],
            [/7x7x7|7x7|(?<!\d)777(?!\d)/, '7x7'],
            [/pyraminx|pyra/, 'pyraminx'],
            [/skewb/, 'skewb'],
            [/megaminx|mega/, 'megaminx']
        ];
        for (const [re, disc] of patterns) {
            if (re.test(name)) return disc;
        }
        return null;
    }

    _parseCsvLine(line, delimiter) {
        // Handles a single "quoted;fields" line (Twisty Timer / Cubic Timer style).
        const out = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
                if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
                else inQuotes = !inQuotes;
            } else if (ch === delimiter && !inQuotes) {
                out.push(cur); cur = '';
            } else {
                cur += ch;
            }
        }
        out.push(cur);
        return out;
    }

    _parseTwistyTimerTxt(text, fileName) {
        const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
        if (lines.length === 0) throw new Error('Empty Twisty Timer file');

        // Detect which shape we're dealing with by checking the column count
        // of the first data-looking line.
        const probeCols = this._parseCsvLine(lines[0], ';');

        if (probeCols.length >= 7) {
            // Shape 1: full backup, first line is a (comma) header to skip.
            return this._parseTwistyTimerFull(lines);
        }

        // Shape 2: simple 3-column "time;scramble;date" export, no header,
        // no puzzle/penalty info in the file itself.
        return this._parseTwistyTimerSimple(lines, fileName);
    }

    _parseTwistyTimerFull(lines) {
        const groups = {};
        for (let i = 1; i < lines.length; i++) {
            const cols = this._parseCsvLine(lines[i], ';');
            if (cols.length < 7) continue;

            const [puzzle, category, timeMs, dateMs, scramble, penaltyCode] = cols;
            const key = `${puzzle}::${category}`;
            if (!groups[key]) {
                const discipline = this._twistyTimerTypeToDiscipline(puzzle);
                groups[key] = {
                    name: category ? `${puzzle}-${category}` : puzzle,
                    discipline: discipline || '3x3',
                    disciplineRaw: puzzle,
                    unmapped: !discipline,
                    solves: [],
                    skipped: 0
                };
            }

            const timeNum = parseInt(timeMs, 10);
            if (isNaN(timeNum)) { groups[key].skipped++; continue; }

            const penalty = penaltyCode === '1' ? 2 : null; // already baked into timeMs
            const dnf = penaltyCode === '2';
            const ts = parseInt(dateMs, 10) || Date.now();

            groups[key].solves.push({
                id: `s_tt_${ts}_${Math.random().toString(36).slice(2, 7)}`,
                time: Math.max(0, timeNum - (penalty ? 2000 : 0)) / 1000,
                timestamp: ts,
                scramble: scramble || '',
                penalty,
                dnf
            });
        }

        return Object.values(groups);
    }

    _parseTwistyTimerSimple(lines, fileName) {
        const discipline = this._guessDisciplineFromFilename(fileName);
        const group = {
            name: fileName ? fileName.replace(/\.[^.]+$/, '') : 'Twisty Timer Import',
            discipline: discipline || '3x3',
            disciplineRaw: fileName || '?',
            unmapped: !discipline,
            solves: [],
            skipped: 0
        };

        for (const line of lines) {
            const cols = this._parseCsvLine(line, ';');
            if (cols.length < 3) { group.skipped++; continue; }

            const [timeStr, scramble, dateStr] = cols;
            const timeNum = parseFloat(timeStr);
            if (isNaN(timeNum) || timeNum <= 0) { group.skipped++; continue; }

            const ts = this._parseDateFlexible(dateStr) || Date.now();

            // This export shape carries no penalty/DNF information at all, so
            // every solve here is imported as clean.
            group.solves.push({
                id: `s_tt_${ts}_${Math.random().toString(36).slice(2, 7)}`,
                time: timeNum,
                timestamp: ts,
                scramble: scramble || '',
                penalty: null,
                dnf: false
            });
        }

        return [group];
    }

    _parseDateFlexible(str) {
        if (!str) return null;
        const n = Number(str);
        if (!isNaN(n) && n > 0) {
            // Could be seconds or already millis; treat as millis if it's a huge number.
            return n > 1e12 ? n : n * 1000;
        }
        const parsed = Date.parse(str);
        return isNaN(parsed) ? null : parsed;
    }

    // ─── Last Cube X (.csv) ──────────────
    // No public spec exists for this closed-source app, but a real user export
    // confirmed the actual shape: ';'-delimited, '"'-quoted, WITH a header that
    // closely mirrors Twisty Timer's own format:
    //   Puzzle;Session;Time(millis);Date(millis);Scramble;Penalty;Remark;Reconstruction
    // Time(millis) is plain integer milliseconds (NOT the ambiguous digit-entry
    // format used elsewhere in this app) — dividing by 1000 gives seconds
    // directly. Puzzle values are WCA long-form ("3x3x3", "Pyraminx", "Square-1"),
    // and Session is a separate, sometimes-translated display name (e.g. a user
    // can rename "Pyraminx" to "Пирамидка"). Penalty follows the same 0/1/2
    // convention as Twisty Timer (0 = none, 1 = +2 baked into Time, 2 = DNF),
    // given how closely the two header shapes match.
    //
    // If a file doesn't match this header, we fall back to a generic heuristic
    // column-sniffer so other Last Cube X versions/exports still have a chance.
    _lastCubeXPuzzleToDiscipline(puzzle) {
        const p = (puzzle || '').toLowerCase().trim();
        const map = {
            '2x2x2': '2x2', '2x2': '2x2',
            '3x3x3': '3x3', '3x3': '3x3',
            '4x4x4': '4x4', '4x4': '4x4',
            '5x5x5': '5x5', '5x5': '5x5',
            '6x6x6': '6x6', '6x6': '6x6',
            '7x7x7': '7x7', '7x7': '7x7',
            'pyraminx': 'pyraminx', 'skewb': 'skewb', 'megaminx': 'megaminx'
        };
        return map[p] || null;
    }

    _parseLastCubeXCsv(text) {
        const delimiter = text.includes(';') ? ';' : ',';
        const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
        if (lines.length === 0) throw new Error('Empty file');

        const header = this._parseCsvLine(lines[0], delimiter).map(h => h.trim().toLowerCase());
        const puzzleIdx = header.indexOf('puzzle');
        const sessionIdx = header.indexOf('session');
        const timeIdx = header.findIndex(h => h.startsWith('time'));
        const dateIdx = header.findIndex(h => h.startsWith('date'));
        const scrambleIdx = header.indexOf('scramble');
        const penaltyIdx = header.indexOf('penalty');
        const isMillis = timeIdx !== -1 && header[timeIdx].includes('millis');

        if (timeIdx !== -1 && puzzleIdx !== -1) {
            // Confirmed real shape (or close enough to it)
            return this._parseLastCubeXKnownShape(lines, delimiter, {
                puzzleIdx, sessionIdx, timeIdx, dateIdx, scrambleIdx, penaltyIdx, isMillis
            });
        }

        return this._parseLastCubeXHeuristic(lines, delimiter, header);
    }

    _parseLastCubeXKnownShape(lines, delimiter, idx) {
        const groups = {};

        for (let i = 1; i < lines.length; i++) {
            const cols = this._parseCsvLine(lines[i], delimiter);
            if (cols.length <= idx.timeIdx) continue;

            const rawPuzzle = cols[idx.puzzleIdx] || '3x3';
            const rawSession = idx.sessionIdx !== -1 ? cols[idx.sessionIdx] : rawPuzzle;
            const key = `${rawPuzzle}::${rawSession}`;

            if (!groups[key]) {
                const discipline = this._lastCubeXPuzzleToDiscipline(rawPuzzle);
                groups[key] = {
                    name: rawSession || rawPuzzle,
                    discipline: discipline || '3x3',
                    disciplineRaw: rawPuzzle,
                    unmapped: !discipline,
                    solves: [],
                    skipped: 0
                };
            }

            const rawTime = cols[idx.timeIdx];
            const timeNum = idx.isMillis ? parseInt(rawTime, 10) : parseFloat(rawTime);
            if (isNaN(timeNum)) { groups[key].skipped++; continue; }

            const penaltyCode = idx.penaltyIdx !== -1 ? cols[idx.penaltyIdx] : '0';
            const dnf = penaltyCode === '2';
            const penalty = (!dnf && penaltyCode === '1') ? 2 : null;
            const timeMs = idx.isMillis ? timeNum : Math.round(timeNum * 1000);
            const rawDate = idx.dateIdx !== -1 ? cols[idx.dateIdx] : null;
            const ts = this._parseDateFlexible(rawDate) || Date.now();

            groups[key].solves.push({
                id: `s_lcx_${ts}_${Math.random().toString(36).slice(2, 7)}`,
                time: Math.max(0, timeMs - (penalty ? 2000 : 0)) / 1000,
                timestamp: ts,
                scramble: idx.scrambleIdx !== -1 ? (cols[idx.scrambleIdx] || '') : '',
                penalty,
                dnf
            });
        }

        return Object.values(groups);
    }

    // Fallback for Last Cube X files that don't match the known header shape.
    _parseLastCubeXHeuristic(lines, delimiter, header) {
        const findCol = (...names) => header.findIndex(h => names.some(n => h.includes(n)));

        const timeIdx = findCol('time');
        const scrambleIdx = findCol('scramble');
        const dateIdx = findCol('date', 'created', 'timestamp');
        const penaltyIdx = findCol('penalty', '+2', 'plustwo');
        const dnfIdx = findCol('dnf');
        const puzzleIdx = findCol('puzzle', 'cube', 'type', 'event');

        const hasHeader = timeIdx !== -1;
        const startRow = hasHeader ? 1 : 0;

        const groups = {};
        let globalSkipped = 0;

        for (let i = startRow; i < lines.length; i++) {
            const cols = this._parseCsvLine(lines[i], delimiter);

            const rawTime = hasHeader ? cols[timeIdx] : cols[0];
            const rawScramble = hasHeader && scrambleIdx !== -1 ? cols[scrambleIdx] : cols[1];
            const rawDate = hasHeader && dateIdx !== -1 ? cols[dateIdx] : cols[2];
            const rawPuzzle = hasHeader && puzzleIdx !== -1 ? cols[puzzleIdx] : null;
            const rawDnf = hasHeader && dnfIdx !== -1 ? cols[dnfIdx] : null;
            const rawPenalty = hasHeader && penaltyIdx !== -1 ? cols[penaltyIdx] : null;

            const dnfFromColumn = /^(dnf|yes|true|1)$/i.test(String(rawDnf || '').trim());
            const timeText = String(rawTime || '').trim();
            const parsed = this._parseTimeInput(timeText);

            if (!parsed && !dnfFromColumn) { globalSkipped++; continue; }

            const puzzleKey = (rawPuzzle || '3x3').toLowerCase().trim();
            if (!groups[puzzleKey]) {
                const discipline = this._lastCubeXPuzzleToDiscipline(puzzleKey);
                groups[puzzleKey] = {
                    name: 'Last Cube X Import',
                    discipline: discipline || '3x3',
                    disciplineRaw: rawPuzzle || '3x3',
                    unmapped: !!rawPuzzle && !discipline,
                    solves: [],
                    skipped: 0
                };
            }

            const dnf = dnfFromColumn || (parsed && parsed.dnf);
            const penalty = !dnf && /^(\+2|yes|true|1)$/i.test(String(rawPenalty || '')) ? 2 : null;
            const ts = this._parseDateFlexible(rawDate) || Date.now();

            groups[puzzleKey].solves.push({
                id: `s_lcx_${ts}_${Math.random().toString(36).slice(2, 7)}`,
                time: (dnf || !parsed) ? 0 : parsed.time,
                timestamp: ts,
                scramble: rawScramble || '',
                penalty,
                dnf
            });
        }

        const result = Object.values(groups);
        if (result.length > 0) result[0].skipped = globalSkipped;
        return result;
    }

    // ════════════════════════════════════════════════════════════
    // Exporters — convert this app's data INTO another timer's format
    // ════════════════════════════════════════════════════════════

    _disciplineToCstScrType(discipline) {
        const map = {
            '2x2': '222so', '3x3': '333', '4x4': '444wca', '5x5': '555wca',
            '6x6': '666wca', '7x7': '777wca',
            'pyraminx': 'pyrso', 'skewb': 'skbso', 'megaminx': 'mgmp'
        };
        return map[discipline] || '333';
    }

    // Shared by "csTimer" and "Last Cube X" (which also accepts csTimer-format files).
    _exportToCstimerFormat(filenamePrefix) {
        const sessionData = {};
        const out = {};
        let idx = 0;

        for (const key of Object.keys(this.sessions)) {
            const session = this.sessions[key];
            idx++;
            sessionData[idx] = {
                name: session.name,
                opt: { scrType: this._disciplineToCstScrType(session.discipline) },
                rank: idx
            };

            out[`session${idx}`] = session.solves.map(s => {
                const penalty = s.dnf ? -1 : (s.penalty ? Math.round(s.penalty * 1000) : 0);
                return [
                    [penalty, Math.round(s.time * 1000)],
                    s.scramble || '',
                    '',
                    Math.round((s.timestamp || Date.now()) / 1000)
                ];
            });
        }

        out.properties = { sessionData: JSON.stringify(sessionData) };
        this._downloadFile(`${filenamePrefix}_${Date.now()}.txt`, JSON.stringify(out), 'text/plain');
    }

    _disciplineToCubeDeskType(discipline) {
        const map = {
            '2x2': '222', '3x3': '333', '4x4': '444', '5x5': '555',
            '6x6': '666', '7x7': '777',
            'pyraminx': 'pyraminx', 'skewb': 'skewb', 'megaminx': 'minx'
        };
        return map[discipline] || '333';
    }

    _exportToCubeDeskFormat() {
        const sessions = [];
        const solves = [];
        let order = 0;

        for (const key of Object.keys(this.sessions)) {
            const session = this.sessions[key];
            order++;
            sessions.push({ id: key, name: session.name, order });

            const cubeType = this._disciplineToCubeDeskType(session.discipline);
            for (const s of session.solves) {
                const ts = s.timestamp || Date.now();
                solves.push({
                    id: `s_${ts}_${Math.random().toString(36).slice(2, 7)}`,
                    time: s.dnf ? -1 : (s.time + (s.penalty || 0)),
                    raw_time: s.time,
                    cube_type: cubeType,
                    scramble: s.scramble || '',
                    session_id: key,
                    started_at: ts,
                    ended_at: ts + Math.round(s.time * 1000),
                    dnf: !!s.dnf,
                    plus_two: !!s.penalty,
                    notes: '',
                    trainer_name: null,
                    created_at: new Date(ts).toISOString(),
                    from_timer: true,
                    bulk: false
                });
            }
        }

        this._downloadFile(`firecube_cubedesk_${Date.now()}.txt`, JSON.stringify({ sessions, solves }), 'text/plain');
    }

    _disciplineToTwistyTimerType(discipline) {
        const map = {
            '2x2': '222', '3x3': '333', '4x4': '444', '5x5': '555',
            '6x6': '666', '7x7': '777',
            'pyraminx': 'pyra', 'skewb': 'skewb', 'megaminx': 'mega'
        };
        return map[discipline] || '333';
    }

    _exportToTwistyTimerFormat() {
        let out = 'Puzzle,Category,Time(millis),Date(millis),Scramble,Penalty,Comment\n';

        for (const key of Object.keys(this.sessions)) {
            const session = this.sessions[key];
            const puzzle = this._disciplineToTwistyTimerType(session.discipline);

            for (const s of session.solves) {
                const timeMs = Math.round((s.time + (s.penalty || 0)) * 1000);
                const penaltyCode = s.dnf ? 2 : (s.penalty ? 1 : 0);
                const ts = s.timestamp || Date.now();
                out += `"${puzzle}";"${session.name.replace(/"/g, '""')}";"${timeMs}";"${ts}";"${(s.scramble || '').replace(/"/g, '""')}";"${penaltyCode}";""\n`;
            }
        }

        this._downloadFile(`nextcubepro_twistytimer_${Date.now()}.txt`, out, 'text/plain');
    }

    // ─── Import/Export menu wiring ──────────────
    _handleImportChoice(source) {
        const t = this._ieT();

        const parsersAndLabels = {
            firecube: { label: 'Next Cube Pro', parse: (txt, name) => this._parseFireCubeJson(txt) },
            cstimer: { label: 'csTimer', parse: (txt, name) => this._parseCstimerTxt(txt) },
            lastcubex: { label: 'Last Cube X', parse: (txt, name) => this._parseLastCubeXCsv(txt) },
            cubedesk: { label: 'CubeDesk', parse: (txt, name) => this._parseCubeDeskTxt(txt) },
            twistytimer: { label: 'Twisty Timer', parse: (txt, name) => this._parseTwistyTimerTxt(txt, name) }
        };

        const entry = parsersAndLabels[source];
        if (!entry) return;

        DOM('importExportOverlay').classList.remove('visible');

        this._pickFile((text, fileName) => {
            try {
                const parsedSessions = entry.parse(text, fileName);
                this._finishImport(entry.label, parsedSessions);
            } catch (error) {
                alert(tr('importFailed', { timer: entry.label, error: error.message }));
            }
        });
    }

    _handleExportChoice(source) {
        DOM('importExportOverlay').classList.remove('visible');
        switch (source) {
            case 'firecube': this.exportData(); break;
            case 'cstimer': this._exportToCstimerFormat('firecube_cstimer'); break;
            case 'lastcubex': this._exportToCstimerFormat('firecube_lastcubex'); break;
            case 'cubedesk': this._exportToCubeDeskFormat(); break;
            case 'twistytimer': this._exportToTwistyTimerFormat(); break;
        }
    }
});
