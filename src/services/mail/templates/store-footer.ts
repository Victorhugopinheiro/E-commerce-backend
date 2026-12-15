import { EMAIL_FONT } from "./email-theme";

export function storeFooter(): string {
  return `<tr><td align="center" style="padding:28px 16px;background:#f6f4f0;font-family:${EMAIL_FONT};color:#555555;">
<p style="margin:0 0 10px;font-size:14px;font-weight:700;color:#222222;">Carverna do Nerd</p>
<p style="margin:0 0 6px;font-size:13px;">comercial@berserk.com.br</p>
<p style="margin:0;font-size:13px;">(11) 94151-7446</p>
</td></tr>`;
}
