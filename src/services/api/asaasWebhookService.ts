import mongoose from "mongoose";
import orderModel from "../../model/orderModel";
import asaasProcessedWebhooksModel from "../../model/asaas_processed_webhooksModel";
import purchaseIdentityModel from "../../model/purchaseIdentityModel";
import { notifyOrderPaid } from "../mail/notify-order-email";

interface AsaasWebhookPayload {
  eventId: string;
  event: string;
  paymentId?: string;
  externalReference?: string;
  pixQrCodeId?: string;
  billingType?: string;
  checkoutSessionId?: string;
}

function methodOf(value: unknown) {
  return typeof value === "string" ? value.trim().toUpperCase() : "";
}

function isDuplicateKey(error: unknown) {
  return Boolean(
    error &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

class AsaasWebhookService {
  async execute(input: AsaasWebhookPayload) {
    const order = await this.findOrder(input);
    if (!order) {
      throw new Error("Pedido não encontrado para a cobrança.");
    }

    const webhookRecord: {
      eventId: string;
      userId?: unknown;
      guestId?: string;
    } = { eventId: input.eventId };

    if (order.userId) {
      webhookRecord.userId = order.userId;
    } else {
      const identity = await purchaseIdentityModel.findOne({
        orderId: order._id,
      });
      const guestId = identity?.guestId || order.guestId;
      if (!guestId) {
        throw new Error("Pedido sem conta e sem visitante.");
      }
      webhookRecord.guestId = guestId;
    }

    try {
      await asaasProcessedWebhooksModel.create(webhookRecord);
    } catch (error: unknown) {
      if (isDuplicateKey(error)) {
        return { success: true, message: "Webhook already processed" };
      }
      const message =
        error instanceof Error ? error.message : "erro desconhecido";
      throw new Error(`Erro ao processar o webhook: ${message}`);
    }

    const method = methodOf(order.paymentMethod);
    const pending =
      order.status === "pending" && order.paymentStatus === "pending";

    if (
      input.event === "PAYMENT_CREATED" ||
      input.event === "PAYMENT_AWAITING_RISK_ANALYSIS" ||
      input.event === "PAYMENT_APPROVED_BY_RISK_ANALYSIS"
    ) {
      return { success: true, message: "Webhook ignored" };
    }

    if (input.event === "PAYMENT_CONFIRMED") {
      if (pending && (method === "CREDIT_CARD" || method === "BOLETO")) {
        order.status = "confirmed";
        order.paymentStatus = "paid";
        await order.save();
        await notifyOrderPaid(String(order._id));
      }
      return { success: true };
    }

    if (input.event === "PAYMENT_RECEIVED") {
      if (pending && method === "PIX") {
        if (input.paymentId) order.paymentId = input.paymentId;
        order.status = "confirmed";
        order.paymentStatus = "paid";
        await order.save();
        await notifyOrderPaid(String(order._id));
      }
      return { success: true };
    }

    if (
      input.event === "PAYMENT_OVERDUE" ||
      input.event === "PAYMENT_CREDIT_CARD_CAPTURE_REFUSED" ||
      input.event === "PAYMENT_REPROVED_BY_RISK_ANALYSIS"
    ) {
      if (pending) {
        order.status = "cancelled";
        order.paymentStatus = "failed";
        await order.save();
      }
      return { success: true };
    }

    if (input.event === "PAYMENT_REFUNDED") {
      if (order.paymentStatus !== "refunded") {
        order.status = "cancelled";
        order.paymentStatus = "refunded";
        await order.save();
      }
      return { success: true };
    }

    throw new Error(`Evento desconhecido: ${input.event}`);
  }

  private async findOrder(input: AsaasWebhookPayload) {
    const reference =
      typeof input.externalReference === "string"
        ? input.externalReference.trim()
        : "";
    if (reference && mongoose.isValidObjectId(reference)) {
      const byReference = await orderModel.findById(reference);
      if (byReference) return byReference;
    }
    if (input.paymentId) {
      const byPayment = await orderModel.findOne({
        paymentId: input.paymentId,
      });
      if (byPayment) return byPayment;
    }
    const qrId =
      typeof input.pixQrCodeId === "string" ? input.pixQrCodeId.trim() : "";
    if (qrId) {
      const byQr = await orderModel.findOne({ pixQrCodeId: qrId });
      if (byQr) return byQr;
    }
    if (input.checkoutSessionId) {
      return orderModel.findOne({ checkoutId: input.checkoutSessionId });
    }
    return null;
  }
}

export default AsaasWebhookService;
