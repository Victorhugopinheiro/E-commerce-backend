import { Request, Response } from "express";
import ListProductService, {
  PRODUCT_SORTS,
  ProductSort,
} from "../../services/product/list-product-service";

// Accepts a single value ("Men") or a comma-separated list ("Men,Women") from the query string.
function parseFilterParam(value: unknown): string[] | undefined {
  if (!value) return undefined;

  const values = Array.isArray(value) ? value : String(value).split(",");
  const parsed = values
    .map((v) => String(v).trim())
    .filter((v) => v.length > 0);

  return parsed.length > 0 ? parsed : undefined;
}

function parseSort(value: unknown): ProductSort | null {
  if (value === undefined) return "best-selling";
  if (typeof value !== "string") return null;

  const sort = value.trim();
  if ((PRODUCT_SORTS as readonly string[]).includes(sort)) {
    return sort as ProductSort;
  }

  return null;
}

class ListProductController {
  async handle(request: Request, response: Response) {
    const sort = parseSort(request.query.sort);
    if (!sort) {
      return response.status(400).json({
        success: false,
        message: "Ordenação não aceita",
      });
    }

    const category = parseFilterParam(request.query.category);
    const subCategory = parseFilterParam(request.query.subCategory);

    const newListProductService = new ListProductService();
    const resultNewListProductService = await newListProductService.execute({
      category,
      subCategory,
      sort,
    });

    return response
      .status(200)
      .json({
        success: true,
        message: "Listagem de produtos",
        products: resultNewListProductService,
      });
  }
}

export default ListProductController;
