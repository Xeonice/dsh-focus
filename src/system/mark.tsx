import brand from './brand.json'
import type { SVGProps } from 'react'

export type DshMarkProps = Omit<SVGProps<SVGSVGElement>, 'children'> & {
  /** 单独出现时提供名称。旁边已有 dsh 字标时省略。 */
  label?: string
  /** 默认宽 30，修改时保留 30 比 26 的比例。 */
  width?: number | string
  /** 默认高 26，随宽度同比缩放。 */
  height?: number | string
  /** 默认继承 currentColor，使用品牌语义变量。 */
  color?: string
}
/** dsh 品牌标记，保持 30 比 26 的原始比例。 */
export function DshMark({ label, ...props }: DshMarkProps) {
  return (
    <svg
      width="30"
      height="26"
      viewBox={brand.viewBox}
      fill="currentColor"
      aria-hidden={!label || undefined}
      role={label ? 'img' : undefined}
      aria-label={label}
      {...props}
    >
      <path d={brand.path} />
    </svg>
  )
}
