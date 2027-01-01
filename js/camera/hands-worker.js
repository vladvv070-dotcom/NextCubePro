/* ============================================================
   Next Cube Pro -- finds the hands in a picture of the camera
   Runs beside the page, so the timer stays smooth. The model (MediaPipe
   Hand Landmarker) is loaded from this site and works on the device:
   a picture is looked at and thrown away, nothing is sent.
   ============================================================ */

const LIBRARY = new URL('../../vendor/mediapipe-0.10.21/', self.location).href;
importScripts(`${LIBRARY}vision.js`);

// Each half of the picture has a finder of its own: in the whole picture
// hands on the table are too small for the model, and one of them gets lost
const PARTS = [{ x: 0, y: 0, w: 0.56, h: 1 }, { x: 0.44, y: 0, w: 0.56, h: 1 }];
const SLOW_MS = 120;   // for a picture: then the processor is tried too
const LARGEST = 480;   // a half, in points
const SMALL = 128;     // the small grey picture that goes back, for the exact moment

let model = null, finders = [], lastTime = 0;
let places = [null, null];           // where the hands lie, after the calibration
const lost = [0, 0], close = [false, false];
const halves = PARTS.map(() => new OffscreenCanvas(8, 8)), small = new OffscreenCanvas(8, 8);

const makeFinder = delegate => Vision.HandLandmarker.createFromOptions(
    { wasmLoaderPath: `${LIBRARY}vision_wasm_internal.js`, wasmBinaryPath: `${LIBRARY}vision_wasm_internal.wasm` },
    {
        baseOptions: { modelAssetBuffer: model.slice(), delegate },
        runningMode: 'VIDEO', numHands: 1,
        // Low: blurred hands and hands behind the cube are hands too, the place and the pose are checked later
        minHandDetectionConfidence: 0.2, minHandPresenceConfidence: 0.2, minTrackingConfidence: 0.2
    }
);

// Ready to work: the first pictures are slow, so they are empty ones. Returns the time for a picture.
async function start(delegate) {
    finders = [];
    for (const part of PARTS) finders.push(await makeFinder(delegate));
    const blank = new OffscreenCanvas(640, 480);
    blank.getContext('2d').fillRect(0, 0, 640, 480);
    let time = 0;
    for (let i = 0; i < 3; i++) {
        const from = performance.now();
        look(blank, 0);
        time = performance.now() - from;
    }
    lost.fill(0);
    return time;
}

// A graphics card that is only imitated by the processor is slower than the processor itself
function hasGraphicsCard() {
    const gl = new OffscreenCanvas(1, 1).getContext('webgl2'), info = gl?.getExtension('WEBGL_debug_renderer_info');
    return !!gl && !(info && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
}

async function startBest() {
    const response = await fetch(`${LIBRARY}hand_landmarker.task`);
    if (!response.ok) throw new Error(`${response.status} ${response.url}`);
    model = new Uint8Array(await response.arrayBuffer());
    let time = Infinity;
    if (hasGraphicsCard()) {
        try { time = await start('GPU'); } catch { /* the processor can do it */ }
        if (time < SLOW_MS) return 'GPU';
    }
    const first = finders;
    const own = await start('CPU'), useless = own <= time ? first : finders;
    if (useless === finders) finders = first;
    for (const finder of useless) finder.close();
    return own <= time ? 'CPU' : 'GPU';
}

function look(picture, t) {
    const { width, height } = picture, time = lastTime = Math.max(lastTime + 1, Math.round(t));
    const hands = PARTS.map((part, z) => {
        // A hand that got lost is looked for in its half and closer at its place, by turns
        if (lost[z] > 1 && places[z]) close[z] = !close[z];
        const { x, y, w, h } = close[z] && places[z] || part;
        const canvas = halves[z], scale = Math.min(close[z] ? 3 : 1, LARGEST / Math.max(w * width, h * height));
        const across = Math.round(w * width * scale), down = Math.round(h * height * scale);
        if (canvas.width !== across || canvas.height !== down) { canvas.width = across; canvas.height = down; }
        canvas.getContext('2d').drawImage(picture, x * width, y * height, w * width, h * height, 0, 0, across, down);
        const found = finders[z].detectForVideo(canvas, time).landmarks[0];
        lost[z] = found ? 0 : lost[z] + 1;
        // In parts of the whole picture
        return found ? found.flatMap(point => [x + point.x * w, y + point.y * h]) : null;
    });
    const down = Math.round(SMALL * height / width);
    if (small.width !== SMALL || small.height !== down) { small.width = SMALL; small.height = down; }
    const pen = small.getContext('2d', { willReadFrequently: true });
    pen.imageSmoothingQuality = 'medium';
    pen.drawImage(picture, 0, 0, SMALL, down);
    const { data } = pen.getImageData(0, 0, SMALL, down), grey = new Uint8Array(SMALL * down);
    for (let i = 0; i < grey.length; i++) grey[i] = (data[i * 4] * 3 + data[i * 4 + 1] * 6 + data[i * 4 + 2]) / 10;
    return { t, hands, grey, width: SMALL, height: down };
}

self.onmessage = async ({ data }) => {
    try {
        if (data.start) {
            self.postMessage({ ready: await startBest() });
        } else if (data.places) {
            places = data.places;
        } else if (data.picture) {
            const answer = look(data.picture, data.t);
            data.picture.close();
            self.postMessage(answer, [answer.grey.buffer]);
        }
    } catch (error) {
        self.postMessage({ error: String(error?.message || error), loading: !!data.start });
    }
};
