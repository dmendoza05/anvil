import { useState } from "react";
import { CodeBlock } from "./code-block";
import { INSTALL_COMMANDS } from "../lib";

type Platform = keyof typeof INSTALL_COMMANDS;

const PLATFORMS: [Platform, string, string][] = [
  ["unix", "macOS / Linux", "terminal"],
  ["windows", "Windows", "PowerShell"],
];

/** The visitor's own platform, so the right command shows first. */
function detectPlatform(): Platform {
  return typeof navigator !== "undefined" && /windows/i.test(navigator.userAgent) ? "windows" : "unix";
}

/** The one-line install command, with a switch between macOS/Linux and Windows. */
export function InstallCommand() {
  const [platform, setPlatform] = useState<Platform>(detectPlatform);
  const shell = PLATFORMS.find(([id]) => id === platform)![2];
  return (
    <div className="flex flex-col items-center gap-4">
      <div role="group" aria-label="Operating system" className="inline-flex rounded-full bg-wash p-1 ring-1 ring-line">
        {PLATFORMS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={platform === id}
            onClick={() => setPlatform(id)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              platform === id ? "bg-surface text-ink shadow-sm ring-1 ring-line" : "text-muted hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="w-full">
        <CodeBlock title={shell} code={INSTALL_COMMANDS[platform]} />
      </div>
    </div>
  );
}
