import {
  corsPreflightResponse,
  isMasterTorVercelPreviewOrigin,
  resolveAllowedOrigin,
} from "./cors.ts";

const productionOrigin = "https://mastertor-ten.vercel.app";
const previousPreviewOrigin =
  "https://mastertor-git-codex-reduce-hero-title-size-eden-shmuel.vercel.app";
const currentPreviewOrigin =
  "https://mastertor-git-codex-manager-add-staff-eden-shmuel.vercel.app";
const immutablePreviewOrigin =
  "https://mastertor-o5sqrpvug-eden-shmuel.vercel.app";
const futurePreviewOrigin =
  "https://mastertor-git-future-review-eden-shmuel.vercel.app";
const configuredOrigins = `${productionOrigin},${previousPreviewOrigin}`;

const assertEquals = <T>(actual: T, expected: T, message: string) => {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${expected}, received ${actual}`);
  }
};

const preflight = (origin: string, configured = configuredOrigins) => {
  const allowedOrigin = resolveAllowedOrigin(origin, configured);
  return corsPreflightResponse(allowedOrigin);
};

Deno.test("configured Production and previous Preview origins remain allowed", () => {
  for (const origin of [productionOrigin, previousPreviewOrigin]) {
    const response = preflight(origin);
    assertEquals(response.status, 204, `${origin} should be allowed`);
    assertEquals(
      response.headers.get("Access-Control-Allow-Origin"),
      origin,
      `${origin} should be echoed exactly`,
    );
  }
});

Deno.test("current, immutable, and future MasterTor Preview origins are allowed", () => {
  for (
    const origin of [
      currentPreviewOrigin,
      immutablePreviewOrigin,
      futurePreviewOrigin,
    ]
  ) {
    assertEquals(
      isMasterTorVercelPreviewOrigin(origin),
      true,
      `${origin} should match the MasterTor Preview policy`,
    );
    assertEquals(
      preflight(origin, "").status,
      204,
      `${origin} should pass preflight without a configured entry`,
    );
  }
});

Deno.test("spoofed, unrelated, and malformed origins are rejected", () => {
  const rejectedOrigins = [
    "https://mastertor-git-review-other-team.vercel.app",
    "https://other-project-git-review-eden-shmuel.vercel.app",
    "https://mastertor-admin-git-review-eden-shmuel.vercel.app",
    "https://mastertor-git-review-eden-shmuel.vercel.app.attacker.example",
    "https://mastertor-o5sqrpvug-other-team.vercel.app",
    "https://other-project-o5sqrpvug-eden-shmuel.vercel.app",
    "https://mastertor-o5sqrpvug-eden-shmuel.vercel.app.attacker.example",
    "http://mastertor-git-review-eden-shmuel.vercel.app",
    "https://mastertor-git-review-eden-shmuel.vercel.app/path",
    "https://mastertor-git-review-eden-shmuel.vercel.app?query=1",
    "https://mastertor-git-review-eden-shmuel.vercel.app#fragment",
    "https://user@mastertor-git-review-eden-shmuel.vercel.app",
    "https://mastertor-git-review-eden-shmuel.vercel.app:444",
  ];

  for (const origin of rejectedOrigins) {
    const response = preflight(origin, "");
    assertEquals(response.status, 403, `${origin} should be rejected`);
    assertEquals(
      response.headers.get("Access-Control-Allow-Origin"),
      "null",
      `${origin} should not receive an allowed origin header`,
    );
  }
});

Deno.test("wildcard configuration never enables an arbitrary origin", () => {
  const response = preflight("https://unrelated-project.vercel.app", "*");
  assertEquals(
    response.status,
    403,
    "wildcard must not allow arbitrary origins",
  );
  assertEquals(
    response.headers.get("Access-Control-Allow-Origin") === "*",
    false,
    "Access-Control-Allow-Origin must never be wildcard",
  );
});
