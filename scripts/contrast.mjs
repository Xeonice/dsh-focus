export function contrast(a, b) {
  const lum = (v) => {
    if (!/^#[a-f\d]{6}$/i.test(v)) throw Error('Expected an opaque sRGB color, got ' + v)
    const [r, g, b] = v
      .slice(1)
      .match(/../g)
      .map((hex) => {
        const c = parseInt(hex, 16) / 255
        return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
      })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [x, y] = [lum(a), lum(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
