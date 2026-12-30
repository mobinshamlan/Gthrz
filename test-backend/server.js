/**
 * Test backend: Postgres running inside the page, behind the same HTTP calls the app
 * already makes to Supabase. It runs the project's real schema, migrations and access
 * rules, so what a guest can and cannot read here is what the database really allows.
 *
 * Nothing leaves the browser. It is copied into the web build only when
 * EXPO_PUBLIC_TEST_BACKEND=1, and scripts/build-web.js refuses that for the live site.
 */
import { seed } from "./seed.js";

const CODE = "123456"; // SKIPPED-STEP: real SMS login codes, needs: an SMS provider on the live project

const quote = (name) => `"${String(name).replace(/"/g, '""')}"`;
const json = (body, status = 200, headers = {}) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

const b64 = (text) =>
  btoa(unescape(encodeURIComponent(text))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (text) => decodeURIComponent(escape(atob(text.replace(/-/g, "+").replace(/_/g, "/"))));

function readClaims(header) {
  const token = (header || "").replace(/^Bearer\s+/i, "");
  const part = token.split(".")[1];
  if (!part) return { role: "anon" };
  try {
    return JSON.parse(unb64(part));
  } catch {
    return { role: "anon" };
  }
}

function makeSession(user) {
  const expiresIn = 60 * 60 * 24 * 365;
  const expiresAt = Math.floor(Date.now() / 1000) + expiresIn;
  const claims = { sub: user.id, role: "authenticated", aud: "authenticated", phone: user.phone, exp: expiresAt };
  return {
    access_token: `${b64('{"alg":"none","typ":"JWT"}')}.${b64(JSON.stringify(claims))}.test`,
    token_type: "bearer",
    expires_in: expiresIn,
    expires_at: expiresAt,
    refresh_token: user.id,
    user: publicUser(user),
  };
}

const publicUser = (user) => ({
  id: user.id,
  aud: "authenticated",
  role: "authenticated",
  phone: user.phone,
  app_metadata: { provider: "phone" },
  user_metadata: {},
  created_at: user.created_at,
});

/** `?col=eq.x&other=in.(a,b)` -> SQL condition with bound values. */
function buildWhere(params, values) {
  const reserved = new Set(["select", "order", "limit", "offset", "columns", "on_conflict"]);
  const parts = [];
  for (const [column, raw] of params) {
    if (reserved.has(column)) continue;
    const match = /^(not\.)?(eq|neq|gt|gte|lt|lte|is|in)\.(.*)$/s.exec(raw);
    if (!match) throw new Error(`Test backend cannot read the filter ${column}=${raw}`);
    const [, not, op, value] = match;
    let sql;
    if (op === "is") {
      sql = `${quote(column)} IS ${{ null: "NULL", true: "TRUE", false: "FALSE" }[value]}`;
    } else if (op === "in") {
      const items = (value.slice(1, -1).match(/"(?:[^"\\]|\\.)*"|[^,]+/g) || []).map((item) =>
        item.startsWith('"') ? item.slice(1, -1).replace(/\\(.)/g, "$1") : item,
      );
      sql = items.length
        ? `${quote(column)} IN (${items.map((item) => `$${values.push(item)}`).join(", ")})`
        : "FALSE";
    } else {
      const operator = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" }[op];
      sql = `${quote(column)} ${operator} $${values.push(value)}`;
    }
    parts.push(not ? `NOT (${sql})` : sql);
  }
  return parts.length ? ` WHERE ${parts.join(" AND ")}` : "";
}

function buildColumns(params) {
  const select = params.get("select") || "*";
  return select === "*" ? "*" : select.split(",").map((c) => quote(c.trim())).join(", ");
}

function buildOrder(params) {
  const order = params.get("order");
  if (!order) return "";
  return ` ORDER BY ${order
    .split(",")
    .map((item) => {
      const [column, direction] = item.split(".");
      return `${quote(column)} ${direction === "desc" ? "DESC" : "ASC"}`;
    })
    .join(", ")}`;
}

const SAMPLE_PLAN = {
  // SKIPPED-STEP: AI event planner, needs: an OpenAI key on the live project (this is a fixed sample)
  title: { value: "Rooftop Birthday", confidence: "high", explanation: "Short and easy to share." },
  details: {
    value: "Dinner first, then music on the roof. Come hungry.",
    confidence: "medium",
    explanation: "Sets the order of the night.",
  },
  eventType: { value: "birthday", confidence: "high", explanation: "You described a birthday." },
  visibility: { value: "private", confidence: "high", explanation: "Friends only." },
  approvalRequired: { value: true, confidence: "medium", explanation: "You keep control of the list." },
  capacityValue: { value: 25, confidence: "medium", explanation: "Fits a rooftop." },
  dressCode: { value: "Smart casual", confidence: "medium", explanation: "Works for dinner and dancing." },
  audience: { value: null, confidence: "low", explanation: "" },
  bringItems: { value: ["Speaker", "Ice", "Dessert"], confidence: "high", explanation: "Easy to split." },
};

/** `db` is a PGlite instance; `sql` is the text of stubs, schema and migrations, in order. */
export async function createServer(db, sql) {
  const ready = await db.query("SELECT to_regclass('public.events') IS NOT NULL AS ok");
  if (!ready.rows[0].ok) {
    await db.exec(sql);
    await seed(db);
  }

  /** Runs as the caller, exactly like the real API: their role, their claims, their rules. */
  const asCaller = (claims, run) =>
    db.transaction(async (tx) => {
      await tx.query("SELECT set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      await tx.exec(`SET LOCAL ROLE ${claims.role === "authenticated" ? "authenticated" : "anon"}`);
      return run(tx);
    });

  async function handleRest(path, url, method, headers, body, claims) {
    const params = url.searchParams;
    const wantsOne = (headers.get("accept") || "").includes("vnd.pgrst.object");
    const prefer = headers.get("prefer") || "";

    if (path.startsWith("rpc/")) {
      const name = path.slice(4);
      const args = body || {};
      const values = [];
      const list = Object.keys(args).map((key) => {
        const value = args[key];
        return `${quote(key)} => $${values.push(value !== null && typeof value === "object" ? JSON.stringify(value) : value)}`;
      });
      const result = await asCaller(claims, async (tx) => {
        const info = await tx.query("SELECT bool_or(proretset) AS many FROM pg_catalog.pg_proc WHERE proname = $1", [name]);
        const rows = await tx.query(`SELECT to_jsonb(t) AS row FROM public.${quote(name)}(${list.join(", ")}) t`, values);
        const items = rows.rows.map((r) => r.row);
        return info.rows[0].many ? items : (items[0] ?? null);
      });
      return finish(result, wantsOne, 200);
    }

    const table = `public.${quote(path)}`;
    const columns = buildColumns(params);

    if (method === "GET" || method === "HEAD") {
      const values = [];
      const where = buildWhere(params, values);
      if (method === "HEAD" || prefer.includes("count=exact")) {
        const counted = await asCaller(claims, (tx) =>
          tx.query(`SELECT count(*)::int AS n FROM (SELECT ${columns} FROM ${table}${where}) q`, values),
        );
        if (method === "HEAD") {
          return new Response(null, { status: 200, headers: { "content-range": `0-0/${counted.rows[0].n}` } });
        }
      }
      const limit = params.get("limit") ? ` LIMIT ${Number(params.get("limit"))}` : "";
      const rows = await asCaller(claims, (tx) =>
        tx.query(
          `SELECT coalesce(json_agg(q), '[]') AS rows FROM (SELECT ${columns} FROM ${table}${where}${buildOrder(params)}${limit}) q`,
          values,
        ),
      );
      return finish(rows.rows[0].rows, wantsOne, 200);
    }

    const returning = prefer.includes("return=representation");
    const values = [];
    let statement;

    if (method === "POST") {
      const records = await withStoredFiles(Array.isArray(body) ? body : [body]);
      const keys = [...new Set(records.flatMap((record) => Object.keys(record)))];
      const names = keys.map(quote).join(", ");
      statement = `INSERT INTO ${table} (${names}) SELECT ${names} FROM jsonb_populate_recordset(NULL::${table}, $${values.push(JSON.stringify(records))}::jsonb)`;
      if (prefer.includes("resolution=merge-duplicates")) {
        const target = (params.get("on_conflict") || "id").split(",").map(quote).join(", ");
        statement += ` ON CONFLICT (${target}) DO UPDATE SET ${keys.map((k) => `${quote(k)} = EXCLUDED.${quote(k)}`).join(", ")}`;
      }
    } else if (method === "PATCH") {
      const [record] = await withStoredFiles([body]);
      const keys = Object.keys(record);
      const row = `$${values.push(JSON.stringify(record))}::jsonb`;
      const where = buildWhere(params, values);
      statement = `UPDATE ${table} SET ${keys
        .map((k) => `${quote(k)} = (jsonb_populate_record(NULL::${table}, ${row})).${quote(k)}`)
        .join(", ")}${where}`;
    } else {
      statement = `DELETE FROM ${table}${buildWhere(params, values)}`;
    }

    const rows = await asCaller(claims, async (tx) => {
      if (!returning) {
        await tx.query(statement, values);
        return null;
      }
      const result = await tx.query(
        `WITH q AS (${statement} RETURNING ${columns}) SELECT coalesce(json_agg(q), '[]') AS rows FROM q`,
        values,
      );
      return result.rows[0].rows;
    });
    const status = method === "POST" ? 201 : returning ? 200 : 204;
    return returning ? finish(rows, wantsOne, status) : new Response(null, { status });
  }

  function finish(rows, wantsOne, status) {
    if (!wantsOne) return json(rows, status);
    if (Array.isArray(rows)) {
      if (rows.length !== 1) {
        return json(
          {
            code: "PGRST116",
            details: `The result contains ${rows.length} rows`,
            hint: null,
            message: "Cannot coerce the result to a single JSON object",
          },
          406,
        );
      }
      return json(rows[0], status);
    }
    return json(rows, status);
  }

  /** Uploaded pictures live in the test database, so saved links to them become the picture itself. */
  async function withStoredFiles(records) {
    const marker = "/storage/v1/object/public/";
    const out = [];
    for (const record of records) {
      const copy = { ...record };
      for (const key of ["avatar_url", "cover_url"]) {
        const at = typeof copy[key] === "string" ? copy[key].indexOf(marker) : -1;
        if (at < 0) continue;
        const [bucket, ...rest] = copy[key].slice(at + marker.length).split("?")[0].split("/");
        const found = await db.query("SELECT data_url FROM storage.objects WHERE bucket_id = $1 AND name = $2", [
          bucket,
          decodeURIComponent(rest.join("/")),
        ]);
        if (found.rows[0]) copy[key] = found.rows[0].data_url;
      }
      out.push(copy);
    }
    return out;
  }

  async function handleAuth(path, url, method, body, claims) {
    if (path === "otp") return json({ message_id: null });
    if (path === "verify") {
      if (body.token !== CODE) {
        return json({ code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" }, 403);
      }
      const phone = String(body.phone || "").replace(/\D/g, "");
      const user = await db.query(
        "INSERT INTO auth.users (phone) VALUES ($1) ON CONFLICT (phone) DO UPDATE SET phone = EXCLUDED.phone RETURNING *",
        [phone],
      );
      return json(makeSession(user.rows[0]));
    }
    if (path === "logout") return new Response(null, { status: 204 });
    const id = path === "token" ? body?.refresh_token : claims.sub;
    const user = id ? await db.query("SELECT * FROM auth.users WHERE id = $1", [id]) : { rows: [] };
    if (!user.rows[0]) return json({ code: 401, error_code: "session_not_found", msg: "Session not found" }, 401);
    return json(path === "token" ? makeSession(user.rows[0]) : publicUser(user.rows[0]));
  }

  async function handleStorage(path, method, request) {
    const [, bucket, ...rest] = path.split("/"); // object/<bucket>/<file>
    const name = decodeURIComponent(rest.join("/"));
    let blob = await request.blob();
    if ((request.headers.get("content-type") || "").includes("multipart/form-data")) {
      const form = await new Response(blob, { headers: { "content-type": request.headers.get("content-type") } }).formData();
      blob = [...form.values()].find((value) => typeof value !== "string");
    }
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    const type = blob.type && blob.type.startsWith("image/") ? blob.type : "image/jpeg";
    await db.query(
      "INSERT INTO storage.objects (bucket_id, name, data_url) VALUES ($1, $2, $3) ON CONFLICT (bucket_id, name) DO UPDATE SET data_url = EXCLUDED.data_url",
      [bucket, name, `data:${type};base64,${btoa(binary)}`],
    );
    return json({ Key: `${bucket}/${name}`, Id: crypto.randomUUID() });
  }

  return async function handle(input, init) {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const method = request.method;
    const claims = readClaims(request.headers.get("authorization"));
    const [, area, , ...rest] = url.pathname.split("/"); // /rest/v1/<path>
    const path = rest.join("/");
    try {
      if (area === "storage") return await handleStorage(path, method, request);
      const text = method === "GET" || method === "HEAD" ? "" : await request.text();
      const body = text ? JSON.parse(text) : null;
      if (area === "rest") return await handleRest(path, url, method, request.headers, body, claims);
      if (area === "auth") return await handleAuth(path, url, method, body, claims);
      if (area === "functions") {
        if (path === "smart-planner") {
          await new Promise((resolve) => setTimeout(resolve, 900));
          return json({ success: true, plan: SAMPLE_PLAN });
        }
        // SKIPPED-STEP: phone notifications, needs: the notification function live and the phone app
        return json({ ok: true, sent: 0 });
      }
      return json({ message: "Not found" }, 404);
    } catch (error) {
      const code = error?.code ?? "XX000";
      const status = code === "42501" ? (claims.role === "authenticated" ? 403 : 401) : code === "23505" ? 409 : 400;
      return json({ code, message: error?.message ?? "Unknown error", details: error?.detail ?? null, hint: error?.hint ?? null }, status);
    }
  };
}

const DB_NAME = "gthrz-test";

let running = null;

/** Browser entry. Data stays in this browser between visits; `reset` starts again. */
export function start() {
  running ??= boot();
  return running;
}

async function boot() {
  const base = new URL(".", import.meta.url);
  const [{ PGlite }, sql, version] = await Promise.all([
    import("./pglite/index.js"),
    fetch(new URL("setup.sql", base)).then((r) => r.text()),
    fetch(new URL("version.txt", base)).then((r) => r.text()),
  ]);
  const name = `${DB_NAME}-${version.trim()}`;
  let db;
  try {
    db = await PGlite.create(`idb://${name}`, { relaxedDurability: true });
  } catch {
    db = await PGlite.create(); // private browsing without storage: keep it in memory
  }
  return { fetch: await createServer(db, sql) };
}

export async function reset() {
  const all = (await indexedDB.databases?.()) ?? [];
  await Promise.all(
    all
      .filter((item) => item.name?.includes(DB_NAME))
      .map(
        (item) =>
          new Promise((resolve) => {
            const request = indexedDB.deleteDatabase(item.name);
            request.onsuccess = request.onerror = request.onblocked = () => resolve();
          }),
      ),
  );
}
