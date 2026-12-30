import { build } from "esbuild"; import fs from "fs";
await build({ entryPoints: ["src/main.js"], bundle: true, minify: true, charset: "ascii", target: "chrome80", supported: { destructuring: true }, format: "iife", loader: { ".css": "text" }, outfile: "dist/room-glow.js", legalComments: "none",
  plugins: [{ name: "css", setup(b) { b.onLoad({ filter: /\.css$/ }, async (a) => { let t = fs.readFileSync(a.path, "utf8"); if (a.path.endsWith("style.css")) t = t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n+/g, "\n").replace(/\s*([{};,>])\s*/g, "$1").replace(/;}/g, "}"); return { contents: t, loader: "text" }; }); } }],
  banner: { js: "/* Room Glow 2: a living panel for one room. Typeface: M PLUS Rounded 1c, SIL Open Font License 1.1. */" } });
console.log("built", (fs.statSync("dist/room-glow.js").size / 1024).toFixed(1) + " KB");
