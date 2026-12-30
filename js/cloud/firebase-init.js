// firebase-init.js
// Firebase для статического сайта (GitHub Pages), без npm/сборщика.
// Модули: Auth (вход/регистрация) + Firestore (синхронизация между устройствами).
// Подключается как <script type="module" src="firebase-init.js"></script>

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.2/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  fetchSignInMethodsForEmail,
  sendPasswordResetEmail,
  deleteUser
} from "https://www.gstatic.com/firebasejs/10.13.2/firebase-auth.js";
import {
  initializeFirestore,
  runTransaction,
  doc,
  collection,
  query,
  where,
  setDoc,
  getDoc,
  getDocFromServer,
  getDocsFromServer,
  writeBatch,
  disableNetwork,
  enableNetwork,
  onSnapshot,
  serverTimestamp,
  increment,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.13.2/firebase-firestore.js";

// Публичный ключ веб-приложения — не секретный, доступ ограничивается
// правилами безопасности Firestore/Auth, а не секретностью ключа.
const firebaseConfig = {
  apiKey: "AIzaSyDun61xJtTxjhWELGzDvXoblRGwFxVzWUk",
  authDomain: "next-cube-pro.firebaseapp.com",
  projectId: "next-cube-pro",
  storageBucket: "next-cube-pro.firebasestorage.app",
  messagingSenderId: "163503165809",
  appId: "1:163503165809:web:6d3c46e956ca04b5aca6d0"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
// ignoreUndefinedProperties: a solve with a single `undefined` field would
// otherwise make setDoc() throw forever (and keep the solve stuck in the
// pending queue).
const db = initializeFirestore(app, { ignoreUndefinedProperties: true });
const googleProvider = new GoogleAuthProvider();

// Локальный счётчик операций Firestore ЗА ДЕНЬ на этом устройстве — чтобы
// видеть реальный расход квоты: в консоли браузера CubeSync.getUsage().
// Это только оценка (без запросов к usernames и без других устройств).
const USAGE_KEY = "fbUsageToday";
function usageBump(kind, n = 1) {
  try {
    const day = new Date().toISOString().slice(0, 10);
    const cur = JSON.parse(localStorage.getItem(USAGE_KEY) || "{}");
    const u = cur.day === day ? cur : { day, reads: 0, writes: 0, deletes: 0 };
    u[kind] = (u[kind] || 0) + n;
    localStorage.setItem(USAGE_KEY, JSON.stringify(u));
  } catch (_) { /* счётчик необязателен */ }
}
// Запрос, вернувший 0 документов, всё равно стоит 1 чтение.
const readCost = (snap) => Math.max(1, snap.size);

const codedError = (code, message = code) => Object.assign(new Error(message), { code });

// Без связи (и при исчерпанной квоте) SDK не сообщает об ошибке: запись просто
// висит. Ждём ограниченное время, дальше считаем её неудачной. Сборка при этом
// остаётся в очереди sync.js. Зависшая запись живёт внутри SDK и может дойти
// позже, поэтому пока она висит, новые не добавляем.
const WRITE_TIMEOUT_MS = 20000;
const stuckWrites = new Map(); // uid -> сколько записей висит
function boundedWrite(start) {
  const uid = auth.currentUser?.uid || "";
  if (stuckWrites.get(uid)) return Promise.reject(codedError("write-stuck"));
  return new Promise((resolve, reject) => {
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      stuckWrites.set(uid, (stuckWrites.get(uid) || 0) + 1);
      reject(codedError("write-timeout"));
    }, WRITE_TIMEOUT_MS);
    const settle = (finish) => (value) => {
      clearTimeout(timer);
      if (!late) { finish(value); return; }
      stuckWrites.set(uid, Math.max(0, (stuckWrites.get(uid) || 0) - 1));
      window.dispatchEvent(new Event("cloud-write-settled"));
    };
    start().then(settle(resolve), settle(reject));
  });
}

// getDocs/getDoc без связи молча отдают пустой кеш, как будто в облаке ничего
// нет. Поэтому читаем только с сервера: нет ответа -- значит ошибка.
function boundedRead(promise, ms) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(codedError("unavailable", "Firestore did not answer")), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}
const DELTA_READ_TIMEOUT_MS = 30000;
const FULL_READ_TIMEOUT_MS = 90000;

const REST_DOCUMENTS = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;

// Ники хранятся в нижнем регистре как id документа в коллекции
// "usernames" -> { uid }. Это обеспечивает уникальность ников. Почту сюда
// писать нельзя: ник проверяется ещё до входа, поэтому коллекция видна снаружи
// (правила доступа -- firestore.rules).
const normalizeNickname = (nick) => nick.trim().toLowerCase();

// Ник становится id документа Firestore, поэтому нельзя допускать "/",
// "." / "..", и шаблон __имя__ (зарезервирован Firestore).
function validateNickname(nick) {
  const value = String(nick ?? "").trim();
  const bad =
    value.length < 2 ||
    value.length > 32 ||
    /[\/\\\u0000-\u001f\u007f]/.test(value) ||
    value === "." ||
    value === ".." ||
    /^__.*__$/.test(value);
  if (bad) {
    const err = new Error("Invalid nickname");
    err.code = "invalid-nickname";
    throw err;
  }
  return value;
}

function nicknameInUseError() {
  const err = new Error("Nickname already taken");
  err.code = "nickname-in-use";
  return err;
}

// Чужой ник правила прочитать не дают, поэтому отказ означает "занят".
async function readNickname(read) {
  try {
    return await read();
  } catch (e) {
    if (e?.code === "permission-denied") throw nicknameInUseError();
    throw e;
  }
}

// Атомарное резервирование ника: проверка и запись в одной транзакции,
// чтобы два человека не могли занять один ник одновременно.
async function reserveNickname(nickname, uid) {
  const ref = doc(db, "usernames", normalizeNickname(nickname));
  await runTransaction(db, async (tx) => {
    const snap = await readNickname(() => tx.get(ref));
    if (snap.exists() && snap.data().uid !== uid) throw nicknameInUseError();
    tx.set(ref, { uid });
  });
}

// До версии 2.14.1 рядом с ником лежала почта. Убираем её из своих записей
// один раз на устройство (1 чтение и 1 запись).
async function removeEmailFromNicknames(uid) {
  const flag = `nicknameEmailRemoved:${uid}`;
  try {
    if (localStorage.getItem(flag) || localStorage.getItem("cloudPausedUntil")) return;
    const snap = await getDocsFromServer(query(collection(db, "usernames"), where("uid", "==", uid)));
    usageBump("reads", readCost(snap));
    for (const item of snap.docs) {
      if (!("email" in item.data())) continue;
      await setDoc(item.ref, { uid });
      usageBump("writes");
    }
    localStorage.setItem(flag, "1");
  } catch (e) {
    console.warn("removeEmailFromNicknames:", e?.code || e);
  }
}

// Сборки, отправленные вместе, лежат в одном документе-пачке
// users/{uid}/packs/{id}: { data: JSON-строка, count, cloudUpdatedAt }.
// Пачка никогда не меняется: правка пишется отдельным документом в solves,
// удаление -- в tombstones. Одна и та же сборка может прийти из двух мест,
// верна та, что записана позже.
const PACK_SIZE = 200;
function readSolves(solvesSnap, packsSnap) {
  const newest = new Map();
  const add = (solve) => {
    const known = newest.get(solve.id);
    if (!known || solve.cloudUpdatedAt >= known.cloudUpdatedAt) newest.set(solve.id, solve);
  };
  for (const d of packsSnap.docs) {
    const at = d.data().cloudUpdatedAt?.toMillis?.() || 0;
    try {
      for (const solve of JSON.parse(d.data().data)) if (solve?.id) add({ ...solve, cloudUpdatedAt: at });
    } catch (e) { console.error("Unreadable pack of solves:", d.id, e); }
  }
  for (const d of solvesSnap.docs) add({ id: d.id, ...d.data(), cloudUpdatedAt: d.data().cloudUpdatedAt?.toMillis?.() || 0 });
  return [...newest.values()];
}
const readTombstones = (snap) => snap.docs.map(d => ({ id: d.id, deletedAt: d.data().deletedAt, cloudDeletedAt: d.data().cloudDeletedAt?.toMillis?.() || 0 }));
const newestStamp = (snap, field) => snap.docs.reduce((max, d) => Math.max(max, d.data()[field]?.toMillis?.() || 0), 0);
// cursor -- до какого момента прочитаны solves и tombstones, packsCursor -- packs.
function historyFrom(solvesSnap, tombstonesSnap, packsSnap) {
  usageBump("reads", readCost(solvesSnap) + readCost(tombstonesSnap) + readCost(packsSnap));
  return {
    solves: readSolves(solvesSnap, packsSnap),
    tombstones: readTombstones(tombstonesSnap),
    cursor: Math.max(newestStamp(solvesSnap, "cloudUpdatedAt"), newestStamp(tombstonesSnap, "cloudDeletedAt")),
    packsCursor: newestStamp(packsSnap, "cloudUpdatedAt")
  };
}

// --- Публичный интерфейс для обычных (не-module) скриптов ---
window.CubeAuth = {
  // Регистрация: ник + email + пароль.
  // Бросает Error с .code === 'nickname-in-use', если ник занят,
  // 'invalid-nickname', если ник нельзя использовать как id,
  // либо обычный Firebase error.code (auth/email-already-in-use и т.п.).
  registerWithNickname: async (nicknameRaw, email, password) => {
    const nickname = validateNickname(nicknameRaw);
    // Дешёвая предпроверка (1 чтение), чтобы в обычном случае не создавать
    // аккаунт зря. Окончательное решение принимает транзакция ниже.
    const taken = await readNickname(() => getDoc(doc(db, "usernames", normalizeNickname(nickname))));
    if (taken.exists()) throw nicknameInUseError();

    const cred = await createUserWithEmailAndPassword(auth, email, password);
    try {
      await reserveNickname(nickname, cred.user.uid);
    } catch (e) {
      // Проиграли гонку за ник (или сеть отвалилась): не оставляем аккаунт
      // без профиля — удаляем только что созданного пользователя.
      try { await deleteUser(cred.user); } catch (_) { /* ничего не поделать */ }
      throw e;
    }
    await updateProfile(cred.user, { displayName: nickname });
    await setDoc(doc(db, "users", cred.user.uid), { nickname, email }, { merge: true });
    return cred.user;
  },

  loginWithEmail: (email, password) =>
    signInWithEmailAndPassword(auth, email, password),

  // Письмо со ссылкой, по которой задают новый пароль. Письмо и страницу по
  // ссылке делает сам Firebase, на языке сайта.
  sendPasswordReset: (email, lang) => {
    auth.languageCode = lang;
    return sendPasswordResetEmail(auth, email);
  },

  // Список способов входа, привязанных к email (['password'], ['google.com'], ...).
  // Используется, чтобы объяснить пользователю, почему "неверный пароль",
  // если на самом деле аккаунт создан через Google и пароля не имеет.
  getSignInMethods: async (email) => {
    try {
      return await fetchSignInMethodsForEmail(auth, email);
    } catch (e) {
      return [];
    }
  },

  loginWithGoogle: () => signInWithPopup(auth, googleProvider),

  // Для входа через Google своего "ника" нет — придумываем на основе имени
  // и сохраняем при первом входе. Почту не используем: ник виден всем.
  ensureUserProfile: async (user) => {
    const existing = await getDoc(doc(db, "users", user.uid));
    if (existing.exists() && existing.data().nickname) {
      return existing.data().nickname;
    }
    let base = String(user.displayName || "")
      .replace(/\s+/g, "")
      .replace(/[\/\\\u0000-\u001f\u007f]/g, "")
      .toLowerCase()
      .slice(0, 28);
    if (base.length < 2 || base === "." || base === ".." || /^__.*__$/.test(base)) base = "user";
    let nickname = base;
    let n = 1;
    // Каждая попытка — атомарная транзакция (а не getDoc-цикл + setDoc).
    for (;;) {
      try {
        await reserveNickname(nickname, user.uid);
        break;
      } catch (e) {
        if (e.code === "nickname-in-use" && n < 500) {
          nickname = `${base}${n++}`;
          continue;
        }
        throw e;
      }
    }
    await setDoc(doc(db, "users", user.uid), { nickname, email: user.email }, { merge: true });
    return nickname;
  },

  logout: () => signOut(auth),

  getCurrentUser: () => auth.currentUser,

  // Short-lived Firebase ID token for authenticated custom backends
  // (for example the Cloudflare Worker used by the leaderboard).
  getIdToken: (forceRefresh = false) => {
    if (!auth.currentUser) throw new Error("Пользователь не авторизован");
    return auth.currentUser.getIdToken(forceRefresh);
  },

  // Delete all Firebase data owned by the current user.  Firebase Auth does
  // not cascade-delete Firestore documents, so the application removes the
  // known user tree first and leaves the Auth record for the caller's final
  // deleteUser() step.  The operation is idempotent and can be retried.
  deleteCurrentUserData: async () => {
    const user = auth.currentUser;
    if (!user) throw Object.assign(new Error("Пользователь не авторизован"), { code: "auth-required" });

    const userRef = doc(db, "users", user.uid);
    const [solvesSnap, packsSnap, tombstonesSnap, usernamesSnap] = await Promise.all([
      getDocsFromServer(collection(db, "users", user.uid, "solves")),
      getDocsFromServer(collection(db, "users", user.uid, "packs")),
      getDocsFromServer(collection(db, "users", user.uid, "tombstones")),
      getDocsFromServer(query(collection(db, "usernames"), where("uid", "==", user.uid)))
    ]);

    const refs = [
      ...solvesSnap.docs.map(snap => snap.ref),
      ...packsSnap.docs.map(snap => snap.ref),
      ...tombstonesSnap.docs.map(snap => snap.ref),
      ...usernamesSnap.docs.map(snap => snap.ref)
    ];
    refs.push(userRef);
    const uniqueRefs = [...new Map(refs.map(ref => [ref.path, ref])).values()];

    let deleted = 0;
    for (let offset = 0; offset < uniqueRefs.length; offset += 400) {
      const batch = writeBatch(db);
      for (const ref of uniqueRefs.slice(offset, offset + 400)) batch.delete(ref);
      await boundedWrite(() => batch.commit());
      deleted += Math.min(400, uniqueRefs.length - offset);
    }
    return { deleted, solves: solvesSnap.size, tombstones: tombstonesSnap.size, usernames: usernamesSnap.size };
  },

  // Final Auth step. Kept separate from Firestore deletion so a
  // requires-recent-login error never reports a falsely completed deletion.
  deleteCurrentUser: async () => {
    const user = auth.currentUser;
    if (!user) throw Object.assign(new Error("Пользователь не авторизован"), { code: "auth-required" });
    return deleteUser(user);
  },

  onAuthChange: (callback) => onAuthStateChanged(auth, callback),

  // Сменить ник у уже вошедшего пользователя. Всё (проверка нового ника,
  // резервирование, освобождение старого, запись в профиль) — одна
  // транзакция: при сбое посередине не останется два занятых ника.
  // Бросает Error с .code === 'nickname-in-use' / 'invalid-nickname'.
  changeNickname: async (newNicknameRaw) => {
    const user = auth.currentUser;
    if (!user) throw new Error("Пользователь не авторизован");
    const newNickname = validateNickname(newNicknameRaw);
    const newKey = normalizeNickname(newNickname);
    const userRef = doc(db, "users", user.uid);
    const newRef = doc(db, "usernames", newKey);

    await runTransaction(db, async (tx) => {
      const newSnap = await readNickname(() => tx.get(newRef));
      const userSnap = await tx.get(userRef);
      if (newSnap.exists() && newSnap.data().uid !== user.uid) throw nicknameInUseError();

      const oldNickname = userSnap.exists() ? userSnap.data().nickname : null;
      const oldKey = oldNickname ? normalizeNickname(oldNickname) : null;
      let oldSnap = null;
      if (oldKey && oldKey !== newKey) {
        // Отказ: запись под старым ником не наша, освобождать нечего.
        oldSnap = await tx.get(doc(db, "usernames", oldKey)).catch((e) => {
          if (e?.code === "permission-denied") return null;
          throw e;
        });
      }

      tx.set(newRef, { uid: user.uid });
      tx.set(userRef, { nickname: newNickname }, { merge: true });
      // Старый ник освобождаем только если он действительно наш.
      if (oldSnap?.exists() && oldSnap.data().uid === user.uid) tx.delete(oldSnap.ref);
    });

    await updateProfile(user, { displayName: newNickname });
    return newNickname;
  }
};

window.CubeSync = {
  // Разово получить сохранённые данные пользователя
  loadUserData: async () => {
    const user = auth.currentUser;
    if (!user) throw new Error("Пользователь не авторизован");
    const snap = await boundedRead(getDocFromServer(doc(db, "users", user.uid)), DELTA_READ_TIMEOUT_MS);
    usageBump("reads");
    return snap.exists() ? snap.data() : null;
  },

  // Живая подписка на изменения (в т.ч. с другого устройства).
  // Возвращает функцию отписки. Колбэк получает (data, { pending, fromCache }):
  // pending === true — это "эхо" нашей собственной ещё не подтверждённой
  // записи, его не нужно заново сливать в локальное состояние.
  // Каждый серверный снимок стоит 1 чтение.
  // Снимок с fromCache === true -- не ответ облака (нет связи), данных в нём
  // может не быть вовсе. includeMetadataChanges нужен, чтобы узнать о первом
  // настоящем ответе, даже если документа действительно нет.
  subscribeUserData: (callback, onError) => {
    const user = auth.currentUser;
    if (!user) throw new Error("Пользователь не авторизован");
    let delivered = null;
    return onSnapshot(
      doc(db, "users", user.uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (!snap.metadata.fromCache) {
          // Сменились только служебные отметки: содержимое уже передано.
          // Подтверждение своей записи передаём: только в нём верный solvesRev.
          const content = snap.metadata.hasPendingWrites + JSON.stringify(snap.data() ?? null);
          if (content === delivered) return;
          delivered = content;
          if (!snap.metadata.hasPendingWrites) usageBump("reads");
        }
        callback(snap.exists() ? snap.data() : null, {
          pending: snap.metadata.hasPendingWrites,
          fromCache: snap.metadata.fromCache
        });
      },
      (error) => { if (onError) onError(error); else console.error("subscribeUserData:", error); }
    );
  },

  // Один прямой запрос мимо SDK: только он возвращает точный код ответа, в том
  // числе исчерпанную квоту. "read" читает одно поле профиля, "write"
  // перезаписывает уже существующее поле currentSessionId.
  // Возвращает "ok", "resource-exhausted", "unavailable" или другой код.
  probe: async (kind, currentSessionId) => {
    const user = auth.currentUser;
    if (!user) return "auth-required";
    const url = `${REST_DOCUMENTS}/users/${encodeURIComponent(user.uid)}`;
    try {
      const headers = { Authorization: `Bearer ${await user.getIdToken()}` };
      const signal = AbortSignal.timeout(10000);
      const response = kind === "write"
        ? await fetch(`${url}?updateMask.fieldPaths=currentSessionId&currentDocument.exists=true`, {
            method: "PATCH",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({ fields: { currentSessionId: { stringValue: String(currentSessionId || "no-session") } } }),
            signal
          })
        : await fetch(`${url}?mask.fieldPaths=currentSessionId`, { headers, signal });
      usageBump(kind === "write" ? "writes" : "reads");
      // 404 -- профиля ещё нет, но облако ответило, и квота не исчерпана.
      if (response.ok || response.status === 404) return "ok";
      if (response.status === 429) return "resource-exhausted";
      const status = (await response.json().catch(() => null))?.error?.status;
      return status ? status.toLowerCase().replace(/_/g, "-") : "unavailable";
    } catch (_) {
      return "unavailable";
    }
  },

  // На время паузы SDK не делает ни одного запроса (иначе сам повторяет раз в минуту).
  pauseNetwork: () => disableNetwork(db),
  resumeNetwork: () => enableNetwork(db),

  // Счётчик операций за сегодня на этом устройстве (см. usageBump).
  getUsage: () => {
    try { return JSON.parse(localStorage.getItem(USAGE_KEY) || "{}"); } catch (_) { return {}; }
  },

  // ---------------------------------------------------------------
  // Сборки: одна отправленная сборка -- документ users/{uid}/solves/{id},
  // несколько сразу -- одна пачка users/{uid}/packs/{id} (см. PACK_SIZE).
  // Каждая такая отправка увеличивает solvesRev в профиле. Профиль и так
  // приходит по подписке, поэтому другие устройства видят, есть ли что читать,
  // и без изменений историю не запрашивают вовсе (sync.js, SolvesRev).
  // Полную историю читаем один раз на устройство+аккаунт, дальше -- дельту.
  // ---------------------------------------------------------------

  // ВСЯ история сборок + список "надгробий" удалений. Вызывается ровно
  // один раз за всё время для конкретного устройства+аккаунта — когда
  // ещё нет локальной метки lastSyncedAt (sync.js, AppSync.runSync).
  // После этого первого раза используется loadSolvesSince ниже.
  loadAllSolvesOnce: async () => {
    const user = auth.currentUser;
    if (!user) throw new Error("Пользователь не авторизован");
    const all = (name) => getDocsFromServer(collection(db, "users", user.uid, name));
    return historyFrom(...await boundedRead(Promise.all([all("solves"), all("tombstones"), all("packs")]), FULL_READ_TIMEOUT_MS));
  },

  // Дельта-версия loadAllSolvesOnce: вместо ВСЕЙ истории читает только
  // то, что изменилось после sinceTimestamp (по полю updatedAt у solve
  // и deletedAt у tombstone — оба уже проставляются при каждой записи).
  // Это то, что не даёт стоимости логина расти вместе с общим объёмом
  // истории пользователя: цена визита = кол-во НОВОГО/ИЗМЕНЁННОГО,
  // а не кол-во всего, что у него когда-либо было решено.
  // packsCursor === null: пачки на этом устройстве ещё не читались. Тогда и
  // удаления читаем все, иначе удалённая сборка вернулась бы из старой пачки.
  loadSolvesSince: async (sinceTimestamp, packsCursor = null) => {
    const user = auth.currentUser;
    if (!user) throw new Error("Пользователь не авторизован");
    // Курсор хранится в миллисекундах, а серверная метка Firestore точнее
    // (микросекунды): документ с меткой 12:00:00.123456 при курсоре
    // ...123 строго "больше" курсора и перечитывался бы при КАЖДОЙ
    // синхронизации. +1 мс исключает перечитывание уже виденного документа.
    const after = (ms) => Timestamp.fromMillis(Math.max(0, Math.floor(Number(ms) || 0)) + 1);
    const since = (name, field, ms) => getDocsFromServer(query(collection(db, "users", user.uid, name), where(field, ">", after(ms))));
    return historyFrom(...await boundedRead(Promise.all([
      since("solves", "cloudUpdatedAt", sinceTimestamp),
      since("tombstones", "cloudDeletedAt", packsCursor === null ? 0 : sinceTimestamp),
      since("packs", "cloudUpdatedAt", packsCursor)
    ]), DELTA_READ_TIMEOUT_MS));
  },

  // Всё накопленное одним атомарным запросом: либо записано всё, либо ничего.
  // solves: [{ sessionId, solve }] (не больше 2000), deletes: [id] (не больше 200),
  // profile: изменившиеся поля профиля или null.
  // Цена: 1 запись за каждые 200 сборок + 1 за профиль + 1 за каждое удаление.
  commitChanges: async ({ solves = [], deletes = [], profile = null }) => {
    const user = auth.currentUser;
    if (!user) throw codedError("auth-required", "Пользователь не авторизован");
    const at = (name, id) => doc(db, "users", user.uid, name, id);
    const clean = ({ sessionId, solve }) => {
      const { cloudUpdatedAt, ...rest } = solve;
      return { ...rest, sessionId };
    };
    const batch = writeBatch(db);
    let writes = 1;
    if (solves.length === 1) {
      batch.set(at("solves", solves[0].solve.id), { ...clean(solves[0]), cloudUpdatedAt: serverTimestamp() });
      writes++;
    } else {
      for (let i = 0; i < solves.length; i += PACK_SIZE) {
        const part = solves.slice(i, i + PACK_SIZE).map(clean);
        batch.set(doc(collection(db, "users", user.uid, "packs")), { data: JSON.stringify(part), count: part.length, cloudUpdatedAt: serverTimestamp() });
        writes++;
      }
    }
    for (const id of deletes) {
      batch.delete(at("solves", id));
      batch.set(at("tombstones", id), { deletedAt: Date.now(), cloudDeletedAt: serverTimestamp() });
      writes += 2;
    }
    batch.set(doc(db, "users", user.uid), { ...(profile || {}), solvesRev: increment(1) }, { merge: true });
    await boundedWrite(() => batch.commit());
    usageBump("writes", writes);
  },

  // Метаданные сессий (имя, дисциплина и т.п.) БЕЗ массивов solves —
  // маленький документ, который почти не растёт и меняется редко
  // (создание/переименование/удаление сессии), в отличие от истории
  // сборок.
  // Фразы комментатора записываются ЦЕЛИКОМ (mergeFields заменяет поле
  // customPhrases полностью). Обычный setDoc(..., {merge:true}) сливает
  // вложенные карты по ключам: когда удалялась последняя фраза категории,
  // ключ категории пропадал локально, но в облаке оставался со старым
  // списком — удаление не доезжало до других устройств (и фраза
  // "воскресала" при следующей синхронизации).
  saveCustomPhrases: async (customPhrases, customPhrasesUpdatedAt) => {
    const user = auth.currentUser;
    if (!user) throw new Error("Пользователь не авторизован");
    await boundedWrite(() => setDoc(
      doc(db, "users", user.uid),
      { customPhrases, customPhrasesUpdatedAt },
      { mergeFields: ["customPhrases", "customPhrasesUpdatedAt"] }
    ));
    usageBump("writes");
  },

  saveSessionsMeta: async (meta) => {
    const user = auth.currentUser;
    if (!user) return;
    await boundedWrite(() => setDoc(doc(db, "users", user.uid), meta, { merge: true }));
    usageBump("writes");
  }
};

// При старте страницы, если Firebase сам восстановил сессию
// (стандартное поведение — сессия хранится в браузере), запускаем
// полный ресинк один раз. AppSync.runSync() сам читает и метаданные,
// и историю сборок — второй getDoc здесь был бы лишним чтением.
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.AppSync?.stopCustomPhrasesLiveSync?.();
    window.dispatchEvent(new CustomEvent("firebase-auth-state", { detail: { user: null } }));
    return;
  }
  // AppSync and the timer may still be loading. The sync layer listens for
  // this event and starts as soon as all three pieces are ready.
  window.dispatchEvent(new CustomEvent("firebase-auth-state", { detail: { user } }));
  removeEmailFromNicknames(user.uid);
});

window.dispatchEvent(new Event("firebase-ready"));
