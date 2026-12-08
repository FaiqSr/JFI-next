export const ACCESS_COOKIE_NAME = "jfi_access_token";
export const REFRESH_COOKIE_NAME = "jfi_refresh_token";

const ACCESS_MAX_AGE_SECONDS = 15 * 60;
const REFRESH_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export function parseCookieHeader(cookieHeader: string | null): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const key = part.slice(0, separator).trim();
    const rawValue = part.slice(separator + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawValue);
    } catch {
      result[key] = rawValue;
    }
  }
  return result;
}

export function getCookieValue(req: Request, name: string): string | null {
  const cookies = parseCookieHeader(req.headers.get("cookie"));
  const value = cookies[name];
  return value && value.length > 0 ? value : null;
}

function isHttpsRequest(req: Request): boolean {
  const forwardedProto = req.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    return forwardedProto.split(",")[0].trim().toLowerCase() === "https";
  }
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return false;
  }
}

function serializeCookie(
  name: string,
  value: string,
  options: { maxAge: number; secure: boolean },
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${options.maxAge}`,
  ];
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}

export function attachAuthCookies(
  res: Response,
  req: Request,
  tokens: { accessToken: string; refreshToken?: string },
): Response {
  const secure = isHttpsRequest(req);
  res.headers.append(
    "set-cookie",
    serializeCookie(ACCESS_COOKIE_NAME, tokens.accessToken, {
      maxAge: ACCESS_MAX_AGE_SECONDS,
      secure,
    }),
  );
  if (tokens.refreshToken) {
    res.headers.append(
      "set-cookie",
      serializeCookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
        maxAge: REFRESH_MAX_AGE_SECONDS,
        secure,
      }),
    );
  }
  return res;
}

export function clearAuthCookies(res: Response, req: Request): Response {
  const secure = isHttpsRequest(req);
  res.headers.append(
    "set-cookie",
    serializeCookie(ACCESS_COOKIE_NAME, "", { maxAge: 0, secure }),
  );
  res.headers.append(
    "set-cookie",
    serializeCookie(REFRESH_COOKIE_NAME, "", { maxAge: 0, secure }),
  );
  return res;
}
