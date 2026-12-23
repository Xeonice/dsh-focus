import book from './book.json'

export interface Reference {
  to: string
  label: string
}
export interface Block {
  id: string
  title: string
  body: string
  figure?: string
  table?: string[][]
  compare?: string[]
  links?: Reference[]
  downloads?: { file: string; label: string }[]
}
export interface Topic {
  id: string
  title: string
  group: string
  lead: string
  cover?: boolean
  sections: Block[]
  related: Reference[]
}
export const topics: Topic[] = book
export const topicFor = (id: string) => topics.find((topic) => topic.id === id) ?? topics[0]
export const topicPath = (topic: Topic) => 'design/' + topic.id
export const sectionPath = (topic: Topic, section: Block) => topicPath(topic) + '/' + section.id
