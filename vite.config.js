import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base:'/dfie',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/node_modules/recharts/") || /\/node_modules\/d3-[^/]+\//.test(id)) {
            return "charts";
          }
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) {
            return "react-vendor";
          }
          if (id.includes("/node_modules/lucide-react/")) return "icons";
        },
      },
    },
  },
});
