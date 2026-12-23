import { useState } from 'react'
import { projects, type Project } from '../data'
import { useWorkspace } from './common'

// Only demonstration data. Keys isolate the acting identity, scope, form kind,
// baseline version and the project actually selected inside a cross-project form.
const prefix = 'dsh.focus.form.'
const memory = new Map<string, string>()
const readLocal = (key: string) => {
  try {
    return memory.get(key) ?? sessionStorage.getItem(key)
  } catch {
    return memory.get(key)
  }
}
function saveLocal(key: string, value?: string) {
  if (value === undefined) memory.delete(key)
  else memory.set(key, value)
  try {
    if (value === undefined) sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, value)
  } catch {}
}
export function clearDrafts(drafts?: Map<string, string>) {
  if (drafts) {
    drafts.clear()
    return
  }
  memory.clear()
  try {
    for (const k of Object.keys(sessionStorage)) if (k.startsWith(prefix)) sessionStorage.removeItem(k)
  } catch {}
}
export function useDraft<T extends object>(
  name: string,
  initialProject: Project,
  seed: (project: Project) => T,
  prepare?: (draft: T) => T,
) {
  const { db, scope, write, drafts } = useWorkspace()
  const read = (key: string) => (drafts ? drafts.get(key) : readLocal(key))
  function save(key: string, value?: string) {
    if (!drafts) return saveLocal(key, value)
    if (value === undefined) drafts.delete(key)
    else drafts.set(key, value)
  }
  const key = [prefix + '2', db.actor, scope, name].join(':')
  const selection = key + ':selected'
  function restore(project: Project) {
    const stored = write && typeof window !== 'undefined' && read(key + ':' + project)
    if (stored) {
      try {
        const raw = JSON.parse(stored) as T
        const value = prepare ? prepare(raw) : raw
        return { project, value, saved: true, adjusted: value !== raw }
      } catch {}
    }
    return { project, value: seed(project), saved: false }
  }
  const [form, setForm] = useState(() => {
    const active = write && scope === 'all' && typeof window !== 'undefined' ? read(selection) : null
    const project = projects.find((p) => p === active)
    return restore(project ?? initialProject)
  })
  function selectProject(project: Project) {
    if (!write || scope !== 'all' || !projects.includes(project) || project === form.project) return
    save(selection, project)
    setForm(restore(project))
  }
  function edit(fields: Partial<T>) {
    if (!write) return
    const value = { ...form.value, ...fields }
    setForm({ project: form.project, value, saved: true })
    save(key + ':' + form.project, JSON.stringify(value))
  }
  function clear() {
    save(selection)
    save(key + ':' + form.project)
    setForm({ project: form.project, value: seed(form.project), saved: false })
  }
  return { value: form.value, saved: form.saved, adjusted: form.adjusted, edit, clear, selectProject }
}
