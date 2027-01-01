import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// The build is one HTML file with all code and styles inside (D-4, D-5).
export default defineConfig({
  plugins: [viteSingleFile()],
});
