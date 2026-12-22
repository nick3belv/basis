import { useMemo } from 'react';
import katex from 'katex';

export function MathText({
  tex,
  block = false,
  className = '',
}: {
  tex: string;
  block?: boolean;
  className?: string;
}) {
  const html = useMemo(
    () =>
      katex.renderToString(tex, {
        displayMode: block,
        throwOnError: false,
        trust: false,
        output: 'htmlAndMathml',
      }),
    [tex, block],
  );
  return <span className={`math ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}
