import fs from "node:fs";
import path from "node:path";

/**
 * V1 Storage Interface (explicit, minimal)
 *
 * writeSeriesSnapshot(snapshot)
 * - Stores a full, immutable snapshot of a canonical series.
 * - Each snapshot represents a revision event (no overwrites).
 *
 * getLatestSeries(canonicalSeriesId)
 * - Returns the most recent snapshot for a series.
 *
 * getSeriesHistory(canonicalSeriesId)
 * - Returns all snapshots for a series in ascending revision order.
 */

const ensureDir = (dirPath) => {
  fs.mkdirSync(dirPath, { recursive: true });
};

const readJson = (filePath) => {
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw);
};

const writeJson = (filePath, payload) => {
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2));
};

const sortByRevisionNumber = (a, b) => a.revision_number - b.revision_number;

/**
 * Create a simple JSON-backed storage client.
 * Assumption: local filesystem is acceptable for V1 testing only.
 */
export const createJsonStorage = ({ baseDir }) => {
  const dataDir = path.resolve(baseDir);
  ensureDir(dataDir);

  const getSeriesDir = (canonicalSeriesId) =>
    path.join(dataDir, canonicalSeriesId.replace(/[^a-zA-Z0-9._-]/g, "_"));

  const getIndexPath = (canonicalSeriesId) =>
    path.join(getSeriesDir(canonicalSeriesId), "index.json");

  const loadIndex = (canonicalSeriesId) => {
    const indexPath = getIndexPath(canonicalSeriesId);
    if (!fs.existsSync(indexPath)) {
      return { canonical_series_id: canonicalSeriesId, revisions: [] };
    }
    return readJson(indexPath);
  };

  const saveIndex = (canonicalSeriesId, index) => {
    const indexPath = getIndexPath(canonicalSeriesId);
    writeJson(indexPath, index);
  };

  /**
   * Store a new immutable snapshot of a series.
   *
   * Required fields in snapshot:
   * - canonical_series_id
   * - revision_id
   * - revision_number (monotonic, >= 1)
   * - series_payload (the canonical series JSON)
   *
   * Assumption: callers ensure revision_number increments; storage enforces no overwrite.
   */
  const writeSeriesSnapshot = (snapshot) => {
    const {
      canonical_series_id: canonicalSeriesId,
      revision_id: revisionId,
      revision_number: revisionNumber,
      series_payload: seriesPayload
    } = snapshot;

    if (!canonicalSeriesId || !revisionId || !revisionNumber || !seriesPayload) {
      throw new Error("Snapshot must include canonical_series_id, revision_id, revision_number, series_payload.");
    }

    const seriesDir = getSeriesDir(canonicalSeriesId);
    ensureDir(seriesDir);

    const index = loadIndex(canonicalSeriesId);
    const exists = index.revisions.some((rev) => rev.revision_id === revisionId);
    if (exists) {
      throw new Error(`Revision ${revisionId} already exists for ${canonicalSeriesId}.`);
    }

    const snapshotPath = path.join(seriesDir, `${revisionId}.json`);
    const snapshotPayload = {
      canonical_series_id: canonicalSeriesId,
      revision_id: revisionId,
      revision_number: revisionNumber,
      stored_at: new Date().toISOString(),
      series_payload: seriesPayload
    };

    writeJson(snapshotPath, snapshotPayload);

    index.revisions.push({
      revision_id: revisionId,
      revision_number: revisionNumber,
      stored_at: snapshotPayload.stored_at,
      snapshot_path: snapshotPath
    });

    index.revisions.sort(sortByRevisionNumber);
    saveIndex(canonicalSeriesId, index);

    return snapshotPayload;
  };

  const getSeriesHistory = (canonicalSeriesId) => {
    const index = loadIndex(canonicalSeriesId);
    return index.revisions
      .sort(sortByRevisionNumber)
      .map((rev) => readJson(rev.snapshot_path));
  };

  const getLatestSeries = (canonicalSeriesId) => {
    const history = getSeriesHistory(canonicalSeriesId);
    if (history.length === 0) {
      return null;
    }
    return history[history.length - 1];
  };

  return {
    writeSeriesSnapshot,
    getLatestSeries,
    getSeriesHistory
  };
};

export const storageModuleInfo = {
  name: "storage",
  responsibility: "Time-series storage abstraction and revision versioning.",
  status: "json-backed"
};
