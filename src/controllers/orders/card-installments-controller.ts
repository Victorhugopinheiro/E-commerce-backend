import { Request, Response } from "express";
import { rememberGuest } from "../../lib/cookies";
import CardInstallmentService, {
  CheckedInstallmentItem,
  InstallmentQuote,
} from "../../services/orders/card-installment-service";
import { Shopper } from "../../types/shopper";
import CepValidator from "../../utils/cepValidator";

const cepValidator = new CepValidator();
const INCOMPLETE = "Dados incompletos para criar o pedido.";
const INVALID_CEP = "CEP inválido. O formato deve ser XXXXX-XXX ou XXXXXXXX.";

function respond(res: Response, shopper: Shopper, body: InstallmentQuote) {
  if (shopper.kind === "guest") rememberGuest(res, shopper.guestId);
  return res.status(body.success ? 200 : 400).json(body);
}

function optionalText(value: unknown) {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed || undefined;
}

function positiveInteger(value: unknown) {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value.trim())
        : Number.NaN;
  if (!Number.isInteger(numeric) || numeric < 1) return null;
  return numeric;
}

function readItems(
  value: unknown
): CheckedInstallmentItem[] | "missing" | "invalid" {
  if (!Array.isArray(value) || value.length === 0) return "missing";
  const items: CheckedInstallmentItem[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return "invalid";
    const record = item as Record<string, unknown>;
    const productId =
      typeof record.productId === "string" ? record.productId.trim() : "";
    const quantity = positiveInteger(record.quantity);
    if (!productId || quantity === null) return "invalid";
    if (record.size !== undefined && typeof record.size !== "string") {
      return "invalid";
    }
    if (record.model !== undefined && typeof record.model !== "string") {
      return "invalid";
    }
    const size = typeof record.size === "string" ? record.size : undefined;
    const model = typeof record.model === "string" ? record.model : undefined;
    items.push({
      productId,
      quantity,
      ...(size !== undefined ? { size } : {}),
      ...(model !== undefined ? { model } : {}),
    });
  }
  return items;
}

class CardInstallmentsController {
  async handle(req: Request, res: Response) {
    const shopper = req.shopper;
    if (!shopper) {
      return res
        .status(401)
        .json({ success: false, message: "Usuário não identificado" });
    }

    const body = req.body ?? {};
    const items = readItems(body.items);
    if (items === "missing") {
      return respond(res, shopper, {
        success: false,
        message: "Items são obrigatórios",
      });
    }
    if (items === "invalid") {
      return respond(res, shopper, { success: false, message: INCOMPLETE });
    }

    const shippingServiceId = optionalText(body.shippingServiceId);
    const address = body.shippingAddress;
    const zipCode =
      address && typeof address === "object"
        ? optionalText(address.zipCode)
        : undefined;
    if (zipCode && !cepValidator.isValidFormat(zipCode)) {
      return respond(res, shopper, { success: false, message: INVALID_CEP });
    }
    if (Boolean(zipCode) !== Boolean(shippingServiceId)) {
      return respond(res, shopper, { success: false, message: INCOMPLETE });
    }

    try {
      const result = await new CardInstallmentService().quote({
        items,
        shippingServiceId,
        zipCode,
      });
      return respond(res, shopper, result);
    } catch (error) {
      console.error(error);
      return respond(res, shopper, {
        success: false,
        message: "Erro no servidor",
      });
    }
  }
}

export default CardInstallmentsController;
