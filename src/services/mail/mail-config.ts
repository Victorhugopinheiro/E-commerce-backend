export type MailConfig = {
  apiKey: string;
  from: string;
};

function envValue(name: "RESEND_API_KEY" | "MAIL_FROM"): string | null {
  const value = process.env[name]?.trim() ?? "";
  if (!value || /[\r\n]/.test(value)) return null;
  return value;
}

export function readMailConfig(): MailConfig | null {
  const apiKey = envValue("RESEND_API_KEY");
  const from = envValue("MAIL_FROM");
  if (!apiKey || !from) return null;
  return { apiKey, from };
}
