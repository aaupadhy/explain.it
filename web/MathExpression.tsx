import { useMemo } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

export default function MathExpression({ tex }: { tex: string }) {
  const html = useMemo(
    () =>
      katex.renderToString(tex, {
        displayMode: true,
        throwOnError: false,
        strict: 'error',
        trust: false,
        maxSize: 8,
        maxExpand: 120,
      }),
    [tex],
  )
  return <div className="formula" dangerouslySetInnerHTML={{ __html: html }} />
}
