import productModel from "../../model/productModel";

export const PRODUCT_SORTS = [
  "price-asc",
  "price-desc",
  "best-selling",
  "newest",
] as const;

export type ProductSort = (typeof PRODUCT_SORTS)[number];

interface ListProductFilters {
  category?: string[];
  subCategory?: string[];
  sort?: ProductSort;
}

type SortableProduct = {
  _id?: unknown;
  bestseller?: unknown;
  date?: unknown;
  price?: unknown;
  models?: unknown;
};

function exactIgnoreCase(value: string): RegExp {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped}$`, "i");
}

function numericPrice(value: unknown): number | null {
  return typeof value === "number" && !Number.isNaN(value) ? value : null;
}

function cardSortPrice(product: SortableProduct): number | null {
  if (Array.isArray(product.models) && product.models.length > 0) {
    const prices: number[] = [];
    for (const entry of product.models) {
      if (!entry || typeof entry !== "object") continue;
      const price = numericPrice((entry as { price?: unknown }).price);
      if (price !== null) prices.push(price);
    }
    if (prices.length === 0) return null;
    return Math.min(...prices);
  }

  return numericPrice(product.price);
}

function compareDateThenId(a: SortableProduct, b: SortableProduct): number {
  const dateA = numericPrice(a.date) ?? Number.NEGATIVE_INFINITY;
  const dateB = numericPrice(b.date) ?? Number.NEGATIVE_INFINITY;
  if (dateA !== dateB) return dateB - dateA;
  const idA = String(a._id ?? "");
  const idB = String(b._id ?? "");
  if (idA < idB) return -1;
  if (idA > idB) return 1;
  return 0;
}

function compareProducts(
  sort: ProductSort,
  a: SortableProduct,
  b: SortableProduct
): number {
  if (sort === "newest") return compareDateThenId(a, b);

  if (sort === "best-selling") {
    const groupA = a.bestseller === true ? 0 : 1;
    const groupB = b.bestseller === true ? 0 : 1;
    if (groupA !== groupB) return groupA - groupB;
    return compareDateThenId(a, b);
  }

  const priceA = cardSortPrice(a);
  const priceB = cardSortPrice(b);
  const missingA = priceA === null;
  const missingB = priceB === null;
  if (missingA !== missingB) return missingA ? 1 : -1;
  if (priceA !== null && priceB !== null && priceA !== priceB) {
    return sort === "price-asc" ? priceA - priceB : priceB - priceA;
  }
  return compareDateThenId(a, b);
}

function sortProducts<T extends SortableProduct>(
  products: T[],
  sort: ProductSort
): T[] {
  return [...products].sort((a, b) => compareProducts(sort, a, b));
}

class ListProductService {
  async execute(filters?: ListProductFilters) {
    try {
      const query: Record<string, unknown> = {};

      // The collection slug is sent as `category`, but a store section can be
      // either a product category ("action-figures") or a franchise ("Marvel").
      if (filters?.category && filters.category.length > 0) {
        const names = filters.category.map(exactIgnoreCase);
        query.$or = [
          { category: { $in: names } },
          { franchise: { $in: names } },
        ];
      }

      if (filters?.subCategory && filters.subCategory.length > 0) {
        query.subCategory = { $in: filters.subCategory.map(exactIgnoreCase) };
      }

      const products = await productModel.find(query);
      return sortProducts(products, filters?.sort ?? "best-selling");
    } catch (err) {
      console.error(err);
      return [];
    }
  }
}

export default ListProductService;
