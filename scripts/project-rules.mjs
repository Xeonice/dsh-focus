// Consumer-only checks. Use the public manifest at the same version as the installed CLI.
import { dirname, resolve, sep } from 'node:path'
import postcss from 'postcss'
import colors from 'color-name'
import {
  firstRowFallback,
  hasAccessibleNameOverride,
  inspectUI,
  literal,
  properties,
  staticConfig,
} from './ui-source.mjs'
import { shellSelectors } from './browser/config.mjs'
import { inspect } from './check-style.mjs'

const kijun = '@douglas-agent/kijun'
const stylesheet = kijun + '/kijun.css'
const publicPaths = new Set(
  [
    'manifest',
    'agent-index',
    'catalog',
    'tokens/light',
    'tokens/dark',
    'assets/kijun-mark-light',
    'assets/kijun-icon',
    'assets/kijun-wordmark-light',
    'assets/kijun-wordmark-dark',
    'assets/kijun-mark-dark',
    'assets/kijun-mark-inverse',
  ].map((path) => kijun + '/' + path),
)
const primitives = new Set([
  'react',
  'react-dom',
  'react-dom/client',
  'react/jsx-runtime',
  'react/jsx-dev-runtime',
])
const uiPackages = new Set([
  'antd',
  'antd-mobile',
  'lucide',
  'lucide-react',
  'react-icons',
  'react-bootstrap',
  'bootstrap',
  'element-plus',
  '@ant-design',
  '@mui',
  '@mantine',
  '@blueprintjs',
  '@radix-ui',
  '@headlessui',
  '@chakra-ui',
  '@tabler',
  '@heroicons',
  '@fluentui',
  '@arco-design',
  '@nextui-org',
  '@heroui',
  '@ui5',
  '@carbon',
  '@primer',
  '@geist-ui',
])
const isUI = (name) => uiPackages.has(name.split('/')[0])
const packageName = (name) =>
  name
    .split('/')
    .slice(0, name.startsWith('@') ? 2 : 1)
    .join('/')
export const canApprove = (name) =>
  typeof name === 'string' && /^(?:@[\w.-]+\/)?[\w-][\w.-]*$/.test(name) && !isUI(name) && name !== kijun
const paint =
  /^(?:(?:background|border|outline|text-decoration|column-rule)(?:-.*)?|(?:.*-)?color|fill|stroke|box-shadow|text-shadow|filter)$/i
const privateClass = /(?:^|\s)ah-[\w-]+/
const skipFile = /\.(?:s[ac]ss|styl|less|vue|svelte|mdx)$/i
const within = (path, root) => path === root || path.startsWith(root + sep)
const browserTargets = new Map([
  ['Queue', ['queue-status', 'queue-identity']],
  ['SplitView', ['responsive-layout', 'panel-keyboard']],
  ['Dialog', ['dialog-focus', 'dialog-target']],
  ['Drawer', ['drawer-contrast']],
  ['Menu', ['expanded-navigation-name']],
  ['CodeDiff', ['panel-scroll']],
  ['Dropdown', ['menu-keyboard']],
  ['ResizeHandle', ['resize-keyboard']],
])

// Check declarations only. The browser runner still validates the resolved values and observes assertions.
export function checkApprovalConfig(source, { layout, requiredScenarios, requiredAudits }) {
  const { config, fields } = staticConfig(source)
  const issues = []
  const flag = (path, message, node) => issues.push({ path, line: node?.loc.start.line, message })
  const required = (obj, keys, prefix = '') => {
    for (const key of keys) {
      const node = obj.get(key)
      if (
        !node ||
        (node.type === 'Literal' && (typeof node.value !== 'string' || !node.value.trim())) ||
        (node.type === 'Identifier' && node.name === 'undefined') ||
        (node.type === 'ArrayExpression' && !node.elements.length)
      )
        flag(prefix + key, '请补齐非空声明', node)
    }
  }
  if (literal(config.get('profile')) !== 'approval')
    flag('profile', "审批写入需明确声明 profile: 'approval'", config.get('profile'))
  required(config, ['ready', 'stories', 'play'])
  if (layout === 'shell' && !config.has('shell')) flag('shell', '完整首页需声明 shell 选择器')
  if (config.has('shell')) {
    if (layout !== 'shell') flag('shell', '当前配置包含完整首页，请用 --layout shell')
    required(fields(config.get('shell'), 'shell'), shellSelectors, 'shell.')
  }
  if (config.has('queue')) {
    if (layout === 'standalone') flag('queue', '当前配置包含队列，请用 --layout queue 或 shell')
    required(fields(config.get('queue'), 'queue'), ['rows', 'statuses'], 'queue.')
  }
  const scenarios = config.has('scenarios') ? fields(config.get('scenarios'), 'scenarios') : new Map()
  function callback(path, fn, audit = false) {
    if (!fn) return flag(path, '缺少验收函数')
    if (!['FunctionExpression', 'ArrowFunctionExpression', 'FunctionDeclaration'].includes(fn.type))
      return flag(path, '需声明函数，外部引用或动态值无法静态核对', fn)
    const body = fn.body
    if (
      (body.type === 'BlockStatement' &&
        !body.body.some((s) => s.type !== 'EmptyStatement' && (s.type !== 'ReturnStatement' || s.argument))) ||
      body.type === 'Literal' ||
      (body.type === 'Identifier' && body.name === 'undefined')
    )
      return flag(path, '不能使用空函数', fn)
    const input = fn.params[0]
    // Helpers receiving the entire context, aliases and rest parameters are resolved at runtime.
    if (
      input?.type === 'ObjectPattern' &&
      input.properties.every((p) => !p.computed && p.type !== 'RestElement')
    ) {
      const props = new Set(input.properties.map((p) => p.key.name ?? literal(p.key)))
      for (const key of audit ? ['check', 'audit'] : ['check'])
        if (!props.has(key)) flag(path, '解构参数缺少 ' + key, fn)
    }
  }
  callback('checkStory', config.get('checkStory'))
  for (const id of requiredScenarios)
    callback('scenarios.' + id, scenarios.get(id), requiredAudits.includes(id))
  return issues
}

function cssValue(key, raw, node, flag, tokens) {
  const value = String(raw) || 'unset'
  const prop = key.startsWith('--') ? key : key.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase())
  for (const issue of inspect('x{' + prop + ':' + value + '}')) flag(node, issue.rule, issue.reason)
  // Ignore content strings, URLs, identifiers like --app-red and CSS function names.
  const simple = value.replace(
    /url\((?:[^)"']|"[^"]*"|'[^']*')*\)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gi,
    ' ',
  )
  for (const match of simple.matchAll(/var\(\s*(--ah-[\w-]+)/g)) tokens.add(match[1])
  if (paint.test(prop) || prop.startsWith('--')) {
    const named = simple
      .toLowerCase()
      .split(/[\s,()/]+/)
      .find((word) => Object.hasOwn(colors, word))
    if (named) flag(node, 'color', '使用语义令牌替代颜色 ' + named)
  }
}
function attributeStyle(value, node, flag, tokens, bindings) {
  if (value?.type === 'Identifier') value = bindings.get(value.name)
  properties(value, (key, v, at) => {
    if (!key) return
    const text = literal(v)
    if (text != null || key.startsWith('--ah-')) cssValue(key, text ?? '', at, flag, tokens)
    else if (v?.type === 'ConditionalExpression') {
      for (const part of [v.consequent, v.alternate]) {
        const str = literal(part)
        if (str != null) cssValue(key, str, part, flag, tokens)
      }
    } else if (v?.type === 'TemplateLiteral') {
      cssValue(key, v.quasis.map((q) => q.value.cooked).join(' '), at, flag, tokens)
    }
  })
}

// Files are collected only from reviewed roots. Do not execute config, imports or user transforms.
export function auditFile(file, source, policy) {
  const { roots, approvedPackages, library } = policy
  const issues = [],
    tokens = new Set(),
    imports = new Map(),
    used = new Set(),
    styles = [],
    themes = []
  const browser = [],
    tags = [],
    bindings = new Map(),
    inline = []
  const flag = (node, rule, message) => {
    const loc = node?.loc?.start
    issues.push({
      file,
      line: loc?.line ?? node?.source?.start?.line ?? 1,
      column: loc ? loc.column + 1 : (node?.source?.start?.column ?? 1),
      rule,
      message,
    })
  }
  function external(node, name) {
    if (typeof name !== 'string') return
    if (name === stylesheet) {
      if (!['ImportDeclaration', 'atrule'].includes(node.type))
        flag(node, 'stylesheet', '请在入口静态引入 ' + stylesheet)
      else styles.push(file)
      return
    }
    if (name === kijun) {
      if (node.importKind === 'type' || node.exportKind === 'type') return
      if (node.type !== 'ImportDeclaration' || !node.specifiers.length)
        return flag(node, 'public-import', '从 @douglas-agent/kijun 静态按名称导入组件，保留可追溯的来源')
      for (const part of node.specifiers) {
        if (part.importKind === 'type') continue
        const key = part.imported?.name ?? literal(part.imported)
        if (key === 'statusText') continue
        if (!library.has(key))
          flag(
            part,
            'public-import',
            '仅命名导入公开 React 组件，检查 ' +
              (key ?? part.local.name) +
              '。可执行 kijun show ' +
              (key ?? 'Button'),
          )
        else imports.set(part.local.name, key)
      }
      return
    }
    if (publicPaths.has(name)) return
    const path = name.split(/[?]/)[0].replaceAll('\\', '/')
    if (path.startsWith(kijun + '/') || path.includes('/node_modules/@douglas-agent/kijun/'))
      return flag(
        node,
        'private-import',
        '请使用 @douglas-agent/kijun 公开导出，组件样式只加载 kijun.css，检查 ' + name,
      )
    if (skipFile.test(path))
      return flag(node, 'unsupported', '检查器不能解析 ' + name + '，请使用可检查的 React 和 CSS 源文件')
    if (path.startsWith('.')) {
      const target = resolve(dirname(file), path)
      if (
        !roots.some((root) => within(target, resolve(root))) &&
        !/\.(?:svg|png|jpe?g|webp|gif|woff2?|json)$/i.test(path)
      )
        flag(node, 'outside-scope', '相对导入超出检查范围，请纳入对应目录或文件 ' + name)
      return
    }
    if (
      path.startsWith('@/') ||
      path.startsWith('~/') ||
      path.startsWith('#') ||
      path.startsWith('node:') ||
      primitives.has(name)
    )
      return
    if (isUI(path)) return flag(node, 'foreign-ui', '请使用 Kijun 组件或 Icon，移除 ' + name)
    if (
      node.importKind === 'type' ||
      node.exportKind === 'type' ||
      approvedPackages.includes(packageName(path))
    )
      return
    flag(node, 'dependency', '业务依赖未核对 ' + name + '。核实为非 UI 依赖后由维护者登记 approvedPackages')
  }
  const css = file.endsWith('.css')
  try {
    if (css) {
      const sheet = postcss.parse(source, { from: file })
      sheet.walkDecls((decl) => cssValue(decl.prop, decl.value, decl, flag, tokens))
      sheet.walkRules((rule) => {
        if (/\.ah-[\w-]/.test(rule.selector))
          flag(rule, 'private-class', '请使用业务 className，不能定位组件内部 .ah-* 样式')
      })
      sheet.walkAtRules((at) => {
        if (at.name === 'import') {
          const match = at.params.match(/^(?:url\(\s*)?['"]?([^\s'")]+)/i)
          if (!match || /^https?:|^\/\//.test(match[1])) flag(at, 'external-style', '请使用可检查的本地样式')
          else external(at, match[1])
        }
        if (at.name === 'property' && at.params.startsWith('--ah-'))
          flag(at, 'token', '不能重定义系统令牌 ' + at.params)
      })
    } else {
      inspectUI(file, source, {
        flag,
        checkImport: external,
        onTag(name, node, native, props, values) {
          if (!native && name) tags.push([name, node, props, values])
          if (
            native &&
            ['div', 'span'].includes(name) &&
            !props.has('role') &&
            hasAccessibleNameOverride(props)
          )
            browser.push({ file, line: node.loc.start.line, component: name, target: 'accessible-name' })
        },
        onAttr(key, value, node) {
          const text = literal(value)
          if (key === 'className' && typeof text === 'string' && privateClass.test(text))
            flag(node, 'private-class', '请使用业务自己的 className')
          if (key === 'style') inline.push([value, node])
          if (
            ['fill', 'stroke', 'color', 'stopColor', 'floodColor'].includes(key) &&
            typeof text === 'string'
          )
            cssValue(key, text, node, flag, tokens)
          if (key === 'data-theme') {
            if (typeof text === 'string' && !['light', 'dark'].includes(text))
              flag(node, 'theme', 'data-theme 的值应为 light 或 dark')
            else themes.push(file)
          }
        },
        onCall(node, fn) {
          const [key, value] = node.arguments
          if (fn === 'setAttribute' && literal(key) === 'data-theme') themes.push(file)
          if (fn === 'setProperty' && typeof literal(key) === 'string')
            cssValue(literal(key), literal(value) ?? '', node, flag, tokens)
        },
        onNode(node) {
          if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier')
            bindings.set(node.id.name, node.init)
          if (
            node.type === 'AssignmentExpression' &&
            node.left?.object?.property?.name === 'dataset' &&
            node.left?.property?.name === 'theme'
          )
            themes.push(file)
        },
      })
      for (const [value, node] of inline) attributeStyle(value, node, flag, tokens, bindings)
      for (const [name, node, props, values] of tags) {
        const key = imports.get(name)
        if (key === 'Dialog' || /(?:Dialog|Modal)$/.test(name)) {
          for (const [prop, value] of values) {
            const originLine = firstRowFallback(value, bindings)
            if (originLine)
              browser.push({
                file,
                line: node.loc.start.line,
                component: name,
                target: 'dialog-selection-fallback',
                prop,
                originLine,
              })
          }
        }
        if (!key) continue
        used.add(key)
        const button = key === 'Button' || key === 'IconButton'
        const targets = [...(browserTargets.get(key) ?? [])]
        if (button && props.has('aria-pressed')) targets.push('selected-contrast')
        if ((key === 'Button' || key === 'Link') && hasAccessibleNameOverride(props))
          targets.push('accessible-name')
        for (const target of targets)
          browser.push({ file, line: node.loc.start.line, component: key, target })
        if (
          key === 'Theme' ||
          (key === 'ConfigProvider' && node.attributes?.some((a) => a.name?.name === 'mode'))
        )
          themes.push(file)
      }
    }
  } catch (error) {
    if (!error.loc && !error.line) throw error
    issues.push({
      file,
      line: error.loc?.line ?? error.line,
      column: error.loc ? error.loc.column + 1 : error.column,
      rule: 'parse',
      message: '无法解析 ' + (error.reason ?? error.message),
    })
  }
  return {
    file,
    kind: css ? 'css' : 'source',
    browser: browser.sort((a, b) => a.line - b.line),
    issues,
    components: [...used].sort(),
    tokens: [...tokens].sort(),
    styles,
    themes: [...new Set(themes)],
  }
}
