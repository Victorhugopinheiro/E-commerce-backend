import { escapeHtml } from "../escape-html";
import { CARD_BORDER, EMAIL_FONT } from "./email-theme";

function totalRow(label: string, value: string, strong: boolean): string {
  const weight = strong ? "700" : "400";
  const color = strong ? "#111111" : "#8a8a8a";
  return `<tr>
<td style="padding:8px 0;font-family:${EMAIL_FONT};font-size:15px;font-weight:${weight};color:${color};">${escapeHtml(label)}</td>
<td align="right" style="padding:8px 0;font-family:${EMAIL_FONT};font-size:15px;font-weight:${weight};color:#111111;">${escapeHtml(value)}</td>
</tr>`;
}

export function totalsCard(
  productsLabel: string,
  freightLabel: string,
  totalLabel: string
): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;${CARD_BORDER}">
<tr><td style="padding:8px 18px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${totalRow("Produtos", productsLabel, false)}
${totalRow("Frete", freightLabel, false)}
${totalRow("Total", totalLabel, true)}
</table>
</td></tr>
</table>`;
}
