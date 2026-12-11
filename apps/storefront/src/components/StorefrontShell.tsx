import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, NavLink, useNavigate, useSearchParams } from "react-router";
import { Button, cn } from "@shoptify/ui";
import { useCart } from "../lib/cart";
import { useCollectionsQuery } from "../lib/queries";
import type { MenuItem, StoreInfo } from "../types";

interface StorefrontShellProps {
  store: StoreInfo;
  children: ReactNode;
}

const DEFAULT_MENU_ITEMS: MenuItem[] = [
  { label: "Trang chủ", url: "/" },
  { label: "Bộ sưu tập", url: "/collections" },
  { label: "Tra cứu đơn hàng", url: "/track" },
];

type ResolvedMenuLink =
  | { kind: "internal"; label: string; to: string; end: boolean }
  | { kind: "external"; label: string; href: string };

function resolveMenuItems(
  slug: string,
  items?: MenuItem[]
): ResolvedMenuLink[] {
  const source = items && items.length > 0 ? items : DEFAULT_MENU_ITEMS;
  const resolved: ResolvedMenuLink[] = [];
  for (const item of source) {
    const label = item?.label?.trim();
    const url = item?.url?.trim();
    if (!label || !url) continue;
    if (url.startsWith("https://")) {
      resolved.push({ kind: "external", label, href: url });
    } else if (url.startsWith("/") && !url.startsWith("//")) {
      const isHome = url === "/";
      const to = isHome ? `/${slug}` : `/${slug}${url}`;
      resolved.push({ kind: "internal", label, to, end: isHome });
    }
  }
  return resolved;
}

export function StorefrontShell({ store, children }: StorefrontShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") ?? "");
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  const { totalCount } = useCart();
  const { data: collections } = useCollectionsQuery(store.slug);

  const headerMenus = useMemo(
    () => resolveMenuItems(store.slug, store.menus?.header),
    [store.slug, store.menus?.header]
  );

  const footerMenus = useMemo(
    () => resolveMenuItems(store.slug, store.menus?.footer),
    [store.slug, store.menus?.footer]
  );

  useEffect(() => {
    setSearchQuery(searchParams.get("q") ?? "");
  }, [searchParams]);

  useEffect(() => {
    if (searchOpen) {
      mobileSearchInputRef.current?.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!menuOpen && !searchOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen, searchOpen]);

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    setSearchOpen(false);
    setMenuOpen(false);
    if (trimmed) {
      navigate(`/${store.slug}/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate(`/${store.slug}/search`);
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-[var(--radius-sm)] px-[var(--space-2)] py-[var(--space-2)] text-[length:var(--font-base)] transition-colors motion-reduce:transition-none md:min-h-0 lg:px-[var(--space-3)]",
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
      isActive
        ? "font-semibold text-[var(--color-text)] underline underline-offset-4"
        : "text-[var(--color-muted)] hover:text-[var(--color-text)]"
    );

  const drawerLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "flex min-h-11 w-full items-center justify-between rounded-[var(--radius-sm)] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] transition-colors motion-reduce:transition-none",
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]",
      isActive
        ? "bg-[var(--color-bg)] font-semibold text-[var(--color-text)]"
        : "text-[var(--color-text)] hover:bg-[var(--color-bg)]"
    );

  const footerLinkClass =
    "inline-flex min-h-11 items-center hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] md:min-h-0";

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-surface)] text-[var(--color-text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-[var(--space-2)] px-[var(--space-4)] py-[var(--space-2)] sm:px-[var(--space-6)]">
          <div className="flex items-center gap-[var(--space-2)] md:hidden">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Mở menu điều hướng"
              aria-expanded={menuOpen}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors motion-reduce:transition-none hover:bg-[var(--color-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-[var(--space-4)] w-[var(--space-4)]"
              >
                <path
                  fillRule="evenodd"
                  d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75Zm0 5A.75.75 0 0 1 2.75 9h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 9.75Zm0 5a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-center md:justify-start md:gap-[var(--space-4)] lg:gap-[var(--space-6)]">
            <Link
              to={`/${store.slug}`}
              title={store.name}
              className="min-w-0 truncate font-semibold uppercase tracking-wider text-[length:var(--font-title)] text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
            >
              {store.name}
            </Link>

            <nav
              aria-label="Điều hướng chính"
              className="hidden md:flex md:flex-wrap md:items-center md:gap-[var(--space-1)] lg:gap-[var(--space-2)]"
            >
              {headerMenus.map((item, idx) =>
                item.kind === "external" ? (
                  <a
                    key={`h-ext-${idx}-${item.href}`}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={navLinkClass({ isActive: false })}
                  >
                    {item.label}
                  </a>
                ) : (
                  <NavLink
                    key={`h-int-${idx}-${item.to}`}
                    to={item.to}
                    end={item.end}
                    className={navLinkClass}
                  >
                    {item.label}
                  </NavLink>
                )
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-[var(--space-2)]">
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              aria-label="Tìm kiếm sản phẩm"
              className="hidden md:flex md:items-center"
            >
              <div className="flex items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-2)] focus-within:border-[var(--color-accent)] focus-within:outline-1 focus-within:outline-[var(--color-accent)]">
                <input
                  type="search"
                  name="q"
                  aria-label="Tìm kiếm sản phẩm"
                  placeholder="Tìm sản phẩm..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-9 w-40 bg-transparent text-[length:var(--font-base)] text-[var(--color-text)] placeholder:text-[var(--color-muted)] focus:outline-none lg:w-52"
                />
                <button
                  type="submit"
                  aria-label="Tìm kiếm"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="h-[var(--space-4)] w-[var(--space-4)]"
                  >
                    <path
                      fillRule="evenodd"
                      d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>
            </form>

            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label={searchOpen ? "Đóng tìm kiếm" : "Mở tìm kiếm"}
              aria-expanded={searchOpen}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] transition-colors motion-reduce:transition-none hover:bg-[var(--color-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer md:hidden"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="h-[var(--space-4)] w-[var(--space-4)]"
              >
                <path
                  fillRule="evenodd"
                  d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                  clipRule="evenodd"
                />
              </svg>
            </button>

            <Link
              to={`/${store.slug}/cart`}
              aria-label={`Giỏ hàng (${totalCount} sản phẩm)`}
              className="inline-flex min-h-11 min-w-11 items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] font-medium text-[var(--color-text)] transition-colors motion-reduce:transition-none hover:bg-[var(--color-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] md:min-h-0"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-[var(--space-4)] w-[var(--space-4)] shrink-0"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007Z"
                />
              </svg>
              <span className="hidden sm:inline">Giỏ hàng</span>
              <span className="inline-flex min-w-[var(--space-6)] items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-primary)] px-[var(--space-2)] py-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] font-semibold leading-none text-[var(--color-primary-text)]">
                {totalCount}
              </span>
            </Link>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-[var(--color-border)] bg-[var(--color-bg)] px-[var(--space-4)] py-[var(--space-2)] md:hidden">
            <form
              onSubmit={handleSearchSubmit}
              role="search"
              aria-label="Tìm kiếm sản phẩm trên di động"
              className="mx-auto flex max-w-6xl items-center gap-[var(--space-2)]"
            >
              <div className="flex min-h-11 min-w-0 flex-1 items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-[var(--space-3)] focus-within:border-[var(--color-accent)] focus-within:outline-1 focus-within:outline-[var(--color-accent)]">
                <input
                  ref={mobileSearchInputRef}
                  type="search"
                  name="q"
                  aria-label="Từ khóa tìm kiếm"
                  placeholder="Tìm kiếm sản phẩm..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-[length:max(1rem,var(--font-base))] text-[var(--color-text)] placeholder:text-[var(--color-muted)] focus:outline-none"
                />
              </div>
              <Button type="submit" size="sm" className="shrink-0">
                Tìm
              </Button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Đóng thanh tìm kiếm"
                className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="h-[var(--space-4)] w-[var(--space-4)]"
                >
                  <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                </svg>
              </button>
            </form>
          </div>
        )}
      </header>

      {menuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu cửa hàng"
        >
          <div
            aria-hidden="true"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 bg-[color-mix(in_srgb,var(--color-sidebar)_55%,transparent)]"
          />
          <aside className="fixed inset-y-0 left-0 z-10 flex w-72 max-w-[85vw] flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-[var(--space-2)] border-b border-[var(--color-border)] px-[var(--space-4)] py-[var(--space-3)]">
              <span className="truncate font-semibold uppercase tracking-wider text-[length:var(--font-title)]">
                {store.name}
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Đóng menu"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] hover:bg-[var(--color-bg)] hover:text-[var(--color-text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)] cursor-pointer"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="h-[var(--space-4)] w-[var(--space-4)]"
                >
                  <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                </svg>
              </button>
            </div>

            <nav
              aria-label="Menu di động"
              className="flex flex-1 flex-col gap-[var(--space-1)] overflow-y-auto p-[var(--space-3)]"
            >
              {headerMenus.map((item, idx) =>
                item.kind === "external" ? (
                  <a
                    key={`d-ext-${idx}-${item.href}`}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className={drawerLinkClass({ isActive: false })}
                  >
                    <span>{item.label}</span>
                  </a>
                ) : (
                  <NavLink
                    key={`d-int-${idx}-${item.to}`}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={drawerLinkClass}
                  >
                    {item.label}
                  </NavLink>
                )
              )}

              <NavLink
                to={`/${store.slug}/search`}
                onClick={() => setMenuOpen(false)}
                className={drawerLinkClass}
              >
                Tìm kiếm sản phẩm
              </NavLink>

              {collections && collections.length > 0 && (
                <div className="mt-[var(--space-3)] border-t border-[var(--color-border)] pt-[var(--space-3)]">
                  <p className="px-[var(--space-3)] pb-[var(--space-2)] font-medium uppercase tracking-wider text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
                    Danh mục
                  </p>
                  <div className="flex flex-col gap-[var(--space-1)]">
                    {collections.map((col) => (
                      <NavLink
                        key={col._id}
                        to={`/${store.slug}/collections/${col._id}`}
                        onClick={() => setMenuOpen(false)}
                        className={drawerLinkClass}
                      >
                        <span className="truncate">{col.title}</span>
                      </NavLink>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-[var(--space-3)] border-t border-[var(--color-border)] pt-[var(--space-3)]">
                <NavLink
                  to={`/${store.slug}/cart`}
                  onClick={() => setMenuOpen(false)}
                  className={drawerLinkClass}
                >
                  <span>Giỏ hàng</span>
                  <span className="rounded-[var(--radius-pill)] bg-[var(--color-primary)] px-[var(--space-2)] py-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] font-semibold leading-none text-[var(--color-primary-text)]">
                    {totalCount}
                  </span>
                </NavLink>
              </div>
            </nav>
          </aside>
        </div>
      )}

      <main className="flex-1">{children}</main>

      <footer className="mt-[var(--space-8)] border-t border-[var(--color-border)] bg-[var(--color-bg)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-[var(--space-4)] px-[var(--space-4)] py-[var(--space-6)] sm:flex-row sm:items-center sm:justify-between sm:px-[var(--space-6)]">
          <div className="min-w-0">
            <p className="font-semibold uppercase tracking-wider text-[length:var(--font-base)] text-[var(--color-text)]">
              {store.name}
            </p>
            <p className="mt-[var(--space-1)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
              Cửa hàng mua sắm trực tuyến
            </p>
          </div>
          <nav
            aria-label="Điều hướng chân trang"
            className="flex flex-wrap items-center gap-x-[var(--space-4)] gap-y-[var(--space-1)] text-[length:var(--font-base)] text-[var(--color-muted)]"
          >
            {footerMenus.map((item, idx) =>
              item.kind === "external" ? (
                <a
                  key={`f-ext-${idx}-${item.href}`}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={footerLinkClass}
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={`f-int-${idx}-${item.to}`}
                  to={item.to}
                  className={footerLinkClass}
                >
                  {item.label}
                </Link>
              )
            )}
          </nav>
        </div>
      </footer>
    </div>
  );
}
