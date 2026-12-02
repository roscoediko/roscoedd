// Renders the chapters' light Markdown: paragraphs, **bold**, *italic*, and "> " asides.

const inline = (s: string) =>
  s.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((part, j) =>
    part.startsWith("**") ? <strong key={j}>{part.slice(2, -2)}</strong>
    : part.startsWith("*") && part.endsWith("*") && part.length > 2 ? <em key={j}>{part.slice(1, -1)}</em>
    : part,
  );

export function Text({ text, inlineOnly }: { text: string; inlineOnly?: boolean }) {
  if (inlineOnly) return <>{inline(text.replace(/^>\s*/, ""))}</>;
  return (
    <>
      {text.split(/\n+/).filter((p) => p.trim()).map((p, i) => {
        const aside = p.startsWith(">");
        const body = p.replace(/^>\s*/, "").replace(/^[-*]\s+/, "• ");
        return <p key={i} className={aside ? "aside" : undefined}>{inline(body)}</p>;
      })}
    </>
  );
}
