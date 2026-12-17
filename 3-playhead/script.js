import { resizeCanvas, drawStroke, lineLine, clamp } from './utilities.js';

const canvas = document.querySelector('canvas');

// Things that are set once and never replaced
const settings = Object.freeze({
    canvas,
    context: canvas.getContext('2d'),
    synth: new Tone.Synth().toDestination(), // ▶ STEP 4 (live): delete, each stroke gets its own synth
    transport: Tone.getTransport(),
    voices: new Map(), 
});

// Everything that changes while the sketch runs
let state = Object.freeze({
    bpm: 120,
    loopLength: '4m', // one trip across the screen
    strokes: [],
    currentStroke: [],
    coords: { x: 0, y: 0 },
    isPainting: false,
    octaveRange: { low: Tone.Frequency('C2').toMidi(), high: Tone.Frequency('C5').toMidi() },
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
    const { coords, isPainting, strokes, currentStroke } = state;
    const { context } = settings;

    context.clearRect(0, 0, canvas.width, canvas.height);

    context.lineWidth = 5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = 'black';

    for (const stroke of strokes) {
        drawStroke(context, stroke);
    }

    if (isPainting) {
        // Include the pointer as a point so the line follows it
        drawStroke(context, [...currentStroke, coords]);
    }

    drawPlayhead();
}

function drawPlayhead() {
    const { context } = settings;
    const x = progressAt(Tone.immediate()) * canvas.width;

    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, canvas.height);
    context.lineWidth = 1;
    context.strokeStyle = 'red';
    context.stroke();
}

// MARK: Drawing input

function setupPointer() {
    canvas.addEventListener('pointerdown', async (e) => {
        canvas.setPointerCapture(e.pointerId); // keep getting events even if the pointer leaves the canvas
        const point = { x: e.offsetX, y: e.offsetY };
        saveState({ isPainting: true, coords: point, currentStroke: [point] });

        // ▶ STEP 4 (live): delete the tap note, the drawing will make the sound now
        await Tone.start(); // browsers only allow audio after a click
        settings.synth.triggerAttackRelease('C4', '8n');
    });

    canvas.addEventListener('pointermove', (e) => {
        const coords = { x: e.offsetX, y: e.offsetY };
        let { currentStroke } = state;

        if (state.isPainting) {
            const last = currentStroke[currentStroke.length - 1];
            // Only save a new point every 10px, so strokes don't get huge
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
            // A single tap has no line to play, so only keep real strokes
            strokes: currentStroke.length > 1 ? [...strokes, currentStroke] : strokes,
            currentStroke: [],
        });
    };

    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);
}

// MARK: Buttons

function setupButtons() {
    const playButton = document.querySelector('#play-startAudio');
    const muteButton = document.querySelector('#mute');

    playButton.addEventListener('click', async () => {
        await Tone.start(); // browsers only allow audio after a click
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
    const loopTicks = Tone.Time(state.loopLength).toTicks();
    return (settings.transport.getTicksAtTime(time) % loopTicks) / loopTicks;
}

function setupTransport() {
    const { transport } = settings;

    transport.bpm.value = state.bpm;
    transport.loop = true;
    transport.loopEnd = state.loopLength;

    new Tone.Loop((time) => {
        settings.synth.triggerAttackRelease('C6', '32n', time);
    }, '4n').start(0);

    for (const event of ['stop', 'pause']) {
        transport.on(event, (time) => {
            for (const voice of settings.voices.values()) {
                voice.synth.triggerRelease(time);
                voice.playing = false;
            }
        });
    }
}

// MARK: Sound


function getVoice(stroke) {
    const { voices } = settings;

    if (!voices.has(stroke)) {
        const synth = new Tone.Synth({
            oscillator: { type: 'sine' },
            envelope: { attack: 0.05, decay: 0, sustain: 1, release: 0.3 },
            volume: -12,
        }).toDestination();

        voices.set(stroke, { synth, playing: false });
    }

    return voices.get(stroke);
}

/**
 * PROVIDED for step 4
 * The y where the stroke crosses the vertical line at x, or null.
 */
function findCrossing(points, x) {
    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];

        const hit = lineLine(a.x, a.y, b.x, b.y, x, 0, x, canvas.height);
        if (hit) return hit.y;
    }

    return null;
}

/** Canvas y → (fractional) MIDI note. Top = high, bottom = low. */
function yToMidi(y) {
    // ▶ STEP 4 (live)
}

function yToFreq(y) {
    // ▶ STEP 4 (live)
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
