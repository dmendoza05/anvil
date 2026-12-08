import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

// Relative base: the built site works from any folder (GitHub Pages, a sub-path, a file server).
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  // The hero shader (the shaders library) is large, but loads lazily after the page.
  build: { chunkSizeWarningLimit: 1700 },
});
