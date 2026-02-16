import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeUsTreasuryDebtToMonthlyTrillions } from "./index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

try {
  const result = normalizeUsTreasuryDebtToMonthlyTrillions({
    storageBaseDir: path.resolve(__dirname, "../../storage/data"),
    outputDir: path.resolve(__dirname, "../data")
  });

  console.log(`Normalized snapshot stored: ${result.storedSnapshot.revision_id}`);
  console.log(`Normalized payload written to: ${result.outputPath}`);
} catch (error) {
  console.error("Normalization failed:", error.message);
  process.exit(1);
}
