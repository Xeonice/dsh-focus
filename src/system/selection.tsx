'use client'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
  type ReactNode,
  type KeyboardEvent,
} from 'react'
import { ArrowLeft, ArrowRight, ChevronDown, ChevronRight, Check } from 'lucide-react'
import { Button, Checkbox, Field, SelectField } from './core.js'
import { useLayer, usePopup, useValue, type ChoiceOption, type Branch } from './shared.js'

export type CommandSearchProps = {
  /** 搜索输入框的可访问名称。 */
  label: string
  /** 展示在输入前的检索范围提示。 */
  placeholder?: string
  /** 搜索弹窗已有明确标题时可视觉隐藏标签。 */
  hideLabel?: boolean
  /** 输入框的当前值，保留原始空格。 */
  value: string
  /** 调用方据此筛选结果并更新 value。 */
  onChange: (value: string) => void
  /** 由业务端按权限过滤、按相关性排序的结果，id 在列表内唯一。 */
  items: readonly { id: string; label: string; detail?: string }[]
  /** 点击或回车选中结果时返回其稳定标识。 */
  onSelect: (id: string) => void
  /** 空查询时也预选第一项，默认只在有关键词时预选。 */
  selectFirst?: boolean
  /** 无匹配项时提供恢复建议。 */
  empty?: ReactNode
  /** 将焦点交给外层 Dialog 的 initialFocus。 */
  inputRef?: RefObject<HTMLInputElement | null>
}
/** 从预先筛选的命令、页面或业务记录中选择并跳转。焦点留在搜索框，方向键循环浏览，回车选择。 */
export function CommandSearch({
  label,
  placeholder,
  hideLabel,
  value,
  onChange,
  items,
  onSelect,
  selectFirst = false,
  empty = '没有匹配结果',
  inputRef,
}: CommandSearchProps) {
  const id = useId()
  const list = useRef<HTMLDivElement>(null)
  const [highlight, highlightItem] = useState<{ query: string; id: string } | null>(null)
  const selected = highlight?.query === value ? items.findIndex((item) => item.id === highlight.id) : -1
  const active = selected >= 0 ? selected : items.length && (selectFirst || value.trim()) ? 0 : -1
  const current = items[active]
  useLayoutEffect(() => {
    if (active < 0) list.current?.scrollTo(0, 0)
    else list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active, value])
  // Storybook manager also hosts this component in a React runtime without function ref props.
  const bind = useCallback(
    (node: HTMLDivElement | null) => {
      if (inputRef) inputRef.current = node?.querySelector('input') ?? null
    },
    [inputRef],
  )
  return (
    <div className="ah-kit ah-command">
      <div ref={bind}>
        <Field
          label={label}
          hideLabel={hideLabel}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={!!items.length}
          aria-controls={id}
          aria-activedescendant={current ? id + '-' + active : undefined}
          placeholder={placeholder}
          value={value}
          onChange={(event) => {
            highlightItem(null)
            onChange(event.currentTarget.value)
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || !items.length) return
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              const next =
                event.key === 'ArrowDown'
                  ? (active + 1) % items.length
                  : active <= 0
                    ? items.length - 1
                    : active - 1
              highlightItem({ id: items[next].id, query: value })
            } else if (event.key === 'Enter' && current) {
              event.preventDefault()
              onSelect(current.id)
            }
          }}
        />
      </div>
      <div ref={list} id={id} role="listbox" aria-label="搜索结果" hidden={!items.length}>
        {items.map((item, index) => (
          <div
            key={item.id}
            id={id + '-' + index}
            role="option"
            aria-selected={active === index}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onSelect(item.id)}
          >
            <span>{item.label}</span>
            {item.detail && <small>{item.detail}</small>}
          </div>
        ))}
      </div>
      {!items.length && empty && <div role="status">{empty}</div>}
    </div>
  )
}
function Suggestions({
  label,
  options,
  value,
  defaultValue = '',
  onChange,
  disabled,
  placeholder,
  name,
  mention = false,
}: AutoCompleteProps & { mention?: boolean }) {
  const [text, change] = useValue(value, defaultValue, onChange)
  const [caret, move] = useState(text.length),
    [show, setShow] = useState(false),
    [active, setActive] = useState(0),
    id = useId()
  const ref = useRef<HTMLInputElement>(null)
  const [composing, setComposing] = useState(false)
  const token = /(?:^|\s)@([^\s@]*)$/.exec(text.slice(0, caret))
  const query = (mention ? (token?.[1] ?? '') : text).toLocaleLowerCase()
  const matches = options.filter(
    (item) => !item.disabled && (item.label + ' ' + item.value).toLocaleLowerCase().includes(query),
  )
  const open = !disabled && !composing && show && (!mention || !!token) && matches.length > 0
  const root = useLayer(open)
  const index = Math.min(active, matches.length - 1)
  const pendingSelection = useRef<{ text: string; position: number } | null>(null)
  useLayoutEffect(() => {
    // Commit the caret with this selection. A later frame could undo the user's next keystroke.
    const target = pendingSelection.current
    pendingSelection.current = null
    if (target && ref.current?.value === target.text)
      ref.current.setSelectionRange(target.position, target.position)
  }, [text, show])
  useEffect(() => {
    if (open)
      ref.current?.ownerDocument.getElementById(id + '-' + index)?.scrollIntoView({ block: 'nearest' })
  }, [id, index, open])
  const pick = (item: ChoiceOption) => {
    const rest = mention ? text.slice(caret) : ''
    // If the caret is inside an existing mention, replace its whole identifier.
    // Never consume the following prose just because it sits next to an @.
    const tail = /^[^\s@]+/.exec(rest)?.[0] ?? ''
    const replace = token && tail && options.some((option) => option.value === token[1] + tail)
    const suffix = replace ? rest.slice(tail.length) : rest
    const leading = mention ? text.slice(0, caret - (token?.[1].length ?? 0)) + item.value : item.value
    const space = mention && !/^\s/.test(suffix) ? ' ' : ''
    const nextCaret = leading.length + (mention ? 1 : 0)
    const nextText = leading + space + suffix
    pendingSelection.current = { text: nextText, position: nextCaret }
    change(nextText)
    setShow(false)
    move(nextCaret)
  }
  return (
    <div ref={root} className="ah-kit ah-suggest">
      <Field
        name={name}
        ref={ref}
        autoComplete="off"
        label={label}
        disabled={disabled}
        value={text}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-autocomplete="list"
        aria-activedescendant={open ? id + '-' + index : undefined}
        onCompositionStart={() => setComposing(true)}
        onCompositionEnd={() => setComposing(false)}
        onSelect={(e) => {
          const { selectionStart, selectionEnd } = e.currentTarget
          if (selectionStart !== selectionEnd) setShow(false)
          if (mention) move(selectionStart ?? text.length)
        }}
        onBlur={() => setShow(false)}
        onChange={(e) => {
          move(e.target.selectionStart ?? e.target.value.length)
          change(e.target.value)
          setShow(true)
          setActive(0)
        }}
        onClick={(e) => {
          move(e.currentTarget.selectionStart ?? text.length)
          setShow(true)
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape' && open) {
            e.preventDefault()
            e.stopPropagation()
            setShow(false)
          } else if (['ArrowDown', 'ArrowUp'].includes(e.key) && matches.length && (!mention || token)) {
            e.preventDefault()
            setShow(true)
            setActive(
              open
                ? (index + matches.length + (e.key === 'ArrowUp' ? -1 : 1)) % matches.length
                : e.key === 'ArrowUp'
                  ? matches.length - 1
                  : 0,
            )
          } else if (open && e.key === 'Enter') {
            e.preventDefault()
            pick(matches[index])
          } else if (['Home', 'End', 'ArrowLeft', 'ArrowRight'].includes(e.key)) setShow(false)
        }}
      />
      {open && (
        <div role="listbox" id={id} className="ah-layer" aria-label={label + '建议'}>
          {matches.map((item, i) => (
            <div
              role="option"
              aria-selected={index === i}
              id={id + '-' + i}
              key={item.value}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(item)}
            >
              {item.label}
              {item.label !== item.value && (
                <small>
                  {mention ? '@' : ''}
                  {item.value}
                </small>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
function flat(
  nodes: readonly Branch[],
  parents: string[] = [],
): { node: Branch; parents: string[]; pos: number; count: number }[] {
  return nodes.flatMap((node, i) => [
    { node, parents, pos: i + 1, count: nodes.length },
    ...flat(node.children ?? [], [...parents, node.value]),
  ])
}

export type AutoCompleteProps = {
  /** 说明选择范围的可见名称。 */
  label: string
  /** 用稳定的 value 作为写入内容，label 展示易读名称。 */
  options: readonly ChoiceOption[]
  /** 表单字段名。 */
  name?: string
  /** 简短的输入示例。 */
  placeholder?: string
  /** 禁止编辑和选择。 */
  disabled?: boolean
  /** 受控文本内容。 */
  value?: string
  /** 初次显示的内容。 */
  defaultValue?: string
  /** 键入或选择后返回完整字符串。 */
  onChange?: (value: string) => void
}
/** 在允许自由输入的同时提供匹配的候选值。 优先给出范围内的常用值，未匹配时保留原输入。 */
export function AutoComplete(props: AutoCompleteProps) {
  return <Suggestions {...props} />
}

export type MentionsProps = {
  /** 说明选择范围的可见名称。 */
  label: string
  /** 用稳定的 value 作为写入内容，label 展示易读名称。 */
  options: readonly ChoiceOption[]
  /** 表单字段名。 */
  name?: string
  /** 简短的输入示例。 */
  placeholder?: string
  /** 禁止编辑和选择。 */
  disabled?: boolean
  /** 受控文本内容。 */
  value?: string
  /** 初次显示的内容。 */
  defaultValue?: string
  /** 键入或选择后返回完整字符串。 */
  onChange?: (value: string) => void
}
/** 在一段指令的插入点引用项目成员或智能体。 候选同时展示姓名与唯一名称，插入时保留前后正文。 */
export function Mentions(props: MentionsProps) {
  return <Suggestions {...props} mention />
}

export type CascaderProps = {
  /** 级联路径的名称。 */
  label: string
  /** 每个节点提供 value、label 和可选 children。 */
  options: readonly Branch[]
  /** 受控的整条路径。 */
  value?: readonly string[]
  /** 初始路径，从根到叶依次提供标识。 */
  defaultValue?: readonly string[]
  /** 任一级变化时返回截至当前层的有效路径。 */
  onChange?: (path: string[]) => void
  /** 锁定全部层级。 */
  disabled?: boolean
}
/** 逐层限定组织、项目和资源的选择范围。 更换上级立即清空下级。提交前确认最后一项是可用叶节点。 */
export function Cascader({ label, options, value, defaultValue = [], onChange, disabled }: CascaderProps) {
  const [local, set] = useState<readonly string[]>(defaultValue),
    path = value ?? local
  const levels: { choices: readonly Branch[]; selected: string }[] = []
  let choices = options
  while (choices.length) {
    const node = choices.find((item) => item.value === path[levels.length])
    levels.push({ choices, selected: node?.value ?? '' })
    choices = node?.children ?? []
  }
  return (
    <div role="group" aria-label={label} className="ah-kit ah-cascade">
      {levels.map(({ choices, selected }, depth) => (
        <SelectField
          key={depth}
          label={depth ? label + ' · 第 ' + (depth + 1) + ' 级' : label}
          disabled={disabled}
          value={selected}
          onChange={(e) => {
            const next = path.slice(0, depth)
            if (e.target.value) next.push(e.target.value)
            set(next)
            onChange?.(next)
          }}
        >
          <option value="">请选择</option>
          {choices.map((item) => (
            <option key={item.value} value={item.value} disabled={item.disabled}>
              {item.label}
            </option>
          ))}
        </SelectField>
      ))}
    </div>
  )
}

export type TreeProps = {
  /** 整棵树的无障碍名称。 */
  label: string
  /** 全树标识唯一，用 children 建立父子关系。 */
  items: readonly Branch[]
  /** 当前受控选中值。 */
  value?: string
  /** 初次选中的节点，自动展开其祖先。 */
  defaultValue?: string
  /** 点击可用节点或用键盘选中时返回稳定标识。 */
  onChange?: (value: string) => void
  /** 禁止更改选择。 */
  disabled?: boolean
  /** 默认展开的分支标识。 */
  defaultExpanded?: readonly string[]
}
/** 浏览和选择有明确父子关系的资源。 焦点与选中分离，保留已展开的上下文，资源标识在整棵树中唯一。 */
export function Tree({
  label,
  items,
  value,
  defaultValue = '',
  onChange,
  disabled,
  defaultExpanded = [],
}: TreeProps) {
  const [selected, select] = useValue(value, defaultValue, onChange)
  const all = flat(items)
  const [expanded, expand] = useState<readonly string[]>(() => [
    ...defaultExpanded,
    ...(all.find((r) => r.node.value === selected)?.parents ?? []),
  ])
  const [active, set] = useState(selected)
  const nodes = useRef(new Map<string, HTMLLIElement>())
  const visible = all.filter((entry) => entry.parents.every((id) => expanded.includes(id)))
  const current = visible.some((r) => r.node.value === active) ? active : visible[0]?.node.value
  const focus = (key?: string) => {
    if (key) {
      set(key)
      nodes.current.get(key)?.focus()
    }
  }
  const toggle = (key: string) =>
    expand((old) => (old.includes(key) ? old.filter((k) => k !== key) : [...old, key]))
  return (
    <ul className="ah-kit ah-tree" role="tree" aria-label={label}>
      {visible.map(({ node, parents, pos, count }, index) => {
        const key = node.value,
          sub = !!node.children?.length,
          open = sub && expanded.includes(key),
          blocked = !!disabled || !!node.disabled
        const choose = () => {
          if (!blocked) select(key)
        }
        const move = (e: KeyboardEvent) => {
          e.stopPropagation()
          switch (e.key) {
            case 'Home':
              focus(visible[0]?.node.value)
              break
            case 'End':
              focus(visible.at(-1)?.node.value)
              break
            case 'ArrowDown':
              focus(visible[index + 1]?.node.value)
              break
            case 'ArrowUp':
              focus(visible[index - 1]?.node.value)
              break
            case 'ArrowRight':
              if (open) focus(node.children?.[0].value)
              else if (sub) toggle(key)
              break
            case 'ArrowLeft':
              if (open) toggle(key)
              else focus(visible[index]?.parents.at(-1))
              break
            case 'Enter':
            case ' ':
              choose()
              break
            default:
              return
          }
          e.preventDefault()
        }
        return (
          <li
            key={key}
            role="treeitem"
            aria-level={parents.length + 1}
            aria-posinset={pos}
            aria-setsize={count}
            style={{ paddingInlineStart: 'calc(var(--ah-space-16) * ' + parents.length + ')' }}
            aria-expanded={sub ? open : undefined}
            aria-disabled={blocked}
            aria-selected={selected === key}
            tabIndex={current === key ? 0 : -1}
            ref={(el) => {
              if (el) nodes.current.set(key, el)
              else nodes.current.delete(key)
            }}
            onFocus={(e) => {
              if (e.currentTarget === e.target) set(key)
            }}
            onKeyDown={move}
          >
            <div
              onClick={(e) => {
                focus(key)
                if (sub && (e.target as Element).closest('[data-expand]')) toggle(key)
                else choose()
              }}
            >
              {sub ? (
                <span data-expand="true" aria-hidden="true">
                  {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                </span>
              ) : (
                <span />
              )}
              {node.label}
              {selected === key && <Check size={14} aria-hidden="true" />}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export type TreeSelectProps = {
  /** 整棵树的无障碍名称。 */
  label: string
  /** 全树标识唯一，用 children 建立父子关系。 */
  items: readonly Branch[]
  /** 当前受控选中值。 */
  value?: string
  /** 初次选中的节点，自动展开其祖先。 */
  defaultValue?: string
  /** 点击可用节点或用键盘选中时返回稳定标识。 */
  onChange?: (value: string) => void
  /** 禁止更改选择。 */
  disabled?: boolean
}
/** 在有限空间中从树状资源中选择一项。 当前值展开到对应路径，提交前再次确认资源所属范围。 */
export function TreeSelect({ label, items, value, defaultValue = '', onChange, disabled }: TreeSelectProps) {
  const [selected, select] = useValue(value, defaultValue, onChange),
    popup = usePopup(),
    id = useId()
  useEffect(() => {
    if (popup.open) popup.root.current?.querySelector<HTMLElement>('[role=treeitem][tabindex="0"]')?.focus()
  }, [popup.open, popup.root])
  return (
    <div className="ah-kit ah-popup ah-tree-select" ref={popup.root}>
      <span id={id}>{label}</span>
      <Button
        ref={popup.trigger}
        disabled={disabled || !items.length}
        aria-labelledby={id + ' ' + id + '-value'}
        aria-expanded={popup.open}
        aria-haspopup="tree"
        onClick={() => popup.setOpen(!popup.open)}
      >
        <span id={id + '-value'}>
          {flat(items).find((it) => it.node.value === selected)?.node.label ?? '请选择'}
        </span>
        <ChevronDown size={15} aria-hidden="true" />
      </Button>
      {popup.open && (
        <div className="ah-layer">
          <Tree
            label={label}
            items={items}
            value={selected}
            disabled={disabled}
            onChange={(key) => {
              select(key)
              popup.dismiss()
            }}
          />
        </div>
      )}
    </div>
  )
}

export type TransferProps = {
  /** 说明两栏所分配的资源。 */
  label: string
  /** 可供分配的完整项目，支持禁用。 */
  items: readonly ChoiceOption[]
  /** 受控的已分配标识集合。 */
  value?: readonly string[]
  /** 初始分配的标识。 */
  defaultValue?: readonly string[]
  /** 移入或移出后返回新的已分配集合。 */
  onChange?: (keys: string[]) => void
  /** 禁止移动和勾选。 */
  disabled?: boolean
}
/** 核对并调整两组资源之间的成员分配。 移动时保留锁定项，权限变更另行提交和审核。 */
export function Transfer({ label, items, value, defaultValue = [], onChange, disabled }: TransferProps) {
  const [assigned, set] = useState<readonly string[]>(defaultValue),
    chosen = value ?? assigned
  const [marked, mark] = useState<string[]>([])
  const [result, report] = useState('')
  const lists = useRef<HTMLDivElement>(null)
  const moved = useRef<string | undefined>(undefined)
  useLayoutEffect(() => {
    if (moved.current === undefined) return
    const inputs = lists.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
    Array.from(inputs ?? [])
      .find((input) => input.value === moved.current)
      ?.focus()
    moved.current = undefined
  }, [chosen])
  const move = (to: boolean) => {
    const ids = items
      .filter((o) => !o.disabled && marked.includes(o.value) && chosen.includes(o.value) !== to)
      .map((o) => o.value)
    const next = to ? [...chosen, ...ids] : chosen.filter((k) => !ids.includes(k))
    moved.current = ids[0]
    set(next)
    mark(marked.filter((id) => !ids.includes(id)))
    onChange?.(next)
    report((to ? '已添加 ' : '已移除 ') + ids.length + ' 项')
  }
  return (
    <div className="ah-kit" role="group" aria-label={label}>
      <div ref={lists} className="ah-transfer">
        {[false, true].map((side) => {
          const choices = items.filter((o) => chosen.includes(o.value) === side)
          return (
            <fieldset key={String(side)}>
              <legend>
                {side ? '已分配' : '可分配'} · {choices.length}
              </legend>
              {choices.map((item) => (
                <Checkbox
                  key={item.value}
                  value={item.value}
                  label={item.label}
                  disabled={disabled || item.disabled}
                  checked={marked.includes(item.value)}
                  onChange={(e) =>
                    mark(e.target.checked ? [...marked, item.value] : marked.filter((k) => k !== item.value))
                  }
                />
              ))}
              {!choices.length && <span>暂无项目</span>}
              <Button
                size="sm"
                disabled={disabled || !choices.some((o) => !o.disabled && marked.includes(o.value))}
                onClick={() => move(!side)}
              >
                {side ? (
                  <>
                    <ArrowLeft size={14} />
                    移除
                  </>
                ) : (
                  <>
                    添加
                    <ArrowRight size={14} />
                  </>
                )}
              </Button>
            </fieldset>
          )
        })}
      </div>
      <div role="status">{result}</div>
    </div>
  )
}
