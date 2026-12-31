/**
 * Test version only: Postgres running inside the browser, seeded with made-up people and
 * events, so the whole app can be tried with no login and no real data.
 *
 * The live app cannot reach this. The flag is baked in at build time, scripts/build-web.js
 * stops a production build that has it on, and the backend files are not in a normal build.
 * A finished test build can still be moved to the live address by hand, so it also refuses to
 * open anywhere but a local, branch preview or public demo address.
 */
export const TEST_BACKEND = process.env.EXPO_PUBLIC_TEST_BACKEND === "1";

const TEST_HOST = /^(localhost|127\.0\.0\.1|gthrz-demo\.vercel\.app|gthrz-git-(?!main-)[a-z0-9-]+\.vercel\.app)$/;

if (TEST_BACKEND && typeof window !== "undefined" && window.location && !TEST_HOST.test(window.location.hostname)) {
  throw new Error("This is the test version. It only opens on a test address.");
}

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
