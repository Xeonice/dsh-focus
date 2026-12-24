// Shared syntax rules for the design system and the installed consumer CLI.
// Parse source only. Never load or evaluate application code.
import { parse } from '@babel/parser'

const controls = {
  a: 'Link',
  button: 'Button 或 IconButton',
  input: 'Field、Checkbox、Radio 等对应控件',
  textarea: 'TextArea',
  select: 'SelectField',
  form: 'Form',
  dialog: 'Dialog 或 Drawer',
  details: 'Collapse',
  summary: 'Collapse',
  table: 'DataTable',
  progress: 'Progress',
  meter: 'Progress',
}
const interactive = new Set(
  'button link tab switch slider checkbox radio combobox option listbox menuitem menuitemradio menuitemcheckbox dialog alertdialog separator spinbutton textbox searchbox'.split(
    ' ',
  ),
)
const actions = new Set([
  'onClick',
  'onDoubleClick',
  'onPointerDown',
  'onPointerUp',
  'onMouseDown',
  'onMouseUp',
  'onKeyDown',
  'onKeyUp',
  'onTouchStart',
  'onTouchEnd',
  'onContextMenu',
  'contentEditable',
  'dangerouslySetInnerHTML',
])
const tagFactories = new Set(['createElement', 'jsx', 'jsxs', 'jsxDEV'])
const unwrap = (node) =>
  [
    'JSXExpressionContainer',
    'TSAsExpression',
    'TSNonNullExpression',
    'TSSatisfiesExpression',
    'TSTypeAssertion',
  ].includes(node?.type)
    ? unwrap(node.expression)
    : node
export function literal(node) {
  node = unwrap(node)
  if (node?.type === 'Literal') return node.value
  if (node?.type === 'TemplateLiteral' && !node.expressions.length) return node.quasis[0].value.cooked
  if (node?.type === 'UnaryExpression' && node.operator === '-') return -Number(literal(node.argument))
}
const keyOf = (node) => node?.name ?? literal(node)
// Resolve only declarations in this file. Never import a project module or call a factory.
export function staticConfig(source) {
  const { body } = parse(source, { sourceType: 'module', plugins: ['estree'], attachComment: false }).program
  const bindings = new Map()
  let root
  for (const row of body) {
    if (row.type === 'ExportDefaultDeclaration') root = row.declaration
    const node = row.type === 'ExportNamedDeclaration' ? row.declaration : row
    if (node?.type === 'FunctionDeclaration') bindings.set(node.id.name, node)
    if (node?.type === 'VariableDeclaration' && node.kind === 'const')
      for (const { id, init } of node.declarations) if (id.type === 'Identifier') bindings.set(id.name, init)
  }
  const resolve = (node) => {
    const seen = new Set()
    while (node?.type === 'Identifier' && bindings.has(node.name) && !seen.has(node)) {
      seen.add(node)
      node = bindings.get(node.name)
    }
    return node
  }
  function fields(node, path, parents = new Set()) {
    const value = resolve(node)
    const unknown = () => {
      throw Error('无法静态确认 ' + path + '。请核对动态配置，并在审查后运行 kijun browser。')
    }
    if (value?.type !== 'ObjectExpression' || parents.has(value)) unknown()
    const out = new Map()
    parents.add(value)
    for (const prop of value.properties) {
      if (prop.type === 'SpreadElement') {
        for (const [key, item] of fields(prop.argument, path, parents)) out.set(key, item)
        continue
      }
      const key = prop.computed ? literal(resolve(prop.key)) : keyOf(prop.key)
      if (typeof key !== 'string' || prop.kind !== 'init') unknown()
      out.set(key, resolve(prop.value))
    }
    parents.delete(value)
    return out
  }
  return { config: fields(root, 'export default'), fields }
}
// JSX and createElement can both override visible labels, including counts.
// Only the browser sees the final text after a menu expands.
export const hasAccessibleNameOverride = (props) => props.has('aria-label') || props.has('aria-labelledby')
// A browsing fallback is legal. Surface the narrow case where the same expression
// supplies a dialog directly, so the reviewer can test the original row disappearing.
export function firstRowFallback(value, bindings) {
  let node = unwrap(value)
  if (node?.type === 'Identifier') node = unwrap(bindings.get(node.name))
  if (node?.type === 'CallExpression' && (node.callee.name ?? keyOf(node.callee.property)) === 'useMemo') {
    node = node.arguments[0]?.body
    if (node?.type === 'BlockStatement') {
      // Don't infer the target when a prior branch can return a pinned object.
      const statements = node.body
      if (
        statements
          .slice(0, -1)
          .some(
            (s) =>
              s.type !== 'IfStatement' ||
              s.alternate ||
              s.consequent.type !== 'ReturnStatement' ||
              (s.consequent.argument && literal(s.consequent.argument) !== null),
          )
      )
        return
      if (statements.at(-1)?.type !== 'ReturnStatement') return
      node = unwrap(statements.at(-1).argument)
    }
  }
  if (node?.type !== 'LogicalExpression' || !['||', '??'].includes(node.operator)) return
  const { left, right } = node
  if (
    left.type === 'CallExpression' &&
    left.callee.property?.name === 'find' &&
    right.type === 'MemberExpression' &&
    right.computed &&
    literal(right.property) === 0 &&
    right.object.type === 'Identifier' &&
    left.callee.object?.name === right.object.name
  )
    return node.loc.start.line
}
export function properties(node, each) {
  const obj = unwrap(node)
  if (obj?.type !== 'ObjectExpression') return
  for (const attr of obj.properties) {
    if (attr.type === 'SpreadElement') properties(attr.argument, each)
    else each(attr.computed ? literal(attr.key) : keyOf(attr.key), unwrap(attr.value), attr)
  }
}
function visit(node, cb) {
  if (!node?.type || typeof node.type !== 'string') return
  cb(node)
  for (const [key, child] of Object.entries(node)) {
    if (key === 'loc' || key.endsWith('Comments')) continue
    if (Array.isArray(child)) for (const item of child) visit(item, cb)
    else if (child && typeof child === 'object') visit(child, cb)
  }
}

export function inspectUI(file, source, { flag, checkImport, strict = true, onTag, onAttr, onCall, onNode }) {
  const ts = /\.(?:[cm]?ts|tsx)$/i.test(file)
  const plugins = ['estree', 'decorators-legacy', 'importAttributes']
  if (ts) plugins.push('typescript')
  if (!ts || file.endsWith('tsx')) plugins.push('jsx')
  const root = parse(source, {
    plugins,
    sourceType: 'unambiguous',
    createImportExpressions: true,
    attachComment: false,
  }).program
  const factories = new Set(tagFactories)
  for (const imp of root.body) {
    if (imp.type === 'ImportDeclaration' && /^react(?:\/jsx.*runtime)?$/.test(literal(imp.source)))
      for (const part of imp.specifiers)
        if (tagFactories.has(part.imported?.name)) factories.add(part.local.name)
  }
  function element(name, node, attrs, native) {
    if (native && Object.hasOwn(controls, name))
      flag(node, 'native-control', '请用 @douglas-agent/kijun 的 ' + controls[name] + ' 替换 <' + name + '>')
    // Track prop names across JSX and element factories without evaluating application code.
    const props = new Set()
    const values = new Map()
    attrs((key, value, attr) => {
      if (typeof key !== 'string') return
      props.add(key)
      values.set(key, value)
      const val = literal(value)
      onAttr?.(key, value, attr, native)
      if (!native) return
      if (key === 'role' && interactive.has(val))
        flag(attr, 'interactive-role', '请复用交互控件，检查 role=' + val)
      if (strict && (actions.has(key.replace(/Capture$/, '')) || (key === 'tabIndex' && Number(val) >= 0)))
        flag(attr, 'native-action', '请将 <' + name + '> 上的 ' + key + ' 移到公开组件')
    })
    onTag?.(name, node, native, props, values)
  }
  visit(root, (node) => {
    switch (node.type) {
      case 'ImportDeclaration':
      case 'ExportNamedDeclaration':
      case 'ExportAllDeclaration':
      case 'ImportExpression':
        if (node.source) checkImport(node, literal(node.source))
        break
      case 'CallExpression': {
        const fn = node.callee,
          part = fn.name ?? keyOf(fn.property)
        const [first, props] = node.arguments
        if (fn.name === 'require') checkImport(node, literal(first))
        if (factories.has(part)) {
          const tag = literal(first)
          element(
            typeof tag === 'string' ? tag : first?.name,
            node,
            (each) => properties(props, each),
            typeof tag === 'string',
          )
        }
        onCall?.(node, part)
        break
      }
      case 'JSXOpeningElement': {
        const name = node.name.name
        element(
          name,
          node,
          (each) => {
            for (const attr of node.attributes) {
              if (attr.type === 'JSXSpreadAttribute') properties(attr.argument, each)
              else each(attr.name.name, unwrap(attr.value), attr)
            }
          },
          typeof name === 'string' && /^[a-z]/.test(name),
        )
        break
      }
    }
    onNode?.(node)
  })
}
