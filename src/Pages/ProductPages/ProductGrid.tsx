import { ProductCard } from "../../Components/ProductCard/ProductCard";
import { Product } from "../../Types/interfaces";

export const ProductGrid = ({
  productList,
  headingLevel,
  aboveTheFold = false,
}: {
  productList: Product[];
  headingLevel?: "h2" | "h3";
  aboveTheFold?: boolean;
}) => (
  <div className="product-grid">
    {productList.map((product, index) => (
      <ProductCard
        key={product.id}
        product={product}
        headingLevel={headingLevel}
        loadFirst={aboveTheFold && index === 0}
      />
    ))}
  </div>
);
