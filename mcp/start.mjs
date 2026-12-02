// Starts the Anvil MCP server (mcp/server.ts). Plain JavaScript so Node can run
// it directly; it loads tsx from this project, so it works from any directory.
import { register } from "tsx/esm/api";

register();
await import("./server.ts");
