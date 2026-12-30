/* ============================================================
   Next Cube Pro -- cloud sync engine
   Merge-by-id with tombstones, so signing in on a second device
   never overwrites/loses solves -- it combines both.

   FIRESTORE LAYOUT
   - users/{uid}: small metadata only (nickname, email, session names/
     disciplines, current session id, progression, custom phrases).
   - users/{uid}/solves/{solveId}: one solve (sent alone, or edited later).
   - users/{uid}/packs/{packId}: solves that were sent together, never changed
     afterwards. The later written copy of a solve wins.
   - users/{uid}/tombstones/{solveId}: remembers deletions.
   - solvesRev in users/{uid}: grows with every change of the three above.

   WHAT COSTS READS / WRITES (free quota: 50k reads / 20k writes per day)
   - Idle app = 0 operations. There is NO polling timer any more: a sync
     runs on page load / login, and afterwards only when the tab regains
     focus AND at least SYNC_MIN_INTERVAL_MS passed since the last one.
   - A sync = ~1 read for users/{uid} (served by the live listener, so
     only the very first one is billed). Solves are queried only when solvesRev
     says that another device changed something, or SOLVES_CHECK_MS passed, or
     the person pressed "Sync now": then 3 queries, at least 1 read each.
   - The FULL history is read once per account+device (no cursor yet), or
     when the local solve count dropped for a reason nobody explains.
   - Solves wait up to 40 s after the last one, so a +2 / DNF / edit made right
     after the solve is part of the same write, and a solve deleted right away
     costs nothing. Everything waiting goes out as ONE request: 1 write for the
     solves (up to 200) + 1 for users/{uid}. A deletion = 2 more writes.
   - Session metadata and progression share one document and go out together
     as ONE write, only when their content really changed (content hash).
   - Switching to another session is not worth a write and is not uploaded.
   - Resetting a session = 1 metadata write (`resetAt` marker), NOT one
     delete per solve. Solves older than `resetAt` are ignored everywhere.
   - Stats (Ao5/Ao12/Ao100, best, charts) are computed from the in-memory
     `timer.sessions[...].solves`, never by querying Firestore.
   ============================================================ */

// Minimum gap between two *automatic* syncs (focus / visibility / online).
// Login, page load and the "Sync now" button always sync immediately.
const SYNC_MIN_INTERVAL_MS = 90 * 1000;
// Even if solvesRev says "nothing new", the solves are queried this often: an old
// version of the site, still open somewhere, does not change solvesRev.
const SOLVES_CHECK_MS = 6 * 60 * 60 * 1000;
// An idle tab that simply stays visible re-checks the cloud this rarely.
const SYNC_IDLE_INTERVAL_MS = 30 * 60 * 1000;
// Everything below is debounced, and flushed at once when the tab hides,
// closes or the user logs out.
// Solves wait a little so that "solve + quick +2 / DNF / edit" is ONE write
// and "solve + quick delete" is NO write at all.
const SOLVE_PUSH_DEBOUNCE_MS = 40000;
const SOLVE_PUSH_MAX_WAIT_MS = 3 * 60 * 1000;
// Session metadata and progression live in the same document and are sent
// together as one write.
const USER_DOC_PUSH_DEBOUNCE_MS = 45000;
// Local safety snapshot is refreshed at most this often.
const SAFETY_BACKUP_MIN_INTERVAL_MS = 10 * 60 * 1000;
// Local solve tombstones older than this are forgotten (cloud keeps them).
const SOLVE_TOMBSTONE_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;

// ---- Cloud availability ------------------------------------------------
// The daily Firestore quota is over: nothing is sent or read until it resets
// (midnight Pacific time) plus a random 0-60 minutes, so that all devices do not
// come back at once. The time is kept in localStorage: it survives F5 and is
// shared by all tabs. After it passes, one probe write decides what happens.
const QUOTA_RESUME_JITTER_MS = 60 * 60 * 1000;
const CloudPause = {
    KEY: 'cloudPausedUntil',
    _networkOff: false,
    isSet() { return AppStorage.getRaw(this.KEY) !== null; },
    until() {
        const until = Number(AppStorage.getRaw(this.KEY)) || 0;
        return until > Date.now() ? until : 0;
    },
    start() {
        if (!this.until()) AppStorage.setRaw(this.KEY, String(Date.now() + msToQuotaReset() + Math.random() * QUOTA_RESUME_JITTER_MS));
        this._networkOff = true;
        window.CubeSync?.pauseNetwork?.()?.catch?.(() => {});
    },
    // Also needed when another tab has ended the pause.
    async resumeNetwork() {
        if (!this._networkOff) return;
        this._networkOff = false;
        await window.CubeSync?.resumeNetwork?.();
    },
    // Throws while the pause lasts or if the probe write fails.
    async check() {
        if (!this.isSet()) return this.resumeNetwork();
        if (!this.until()) {
            // Other tabs see a pause while this one is asking.
            AppStorage.setRaw(this.KEY, String(Date.now() + 60000));
            const answer = await window.CubeSync.probe('write', window.timer?.currentSessionId);
            if (answer === 'ok') {
                try { localStorage.removeItem(this.KEY); } catch (_) { /* storage is blocked */ }
                return this.resumeNetwork();
            }
            AppStorage.setRaw(this.KEY, '0');
            if (answer !== 'resource-exhausted') throw cloudError(answer);
        }
        this.start();
        throw cloudError('cloud-paused');
    }
};
function msToQuotaReset(now = new Date()) {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(now);
    const get = type => Number(parts.find(p => p.type === type)?.value) || 0;
    return 86400000 - (get('hour') * 3600 + get('minute') * 60 + get('second')) * 1000;
}
function cloudError(code) { return Object.assign(new Error(code), { code }); }
// Expected while there is no connection: the data is safe in the queue.
const NO_ANSWER_CODES = ['unavailable', 'write-timeout', 'write-stuck', 'deadline-exceeded', 'auth/network-request-failed'];
function cloudBlockedCode() {
    if (CloudPause.isSet()) return 'cloud-paused';
    return navigator.onLine === false ? 'unavailable' : null;
}
function logCloudError(label, error) {
    const expected = error?.code === 'cloud-paused' || error?.code === 'resource-exhausted' || NO_ANSWER_CODES.includes(error?.code);
    (expected ? console.warn : console.error)(label, expected ? error.code : error);
}

// ---- Small helpers ----------------------------------------------------
// JSON with sorted keys: two objects with the same content always give the
// same string, regardless of key order (Firestore returns maps key-sorted).
function stableStringify(value) {
    const norm = (v) => {
        if (Array.isArray(v)) return v.map(norm);
        if (v && typeof v === 'object') {
            const out = {};
            for (const k of Object.keys(v).sort()) {
                if (v[k] !== undefined) out[k] = norm(v[k]);
            }
            return out;
        }
        return v;
    };
    return JSON.stringify(norm(value));
}

function countSolves(sessions) {
    return Object.values(sessions || {}).reduce((sum, session) => sum + (Array.isArray(session?.solves) ? session.solves.length : 0), 0);
}

// The per-account "how many solves did I have after the last sync" baseline.
// A drop below it used to mean "something is wrong, re-read everything" --
// but a normal delete/reset ALSO lowers the count and used to trigger a full
// read of the entire history. Every intentional removal now lowers the
// baseline by the same amount, so only unexplained drops count.
function adjustLocalCountBaseline(delta) {
    if (!delta) return;
    const uid = AppStorage.getRaw('lastSyncedUid');
    if (!uid) return;
    const key = `syncLocalSolveCount:${uid}`;
    const current = AppStorage.getRaw(key, null);
    if (current === null) return;
    AppStorage.setRaw(key, String(Math.max(0, (Number(current) || 0) + delta)));
}

// ---- Tombstones: remember what was intentionally deleted -------------
const SyncTombstones = {
    addDeletedSolve(id) {
        if (!id) return;
        const list = AppStorage.getJSON('deletedSolveIds', []);
        list.push({ id, deletedAt: Date.now() });
        AppStorage.setJSON('deletedSolveIds', list);
        adjustLocalCountBaseline(-1);
    },
    // A solve deleted a moment ago, while "Undo" is still on the screen: every
    // sync treats it as deleted, but nothing is written down or sent yet.
    _held: new Map(), // id -> { pending, uid }
    holdSolve(id) {
        const pending = PendingSync.getPendingSolves().find(e => e.id === id);
        this._held.set(id, { pending, uid: AppStorage.getRaw('lastSyncedUid') });
        adjustLocalCountBaseline(-1);
    },
    // Ends the waiting. False: the data belongs to another account by now.
    _releaseSolve(id) {
        const held = this._held.get(id);
        this._held.delete(id);
        if (!held || held.uid !== AppStorage.getRaw('lastSyncedUid')) return false;
        adjustLocalCountBaseline(1);
        // A sync in between has dropped it from the queue
        if (held.pending) PendingSync.addPendingSolves([{ ...held.pending, isNew: held.pending.isNew && !held.pending.sent }]);
        return true;
    },
    restoreSolve(id) { return this._releaseSolve(id); },
    commitSolve(id) {
        if (!this._releaseSolve(id)) return;
        this.addDeletedSolve(id);
        window.AppSync?.pushSolveDelete(id);
    },
    // removedSolveCount: how many solves disappeared together with the session
    // (keeps the local-count baseline honest, see adjustLocalCountBaseline).
    addDeletedSession(id, removedSolveCount = 0) {
        if (!id) return;
        const list = AppStorage.getJSON('deletedSessionIds', []);
        list.push({ id, deletedAt: Date.now() });
        AppStorage.setJSON('deletedSessionIds', list);
        adjustLocalCountBaseline(-(Number(removedSolveCount) || 0));
        PendingSync.removePendingForSession(id);
    },
    getDeletedSolveIds() {
        return new Set([...AppStorage.getJSON('deletedSolveIds', []).map(x => x.id), ...this._held.keys()]);
    },
    getDeletedSessionIds() {
        return new Set(AppStorage.getJSON('deletedSessionIds', []).map(x => x.id));
    },

    // Raw entries (with deletedAt) -- used locally for filtering merges.
    getDeletedSolveEntries() {
        return AppStorage.getJSON('deletedSolveIds', []);
    },
    getDeletedSessionEntries() {
        return AppStorage.getJSON('deletedSessionIds', []);
    },

    // Fold tombstones that came from Firestore into this device's local
    // list (union by id). Without this, a deletion made on device A would
    // never be recognized by device B's merge, and would get resurrected
    // the moment B's local (still-has-it) copy gets merged back in.
    mergeRemoteSolveTombstones(remoteEntries) {
        const local = AppStorage.getJSON('deletedSolveIds', []);
        const byId = new Map(local.map(e => [e.id, e]));
        let added = false;
        for (const e of (remoteEntries || [])) {
            if (!byId.has(e.id)) { byId.set(e.id, { id: e.id, deletedAt: e.deletedAt || Date.now() }); added = true; }
        }
        const merged = Array.from(byId.values());
        if (added) AppStorage.setJSON('deletedSolveIds', merged);
        return merged;
    },
    mergeRemoteSessionTombstones(remoteEntries) {
        const local = AppStorage.getJSON('deletedSessionIds', []);
        const byId = new Map(local.map(e => [e.id, e]));
        let added = false;
        for (const e of (remoteEntries || [])) {
            if (!byId.has(e.id)) { byId.set(e.id, e); added = true; }
        }
        const merged = Array.from(byId.values());
        if (added) AppStorage.setJSON('deletedSessionIds', merged);
        return merged;
    },

    // The local solve-tombstone list otherwise grows forever. Safe to forget
    // old entries: the deleted document no longer exists in Firestore, so it
    // can't come back from there. SESSION tombstones are never pruned -- the
    // deleted session's key lingers in the cloud metadata map and this is
    // what keeps hiding it.
    pruneOldSolveTombstones(maxAgeMs = SOLVE_TOMBSTONE_MAX_AGE_MS) {
        const list = AppStorage.getJSON('deletedSolveIds', []);
        const cutoff = Date.now() - maxAgeMs;
        const kept = list.filter(e => !(Number(e.deletedAt) > 0 && Number(e.deletedAt) < cutoff));
        if (kept.length !== list.length) AppStorage.setJSON('deletedSolveIds', kept);
    }
};

// ---- Outbox: solves and deletions that still have to reach Firestore ----
// Every local change goes into this persistent queue first and leaves it only
// after Firestore confirmed the write, so closing the tab at any moment loses
// nothing. Entry: { sessionId, id, isNew?, sent? }
//   isNew: this solve has never been in the cloud
//   sent:  a request with it was started, so the cloud may already have it
const PendingSync = {
    getPendingSolves() {
        return AppStorage.getJSON('pendingSolveIds', []);
    },
    getPendingSolveIdSet() {
        return new Set(PendingSync.getPendingSolves().map(e => e.id));
    },
    // Bulk: one read + one write of the queue for any number of entries.
    addPendingSolves(entries) {
        const list = PendingSync.getPendingSolves();
        const known = new Set(list.map(e => e.id));
        let changed = false;
        for (const e of (entries || [])) {
            if (!e?.id || known.has(e.id)) continue;
            known.add(e.id);
            list.push({ sessionId: e.sessionId, id: e.id, ...(e.isNew ? { isNew: true } : {}) });
            changed = true;
        }
        if (changed) AppStorage.setJSON('pendingSolveIds', list);
    },
    markSent(ids) {
        const set = new Set(ids);
        const list = PendingSync.getPendingSolves();
        for (const e of list) if (set.has(e.id)) e.sent = true;
        AppStorage.setJSON('pendingSolveIds', list);
    },
    removePendingSolves(ids) {
        const drop = new Set(ids || []);
        const list = PendingSync.getPendingSolves();
        const next = list.filter(e => !drop.has(e.id));
        if (next.length !== list.length) AppStorage.setJSON('pendingSolveIds', next);
    },
    removePendingForSession(sessionId) {
        const list = PendingSync.getPendingSolves();
        const next = list.filter(e => e.sessionId !== sessionId);
        if (next.length !== list.length) AppStorage.setJSON('pendingSolveIds', next);
    },
    getPendingDeletes() {
        return AppStorage.getJSON('pendingDeleteIds', []); // [id, ...]
    },
    // A solve that never left this device is simply forgotten: 0 writes
    // instead of create + delete + tombstone.
    queueDelete(id) {
        if (!id) return;
        const entry = PendingSync.getPendingSolves().find(e => e.id === id);
        PendingSync.removePendingSolves([id]);
        if (entry?.isNew && !entry.sent) return;
        const list = PendingSync.getPendingDeletes();
        if (!list.includes(id)) {
            list.push(id);
            AppStorage.setJSON('pendingDeleteIds', list);
        }
    },
    removePendingDelete(id) {
        const list = PendingSync.getPendingDeletes();
        const next = list.filter(x => x !== id);
        if (next.length !== list.length) AppStorage.setJSON('pendingDeleteIds', next);
    },
    hasPending() {
        return PendingSync.getPendingSolves().length > 0 || PendingSync.getPendingDeletes().length > 0;
    },
    clearAll() {
        AppStorage.setJSON('pendingSolveIds', []);
        AppStorage.setJSON('pendingDeleteIds', []);
    }
};

// ---- Per-account copies of the local data (IndexedDB) -------------------
// Two accounts on one computer used to share one local history: the solves of
// the first were uploaded into the second. Now, on an account switch, the data
// of the previous account is put aside here and the data of the new one is
// taken back -- together with its cursor, so returning to an account costs a
// small delta query instead of re-reading its whole history.
const AccountStash = {
    _run(mode, action) {
        return new Promise((resolve, reject) => {
            const open = indexedDB.open('nextcubepro-accounts', 1);
            open.onupgradeneeded = () => open.result.createObjectStore('accounts');
            open.onerror = () => reject(open.error);
            open.onblocked = () => reject(new Error('IndexedDB is blocked'));
            open.onsuccess = () => {
                const db = open.result;
                const tx = db.transaction('accounts', mode);
                const request = action(tx.objectStore('accounts'));
                tx.oncomplete = () => { db.close(); resolve(request.result); };
                tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
            };
        });
    },
    async put(uid, data) {
        try { await this._run('readwrite', store => store.put(data, uid)); return true; }
        catch (e) { console.error('Could not set the account data aside:', e); return false; }
    },
    async get(uid) {
        try { return (await this._run('readonly', store => store.get(uid))) || null; }
        catch (e) { console.error('Could not read the saved account data:', e); return null; }
    },
    async remove(uid) {
        try { await this._run('readwrite', store => store.delete(uid)); } catch (_) { /* nothing saved */ }
    }
};
const ACCOUNT_STORAGE_KEYS = [
    'deletedSolveIds', 'deletedSessionIds', 'pendingSolveIds', 'pendingDeleteIds',
    'lastSyncedAt', 'cloudSyncCursorV3', 'cloudSyncInitializedV3',
    'cloudPacksCursor', 'cloudSolvesRev', 'cloudSolvesReadAt'
];

// ---- Did another device change any solves? -----------------------------
// "seen" = solvesRev up to which this browser has everything. Own uploads raise
// both numbers by one, so a difference always means a change made elsewhere.
const SolvesRev = {
    KEY: 'cloudSolvesRev',
    ownUploads: 0,
    lastOwnAt: 0,
    seen() { const raw = AppStorage.getRaw(this.KEY); return raw === null || raw === '' ? null : Number(raw) || 0; },
    uploaded() {
        this.ownUploads++;
        this.lastOwnAt = Date.now();
        if (this.seen() !== null) AppStorage.setRaw(this.KEY, String(this.seen() + 1));
    },
    // null = not known (no connection yet), 0 = nobody has written it yet.
    inCloud() { return _liveMeta.ready && _liveMeta.uid === window.CubeAuth?.getCurrentUser?.()?.uid ? _liveMeta.rev : null; },
    nothingNew() {
        const readAt = Number(AppStorage.getRaw('cloudSolvesReadAt')) || 0, age = Date.now() - readAt;
        return this.inCloud() > 0 && this.seen() !== null && this.inCloud() <= this.seen()
            && AppStorage.getRaw('cloudPacksCursor', null) !== null && age >= 0 && age < SOLVES_CHECK_MS;
    },
    behind() { return this.seen() !== null && this.inCloud() > this.seen(); },
    // Call before reading; the result is called after the answer was merged.
    startReading() {
        const cloud = this.inCloud(), own = this.ownUploads, seen = this.seen();
        // The echo of an own upload may still be on its way.
        const base = seen !== null && cloud < seen && Date.now() - this.lastOwnAt < 30000 ? seen : cloud;
        return () => {
            if (cloud !== null) AppStorage.setRaw(this.KEY, String(base + this.ownUploads - own));
            AppStorage.setRaw('cloudSolvesReadAt', String(Date.now()));
        };
    }
};

// True when the local data really belongs to the signed-in account. Until
// runSync() has dealt with an account switch, nothing may be uploaded.
function localDataBelongsToCurrentUser() {
    const uid = window.CubeAuth?.getCurrentUser?.()?.uid;
    return !!uid && AppStorage.getRaw('lastSyncedUid') === uid && !AppStorage.getRaw(`accountDeletionPending:${uid}`);
}

// id -> { sessionId, solve } for everything currently in memory.
function indexLocalSolves() {
    const index = new Map();
    for (const [sessionId, session] of Object.entries(window.timer?.sessions || {})) {
        for (const solve of (session.solves || [])) index.set(solve.id, { sessionId, solve });
    }
    return index;
}

// ---- Merge logic (pure, no network -- safe to test standalone) -------
const SyncMerge = {
    // Merge two solve arrays (both id-keyed), dropping anything in
    // deletedSolveIds.
    //
    // Conflict rule when the same solve exists on both sides:
    //  - pendingIds given: the cloud copy is authoritative (it is the result
    //    of the last write that reached the server -- no client clock is
    //    involved), EXCEPT for solves with an unsent local edit, which keep
    //    the local copy and are pushed right after the merge.
    //  - pendingIds omitted (legacy embedded solves only): newer `updatedAt`
    //    wins, as before.
    mergeSolves(localSolves, remoteSolves, deletedSolveIds, pendingIds) {
        const byId = new Map();
        for (const solve of (localSolves || [])) byId.set(solve.id, solve);
        for (const solve of (remoteSolves || [])) {
            const existing = byId.get(solve.id);
            if (!existing) {
                byId.set(solve.id, solve);
            } else if (pendingIds) {
                const older = (Number(existing.cloudUpdatedAt) || 0) > (Number(solve.cloudUpdatedAt) || 0);
                if (!pendingIds.has(solve.id) && !older) byId.set(solve.id, solve);
            } else {
                const existingStamp = existing.updatedAt || existing.timestamp || 0;
                const incomingStamp = solve.updatedAt || solve.timestamp || 0;
                if (incomingStamp > existingStamp) byId.set(solve.id, solve);
            }
        }
        for (const id of deletedSolveIds) byId.delete(id);

        return Array.from(byId.values()).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    },

    // Merge two session metadata dictionaries (keyed by session id).
    // Solves are NOT part of this -- they're merged separately.
    // The side edited last (metaUpdatedAt, see CubeTimer.saveSessions) wins;
    // on a tie the cloud wins, which costs no write.
    mergeSessionsMeta(localSessions, remoteSessions, deletedSessionIds) {
        const merged = {};
        const allIds = new Set([
            ...Object.keys(localSessions || {}),
            ...Object.keys(remoteSessions || {})
        ]);

        for (const id of allIds) {
            if (deletedSessionIds.has(id)) continue;

            const local = (localSessions || {})[id];
            const remote = (remoteSessions || {})[id];

            if (local && remote) {
                const localStamp = Number(local.metaUpdatedAt) || 0;
                const remoteStamp = Number(remote.metaUpdatedAt) || 0;
                merged[id] = localStamp > remoteStamp ? { ...remote, ...local } : { ...local, ...remote };
                merged[id].solves = local.solves || remote.solves || [];
                // Neither side carries a stamp yet (data from an older
                // version): keep the subsessions of both.
                if (!localStamp && !remoteStamp) {
                    merged[id].subsessions = SyncMerge.unionSubsessions(remote.subsessions, local.subsessions);
                }
                // A reset made on ANY device must win, so take the later one.
                const resetAt = Math.max(Number(local.resetAt) || 0, Number(remote.resetAt) || 0);
                if (resetAt) merged[id].resetAt = resetAt;
            } else {
                merged[id] = local || remote;
            }
            if (merged[id]) merged[id].id = id;
        }
        return merged;
    },
    unionSubsessions(first, second) {
        const byId = new Map();
        for (const ss of [...(first || []), ...(second || [])]) {
            if (!ss?.id) continue;
            const known = byId.get(ss.id);
            byId.set(ss.id, known
                ? { ...known, solveIds: [...new Set([...(known.solveIds || []), ...(ss.solveIds || [])])] }
                : ss);
        }
        return [...byId.values()];
    },

    // "Reset session" keeps the session but clears its solves. Instead of
    // deleting every solve in Firestore (N writes), the session carries a
    // `resetAt` timestamp and everything created at or before it is ignored.
    applyResetCutoff(solves, resetAt) {
        const cutoff = Number(resetAt) || 0;
        if (!cutoff) return solves;
        return (solves || []).filter(s => (Number(s?.timestamp) || 0) > cutoff);
    }
};

// ---- Cloud read/write -- talks to Firestore via firebase-init.js's CubeSync
const CloudSync = {
    // Metadata only (nickname, session names/disciplines, current session
    // id, progression, phrases) -- small document. NOT the solve history.
    // When the live listener is running, its latest snapshot is used and the
    // read is free; otherwise one getDoc.
    async pullMeta() {
        const user = window.CubeAuth && window.CubeAuth.getCurrentUser();
        if (!user) return null;
        if (_liveMeta.ready && _liveMeta.uid === user.uid) {
            // Deep copy: the merge code mutates what it gets, and must never
            // touch the listener's cache.
            return _liveMeta.data ? JSON.parse(JSON.stringify(_liveMeta.data)) : null;
        }
        try {
            return await window.CubeSync.loadUserData();
        } catch (e) {
            logCloudError('CloudSync.pullMeta failed:', e);
            throw e;
        }
    },
    // Custom phrases replace the whole cloud field (see saveCustomPhrases in
    // firebase-init.js) so that deletions propagate too.
    async pushCustomPhrases(customPhrases, customPhrasesUpdatedAt) {
        if (!window.CubeAuth || !window.CubeAuth.getCurrentUser()) return false;
        try {
            if (window.CubeSync?.saveCustomPhrases) await window.CubeSync.saveCustomPhrases(customPhrases, customPhrasesUpdatedAt);
            else await window.CubeSync.saveSessionsMeta({ customPhrases, customPhrasesUpdatedAt });
            return true;
        } catch (e) {
            logCloudError('CloudSync.pushCustomPhrases failed:', e);
            AppSync._lastErrorCode = e?.code;
            return false;
        }
    },
    async pushMeta(meta) {
        if (!window.CubeAuth || !window.CubeAuth.getCurrentUser()) return false;
        try {
            await window.CubeSync.saveSessionsMeta(meta);
            return true;
        } catch (e) {
            logCloudError('CloudSync.pushMeta failed:', e);
            AppSync._lastErrorCode = e?.code;
            return false;
        }
    },

    // The ENTIRE solve history. Only called when there's no usable local
    // cursor for this account on this device.
    async pullAllSolvesOnce() {
        if (!window.CubeAuth || !window.CubeAuth.getCurrentUser()) return { solves: [], tombstones: [] };
        try {
            return await window.CubeSync.loadAllSolvesOnce();
        } catch (e) {
            logCloudError('CloudSync.pullAllSolvesOnce failed:', e);
            throw e;
        }
    },

    // Only what changed (created/edited/deleted) since sinceTimestamp.
    // No "overlap" window any more: the exact-cursor query in firebase-init.js
    // does not re-read the newest document on every sync.
    async pullSolvesDelta(sinceTimestamp, packsCursor) {
        if (!window.CubeAuth || !window.CubeAuth.getCurrentUser()) return { solves: [], tombstones: [] };
        try {
            return await window.CubeSync.loadSolvesSince(Math.max(0, Number(sinceTimestamp || 0)), packsCursor);
        } catch (e) {
            logCloudError('CloudSync.pullSolvesDelta failed:', e);
            throw e;
        }
    },

    // Sends whole solves (create and edit are the same write), deletions and the
    // changed part of the profile in one request. Something leaves the queue only
    // after it was confirmed, a solve only if it did not change again meanwhile.
    async pushChanges(entries, deletes) {
        if (!localDataBelongsToCurrentUser() || !window.CubeSync?.commitChanges) return false;
        PendingSync.markSent(entries.map(e => e.solve.id));
        const send = async (solves, ids, withProfile) => {
            const texts = new Map(solves.map(e => [e.solve.id, stableStringify(e.solve)]));
            await AppSync.withUserDoc(withProfile, profile => window.CubeSync.commitChanges({ solves, deletes: ids, profile }));
            SolvesRev.uploaded();
            const now = solves.length ? indexLocalSolves() : null;
            PendingSync.removePendingSolves([...texts].filter(([id, text]) => {
                const current = now.get(id)?.solve;
                return !current || stableStringify(current) === text;
            }).map(([id]) => id));
            for (const id of ids) PendingSync.removePendingDelete(id);
        };
        const SOLVES = 2000, DELETES = 200;
        let allOk = true;
        for (let i = 0; i * SOLVES < entries.length || i * DELETES < deletes.length; i++) {
            const solves = entries.slice(i * SOLVES, (i + 1) * SOLVES), ids = deletes.slice(i * DELETES, (i + 1) * DELETES);
            try {
                await send(solves, ids, true);
            } catch (e) {
                logCloudError('CloudSync.pushChanges failed:', e);
                // A request is all-or-nothing, so ONE document the server rejects
                // would block everything else in it forever. For "this document
                // is the problem" errors retry one by one, so only the bad one
                // stays queued. (Offline / quota errors are not retried per
                // document: they would all fail the same way.)
                let groupOk = false;
                if (['invalid-argument', 'permission-denied', 'failed-precondition'].includes(e?.code) && solves.length + ids.length <= 1000) {
                    groupOk = true;
                    for (const [one, id] of [...solves.map(s => [s]), ...ids.map(x => [null, x])]) {
                        try { await send(one ? [one] : [], id ? [id] : [], false); }
                        catch (inner) {
                            groupOk = false;
                            console.error('Rejected by the server, kept in the queue:', one?.solve.id || id, inner);
                        }
                    }
                }
                if (!groupOk) {
                    allOk = false;
                    AppSync._lastErrorCode = e?.code || 'solve-write-failed';
                    if (!e?.code || NO_ANSWER_CODES.includes(e.code)) break; // the rest would only wait as well
                }
            }
        }
        return allOk;
    }
};

// Sends the outbox. Runs strictly one at a time. Returns 0 when
// everything was confirmed.
let _flushChain = Promise.resolve();
function flushPendingSync() {
    const run = _flushChain.then(sendOutbox);
    _flushChain = run.catch(() => {});
    return run;
}
async function sendOutbox() {
    if (!window.timer || !localDataBelongsToCurrentUser() || !PendingSync.hasPending()) return 0;
    const local = indexLocalSolves();
    const toPush = [];
    const gone = [];
    let stored = null;
    for (const { id } of PendingSync.getPendingSolves()) {
        let entry = local.get(id);
        if (!entry) {
            // Not in this tab's memory: another tab may have just saved it.
            if (!stored) {
                stored = new Map();
                for (const [sessionId, session] of Object.entries(AppStorage.getJSON('cubeTimerSessions', {}) || {})) {
                    for (const solve of (session?.solves || [])) stored.set(solve.id, { sessionId, solve });
                }
            }
            entry = stored.get(id);
        }
        if (entry) toPush.push(entry); else gone.push(id);
    }
    if (gone.length) PendingSync.removePendingSolves(gone);
    const deletes = PendingSync.getPendingDeletes();
    if (!toPush.length && !deletes.length) return 0;
    return await CloudSync.pushChanges(toPush, deletes) ? 0 : 1;
}

// Sends the outbox a little later (see SOLVE_PUSH_DEBOUNCE_MS).
let _solvePushTimer = null;
let _solvePushFirstQueuedAt = 0;
function scheduleSolvePush() {
    if (!window.CubeAuth?.getCurrentUser?.()) return;
    const now = Date.now();
    if (!_solvePushFirstQueuedAt) _solvePushFirstQueuedAt = now;
    clearTimeout(_solvePushTimer);
    const delay = Math.max(0, Math.min(SOLVE_PUSH_DEBOUNCE_MS, _solvePushFirstQueuedAt + SOLVE_PUSH_MAX_WAIT_MS - now));
    _solvePushTimer = setTimeout(sendSolvesNow, delay);
}
async function sendSolvesNow() {
    clearTimeout(_solvePushTimer);
    _solvePushTimer = null;
    _solvePushFirstQueuedAt = 0;
    if (!PendingSync.hasPending()) return true;
    const blocked = cloudBlockedCode();
    if (!blocked && (await flushPendingSync()) === 0) return true;
    // A running sync reports its own failures.
    if (localDataBelongsToCurrentUser() && !AppSync._requestedSync) await AppSync._handleFailure(cloudError(blocked || AppSync._lastErrorCode || 'solve-write-failed'));
    return false;
}

// ---- Safety snapshot (local only) --------------------------------------
// A copy of the whole sessions map, kept in localStorage in case the main
// cache gets wiped or corrupted. It doubles the storage used, so it is
// refreshed rarely, and it must never block synchronization.
const SAFETY_BACKUP_KEY = 'cubeTimerSessionsSafetyBackup';
const SAFETY_BACKUP_INFO_KEY = 'cubeTimerSessionsSafetyBackupInfo';

// Brings back solves that exist in the snapshot but not in the live session
// map. Unlike the old "replace everything with the larger snapshot", this is a
// union that skips everything the user deleted on purpose (tombstones, deleted
// sessions, reset sessions) -- so deleting a solve no longer gets undone.
function restoreFromSafetyBackup(timer, user) {
    const saved = AppStorage.getJSON(SAFETY_BACKUP_KEY, null);
    const info = AppStorage.getJSON(SAFETY_BACKUP_INFO_KEY, {}) || {};
    if (!saved || typeof saved !== 'object') return 0;
    if (info.uid && info.uid !== user.uid) return 0; // never leak another account's history
    if (countSolves(saved) <= countSolves(timer.sessions)) return 0;

    const deletedSolves = SyncTombstones.getDeletedSolveIds();
    const deletedSessions = SyncTombstones.getDeletedSessionIds();
    const restored = [];

    for (const [sid, backupSession] of Object.entries(saved)) {
        if (!backupSession || deletedSessions.has(sid)) continue;
        let session = timer.sessions[sid];
        if (!session) {
            const { solves, ...meta } = backupSession; // eslint-disable-line no-unused-vars
            session = { ...meta, id: sid, solves: [] };
            timer.sessions[sid] = session;
        }
        const resetAt = Math.max(Number(session.resetAt) || 0, Number(backupSession.resetAt) || 0);
        const have = new Set((session.solves || []).map(s => s.id));
        const missing = SyncMerge.applyResetCutoff(
            (backupSession.solves || []).filter(s => s && s.id && !have.has(s.id) && !deletedSolves.has(s.id)),
            resetAt
        );
        if (!missing.length) continue;
        session.solves = SyncMerge.mergeSolves(session.solves || [], missing, deletedSolves);
        for (const s of missing) restored.push({ sessionId: sid, id: s.id });
    }
    if (restored.length) {
        if (!timer.sessions[timer.currentSessionId]) {
            timer.currentSessionId = Object.keys(timer.sessions)[0] || 'no-session';
        }
        // Not necessarily in the cloud: queue them so they get uploaded.
        PendingSync.addPendingSolves(restored);
    }
    return restored.length;
}

function writeSafetyBackup(timer, user) {
    try {
        const info = AppStorage.getJSON(SAFETY_BACKUP_INFO_KEY, {}) || {};
        const count = countSolves(timer.sessions);
        const stale = !info.createdAt || (Date.now() - Number(info.createdAt)) > SAFETY_BACKUP_MIN_INTERVAL_MS;
        const differs = count !== (Number(info.solveCount) || 0) || (info.uid && info.uid !== user.uid);
        if (!stale || !differs) return;

        let ok = AppStorage.setJSON(SAFETY_BACKUP_KEY, timer.sessions);
        if (!ok) {
            // Out of localStorage: free the old snapshot and try once more.
            try { localStorage.removeItem(SAFETY_BACKUP_KEY); } catch (_) { /* ignore */ }
            ok = AppStorage.setJSON(SAFETY_BACKUP_KEY, timer.sessions);
        }
        if (!ok) {
            try { localStorage.removeItem(SAFETY_BACKUP_INFO_KEY); } catch (_) { /* ignore */ }
            console.warn('Safety snapshot skipped: not enough local storage.');
            return;
        }
        AppStorage.setJSON(SAFETY_BACKUP_INFO_KEY, { uid: user.uid, createdAt: Date.now(), solveCount: count });
    } catch (e) {
        console.warn('Safety snapshot failed:', e);
    }
}

// ---- Live listener on users/{uid} --------------------------------------
// One listener serves three purposes: (1) the metadata read that every sync
// needs (so sync itself no longer pays for it), (2) live updates of custom
// phrases and progression coming from another device, (3) nothing else.
let _metaListener = null; // { uid, unsubscribe, firstSnapshot }
let _liveMeta = { ready: false, data: null, uid: null, rev: null };

// ---- Orchestration ------------------------------------------------------
const AppSync = {
    _requestedSync: null,
    _syncRequestedWhileRunning: false,
    lastSyncFinishedAt: 0,
    _retryTimer: null,
    _retryAttempt: 0,
    _lastMetaHash: null,
    _remoteMetaHash: null,
    _lastProgressionHash: null,
    _userDocTimer: null,
    _userDocChain: Promise.resolve(),
    _syncingUid: null,
    _lastErrorCode: null,
    _failed: false,        // the last contact with the cloud did not work out
    _lastAttemptAt: 0,
    _mergedUid: null,      // the cloud data of this account was read and merged
    _syncedUid: null,      // ... and a complete sync finished

    // The leaderboard publishes nothing before this is true.
    hasSynced() {
        const uid = window.CubeAuth?.getCurrentUser?.()?.uid;
        return !!uid && this._syncedUid === uid;
    },

    // Something here is not in the cloud, or the other way round:
    // 'paused' | 'offline' | 'error' | 'behind' (another device has news) | null
    problem() {
        if (!window.CubeAuth?.getCurrentUser?.()) return null;
        if (CloudPause.until()) return 'paused';
        if (this._failed) return this._failedState || 'error';
        return SolvesRev.behind() ? 'behind' : null;
    },
    pausedUntil() { return CloudPause.until(); },
    isSyncing() { return !!this._requestedSync; },

    // verify: the person pressed the button, so really ask for the solves.
    requestSync({ verify = false } = {}) {
        if (verify) this._verify = true;
        if (this._requestedSync) {
            // Remember that someone asked while a sync was running; a re-run
            // happens only if there is unsent work left (see finally below).
            this._syncRequestedWhileRunning = true;
            return this._requestedSync;
        }
        this._syncRequestedWhileRunning = false;
        this._lastAttemptAt = Date.now();
        this._lastErrorCode = null;
        window.dispatchEvent(new CustomEvent('sync-status', { detail: { state: 'syncing' } }));
        this._requestedSync = Promise.resolve()
            .then(() => this.runSync())
            .then(ran => {
                if (!ran) { // nothing was synchronized: no timer or no account yet
                    window.dispatchEvent(new CustomEvent('sync-status', { detail: { state: window.CubeAuth?.getCurrentUser?.() ? 'checking' : 'disconnected' } }));
                    return;
                }
                this.lastSyncFinishedAt = Date.now();
                this._syncedUid = this._syncingUid;
                this._failed = false;
                this._retryAttempt = 0;
                clearTimeout(this._retryTimer);
                window.dispatchEvent(new CustomEvent('sync-status', { detail: { state: 'synced', at: Date.now() } }));
            })
            .catch(error => this._handleFailure(error))
            .finally(() => {
                this._requestedSync = null;
                if (this._syncRequestedWhileRunning) {
                    this._syncRequestedWhileRunning = false;
                    // Overlapping requests (login button + auth event +
                    // timer-ready) must not cause a second complete sync.
                    // Only another account needs one; unsent solves just go
                    // out on their own.
                    const uid = window.CubeAuth?.getCurrentUser?.()?.uid;
                    if (uid && uid !== this._syncingUid) queueMicrotask(() => this.requestSync());
                    else if (PendingSync.hasPending()) scheduleSolvePush();
                }
            });
        return this._requestedSync;
    },

    // Says what is wrong and plans the next attempt. The SDK does not report an
    // exhausted quota, it just stays silent, so "no answer" while the browser is
    // online is checked with one direct request.
    async _handleFailure(error) {
        this._failed = true;
        let code = error?.code || 'unknown';
        logCloudError('Synchronization did not finish:', error);
        if (NO_ANSWER_CODES.includes(code) && navigator.onLine !== false && !CloudPause.isSet()) {
            const kind = code.startsWith('write-') ? 'write' : 'read';
            if (await window.CubeSync?.probe?.(kind, window.timer?.currentSessionId) === 'resource-exhausted') code = 'resource-exhausted';
        }
        if (code === 'resource-exhausted') { CloudPause.start(); code = 'cloud-paused'; }
        const state = code === 'cloud-paused' ? 'paused' : NO_ANSWER_CODES.includes(code) ? 'offline' : 'error';
        this._failedState = state;
        window.dispatchEvent(new CustomEvent('sync-status', { detail: { state, code, until: CloudPause.until() } }));
        this._scheduleRetry();
    },

    // After a failed sync: one retry with exponential backoff (30 s .. 15 min),
    // or right after the quota pause.
    _scheduleRetry() {
        clearTimeout(this._retryTimer);
        const pausedUntil = CloudPause.until();
        const delay = pausedUntil
            ? pausedUntil - Date.now() + 1000
            : Math.min(15 * 60 * 1000, 30000 * Math.pow(2, this._retryAttempt++));
        this._retryTimer = setTimeout(() => requestSyncWhenReady({ force: true }), delay);
    },

    // Call this right after a successful login, and once on page load if
    // a session was restored. Returns true when a real sync ran.
    async runSync() {
        const timer = window.timer;
        if (!timer) return false;

        const user = window.CubeAuth?.getCurrentUser?.();
        if (!user) return false;
        // An account deletion is a multi-step operation.  Do not let a
        // background sync recreate Firestore/leaderboard data after one cloud
        // step has already completed but before Auth deletion finishes.
        if (AppStorage.getRaw(`accountDeletionPending:${user.uid}`)) return false;

        this._syncingUid = user.uid;

        // ---- Account switch: the local data belongs to a different account ----
        const lastSyncedUid = AppStorage.getRaw('lastSyncedUid');
        if (lastSyncedUid && lastSyncedUid !== user.uid) {
            await this._switchAccount(timer, lastSyncedUid, user.uid);
            if (window.CubeAuth?.getCurrentUser?.()?.uid !== user.uid) return false;
        }
        AppStorage.setRaw('lastSyncedUid', user.uid);

        // Everything above is local. From here on the cloud is needed.
        if (navigator.onLine === false) throw cloudError('unavailable');
        await CloudPause.check();

        // Protocol version. Bumping it forces ONE full re-read on every device
        // (cost = history size per device), so it stays at 7: nothing in the
        // cursor/merge semantics changed in a way that needs it.
        const syncProtocolVersion = '7';
        if (AppStorage.getRaw('syncProtocolVersion') !== syncProtocolVersion) {
            AppStorage.setRaw('lastSyncedAt', '');
            AppStorage.setRaw('cloudSyncCursorV3', '');
            AppStorage.setRaw('cloudSyncInitializedV3', '');
        }

        // Recover solves that went missing locally (union, never undoes deletes).
        restoreFromSafetyBackup(timer, user);
        SyncTombstones.pruneOldSolveTombstones();

        const cloudCursor = Number(AppStorage.getRaw('cloudSyncCursorV3')) || 0;
        const localCountKey = `syncLocalSolveCount:${user.uid}`;
        const previousLocalSolveCount = Number(AppStorage.getRaw(localCountKey, ''));
        // A missing per-account baseline means this device may have a stale
        // global cursor from an older build. Read the complete cloud history
        // once so an empty/new browser can never skip existing solves.
        const missingAccountBaseline = AppStorage.getRaw(localCountKey, null) === null;
        // Intentional deletes/resets lower the baseline themselves, so this is
        // now true only for UNEXPLAINED losses (cache wiped, storage error).
        const localCountDropped = Number.isFinite(previousLocalSolveCount) && previousLocalSolveCount > 0
            && countSolves(timer.sessions) < previousLocalSolveCount;
        const isFullSync = AppStorage.getRaw('cloudSyncInitializedV3') !== '1' || missingAccountBaseline || localCountDropped;
        if (localCountDropped) {
            AppStorage.setRaw('lastSyncedAt', '');
            AppStorage.setRaw('cloudSyncCursorV3', '');
        }

        // Solves with an unsent change keep the local version in the merge. Look
        // BEFORE reading too: an upload may finish while the read is under way,
        // and the answer would still hold the older version.
        const pendingIds = PendingSync.getPendingSolveIdSet();

        const verify = this._verify;
        this._verify = false;
        const metaReady = this.ensureMetaListener();
        // On a known device first look at solvesRev: usually there is nothing to read.
        if (!isFullSync) await metaReady;
        const packsCursor = AppStorage.getRaw('cloudPacksCursor', null);
        const skipHistory = !isFullSync && !verify && SolvesRev.nothingNew();
        let historyMerged = isFullSync ? null : SolvesRev.startReading();
        const [remoteMeta, remoteHistory] = await Promise.all([
            metaReady.then(() => { historyMerged = historyMerged || SolvesRev.startReading(); return CloudSync.pullMeta(); }),
            skipHistory ? { solves: [], tombstones: [], cursor: 0, packsCursor: 0 }
                : isFullSync ? CloudSync.pullAllSolvesOnce()
                    : CloudSync.pullSolvesDelta(cloudCursor, packsCursor === null || packsCursor === '' ? null : Number(packsCursor) || 0)
        ]);

        // Logged out or switched accounts while the answer was on its way.
        if (window.CubeAuth?.getCurrentUser?.()?.uid !== user.uid) return false;

        // Custom commentary phrases are small account metadata. Use a
        // last-write-wins timestamp so additions and deletions made on one
        // device are reflected on every other signed-in device.
        const localCustomPhrasesUpdatedAt = Number(AppStorage.getRaw('customPhrasesUpdatedAt', '0')) || 0;
        const remoteCustomPhrasesUpdatedAt = Number(remoteMeta?.customPhrasesUpdatedAt) || 0;
        let shouldPushCustomPhrases = localCustomPhrasesUpdatedAt > remoteCustomPhrasesUpdatedAt;

        if (remoteMeta?.customPhrases && remoteCustomPhrasesUpdatedAt >= localCustomPhrasesUpdatedAt) {
            if (window.commentary?.setCustomPhrases) {
                window.commentary.setCustomPhrases(remoteMeta.customPhrases, remoteCustomPhrasesUpdatedAt || Date.now());
            } else {
                AppStorage.setJSON('customPhrases', remoteMeta.customPhrases);
                AppStorage.setRaw('customPhrasesUpdatedAt', String(remoteCustomPhrasesUpdatedAt || Date.now()));
            }
            shouldPushCustomPhrases = false;
        }
        if (remoteMeta?.progressionState) window.progression?.mergeCloudState?.(remoteMeta.progressionState);

        // Fold in tombstones from Firestore FIRST -- otherwise a solve/session
        // deleted on another device looks like one this device never heard was
        // deleted, and the union-merge below would resurrect it. The merge
        // unions into the already-cumulative local list, so passing only the
        // DELTA tombstones is correct.
        if (remoteMeta) {
            SyncTombstones.mergeRemoteSessionTombstones(remoteMeta.deletedSessionIds);
        }
        SyncTombstones.mergeRemoteSolveTombstones(remoteHistory.tombstones);

        const deletedSessionIds = SyncTombstones.getDeletedSessionIds();
        const deletedSolveIds = SyncTombstones.getDeletedSolveIds();
        for (const id of PendingSync.getPendingSolveIdSet()) pendingIds.add(id);

        // Merge session metadata (names/disciplines/resetAt), solves merged below.
        const mergedSessions = remoteMeta
            ? SyncMerge.mergeSessionsMeta(timer.sessions, remoteMeta.sessions, deletedSessionIds)
            : { ...timer.sessions };

        // Group the flat remote solve list by sessionId.
        const remoteSolvesBySession = {};
        for (const solve of remoteHistory.solves) {
            const sid = solve.sessionId || 'no-session';
            (remoteSolvesBySession[sid] = remoteSolvesBySession[sid] || []).push(solve);
        }

        // A point-written solve can exist even if the small parent metadata
        // write was interrupted. Never discard that history just because the
        // session descriptor is temporarily absent.
        for (const sessionId of Object.keys(remoteSolvesBySession)) {
            if (!mergedSessions[sessionId] && !deletedSessionIds.has(sessionId)) {
                mergedSessions[sessionId] = {
                    id: sessionId,
                    name: sessionId === 'no-session' ? 'No Session' : 'Recovered Session',
                    discipline: '3x3',
                    solves: [],
                    subsessions: [],
                    isDefault: sessionId === 'no-session',
                    honestMode: null
                };
            }
        }

        // Solves that exist locally (or only in the legacy embedded field) but
        // never reached the subcollection. Only meaningful in a FULL sync --
        // there remoteSolves is the whole remote set, so "not found" really
        // means "missing from Firestore". Anything that fails to push later is
        // caught by PendingSync.
        const localSolvesNotYetRemote = [];
        for (const sessionId of Object.keys(mergedSessions)) {
            if (deletedSessionIds.has(sessionId)) continue;
            const localSolves = timer.sessions[sessionId]?.solves || [];
            const remoteSolves = remoteSolvesBySession[sessionId] || [];

            let base = localSolves;
            if (isFullSync) {
                // Backward-compat: sessions created before the subcollection
                // rewrite may still have their solves in the OLD embedded field.
                const legacySolves = (remoteMeta?.sessions?.[sessionId]?.solves) || [];
                base = SyncMerge.mergeSolves(localSolves, legacySolves, deletedSolveIds);
            }
            const merged = SyncMerge.applyResetCutoff(
                SyncMerge.mergeSolves(base, remoteSolves, deletedSolveIds, pendingIds),
                mergedSessions[sessionId].resetAt
            );
            mergedSessions[sessionId].solves = merged;
            mergedSessions[sessionId].id = sessionId;
            mergedSessions[sessionId].subsessions = Array.isArray(mergedSessions[sessionId].subsessions) ? mergedSessions[sessionId].subsessions : [];

            if (isFullSync) {
                const remoteIds = new Set(remoteSolves.map(s => s.id));
                for (const solve of merged) {
                    if (!remoteIds.has(solve.id) && !deletedSolveIds.has(solve.id)) {
                        localSolvesNotYetRemote.push({ sessionId, solve });
                    }
                }
            }
        }

        if (!Object.keys(mergedSessions).length) {
            mergedSessions['no-session'] = { id: 'no-session', name: 'No Session', solves: [], subsessions: [], isDefault: true, discipline: '3x3', honestMode: null };
        }

        timer.sessions = mergedSessions;
        if (!mergedSessions[timer.currentSessionId] && remoteMeta?.currentSessionId) {
            timer.currentSessionId = remoteMeta.currentSessionId;
        }
        if (!timer.sessions[timer.currentSessionId]) {
            timer.currentSessionId = Object.keys(timer.sessions)[0] || 'no-session';
        }
        timer.rememberSessionMeta?.(); // what came from the cloud is not a local edit
        timer.saveSessions();
        timer.refreshSessionsWindow?.();
        timer.updateUI();

        // Keep the header's "logged in as ..." nickname fresh after a
        // restored session.
        if (remoteMeta?.nickname) {
            AppStorage.setJSON('authUser', { uid: user.uid, nickname: remoteMeta.nickname, email: user.email });
        }

        // Everything above succeeded -- safe to advance the delta baseline.
        if (!skipHistory) {
            AppStorage.setRaw('cloudSyncCursorV3', String(Math.max(cloudCursor, remoteHistory.cursor)));
            AppStorage.setRaw('cloudPacksCursor', String(Math.max(Number(packsCursor) || 0, remoteHistory.packsCursor)));
            historyMerged();
        }
        AppStorage.setRaw('cloudSyncInitializedV3', '1');
        AppStorage.setRaw('syncProtocolVersion', syncProtocolVersion);
        AppStorage.setRaw(localCountKey, String(countSolves(timer.sessions)));

        this._mergedUid = user.uid;

        // ---- Push phase: only what is actually different ----
        let deferredError = null;
        const fail = (message, code) => { if (!deferredError) deferredError = Object.assign(new Error(message), { code: this._lastErrorCode || code }); };

        // Remember what the cloud has, so identical content is not rewritten.
        this._seedRemoteMetaHash(remoteMeta, deletedSessionIds);
        this._lastProgressionHash = remoteMeta?.progressionState ? stableStringify(remoteMeta.progressionState) : null;
        window.progression?.ensureDaily?.();

        // Solves queued earlier (offline, failed) + solves that never reached
        // the cloud. Full sync only for the second kind. They take the changed
        // profile along, so it is written on its own only without them.
        if (localSolvesNotYetRemote.length) {
            PendingSync.addPendingSolves(localSolvesNotYetRemote.map(e => ({ sessionId: e.sessionId, id: e.solve.id })));
        }
        if ((await flushPendingSync()) > 0) fail('Pending solve writes failed', 'solve-write-failed');
        else if (!(await this.pushUserDocNow())) fail('Account data write failed', 'metadata-write-failed');

        if (shouldPushCustomPhrases && !(await this.pushCustomPhrasesNow())) fail('Custom phrases write failed', 'phrases-write-failed');
        writeSafetyBackup(timer, user);
        this.startCustomPhrasesLiveSync();

        if (deferredError) throw deferredError;
        return true;
    },

    // Puts the data of the previous account aside and takes back what this
    // browser remembers about the new one (or starts empty, and the full
    // history is then read once).
    async _switchAccount(timer, fromUid, toUid) {
        const storage = {};
        for (const key of [...ACCOUNT_STORAGE_KEYS, 'customPhrases', 'customPhrasesUpdatedAt']) storage[key] = AppStorage.getRaw(key);
        const stashed = await AccountStash.put(fromUid, {
            savedAt: Date.now(),
            sessions: JSON.parse(JSON.stringify(timer.sessions)),
            currentSessionId: timer.currentSessionId,
            storage,
            progressionState: window.progression?.exportState?.() || null
        });
        if (!stashed && PendingSync.hasPending()) {
            // Clearing now would destroy solves that exist nowhere else.
            throw Object.assign(new Error('Unsent solves of the previous account could not be set aside'), { code: 'account-switch-blocked' });
        }

        const saved = await AccountStash.get(toUid);
        for (const key of ACCOUNT_STORAGE_KEYS) {
            const value = saved?.storage?.[key];
            if (value === null || value === undefined) { try { localStorage.removeItem(key); } catch (_) { /* ignore */ } }
            else AppStorage.setRaw(key, value);
        }
        timer.replaceSessions(saved?.sessions || null, saved?.currentSessionId);

        this._lastMetaHash = null;
        this._remoteMetaHash = null;
        this._lastProgressionHash = null;
        let phrases = {};
        try { phrases = JSON.parse(saved?.storage?.customPhrases || '{}') || {}; } catch (_) { /* start empty */ }
        const phrasesAt = Number(saved?.storage?.customPhrasesUpdatedAt) || 0;
        if (window.commentary?.setCustomPhrases) {
            window.commentary.setCustomPhrases(phrases, phrasesAt);
        } else {
            AppStorage.setJSON('customPhrases', phrases);
            AppStorage.setRaw('customPhrasesUpdatedAt', String(phrasesAt));
        }
        window.progression?.clearLocalState?.();
        if (saved?.progressionState) window.progression?.mergeCloudState?.(saved.progressionState);
    },

    // ---- Called directly from the timer on each action ----
    pushNewSolve(sessionId, solve) {
        PendingSync.addPendingSolves([{ sessionId, id: solve?.id, isNew: true }]);
        scheduleSolvePush();
        window.dispatchEvent(new CustomEvent('timerdatachange', { detail: { type: 'solve', solveId: solve?.id } }));
    },
    pushSolveUpdate(solveId) {
        const entry = indexLocalSolves().get(solveId);
        if (entry) PendingSync.addPendingSolves([{ sessionId: entry.sessionId, id: solveId }]);
        scheduleSolvePush();
        window.dispatchEvent(new CustomEvent('timerdatachange', { detail: { type: 'update', solveId } }));
    },
    pushSolveDelete(solveId) {
        PendingSync.queueDelete(solveId);
        if (PendingSync.hasPending()) scheduleSolvePush();
        window.dispatchEvent(new CustomEvent('timerdatachange', { detail: { type: 'delete', solveId } }));
    },

    // Sends everything that is still waiting. Used before logging out; never
    // takes longer than `timeoutMs` (whatever is left stays in the queue).
    async flushEverything(timeoutMs = 5000) {
        if (!localDataBelongsToCurrentUser()) return;
        await Promise.race([
            sendSolvesNow().catch(() => {}).then(() => this.pushUserDocNow()).catch(() => {}),
            new Promise(resolve => setTimeout(resolve, timeoutMs))
        ]);
    },
    forgetAccount(uid) { return AccountStash.remove(uid); },

    // "Reset session": clears the solves but keeps the session. Costs ONE
    // metadata write (the `resetAt` marker travels with the session metadata
    // that saveSessions() pushes), not one delete per solve. Call this INSTEAD
    // of `session.solves = []`; the caller still calls saveSessions().
    resetSessionSolves(session) {
        if (!session) return 0;
        const removed = Array.isArray(session.solves) ? session.solves.length : 0;
        session.solves = [];
        session.resetAt = Date.now();
        PendingSync.removePendingForSession(session.id);
        adjustLocalCountBaseline(-removed);
        window.dispatchEvent(new CustomEvent('timerdatachange', { detail: { type: 'reset', sessionId: session.id } }));
        return removed;
    },

    async pushCustomPhrasesNow() {
        if (!localDataBelongsToCurrentUser() || cloudBlockedCode()) return false;
        const customPhrases = AppStorage.getJSON('customPhrases', {});
        const customPhrasesUpdatedAt = Number(AppStorage.getRaw('customPhrasesUpdatedAt', '0')) || Date.now();
        return CloudSync.pushCustomPhrases(customPhrases, customPhrasesUpdatedAt);
    },

    // Called by the progression system on every change (coins, achievements...).
    queueProgressionPush() {
        queueUserDocPush();
    },

    async pushImportedSessions(sessionGroups) {
        const entries = [];
        (sessionGroups || []).forEach(group => (group.solves || []).forEach(solve => {
            if (solve?.id) entries.push({ sessionId: group.sessionId, id: solve.id, isNew: true });
        }));
        // Queue first: if the tab is closed mid-upload, the next sync retries.
        PendingSync.addPendingSolves(entries);
        if (!localDataBelongsToCurrentUser()) return false;
        // Not merged with the cloud yet: a complete sync sends the import too.
        if (this._mergedUid !== AppStorage.getRaw('lastSyncedUid')) {
            await this.requestSync();
            return !this._failed && !PendingSync.hasPending();
        }
        window.dispatchEvent(new CustomEvent('sync-status', { detail: { state: 'syncing' } }));
        const ok = await sendSolvesNow() && await this.pushUserDocNow();
        if (ok) window.dispatchEvent(new CustomEvent('sync-status', { detail: { state: 'synced', at: Date.now() } }));
        return ok;
    },

    // Starts (once per account) the listener on users/{uid} and resolves after
    // its first snapshot, which doubles as the metadata read of a sync.
    ensureMetaListener() {
        const user = window.CubeAuth?.getCurrentUser?.();
        if (!user || !window.CubeSync?.subscribeUserData) return Promise.resolve(false);
        if (_metaListener && _metaListener.uid === user.uid) return _metaListener.firstSnapshot;
        this.stopCustomPhrasesLiveSync();

        const uid = user.uid;
        let first = true;
        let resolveFirst;
        const firstSnapshot = new Promise(resolve => { resolveFirst = resolve; });
        _liveMeta = { ready: false, data: null, uid, rev: null };
        try {
            const unsubscribe = window.CubeSync.subscribeUserData((remote, info) => {
                if (_liveMeta.uid !== uid) return;
                if (info?.fromCache) {
                    // Not an answer from the cloud: "no document" here only
                    // means "no connection". A sync that waits asks the server
                    // itself and gets a proper error.
                    resolveFirst(false);
                    return;
                }
                _liveMeta.data = remote;
                if (!info?.pending) _liveMeta.rev = Number(remote?.solvesRev) || 0;
                _liveMeta.ready = true;
                if (first) {
                    first = false;
                    resolveFirst(true);
                    if (this._failed) recoverSoon(); // the connection is back
                    return; // runSync merges this very snapshot itself
                }
                this._applyLiveSnapshot(remote, info);
            }, (error) => {
                logCloudError('Metadata live listener failed:', error);
                if (_metaListener?.uid === uid) { _metaListener = null; _liveMeta = { ready: false, data: null, uid: null, rev: null }; }
                resolveFirst(false); // sync falls back to a one-off getDoc
            });
            _metaListener = { uid, unsubscribe, firstSnapshot };
        } catch (e) {
            console.error('Could not start metadata live listener:', e);
            return Promise.resolve(false);
        }
        return firstSnapshot;
    },

    // A change made on another device (progression, custom phrases).
    _applyLiveSnapshot(remote, info) {
        if (info?.pending) return; // echo of our own unsent write
        if (remote?.progressionState) {
            const hash = stableStringify(remote.progressionState);
            if (hash !== this._lastProgressionHash) {
                window.progression?.mergeCloudState?.(JSON.parse(JSON.stringify(remote.progressionState)));
                // The cloud has exactly this: do not write the same back.
                this._lastProgressionHash = hash;
            }
        }
        if (this._sessionsChanged(remote)) this._takeSessionsSoon();
        const remoteUpdatedAt = Number(remote?.customPhrasesUpdatedAt) || 0;
        const localUpdatedAt = Number(AppStorage.getRaw('customPhrasesUpdatedAt', '0')) || 0;
        if (!remote?.customPhrases || remoteUpdatedAt <= localUpdatedAt) return;
        if (window.commentary?.setCustomPhrases) {
            window.commentary.setCustomPhrases(remote.customPhrases, remoteUpdatedAt);
        } else {
            AppStorage.setJSON('customPhrases', remote.customPhrases);
            AppStorage.setRaw('customPhrasesUpdatedAt', String(remoteUpdatedAt));
            window.dispatchEvent(new CustomEvent('customphraseschange'));
        }
    },

    // Sessions made, renamed or deleted on another device
    _sessionsChanged(remote) {
        const own = window.timer?.sessions, theirs = remote?.sessions;
        if (!own || !theirs || !localDataBelongsToCurrentUser()) return false;
        const gone = new Set((remote.deletedSessionIds || []).map(entry => entry.id));
        if ([...gone].some(id => own[id])) return true;
        const deleted = SyncTombstones.getDeletedSessionIds(), stamp = session => Number(session?.metaUpdatedAt) || 0;
        return Object.entries(theirs).some(([id, session]) => !gone.has(id) && !deleted.has(id) && (!own[id] || stamp(session) > stamp(own[id])));
    },
    // The usual sync takes them over. Not during a solve and not too often:
    // with subsessions every solve of the other device changes its session.
    _takeSessionsSoon() {
        clearTimeout(this._sessionsTimer);
        const wait = Math.max(1000, this._lastAttemptAt + 15000 - Date.now());
        this._sessionsTimer = setTimeout(() => {
            if (!this._sessionsChanged(_liveMeta.data)) return;
            if (document.visibilityState !== 'visible') return; // coming back to the tab syncs anyway
            if (window.timer.isRunning || window.timer.isInspecting || this._requestedSync) this._takeSessionsSoon();
            else if (!this._failed) this.requestSync();
        }, wait);
    },

    // Kept under the old names: firebase-init.js calls stopCustomPhrasesLiveSync
    // on sign-out and runSync() calls startCustomPhrasesLiveSync().
    startCustomPhrasesLiveSync() {
        this.ensureMetaListener();
    },
    stopCustomPhrasesLiveSync() {
        if (_metaListener) { try { _metaListener.unsubscribe(); } catch (_) { /* ignore */ } }
        _metaListener = null;
        _liveMeta = { ready: false, data: null, uid: null, rev: null };
        this._lastMetaHash = null;
        this._remoteMetaHash = null;
        this._lastProgressionHash = null;
        this._mergedUid = null;
        this._syncedUid = null;
    },

    // ---- Session metadata (names/disciplines/tombstones) ----
    _buildMetaPayload() {
        const timer = window.timer;
        const sessionsMeta = {};
        for (const [id, session] of Object.entries(timer.sessions)) {
            const { solves, ...meta } = session; // eslint-disable-line no-unused-vars
            sessionsMeta[id] = meta;
        }
        return {
            sessions: sessionsMeta,
            // sorted, so the same set always hashes the same
            deletedSessionIds: [...SyncTombstones.getDeletedSessionEntries()].sort((a, b) => String(a.id).localeCompare(String(b.id)))
        };
    },

    // Remember what the cloud currently holds for the metadata fields we write.
    _seedRemoteMetaHash(remoteMeta, deletedSessionIds) {
        if (!remoteMeta || !remoteMeta.sessions) { this._remoteMetaHash = null; return; }
        const sessions = {};
        for (const [id, session] of Object.entries(remoteMeta.sessions)) {
            if (deletedSessionIds.has(id)) continue; // lingers in the cloud map, we never send it
            const { solves, ...meta } = session || {}; // eslint-disable-line no-unused-vars
            sessions[id] = meta;
        }
        this._remoteMetaHash = stableStringify({
            sessions,
            deletedSessionIds: [...(remoteMeta.deletedSessionIds || [])].sort((a, b) => String(a.id).localeCompare(String(b.id)))
        });
    },

    // Session metadata + progression: ONE write for both, containing only the
    // parts whose content differs from what the cloud already has, and no
    // write at all when nothing differs. Calls run one after another.
    pushUserDocNow() {
        clearTimeout(this._userDocTimer);
        this._userDocTimer = null;
        const run = this._userDocChain.then(() => this._sendUserDoc());
        this._userDocChain = run.catch(() => {});
        return run;
    },
    async _sendUserDoc() {
        if (!window.timer || !localDataBelongsToCurrentUser() || cloudBlockedCode()) return false;
        // Until the cloud copy was read, ours may be older: sending it would undo
        // changes made on another device. The next sync merges and sends it.
        if (this._mergedUid !== AppStorage.getRaw('lastSyncedUid')) return false;
        const { payload, saved } = this._userDocChanges();
        if (!payload) return true;
        const ok = await CloudSync.pushMeta(payload);
        if (ok) saved();
        return ok;
    },
    // Lets a request with solves carry the changed profile fields.
    withUserDoc(include, send) {
        const run = this._userDocChain.then(async () => {
            const allowed = include && this._mergedUid === AppStorage.getRaw('lastSyncedUid');
            const { payload, saved } = allowed ? this._userDocChanges() : {};
            await send(payload || null);
            saved?.();
        });
        this._userDocChain = run.catch(() => {});
        return run;
    },
    // What differs from the cloud; saved() is called once it was written.
    _userDocChanges() {
        const payload = {};
        const meta = this._buildMetaPayload();
        const metaHash = stableStringify(meta);
        const metaChanged = metaHash !== this._lastMetaHash && metaHash !== this._remoteMetaHash;
        // The open session travels along only when something is written anyway.
        if (metaChanged) Object.assign(payload, meta, { currentSessionId: window.timer.currentSessionId });
        const progressionState = window.progression?.exportState?.() || null;
        const progressionHash = progressionState ? stableStringify(progressionState) : null;
        const progressionChanged = !!progressionState && progressionHash !== this._lastProgressionHash;
        if (progressionChanged) payload.progressionState = progressionState;
        return {
            payload: metaChanged || progressionChanged ? payload : null,
            saved: () => {
                if (metaChanged) { this._lastMetaHash = metaHash; this._remoteMetaHash = null; }
                if (progressionChanged) this._lastProgressionHash = progressionHash;
            }
        };
    }
};

// Called from CubeTimer.saveSessions() -- which also runs after every solve --
// and by the progression system. A plain solve changes nothing in the
// metadata, so nothing is written for it.
function queueUserDocPush() {
    if (!window.CubeAuth?.getCurrentUser?.()) return;
    clearTimeout(AppSync._userDocTimer);
    AppSync._userDocTimer = setTimeout(() => AppSync.pushUserDocNow(), USER_DOC_PUSH_DEBOUNCE_MS);
}
window.queueAutoPush = queueUserDocPush;

// Send debounced writes right away when the tab is hidden / closed.
function flushDebouncedPushes() {
    const profile = () => { if (AppSync._userDocTimer) AppSync.pushUserDocNow(); };
    // Waiting solves take the profile along in the same request.
    if (_solvePushTimer) sendSolvesNow().catch(() => {}).then(profile);
    else profile();
}

// The connection seems to be back after a failure. A short delay lets the SDK
// finish the write it was holding, so it is not sent twice.
let _recoverTimer = null;
function recoverSoon() {
    if (!AppSync._failed || CloudPause.isSet()) return;
    clearTimeout(_recoverTimer);
    _recoverTimer = setTimeout(() => { if (AppSync._failed) forceSync(); }, 1500);
}

window.SyncTombstones = SyncTombstones;
window.SyncMerge = SyncMerge;
window.CloudSync = CloudSync;
window.AppSync = AppSync;
window.PendingSync = PendingSync;

// ---- When does a sync start? --------------------------------------------
// Firebase, AppSync and CubeTimer are loaded by separate scripts. Whichever
// becomes ready last starts the first sync (forced). Later triggers are
// throttled: coming back to the tab, going online, or an idle tab that stays
// visible. There is deliberately NO fixed-interval polling any more -- the
// old setInterval(..., 15000) re-ran a full sync (3+ reads, 3 writes) every
// 15 seconds in every open tab, 24/7.
function requestSyncWhenReady({ force = false, minInterval = SYNC_MIN_INTERVAL_MS } = {}) {
    if (!window.timer || !window.CubeAuth?.getCurrentUser?.()) return;
    if (!force && Date.now() - AppSync.lastSyncFinishedAt < minInterval) {
        // Too early to read anything; unsent solves still go out.
        if (PendingSync.hasPending()) scheduleSolvePush();
        return;
    }
    // After a failure a retry is already planned: do not knock on every focus.
    if (!force && AppSync._failed && Date.now() - AppSync._lastAttemptAt < 60000) return;
    AppSync.requestSync();
}
const forceSync = () => requestSyncWhenReady({ force: true });
const throttledSync = () => requestSyncWhenReady();

window.addEventListener('firebase-ready', forceSync);
window.addEventListener('firebase-auth-state', forceSync);
window.addEventListener('timer-ready', forceSync);
window.addEventListener('online', () => { if (AppSync._failed) recoverSoon(); else throttledSync(); });
window.addEventListener('cloud-write-settled', recoverSoon);
window.addEventListener('storage', (e) => {
    if (e.key === CloudPause.KEY && e.newValue === null) CloudPause.resumeNetwork().then(recoverSoon);
});
window.addEventListener('focus', throttledSync);
window.addEventListener('pagehide', flushDebouncedPushes);
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') throttledSync();
    else flushDebouncedPushes();
});
// A tab left open and visible (second monitor): re-check now and then. The
// throttle turns this into at most one sync per SYNC_IDLE_INTERVAL_MS.
setInterval(() => {
    if (document.visibilityState === 'visible') requestSyncWhenReady({ minInterval: SYNC_IDLE_INTERVAL_MS });
}, 5 * 60 * 1000);
if (document.readyState !== 'loading') queueMicrotask(forceSync);

// ---- Auth error messages -------------------------------------------------
// Maps Firebase Auth error codes to a friendly, translated message.
// Use like: showErr(window.authFirebaseErrorMessage(error.code, getLang()))
// once real sign-in/sign-up calls are wired into the auth buttons.
function authFirebaseErrorMessage(code, lang) {
    const t = translations[lang || getLang()];
    switch (code) {
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
            return t.authErrWrongPassword;
        case 'auth/user-not-found':
            return t.authErrUserNotFound;
        case 'auth/email-already-in-use':
            return t.authErrEmailInUse;
        case 'auth/invalid-email':
            return t.authErrEmailFormat;
        case 'auth/weak-password':
            return t.authErrPasswordShort;
        case 'auth/too-many-requests':
            return t.authErrTooManyRequests;
        case 'auth/network-request-failed':
            return t.authErrNetwork;
        default:
            return t.authErrGeneric;
    }
}

window.authFirebaseErrorMessage = authFirebaseErrorMessage;

