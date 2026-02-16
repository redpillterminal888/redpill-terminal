import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildFedTreasuryMonthlyComposite } from "./index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

try {
  const result = buildFedTreasuryMonthlyComposite({
    storageBaseDir: path.resolve(__dirname, "../../storage/data"),
    outputDir: path.resolve(__dirname, "../data")
  });

  console.log(`Composite snapshot stored: ${result.storedSnapshot.revision_id}`);
  console.log(`Composite payload written to: ${result.outputPath}`);
} catch (error) {
  console.error("Composite build failed:", error.message);
  process.exit(1);
}
