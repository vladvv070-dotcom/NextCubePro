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
const SMALLEST = 0.1;  // a hand, in heights of the picture
const SMALL = 128;     // the small grey picture that goes back, for the exact moment

let model = null, finders = [], lastTime = 0;
let places = [null, null];           // where the hands lie, after the calibration
const close = [false, false], held = [0, 0];
const NOTHING = new OffscreenCanvas(64, 64);
NOTHING.getContext('2d').fillRect(0, 0, 64, 64);
let lies = [0, 0];                   // what the page thought of the hands in the picture before
let clock = 0, took = 0;              // the finders want a growing time
const halves = PARTS.map(() => new OffscreenCanvas(8, 8)), small = new OffscreenCanvas(8, 8);

const makeFinder = delegate => Vision.HandLandmarker.createFromOptions(
    { wasmLoaderPath: `${LIBRARY}vision_wasm_internal.js`, wasmBinaryPath: `${LIBRARY}vision_wasm_internal.wasm` },
    {
        baseOptions: { modelAssetBuffer: model.slice(), delegate },
        runningMode: 'VIDEO', numHands: 1,
        // Very low: a bad camera smears hands that move. The place and the pose are checked later.
        minHandDetectionConfidence: 0.05, minHandPresenceConfidence: 0.05, minTrackingConfidence: 0.05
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
    took = time;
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

function find(picture, z) {
    const { width, height } = picture, near = close[z] && places[z], { x, y, w, h } = near || PARTS[z];
    const canvas = halves[z], scale = Math.min(near ? 3 : 1, LARGEST / Math.max(w * width, h * height));
    const across = Math.round(w * width * scale), down = Math.round(h * height * scale);
    if (canvas.width !== across || canvas.height !== down) { canvas.width = across; canvas.height = down; }
    canvas.getContext('2d').drawImage(picture, x * width, y * height, w * width, h * height, 0, 0, across, down);
    const found = finders[z].detectForVideo(canvas, ++clock).landmarks[0];
    if (!found) { held[z] = 0; return null; }
    // In parts of the whole picture
    const points = found.flatMap(point => [x + point.x * w, y + point.y * h]);
    // A finder holds on to what it has found, even to a spot on the table. So a thing too
    // small for a hand is let go, and a hand that does not lie is looked for anew now and then.
    const xs = points.filter((_, i) => i % 2 === 0), ys = points.filter((_, i) => i % 2);
    const tiny = Math.max((Math.max(...xs) - Math.min(...xs)) * width / height, Math.max(...ys) - Math.min(...ys)) < SMALLEST;
    held[z] = lies[z] || !places[z] ? 0 : held[z] + 1;
    if (tiny || held[z] > 8) {
        finders[z].detectForVideo(NOTHING, ++clock);
        held[z] = 0;
        if (!tiny) close[z] = !close[z];
    }
    return tiny ? null : points;
}

function look(picture, t) {
    const { width, height } = picture, from = performance.now();
    clock = Math.max(clock, Math.round(t));
    // The camera gives few pictures: enough time to look twice
    const spare = t - lastTime > took * 3;
    lastTime = t;
    const hands = PARTS.map((part, z) => {
        // A lost hand is looked for in its half and closer at its place by turns,
        // so that it is seen at once when it lies down
        let found = find(picture, z);
        if (!found && places[z]) {
            close[z] = !close[z];
            if (spare) found = find(picture, z);
        }
        return found;
    });
    took += (performance.now() - from - took) * 0.1;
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
            lies = data.lies || lies;
            const answer = look(data.picture, data.t);
            data.picture.close();
            self.postMessage(answer, [answer.grey.buffer]);
        }
    } catch (error) {
        self.postMessage({ error: String(error?.message || error), loading: !!data.start });
    }
};
