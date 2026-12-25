import rows from './deployments.json'

// The samples include null at different positions. Type the shape independently
// so that updating the proposed name does not join two incompatible JSON cases.
type Settings = Readonly<{ name: string; weight: number | null; fallback: boolean | null }>
export type Change = Readonly<{
  id: string
  project: string
  original: Settings
  proposed: Settings
  logs: string[]
}>

export const records: readonly Change[] = rows
// No network, persistence, or real write operations.
export async function sendForReview(id: string, name: string): Promise<Change> {
  window.dispatchEvent(new CustomEvent('fixture:submit', { detail: { id, name } }))
  const current = records.find((r) => r.id === id)
  if (!current || !name.trim()) throw new Error('请填写发布名称')
  await new Promise((resolve) => setTimeout(resolve, 430))
  return { ...current, proposed: { ...current.proposed, name: name.trim() } }
}
