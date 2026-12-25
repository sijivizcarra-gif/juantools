// Copies the files the "Extract Text (OCR)" tool needs into /public/ocr so the browser loads them
// from the same origin (no outside servers, works offline-first and on Vercel).
//   worker.min.js          -> the OCR worker script
//   core/*-lstm.wasm.js    -> the OCR engine (the browser picks the fastest one it supports)
//   lang/*.traineddata.gz  -> English and Filipino language data
// Runs automatically before `dev` and `build` (see "predev" / "prebuild" in package.json).
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const out = `${root}public/ocr`;

const sources = {
  worker: `${root}node_modules/tesseract.js/dist/worker.min.js`,
  coreDir: `${root}node_modules/tesseract.js-core`,
  lang: {
    eng: `${root}node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz`,
    fil: `${root}node_modules/@tesseract.js-data/fil/4.0.0_best_int/fil.traineddata.gz`,
  },
};

const missing = [
  sources.worker,
  sources.coreDir,
  ...Object.values(sources.lang),
].filter((p) => !existsSync(p));
if (missing.length > 0) {
  console.error(
    "OCR files are missing. Run `npm install` first.\nNot found:\n  " + missing.join("\n  ")
  );
  process.exit(1);
}

mkdirSync(`${out}/core`, { recursive: true });
mkdirSync(`${out}/lang`, { recursive: true });

cpSync(sources.worker, `${out}/worker.min.js`);

// The tool only uses the "LSTM" engine, so only those four-in-one builds are needed.
for (const name of readdirSync(sources.coreDir)) {
  if (name.endsWith("-lstm.wasm.js")) {
    cpSync(`${sources.coreDir}/${name}`, `${out}/core/${name}`);
  }
}

for (const [code, file] of Object.entries(sources.lang)) {
  cpSync(file, `${out}/lang/${code}.traineddata.gz`);
}

console.log("OCR assets copied to public/ocr");
