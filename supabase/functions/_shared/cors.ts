export const corsHeaders = {
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const masterTorPreviewHostname =
  /^mastertor-(?:git-[a-z0-9]+(?:-[a-z0-9]+)*|[a-z0-9]{8,32})-eden-shmuel\.vercel\.app$/;

export const isMasterTorVercelPreviewOrigin = (origin: string) => {
  try {
    const url = new URL(origin);

    if (
      url.protocol !== "https:" ||
      url.username !== "" ||
      url.password !== "" ||
      url.port !== "" ||
      url.pathname !== "/" ||
      url.search !== "" ||
      url.hash !== "" ||
      url.origin !== origin
    ) {
      return false;
    }

    return masterTorPreviewHostname.test(url.hostname);
  } catch {
    return false;
  }
};

export const resolveAllowedOrigin = (
  requestOrigin: string | null,
  configuredOriginsValue: string,
) => {
  if (!requestOrigin) return null;

  const configuredOrigins = configuredOriginsValue
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return configuredOrigins.includes(requestOrigin) ||
      isMasterTorVercelPreviewOrigin(requestOrigin)
    ? requestOrigin
    : null;
};

export const corsPreflightResponse = (allowedOrigin: string | null) =>
  new Response(null, {
    status: allowedOrigin ? 204 : 403,
    headers: {
      ...corsHeaders,
      "Access-Control-Allow-Origin": allowedOrigin ?? "null",
    },
  });
