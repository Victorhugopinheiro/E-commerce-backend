import { OrderEmailView } from "../order-email-view";
import { renderOrderEmail } from "./order-email-layout";

const PIX_MESSAGE =
  "O seu pedido foi reservado com sucesso. Para garantir os seus produtos, efetue o pagamento do Pix o mais rápido possível, tá?";
const RESERVED_MESSAGE = "O seu pedido foi reservado com sucesso.";

export function orderCreatedTemplate(view: OrderEmailView): {
  subject: string;
  html: string;
} {
  const message = view.pix ? PIX_MESSAGE : RESERVED_MESSAGE;
  return {
    subject: "Pedido recebido",
    html: renderOrderEmail(view, message),
  };
}
