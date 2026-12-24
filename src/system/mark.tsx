import brand from './brand.json'
import type { SVGProps } from 'react'

export type KijunMarkProps = Omit<SVGProps<SVGSVGElement>, 'children'> & {
  /** 收起侧栏使用 symbol，顶栏和展开的侧栏使用完整的 wordmark。 */
  variant?: 'symbol' | 'wordmark'
  /** 标记独立表达品牌时填写 Kijun。父级链接已经命名时省略。 */
  label?: string
  /** 图形默认宽 30，字标默认宽 67。保持原始比例。 */
  width?: number | string
  /** 图形默认高 26，字标默认高 28。 */
  height?: number | string
  /** 继承 currentColor，可使用品牌语义变量。 */
  color?: string
}
/**
 * Kijun 图形与字标。首字母共用一份几何路径，字形不依赖系统字体。
 */
export function KijunMark({ variant = 'symbol', label, ...props }: KijunMarkProps) {
  const full = variant === 'wordmark'
  return (
    <svg
      width={full ? brand.wordmarkWidth : 30}
      height={full ? brand.wordmarkHeight : 26}
      viewBox={full ? brand.wordmarkViewBox : brand.viewBox}
      data-kijun-logo={variant}
      fill="currentColor"
      aria-hidden={!label || undefined}
      role={label ? 'img' : undefined}
      aria-label={label}
      {...props}
    >
      <path d={brand.path} />
      {full && <path d={brand.letters} />}
    </svg>
  )
}
