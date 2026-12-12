import productModel from "../../model/productModel";

function containsIgnoreCase(value: string): RegExp {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(escaped, "i");
}

class FilterProductService {
  async execute(word: string) {
    try {
      return await productModel.find({
        name: containsIgnoreCase(word),
      });
    } catch (err) {
      console.error(err);
      return [];
    }
  }
}

export default FilterProductService;
