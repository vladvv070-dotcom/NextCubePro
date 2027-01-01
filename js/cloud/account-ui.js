/* ============================================================
   Next Cube Pro -- login, registration and the account window
   ============================================================ */

extendClass(CubeTimer, class {
    // Keeps the countdown text inside the (currently open) Honest Mode modal
    // in sync — separate from _updateHonestModeBtn, which only updates the pills.
    // Login, registration, account window and cloud status
    _initAccountUI() {
        // ── Auth: login/register + account status/logout ──
        const updateAuthBtnUI = () => {
            const lang = getLang();
            const t = translations[lang];
            const authUser = AppStorage.getJSON('authUser');
            const btn = document.getElementById('authBtn');
            // The same button in the header of the other pages
            for (const same of document.querySelectorAll('[data-account]')) {
                same.lastElementChild.textContent = authUser ? (authUser.nickname || authUser.email) : t.authBtn;
                same.onclick = () => btn.click();
            }
            if (btn) {
                const equippedTitle=authUser?window.progression?.getEquippedTitle?.():null;
                btn.innerHTML=`<span class="auth-profile-icon">${uiIcon('user-circle')}</span><span class="auth-profile-copy"><strong></strong><small></small></span>`;
                btn.querySelector('strong').textContent=authUser?(authUser.nickname||authUser.email):t.authBtn;
                const titleSlot=btn.querySelector('small');titleSlot.classList.toggle('hidden',!equippedTitle);titleSlot.innerHTML=equippedTitle?window.progression._titleMarkup(equippedTitle):'';
                window.progression?.fitTitleElements?.(btn);
            }
        };
        this._updateAuthBtnUI = updateAuthBtnUI;
        updateAuthBtnUI();
        window.addEventListener('titlechange',updateAuthBtnUI);
        window.addEventListener('languagechange', () => this._refreshTexts());

        const updateSyncStatus = (state, code = '', until = 0) => {
            const root = DOM('authSyncStatus');
            const label = DOM('authSyncStatusText');
            if (!root || !label) return;
            const ru = getLang() === 'ru';
            const resumeAt = until ? new Date(until).toLocaleString(ru ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
            const messages = ru
                ? { checking: 'Проверка облака…', syncing: 'Синхронизация…', synced: 'Облако подключено', disconnected: 'Firebase не авторизован', offline: 'Нет связи с облаком. Сборки сохранены на устройстве', paused: `Облако на паузе${resumeAt ? ` до ${resumeAt}` : ''}. Сборки сохранены на устройстве`, error: `Ошибка синхронизации${code ? `: ${code}` : ''}` }
                : { checking: 'Checking cloud…', syncing: 'Syncing…', synced: 'Cloud connected', disconnected: 'Firebase is not signed in', offline: 'No connection to the cloud. Solves are saved on this device', paused: `Cloud is paused${resumeAt ? ` until ${resumeAt}` : ''}. Solves are saved on this device`, error: `Sync error${code ? `: ${code}` : ''}` };
            root.dataset.state = state;
            label.textContent = messages[state] || messages.checking;
        };
        window.addEventListener('sync-status', event => updateSyncStatus(event.detail?.state || 'checking', event.detail?.code || '', event.detail?.until || 0));

        const applyFirebaseAuthState = (firebaseUser) => {
            if (firebaseUser) {
                const existing = AppStorage.getJSON('authUser') || {};
                const sameUser = existing.uid === firebaseUser.uid;
                AppStorage.setJSON('authUser', {
                    uid: firebaseUser.uid,
                    nickname: firebaseUser.displayName || (sameUser ? existing.nickname : '') || '',
                    email: firebaseUser.email || (sameUser ? existing.email : '')
                });
                updateSyncStatus('syncing');
            } else {
                AppStorage.setJSON('authUser', null);
                updateSyncStatus('disconnected');
            }
            updateAuthBtnUI();
        };
        window.addEventListener('firebase-auth-state', event => applyFirebaseAuthState(event.detail?.user || null));
        if (window.CubeAuth?.getCurrentUser) applyFirebaseAuthState(window.CubeAuth.getCurrentUser());

        DOM('authSyncNowBtn')?.addEventListener('click', async () => {
            const button = DOM('authSyncNowBtn');
            const user = window.CubeAuth?.getCurrentUser?.();
            if (!user) {
                applyFirebaseAuthState(null);
                DOM('authAccountOverlay')?.classList.remove('visible');
                document.querySelector('[data-auth-tab="login"]').click();
                DOM('authOverlay')?.classList.add('visible');
                return;
            }
            button.disabled = true;
            // Whatever happens to the sync, the button never stays locked.
            const unlock = setTimeout(() => { button.disabled = false; }, 25000);
            try { await window.AppSync?.requestSync?.({ verify: true }); }
            finally { clearTimeout(unlock); button.disabled = false; }
        });

        const authBtn = document.getElementById('authBtn');
        if (authBtn) {
            authBtn.addEventListener('click', () => {
                const authUser = AppStorage.getJSON('authUser');
                if (authUser) {
                    const lang = getLang();
                    const t = translations[lang];
                    DOM('authAccountTitle').textContent = authUser.nickname || authUser.email || '';
                    const equippedTitle=window.progression?.getEquippedTitle?.(),titlePreview=DOM('authAccountEquippedTitle');
                    titlePreview.classList.toggle('hidden',!equippedTitle);titlePreview.innerHTML=equippedTitle?window.progression._titleMarkup(equippedTitle):'';
                    window.progression?.fitTitleElements?.(titlePreview);
                    DOM('authAccountEmail').textContent = authUser.email || '';
                    DOM('authAccountCloseBtn').textContent = t.authAccountCloseBtn;
                    DOM('authSyncNowBtn').textContent = t.syncNow;
                    DOM('authChangeNicknameBtn').textContent = t.authChangeNicknameBtn;
                    DOM('authLogoutBtn').textContent = t.authLogoutBtn;
                    DOM('authLogoutConfirmTitle').textContent = t.authLogoutConfirm;
                    DOM('authLogoutCancelBtn').textContent = t.authLogoutCancelBtn;
                    DOM('authLogoutConfirmBtn').textContent = t.authLogoutBtn;
                    DOM('authChangeNicknameTitle').textContent = t.authChangeNicknameTitle;
                    DOM('authNewNicknameLabel').textContent = t.authNewNicknameLabel;
                    DOM('authChangeNicknameSaveBtn').textContent = t.authChangeNicknameSaveBtn;
                    DOM('authChangeNicknameCancelBtn').textContent = t.authChangeNicknameCancelBtn;
                    DOM('authDeleteAccountBtn').textContent = t.authDeleteAccountBtn;
                    DOM('authDeleteAccountTitle').textContent = t.authDeleteAccountTitle;
                    DOM('authDeleteAccountWarning').textContent = t.authDeleteAccountWarning;
                    DOM('authDeleteAccountCancelBtn').textContent = t.authDeleteAccountCancelBtn;
                    DOM('authDeleteAccountConfirmBtn').textContent = t.authDeleteAccountConfirmBtn;
                    DOM('authNewNickname').value = authUser.nickname || '';
                    const authChangeNicknameErrorEl = DOM('authChangeNicknameError');
                    if (authChangeNicknameErrorEl) authChangeNicknameErrorEl.classList.remove('visible');
                    // Always reopen on the account view, not mid-confirmation.
                    DOM('authAccountView').classList.remove('hidden');
                    DOM('authChangeNicknameView').classList.add('hidden');
                    DOM('authLogoutConfirmView').classList.add('hidden');
                    DOM('authDeleteAccountView').classList.add('hidden');
                    DOM('authAccountOverlay').classList.add('visible');
                } else {
                    document.querySelector('[data-auth-tab="login"]').click();
                    DOM('authOverlay').classList.add('visible');
                }
            });
        }
        const authAccountCloseBtn = document.getElementById('authAccountCloseBtn');
        if (authAccountCloseBtn) {
            authAccountCloseBtn.addEventListener('click', () => {
                DOM('authAccountOverlay').classList.remove('visible');
            });
        }
        const authChangeNicknameBtn = document.getElementById('authChangeNicknameBtn');
        if (authChangeNicknameBtn) {
            authChangeNicknameBtn.addEventListener('click', () => {
                const authUser = AppStorage.getJSON('authUser');
                const errEl = DOM('authChangeNicknameError');
                if (errEl) errEl.classList.remove('visible');
                DOM('authNewNickname').value = (authUser && authUser.nickname) || '';
                DOM('authAccountView').classList.add('hidden');
                DOM('authChangeNicknameView').classList.remove('hidden');
            });
        }
        const authChangeNicknameCancelBtn = document.getElementById('authChangeNicknameCancelBtn');
        if (authChangeNicknameCancelBtn) {
            authChangeNicknameCancelBtn.addEventListener('click', () => {
                DOM('authChangeNicknameView').classList.add('hidden');
                DOM('authAccountView').classList.remove('hidden');
            });
        }
        const authChangeNicknameSaveBtn = document.getElementById('authChangeNicknameSaveBtn');
        if (authChangeNicknameSaveBtn) {
            authChangeNicknameSaveBtn.addEventListener('click', () => {
                const lang = getLang();
                const t = translations[lang];
                const errEl = DOM('authChangeNicknameError');
                const showErr = (msg) => { errEl.textContent = msg; errEl.classList.add('visible'); };
                errEl.classList.remove('visible');

                const newNickname = DOM('authNewNickname').value.trim();
                const authUser = AppStorage.getJSON('authUser');

                if (!newNickname) {
                    showErr(t.authErrRequired);
                    return;
                }
                if (authUser && newNickname === authUser.nickname) {
                    // No actual change -- just go back without hitting Firebase.
                    DOM('authChangeNicknameView').classList.add('hidden');
                    DOM('authAccountView').classList.remove('hidden');
                    return;
                }
                if (!window.CubeAuth || !window.CubeAuth.changeNickname) {
                    showErr(t.authErrGeneric);
                    return;
                }

                authChangeNicknameSaveBtn.disabled = true;
                (async () => {
                    try {
                        const updatedNickname = await window.CubeAuth.changeNickname(newNickname);
                        const updatedUser = { ...(authUser || {}), nickname: updatedNickname };
                        AppStorage.setJSON('authUser', updatedUser);
                        updateAuthBtnUI();
                        DOM('authAccountTitle').textContent = updatedNickname;
                        DOM('authChangeNicknameView').classList.add('hidden');
                        DOM('authAccountView').classList.remove('hidden');
                    } catch (error) {
                        if (error.code === 'nickname-in-use') {
                            showErr(t.authErrNicknameInUse);
                        } else {
                            showErr(window.authFirebaseErrorMessage(error.code, lang));
                        }
                    } finally {
                        authChangeNicknameSaveBtn.disabled = false;
                    }
                })();
            });
        }
        // "Log out" (in the account view) doesn't sign out immediately --
        // it swaps to an in-modal confirmation step. We avoid the native
        // confirm() dialog here since some recording/automation setups
        // suppress it silently, which made the button look broken.
        const authLogoutBtn = document.getElementById('authLogoutBtn');
        if (authLogoutBtn) {
            authLogoutBtn.addEventListener('click', () => {
                DOM('authAccountView').classList.add('hidden');
                DOM('authLogoutConfirmView').classList.remove('hidden');
            });
        }
        const authLogoutCancelBtn = document.getElementById('authLogoutCancelBtn');
        if (authLogoutCancelBtn) {
            authLogoutCancelBtn.addEventListener('click', () => {
                DOM('authLogoutConfirmView').classList.add('hidden');
                DOM('authAccountView').classList.remove('hidden');
            });
        }
        const authLogoutConfirmBtn = document.getElementById('authLogoutConfirmBtn');
        if (authLogoutConfirmBtn) {
            authLogoutConfirmBtn.addEventListener('click', () => {
                authLogoutConfirmBtn.disabled = true;
                const finishLogout = () => {
                    AppStorage.setJSON('authUser', null);
                    updateAuthBtnUI();
                    authLogoutConfirmBtn.disabled = false;
                    DOM('authAccountOverlay').classList.remove('visible');
                };
                if (window.CubeAuth && window.CubeAuth.logout) {
                    // Unsent solves go out while there is still an account to send them to.
                        Promise.resolve(window.AppSync?.flushEverything?.())
                            .catch(() => {})
                            .then(() => window.CubeAuth.logout()).catch(e => console.error('Logout failed:', e)).finally(finishLogout);
                } else {
                    // Firebase module hasn't loaded in this page load (network
                    // hiccup, blocked request, etc). Still let the person log
                    // out locally rather than leaving the button stuck.
                    console.error('window.CubeAuth is not available -- firebase-init.js may not have loaded. Logging out locally only.');
                    finishLogout();
                }
            });
        }
        const authDeleteAccountBtn = document.getElementById('authDeleteAccountBtn');
        const authDeleteAccountCancelBtn = document.getElementById('authDeleteAccountCancelBtn');
        const authDeleteAccountConfirmBtn = document.getElementById('authDeleteAccountConfirmBtn');
        const clearDeletedAccountLocalData = () => {
            AppWindows.finishUndo();
            // Keep device-level preferences, but remove account data,
            // auth caches, pending writes and safety copies.
            const keys = [
                'authUser', 'cubeTimerSessions', 'cubeTimerCurrentSession',
                'progressionStateV1', 'customPhrases', 'customPhrasesUpdatedAt',
                'deletedSolveIds', 'deletedSessionIds', 'pendingSolveIds',
                'pendingDeleteIds', 'cubeTimerSessionsSafetyBackup',
                'cubeTimerSessionsSafetyBackupInfo', 'cubeTimerSessionsDamaged', 'lastSyncedUid',
                'lastSyncedAt', 'cloudSyncCursorV3', 'cloudSyncInitializedV3',
                'cloudPacksCursor', 'cloudSolvesRev', 'cloudSolvesReadAt',
                'syncProtocolVersion', 'syncLocalSolveCount', 'leaderboardLastSig'
            ];
            window.AutoSave?.forget(AppStorage.getRaw('lastSyncedUid')).catch(() => {});
            try {
                keys.forEach(key => localStorage.removeItem(key));
                Object.keys(localStorage).filter(key =>
                    key.startsWith('syncLocalSolveCount:') || key.startsWith('leaderboardLastSig:') || key.startsWith('accountDeletionPending:')
                ).forEach(key => localStorage.removeItem(key));
            } catch (_) { /* best effort; cloud deletion already completed */ }
            // The open page still holds everything and would save it again
            this.replaceSessions(null);
            this._updateHonestModeBtn();
            this.generateScramble();
            window.commentary?.setCustomPhrases({}, 0);
            window.progression?.clearLocalState();
        };
        authDeleteAccountBtn?.addEventListener('click', () => {
            DOM('authAccountView').classList.add('hidden');
            DOM('authDeleteAccountView').classList.remove('hidden');
            DOM('authDeleteAccountError').classList.remove('visible');
            DOM('authDeleteAccountStatus').classList.add('hidden');
        });
        authDeleteAccountCancelBtn?.addEventListener('click', () => {
            DOM('authDeleteAccountView').classList.add('hidden');
            DOM('authAccountView').classList.remove('hidden');
        });
        authDeleteAccountConfirmBtn?.addEventListener('click', async () => {
            const lang = getLang();
            const t = translations[lang];
            const errorEl = DOM('authDeleteAccountError');
            const statusEl = DOM('authDeleteAccountStatus');
            const setError = (message) => { errorEl.textContent = message; errorEl.classList.add('visible'); };
            errorEl.classList.remove('visible');
            statusEl.textContent = t.authDeleteAccountWorking;
            statusEl.classList.remove('hidden');
            authDeleteAccountConfirmBtn.disabled = true;
            try {
                const deletingUser = window.CubeAuth?.getCurrentUser?.();
                if (!deletingUser) throw Object.assign(new Error('auth-required'), { code: 'auth-required' });
                // Prevent sync/publish from recreating data while the
                // three deletion stages are running or awaiting retry.
                AppStorage.setJSON(`accountDeletionPending:${deletingUser.uid}`, { startedAt: Date.now() });
                // Order matters: keep Auth alive until Firestore and
                // Redis are gone. All three operations are retry-safe.
                await window.CubeAuth.deleteCurrentUserData();
                if (!window.leaderboard?.deleteRemoteAccount) throw new Error('leaderboard-delete-unavailable');
                await window.leaderboard.deleteRemoteAccount();
                await window.CubeAuth.deleteCurrentUser();
                await window.AppSync?.forgetAccount?.(deletingUser.uid);
                clearDeletedAccountLocalData();
                statusEl.textContent = t.authDeleteAccountSuccess;
                window.dispatchEvent(new CustomEvent('firebase-auth-state', { detail: { user: null } }));
                setTimeout(() => DOM('authAccountOverlay')?.classList.remove('visible'), 900);
            } catch (error) {
                statusEl.classList.add('hidden');
                const code = error?.code || '';
                if (code === 'auth/requires-recent-login') {
                    setError(t.authDeleteAccountReauth);
                } else {
                    console.error('Account deletion failed:', error);
                    setError(t.authDeleteAccountError);
                }
            } finally {
                authDeleteAccountConfirmBtn.disabled = false;
            }
        });
        // "Log in" and "Sign up" are two pages; Enter presses the button of the open one
        const showAuthPage = name => {
            document.querySelectorAll('[data-auth-tab]').forEach(tab => {
                tab.classList.toggle('active', tab.dataset.authTab === name);
                tab.setAttribute('aria-selected', tab.dataset.authTab === name);
            });
            document.querySelectorAll('[data-auth-page]').forEach(page => page.classList.toggle('hidden', page.dataset.authPage !== name));
        };
        DOM('authTabs').addEventListener('click', event => {
            const tab = event.target.closest('[data-auth-tab]');
            if (tab) showAuthPage(tab.dataset.authTab);
        });
        document.querySelectorAll('[data-auth-page]').forEach(page => page.addEventListener('keydown', event => {
            if (event.key === 'Enter' && event.target.matches('input')) page.querySelector('.new-session-btn.primary').click();
        }));
        const authRegisterBtn = document.getElementById('authRegisterBtn');
        if (authRegisterBtn) {
            authRegisterBtn.addEventListener('click', () => {
                const lang = getLang();
                const t = translations[lang];
                const errEl = DOM('authRegError');
                const showErr = (msg) => { errEl.textContent = msg; errEl.classList.add('visible'); };
                errEl.classList.remove('visible');

                const nickname = DOM('authRegNickname').value.trim();
                const email = DOM('authRegEmail').value.trim();
                const password = DOM('authRegPassword').value;
                const passwordRepeat = DOM('authRegPasswordRepeat').value;

                if (!nickname || !email || !password || !passwordRepeat) {
                    showErr(t.authErrRequired);
                    return;
                }
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    showErr(t.authErrEmailFormat);
                    return;
                }
                if (password.length < 6) {
                    showErr(t.authErrPasswordShort);
                    return;
                }
                if (password !== passwordRepeat) {
                    showErr(t.authErrPasswordMismatch);
                    return;
                }

                // Validation passed -- create the account.
                authRegisterBtn.disabled = true;
                (async () => {
                    try {
                        const user = await window.CubeAuth.registerWithNickname(nickname, email, password);
                        AppStorage.setJSON('authUser', { uid: user.uid, nickname, email });
                        updateAuthBtnUI();
                        await window.AppSync.requestSync();
                        DOM('authOverlay').classList.remove('visible');
                        DOM('authWarningOverlay').classList.remove('visible');
                    } catch (error) {
                        if (error.code === 'nickname-in-use') {
                            showErr(lang === 'ru' ? 'Этот ник уже занят' : 'This nickname is already taken');
                        } else {
                            showErr(window.authFirebaseErrorMessage(error.code, lang));
                        }
                    } finally {
                        authRegisterBtn.disabled = false;
                    }
                })();
            });
        }
        const authLoginBtn = document.getElementById('authLoginBtn');
        if (authLoginBtn) {
            authLoginBtn.addEventListener('click', () => {
                const lang = getLang();
                const t = translations[lang];
                const errEl = DOM('authLoginError');
                const showErr = (msg) => { errEl.textContent = msg; errEl.classList.add('visible'); };
                errEl.classList.remove('visible');

                const email = DOM('authLoginId').value.trim();
                const password = DOM('authLoginPassword').value;

                if (!email || !password) {
                    showErr(t.authErrRequired);
                    return;
                }
                if (!email.includes('@')) {
                    showErr(t.authErrLoginByEmail);
                    return;
                }

                authLoginBtn.disabled = true;
                (async () => {
                    try {
                        const cred = await window.CubeAuth.loginWithEmail(email, password);
                        AppStorage.setJSON('authUser', {
                            uid: cred.user.uid,
                            nickname: cred.user.displayName || '',
                            email: cred.user.email
                        });
                        updateAuthBtnUI();
                        await window.AppSync.requestSync();
                        DOM('authOverlay').classList.remove('visible');
                        DOM('authWarningOverlay').classList.remove('visible');
                    } catch (error) {
                        if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found') {
                            const methods = await window.CubeAuth.getSignInMethods(email);
                            if (methods.includes('google.com') && !methods.includes('password')) {
                                showErr(t.authErrUseGoogle);
                                return;
                            }
                        }
                        showErr(window.authFirebaseErrorMessage(error.code, lang));
                    } finally {
                        authLoginBtn.disabled = false;
                    }
                })();
            });
        }
        DOM('authForgotBtn').addEventListener('click', async () => {
            const button = DOM('authForgotBtn'), errEl = DOM('authLoginError');
            const showErr = message => { errEl.textContent = message; errEl.classList.add('visible'); };
            errEl.classList.remove('visible');
            const answer = await AppWindows.prompt(tr('authForgotTitle'), DOM('authLoginId').value.trim(), { text: tr('authForgotText'), okText: tr('authForgotSend') });
            if (answer === null) return;
            const email = answer.trim();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return showErr(tr('authErrEmailFormat'));
            DOM('authLoginId').value = email;
            if (!window.CubeAuth) return showErr(tr('authErrNetwork'));
            button.disabled = true;
            try {
                await window.CubeAuth.sendPasswordReset(email, getLang());
            } catch (error) {
                // Whether such an account exists is nobody else's business: the same answer
                if (error.code !== 'auth/user-not-found') return showErr(window.authFirebaseErrorMessage(error.code, getLang()));
            } finally {
                button.disabled = false;
            }
            AppWindows.notice(tr('authForgotSent'), tr('authForgotSentText', { email }));
        });
        const authGoogleBtn = document.getElementById('authGoogleBtn');
        if (authGoogleBtn) {
            authGoogleBtn.addEventListener('click', () => {
                const lang = getLang();
                const errEl = DOM('authGoogleError');
                const showErr = (msg) => { errEl.textContent = msg; errEl.classList.add('visible'); };
                errEl.classList.remove('visible');

                authGoogleBtn.disabled = true;
                (async () => {
                    try {
                        const cred = await window.CubeAuth.loginWithGoogle();
                        const nickname = await window.CubeAuth.ensureUserProfile(cred.user);
                        AppStorage.setJSON('authUser', {
                            uid: cred.user.uid,
                            nickname,
                            email: cred.user.email
                        });
                        updateAuthBtnUI();
                        await window.AppSync.requestSync();
                        DOM('authOverlay').classList.remove('visible');
                        DOM('authWarningOverlay').classList.remove('visible');
                    } catch (error) {
                        showErr(window.authFirebaseErrorMessage(error.code, lang));
                    } finally {
                        authGoogleBtn.disabled = false;
                    }
                })();
            });
        }
        const authWarningCloseBtn = document.getElementById('authWarningCloseBtn');
        if (authWarningCloseBtn) {
            authWarningCloseBtn.addEventListener('click', () => {
                DOM('authWarningOverlay').classList.remove('visible');
            });
        }
        const authWarningLoginBtn = document.getElementById('authWarningLoginBtn');
        if (authWarningLoginBtn) {
            authWarningLoginBtn.addEventListener('click', () => {
                DOM('authWarningOverlay')?.classList.remove('visible');
                document.querySelector('[data-auth-tab="login"]').click();
                DOM('authOverlay')?.classList.add('visible');
            });
        }
        // Not-logged-in nudge disabled: it was confusing for first-time
        // visitors (shows a red warning before they understand the app).
    }
});
