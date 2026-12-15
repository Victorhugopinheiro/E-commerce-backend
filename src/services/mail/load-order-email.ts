import mongoose from "mongoose";
import { isEmail } from "validator";
import orderModel from "../../model/orderModel";
import purchaseIdentityModel from "../../model/purchaseIdentityModel";
import { buildOrderEmailItems } from "./build-order-email-items";
import { formatBrl, roundMoney } from "./format-money";
import { LoadedOrderEmail, PaymentCode } from "./order-email-view";
import { asRecord, clipText } from "./read-text";

function firstNameOf(fullName: unknown): string {
  const name = clipText(fullName, 120);
  if (!name) return "";
  return name.split(/\s+/)[0]?.slice(0, 80) ?? "";
}

function paymentCode(method: unknown): PaymentCode {
  const value = clipText(method, 40).toUpperCase();
  if (value === "PIX" || value === "BOLETO" || value === "CREDIT_CARD") {
    return value;
  }
  return "OTHER";
}

function freightOf(shipping: unknown): number {
  const price = asRecord(shipping)?.price;
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0) {
    return 0;
  }
  return roundMoney(price);
}

async function readRecipient(orderId: unknown) {
  const identity = asRecord(
    await purchaseIdentityModel
      .findOne({ orderId })
      .select("fullName email")
      .lean()
  );
  const email = clipText(identity?.email, 320);
  if (!email || !isEmail(email)) return null;
  return { email, firstName: firstNameOf(identity?.fullName) };
}

export async function loadOrderEmail(
  orderId: string
): Promise<LoadedOrderEmail | null> {
  if (!mongoose.isValidObjectId(orderId)) return null;

  const order = asRecord(
    await orderModel
      .findById(orderId)
      .select("items totalAmount paymentMethod shipping.price")
      .lean()
  );
  if (!order) return null;

  const recipient = await readRecipient(order._id);
  const total = order.totalAmount;
  if (!recipient || typeof total !== "number" || !Number.isFinite(total)) {
    return null;
  }

  const priced = await buildOrderEmailItems(order.items);
  return {
    to: recipient.email,
    view: {
      orderId: String(order._id),
      firstName: recipient.firstName,
      paymentMethod: paymentCode(order.paymentMethod),
      items: priced.items,
      productsLabel: formatBrl(priced.productsTotal),
      freightLabel: formatBrl(freightOf(order.shipping)),
      totalLabel: formatBrl(total),
    },
  };
}
