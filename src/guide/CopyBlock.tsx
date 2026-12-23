import { Icon } from '@douglas-agent/kijun'
import { CopyAction } from './library/Parts'
import { SyntaxCode } from './SyntaxCode'

export function CopyBlock({
  code,
  lang = 'TSX',
  label = lang,
}: {
  code: string
  lang?: string
  label?: string
}) {
  return (
    <div className="g-copy-code sb-unstyled">
      <header>
        <span>{label}</span>
        <CopyAction value={code} icon={<Icon name="Copy" size={16} />} />
      </header>
      <pre>
        <SyntaxCode code={code} language={lang} />
      </pre>
    </div>
  )
}
