import { Resend } from "resend";
import { readMailConfig } from "./mail-config";

const SEND_TIMEOUT_MS = 8000;

type InlineImage = {
  content: string;
  contentId: string;
  filename: string;
};

type MailPayload = {
  orderId: string;
  idempotencyKey: string;
  to: string;
  subject: string;
  html: string;
  inlineImage?: InlineImage;
};

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Tempo esgotado ao enviar e-mail"));
    }, ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function failureMessage(error: unknown): string {
  return error instanceof Error ? error.message : "erro desconhecido";
}

export async function sendOrderMail(payload: MailPayload): Promise<void> {
  const config = readMailConfig();
  if (!config) {
    console.error("Envio de e-mail ignorado", payload.orderId);
    return;
  }

  const image = payload.inlineImage;
  const resend = new Resend(config.apiKey);
  try {
    const result = await withTimeout(
      resend.emails.send(
        {
          from: config.from,
          to: [payload.to],
          subject: payload.subject,
          html: payload.html,
          ...(image
            ? {
                attachments: [
                  {
                    content: image.content,
                    filename: image.filename,
                    contentType: "image/png",
                    contentId: image.contentId,
                  },
                ],
              }
            : {}),
        },
        { idempotencyKey: payload.idempotencyKey }
      ),
      SEND_TIMEOUT_MS
    );
    if (result.error) {
      console.error(
        "Falha ao enviar e-mail",
        payload.orderId,
        result.error.message
      );
    }
  } catch (error) {
    console.error(
      "Falha ao enviar e-mail",
      payload.orderId,
      failureMessage(error)
    );
  }
}
