import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { regionHtml } from "./build/region-html";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const regionId = process.env.VITE_REGION ?? env.VITE_REGION;

  return {
    server: {
      host: "::",
      port: 8080,
    },
    plugins: [react(), regionHtml(regionId), mode === "development" && componentTagger()].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
