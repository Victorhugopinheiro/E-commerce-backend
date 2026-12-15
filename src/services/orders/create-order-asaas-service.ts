import orderModel, { IOrder } from "../../model/orderModel";
import purchaseIdentityModel from "../../model/purchaseIdentityModel";
import userModel from "../../model/userModel";
import { Shopper } from "../../types/shopper";
import {
  PricedOrderItem,
  trimToAbsent,
} from "../product/resolve-purchase-line";
import AsaasPaymentClient, {
  AsaasChargeRequest,
  AsaasPayment,
} from "./asaas-payment-client";
import CardInstallmentService from "./card-installment-service";
import { removePurchasedLines } from "./remove-purchased-lines";
import {
  notifyOrderCreated,
  PixEmailDetails,
} from "../mail/notify-order-email";
import PrepareCheckoutService, {
  CheckoutAccount,
  CheckoutEvaluation,
  CheckoutInput,
} from "./prepare-checkout-service";

const SERVER_ERROR = "Erro no servidor";
const CHARGE_REFUSAL = "Não foi possível criar a cobrança.";
const CARD_REFUSAL =
  "Revise os dados do cartão ou escolha outro meio de pagamento.";
const CARD_ACCEPTED = "Cobrança aceita.";
const ORDER_CREATED = "Pedido criado com sucesso";

type CardDraft = {
  holderName: string;
  number: string;
  expiryMonth: string;
  expiryYear: string;
  ccv: string;
  installmentCount: number;
  remoteIp: string;
};

type ChargeIdentity = {
  fullName: string;
  email: string;
  cpf: string;
  phone: string;
  postalCode: string;
  addressNumber: string;
};

type ChargeView = {
  message: string;
  orderId: string;
  encodedImage?: string;
  payload?: string;
  expirationDate?: string;
  identificationField?: string;
  barCode?: string;
  bankSlipUrl?: string;
  dueDate?: string;
};

type CardRead =
  { ok: true; card: CardDraft | null } | { ok: false; message: string };

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function pixNotice(
  encodedImage?: string,
  payload?: string,
  expirationDate?: string
): PixEmailDetails | undefined {
  if (!encodedImage || !payload || !expirationDate) return undefined;
  return { encodedImage, payload, expirationDate };
}

function digits(value: unknown) {
  return typeof value === "string" ? value.replace(/\D/g, "") : "";
}

function methodOf(value: unknown) {
  return text(value).toUpperCase();
}

function sameMoney(left: unknown, right: unknown) {
  const a = typeof left === "number" ? left : Number(left);
  const b = typeof right === "number" ? right : Number(right);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  return Math.round(a * 100) === Math.round(b * 100);
}

function lineSignature(item: {
  productId: unknown;
  quantity: unknown;
  size?: unknown;
  model?: unknown;
}) {
  return [
    String(item.productId ?? ""),
    String(item.quantity ?? ""),
    trimToAbsent(item.size) ?? "",
    trimToAbsent(item.model) ?? "",
  ].join("\u0000");
}

function sameLines(
  orderItems: {
    productId: unknown;
    quantity: unknown;
    size?: unknown;
    model?: unknown;
  }[],
  priced: PricedOrderItem[]
) {
  if (orderItems.length !== priced.length) return false;
  const left = orderItems.map(lineSignature).sort();
  const right = priced.map(lineSignature).sort();
  return left.every((value, index) => value === right[index]);
}

function brazilCivilDate(offsetDays = 0) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const year = value("year");
  const month = value("month");
  const day = value("day");
  return new Date(Date.UTC(year, month - 1, day + offsetDays))
    .toISOString()
    .slice(0, 10);
}

function readInstallments(
  value: unknown
): { ok: true; count: number } | { ok: false; message: string } {
  if (value === undefined || value === null || value === "") {
    return { ok: true, count: 1 };
  }
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value.trim())
        : Number.NaN;
  if (!Number.isInteger(numeric) || numeric < 1 || numeric > 12) {
    return { ok: false, message: "Quantidade de parcelas inválida." };
  }
  return { ok: true, count: numeric };
}

function readCard(input: CheckoutInput): CardRead {
  const number = digits(input.cardNumber);
  const holderName = text(input.cardName);
  const ccv = digits(input.cardCvv);
  const expiry = text(input.cardExpiry);
  const match = /^(\d{2})\/(\d{2}|\d{4})$/.exec(expiry);
  const remoteIp = text(input.remoteIp);
  if (!number || !holderName || !ccv || !match || !remoteIp) {
    return { ok: false, message: "Dados incompletos para criar o pedido." };
  }

  const month = Number(match[1]);
  if (month < 1 || month > 12) {
    return { ok: false, message: "Dados incompletos para criar o pedido." };
  }

  const installments = readInstallments(input.installmentCount);
  if (!installments.ok) return installments;

  const yearPart = match[2];
  return {
    ok: true,
    card: {
      holderName,
      number,
      expiryMonth: match[1],
      expiryYear: yearPart.length === 2 ? `20${yearPart}` : yearPart,
      ccv,
      installmentCount: installments.count,
      remoteIp,
    },
  };
}

function cardFor(method: string, input: CheckoutInput): CardRead {
  if (method !== "CREDIT_CARD") return { ok: true, card: null };
  return readCard(input);
}

function identityFromEvaluation(
  evaluation: CheckoutEvaluation
): ChargeIdentity {
  return {
    fullName: evaluation.identity.fullName,
    email: evaluation.identity.email,
    cpf: evaluation.identity.cpf,
    phone: evaluation.identity.phone,
    postalCode: evaluation.shippingAddress.zipCode,
    addressNumber: evaluation.shippingAddress.number,
  };
}

function hasChallenge(payment: AsaasPayment) {
  return Boolean(payment.threeDSecureChallengeUrl?.trim());
}

class CreateOrderAsaasService {
  private readonly client = new AsaasPaymentClient();

  async execute(input: CheckoutInput) {
    const earlyGuestId =
      input.shopper.kind === "guest" ? input.shopper.guestId : undefined;

    if (
      typeof input.paymentMethod !== "string" ||
      !input.paymentMethod.trim()
    ) {
      return {
        success: false as const,
        message: "Dados incompletos para criar o pedido.",
        guestId: earlyGuestId,
      };
    }

    const paymentMethod = input.paymentMethod.trim().toUpperCase();
    if (
      paymentMethod !== "PIX" &&
      paymentMethod !== "BOLETO" &&
      paymentMethod !== "CREDIT_CARD"
    ) {
      return {
        success: false as const,
        message: "Meio de pagamento inválido.",
        guestId: earlyGuestId,
      };
    }

    const prepare = new PrepareCheckoutService();
    const evaluated = await prepare.evaluate({ ...input, paymentMethod });
    if (!evaluated.success) return evaluated;

    const cardRead = cardFor(paymentMethod, input);
    const pending = await this.findReusableOrder(evaluated);

    if (pending) {
      const listed = await this.client.listByExternalReference(
        pending._id.toString()
      );
      if (listed.outcome !== "ok") {
        return {
          success: false as const,
          message: SERVER_ERROR,
          guestId: evaluated.guestId,
        };
      }

      const existing = listed.data[0];
      if (existing) {
        return this.finishWithPayment(
          pending,
          existing,
          evaluated.cartShopper,
          evaluated.guestId
        );
      }

      if (!cardRead.ok) {
        return {
          success: false as const,
          message: cardRead.message,
          guestId: evaluated.guestId,
        };
      }

      let identity = this.samePurchase(pending, evaluated)
        ? await this.chargeIdentity(pending)
        : null;
      if (
        identity &&
        cardRead.card &&
        (!identity.postalCode || !identity.addressNumber)
      ) {
        identity = null;
      }

      if (identity) {
        return this.chargeOrder(
          pending,
          identity,
          evaluated.account,
          cardRead.card,
          evaluated.cartShopper,
          evaluated.guestId
        );
      }

      await this.discard(pending._id);
      return this.startNew(prepare, evaluated, cardRead.card);
    }

    if (!cardRead.ok) {
      return {
        success: false as const,
        message: cardRead.message,
        guestId: evaluated.guestId,
      };
    }

    return this.startNew(prepare, evaluated, cardRead.card);
  }

  private async startNew(
    prepare: PrepareCheckoutService,
    evaluation: CheckoutEvaluation,
    card: CardDraft | null
  ) {
    const persisted = await prepare.persist(evaluation, { clearCart: false });
    if (!persisted.success) return persisted;
    return this.chargeOrder(
      persisted.order,
      identityFromEvaluation(evaluation),
      evaluation.account,
      card,
      evaluation.cartShopper,
      evaluation.guestId
    );
  }

  private async findReusableOrder(evaluation: CheckoutEvaluation) {
    const owner = evaluation.orderUserId
      ? { userId: evaluation.orderUserId }
      : evaluation.orderGuestId
        ? { guestId: evaluation.orderGuestId }
        : null;
    if (!owner) return null;

    return orderModel
      .findOne({
        ...owner,
        status: "pending",
        paymentStatus: "pending",
        paymentId: { $in: [null, ""] },
        checkoutId: { $in: [null, ""] },
        pixQrCodeId: { $in: [null, ""] },
      })
      .sort({ createdAt: -1 });
  }

  private samePurchase(order: IOrder, evaluation: CheckoutEvaluation) {
    if (methodOf(order.paymentMethod) !== methodOf(evaluation.paymentMethod)) {
      return false;
    }
    if (!sameMoney(order.totalAmount, evaluation.totalAmount)) return false;
    const shipping = order.shipping;
    if (!shipping?.serviceId) return false;
    if (shipping.serviceId !== evaluation.shipping.serviceId) return false;
    if (!sameMoney(shipping.price, evaluation.shipping.price)) return false;
    return sameLines(order.items, evaluation.orderItems);
  }

  private async chargeIdentity(order: IOrder): Promise<ChargeIdentity | null> {
    const stored = await purchaseIdentityModel.findOne({ orderId: order._id });
    if (!stored) return null;
    const fullName = text(stored.fullName);
    const email = text(stored.email);
    const cpf = text(stored.cpf);
    const phone = text(stored.phone);
    if (!fullName || !email || !cpf || !phone) return null;
    return {
      fullName,
      email,
      cpf,
      phone,
      postalCode: text(order.shippingAddress?.zipCode),
      addressNumber: text(order.shippingAddress?.number),
    };
  }

  private async chargeOrder(
    order: IOrder,
    identity: ChargeIdentity,
    account: CheckoutAccount | null,
    card: CardDraft | null,
    cartShopper: Shopper | undefined,
    guestId?: string
  ) {
    const method = methodOf(order.paymentMethod);
    if (method === "PIX") {
      return this.issuePixQr(order, cartShopper, guestId);
    }
    if (method === "CREDIT_CARD" && !card) {
      return {
        success: false as const,
        message: "Dados incompletos para criar o pedido.",
        guestId,
      };
    }

    const customer = await this.resolveCustomer(identity, account);
    if (customer.outcome !== "ok") {
      await this.discard(order._id);
      return { success: false as const, message: CHARGE_REFUSAL, guestId };
    }

    const installment =
      method === "CREDIT_CARD" && card && card.installmentCount >= 2
        ? await new CardInstallmentService().chargedTotal(
            order.totalAmount,
            card.installmentCount
          )
        : null;
    if (installment && !installment.ok) {
      await this.discard(order._id);
      return { success: false as const, message: CHARGE_REFUSAL, guestId };
    }

    const body = this.chargeBody(
      order,
      customer.id,
      identity,
      card,
      installment && installment.ok ? installment.charged : undefined
    );
    if (!body) {
      await this.discard(order._id);
      return { success: false as const, message: CHARGE_REFUSAL, guestId };
    }

    const created = await this.client.createPayment(body);
    if (created.outcome === "inconclusive") {
      return { success: false as const, message: SERVER_ERROR, guestId };
    }
    if (created.outcome === "refused") {
      await this.discard(order._id);
      return {
        success: false as const,
        message: method === "CREDIT_CARD" ? CARD_REFUSAL : CHARGE_REFUSAL,
        guestId,
      };
    }
    if (hasChallenge(created.data)) {
      await this.client.deletePayment(created.data.id);
      await this.discard(order._id);
      return { success: false as const, message: CARD_REFUSAL, guestId };
    }

    return this.finishWithPayment(
      order,
      created.data,
      cartShopper,
      guestId,
      installment && installment.ok && card
        ? {
            installmentCount: card.installmentCount,
            chargedAmount: installment.charged,
          }
        : undefined
    );
  }

  private async issuePixQr(
    order: IOrder,
    cartShopper: Shopper | undefined,
    guestId?: string
  ) {
    const key = await this.client.activePixKey();
    if (key.outcome === "inconclusive") {
      return { success: false as const, message: SERVER_ERROR, guestId };
    }
    if (key.outcome !== "ok") {
      await this.discard(order._id);
      return { success: false as const, message: CHARGE_REFUSAL, guestId };
    }

    const qr = await this.client.createStaticPixQr({
      addressKey: key.data.key,
      value: order.totalAmount,
      externalReference: String(order._id),
    });
    if (qr.outcome === "inconclusive") {
      return { success: false as const, message: SERVER_ERROR, guestId };
    }
    if (qr.outcome !== "ok") {
      await this.discard(order._id);
      return { success: false as const, message: CHARGE_REFUSAL, guestId };
    }

    order.pixQrCodeId = qr.data.id;
    await order.save();
    await this.clearOrderLines(cartShopper, order.items);
    await notifyOrderCreated(
      String(order._id),
      pixNotice(qr.data.encodedImage, qr.data.payload, qr.data.expirationDate)
    );

    return {
      success: true as const,
      message: ORDER_CREATED,
      orderId: String(order._id),
      encodedImage: qr.data.encodedImage,
      payload: qr.data.payload,
      expirationDate: qr.data.expirationDate,
      guestId,
    };
  }

  private chargeBody(
    order: IOrder,
    customerId: string,
    identity: ChargeIdentity,
    card: CardDraft | null,
    installmentTotal?: number
  ): AsaasChargeRequest | null {
    const method = methodOf(order.paymentMethod);
    const billingType =
      method === "BOLETO" || method === "CREDIT_CARD" ? method : "PIX";
    const body: AsaasChargeRequest = {
      customer: customerId,
      billingType,
      dueDate:
        billingType === "BOLETO" ? brazilCivilDate(3) : brazilCivilDate(0),
      externalReference: String(order._id),
    };

    if (billingType === "BOLETO") {
      body.value = order.totalAmount;
      body.fine = { value: 0 };
      body.interest = { value: 0 };
      return body;
    }

    if (billingType === "CREDIT_CARD" && card) {
      if (card.installmentCount >= 2) {
        if (installmentTotal === undefined) return null;
        body.installmentCount = card.installmentCount;
        body.totalValue = installmentTotal;
      } else {
        body.value = order.totalAmount;
      }
      body.creditCard = {
        holderName: card.holderName,
        number: card.number,
        expiryMonth: card.expiryMonth,
        expiryYear: card.expiryYear,
        ccv: card.ccv,
      };
      body.creditCardHolderInfo = {
        name: identity.fullName,
        email: identity.email,
        cpfCnpj: identity.cpf,
        postalCode: identity.postalCode,
        addressNumber: identity.addressNumber,
        phone: identity.phone,
      };
      body.remoteIp = card.remoteIp;
      return body;
    }

    body.value = order.totalAmount;
    return body;
  }

  private async resolveCustomer(
    identity: ChargeIdentity,
    account: CheckoutAccount | null
  ) {
    const reuse = account !== null && account.email === identity.email;
    if (reuse && account?.asaasCustomerId) {
      return { outcome: "ok" as const, id: account.asaasCustomerId };
    }

    const created = await this.client.createCustomer({
      name: identity.fullName,
      email: identity.email,
      cpfCnpj: identity.cpf,
      mobilePhone: identity.phone,
    });
    if (created.outcome !== "ok") return { outcome: "failed" as const };

    if (reuse && account) {
      await userModel.findByIdAndUpdate(account.id, {
        asaasCustomerId: created.data.id,
      });
    }

    return { outcome: "ok" as const, id: created.data.id };
  }

  private async finishWithPayment(
    order: IOrder,
    payment: AsaasPayment,
    cartShopper: Shopper | undefined,
    guestId?: string,
    installment?: { installmentCount: number; chargedAmount: number }
  ) {
    const view = await this.viewOf(order, payment);
    if (!view) {
      return { success: false as const, message: SERVER_ERROR, guestId };
    }

    order.paymentId = payment.id;
    if (installment && installment.installmentCount >= 2) {
      order.installmentCount = installment.installmentCount;
      order.chargedAmount = installment.chargedAmount;
    }
    await order.save();
    await this.clearOrderLines(cartShopper, order.items);
    await notifyOrderCreated(
      String(order._id),
      pixNotice(view.encodedImage, view.payload, view.expirationDate)
    );

    return { success: true as const, ...view, guestId };
  }

  private async viewOf(
    order: IOrder,
    payment: AsaasPayment
  ): Promise<ChargeView | null> {
    const orderId = String(order._id);
    const method = methodOf(order.paymentMethod);

    if (method === "CREDIT_CARD") {
      return { message: CARD_ACCEPTED, orderId };
    }

    if (method === "PIX") {
      const qr = await this.client.getPixQrCode(payment.id);
      if (qr.outcome !== "ok") return null;
      return {
        message: ORDER_CREATED,
        orderId,
        encodedImage: qr.data.encodedImage,
        payload: qr.data.payload,
        expirationDate: qr.data.expirationDate,
      };
    }

    if (method === "BOLETO") {
      const payable = await this.boletoPayment(payment);
      if (!payable?.bankSlipUrl || !payable.dueDate) return null;
      const line = await this.client.getIdentificationField(payable.id);
      if (line.outcome !== "ok") return null;
      return {
        message: ORDER_CREATED,
        orderId,
        identificationField: line.data.identificationField,
        barCode: line.data.barCode,
        bankSlipUrl: payable.bankSlipUrl,
        dueDate: payable.dueDate,
      };
    }

    return null;
  }

  private async boletoPayment(payment: AsaasPayment) {
    if (payment.bankSlipUrl && payment.dueDate) return payment;
    const full = await this.client.getPayment(payment.id);
    if (full.outcome !== "ok") return null;
    return full.data;
  }

  private async clearOrderLines(
    shopper: Shopper | undefined,
    items: IOrder["items"]
  ) {
    if (!shopper) return;
    try {
      await removePurchasedLines(
        shopper,
        items.map((item) => ({
          productId: String(item.productId),
          quantity: item.quantity,
          size: item.size,
          model: item.model,
        }))
      );
    } catch (error) {
      console.error("Falha ao limpar o carrinho depois do pedido", error);
    }
  }

  private async discard(orderId: unknown) {
    await purchaseIdentityModel.deleteOne({ orderId });
    await orderModel.findByIdAndDelete(orderId);
  }
}

export default CreateOrderAsaasService;
