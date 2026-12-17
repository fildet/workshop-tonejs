import { resizeCanvas } from './utilities.js';

const canvas = document.querySelector('canvas');

const settings = Object.freeze({
    canvas,
    context: canvas.getContext('2d'),
    // ▶ STEP 1: add a synth here
    // synth: new Tone.Synth().toDestination(),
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



function setupPointer() {
    // ▶ STEP 1 (live): play a note when the canvas is tapped
    // canvas.addEventListener('pointerdown', async (e) => {
    //     await Tone.start();
    //     settings.synth.triggerAttackRelease('C4', '8n');
    // });
}

function setup() {
    resizeCanvas(canvas);
    window.addEventListener('resize', () => resizeCanvas(canvas));

    setupPointer();
}

setup();