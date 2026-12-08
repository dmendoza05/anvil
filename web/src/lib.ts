/** Anvil's source code. */
export const GITHUB_URL = "https://github.com/dmendoza05/Anvil";

/** The one-line installers: install.sh and install.ps1 at the root of the repo. */
export const INSTALL_COMMANDS = {
  unix: "curl -fsSL https://raw.githubusercontent.com/dmendoza05/Anvil/main/install.sh | bash",
  windows: "irm https://raw.githubusercontent.com/dmendoza05/Anvil/main/install.ps1 | iex",
} as const;
