/**
 * Test version only: Postgres running inside the browser, seeded with made-up people and
 * events, so the whole app can be tried with no login and no real data.
 *
 * The live app cannot reach this. The flag is baked in at build time, scripts/build-web.js
 * stops a production build that has it on, and the backend files are not in a normal build.
 */
export const TEST_BACKEND = process.env.EXPO_PUBLIC_TEST_BACKEND === "1";

type TestServer = { fetch: typeof fetch };
type TestServerModule = { start: () => Promise<TestServer>; reset: () => Promise<void> };

let server: Promise<TestServer> | null = null;

/** The backend is served as plain files next to the app, so the bundler never sees it. */
function loadModule(): Promise<TestServerModule> {
  const importFile = new Function("path", "return import(path)") as (path: string) => Promise<TestServerModule>;
  return importFile("/test-backend/server.js");
}

export const testBackendFetch: typeof fetch = async (input, init) => {
  server ??= loadModule().then((module) => module.start());
  return (await server).fetch(input, init);
};

/** Throws away everything done in this browser and goes back to the sample data. */
export async function resetTestBackend(): Promise<void> {
  await (await loadModule()).reset();
}
