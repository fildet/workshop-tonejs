import { resizeCanvas, drawStroke, lineLine, clamp, lerp, buildScale, quantize } from './utilities.js';

const canvas = document.querySelector('canvas');

const settings = Object.freeze({
    canvas,
    context: canvas.getContext('2d'),
    transport: Tone.getTransport(),
    voices: new Map(), // stroke → { synth, playing }
});

// Everything that changes while the sketch runs
let state = Object.freeze({
    bpm: 120,
    loopLength: '4m',
    strokes: [],
    currentStroke: [],
    coords: { x: 0, y: 0 },
    isPainting: false,
    octaveRange: { low: Tone.Frequency('C2').toMidi(), high: Tone.Frequency('C5').toMidi() },
    quantize: false,
    snapAmount: 0, // 0 = raw, 1 = fully snapped (animated)
    root: 0,       // 0 = C
    mode: 'ionian',
    scale: buildScale(0, 'ionian'),
});

function saveState(s) {
    state = Object.freeze({
        ...state,
        ...s,
    });
}

// MARK: Draw loop

function update() {
    updateSnap();
    use();
    requestAnimationFrame(update);
}

function use() {
    const { coords, isPainting, strokes, currentStroke } = state;
    const { context } = settings;

    context.clearRect(0, 0, canvas.width, canvas.height);

    drawGrid();

    context.lineWidth = 5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = 'black';

    for (const stroke of strokes) {
        drawStroke(context, displayStroke(stroke));
    }

    if (isPainting) {
        // Include the pointer as a point so the line follows it
        drawStroke(context, displayStroke([...currentStroke, coords]));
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

function drawGrid() {
    const { context } = settings;
    const { low, high } = state.octaveRange;

    context.save();
    context.globalAlpha = state.snapAmount; // grid fades in with quantization
    context.lineWidth = 1;

    for (const note of state.scale) {
        if (note < low || note > high) continue;

        const y = midiToY(note);
        context.strokeStyle = 'rgba(0, 0, 0, 0.3)';

        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(canvas.width, y);
        context.stroke();
    }

    context.restore();
}

// MARK: Drawing input

function setupPointer() {
    canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId); // keep getting events even if the pointer leaves the canvas
        const point = { x: e.offsetX, y: e.offsetY };
        saveState({ isPainting: true, coords: point, currentStroke: [point] });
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
    const quantizeButton = document.querySelector('#quantize');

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

    quantizeButton.addEventListener('click', () => {
        saveState({ quantize: !state.quantize });
        quantizeButton.classList.toggle('active', state.quantize);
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

    // Read the drawing at the playhead, 64 times per bar
    new Tone.Loop((time) => {
        if (transport.state !== 'started') return; // ignore late callbacks after stop

        const x = progressAt(time) * canvas.width;

        for (const stroke of state.strokes) {
            const voice = getVoice(stroke);                   // raw stroke as the key
            const y = findCrossing(displayStroke(stroke), x); // displayed points for the pitch

            if (y !== null) {
                const freq = yToFreq(y);
                if (voice.playing) {
                    voice.synth.frequency.linearRampToValueAtTime(freq, time); // glide
                } else {
                    voice.synth.triggerAttack(freq, time); // playhead reached the stroke
                    voice.playing = true;
                }
            } else if (voice.playing) {
                voice.synth.triggerRelease(time); // playhead left the stroke
                voice.playing = false;
            }
        }
    }, '64n').start(0);

    // Silence every held note when the transport stops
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

/** One synth per stroke, so every stroke can hold and glide its own note. */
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

/** The y where the stroke crosses the vertical line at x, or null. */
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
    const { low, high } = state.octaveRange;
    const t = clamp(y / canvas.height, 0, 1); // 0 = top, 1 = bottom
    return high - t * (high - low);
}

function yToFreq(y) {
    return Tone.Frequency(yToMidi(y), 'midi').toFrequency();
}

// MARK: Quantization

/** MIDI note → canvas y. The reverse of yToMidi. */
function midiToY(midi) {
    const { low, high } = state.octaveRange;
    return ((high - midi) / (high - low)) * canvas.height;
}

/** Move a y to the row of the nearest scale note. */
function snapY(y) {
    return midiToY(quantize(yToMidi(y), state.scale));
}

/** Slide snapAmount toward 1 (quantize on) or 0 (off). */
function updateSnap() {
    const target = state.quantize ? 1 : 0;
    let amount = state.snapAmount + (target - state.snapAmount) * 0.15;

    if (Math.abs(target - amount) < 0.001) amount = target; // finish the slide exactly

    if (amount !== state.snapAmount) saveState({ snapAmount: amount });
}

/**
 * The stroke as it should be drawn and played: the raw points, moved
 * toward their snapped rows by snapAmount. The saved stroke never changes.
 */
function displayStroke(points) {
    const amount = state.snapAmount;
    if (amount === 0 || points.length === 0) return points;

    const result = [];
    let prevSnapped = null;

    for (const p of points) {
        const snapped = snapY(p.y);

        // Moved to a different row: add a corner so the line steps instead of slanting
        if (prevSnapped !== null && snapped !== prevSnapped) {
            result.push({ x: p.x, y: lerp(p.y, prevSnapped, amount) });
        }

        result.push({ x: p.x, y: lerp(p.y, snapped, amount) });
        prevSnapped = snapped;
    }

    return result;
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
