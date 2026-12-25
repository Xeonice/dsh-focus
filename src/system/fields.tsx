'use client'
import { useId, type ReactNode } from 'react'
import { Star } from 'lucide-react'
import { Button, Field } from './core.js'
import { clamp, useValue, type ChoiceOption } from './shared.js'

export type DatePickerProps = {
  /** 常驻可见名称，注明对象和单位。 */
  label: string
  /** 提交时使用的字段名。 */
  name?: string
  /** 禁止修改，表单不提交此值。 */
  disabled?: boolean
  /** 标示必填并参与原生校验。 */
  required?: boolean
  /** 说明范围或数据格式。 */
  hint?: string
  /** 给出修正建议，并将字段标记为无效。 */
  error?: string
  /** 当前受控值，配合 onChange 使用。 */
  value?: string
  /** 初始值，留空表示未设置。 */
  defaultValue?: string
  /** 用户编辑后返回当前值。 */
  onChange?: (value: string) => void
  /** 可选下限，格式 YYYY-MM-DD。 */
  min?: string
  /** 可选上限，格式 YYYY-MM-DD。 */
  max?: string
}
/** 通过系统日历控件选择生效日期，提交 YYYY-MM-DD 格式。 仅存本地日历日期，提交生效时间时与明确的时区组合。 */
export function DatePicker({ onChange, ...props }: DatePickerProps) {
  return <Field {...props} type="date" onChange={(e) => onChange?.(e.currentTarget.value)} />
}

export type TimePickerProps = {
  /** 常驻可见名称，注明对象和单位。 */
  label: string
  /** 提交时使用的字段名。 */
  name?: string
  /** 禁止修改，表单不提交此值。 */
  disabled?: boolean
  /** 标示必填并参与原生校验。 */
  required?: boolean
  /** 说明范围或数据格式。 */
  hint?: string
  /** 给出修正建议，并将字段标记为无效。 */
  error?: string
  /** 当前受控值，配合 onChange 使用。 */
  value?: string
  /** 初始值，留空表示未设置。 */
  defaultValue?: string
  /** 用户编辑后返回当前值。 */
  onChange?: (value: string) => void
  /** 可选下限，格式 HH:mm。 */
  min?: string
  /** 可选上限，格式 HH:mm。 */
  max?: string
  /** 间隔的秒数，默认 60。 */
  step?: number
}
/** 通过系统时间控件选择每日执行时间，提交 HH:mm 格式。 精度按执行窗口设置，标签附近保留时区。 */
export function TimePicker({ onChange, ...props }: TimePickerProps) {
  return <Field {...props} type="time" onChange={(e) => onChange?.(e.currentTarget.value)} />
}

export type ColorPickerProps = {
  /** 常驻可见名称，注明对象和单位。 */
  label: string
  /** 提交时使用的字段名。 */
  name?: string
  /** 禁止修改，表单不提交此值。 */
  disabled?: boolean
  /** 当前受控值，配合 onChange 使用。 */
  value?: string
  /** 初始值，留空表示未设置。 */
  defaultValue?: string
  /** 用户编辑后返回当前值。 */
  onChange?: (value: string) => void
}
/** 为用户自定义的标注选择六位十六进制色值。 仅用于内容数据，保存前验证格式与使用位置。 */
export function ColorPicker({
  label,
  name,
  value,
  defaultValue = '#737373',
  onChange,
  disabled,
}: ColorPickerProps) {
  const [color, set] = useValue(value, defaultValue, onChange),
    id = useId()
  return (
    <div className="ah-kit ah-color">
      <label htmlFor={id}>{label}</label>
      <div>
        <input
          type="color"
          name={name}
          id={id}
          disabled={disabled}
          value={color}
          onChange={(e) => set(e.target.value)}
        />
        <code>{color.toUpperCase()}</code>
      </div>
    </div>
  )
}

export type InputNumberProps = {
  /** 常驻可见名称，注明对象和单位。 */
  label: string
  /** 提交时使用的字段名。 */
  name?: string
  /** 禁止修改，表单不提交此值。 */
  disabled?: boolean
  /** 标示必填并参与原生校验。 */
  required?: boolean
  /** 说明范围或数据格式。 */
  hint?: string
  /** 给出修正建议，并将字段标记为无效。 */
  error?: string
  /** 可见输入的标识，默认自动分配。 */
  id?: string
  /** 关联范围、单位等补充说明。 */
  'aria-describedby'?: string
  /** 受控数字，null 表示空白。严格格式校验时可保留输入原文。 */
  value?: number | string | null
  /** 返回用户编辑的原文。限制为整数字面量时用它判断，避免提前取整。 */
  onRawChange?: (raw: string) => void
  /** 初始数字。 */
  defaultValue?: number
  /** 允许的最小值。 */
  min?: number
  /** 允许的最大值。 */
  max?: number
  /** 每次调整的步长。 */
  step?: number
  /** 输入有效数字时返回该值，清空时返回 null。 */
  onChange?: (value: number | null) => void
}
/** 编辑预算、权重或并发上限等可以计算的量。 标明单位与可接受范围，保存时校验最值和步长。 */
export function InputNumber({ value, onChange, onRawChange, ...props }: InputNumberProps) {
  return (
    <Field
      type="number"
      inputMode="decimal"
      {...props}
      value={value === null ? '' : value}
      onChange={(e) => {
        onRawChange?.(e.currentTarget.value)
        onChange?.(Number.isFinite(e.currentTarget.valueAsNumber) ? e.currentTarget.valueAsNumber : null)
      }}
    />
  )
}

export type RadioProps = {
  /** 常驻可见名称，注明对象和单位。 */
  label: string
  /** 提交时使用的字段名。 */
  name?: string
  /** 禁止修改，表单不提交此值。 */
  disabled?: boolean
  /** 当前受控值，配合 onChange 使用。 */
  value?: string
  /** 初始值，留空表示未设置。 */
  defaultValue?: string
  /** 用户编辑后返回当前值。 */
  onChange?: (value: string) => void
  /** 各选项的稳定值、显示名称和可选禁用状态。 */
  options: readonly (ChoiceOption & { description?: string })[]
  /** 较长文本以单列显示。 */
  vertical?: boolean
  /** 提交时检查是否选中。 */
  required?: boolean
}
/** 展示少量互斥选择，让用户同时看到所有后果。 让各选项互斥、完备，风险偏好须由用户明确选择。 */
export function Radio({
  label,
  name,
  value,
  defaultValue = '',
  onChange,
  options,
  disabled,
  vertical = false,
  required,
}: RadioProps) {
  const id = useId(),
    [selected, set] = useValue(value, defaultValue, onChange)
  return (
    <fieldset className="ah-kit ah-radio" disabled={disabled}>
      <legend>{label}</legend>
      <div data-vertical={vertical}>
        {options.map((item, index) => (
          <label key={item.value}>
            <input
              type="radio"
              name={name || id}
              aria-labelledby={item.description ? id + '-label-' + index : undefined}
              aria-describedby={item.description ? id + '-hint-' + index : undefined}
              value={item.value}
              checked={selected === item.value}
              disabled={item.disabled}
              required={required}
              onChange={() => set(item.value)}
            />
            {item.description ? (
              <span>
                <span id={id + '-label-' + index}>{item.label}</span>
                <small id={id + '-hint-' + index}>{item.description}</small>
              </span>
            ) : (
              item.label
            )}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export type RateProps = {
  /** 常驻可见名称，注明对象和单位。 */
  label: string
  /** 提交时使用的字段名。 */
  name?: string
  /** 禁止修改，表单不提交此值。 */
  disabled?: boolean
  /** 受控评分，从 1 开始，0 表示未评。 */
  value?: number
  /** 初次选择的分数。 */
  defaultValue?: number
  /** 评级上限，支持 2 至 10 级。 */
  count?: number
  /** 返回所选整数等级。 */
  onChange?: (score: number) => void
}
/** 记录一次对回答或产物的主观评价。 分值要有一致的评价尺度，允许用户暂不评分。 */
export function Rate({ label, name, value, defaultValue = 0, count = 5, disabled, onChange }: RateProps) {
  const id = useId(),
    [raw, set] = useValue(value, defaultValue, onChange),
    limit = clamp(Math.floor(count), 2, 10),
    score = clamp(Math.round(raw), 0, limit)
  return (
    <fieldset className="ah-kit ah-radio ah-rate" disabled={disabled}>
      <legend>{label}</legend>
      <div>
        {Array.from({ length: limit }, (_, i) => (
          <label key={i}>
            <input
              type="radio"
              name={name || id}
              aria-label={i + 1 + ' 分'}
              checked={score === i + 1}
              value={i + 1}
              onChange={() => set(i + 1)}
            />
            <Star size={19} strokeWidth={1.5} fill={i < score ? 'currentColor' : 'none'} aria-hidden="true" />
          </label>
        ))}
        <span>{score ? score + ' / ' + limit : '未评分'}</span>
      </div>
    </fieldset>
  )
}

export type SliderProps = {
  /** 常驻可见名称，注明对象和单位。 */
  label: string
  /** 提交时使用的字段名。 */
  name?: string
  /** 禁止修改，表单不提交此值。 */
  disabled?: boolean
  /** 受控数值。 */
  value?: number
  /** 非受控初始值。 */
  defaultValue?: number
  /** 拖动或按键调整时持续返回数值。 */
  onChange?: (value: number) => void
  /** 允许的下限。 */
  min?: number
  /** 允许的上限。 */
  max?: number
  /** 每个键盘步长。 */
  step?: number
  /** 与可见且同步的数值输入框组合时隐藏重复的标题与读数，保留无障碍名称。 */
  trackOnly?: boolean
  /** 随数值播报的单位。 */
  suffix?: string
}
/** 在明确区间内调节近似数值并实时展示结果。 数值与单位始终可读，生产变更必须另设提交步骤。 */
export function Slider({
  label,
  name,
  value,
  defaultValue,
  min = 0,
  max = 100,
  step = 1,
  disabled,
  onChange,
  suffix = '',
  trackOnly = false,
}: SliderProps) {
  const id = useId(),
    [val, set] = useValue(value, defaultValue ?? min, onChange)
  // Match range input step rounding, including an upper bound between two steps.
  const upper = Math.max(min, max)
  const stride = step > 0 ? step : 1
  const last = Math.floor(Number(((upper - min) / stride).toPrecision(14)))
  const index = Math.round(Number(((clamp(val, min, upper) - min) / stride).toPrecision(14)))
  const n = Number((min + Math.min(index, last) * stride).toPrecision(14))
  return (
    <div className="ah-kit ah-slider">
      <label className={trackOnly ? 'ah-sr' : undefined} htmlFor={id}>
        {label}
      </label>
      {!trackOnly && (
        <span>
          {n}
          {suffix}
        </span>
      )}
      <input
        id={id}
        name={name}
        type="range"
        min={min}
        max={upper}
        step={stride}
        disabled={disabled}
        value={n}
        aria-valuetext={n + suffix}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
    </div>
  )
}

export type FormProps = {
  /** 表单名称，用于区分同页的输入区域。 */
  label: string
  /** 包含字段名与校验规则的控件。 */
  children: ReactNode
  /** 提交动作，应说明操作对象。 */
  submitLabel?: ReactNode
  /** 当前草稿尚未满足提交条件，阻止点击和回车提交。 */
  submitDisabled?: boolean
  /** 提交需打开确认框时标记按钮，并在点击时保留取消后的焦点返回目标。 */
  submitOpensDialog?: boolean
  /** 用于表单外层布局。 */
  className?: string
  /** 提交时锁定提交按钮和重复提交。 */
  loading?: boolean
  /** 原生校验通过后返回命名字段的集合。 */
  onSubmit?: (data: FormData) => void
  /** 附加的表单级操作。 */
  footer?: ReactNode
}
/** 组织带有字段校验、结果回执的单次提交。 每个值提供 name，校验失败保留输入，并明确服务端返回的错误。 */
export function Form({
  label,
  children,
  submitLabel = '保存',
  submitDisabled = false,
  submitOpensDialog = false,
  className = '',
  loading = false,
  onSubmit,
  footer,
}: FormProps) {
  return (
    <form
      className={('ah-kit ah-form ' + className).trim()}
      aria-label={label}
      aria-busy={loading}
      onSubmit={(e) => {
        e.preventDefault()
        if (!loading && !submitDisabled) onSubmit?.(new FormData(e.currentTarget))
      }}
    >
      {children}
      <div className="ah-actions">
        {footer}
        <Button
          type="submit"
          aria-haspopup={submitOpensDialog ? 'dialog' : undefined}
          variant="primary"
          disabled={submitDisabled}
          loading={loading}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
