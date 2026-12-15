import { PaymentCode, PixBlock } from "./order-email-view";

const MAX_QR_CHARS = 200_000;
const MAX_PAYLOAD_CHARS = 2048;

export const PIX_QR_CONTENT_ID = "pix-qr";

export type PixEmailDetails = {
  encodedImage: string;
  payload: string;
  expirationDate: string;
};

export type PreparedPixBlock = {
  pix: PixBlock;
  qrImage?: string;
};

function cleanPayload(value: string): string {
  return value.replace(/[\r\n]/g, "").trim();
}

function qrImageContent(encodedImage: string): string | null {
  const compact = encodedImage
    .trim()
    .replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/i, "")
    .replace(/\s/g, "");
  if (!compact || compact.length > MAX_QR_CHARS) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) return null;
  return compact;
}

function clockPart(
  type: Intl.DateTimeFormatPartTypes,
  parts: Intl.DateTimeFormatPart[]
) {
  return parts.find((entry) => entry.type === type)?.value ?? "";
}

function expiresLabel(value: string): string {
  const trimmed = value.trim();
  const zoned = /(?:Z|[+-]\d{2}:?\d{2})$/.test(trimmed);
  if (!zoned) {
    const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
    if (match) {
      const [, year, month, day, hour, minute] = match;
      return `${day}/${month}/${year} às ${hour}:${minute}`;
    }
  }

  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const day = clockPart("day", parts);
  const month = clockPart("month", parts);
  const year = clockPart("year", parts);
  const hour = clockPart("hour", parts);
  const minute = clockPart("minute", parts);
  if (!day || !month || !year || !hour || !minute) return "";
  return `${day}/${month}/${year} às ${hour}:${minute}`;
}

export function preparePixBlock(
  method: PaymentCode,
  details?: PixEmailDetails
): PreparedPixBlock | null {
  if (method !== "PIX" || !details) return null;
  const payload = cleanPayload(details.payload);
  if (!payload || payload.length > MAX_PAYLOAD_CHARS) return null;
  const qrImage = qrImageContent(details.encodedImage) ?? undefined;
  return {
    pix: {
      payload,
      expiresLabel: expiresLabel(details.expirationDate),
      hasQrImage: Boolean(qrImage),
    },
    ...(qrImage ? { qrImage } : {}),
  };
}
