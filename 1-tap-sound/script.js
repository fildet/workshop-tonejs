import { resizeCanvas, drawStroke } from './utilities.js';

const canvas = document.querySelector('canvas');

// Things that are set once and never replaced
const settings = Object.freeze({
    canvas,
    context: canvas.getContext('2d'),
    synth: new Tone.Synth().toDestination(),
});

let state = Object.freeze({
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


function update() {
    use();
    requestAnimationFrame(update);
}

function use() {
    // ▶ STEP 2 (live): clear the canvas, then draw the strokes
}

function setupPointer() {
    canvas.addEventListener('pointerdown', async (e) => {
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

// MARK: Setup

function setup() {
    resizeCanvas(canvas);
    window.addEventListener('resize', () => resizeCanvas(canvas));

    // setupPointer();
    update();
}

setup();
