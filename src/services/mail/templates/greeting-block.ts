import { escapeHtml } from "../escape-html";
import { EMAIL_FONT } from "./email-theme";

export function greetingBlock(firstName: string): string {
  const hello = firstName ? `Olá ${escapeHtml(firstName)}!` : "Olá!";
  return `<p style="margin:28px 0 8px;font-family:${EMAIL_FONT};font-size:22px;font-weight:700;color:#111111;">${hello}</p>`;
}
