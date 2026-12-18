import { Resend } from "resend";
import { readMailConfig } from "./mail-config";
import { renderPasswordResetEmail } from "./templates/password-reset-template";

const SEND_TIMEOUT_MS = 8000;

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

export async function sendPasswordResetMail(input: {
  to: string;
  resetUrl: string;
  expiresInMinutes: number;
}): Promise<void> {
  const config = readMailConfig();
  if (!config) {
    console.error("Envio de e-mail de redefinição ignorado");
    return;
  }

  const resend = new Resend(config.apiKey);
  try {
    const result = await withTimeout(
      resend.emails.send({
        from: config.from,
        to: [input.to],
        subject: "Redefinir sua senha",
        html: renderPasswordResetEmail(input.resetUrl, input.expiresInMinutes),
      }),
      SEND_TIMEOUT_MS
    );
    if (result.error) {
      console.error(
        "Falha ao enviar e-mail de redefinição",
        result.error.message
      );
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "erro desconhecido";
    console.error("Falha ao enviar e-mail de redefinição", message);
  }
}
