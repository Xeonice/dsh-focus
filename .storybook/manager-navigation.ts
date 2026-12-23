// The design system and the consumer starter share the same Storybook tree states.
export function navigationStyles(color: (token: string) => string) {
  return `
 .sidebar-item[role=row]:not([aria-selected=true]) svg{color:${color('text-muted')}}
 .sidebar-item[role=row]:not([aria-selected=true]):hover::before{background:${color('bg-hover')}}
 .sidebar-item[role=row][aria-selected=true],.sidebar-item[role=row][aria-selected=true] svg{color:${color('queue-selected-fg')}}
 .sidebar-item[role=row][aria-selected=true]::before{background:${color('queue-selected-bg')};box-shadow:inset 3px 0 ${color('accent-mark')}}
`
}
