import { createApiServer } from "../src/server.js";

const createTestServer = async (storage) => {
  const server = createApiServer({ storage });

  await new Promise((resolve) => {
    server.listen(0, resolve);
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
      })
  };
};

describe("Read-only series API", () => {
  test("latest returns expected revision for a valid series", async () => {
    const storage = {
      getLatestSeries: () => ({
        canonical_series_id: "FED.WALCL.TOTAL_ASSETS",
        revision_id: "rev-0002",
        revision_number: 2,
        stored_at: "2024-02-06T00:00:00Z",
        series_payload: { canonical_series_id: "FED.WALCL.TOTAL_ASSETS", observations: [] }
      }),
      getSeriesHistory: () => []
    };

    const server = await createTestServer(storage);
    const response = await fetch(`${server.baseUrl}/series/FED.WALCL.TOTAL_ASSETS/latest`);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.latest_snapshot.revision_id).toBe("rev-0002");

    await server.close();
  });

  test("latest returns 404 for non-existent series", async () => {
    const storage = {
      getLatestSeries: () => null,
      getSeriesHistory: () => []
    };

    const server = await createTestServer(storage);
    const response = await fetch(`${server.baseUrl}/series/UNKNOWN.SERIES/latest`);
    const payload = await response.json();

    expect(response.status).toBe(404);
    expect(payload.error_message).toMatch("No snapshots found");

    await server.close();
  });

  test("history returns full revision array sorted by revision_number", async () => {
    const history = [
      { revision_id: "rev-0001", revision_number: 1 },
      { revision_id: "rev-0002", revision_number: 2 }
    ];

    const storage = {
      getLatestSeries: () => history[1],
      getSeriesHistory: () => history
    };

    const server = await createTestServer(storage);
    const response = await fetch(`${server.baseUrl}/series/FED.WALCL.TOTAL_ASSETS/history`);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.snapshots).toHaveLength(2);
    expect(payload.snapshots[0].revision_number).toBe(1);
    expect(payload.snapshots[1].revision_number).toBe(2);

    await server.close();
  });

  test("summary applies time_window and returns sentences with trace", async () => {
    const storage = {
      getLatestSeries: () => ({
        series_payload: {
          canonical_series_id: "COMPOSITE.TEST.MONTHLY",
          frequency: "monthly",
          observations: [
            { date: "2024-01-01", values: [{ canonical_series_id: "A", value: 1 }] },
            { date: "2024-02-01", values: [{ canonical_series_id: "A", value: 2 }] },
            { date: "2024-03-01", values: [{ canonical_series_id: "A", value: 3 }] }
          ]
        }
      }),
      getSeriesHistory: () => []
    };

    const server = await createTestServer(storage);
    const response = await fetch(
      `${server.baseUrl}/series/COMPOSITE.TEST.MONTHLY/summary?time_window=2`
    );

    expect(response.status).toBe(400);

    const validResponse = await fetch(
      `${server.baseUrl}/series/COMPOSITE.TEST.MONTHLY/summary?time_window=24`
    );
    const payload = await validResponse.json();

    expect(validResponse.status).toBe(200);
    expect(payload.canonical_series_id).toBe("COMPOSITE.TEST.MONTHLY");
    expect(payload.time_window).toBe("24");
    expect(Array.isArray(payload.sentences)).toBe(true);
    expect(payload.trace.observation_count).toBe(3);
    expect(payload.trace.start_date).toBe("2024-01-01");
    expect(payload.trace.end_date).toBe("2024-03-01");

    await server.close();
  });

  test("summary returns empty sentences when fewer than two observations", async () => {
    const storage = {
      getLatestSeries: () => ({
        series_payload: {
          canonical_series_id: "COMPOSITE.TEST.MONTHLY",
          frequency: "monthly",
          observations: [{ date: "2024-01-01", values: [] }]
        }
      }),
      getSeriesHistory: () => []
    };

    const server = await createTestServer(storage);
    const response = await fetch(`${server.baseUrl}/series/COMPOSITE.TEST.MONTHLY/summary`);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.sentences).toEqual([]);
    expect(payload.trace.observation_count).toBe(1);

    await server.close();
  });

  test("export.csv returns filtered rows and attachment headers", async () => {
    const storage = {
      getLatestSeries: () => ({
        series_payload: {
          canonical_series_id: "COMPOSITE.TEST.MONTHLY",
          source_series_references: [
            { canonical_series_id: "A" },
            { canonical_series_id: "B" }
          ],
          observations: [
            {
              date: "2024-01-01",
              values: [
                { canonical_series_id: "A", value: 1 },
                { canonical_series_id: "B", value: 11 }
              ]
            },
            {
              date: "2024-02-01",
              values: [
                { canonical_series_id: "A", value: 2 },
                { canonical_series_id: "B", value: 22 }
              ]
            }
          ]
        }
      }),
      getSeriesHistory: () => []
    };

    const server = await createTestServer(storage);
    const response = await fetch(
      `${server.baseUrl}/series/COMPOSITE.TEST.MONTHLY/export.csv?time_window=12`
    );
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/csv");
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(body).toContain("date,A,B");
    expect(body).toContain("2024-01-01,1,11");

    await server.close();
  });

  test("export.json returns canonical payload with filtered observations", async () => {
    const storage = {
      getLatestSeries: () => ({
        series_payload: {
          canonical_series_id: "RAW.TEST",
          observations: [
            { date: "2024-01-01", value: 10 },
            { date: "2024-02-01", value: 20 },
            { date: "2024-03-01", value: 30 }
          ]
        }
      }),
      getSeriesHistory: () => []
    };

    const server = await createTestServer(storage);
    const response = await fetch(`${server.baseUrl}/series/RAW.TEST/export.json?time_window=2`);

    expect(response.status).toBe(400);

    const validResponse = await fetch(
      `${server.baseUrl}/series/RAW.TEST/export.json?time_window=24`
    );
    const payload = await validResponse.json();

    expect(validResponse.status).toBe(200);
    expect(validResponse.headers.get("content-type")).toContain("application/json");
    expect(validResponse.headers.get("content-disposition")).toContain("attachment");
    expect(payload.canonical_series_id).toBe("RAW.TEST");
    expect(payload.observations).toHaveLength(3);

    await server.close();
  });

});
