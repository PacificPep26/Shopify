import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Button, Card, Input, Modal, Select, Sidebar, TopBar, type SidebarItem, Logo } from "@shoptify/ui";
import { clearAuth, getStoredUser } from "../lib/auth";
import { getErrorMessage } from "../lib/format";
import { useSession, type AccessRule } from "../lib/session";
import { ApiError } from "../lib/api";
import {
  AccountIcon,
  AnalyticsIcon,
  BillingIcon,
  CollectionIcon,
  ContentIcon,
  CustomerIcon,
  DiscountIcon,
  HomeIcon,
  InventoryIcon,
  OrderIcon,
  PlatformIcon,
  ProductIcon,
  SettingsIcon,
  SparklesIcon,
  StaffIcon,
  ThemeIcon,
} from "./Icons";

interface NavDef {
  id: string;
  label: string;
  path: string;
  access: AccessRule;
  icon?: React.ReactNode;
  children?: NavDef[];
}

const NAV_ITEMS: NavDef[] = [
  {
    id: "home",
    label: "Trang chủ",
    path: "/",
    access: "authenticated",
    icon: <HomeIcon />,
  },
  {
    id: "orders",
    label: "Đơn hàng",
    path: "/orders",
    access: "orders",
    icon: <OrderIcon />,
    children: [
      {
        id: "draft-orders",
        label: "Bản nháp",
        path: "/draft-orders",
        access: "orders",
      },
      {
        id: "abandoned-checkouts",
        label: "Giỏ bỏ dở",
        path: "/abandoned-checkouts",
        access: "orders",
      },
    ],
  },
  {
    id: "analytics",
    label: "Phân tích",
    path: "/analytics",
    access: "orders",
    icon: <AnalyticsIcon />,
  },
  {
    id: "products",
    label: "Sản phẩm",
    path: "/products",
    access: "products",
    icon: <ProductIcon />,
  },
  {
    id: "inventory",
    label: "Hàng tồn kho",
    path: "/inventory",
    access: "products",
    icon: <InventoryIcon />,
  },
  {
    id: "collections",
    label: "Bộ sưu tập",
    path: "/collections",
    access: "products",
    icon: <CollectionIcon />,
  },
  {
    id: "discounts",
    label: "Giảm giá",
    path: "/discounts",
    access: "discounts",
    icon: <DiscountIcon />,
  },
  {
    id: "customers",
    label: "Khách hàng",
    path: "/customers",
    access: "customers",
    icon: <CustomerIcon />,
  },
  {
    id: "theme",
    label: "Giao diện",
    path: "/theme",
    access: "theme",
    icon: <ThemeIcon />,
  },
  {
    id: "content",
    label: "Nội dung",
    path: "/pages",
    access: "theme",
    icon: <ContentIcon />,
    children: [
      {
        id: "pages",
        label: "Trang",
        path: "/pages",
        access: "theme",
      },
      {
        id: "menus",
        label: "Menu",
        path: "/menus",
        access: "theme",
      },
    ],
  },
  {
    id: "ai",
    label: "Tạo cửa hàng AI",
    path: "/ai",
    access: "admin",
    icon: <SparklesIcon />,
  },
  {
    id: "staff",
    label: "Nhân viên",
    path: "/staff",
    access: "admin",
    icon: <StaffIcon />,
  },
  {
    id: "billing",
    label: "Gói & Thanh toán",
    path: "/billing",
    access: "owner",
    icon: <BillingIcon />,
  },
  {
    id: "settings",
    label: "Cài đặt",
    path: "/settings",
    access: "settings",
    icon: <SettingsIcon />,
  },
  {
    id: "account",
    label: "Tài khoản",
    path: "/account",
    access: "authenticated",
    icon: <AccountIcon />,
  },
  {
    id: "platform",
    label: "Nền tảng",
    path: "/platform",
    access: "platformAdmin",
    icon: <PlatformIcon />,
    children: [
      {
        id: "platform-overview",
        label: "Tổng quan",
        path: "/platform",
        access: "platformAdmin",
      },
      {
        id: "platform-orgs",
        label: "Tổ chức",
        path: "/platform/orgs",
        access: "platformAdmin",
      },
      {
        id: "platform-audit",
        label: "Nhật ký",
        path: "/platform/audit",
        access: "platformAdmin",
      },
    ],
  },
];

function resolvePageMeta(pathname: string): {
  activeId: string;
  title: string;
  subtitle?: string;
} {
  if (pathname === "/") {
    return {
      activeId: "home",
      title: "Trang chủ",
      subtitle: "Tổng quan hoạt động cửa hàng",
    };
  }
  if (pathname.startsWith("/analytics")) {
    return {
      activeId: "analytics",
      title: "Phân tích",
      subtitle: "Doanh thu, đơn hàng, sản phẩm bán chạy và giỏ bỏ dở",
    };
  }
  if (pathname.startsWith("/orders/")) {
    return {
      activeId: "orders",
      title: "Chi tiết đơn hàng",
      subtitle: "Thông tin sản phẩm và khách hàng",
    };
  }
  if (pathname.startsWith("/orders")) {
    return {
      activeId: "orders",
      title: "Đơn hàng",
      subtitle: "Theo dõi đơn đặt hàng từ cửa hàng",
    };
  }
  if (pathname === "/draft-orders/new") {
    return {
      activeId: "draft-orders",
      title: "Tạo đơn nháp",
      subtitle: "Lên đơn hộ khách hàng qua chat hoặc điện thoại",
    };
  }
  if (pathname.startsWith("/draft-orders/")) {
    return {
      activeId: "draft-orders",
      title: "Chi tiết đơn nháp",
      subtitle: "Chỉnh sửa thông tin hoặc chuyển thành đơn hàng",
    };
  }
  if (pathname.startsWith("/draft-orders")) {
    return {
      activeId: "draft-orders",
      title: "Bản nháp",
      subtitle: "Danh sách đơn hàng nháp đang mở và đã hoàn tất",
    };
  }
  if (pathname.startsWith("/abandoned-checkouts")) {
    return {
      activeId: "abandoned-checkouts",
      title: "Giỏ bỏ dở",
      subtitle: "Khách đã nhập email thanh toán nhưng chưa hoàn tất đơn",
    };
  }
  if (pathname.startsWith("/inventory")) {
    return {
      activeId: "inventory",
      title: "Hàng tồn kho",
      subtitle: "Theo dõi và cập nhật tồn kho cho từng biến thể",
    };
  }
  if (pathname === "/products/new") {
    return {
      activeId: "products",
      title: "Thêm sản phẩm",
      subtitle: "Tạo sản phẩm mới trong danh mục",
    };
  }
  if (pathname.startsWith("/products/")) {
    return {
      activeId: "products",
      title: "Chỉnh sửa sản phẩm",
      subtitle: "Cập nhật thông tin và trạng thái bán",
    };
  }
  if (pathname.startsWith("/products")) {
    return {
      activeId: "products",
      title: "Sản phẩm",
      subtitle: "Quản lý danh mục sản phẩm",
    };
  }
  if (pathname === "/collections/new") {
    return {
      activeId: "collections",
      title: "Thêm bộ sưu tập",
      subtitle: "Tạo nhóm sản phẩm mới",
    };
  }
  if (pathname.startsWith("/collections/")) {
    return {
      activeId: "collections",
      title: "Chỉnh sửa bộ sưu tập",
      subtitle: "Cập nhật thông tin bộ sưu tập",
    };
  }
  if (pathname.startsWith("/collections")) {
    return {
      activeId: "collections",
      title: "Bộ sưu tập",
      subtitle: "Phân nhóm sản phẩm trưng bày",
    };
  }
  if (pathname === "/discounts/new") {
    return {
      activeId: "discounts",
      title: "Tạo mã giảm giá",
      subtitle: "Thiết lập chương trình khuyến mãi mới",
    };
  }
  if (pathname.startsWith("/discounts/")) {
    return {
      activeId: "discounts",
      title: "Chỉnh sửa mã giảm giá",
      subtitle: "Cập nhật điều kiện và trạng thái áp dụng",
    };
  }
  if (pathname.startsWith("/discounts")) {
    return {
      activeId: "discounts",
      title: "Giảm giá",
      subtitle: "Quản lý mã khuyến mãi và lượt sử dụng",
    };
  }
  if (pathname.startsWith("/customers")) {
    return {
      activeId: "customers",
      title: "Khách hàng",
      subtitle: "Danh sách khách hàng đã đặt đơn",
    };
  }
  if (pathname.startsWith("/theme")) {
    return {
      activeId: "theme",
      title: "Giao diện",
      subtitle: "Tùy chỉnh nội dung đầu trang và màu chính",
    };
  }
  if (pathname === "/pages/new") {
    return {
      activeId: "pages",
      title: "Tạo trang nội dung",
      subtitle: "Thêm trang giới thiệu, chính sách hoặc liên hệ",
    };
  }
  if (pathname.startsWith("/pages/")) {
    return {
      activeId: "pages",
      title: "Chỉnh sửa trang",
      subtitle: "Cập nhật tiêu đề, đường dẫn và nội dung văn bản thuần",
    };
  }
  if (pathname.startsWith("/pages")) {
    return {
      activeId: "pages",
      title: "Trang nội dung",
      subtitle: "Quản lý trang giới thiệu, chính sách và liên hệ",
    };
  }
  if (pathname.startsWith("/menus")) {
    return {
      activeId: "menus",
      title: "Menu điều hướng",
      subtitle: "Chỉnh sửa liên kết Đầu trang và Chân trang của cửa hàng",
    };
  }
  if (pathname.startsWith("/ai")) {
    return {
      activeId: "ai",
      title: "Tạo cửa hàng AI",
      subtitle: "Tạo bản xem trước giao diện, bộ sưu tập và sản phẩm",
    };
  }
  if (pathname.startsWith("/staff")) {
    return {
      activeId: "staff",
      title: "Nhân viên",
      subtitle: "Quản lý thành viên, vai trò và phân quyền cửa hàng",
    };
  }
  if (pathname.startsWith("/billing")) {
    return {
      activeId: "billing",
      title: "Gói & Thanh toán",
      subtitle: "Theo dõi hạn mức sử dụng và nâng cấp gói dịch vụ",
    };
  }
  if (pathname.startsWith("/settings")) {
    return {
      activeId: "settings",
      title: "Cài đặt",
      subtitle: "Thiết lập thuế, vận chuyển, thanh toán và mật khẩu cửa hàng",
    };
  }
  if (pathname.startsWith("/account")) {
    return {
      activeId: "account",
      title: "Tài khoản",
      subtitle: "Thông tin đăng nhập, đổi mật khẩu và xác thực 2 lớp",
    };
  }
  if (pathname === "/platform") {
    return {
      activeId: "platform-overview",
      title: "Tổng quan nền tảng",
      subtitle: "Thống kê tổ chức, cửa hàng, đơn hàng và GMV toàn hệ thống",
    };
  }
  if (pathname.startsWith("/platform/orgs/")) {
    return {
      activeId: "platform-orgs",
      title: "Chi tiết tổ chức",
      subtitle: "Quản lý cửa hàng, thành viên, khóa tổ chức và cấp gói thủ công",
    };
  }
  if (pathname.startsWith("/platform/orgs")) {
    return {
      activeId: "platform-orgs",
      title: "Tổ chức",
      subtitle: "Quản lý danh sách tổ chức trên nền tảng",
    };
  }
  if (pathname.startsWith("/platform/audit")) {
    return {
      activeId: "platform-audit",
      title: "Nhật ký nền tảng",
      subtitle: "Lịch sử thao tác khóa, mở khóa và cấp gói thủ công",
    };
  }
  if (pathname.startsWith("/platform")) {
    return {
      activeId: "platform-overview",
      title: "Nền tảng",
    };
  }
  return { activeId: "home", title: "Trang chủ" };
}

function getTrialDaysLeft(trialEndsAt?: string): number {
  if (!trialEndsAt) return 0;
  const ms = new Date(trialEndsAt).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.ceil(ms / 86_400_000);
}

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newStoreName, setNewStoreName] = useState("");
  const [creatingStore, setCreatingStore] = useState(false);
  const [createError, setCreateError] = useState<unknown>(null);

  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    me,
    isLoading: sessionLoading,
    isError: sessionError,
    error: sessionErrorObj,
    refetch: refetchSession,
    currentStore,
    hasAccess,
    switchStore,
    createStore,
    switchingStore,
    paymentNotice,
    clearPaymentNotice,
    suspendedNotice,
    clearSuspendedNotice,
    twoFactorRedirectSeq,
    clearTwoFactorNotice,
  } = useSession();

  const lastHandled2faSeqRef = useRef(0);

  useEffect(() => {
    if (
      twoFactorRedirectSeq > lastHandled2faSeqRef.current &&
      !location.pathname.startsWith("/account")
    ) {
      lastHandled2faSeqRef.current = twoFactorRedirectSeq;
      navigate("/account", { replace: true });
    } else if (twoFactorRedirectSeq > lastHandled2faSeqRef.current) {
      lastHandled2faSeqRef.current = twoFactorRedirectSeq;
    }
  }, [twoFactorRedirectSeq, location.pathname, navigate]);

  const storedUser = getStoredUser();
  const storeName = currentStore?.name || storedUser?.storeName || "Shoptify";
  const pageMeta = resolvePageMeta(location.pathname);

  const sidebarItems = useMemo<SidebarItem[]>(() => {
    const filterAndMap = (items: NavDef[]): SidebarItem[] =>
      items
        .filter(
          (item) =>
            hasAccess(item.access) &&
            (item.id !== "billing" || me?.billingEnabled !== false)
        )
        .map((item) => ({
          id: item.id,
          label: item.label,
          icon: item.icon,
          onClick: () => navigate(item.path),
          children: item.children ? filterAndMap(item.children) : undefined,
        }));
    return filterAndMap(NAV_ITEMS);
  }, [hasAccess, navigate, me?.billingEnabled]);

  const handleLogout = () => {
    clearTwoFactorNotice();
    clearSuspendedNotice();
    clearPaymentNotice();
    clearAuth();
    queryClient.clear();
    navigate("/login", { replace: true });
  };

  const handleStoreChange = async (nextStoreId: string) => {
    setSwitchError(null);
    try {
      await switchStore(nextStoreId);
    } catch (err) {
      setSwitchError(getErrorMessage(err));
    }
  };

  const handleCreateStoreSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = newStoreName.trim();
    if (!trimmed) {
      setCreateError("Vui lòng nhập tên cửa hàng.");
      return;
    }
    setCreatingStore(true);
    setCreateError(null);
    try {
      await createStore(trimmed);
    } catch (err) {
      setCreateError(err);
    } finally {
      setCreatingStore(false);
    }
  };

  if (sessionLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-screen w-full items-center justify-center bg-[var(--color-bg)] p-[var(--space-4)] text-[var(--color-text)]"
      >
        <div className="flex w-full max-w-sm flex-col gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-[var(--space-6)] text-center shadow-[var(--shadow-card)]">
          <p className="font-medium text-[length:var(--font-base)] text-[var(--color-text)]">
            Đang tải thông tin cửa hàng...
          </p>
          <div className="h-3 w-full animate-pulse motion-reduce:animate-none rounded-[var(--radius-pill)] bg-[var(--color-bg)]" />
        </div>
      </div>
    );
  }

  if (suspendedNotice != null) {
    return (
      <main className="flex min-h-screen w-full items-center justify-center bg-[var(--color-bg)] p-[var(--space-4)] text-[var(--color-text)]">
        <div className="w-full max-w-lg">
          <Card
            title="Tài khoản đang bị tạm khóa"
            subtitle="Quyền truy cập quản trị và cửa hàng hiện đã tạm ngưng"
            padding="lg"
          >
            <div className="flex flex-col gap-[var(--space-4)]">
              <div
                role="alert"
                className="rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] p-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-danger)]"
              >
                {suspendedNotice}
              </div>
              <p className="text-[length:var(--font-base)] text-[var(--color-muted)]">
                Tổ chức của bạn hiện đang bị tạm khóa do vi phạm chính sách
                hoạt động hoặc cần xác minh thêm thông tin. Trong thời gian
                này, chủ shop và nhân viên không thể đăng nhập làm việc và cửa
                hàng trực tuyến tạm ngừng hoạt động.
              </p>
              <p className="text-[length:var(--font-base)] text-[var(--color-text)]">
                Vui lòng liên hệ bộ phận hỗ trợ qua email{" "}
                <strong className="break-all">support@shoptify.vn</strong> để
                được kiểm tra và mở khóa.
              </p>
              <div className="flex justify-end">
                <Button variant="primary" fullWidth onClick={handleLogout}>
                  Đăng xuất
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </main>
    );
  }

  if (sessionError && !me) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[var(--color-bg)] p-[var(--space-4)] text-[var(--color-text)]">
        <div className="w-full max-w-md">
          <Card title="Không thể tải phiên làm việc">
            <div className="flex flex-col gap-[var(--space-4)]">
              <p
                role="alert"
                className="text-[length:var(--font-base)] text-[var(--color-danger)]"
              >
                {getErrorMessage(sessionErrorObj)}
              </p>
              <div className="flex flex-wrap gap-[var(--space-2)]">
                <Button variant="primary" onClick={refetchSession}>
                  Thử lại
                </Button>
                <Button variant="secondary" onClick={handleLogout}>
                  Đăng xuất
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (
    me?.require2fa &&
    !me?.twoFactorEnabled &&
    !location.pathname.startsWith("/account")
  ) {
    return <Navigate to="/account" replace />;
  }

  const stores = me?.stores ?? [];
  const storeOptions = stores.map((s) => ({
    label: s.name,
    value: s._id,
  }));
  const canCreateStore = hasAccess("admin");
  const isExpired = me != null && !me.active;
  const isTrialing =
    me != null && me.active && me.subscription?.status === "trialing";
  const trialDaysLeft = getTrialDaysLeft(me?.subscription?.trialEndsAt);

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-[var(--color-bg)] text-[var(--color-text)]">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        closeLabel="Đóng menu điều hướng"
        navLabel="Menu chính"
        activeId={pageMeta.activeId}
        items={sidebarItems}
        className="md:sticky md:top-0 md:h-screen"
        brand={
          <div className="flex flex-col gap-[var(--space-2)]">
            <Logo className="text-[length:var(--font-base)] text-[var(--color-sidebar-text)]" />
            <div className="flex flex-col">
              <span className="truncate font-semibold text-[length:var(--font-title)] text-[var(--color-sidebar-text)]">
                {storeName}
              </span>
              <span className="text-[length:calc(var(--font-base)*0.857)] text-[color-mix(in_srgb,var(--color-sidebar-text)_70%,transparent)]">
                Quản trị cửa hàng
              </span>
            </div>

            {storeOptions.length > 0 && (
              <Select
                aria-label="Chọn cửa hàng hiện tại"
                value={me?.storeId ?? ""}
                options={storeOptions}
                disabled={switchingStore}
                onChange={(e) => void handleStoreChange(e.target.value)}
              />
            )}

            {canCreateStore && (
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => {
                  setNewStoreName("");
                  setCreateError(null);
                  setCreateModalOpen(true);
                  setSidebarOpen(false);
                }}
              >
                + Tạo cửa hàng mới
              </Button>
            )}

            {switchError && (
              <p
                role="alert"
                className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-danger)]"
              >
                {switchError}
              </p>
            )}
          </div>
        }
        footer={
          <Button variant="secondary" fullWidth onClick={handleLogout}>
            Đăng xuất
          </Button>
        }
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          title={pageMeta.title}
          subtitle={pageMeta.subtitle}
          onMenuClick={() => setSidebarOpen(true)}
          menuOpen={sidebarOpen}
          menuLabel="Mở menu điều hướng"
          actions={
            storeOptions.length > 1 ? (
              <div className="hidden w-48 sm:block">
                <Select
                  aria-label="Chuyển nhanh cửa hàng"
                  value={me?.storeId ?? ""}
                  options={storeOptions}
                  disabled={switchingStore}
                  onChange={(e) => void handleStoreChange(e.target.value)}
                />
              </div>
            ) : undefined
          }
          user={{
            name: me?.user?.name || storeName,
            email: me?.user?.email || storedUser?.email,
          }}
        />

        {isExpired && (
          <div
            role="status"
            className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-[var(--space-2)] bg-[var(--color-danger)] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-primary-text)] shadow-[var(--shadow-card)]"
          >
            <span className="font-medium">Gói đã hết hạn, chỉ xem được</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate("/billing")}
            >
              Nâng cấp
            </Button>
          </div>
        )}

        {!isExpired && isTrialing && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-[var(--space-2)] border-b border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_12%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-text)]"
          >
            <span>
              Còn <strong>{trialDaysLeft}</strong> ngày dùng thử
              {me?.plan?.name ? ` (${me.plan.name})` : ""}
            </span>
            {hasAccess("owner") && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => navigate("/billing")}
              >
                Nâng cấp
              </Button>
            )}
          </div>
        )}

        <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-[var(--space-4)] p-[var(--space-4)] md:p-[var(--space-6)]">
          {paymentNotice && !location.pathname.startsWith("/billing") && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-[var(--space-3)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_10%,var(--color-surface))] px-[var(--space-4)] py-[var(--space-3)] text-[length:var(--font-base)] text-[var(--color-danger)]"
            >
              <span className="min-w-0 flex-1 break-words font-medium">
                {paymentNotice}
              </span>
              <div className="flex flex-wrap items-center gap-[var(--space-2)]">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    clearPaymentNotice();
                    navigate("/billing");
                  }}
                >
                  Nâng cấp
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={clearPaymentNotice}
                >
                  Đóng
                </Button>
              </div>
            </div>
          )}

          <Outlet />
        </main>
      </div>

      <Modal
        open={createModalOpen}
        onClose={() => !creatingStore && setCreateModalOpen(false)}
        title="Tạo cửa hàng mới"
        closeLabel="Đóng"
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={creatingStore}
              onClick={() => setCreateModalOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="create-store-form"
              variant="primary"
              loading={creatingStore}
            >
              Tạo cửa hàng
            </Button>
          </>
        }
      >
        <form
          id="create-store-form"
          onSubmit={handleCreateStoreSubmit}
          className="flex flex-col gap-[var(--space-4)]"
        >
          {createError != null && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-[var(--space-2)] rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_8%,var(--color-surface))] px-[var(--space-3)] py-[var(--space-2)] text-[length:var(--font-base)] text-[var(--color-danger)]"
            >
              <span className="min-w-0 flex-1 break-words">
                {typeof createError === "string"
                  ? createError
                  : getErrorMessage(createError)}
              </span>
              {createError instanceof ApiError && createError.status === 402 && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setCreateModalOpen(false);
                    navigate("/billing");
                  }}
                >
                  Nâng cấp
                </Button>
              )}
            </div>
          )}

          <Input
            label="Tên cửa hàng"
            placeholder="Ví dụ: Cửa hàng Hà Nội"
            value={newStoreName}
            disabled={creatingStore}
            onChange={(e) => setNewStoreName(e.target.value)}
            required
          />
          <p className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            Sau khi tạo thành công, hệ thống sẽ chuyển sang quản lý cửa hàng mới
            ngay lập tức.
          </p>
        </form>
      </Modal>
    </div>
  );
}
