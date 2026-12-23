import { agents, isAwaiting, type Audit, type Route, type Task, type Scope } from '../data'
import { approvalFor, asOf, provider, visible, type DB } from '../product/domain'
import { type Page, routes as initialRoutes, requiresAction } from '../data'
import { observation } from '../product/history'
import { type Kit } from '../product/common'

// Keep the established home views. Read current items from the active workspace,
// including pending changes and new runs.
export function current(db: DB, scope: Scope) {
  const recent = asOf(db)
  const age = (when: number) => Math.max(0, Math.floor((recent - when) / 60000))
  const subset = visible(scope)
  const tasks: Task[] = db.runs.filter(subset).map((r) => {
    const ticket = approvalFor(db, r)
    return { ...r, age: age(r.updated), approval: ticket?.state === 'pending' ? ticket.operation : undefined }
  })
  const routes: Route[] = db.active
    .filter(subset)
    .map((r) => ({ ...r, age: age(r.changedAt), provider: provider(r.agent) }))
  const events: Audit[] = db.events.filter(subset).map((e) => ({
    id: e.id,
    target: e.subject,
    title: e.title,
    project: e.project,
    who: e.who,
    result: e.effect,
    reviewState:
      e.effect === '待审核' && db.changes.some((c) => c.id === e.ref && c.state === 'pending')
        ? '待审核'
        : undefined,
    when: e.time,
    age: age(e.time),
    diff: (e.diff || '').replace(/主集群权重\s+/g, 'traffic: '),
    kind: e.category === 'route' || e.category === 'change' ? 'route' : 'task',
  }))
  return { tasks, routes, events }
}
export function homeProps(kit: Kit, create: () => void): HomeProps {
  const { page, scope, db, go, params, update } = kit
  const admin = page === 'admin'
  const requested = Number(params.get('range'))
  const range = [1, 2].includes(requested) ? requested : 0
  // The project selector can set a scope and navigate in a single gesture.
  let chosen = scope
  const from = { from: admin ? 'admin' : 'home', range: params.get('range') }
  return {
    ...current(db, scope),
    anchor: db.anchor,
    admin,
    project: scope,
    range,
    waiting: admin
      ? db.changes
          .filter(visible(scope))
          .filter((c) => c.state === 'pending')
          .map((c) => ({
            id: c.id,
            project: c.project,
            route: c.after.id,
            author: c.author,
            reason: c.reason,
            open: () => go('changes', c.id),
          }))
      : [],
    changeRange: (range) => update({ range }),
    changeProject: (project) => {
      chosen = project
      queueMicrotask(() => {
        if (chosen !== scope) go(page, undefined, undefined, chosen)
      })
    },
    openTask: (t, intent) => {
      const ticket = db.runs.find((r) => r.id === t.id)?.ticket
      if (intent !== 'detail' && isAwaiting(t) && ticket) go('approvals', ticket)
      else go('run', t.id, from)
    },
    openRoute: (r) => go('route', r.id, from),
    editRoute: kit.write ? (r) => go('edit', r.id, from) : undefined,
    auditRoute: (r) => go('audit', undefined, { q: r.id, object: 'route' }, r.project),
    openEvent: (e) => go('event', e.id),
    go: (p, q) => {
      const to = chosen
      chosen = scope
      const agent = agents.findIndex((a) => q === a.name)
      const model = agents.findIndex((a) => q === a.model)
      go(
        p,
        undefined,
        p === 'usage'
          ? { range, ...(params.get('group') === 'agent' ? { group: 'agent' } : {}) }
          : p === 'tasks' && agent >= 0
            ? { agent }
            : p === 'routes' && model >= 0
              ? { model }
              : { q },
        to,
      )
    },
    create,
    singleKeys: kit.singleKeys,
    createDisabled: kit.write ? undefined : '观察者仅可查看。可通过账户菜单切换为所有者或管理员。',
  }
}
export type HomeProps = {
  anchor: number
  admin: boolean
  project: Scope
  changeProject: (project: Scope) => void
  range: number
  changeRange: (index: number) => void
  tasks: Task[]
  routes: Route[]
  events: Audit[]
  openRoute: (route: Route) => void
  openTask: (task: Task, intent?: 'detail') => void
  editRoute?: (route: Route) => void
  auditRoute?: (route: Route) => void
  openEvent: (event: Audit) => void
  go: (page: Page, term?: string) => void
  create: () => void
  createDisabled?: string
  waiting?: { id: string; project: string; route: string; author: string; reason: string; open: () => void }[]
  singleKeys: boolean
}

export type Item = Task | Route
export const isRoute = (r: Item): r is Route => 'traffic' in r
export const attention = (row: Item) =>
  isRoute(row)
    ? ['degraded', 'pending'].includes(row.status)
    : isAwaiting(row) ||
      requiresAction(row) ||
      ['failed', 'budget_exceeded', 'waiting_input'].includes(row.status)
// For an inactive/new route we don't infer observations from the configured traffic weight.
export function recordedRoute(current: Route) {
  if (current.status === 'sampling') return undefined
  return initialRoutes.find(
    (v) => v.id === current.id && v.project === current.project && v.agent === current.agent && !!v.latency,
  )
}
export function delayAt(current: Route, ago: number) {
  if (!ago) return current.latency
  // The historical snapshot is immutable. A local decision only changes the latest point.
  const route = recordedRoute(current)
  return route ? observation(route, ago) || 0 : 0
}
