import productModel from "../../model/productModel";

interface ListProductFilters {
  category?: string[];
  subCategory?: string[];
}

function exactIgnoreCase(value: string): RegExp {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped}$`, "i");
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

      return await productModel.find(query);
    } catch (err) {
      console.error(err);
      return [];
    }
  }
}

export default ListProductService;
