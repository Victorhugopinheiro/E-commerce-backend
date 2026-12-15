import mongoose from "mongoose";
import productModel from "../../model/productModel";
import { formatBrl, roundMoney } from "./format-money";
import { OrderEmailItem } from "./order-email-view";
import { asRecord, clipText, httpsUrl } from "./read-text";

type StoredItem = {
  productId?: unknown;
  quantity?: unknown;
  size?: unknown;
  model?: unknown;
  price?: unknown;
};

type CatalogProduct = {
  name: string;
  gallery?: string;
  models: { name: string; image?: string }[];
};

export type BuiltOrderItems = {
  items: OrderEmailItem[];
  productsTotal: number;
};

function readCatalogProduct(value: unknown): CatalogProduct | null {
  const record = asRecord(value);
  if (!record) return null;
  const name = clipText(record.name, 120);
  if (!name || !record._id) return null;

  const models: CatalogProduct["models"] = [];
  if (Array.isArray(record.models)) {
    for (const entry of record.models) {
      const model = asRecord(entry);
      const modelName = clipText(model?.name, 80);
      if (!modelName) continue;
      const image = httpsUrl(model?.image);
      models.push(image ? { name: modelName, image } : { name: modelName });
    }
  }

  let gallery: string | undefined;
  if (Array.isArray(record.image)) {
    for (const entry of record.image) {
      const url = httpsUrl(entry);
      if (url) {
        gallery = url;
        break;
      }
    }
  }

  return gallery ? { name, gallery, models } : { name, models };
}

function imageForLine(catalog: CatalogProduct | undefined, model: string) {
  if (!catalog) return undefined;
  if (model) {
    const match = catalog.models.find(
      (entry) => entry.name.toLowerCase() === model.toLowerCase()
    );
    if (match?.image) return match.image;
  }
  return catalog.gallery;
}

function lineTitle(name: string, item: StoredItem): string {
  const variant = clipText(item.model, 40) || clipText(item.size, 40);
  return (variant ? `${name} - ${variant}` : name).slice(0, 180);
}

export async function buildOrderEmailItems(
  items: unknown
): Promise<BuiltOrderItems> {
  const stored = Array.isArray(items) ? (items as StoredItem[]) : [];
  const ids = stored
    .map((item) => item.productId)
    .filter((id) => mongoose.isValidObjectId(String(id ?? "")));
  const products = await productModel
    .find({ _id: { $in: ids } })
    .select("name image models")
    .lean();

  const catalog = new Map<string, CatalogProduct>();
  for (const product of products) {
    const parsed = readCatalogProduct(product);
    const id = asRecord(product)?._id;
    if (parsed && id) catalog.set(String(id), parsed);
  }

  const lines: OrderEmailItem[] = [];
  let productsTotal = 0;
  for (const item of stored) {
    const quantity = item.quantity;
    const unit = item.price;
    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      typeof unit !== "number" ||
      !Number.isFinite(unit) ||
      unit < 0
    ) {
      continue;
    }

    const product = catalog.get(String(item.productId ?? ""));
    const lineTotal = roundMoney(unit * quantity);
    productsTotal = roundMoney(productsTotal + lineTotal);
    const imageUrl = imageForLine(product, clipText(item.model, 40));
    lines.push({
      title: lineTitle(product?.name || "Produto", item),
      quantity,
      unitLabel: formatBrl(unit),
      lineLabel: formatBrl(lineTotal),
      ...(imageUrl ? { imageUrl } : {}),
    });
  }

  return { items: lines, productsTotal };
}
