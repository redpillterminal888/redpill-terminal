import path from "node:path";
import { fileURLToPath } from "node:url";
import { createJsonStorage } from "../../../packages/storage/src/index.js";
import { createApiServer } from "./server.js";

const PORT = process.env.PORT || 4000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_STORAGE_DIR = path.resolve(__dirname, "../../../packages/storage/data");

const storage = createJsonStorage({
  baseDir: process.env.STORAGE_DIR || DEFAULT_STORAGE_DIR
});

const server = createApiServer({ storage });

server.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
