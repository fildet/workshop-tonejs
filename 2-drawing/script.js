import { resizeCanvas, drawStroke } from './utilities.js';

const canvas = document.querySelector('canvas');

const settings = Object.freeze({
    canvas,
    context: canvas.getContext('2d'),
    synth: new Tone.Synth().toDestination(),
    transport: Tone.getTransport(), // PROVIDED for step 3
});

// Everything that changes while the sketch runs
let state = Object.freeze({
    bpm: 120,         // PROVIDED for step 3
    loopLength: '4m', // PROVIDED for step 3: one trip across the screen
    strokes: [],
    currentStroke: [],
    coords: { x: 0, y: 0 },
    isPainting: false,
});

function saveState(s) {
    state = Object.freeze({
        ...state,
        ...s,
    });
}

// MARK: Draw loop

function update() {
    use();
    requestAnimationFrame(update);
}

function use() {
    // const { coords, isPainting, strokes, currentStroke } = state;
    // const { context } = settings;

    // context.clearRect(0, 0, canvas.width, canvas.height);

    // context.lineWidth = 5;
    // context.lineCap = 'round';
    // context.lineJoin = 'round';
    // context.strokeStyle = 'black';

    // for (const stroke of strokes) {
    //     drawStroke(context, stroke);
    // }

    // // This is needed while drawing
    // if (isPainting) {
    //     drawStroke(context, [...currentStroke, coords]);
    // }
}

function drawPlayhead() {
    // ▶ STEP 3 (live): draw a red vertical line at the playhead's x
}

// MARK: Drawing input

function setupPointer() {
    canvas.addEventListener('pointerdown', async (e) => {
        canvas.setPointerCapture(e.pointerId);
        const point = { x: e.offsetX, y: e.offsetY };
        saveState({ isPainting: true, coords: point, currentStroke: [point] });
    });

    canvas.addEventListener('pointermove', (e) => {
        const coords = { x: e.offsetX, y: e.offsetY };
        let { currentStroke } = state;

        if (state.isPainting) {
            const last = currentStroke[currentStroke.length - 1];
            if (Math.hypot(coords.x - last.x, coords.y - last.y) > 10) {
                currentStroke = [...currentStroke, coords];
            }
        }
        
        saveState({ coords, currentStroke });
    });

    const endStroke = () => {
        if (!state.isPainting) return;
        const { strokes, currentStroke } = state;

        saveState({
            isPainting: false,
            strokes: currentStroke.length > 1 ? [...strokes, currentStroke] : strokes,
            currentStroke: [],
        });
    };

    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);
}

// MARK: Buttons
// PROVIDED for step 3: play/stop starts the transport, mute silences everything

function setupButtons() {
    const playButton = document.querySelector('#play-startAudio');
    const muteButton = document.querySelector('#mute');

    playButton.addEventListener('click', async () => {
        await Tone.start();
        const { transport } = settings;

        if (transport.state === 'started') {
            transport.stop();
            playButton.textContent = '▶';
        } else {
            transport.start();
            playButton.textContent = '⏹';
        }
    });

    muteButton.addEventListener('click', () => {
        const destination = Tone.getDestination();
        destination.mute = !destination.mute;
        muteButton.textContent = destination.mute ? '🔇' : '🔊';
    });
}

// MARK: Transport and playhead

/** How far through the loop we are at `time`: 0 = left edge, 1 = right edge. */
function progressAt(time) {
    // ▶ STEP 3 (live): transport ticks → 0..1
    return 0;
}

function setupTransport() {
    // ▶ STEP 3 (live): set bpm and looping, then add a click on every beat
}

// MARK: Setup

function setup() {
    resizeCanvas(canvas);
    window.addEventListener('resize', () => resizeCanvas(canvas));

    setupPointer();
    setupButtons();
    setupTransport();
    update();
}

setup();
