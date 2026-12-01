/** "data:image/webp;base64,AAAA" -> the raw bytes. */
export function decodeDataUrl(dataUrl: string): Uint8Array<ArrayBuffer> {
  const comma = dataUrl.indexOf(",");
  const header = dataUrl.slice(0, comma);
  const payload = dataUrl.slice(comma + 1);
  const buffer = header.endsWith(";base64")
    ? Buffer.from(payload, "base64")
    : Buffer.from(decodeURIComponent(payload), "utf8");
  return new Uint8Array(buffer);
}

/**
 * A stored image as a response. Content never changes for an id, so it is
 * cached for a year. The CSP sandbox stops an SVG opened directly in a tab
 * from running scripts on this origin.
 */
export function imageResponse(dataUrl: string, mimeType: string): Response {
  const bytes = decodeDataUrl(dataUrl);
  return new Response(bytes, {
    headers: {
      "Content-Type": mimeType,
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}
