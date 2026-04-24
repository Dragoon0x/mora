import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    target: "es2022",
    sourcemap: true,
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks: {
          xyflow: ["@xyflow/react"],
          radix: [
            "@radix-ui/react-dialog",
            "@radix-ui/react-dropdown-menu",
            "@radix-ui/react-popover",
            "@radix-ui/react-tooltip",
          ],
          "provider-openai": ["openai"],
          "provider-anthropic": ["@anthropic-ai/sdk"],
          "provider-google": ["@google/genai"],
          "provider-fal": ["@fal-ai/client"],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
