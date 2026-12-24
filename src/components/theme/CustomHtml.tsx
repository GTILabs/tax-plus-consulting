/** "HTML & CSS sendiri": cleaned on save (src/modules/theme/doc.ts); the CSS is nested so it stays inside this widget. */
export function CustomHtml({ id, html, css, ...mark }: { id: string; html: string; css: string; "data-b"?: string; style?: React.CSSProperties }) {
  return (
    <div className={`tb-${id}`} {...mark}>
      {css && <style dangerouslySetInnerHTML={{ __html: `.tb-${id}{${css}}` }} />}
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}
