export function canonicalizeSourceUrl(
  value: string | undefined,
): string | undefined {
  const sourceUrl = value?.trim();

  if (!sourceUrl) {
    return undefined;
  }

  try {
    const url = new URL(sourceUrl);
    const searchParams = new URLSearchParams();

    url.protocol = url.protocol.toLowerCase();
    url.hostname = url.hostname.toLowerCase();
    url.hash = "";

    if (url.pathname.length > 1) {
      url.pathname = url.pathname.replace(/\/+$/, "");
    }

    Array.from(url.searchParams.entries())
      .filter(([key]) => !isTrackingSearchParam(key))
      .sort(([left], [right]) => left.localeCompare(right))
      .forEach(([key, currentValue]) => {
        searchParams.append(key, currentValue);
      });

    url.search = searchParams.toString();

    return url.toString();
  } catch {
    return sourceUrl;
  }
}

function isTrackingSearchParam(key: string): boolean {
  const normalizedKey = key.toLowerCase();

  return (
    normalizedKey.startsWith("utm_") ||
    normalizedKey === "fbclid" ||
    normalizedKey === "gclid"
  );
}
