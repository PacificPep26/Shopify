import { Link } from "react-router";
import { Badge } from "@shoptify/ui";
import { formatVnd } from "../lib/format";
import type { Product } from "../types";
import { SafeImage } from "./SafeImage";

interface ProductCardProps {
  slug: string;
  product: Product;
}

export function ProductCard({ slug, product }: ProductCardProps) {
  const isAllOutOfStock = Boolean(
    product.variants?.length &&
      product.variants.every(
        (v) =>
          v.inventoryQty !== null &&
          v.inventoryQty !== undefined &&
          v.inventoryQty <= 0
      )
  );

  return (
    <Link
      to={`/${slug}/products/${product._id}`}
      className="group flex flex-col gap-[var(--space-2)] rounded-[var(--radius-md)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)]">
        <SafeImage
          src={product.images?.[0]}
          alt={product.title}
          className="transition-transform duration-300 ease-out motion-reduce:transition-none group-hover:scale-[1.03]"
        />
        {isAllOutOfStock && (
          <div className="absolute left-[var(--space-2)] top-[var(--space-2)]">
            <Badge tone="danger">Hết hàng</Badge>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-[var(--space-1)] px-[var(--space-1)]">
        <h3 className="line-clamp-2 font-medium text-[length:var(--font-base)] leading-snug text-[var(--color-text)] group-hover:underline">
          {product.title}
        </h3>
        <p className="font-semibold text-[length:var(--font-base)] text-[var(--color-text)]">
          {formatVnd(product.price)}
        </p>
      </div>
    </Link>
  );
}
