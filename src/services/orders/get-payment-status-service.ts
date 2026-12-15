import orderModel, { IOrder } from "../../model/orderModel";
import purchaseIdentityModel from "../../model/purchaseIdentityModel";
import { Shopper } from "../../types/shopper";

export type PaymentStatusView = {
  paymentStatus: IOrder["paymentStatus"];
  status: IOrder["status"];
};

class GetPaymentStatusService {
  async execute(
    shopper: Shopper,
    orderId: string
  ): Promise<PaymentStatusView | null> {
    const order = await orderModel
      .findById(orderId)
      .select("paymentStatus status userId guestId");
    if (!order) return null;

    const owns = await this.owns(shopper, order);
    if (!owns) return null;

    return {
      paymentStatus: order.paymentStatus,
      status: order.status,
    };
  }

  private async owns(
    shopper: Shopper,
    order: Pick<IOrder, "userId" | "guestId"> & { _id: IOrder["_id"] }
  ) {
    if (shopper.kind === "user") {
      return String(order.userId ?? "") === shopper.userId;
    }

    if (order.guestId) return order.guestId === shopper.guestId;

    const identity = await purchaseIdentityModel
      .findOne({ orderId: order._id, guestId: shopper.guestId })
      .select("_id");
    return Boolean(identity);
  }
}

export default GetPaymentStatusService;
