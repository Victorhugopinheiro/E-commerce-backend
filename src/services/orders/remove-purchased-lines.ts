import userModel from "../../model/userModel";
import CartItem from "../../types/cart";
import { Shopper } from "../../types/shopper";
import { readGuestCart, writeGuestCart } from "../guest/guest-cart-store";
import { sameCartLine } from "../product/resolve-purchase-line";

type PurchasedLine = {
  productId: string;
  quantity: number;
  size?: string;
  model?: string;
};

function plainLine(line: CartItem, quantity: number): CartItem {
  return {
    productId: String(line.productId ?? ""),
    quantity,
    ...(line.size ? { size: line.size } : {}),
    ...(line.model ? { model: line.model } : {}),
    ...(line.image ? { image: line.image } : {}),
    ...(line.name ? { name: line.name } : {}),
    ...(typeof line.price === "number" ? { price: line.price } : {}),
  };
}

function subtractPurchased(cart: CartItem[], items: PurchasedLine[]) {
  const pending = items.map((item) => ({
    productId: item.productId,
    size: item.size,
    model: item.model,
    quantity: item.quantity > 0 ? item.quantity : 0,
  }));
  const next: CartItem[] = [];

  for (const line of cart) {
    let lineQty = typeof line.quantity === "number" ? line.quantity : 0;
    let consumed = false;

    for (const item of pending) {
      if (lineQty <= 0) break;
      if (item.quantity <= 0 || !sameCartLine(line, item)) continue;
      const take = Math.min(lineQty, item.quantity);
      item.quantity -= take;
      lineQty -= take;
      consumed = true;
    }

    if (!consumed) {
      next.push(line);
      continue;
    }
    if (lineQty > 0) next.push(plainLine(line, lineQty));
  }

  return next;
}

export async function removePurchasedLines(
  shopper: Shopper,
  items: PurchasedLine[]
) {
  if (shopper.kind === "user") {
    const user = await userModel.findById(shopper.userId);
    if (!user) return;

    const cart: CartItem[] = Array.isArray(user.cartData)
      ? [...user.cartData]
      : [];
    await userModel.findByIdAndUpdate(shopper.userId, {
      cartData: subtractPurchased(cart, items),
    });
    return;
  }

  const lines = await readGuestCart(shopper.guestId);
  if (lines === null) return;

  await writeGuestCart(shopper.guestId, subtractPurchased(lines, items));
}
