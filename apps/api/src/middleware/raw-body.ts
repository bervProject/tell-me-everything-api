/**
 * `verify` callback for `json()`. The LINE SDK middleware signs `req.rawBody`;
 * without it the already-parsed JSON body leaves nothing to hash and genuine
 * webhooks fail signature validation.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function captureLineRawBody(req: any, _res: any, buf: Buffer) {
  if ((req.originalUrl || req.url || "").startsWith("/line-bot")) {
    req.rawBody = buf;
  }
}
