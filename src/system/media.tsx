'use client'
import { useId, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, UploadCloud, X, ImageOff } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Button, IconButton, Dialog } from './core.js'
import { clamp, useValue } from './shared.js'
const fileId = (file: File) => [file.name, file.size, file.lastModified].join('|')
function accepts(file: File, accept: string) {
  return (
    !accept ||
    accept
      .toLowerCase()
      .split(',')
      .some((entry) => {
        const rule = entry.trim()
        return rule.startsWith('.')
          ? file.name.toLowerCase().endsWith(rule)
          : rule.endsWith('/*')
            ? file.type.startsWith(rule.slice(0, -1))
            : file.type === rule
      })
  )
}

export type UploadProps = {
  /** 说明需要选择的附件类型。 */
  label: string
  /** 允许的扩展名或 MIME 类型列表，用逗号分隔。 */
  accept?: string
  /** 是否允许一次添加多个附件。 */
  multiple?: boolean
  /** 单个文件的字节数上限。 */
  maxBytes?: number
  /** 锁定选择、拖放和移除。 */
  disabled?: boolean
  /** 由父级持有的附件列表。 */
  files?: readonly File[]
  /** 合法附件变化时回传 File 集合，由业务处理上传。 */
  onChange?: (files: File[]) => void
}
/** 选择、拖入和移除本地附件，交给业务端执行上传。 先说明格式和大小。传输时另用 Progress，服务端再次校验并返回结果。 */
export function Upload({
  label,
  accept = '',
  multiple = false,
  maxBytes = Infinity,
  disabled,
  files,
  onChange,
}: UploadProps) {
  const id = useId(),
    input = useRef<HTMLInputElement>(null),
    [local, set] = useState<File[]>([]),
    [error, report] = useState(''),
    [drag, over] = useState(false)
  const list = files ?? local
  const update = (next: File[]) => {
    set(next)
    onChange?.(next)
    report('')
  }
  function add(batch: FileList | null) {
    if (disabled || !batch?.length) return
    if (!multiple && batch.length > 1) {
      report('一次只能添加一个文件。')
      return
    }
    const next = new Map((multiple ? list : []).map((f) => [fileId(f), f]))
    const skipped = batch.length > 1 ? '本批文件均未添加。' : ''
    for (const file of batch) {
      if (!accepts(file, accept)) {
        report(file.name + ' 的格式不匹配，请选择 ' + accept + ' 文件。' + skipped)
        return
      }
      if (file.size > maxBytes) {
        report(file.name + ' 超出单个文件大小限制。' + skipped)
        return
      }
      next.set(fileId(file), file)
    }
    update([...next.values()])
  }
  return (
    <div className="ah-kit ah-upload">
      <input
        ref={input}
        type="file"
        aria-label={label}
        hidden
        disabled={disabled}
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          add(e.currentTarget.files)
          e.currentTarget.value = ''
        }}
      />
      <Button
        variant="quiet"
        disabled={disabled}
        data-drag={drag}
        aria-describedby={id}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) over(true)
        }}
        onDragLeave={() => over(false)}
        onDrop={(e) => {
          e.preventDefault()
          over(false)
          add(e.dataTransfer.files)
        }}
        onClick={() => input.current?.click()}
      >
        <UploadCloud size={18} aria-hidden="true" />
        {label}
      </Button>
      <div id={id}>
        也可拖入文件{accept ? ' · ' + accept : ''}
        {Number.isFinite(maxBytes) ? ' · 每个文件不超过 ' + maxBytes.toLocaleString('zh-CN') + ' 字节' : ''}
      </div>
      {error && (
        <div role="alert" className="ah-error">
          {error}
        </div>
      )}
      <div aria-live="polite">
        {list.map((file, i) => (
          <div className="ah-upload-item" key={fileId(file)}>
            <span>
              {file.name} · {file.size.toLocaleString('zh-CN')} B
            </span>
            <IconButton
              label={'移除 ' + file.name}
              size="sm"
              disabled={disabled}
              onClick={() => {
                update(list.filter((_, j) => i !== j))
                input.current?.parentElement?.querySelector('button')?.focus()
              }}
            >
              <X size={15} />
            </IconButton>
          </div>
        ))}
      </div>
    </div>
  )
}

export type QRCodeProps = {
  /** 待编码的短文本或地址，应提供同等的文本入口。 */
  value: string
  /** 可理解的用途说明。 */
  label: string
  /** 显示边长，单位像素。 */
  size?: number
  /** 二维码的纠错级别。 */
  level?: 'L' | 'M' | 'Q' | 'H'
}
/** 在本地将短文本编码为可扫描的二维码。 保留四个模块静区和固定黑白对比，在目标设备实际试扫。 */
export function QRCode({ value, label, size = 144, level = 'M' }: QRCodeProps) {
  const valid = value && new TextEncoder().encode(value).length <= 1024
  return (
    <figure className="ah-kit ah-qr">
      {valid ? (
        <QRCodeSVG
          role="img"
          aria-label={label}
          value={value}
          level={level}
          size={clamp(size, 96, 512)}
          marginSize={4}
        />
      ) : (
        <span role="alert">请提供 1 至 1024 字节的内容。</span>
      )}
      <figcaption>
        {label}
        {valid && <code>{value}</code>}
      </figcaption>
    </figure>
  )
}

export type ImageProps = {
  /** 授权过的图像地址。 */
  src: string
  /** 表达图片中的有效信息。 */
  alt: string
  /** 预览图的建议宽度。 */
  width?: number
  /** 是否能在对话框里查看大图。 */
  preview?: boolean
  /** 图片来源或补充说明。 */
  caption?: string
}
/** 展示截图或图表，并按需打开清晰预览。 替代文本描述图中的判断依据，图注补充来源时间。 */
export function Image({ src, alt, width = 360, preview = true, caption }: ImageProps) {
  const [failure, fail] = useState(''),
    [open, setOpen] = useState(false)
  const image = <img alt={alt} src={src} onError={() => fail(src)} />
  return (
    <figure className="ah-kit ah-image" style={{ width }}>
      {!src || src === failure ? (
        <span role="status">
          <ImageOff size={18} aria-hidden="true" />
          无法加载 · {alt}
        </span>
      ) : preview ? (
        <button type="button" aria-label={'放大查看 · ' + alt} onClick={() => setOpen(true)}>
          {image}
        </button>
      ) : (
        image
      )}
      {caption && <figcaption>{caption}</figcaption>}
      <Dialog open={open} title={alt} onClose={() => setOpen(false)}>
        <img alt={alt} src={src} />
      </Dialog>
    </figure>
  )
}

export type CarouselProps = {
  /** 描述本组可切换的内容。 */
  label: string
  /** 按阅读顺序传入内容。 */
  items: readonly ReactNode[]
  /** 受控位置，从 0 开始。 */
  index?: number
  /** 初次展示的位置。 */
  defaultIndex?: number
  /** 切换后返回当前索引。 */
  onChange?: (index: number) => void
}
/** 在同一位置逐个查看一组相关预览。 由用户主动翻页，显示当前位置和总数。 */
export function Carousel({ label, items, index, defaultIndex = 0, onChange }: CarouselProps) {
  const [raw, move] = useValue(index, defaultIndex, onChange),
    active = clamp(raw, 0, items.length - 1)
  if (!items.length) return null
  return (
    <section className="ah-kit ah-carousel" aria-label={label} aria-roledescription="轮播">
      <div aria-live="polite" aria-atomic="true">
        <div role="group" aria-label={'第 ' + (active + 1) + ' 项，共 ' + items.length + ' 项'}>
          {items[active]}
        </div>
      </div>
      <div>
        <IconButton
          size="sm"
          label="上一项"
          disabled={items.length === 1}
          onClick={() => move((active + items.length - 1) % items.length)}
        >
          <ChevronLeft size={15} />
        </IconButton>
        <span>
          {active + 1} / {items.length}
        </span>
        <IconButton
          size="sm"
          label="下一项"
          disabled={items.length === 1}
          onClick={() => move((active + 1) % items.length)}
        >
          <ChevronRight size={15} />
        </IconButton>
      </div>
    </section>
  )
}
