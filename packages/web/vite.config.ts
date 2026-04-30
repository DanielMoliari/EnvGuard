import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: parseInt(process.env["VITE_PORT"] ?? "65201", 10),
    proxy: {
      "/api": {
        target: `http://localhost:${process.env["PORT"] ?? "64840"}`,
        changeOrigin: true,
      },
    },
  },
});
