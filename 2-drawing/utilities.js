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
