import { escapeHtml } from "../escape-html";
import { PixBlock } from "../order-email-view";
import { PIX_QR_CONTENT_ID } from "../prepare-pix-block";
import { CARD_BORDER, EMAIL_FONT } from "./email-theme";

export function pixCard(pix: PixBlock | undefined): string {
  if (!pix) return "";
  const image = pix.hasQrImage
    ? `<img src="cid:${PIX_QR_CONTENT_ID}" alt="QR Code PIX" width="180" height="180" style="display:block;margin:16px auto;width:180px;height:180px;">`
    : "";
  const expires = pix.expiresLabel
    ? `<p style="margin:16px 0 0;font-family:${EMAIL_FONT};font-size:13px;line-height:1.5;color:#444444;text-align:center;">Seu Pix expira dia ${escapeHtml(pix.expiresLabel)}. A confirmação de pagamento é realizada em poucos minutos. Se você já realizou o pagamento, desconsidere esta mensagem.</p>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;${CARD_BORDER}">
<tr><td style="padding:22px 18px;font-family:${EMAIL_FONT};">
<p style="margin:0;font-size:15px;font-weight:700;line-height:1.45;color:#111111;text-align:center;">Utilize a câmera do seu celular para ler o QR Code abaixo</p>
${image}
<p style="margin:0;font-size:13px;line-height:1.5;color:#1a73e8;text-align:center;word-break:break-all;">${escapeHtml(pix.payload)}</p>
${expires}
</td></tr>
</table>`;
}
