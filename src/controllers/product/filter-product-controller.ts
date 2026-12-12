import { Request, Response } from "express";
import FilterProductService from "../../services/product/filter-product-service";

class FilterProductController {
  async handle(request: Request, response: Response) {
    const { word } = request.query;

    if (typeof word !== "string" || word.trim().length === 0) {
      return response.status(400).json({
        success: false,
        message: "Palavra é obrigatória",
      });
    }

    const filterProductService = new FilterProductService();
    const products = await filterProductService.execute(word.trim());

    return response.status(200).json({
      success: true,
      message: "Produtos filtrados",
      products,
    });
  }
}

export default FilterProductController;
