import { loadOrderEmail } from "./load-order-email";
import { OrderEmailView } from "./order-email-view";
import {
  PIX_QR_CONTENT_ID,
  PixEmailDetails,
  preparePixBlock,
} from "./prepare-pix-block";
import { sendOrderMail } from "./resend-client";
import { orderCreatedTemplate } from "./templates/order-created-template";
import { orderPaidTemplate } from "./templates/order-paid-template";

export type { PixEmailDetails } from "./prepare-pix-block";

type BuiltNotice = {
  subject: string;
  html: string;
  qrImage?: string;
};

function failureMessage(error: unknown): string {
  return error instanceof Error ? error.message : "erro desconhecido";
}

function createdNotice(
  view: OrderEmailView,
  pix?: PixEmailDetails
): BuiltNotice {
  const prepared = preparePixBlock(view.paymentMethod, pix);
  const next = prepared ? { ...view, pix: prepared.pix } : view;
  return { ...orderCreatedTemplate(next), qrImage: prepared?.qrImage };
}

async function deliver(
  orderId: string,
  kind: "order-created" | "order-paid",
  build: (view: OrderEmailView) => BuiltNotice
): Promise<void> {
  try {
    const order = await loadOrderEmail(orderId);
    if (!order) {
      console.error("Envio de e-mail ignorado", orderId);
      return;
    }

    const notice = build(order.view);
    await sendOrderMail({
      orderId: order.view.orderId,
      idempotencyKey: `${kind}/${order.view.orderId}`,
      to: order.to,
      subject: notice.subject,
      html: notice.html,
      ...(notice.qrImage
        ? {
            inlineImage: {
              content: notice.qrImage,
              contentId: PIX_QR_CONTENT_ID,
              filename: "pix-qr.png",
            },
          }
        : {}),
    });
  } catch (error) {
    console.error("Falha ao enviar e-mail", orderId, failureMessage(error));
  }
}

export function notifyOrderCreated(
  orderId: string,
  pix?: PixEmailDetails
): Promise<void> {
  return deliver(orderId, "order-created", (view) => createdNotice(view, pix));
}

export function notifyOrderPaid(orderId: string): Promise<void> {
  return deliver(orderId, "order-paid", (view) => orderPaidTemplate(view));
}
