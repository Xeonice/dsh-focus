import { Article } from './design/Article'
import { topicFor } from './design/model'
import { Scenes } from './Scenes'
import { Examples, type Runtime } from './Examples'
import { Handbook } from './Handbook'
import { Gallery } from './library/Gallery'
import { Colors, Layout, Typography, Tokens } from './Foundations'
import { useGuide, useLinks } from './data'

export function Content({ route, part, runtime }: { route: string; part?: string; runtime?: Runtime }) {
  const [key, id = ''] = route.split('/')
  const { copy, mode, url } = useGuide()
  const { visit } = useLinks()
  switch (key) {
    case 'design':
      return (
        <Article
          key={id}
          topic={topicFor(id)}
          mode={mode}
          section={part}
          url={url ? (to) => url(to, mode, to.startsWith('pages/')) : undefined}
          copy={copy}
        />
      )
    case 'components':
    case 'patterns':
      if (key === 'components' && (!id || id === 'coverage'))
        return (
          <article className="fc-home" data-reference={route}>
            <Gallery
              initial={id || 'overview'}
              onView={(next) => visit(next === 'coverage' ? '#/components/coverage' : '#/components')}
            />
          </article>
        )
      return <Examples key={id} id={id} part={part} runtime={runtime} />
    case 'docs':
      return <Handbook key={id} id={id} section={part} />
    case 'pages':
      return <Scenes id={id} />
    case 'colors':
      return <Colors />
    case 'typography':
      return <Typography />
    case 'layout':
      return <Layout />
    case 'tokens':
      return <Tokens selected={part} />
    default:
      return <Article topic={topicFor('introduce')} mode={mode} copy={copy} />
  }
}
