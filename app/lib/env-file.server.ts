/**
 * Reads and writes the .env file in the Anvil folder, where the Settings page
 * keeps API keys for the AI services (OPENAI_API_KEY, OPENROUTER_API_KEY…). The file is gitignored, so keys never end up
 * in the repo. Writes keep every other line (comments, other variables) as is.
 */
import fs from "node:fs"
import path from "node:path"
import { parseEnv } from "node:util"

export function envFilePath(): string {
  return path.join(process.cwd(), ".env")
}

export function readEnvFile(): Record<string, string | undefined> {
  try {
    return parseEnv(fs.readFileSync(envFilePath(), "utf8"))
  } catch {
    return {}
  }
}

/** Values Anvil writes: one line, no quotes or spaces, so they need no escaping. */
export function isSafeEnvValue(value: string): boolean {
  return value.length > 0 && value.length <= 500 && /^[\x21-\x7e]+$/.test(value) && !/["'`#\\$]/.test(value)
}

/**
 * Sets (a string) or removes (null) variables in .env. Each name's existing line
 * is replaced in place; a new one is appended. Only the owner can read the file.
 */
export function writeEnvFile(changes: Record<string, string | null>) {
  for (const [name, value] of Object.entries(changes)) {
    if (!/^[A-Z][A-Z0-9_]*$/.test(name)) throw new Error(`Invalid variable name: ${name}`)
    if (value !== null && !isSafeEnvValue(value)) throw new Error(`Invalid value for ${name}`)
  }

  const file = envFilePath()
  let text = ""
  try {
    text = fs.readFileSync(file, "utf8")
  } catch {
    // No .env yet: it's created below.
  }

  const written = new Set<string>()
  const lines = text === "" ? [] : text.replace(/\r?\n$/, "").split(/\r?\n/)
  const out: string[] = []
  for (const line of lines) {
    const name = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/)?.[1]
    if (name && name in changes) {
      // A name set on several lines keeps only the first, with the new value.
      const value = changes[name]
      if (value !== null && !written.has(name)) out.push(`${name}=${value}`)
      written.add(name)
      continue
    }
    out.push(line)
  }
  for (const [name, value] of Object.entries(changes)) {
    if (value !== null && !written.has(name)) out.push(`${name}=${value}`)
  }

  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, out.length > 0 ? `${out.join("\n")}\n` : "", { mode: 0o600 })
  fs.renameSync(tmp, file)
}
