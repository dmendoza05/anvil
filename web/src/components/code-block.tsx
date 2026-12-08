import { useState } from "react";
import { IconCheck, IconCopy } from "@tabler/icons-react";

/** A dark terminal-style block with a copy button. Lines starting with # are comments. */
export function CodeBlock({ code, title }: { code: string; title?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const commands = code
      .split("\n")
      .map((line) => line.replace(/\s+#.*$/, ""))
      .filter((line) => line.trim() && !line.trim().startsWith("#"))
      .join("\n");
    await navigator.clipboard.writeText(commands);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="overflow-hidden rounded-xl bg-[#0d1f2a] text-left shadow-lg ring-1 ring-black/10 dark:ring-white/10">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          {title && <span className="ms-2 text-xs text-white/50">{title}</span>}
        </div>
        <button
          type="button"
          onClick={copy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-white/60 transition-colors hover:bg-white/10 hover:text-white"
        >
          {copied ? <IconCheck className="size-3.5" /> : <IconCopy className="size-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-sm leading-relaxed">
        <code>
          {code.split("\n").map((line, i) => {
            const at = line.indexOf("#");
            const command = at === -1 ? line : line.slice(0, at);
            const comment = at === -1 ? "" : line.slice(at);
            return (
              <div key={i}>
                {command && <span className="text-white/90">{command}</span>}
                {comment && <span className="text-lime/70">{comment}</span>}
                {!line && " "}
              </div>
            );
          })}
        </code>
      </pre>
    </div>
  );
}
