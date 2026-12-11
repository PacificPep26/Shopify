import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ApiError,
  api,
  registerPaymentRequiredHandler,
  registerSuspendedHandler,
  registerTwoFactorRequiredHandler,
} from "./api";
import { isAuthenticated, setStoredUser, setToken, subscribeAuthChange } from "./auth";
import type { MeResponse, StaffPermission, StoreSummary, UserRole } from "../types";

export type AccessRule =
  | "authenticated"
  | "owner"
  | "admin"
  | "platformAdmin"
  | StaffPermission;

export function checkAccess(
  role: UserRole | undefined,
  permissions: StaffPermission[] | undefined,
  rule: AccessRule,
  platformAdmin = false
): boolean {
  if (rule === "platformAdmin") return Boolean(platformAdmin);
  if (!role) return false;
  if (rule === "authenticated") return true;
  if (role === "owner") return true;
  if (rule === "owner") return false;
  if (role === "admin") return true;
  if (rule === "admin") return false;
  return Array.isArray(permissions) && permissions.includes(rule);
}

interface SessionContextValue {
  me: MeResponse | null;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => void;
  currentStore: StoreSummary | null;
  hasAccess: (rule: AccessRule) => boolean;
  switchStore: (storeId: string) => Promise<void>;
  createStore: (name: string) => Promise<void>;
  switchingStore: boolean;
  paymentNotice: string | null;
  clearPaymentNotice: () => void;
  suspendedNotice: string | null;
  clearSuspendedNotice: () => void;
  twoFactorNotice: string | null;
  twoFactorRedirectSeq: number;
  clearTwoFactorNotice: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [switchingStore, setSwitchingStore] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);
  const [suspendedNotice, setSuspendedNotice] = useState<string | null>(null);
  const [twoFactorNotice, setTwoFactorNotice] = useState<string | null>(null);
  const [twoFactorRedirectSeq, setTwoFactorRedirectSeq] = useState(0);
  const [authed, setAuthed] = useState(() => isAuthenticated());

  useEffect(() => {
    return subscribeAuthChange(() => {
      const next = isAuthenticated();
      setAuthed(next);
      if (!next) {
        setPaymentNotice(null);
        setSuspendedNotice(null);
        setTwoFactorNotice(null);
        setTwoFactorRedirectSeq(0);
      }
    });
  }, []);

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: api.getMe,
    enabled: authed,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        return false;
      }
      return failureCount < 1;
    },
  });

  useEffect(() => {
    return registerPaymentRequiredHandler((msg) => {
      setPaymentNotice(msg);
    });
  }, []);

  useEffect(() => {
    return registerSuspendedHandler((msg) => {
      setSuspendedNotice(msg);
    });
  }, []);

  useEffect(() => {
    return registerTwoFactorRequiredHandler((msg) => {
      setTwoFactorNotice(msg);
      setTwoFactorRedirectSeq((seq) => seq + 1);
    });
  }, []);

  useEffect(() => {
    if (meQuery.data?.twoFactorEnabled) {
      setTwoFactorNotice(null);
    }
  }, [meQuery.data?.twoFactorEnabled]);

  const currentStore = useMemo(() => {
    const data = meQuery.data;
    if (!data) return null;
    return (
      data.stores.find((s) => String(s._id) === String(data.storeId)) ??
      data.stores[0] ??
      null
    );
  }, [meQuery.data]);

  useEffect(() => {
    const data = meQuery.data;
    if (!data) return;
    setStoredUser({
      email: data.user?.email,
      name: data.user?.name,
      storeName: currentStore?.name ?? data.org?.name,
    });
  }, [meQuery.data, currentStore]);

  const hasAccess = useCallback(
    (rule: AccessRule) => {
      if (!meQuery.data) return rule === "authenticated";
      return checkAccess(
        meQuery.data.role,
        meQuery.data.permissions,
        rule,
        Boolean(meQuery.data.platformAdmin)
      );
    },
    [meQuery.data]
  );

  const switchStore = useCallback(
    async (storeId: string) => {
      if (!storeId || storeId === meQuery.data?.storeId) return;
      setSwitchingStore(true);
      try {
        const res = await api.switchStore(storeId);
        setToken(res.token);
        queryClient.clear();
        window.location.reload();
      } finally {
        setSwitchingStore(false);
      }
    },
    [meQuery.data?.storeId, queryClient]
  );

  const createStore = useCallback(
    async (name: string) => {
      const res = await api.createStore(name);
      setToken(res.token);
      queryClient.clear();
      window.location.reload();
    },
    [queryClient]
  );

  const refetch = useCallback(() => {
    void meQuery.refetch();
  }, [meQuery]);

  const clearPaymentNotice = useCallback(() => {
    setPaymentNotice(null);
  }, []);

  const clearSuspendedNotice = useCallback(() => {
    setSuspendedNotice(null);
  }, []);

  const clearTwoFactorNotice = useCallback(() => {
    setTwoFactorNotice(null);
  }, []);

  const value: SessionContextValue = {
    me: meQuery.data ?? null,
    isLoading: authed && meQuery.isPending,
    isError: authed && meQuery.isError,
    error: meQuery.error ?? null,
    refetch,
    currentStore,
    hasAccess,
    switchStore,
    createStore,
    switchingStore,
    paymentNotice,
    clearPaymentNotice,
    suspendedNotice,
    clearSuspendedNotice,
    twoFactorNotice,
    twoFactorRedirectSeq,
    clearTwoFactorNotice,
  };

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used inside SessionProvider");
  }
  return ctx;
}
