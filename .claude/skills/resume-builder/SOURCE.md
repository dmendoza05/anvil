# Source

Vendored unchanged from https://github.com/dabydat/resume-builder-skill
(commit bf6355f, "Initial release"), `skill/` folder. MIT License: see LICENSE.

To update: copy the repo's `skill/` folder over this one and update the commit above.

## How Anvil uses it

Anvil's MCP prompts (`/mcp__anvil__tailor_resume`, `/mcp__anvil__improve_resume`)
tell Claude Code to follow this skill's writing and tailoring rules, and to run the
`check_resume` tool before saving. Anvil stores resumes as structured data through its
MCP tools, so Step 4-5 of SKILL.md (making .docx/.pdf files with LibreOffice) don't apply
inside Anvil.
