import { useMemo } from 'react'
import { syntaxParts } from './syntax'

export function SyntaxCode({ code, language }: { code: string; language: string }) {
  const content = useMemo(
    () =>
      syntaxParts(code, language).map(({ text, tone }, i) =>
        tone ? (
          <span key={i} data-syntax={tone}>
            {text}
          </span>
        ) : (
          text
        ),
      ),
    [code, language],
  )
  return (
    <code className="g-syntax" data-language={language.toLowerCase()}>
      {content}
    </code>
  )
}
