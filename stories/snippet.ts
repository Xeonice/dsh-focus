// Storybook, the packaged index and the TSX checks share one serializer.
// Insert literal values only. User-supplied strings must never become TSX syntax.
type Arg = string | number | boolean
export type Recipe = { template: string; values: Record<string, Arg> }

export function exampleCode(recipe: Recipe, args: Record<string, unknown> = {}) {
  return recipe.template.replace(/(?:\{(KIJUN_ARG_\w+)\}|\b(KIJUN_ARG_\w+)\b)/g, (_match, braces, plain, offset) => {
    const name = (braces ?? plain).slice('KIJUN_ARG_'.length)
    const original = recipe.values[name]
    const value = typeof args[name] === typeof original ? args[name] : original
    const encoded = JSON.stringify(value)
      .replaceAll('<', '\\u003c')
      .replaceAll('>', '\\u003e')
      .replaceAll('&', '\\u0026')
    if (!braces) return encoded
    // A custom renderer can put any prop (e.g. args.label) in a JSX text position.
    if (recipe.template[offset - 1] !== '=') {
      return typeof value === 'string' && value && value.trim() === value && !/[<>{}&\r\n\t]/.test(value)
        ? value
        : '{' + encoded + '}'
    }
    // Literal JSX quoted attribute syntax is safe for short, ordinary strings.
    if (typeof value === 'string' && !/["\\<>&\n\r\t]/.test(value)) return encoded
    return '{' + encoded + '}'
  })
}
