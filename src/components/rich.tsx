/** Texte simple mis en forme : « ## titre », « - liste », le reste en paragraphes. Les liens https sont cliquables. */
export function Rich({ text }: { text: string }) {
  const blocks: { kind: "h" | "ul" | "p"; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim(), last = blocks[blocks.length - 1];
    if (!line) { blocks.push({ kind: "p", lines: [] }); continue; }
    if (line.startsWith("## ")) blocks.push({ kind: "h", lines: [line.slice(3)] });
    else if (/^[-•] /.test(line)) { if (last?.kind === "ul") last.lines.push(line.slice(2)); else blocks.push({ kind: "ul", lines: [line.slice(2)] }); }
    else if (last?.kind === "p") last.lines.push(line);
    else blocks.push({ kind: "p", lines: [line] });
  }
  return (
    <div className="space-y-3 leading-relaxed">
      {blocks.filter((b) => b.lines.length).map((b, i) => b.kind === "h" ? <h3 key={i} className="pt-2 font-semibold text-accent-ink">{b.lines[0]}</h3>
        : b.kind === "ul" ? <ul key={i} className="list-disc space-y-1 pl-5">{b.lines.map((l, n) => <li key={n}><Links text={l} /></li>)}</ul>
        : <p key={i} className="whitespace-pre-line"><Links text={b.lines.join("\n")} /></p>)}
    </div>
  );
}
export function Links({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s<>"]+)/g).map((part, i) => (i % 2 ? <a key={i} className="link break-all" href={part} target="_blank" rel="noreferrer">{part}</a> : part));
}
