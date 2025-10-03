import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

const proxyTarget = process.env.VITE_PROXY_TARGET || "http://127.0.0.1:5004";

export default defineConfig({
  server: {
    host: "127.0.0.1",
    port: 8084,
    proxy: {
      "/api": {
        target: proxyTarget,
        changeOrigin: true,
        secure: false,
      },
    },
  },
  plugins: [react()],
});

