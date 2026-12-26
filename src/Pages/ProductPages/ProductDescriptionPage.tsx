import { useParams } from "react-router-dom";
import { findProduct } from "../../utils/Products";
import { NotFoundPage } from "../NotFoundPage/NotFoundPage";
import { ProductDetail } from "./ProductDetail";

export const ProductDescriptionPage = () => {
  const { productId } = useParams();
  const product = findProduct(parseInt(productId ?? "", 10));
  // key resets the selected option when navigating between products.
  return product ? <ProductDetail key={product.id} product={product} /> : <NotFoundPage />;
};
