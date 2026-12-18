import { escapeHtml } from "../escape-html";
import { EMAIL_FONT } from "./email-theme";
import { storeFooter } from "./store-footer";

export function renderPasswordResetEmail(
  resetUrl: string,
  expiresInMinutes: number
): string {
  const safeUrl = escapeHtml(resetUrl);

  return `<!DOCTYPE html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#ffffff;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td align="center" style="padding:32px 16px 24px;">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;">
<tr><td align="center" style="font-family:${EMAIL_FONT};font-size:18px;font-weight:700;letter-spacing:0.4px;color:#111111;">Carverna do Nerd</td></tr>
<tr><td>
<p style="margin:24px 0 12px;font-family:${EMAIL_FONT};font-size:16px;line-height:1.5;color:#222222;">Redefinição de senha</p>
<p style="margin:0 0 18px;font-family:${EMAIL_FONT};font-size:14px;line-height:1.5;color:#666666;">Recebemos um pedido para redefinir a senha da sua conta. O link expira em ${expiresInMinutes} minutos. Se você não fez esse pedido, ignore este e-mail.</p>
<p style="margin:0 0 18px;"><a href="${safeUrl}" style="font-family:${EMAIL_FONT};font-size:14px;color:#111111;">Redefinir senha</a></p>
<p style="margin:0 0 18px;font-family:${EMAIL_FONT};font-size:12px;line-height:1.5;color:#888888;word-break:break-all;">${safeUrl}</p>
</td></tr>
</table>
</td></tr>
${storeFooter()}
</table>
</body>
</html>`;
}
