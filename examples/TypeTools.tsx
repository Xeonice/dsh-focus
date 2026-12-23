import type { Button, Field, GetProp, GetProps, GetRef } from '@douglas-agent/kijun'

// 消费端从实际组件推导契约，不另行维护属性副本。
export type ProjectFieldProps = GetProps<typeof Field>
export type SaveAction = GetProp<typeof Button, 'onClick'>
export type SearchInput = GetRef<typeof Field>

export function returnToSearch(input: SearchInput | null) {
  input?.focus()
}
