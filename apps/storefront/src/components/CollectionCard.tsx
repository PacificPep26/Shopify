import { Link } from "react-router";
import type { Collection } from "../types";
import { SafeImage } from "./SafeImage";

interface CollectionCardProps {
  slug: string;
  collection: Collection;
  productCount?: number;
}

export function CollectionCard({
  slug,
  collection,
  productCount,
}: CollectionCardProps) {
  return (
    <Link
      to={`/${slug}/collections/${collection._id}`}
      className="group flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)] transition-shadow motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
    >
      <div className="aspect-[4/3] w-full overflow-hidden bg-[var(--color-bg)]">
        <SafeImage
          src={collection.imageUrl}
          alt={collection.title}
          className="transition-transform duration-300 ease-out motion-reduce:transition-none group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex items-center justify-between gap-[var(--space-2)] p-[var(--space-3)] sm:p-[var(--space-4)]">
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-[length:var(--font-base)] text-[var(--color-text)] group-hover:underline">
            {collection.title}
          </h3>
          {typeof productCount === "number" && (
            <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              {productCount} sản phẩm
            </p>
          )}
        </div>
        <span
          aria-hidden="true"
          className="shrink-0 text-[var(--color-muted)] transition-transform motion-reduce:transition-none group-hover:translate-x-0.5"
        >
          →
        </span>
      </div>
    </Link>
  );
}
