// Remove near-white pixels reachable from the border without touching enclosed highlights.
export function clearWhiteBorder({ data, width, height }) {
  const queue = new Int32Array(width * height)
  let head = 0
  let tail = 0
  function visit(pixel) {
    const offset = pixel * 4
    const minimum = Math.min(data[offset], data[offset + 1], data[offset + 2])
    const maximum = Math.max(data[offset], data[offset + 1], data[offset + 2])
    if (!data[offset + 3] || minimum < 228 || maximum - minimum > 22) return
    data[offset + 3] = 0
    queue[tail++] = pixel
  }
  for (let x = 0; x < width; x++) {
    visit(x)
    visit((height - 1) * width + x)
  }
  for (let y = 1; y < height - 1; y++) {
    visit(y * width)
    visit(y * width + width - 1)
  }
  while (head < tail) {
    const pixel = queue[head++]
    const x = pixel % width
    if (x > 0) visit(pixel - 1)
    if (x < width - 1) visit(pixel + 1)
    if (pixel >= width) visit(pixel - width)
    if (pixel < width * (height - 1)) visit(pixel + width)
  }
}
