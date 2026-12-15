import { escapeHtml } from "../escape-html";
import { OrderEmailView } from "../order-email-view";
import { EMAIL_FONT } from "./email-theme";
import { greetingBlock } from "./greeting-block";
import { itemsCard } from "./items-card";
import { pixCard } from "./pix-card";
import { storeFooter } from "./store-footer";
import { totalsCard } from "./totals-card";

export function renderOrderEmail(
  view: OrderEmailView,
  message: string
): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#ffffff;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td align="center" style="padding:32px 16px 24px;">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;">
<tr><td align="center" style="font-family:${EMAIL_FONT};font-size:18px;font-weight:700;letter-spacing:0.4px;color:#111111;">Carverna do Nerd</td></tr>
<tr><td>
${greetingBlock(view.firstName)}
<p style="margin:0 0 18px;font-family:${EMAIL_FONT};font-size:14px;line-height:1.5;color:#666666;">${escapeHtml(message)}</p>
${pixCard(view.pix)}
${itemsCard(view.items)}
${totalsCard(view.productsLabel, view.freightLabel, view.totalLabel)}
</td></tr>
</table>
</td></tr>
${storeFooter()}
</table>
</body>
</html>`;
}
