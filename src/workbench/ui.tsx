import type { ReactNode, Ref } from 'react'
import {
  Icon,
  Button,
  KijunMark,
  Dropdown,
  type DropdownProps,
  Field,
  EmptyState,
  Status as RunState,
  IconButton as ActionIcon,
} from '@douglas-agent/kijun'
import { type Project, type RunStatus } from './data'

export function Brand({ compact }: { compact: boolean }) {
  return (
    <span className="brand">
      {compact ? <KijunMark width={24} height={21} /> : <KijunMark variant="wordmark" />}
    </span>
  )
}

// Distinct repository marks are also used in the project filter, results, and details.
export function ProjectMark({ project, size = 18 }: { project: Project | 'all'; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={`project-mark mark-${project}`}
      fill="none"
    >
      {project === 'all' && (
        <g stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="m12 2 10 5.5L12 13 2 7.5Z" />
          <path d="m2 12 10 5.5L22 12M2 16.5 12 22l10-5.5" />
        </g>
      )}
      {project === 'payments-api' && (
        <>
          <circle cx="12" cy="12" r="12" fill="currentColor" />
          <path
            fill="var(--mark-surface, var(--ah-bg-surface))"
            d="M7.4 5.8H13a4.7 4.7 0 0 1 0 9.4h-2l.74-2.8h1.04a1.92 1.92 0 0 0 0-3.84H6.7zM7.4 10h3.4l-2.2 8.3H5.2z"
          />
        </>
      )}
      {project === 'web-console' && (
        <>
          <rect x="0" y="0" width="24" height="24" rx="6.5" fill="currentColor" />
          <path
            fill="var(--mark-surface, var(--ah-bg-surface))"
            d="M3 8h4l3 5-2 3.5Zm6 0h4l3 5-2 3.5zm9 0h3l-4 7-1.5-2.5z"
          />
        </>
      )}
      {project === 'auth-service' && (
        <>
          <circle cx="12" cy="12" r="12" fill="currentColor" />
          <g fill="none" stroke="var(--mark-surface, var(--ah-bg-surface))" strokeWidth="1.45">
            {[0, 60, 120].map((a) => (
              <ellipse key={a} transform={`rotate(${a} 12 12)`} cx="12" cy="12" rx="3.8" ry="8.55" />
            ))}
          </g>
        </>
      )}
      {project === 'docs-site' && (
        <>
          <rect
            x=".5"
            y=".5"
            width="23"
            height="23"
            fill="var(--mark-canvas, var(--ah-bg-canvas))"
            stroke="var(--mark-stroke, var(--ah-border-control))"
            rx="6"
          />
          <path
            d="M5.75 5.6H12a6.4 6.4 0 1 1 0 12.8H5.75zm3.5 3.1v6.6H12a3.3 3.3 0 0 0 0-6.6z"
            fillRule="evenodd"
            fill="currentColor"
          />
        </>
      )}
    </svg>
  )
}

export function Status({ status, label }: { status: RunStatus; label?: string }) {
  return <RunState className={`status s-${status}`} status={status} label={label} />
}
export function IconButton({
  label,
  children,
  onClick,
  className = '',
  pressed,
}: {
  label: string
  children: ReactNode
  onClick: () => void
  className?: string
  pressed?: boolean
}) {
  return (
    <ActionIcon
      className={`icon-btn ${className}`}
      size="sm"
      label={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {children}
    </ActionIcon>
  )
}
// Product presets for the public control. Selection, positioning, focus and
// keyboard handling stay inside Dropdown in both the shell and the inspectors.
export function Picker({
  options,
  align,
  className = 'btn',
  width = 194,
  ...props
}: Omit<DropdownProps, 'align' | 'items'> & { options: DropdownProps['items']; align?: 'left' | 'right' }) {
  return (
    <Dropdown
      {...props}
      fixed
      width={width}
      items={options}
      className={className}
      variant={className.includes('btn') ? 'secondary' : 'quiet'}
      align={align === 'right' ? 'end' : 'start'}
    />
  )
}

export function SearchBox({
  value,
  update,
  label,
  placeholder = label,
  ref,
}: {
  value: string
  update: (q: string) => void
  label: string
  placeholder?: string
  ref?: Ref<HTMLInputElement>
}) {
  return (
    <div className="search-field">
      <Icon name="Search" size={16} />
      <Field
        hideLabel
        label={label}
        ref={ref}
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => update(e.target.value)}
      />
    </div>
  )
}
export function Empty({ children, reset }: { children: string; reset?: () => void }) {
  return (
    <EmptyState
      icon={<Icon name="Search" size={22} />}
      title={children}
      action={
        reset && (
          <Button size="sm" onClick={reset}>
            清除筛选
          </Button>
        )
      }
    />
  )
}
