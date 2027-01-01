/* ============================================================
   Next Cube Pro -- video of a new best single
   Only if turned on in the settings. Every solve is recorded into the memory
   of the page and forgotten at once, unless it is a new record: then the
   person is asked, and the browser saves the file as a usual download.
   Nothing is sent anywhere.
   ============================================================ */

const SolveVideo = (() => {
    const AFTER_MS = 1200;               // the cube on the table is a part of the solve
    const LONGEST_MS = 10 * 60 * 1000;   // the memory is not endless
    // mp4 opens everywhere; older browsers know only webm
    const TYPES = ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm'];

    let recording = null; // { recorder, parts, limit, done: what to do with the file }

    const show = () => DOM('cameraChip').classList.toggle('is-recording', !!recording);

    function begin(stream) {
        if (!CameraSwitch.read().record || !stream.active) return;
        if (recording?.done) finish(); // the video before is still at its last second
        if (recording) return;
        try {
            const mimeType = TYPES.find(type => MediaRecorder.isTypeSupported(type));
            const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2500000 });
            const own = recording = { recorder, parts: [], done: null, limit: setTimeout(drop, LONGEST_MS) };
            recorder.ondataavailable = ({ data }) => { if (data.size) own.parts.push(data); };
            recorder.onerror = () => { if (recording === own) drop(); };
            recorder.onstop = () => {
                if (recording === own) drop(); // the camera went off
                if (own.done && own.parts.length) own.done(new Blob(own.parts, { type: recorder.mimeType }));
            };
            recorder.start();
        } catch (error) {
            console.error(error); // the solve is more important than its video
            recording = null;
        }
        show();
    }

    function finish() {
        const { recorder, limit } = recording;
        clearTimeout(limit);
        recording = null;
        if (recorder.state !== 'inactive') recorder.stop();
        show();
    }
    function drop() {
        if (recording) finish(); // without "done" the file is thrown away
    }

    // Better than every other solve of this puzzle, in any session. The very first one is not a record.
    function record(id) {
        const { timer } = window, home = Object.values(timer.sessions).find(({ solves }) => solves?.some(solve => solve.id === id));
        if (!home) return null; // deleted meanwhile
        const same = Object.values(timer.sessions).filter(({ discipline }) => discipline === home.discipline).flatMap(({ solves }) => solves || []);
        const time = timer.getBestTime(same.filter(solve => solve.id === id)), before = timer.getBestTime(same.filter(solve => solve.id !== id));
        return time !== null && before !== null && time < before ? { time, before, puzzle: home.discipline } : null;
    }

    function solved({ id }) {
        if (!recording) return;
        if (!record(id)) return drop();
        const own = recording;
        own.done = video => offer(video, id);
        setTimeout(() => { if (recording === own) finish(); }, AFTER_MS);
    }

    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

    async function offer(video, id) {
        const { timer } = window;
        // Not in the middle of the next solve
        while (timer.isRunning || timer.isHolding || timer.isInspecting || AppWindows.isOpen()) await pause(300);
        const best = record(id);
        if (!best) return; // +2, DNF, deleted, or an even better one came
        const time = timer.formatTime(best.time);
        const yes = await AppWindows.confirm(tr('camVideoTitle', { time }), {
            text: tr('camVideoText', { before: timer.formatTime(best.before) }), okText: tr('camVideoSave'), cancelText: tr('camVideoDrop')
        });
        if (yes) save(video, `NextCubePro-PB-${best.puzzle}-${time.replace(':', '-')}-${new Date().toLocaleDateString('sv')}`);
    }

    function save(video, name) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(video);
        link.download = `${name}.${video.type.includes('mp4') ? 'mp4' : 'webm'}`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    }

    return { begin, solved, drop };
})();
