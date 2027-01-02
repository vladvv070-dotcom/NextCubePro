/* ============================================================
   Next Cube Pro -- sounds and spoken inspection warnings
   ============================================================ */

extendClass(SettingsManager, class {
    // Reuses a single AudioContext for all beeps instead of creating a new one
    // per sound. Repeatedly spinning up fresh AudioContexts (as this used to
    // do) is a well-known cause of glitchy/dropped audio, especially on
    // mobile — some browsers throttle or silently drop sounds when contexts
    // pile up faster than they're garbage-collected.
    _getAudioContext() {
        if (!this._audioCtx || this._audioCtx.state === 'closed') {
            this._audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this._audioCtx.state === 'suspended') {
            this._audioCtx.resume();
        }
        return this._audioCtx;
    }

    playSound(type) {
        if (!this.settings.sounds) return;

        // Create simple beep sounds using Web Audio API
        const audioContext = this._getAudioContext();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        if (type === 'start') {
            oscillator.frequency.value = 800;
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
        } else if (type === 'stop') {
            oscillator.frequency.value = 1000;
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.15);
        }

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.2);
    }

    // Target Time beeps: 'short' = the accelerating warning tick, 'long' = the
    // sustained tone that fires once the goal is missed.
    playTargetBeep(type) {
        if (!this.settings.sounds) return;

        const audioContext = this._getAudioContext();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        if (type === 'long') {
            oscillator.frequency.value = 480;
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode.gain.setValueAtTime(0.3, audioContext.currentTime + 0.55);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.75);
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.8);
        } else {
            oscillator.frequency.value = 1250;
            gainNode.gain.setValueAtTime(0.25, audioContext.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.07);
            oscillator.start(audioContext.currentTime);
            oscillator.stop(audioContext.currentTime + 0.08);
        }
    }

    // Speaks "8 seconds" / "12 seconds" during inspection, matching how a real
    // WCA judge calls out elapsed time. Respects both the master Sound Effects
    // toggle and its own dedicated Voice Warnings toggle; a smart cube used by
    // voice needs them anyway.
    speakInspectionWarning(secondsElapsed) {
        if (!(this.settings.sounds && this.settings.voiceInspectionEnabled) && !CubeVoice.active()) return;
        this.speak(isRu() ? `${secondsElapsed} секунд` : `${secondsElapsed} seconds`);
    }

    // Is there a voice for the language of the site? True as long as it is not known.
    hasVoice() {
        const voices = window.speechSynthesis?.getVoices() || [];
        return !voices.length || voices.some(voice => voice.lang.toLowerCase().startsWith(getLang()));
    }

    // Says a text aloud; what was being said before is cut off.
    speak(text, { quiet = false } = {}) {
        if (!('speechSynthesis' in window)) return;
        const isRuLang = isRu();

        const speakNow = () => {
            try {
                const utterance = new SpeechSynthesisUtterance(text);
                utterance.lang = isRuLang ? 'ru-RU' : 'en-US';
                utterance.rate = 1.05;
                utterance.volume = quiet ? 0 : 1;
                window.speechSynthesis.speak(utterance);
            } catch (e) {
                // Some browser/WebView engines expose `speechSynthesis` without
                // fully supporting it — fail silently rather than throw.
            }
        };

        // Some engines (Android WebViews in particular) haven't loaded any
        // voices yet on first use — getVoices() returns [] and speak() then
        // does nothing audible. If that's the case, wait once for the
        // 'voiceschanged' event (with a short timeout fallback so a solve
        // never hangs waiting on it) before actually speaking.
        const trySpeak = () => {
            if (window.speechSynthesis.getVoices().length > 0 || this._voicesReady) {
                speakNow();
                return;
            }
            let done = false;
            const onVoicesChanged = () => {
                if (done) return;
                done = true;
                this._voicesReady = true;
                window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
                speakNow();
            };
            window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
            // Fallback: some engines never fire voiceschanged at all but can
            // still speak fine with zero voices reported — try anyway after
            // a short wait rather than staying silent forever.
            setTimeout(() => {
                if (done) return;
                done = true;
                window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
                speakNow();
            }, 250);
        };

        // Only cancel if something is actually pending — calling cancel()
        // immediately before speak() in the same tick is a known source of
        // the new utterance getting silently dropped in some engines. A tiny
        // delay after cancelling gives the engine time to actually clear
        // before we queue the next one.
        clearTimeout(this._speakLater);
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
            window.speechSynthesis.cancel();
            this._speakLater = setTimeout(trySpeak, 50);
        } else {
            trySpeak();
        }
    }
});
