// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
const cspManifestCache = new WeakMap();

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

// Contact: POST /api/_site/contact stores a visitor's message in D1 and
// answers JSON. Rate-limited per visitor by counting this visitor's recent
// messages, so one address cannot flood the owner's inbox. A GET here falls
// through to the assets layer and serves the built 404 page — a backend
// address a visitor opens shows a page, never raw JSON or an error.
export async function handleContact(request, env) {
  if (request.method !== "POST") return null;
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Send the message as JSON." }, { status: 400 });
  }
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ ok: false, error: "Add a valid email address so a reply can reach you." }, { status: 400 });
  }
  if (message.length < 2) {
    return Response.json({ ok: false, error: "Write the message first." }, { status: 400 });
  }
  if (message.length > 10000 || email.length > 320) {
    return Response.json({ ok: false, error: "That message is too long. Shorten it and send again." }, { status: 400 });
  }
  try {
    const recent = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM contact_messages WHERE ip_hash = ? AND created_at > ?"
    )
      .bind(ip, Date.now() - 10 * 60 * 1000)
      .first();
    if ((recent?.n ?? 0) >= 3) {
      return Response.json({ ok: false, error: "too_many" }, { status: 429 });
    }
    await env.DB.prepare(
      "INSERT INTO contact_messages (email, message, ip_hash, created_at) VALUES (?, ?, ?, ?)"
    )
      .bind(email.slice(0, 320), message.slice(0, 10000), ip, Date.now())
      .run();
    return Response.json({ ok: true });
  } catch (error) {
    console.error(`contact-store-failed: ${error?.message ?? error}`);
    return Response.json({ ok: false, error: "The message could not be stored. Please try again." }, { status: 500 });
  }
}

// Events: POST /api/_site/events stores the site's own measurement events in
// D1 (shipsite_events). One row per event the page reports through the site's
// helper (lib/site-analytics.ts): the event's id, name, path, its short props
// and the moment it happened. Nothing about the visitor's photo, the score or
// anything the visitor typed is stored: the props are short codes only.
//
// The route answers 2xx for an event it stores and 4xx for one it refuses
// (a malformed body, an unknown event name, a payment event a browser may not
// write). It never answers 404: the measurement kit posts here on every page,
// and a missing route would silently drop every event.
//
// Rate limiting: a visitor's own visits are few, so a burst of posts from one
// address is a fault or an abuse and is refused rather than stored.
export async function handleEvents(request, env) {
  if (request.method !== "POST") return null;
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "bad_request" }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return Response.json({ ok: false, error: "bad_request" }, { status: 400 });
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const path = typeof body.path === "string" ? body.path.trim() : "";
  // The event names the plan defines: a lower-case word with underscores.
  if (!/^[a-z][a-z0-9_]{1,39}$/.test(name)) {
    return Response.json({ ok: false, error: "bad_name" }, { status: 400 });
  }
  // Money events are written by the Worker itself when a purchase happens, not
  // by a page: a browser may not post them.
  if (["purchase", "refund", "checkout_started", "checkout_completed"].includes(name)) {
    return Response.json({ ok: false, error: "reserved_name" }, { status: 400 });
  }
  if (!path || path.length > 512 || !path.startsWith("/")) {
    return Response.json({ ok: false, error: "bad_path" }, { status: 400 });
  }
  // Props are a short object of codes and numbers, never free text.
  const rawProps = body.props && typeof body.props === "object" && !Array.isArray(body.props) ? body.props : {};
  const props = {};
  for (const [key, value] of Object.entries(rawProps).slice(0, 20)) {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(key)) continue;
    if (typeof value === "number" && Number.isFinite(value)) props[key] = value;
    else if (typeof value === "boolean") props[key] = value;
    else if (typeof value === "string" && value.length <= 64) props[key] = value;
  }
  const sid = typeof body.sid === "string" && body.sid.length <= 64 ? body.sid : null;
  // The moment the event happened: the page's own stamp, else the server's.
  const occurredAt = typeof body.occurred_at === "string" && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z?$/.test(body.occurred_at)
    ? body.occurred_at
    : new Date().toISOString();
  const id = `evt_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
  try {
    // A burst from one visitor in a minute is a fault or an abuse, not a visit.
    const visitor = request.headers.get("CF-Connecting-IP") ?? "unknown";
    const recent = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM shipsite_events WHERE visitor = ? AND occurred_at > ?"
    )
      .bind(visitor, new Date(Date.now() - 60 * 1000).toISOString())
      .first();
    if ((recent?.n ?? 0) > 60) {
      return Response.json({ ok: false, error: "too_many" }, { status: 429 });
    }
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid, visitor) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
      .bind(id, name, path, JSON.stringify(props), occurredAt, sid, visitor)
      .run();
    // The record keeps 90 days: enough to read a season of weekly counts,
    // short enough that it never grows into the visitor's record.
    env.DB.prepare("DELETE FROM shipsite_events WHERE occurred_at < ?")
      .bind(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString())
      .run()
      .catch(() => {});
    return Response.json({ ok: true, id });
  } catch (error) {
    console.error(`events-store-failed: ${error?.message ?? error}`);
    return Response.json({ ok: false, error: "store_failed" }, { status: 500 });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/_site/contact") {
      const contact = await handleContact(request, env);
      if (contact) return contact;
    }
    if (url.pathname === "/api/_site/events") {
      const events = await handleEvents(request, env);
      if (events) return events;
    }
    const secureUrl = httpsRedirectFor(request.url);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600" } });
    const response = await env.ASSETS.fetch(request);
    const headers = new Headers(response.headers);
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const status = permanentRedirectStatus(response.status);
    return new Response(response.body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
  },
};
