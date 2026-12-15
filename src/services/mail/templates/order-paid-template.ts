import { OrderEmailView } from "../order-email-view";
import { renderOrderEmail } from "./order-email-layout";

export function orderPaidTemplate(view: OrderEmailView): {
  subject: string;
  html: string;
} {
  return {
    subject: "Pagamento confirmado",
    html: renderOrderEmail(view, "Recebemos o pagamento do seu pedido."),
  };
}
