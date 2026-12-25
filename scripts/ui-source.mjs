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
  if (node?.type === 'UnaryExpression' && node.operator === '-') {
    const n = literal(node.argument)
    if (typeof n === 'number') return -n
  }
}
const keyOf = (node) => node?.name ?? literal(node)
export const emptyHandler = (node) => {
  if (!['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression'].includes(node?.type))
    return false
  const empty = (n) =>
    n == null || n.type === 'Literal' || (n.type === 'Identifier' && n.name === 'undefined')
  const { body } = node
  return (
    empty(body) ||
    (body.type === 'BlockStatement' &&
      body.body.every(
        (s) => s.type === 'EmptyStatement' || (s.type === 'ReturnStatement' && empty(s.argument)),
      ))
  )
}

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
  return { config: fields(root, 'export default'), fields, resolve }
}
// JSX and createElement can both override visible labels, including counts.
// Only the browser sees the final text after a menu expands.
export const hasAccessibleNameOverride = (props) => props.has('aria-label') || props.has('aria-labelledby')
export function properties(node, each, unknown, resolve = unwrap, parents = new Set()) {
  const obj = resolve(node)
  if (obj?.type !== 'ObjectExpression' || parents.has(obj)) {
    if (obj && literal(obj) !== null) unknown?.()
    return
  }
  parents.add(obj)
  for (const attr of obj.properties) {
    if (attr.type === 'SpreadElement') properties(attr.argument, each, unknown, resolve, parents)
    else if (attr.kind === 'init')
      each(attr.computed ? literal(resolve(attr.key)) : keyOf(attr.key), resolve(attr.value), attr)
    else unknown?.()
  }
  parents.delete(obj)
}
export function visit(node, cb, parent) {
  if (!node?.type || typeof node.type !== 'string') return
  const leave = cb(node, parent)
  for (const [key, child] of Object.entries(node)) {
    if (key === 'loc' || key.endsWith('Comments')) continue
    if (Array.isArray(child)) for (const item of child) visit(item, cb, node)
    else if (child && typeof child === 'object') visit(child, cb, node)
  }
  leave?.()
}

// Resolve constants in their declaring scope. Bindings such as a function
// parameter shadow a same-named outer style. Do not run initializers or getters.
function localValues(root, localBindings) {
  const refs = new WeakMap()
  const scopes = [new Map()]
  function bind(pattern, value) {
    if (!pattern) return
    if (pattern.type === 'Identifier') scopes.at(-1).set(pattern.name, value)
    if (pattern.type === 'RestElement') bind(pattern.argument)
    if (pattern.type === 'AssignmentPattern') bind(pattern.left)
    if (pattern.type === 'ObjectPattern')
      for (const item of pattern.properties) bind(item.type === 'RestElement' ? item.argument : item.value)
    if (pattern.type === 'ArrayPattern') for (const item of pattern.elements) bind(item)
  }
  visit(root, (node) => {
    if (node.type === 'Identifier' || node.type === 'JSXIdentifier') {
      for (let i = scopes.length - 1; i >= 0; i--) {
        if (!scopes[i].has(node.name)) continue
        localBindings.add(node)
        const value = scopes[i].get(node.name)
        if (value) refs.set(node, value)
        break
      }
    }
    if (node.type === 'VariableDeclaration')
      for (const decl of node.declarations) bind(decl.id, node.kind === 'const' ? decl.init : undefined)
    if (node.type === 'FunctionDeclaration') bind(node.id)
    if (
      node.type === 'BlockStatement' ||
      node.type === 'CatchClause' ||
      /^For(?:In|Of)?Statement$/.test(node.type) ||
      Array.isArray(node.params)
    ) {
      scopes.push(new Map())
      bind(node.param)
      for (const param of node.params ?? []) bind(param)
      return () => scopes.pop()
    }
  })
  return (node) => {
    const seen = new Set()
    let value = unwrap(node)
    while (refs.has(value) && !seen.has(value)) {
      seen.add(value)
      value = unwrap(refs.get(value))
    }
    return value
  }
}

// Passive wrappers may handle Escape bubbling from a child, without
// turning the wrapper into a custom button or a keyboard stop.
function escapeOnly(fn) {
  const param = fn?.params?.[0]
  const body = fn?.body?.body
  if (param?.type !== 'Identifier' || body?.length !== 1) return false
  const statement = body[0]
  if (statement.type !== 'IfStatement' || statement.alternate) return false
  const escape = (test) => {
    if (test.type === 'LogicalExpression' && test.operator === '&&')
      return escape(test.left) || escape(test.right)
    return (
      test.operator === '===' &&
      test.left?.object?.name === param.name &&
      !test.left.computed &&
      test.left.property?.name === 'key' &&
      literal(test.right) === 'Escape'
    )
  }
  return escape(statement.test)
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
  const localBindings = new WeakSet()
  const resolve = localValues(root, localBindings)
  const factories = new Set(tagFactories)
  for (const imp of root.body) {
    if (imp.type === 'ImportDeclaration' && /^react(?:\/jsx.*runtime)?$/.test(literal(imp.source)))
      for (const part of imp.specifiers)
        if (tagFactories.has(part.imported?.name)) factories.add(part.local.name)
  }
  function element(name, node, attrs, native, children) {
    if (native && Object.hasOwn(controls, name))
      flag(node, 'native-control', '请用 @douglas-agent/kijun 的 ' + controls[name] + ' 替换 <' + name + '>')
    // Track prop names across JSX and element factories without evaluating application code.
    const props = new Set()
    const values = new Map()
    const nativeActions = new Map()
    // Only explicit assignments after the last unknown spread have a known final value.
    let definite = props
    const unknown = () => {
      definite = new Set()
    }
    attrs((key, value, attr) => {
      if (typeof key !== 'string') return unknown()
      value = resolve(value)
      props.add(key)
      if (definite !== props) definite.add(key)
      values.set(key, value)
      const val = literal(value)
      onAttr?.(key, value, attr, native, name, resolve)
      if (!native) return
      if (key === 'role' && interactive.has(val))
        flag(attr, 'interactive-role', '请复用交互控件，检查 role=' + val)
      if (strict && (actions.has(key.replace(/Capture$/, '')) || (key === 'tabIndex' && Number(val) >= 0)))
        nativeActions.set(key, attr)
    }, unknown)
    const spread = definite !== props
    for (const [key, attr] of nativeActions) {
      if (!spread && nativeActions.size === 1) {
        const role = literal(values.get('role'))
        const labelled = ['aria-label', 'aria-labelledby'].some(
          (id) => props.has(id) && (literal(values.get(id)) ?? '').toString().trim(),
        )
        if (
          key === 'tabIndex' &&
          Number(literal(values.get(key))) === 0 &&
          labelled &&
          (role === 'region' || (name === 'section' && !props.has('role')))
        )
          continue
        if (
          key === 'onKeyDown' &&
          ['div', 'section'].includes(name) &&
          !props.has('role') &&
          !props.has('tabIndex') &&
          children.some((child) => child.type === 'JSXElement') &&
          escapeOnly(values.get(key))
        )
          continue
      }
      flag(attr, 'native-action', '请将 <' + name + '> 上的 ' + key + ' 移到公开组件')
    }
    const role = literal(values.get('role'))
    if (
      native &&
      ['div', 'span', 'pre'].includes(name) &&
      !spread &&
      (!props.has('role') || role === 'generic') &&
      ['aria-label', 'aria-labelledby'].some((key) => {
        const text = literal(values.get(key))
        return typeof text === 'string' && text.trim()
      }) &&
      !props.has('contentEditable')
    )
      flag(
        node,
        'generic-name',
        '普通 ' + name + ' 不提供命名语义。用带标题的 section、figure 或 EvidenceBlock，移除多余的名称。',
      )
    const local = localBindings.has(node.type === 'JSXOpeningElement' ? node.name : node.arguments?.[0])
    onTag?.(name, node, native, props, values, { spread, children, resolve, definite, local })
  }
  visit(root, (node, parent) => {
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
            (each, unknown) => properties(props, each, unknown, resolve),
            typeof tag === 'string',
            node.arguments.slice(2),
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
          (each, unknown) => {
            for (const attr of node.attributes) {
              if (attr.type === 'JSXSpreadAttribute') properties(attr.argument, each, unknown, resolve)
              else each(attr.name.name, unwrap(attr.value), attr)
            }
          },
          typeof name === 'string' && /^[a-z]/.test(name),
          parent.children ?? [],
        )
        break
      }
    }
    onNode?.(node)
  })
  return root
}
