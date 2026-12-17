// MARK: Canvas

/** Match the canvas' drawing size to the size it takes up on the page. */
export function resizeCanvas(canvas) {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
}
