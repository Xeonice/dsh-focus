import { highlightTree, tagHighlighter, tags as t } from '@lezer/highlight'
import { parser } from '@lezer/javascript'
import { refractor } from 'refractor/core'
import bash from 'refractor/bash'
import json from 'refractor/json'
import css from 'refractor/css'
import markdown from 'refractor/markdown'
import sql from 'refractor/sql'

// Use a syntax tree for nested JSX, generic types, render props and template strings.
// The other handbook languages only need local token grammars.
const tsx = parser.configure({ dialect: 'ts jsx' })
const ts = parser.configure({ dialect: 'ts' })
for (const grammar of [bash, json, css, markdown, sql]) refractor.register(grammar)

const groups = {
  keyword: { tags: [t.keyword, t.modifier], names: ['keyword', 'atrule', 'important', 'rule'] },
  symbol: {
    tags: [t.tagName, t.typeName, t.className, t.function(t.variableName), t.function(t.propertyName)],
    names: ['class-name', 'function', 'builtin', 'tag', 'title', 'url'],
  },
  attribute: {
    tags: [t.attributeName, t.definition(t.propertyName)],
    names: ['attr-name', 'property', 'selector', 'parameter', 'variable', 'flag'],
  },
  literal: { tags: [t.string, t.attributeValue, t.regexp], names: ['string', 'attr-value', 'char', 'regex'] },
  value: {
    tags: [t.bool, t.number, t.null, t.constant(t.variableName)],
    names: ['boolean', 'number', 'constant', 'null', 'symbol', 'unit'],
  },
  comment: { tags: [t.comment], names: ['comment', 'prolog', 'doctype', 'cdata'] },
  punctuation: { tags: [t.punctuation, t.operator], names: ['punctuation', 'operator'] },
}
type Tone = keyof typeof groups
type Part = { text: string; tone?: Tone }
type SyntaxNode = ReturnType<typeof refractor.highlight>['children'][number]
const roles = Object.keys(groups) as Tone[]
const highlighter = tagHighlighter(roles.map((tone) => ({ tag: groups[tone].tags, class: tone })))
const tones = new Map(roles.flatMap((key) => groups[key].names.map((name) => [name, key] as const)))

// Both the React guide and static source pages render plain text runs. Only
// locally defined roles are allowed through, never grammar markup or attributes.
export function syntaxParts(source: string, language: string): Part[] {
  const lang = language.trim().toLowerCase()
  const plain = [{ text: source }]
  const parts: Part[] = []
  function add(text: string, tone?: Tone) {
    if (!text) return
    const previous = parts.at(-1)
    if (previous && previous.tone === tone) previous.text += text
    else parts.push(tone ? { text, tone } : { text })
  }
  function visit(node: SyntaxNode, tone?: Tone) {
    if (node.type === 'text') add(node.value, tone)
    else if (node.type === 'element') {
      const classes = node.properties.className
      if (Array.isArray(classes)) tone = classes.map((name) => tones.get(String(name))).find(Boolean) ?? tone
      for (const child of node.children) visit(child, tone)
    }
  }
  try {
    if (!source || !lang) return plain
    if (/^(?:tsx|jsx|react|ts|typescript|js|javascript)$/.test(lang)) {
      const tree = (lang === 'ts' || lang === 'typescript' ? ts : tsx).parse(source)
      let cursor = 0
      highlightTree(tree, highlighter, (start, end, role) => {
        add(source.slice(cursor, start))
        add(
          source.slice(start, end),
          roles.find((tone) => tone === role),
        )
        cursor = end
      })
      add(source.slice(cursor))
    } else if (refractor.registered(lang)) {
      for (const node of refractor.highlight(source, lang).children) visit(node)
    } else return plain
    return parts.map((part) => part.text).join('') === source ? parts : plain
  } catch {
    // A parser failure must not hide the original source or prevent copying it.
    return plain
  }
}
