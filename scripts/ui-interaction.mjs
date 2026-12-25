import { emptyHandler, literal } from './ui-source.mjs'

// Derived from the current package. Required value/defaultValue pairs
// (e.g. a ResizeHandle reset size) are not controlled/uncontrolled modes.
const stateKeys = ['value', 'checked', 'page', 'index', 'open']
function controlledProp(key, api) {
  if (key === 'Drawer' || !api.some((p) => p.name === 'onChange' && !p.required)) return
  return api.find((p) => stateKeys.includes(p.name) && !p.required)?.name
}
const clickable = new Set(['Button', 'IconButton', 'Link', 'FloatButton'])
const nested = new Set([
  ...clickable,
  'Field',
  'SelectField',
  'TextArea',
  'Checkbox',
  'Switch',
  'InputNumber',
])
const named = new Set(['label', 'title', 'caption', 'panelLabel', 'searchLabel', 'submitLabel', 'workspace'])
const action = new Set([...clickable, 'ResizeHandle', 'CommandSearch'])
const blank = (v) =>
  v == null ||
  literal(v) === null ||
  literal(v) === false ||
  (typeof literal(v) === 'string' && !literal(v).trim()) ||
  (v.type === 'Identifier' && v.name === 'undefined')
const active = (v) => v === null || literal(v) === true || literal(v) === 'true'

// Compare only direct, static text. Leave icons, translated strings, and
// live counts to the browser, where the final accessible name is available.
function visibleText(children, resolve) {
  let text = ''
  for (const child of children) {
    const value = child.type === 'JSXText' ? child.value : literal(resolve(child))
    if (!['string', 'number'].includes(typeof value)) return ''
    text += value
  }
  return text
}
const normalized = (s) => s.normalize('NFKC').toLowerCase().replace(/\s+/gu, '')

function decorative(node, imports) {
  if (node.type === 'JSXExpressionContainer') return decorative(node.expression, imports)
  if (node.type === 'JSXEmptyExpression') return true
  if (node.type === 'JSXText') return !node.value.trim()
  if (node.type === 'JSXElement') {
    const tag = node.openingElement
    return (
      imports.get(tag.name.name) === 'Icon' &&
      !tag.attributes.some((a) => a.type === 'JSXSpreadAttribute' || a.name.name === 'label')
    )
  }
  return blank(node)
}

// Use the installed React API for required name props. Don't infer a missing
// property when an unresolved spread, component wrapper or expression may supply it.
export function interaction({ key, node, props, values, meta, imports, api, flag, targets }) {
  const { spread, children } = meta
  const required = api.filter((p) => p.required).map((p) => p.name)
  const state = controlledProp(key, api)
  const defined = (name) =>
    props.has(name) &&
    literal(values.get(name)) !== null &&
    !(values.get(name)?.type === 'Identifier' && values.get(name).name === 'undefined')
  const missing = (name) => (props.has(name) ? blank(values.get(name)) : !spread)
  const noHandler = (name) =>
    missing(name) || literal(values.get(name)) !== undefined || emptyHandler(values.get(name))
  const at = (name) => values.get(name) ?? node
  const get = (name) => literal(values.get(name))
  for (const name of required) {
    if (named.has(name) && missing(name))
      flag(at(name), 'accessible-name', key + ' 需要非空 ' + name + '，请提供明确名称')
    if (/^on[A-Z]/.test(name) && noHandler(name))
      flag(at(name), 'interaction-handler', key + ' 需要有效的 ' + name + '，请连接交互回调')
  }
  if ((key === 'AccountMenu' && missing('name')) || (key === 'QueuePage' && missing('scopeKey')))
    flag(node, 'page-identity', key + ' 需要非空的 ' + (key === 'AccountMenu' ? 'name' : 'scopeKey'))
  if (key === 'AppShell' && !spread) {
    if (defined('drawerOpen') && noHandler('onDrawerChange'))
      flag(node, 'interaction-handler', '受控 AppShell 需要 onDrawerChange')
    if (values.get('navigation')?.type === 'ArrayExpression' && !values.get('navigation').elements.length)
      flag(node, 'app-frame', 'AppShell 需要实际的导航目的地')
    if (!children.length && missing('children')) flag(node, 'app-frame', '请将页面内容放入 AppShell')
  }
  if (
    key === 'AccountMenu' &&
    values.get('items')?.type === 'ArrayExpression' &&
    values
      .get('items')
      .elements.some(
        (item) =>
          item?.type === 'ObjectExpression' &&
          !item.properties.some((p) => p.type === 'SpreadElement' || p.key?.name === 'disabled'),
      ) &&
    noHandler('onSelect')
  )
    flag(node, 'interaction-handler', '可选择的账户操作需要 onSelect')
  if (key === 'QueryTable' && !spread && defined('remote')) {
    if (noHandler('onChange'))
      flag(node, 'interaction-handler', '服务端查询需通过 onChange 接收查询与分页状态')
    if (defined('matches') || defined('compare'))
      flag(node, 'remote-query', '服务端模式不使用本地 matches 或 compare，请移除无效回调')
  }
  if (spread && required.some((name) => named.has(name) && !props.has(name))) targets.push('accessible-name')
  if (key === 'Theme' || key === 'ConfigProvider') {
    if (typeof get('mode') === 'string' && !['light', 'dark'].includes(get('mode')))
      flag(at('mode'), 'theme', key + ' 的 mode 应为 light 或 dark')
  }
  if (
    (key === 'Button' || key === 'Link') &&
    !spread &&
    ['aria-label', 'aria-labelledby', 'title', 'children'].every(missing) &&
    children.every((child) => decorative(child, imports))
  )
    flag(node, 'accessible-name', key + ' 需要名称。请提供文字、有效的可访问名称，或用带 label 的 IconButton')
  if (
    (key === 'Button' || key === 'Link') &&
    !spread &&
    typeof get('aria-label') === 'string' &&
    !props.has('aria-labelledby') &&
    get('aria-label').trim()
  ) {
    const label = children.length ? visibleText(children, meta.resolve) : get('children')
    if (typeof label === 'string' && !normalized(get('aria-label')).includes(normalized(label)))
      flag(at('aria-label'), 'label-in-name', key + ' 的 aria-label 应包含可见文字，或移除多余的名称覆盖')
  }
  if (clickable.has(key)) {
    // Only flag explicit no-ops. A button can be driven by a form, a parent
    // handler, or a trigger wrapper, so the absence of onClick is legitimate.
    if (
      !spread &&
      emptyHandler(values.get('onClick')) &&
      !['disabled', 'aria-disabled', 'loading'].some((name) => active(values.get(name))) &&
      !['submit', 'reset'].includes(get('type'))
    )
      flag(at('onClick'), 'interaction-handler', key + ' 的 onClick 为空，请连接操作或标明不可用状态')
    for (const child of children) {
      const element = meta.resolve(child)
      const inner = imports.get(element?.openingElement?.name.name)
      if (nested.has(inner))
        flag(child, 'nested-control', key + ' 中不能直接嵌套 ' + inner + '，请将两个操作并列放置')
    }
  }
  if (key === 'Link' && missing('href'))
    flag(at('href'), 'link-target', 'Link 需要有效的 href。执行操作请使用 Button')
  if (action.has(key) || state) {
    if (Number(get('tabIndex')) > 0)
      flag(at('tabIndex'), 'tab-order', '请使用文档顺序，避免正数 tabIndex 改写键盘顺序')
    if (active(values.get('aria-hidden')) && !active(values.get('disabled')))
      flag(at('aria-hidden'), 'hidden-control', '可操作的 ' + key + ' 不能设置 aria-hidden')
    if (get('tabIndex') === -1) targets.push('keyboard-access')
    if (active(values.get('autoFocus'))) targets.push('initial-focus')
  }
  if (key === 'Drawer' && defined('open') && noHandler('onChange'))
    flag(node, 'interaction-handler', '受控 Drawer 需要 onChange 处理关闭请求')
  const numberEmpty = key === 'InputNumber' && get('value') === null
  if (state && (defined(state) || numberEmpty) && !spread) {
    const initial = 'default' + state[0].toUpperCase() + state.slice(1)
    if (defined(initial)) flag(node, 'controlled-input', key + ' 不应同时传入 ' + state + ' 与 ' + initial)
    const editable = (name) => !props.has(name) || get(name) === false
    const raw = key === 'InputNumber' && !noHandler('onRawChange')
    const input = ['Field', 'TextArea'].includes(key) && !noHandler('onInput')
    if (noHandler('onChange') && !input && !raw && editable('disabled') && editable('readOnly'))
      flag(node, 'controlled-input', key + ' 传入 ' + state + ' 后需处理更改或显式声明不可编辑状态')
  }
}
