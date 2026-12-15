import { escapeHtml } from "../escape-html";
import { OrderEmailItem } from "../order-email-view";
import { CARD_BORDER, EMAIL_FONT } from "./email-theme";

function itemThumbnail(item: OrderEmailItem): string {
  if (!item.imageUrl) {
    return `<td width="56" valign="top" style="padding:14px 12px 14px 0;"><div style="width:48px;height:48px;background:#f2f2f2;border-radius:6px;"></div></td>`;
  }
  return `<td width="56" valign="top" style="padding:14px 12px 14px 0;"><img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" width="48" height="48" style="display:block;width:48px;height:48px;object-fit:cover;border-radius:6px;"></td>`;
}

function itemRow(item: OrderEmailItem): string {
  return `<tr>
${itemThumbnail(item)}
<td valign="top" style="padding:14px 0;border-bottom:1px solid #eeeeee;font-family:${EMAIL_FONT};">
<p style="margin:0 0 4px;font-size:15px;font-weight:700;color:#111111;">${escapeHtml(item.title)}</p>
<p style="margin:0;font-size:13px;color:#8a8a8a;">${escapeHtml(item.unitLabel)} x ${item.quantity} — ${escapeHtml(item.lineLabel)}</p>
</td>
</tr>`;
}

export function itemsCard(items: OrderEmailItem[]): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:18px;${CARD_BORDER}">
<tr><td style="padding:16px 18px 4px;font-family:${EMAIL_FONT};font-size:11px;letter-spacing:1px;color:#9a9a9a;">ITENS</td></tr>
<tr><td style="padding:0 18px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${items.map(itemRow).join("")}
</table>
</td></tr>
</table>`;
}
