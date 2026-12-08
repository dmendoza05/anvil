import { execFileSync } from "node:child_process"

/**
 * Which Anvil this is, for feedback reports: the git commit it runs from, or
 * null when it isn't a git checkout (a downloaded copy, say). Read once.
 */
export const APP_VERSION: string | null = (() => {
  try {
    return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: process.cwd(), timeout: 2000, stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim() || null
  } catch {
    return null
  }
})()
