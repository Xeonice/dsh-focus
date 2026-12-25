// Only reason about direct declarations. Inheritance, compositing, computed styles
// and the cascade require a browser, even if this pass finds no violations.
import { tokenCatalog } from './check-style.mjs'
import { contrast } from './contrast.mjs'

const scalar = /^var\(\s*(--ah-[\w-]+)\s*\)$/
const spacing =
  /^(?:(?:row-|column-)?gap|(?:padding|margin)(?:-(?:inline|block))?(?:-(?:start|end|top|right|bottom|left))?)$/
const radius = /^border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius$/
const color = /^(?:color|fill|stroke|(?:.*-)?color)$/
const size = /^(?:min-|max-)?(?:width|height|inline-size|block-size)$/
const duration = /^(?:transition|animation)-(?:duration|delay)$/
const fixed = /^(\d*\.?\d+)(?:px|pt|rem|em)?$/i
const direct = (s) => tokenCatalog.get(s?.match(scalar)?.[1])
const positive = (s) => Number(s.match(fixed)?.[1]) > 0
const globalValue = /^(?:unset|inherit|initial|revert|revert-layer)$/i

function tokenKind(t) {
  if (t.name.startsWith('--ah-layer-')) return 'layer'
  if (t.name.startsWith('--ah-line-')) return 'line'
  if (t.type !== 'css') return t.type
  if (/(?:-shadow|-popup|-floating)$/.test(t.name)) return 'shadow'
  if (/^--ah-(?:mask|glass)$/.test(t.name)) return 'color'
  if (/^linear-gradient/.test(t.light)) return 'image'
  return 'dimension'
}

function expected(prop, token) {
  const kind = tokenKind(token)
  if (color.test(prop) && kind !== 'color') return '颜色'
  if (prop === 'background' && !['color', 'image'].includes(kind)) return '背景色或渐变'
  if (prop === 'font-size' && !token.name.startsWith('--ah-type-')) return '字号 --ah-type-*'
  if (prop === 'font-family' && kind !== 'fontFamily') return '字体 --ah-font-*'
  if (prop === 'font-weight' && kind !== 'fontWeight') return '字重 --ah-weight-*'
  if (prop === 'line-height' && kind !== 'line') return '行高 --ah-line-*'
  if (prop === 'z-index' && kind !== 'layer') return '层级 --ah-layer-*'
  if (duration.test(prop) && kind !== 'duration') return '时长 --ah-motion-*'
  if (radius.test(prop) && !/-radius(?:-|$)/.test(token.name)) return '圆角'
  if (prop === 'box-shadow' && kind !== 'shadow') return '阴影'
  if (spacing.test(prop) && /^(?:--ah-type-|--ah-radius(?:-|$))/.test(token.name)) return '间距'
  if ((spacing.test(prop) || size.test(prop)) && kind !== 'dimension') return '尺寸'
}

function fixedStyle(prop, value) {
  if (prop === 'font-family' && !value.includes('var(')) return ['typography', '字体 --ah-font-*']
  if (prop === 'font-size' && positive(value)) return ['typography', '字号 --ah-type-*']
  if (prop === 'font-weight' && (positive(value) || /^(?:bold|lighter|bolder)$/.test(value)))
    return ['typography', '字重 --ah-weight-*']
  if (prop === 'line-height' && positive(value)) return ['typography', '行高 --ah-line-*']
  if (prop === 'font' && /(?:^|\s)\d*\.?\d+(?:px|pt|rem|em)\b/.test(value))
    return ['typography', '字号、行高与字体']
  if (spacing.test(prop) && value.split(/\s+/).some(positive)) return ['spacing', '间距 --ah-space-*']
  if (radius.test(prop) && value.split(/\s+/).some(positive)) return ['radius', '圆角 --ah-radius-*']
  if (prop === 'box-shadow' && value !== 'none' && !value.includes('var(')) return ['shadow', '阴影']
  if (
    (duration.test(prop) || prop === 'transition' || prop === 'animation') &&
    value.split(/[\s,]+/).some((v) => /^(\d*\.?\d+)(ms|s)$/i.test(v) && parseFloat(v) > 0)
  )
    return ['motion', '时长 --ah-motion-*']
}

export function visualValue(prop, text, node, flag) {
  const value = text.trim()
  if (!value || prop.startsWith('--') || globalValue.test(value)) return
  const token = direct(value)
  if (token) {
    const needed = expected(prop, token)
    if (needed) flag(node, 'token-role', prop + ' 需要' + needed + '令牌，当前使用 ' + token.name)
    return
  }
  // Avoid treating numbers inside a calculation or var() fallback as fixed layout values.
  if (/\b(?:calc|min|max|clamp|env)\s*\(|var\([^)]*,/.test(value)) return
  const issue = fixedStyle(prop, value)
  if (issue) flag(node, issue[0], prop + ' 请使用公开' + issue[1] + '令牌')
}

// Consecutive rules and conditional expressions may have different effective values.
// Do not combine declarations from separate selectors, layers or JSX branches.
export function visualGroup(values, { flag, review, selector, component, focusSelectors }) {
  const get = (key) => values.get(key)?.value
  const node = (key) => values.get(key)?.node
  const fg = direct(get('color'))
  const bg = direct(get('background-color') ?? get('background'))
  if (
    fg?.type === 'color' &&
    bg?.type === 'color' &&
    !values.has('background-image') &&
    !(values.has('background') && values.has('background-color')) &&
    !/:(?:disabled|before|after)\b|\[aria-disabled/.test(selector ?? '')
  ) {
    const textSize = direct(get('font-size'))
    const weight = direct(get('font-weight'))
    const size = textSize?.type === 'dimension' ? parseFloat(textSize.light) : NaN
    const small = size < 18.67 || (size < 24 && weight?.type === 'fontWeight' && Number(weight.light) < 700)
    const min = small ? 4.5 : 3
    const failed = []
    const reviewModes = []
    for (const theme of ['light', 'dark']) {
      if (![fg[theme], bg[theme]].every((v) => /^#[a-f0-9]{6}$/i.test(v))) continue
      const ratio = contrast(fg[theme], bg[theme])
      if (ratio < min) failed.push(theme + ' ' + ratio.toFixed(2))
      else if (ratio < 4.5) reviewModes.push(theme)
    }
    if (failed.length)
      flag(
        node('color'),
        'contrast',
        fg.name + ' / ' + bg.name + ' 低于 ' + min + '∶1（' + failed.join('，') + '），请核对前景和表面令牌',
      )
    else if (reviewModes.length) review(node('color'), 'text-contrast', { themes: reviewModes })
  }
  const removed = ['outline', 'outline-style', 'outline-width', 'outline-color'].find((key) =>
    /^(?:none|hidden|transparent|0(?:px|em|rem)?)(?:\s|$)/i.test(get(key) ?? ''),
  )
  if (removed && !/:focus:not\(\s*:focus-visible\s*\)/.test(selector ?? '')) {
    const alternative = ['box-shadow', 'border', 'border-color', 'background', 'background-color'].some(
      (key) => get(key) && !/^(?:none|transparent|0|inherit|unset)$/.test(get(key)),
    )
    const alternateRule =
      /:focus(?![-\w])/.test(selector ?? '') &&
      focusSelectors?.has(selector.replace(/:focus(?![-\w])/, ':focus-visible'))
    if (
      !alternative &&
      !alternateRule &&
      (/:focus(?:-visible)?(?![-\w])/.test(selector ?? '') ||
        /^(?:\*|button|input|select|textarea)$/.test(selector ?? '') ||
        component)
    )
      flag(node(removed), 'focus-visible', '不要清除键盘焦点。请保留默认轮廓或在同一状态提供可见焦点样式')
    else review(node(removed), 'focus-indicator')
  }
  if (['Button', 'IconButton'].includes(component)) {
    const min = parseFloat(tokenCatalog.get('--ah-target-min').light)
    for (const [key, { value, node }] of values) {
      if (!size.test(key) || key.startsWith('min-')) continue
      const length = direct(value)?.light ?? value
      if (/^\d*\.?\d+(?:px)?$/i.test(length) && parseFloat(length) < min)
        flag(node, 'target-size', component + ' 的 ' + key + ' 小于 --ah-target-min，请检查独立点击目标')
    }
  }
}
