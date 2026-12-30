/**
 * Builds the web version into dist/.
 *
 * With EXPO_PUBLIC_TEST_BACKEND=1 it builds the test version: made-up data inside the
 * visitor's browser, no login needed, no connection to the live database. A production
 * build with that flag on stops here.
 */
const { execFileSync } = require("child_process");
const testBackend = require("./test-backend");

const isTest = process.env.EXPO_PUBLIC_TEST_BACKEND === "1";
const isProduction = process.env.VERCEL_ENV === "production";

if (isTest && isProduction) {
  console.error("The test version must never be built for the live site. Remove EXPO_PUBLIC_TEST_BACKEND.");
  process.exit(1);
}

const env = { ...process.env };
if (isTest) {
  testBackend.add();
  // Never a real address, so the test version cannot reach a real database even by mistake.
  env.EXPO_PUBLIC_SUPABASE_URL = "https://test-backend.invalid";
  env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "test";
} else {
  testBackend.remove();
}

execFileSync("node", ["scripts/generate-covers.js"], { stdio: "inherit" });
execFileSync("npx", ["expo", "export", "-p", "web", "--clear"], { stdio: "inherit", env });
