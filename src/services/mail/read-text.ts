export function clipText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

export function httpsUrl(value: unknown): string | undefined {
  const url = clipText(value, 2000);
  if (!url.startsWith("https://") || /[\s"'<>]/.test(url)) return undefined;
  return url;
}
