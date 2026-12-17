// MARK: Canvas

/** Match the canvas' drawing size to the size it takes up on the page. */
export function resizeCanvas(canvas) {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
}

/** Draw a list of {x, y} points as one connected line. */
export function drawStroke(context, points) {
    if (points.length === 0) return;

    context.beginPath();
    context.moveTo(points[0].x, points[0].y);

    for (const point of points) {
        context.lineTo(point.x, point.y);
    }

    context.stroke();
}

// MARK: Math

export const clamp = (v, low, high) => Math.min(Math.max(v, low), high);
export const lerp = (a, b, t) => a + (b - a) * t; // PROVIDED for step 5

/**
 * Where segment (x1,y1)→(x2,y2) crosses segment (x3,y3)→(x4,y4), or null if they don't.
 */
export function lineLine(x1, y1, x2, y2, x3, y3, x4, y4) {
    const denom = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1);
    if (denom === 0) return null; // parallel lines never cross

    // How far along each segment the crossing is (0 = start, 1 = end)
    const uA = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / denom;
    const uB = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / denom;

    // The lines would cross, but past the ends of the segments
    if (uA < 0 || uA > 1 || uB < 0 || uB > 1) return null;

    return { x: x1 + uA * (x2 - x1), y: y1 + uA * (y2 - y1) };
}

// MARK: Scales
// PROVIDED for step 5

// 2 = whole step, 1 = half step
const MODES = {
    ionian:     [2, 2, 1, 2, 2, 2, 1],
    dorian:     [2, 1, 2, 2, 2, 1, 2],
    phrygian:   [1, 2, 2, 2, 1, 2, 2],
    lydian:     [2, 2, 2, 1, 2, 2, 1],
    mixolydian: [2, 2, 1, 2, 2, 1, 2],
    aeolian:    [2, 1, 2, 2, 1, 2, 2],
    locrian:    [1, 2, 2, 1, 2, 2, 2],
};

/** Every MIDI note (0–127) in the scale. root: 0 = C, 1 = C#, … 11 = B */
export function buildScale(root, mode) {
    const steps = MODES[mode];
    const notes = [];

    for (let note = root, i = 0; note <= 127; i++) {
        notes.push(note);
        note += steps[i % steps.length];
    }

    return notes;
}

/** The note in `scale` closest to `midi`. */
export function quantize(midi, scale) {
    return scale.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
}
