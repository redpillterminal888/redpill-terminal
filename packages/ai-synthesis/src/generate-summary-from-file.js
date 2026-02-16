import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateDescriptiveSummary } from "./index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const inputFilePath = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(__dirname, "../../normalization/data/composite-fed-ust-monthly.json");

try {
  const seriesPayload = JSON.parse(fs.readFileSync(inputFilePath, "utf-8"));
  const summary = generateDescriptiveSummary({ seriesPayload, maxSentences: 3 });
  console.log(summary.join(" "));
} catch (error) {
  console.error("Summary generation failed:", error.message);
  process.exit(1);
}
