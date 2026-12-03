import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { router } from "expo-router";
import { api, parseApiError, refreshIfExpiringSoon, restoreAccessTokenExpiry, setSessionExpiredHandler } from "../api/client";
import { clearTokens, readTokens, saveTokens } from "./tokenStorage";

export type ClientUser = {
  id: number;
  name: string;
  email: string;
  role: "client" | "admin" | "employee";
  phone: string | null;
  is_active?: boolean;
  created_at?: string;
};

export type ClientTicket = {
  id: number;
  number: number;
  code: string;
  status: "waiting" | "called" | "in_service" | "completed" | "cancelled" | "no_show" | "expired";
  queue_date: string;
  establishment: { id: number; name: string };
  service: { id: number; name: string; avg_duration_min: number };
  position: number | null;
  people_ahead: number | null;
  estimated_wait_min: number | null;
  created_at: string;
  attended_by_name: string | null;
};

type AuthResponse = {
  user: ClientUser;
  access_token: string;
  refresh_token: string;
  token_type: "Bearer";
  expires_in: number;
};

type DataEnvelope<T> = { data: T };
type AuthContextValue = {
  user: ClientUser | null;
  isReady: boolean;
  bootstrapError: string | null;
  activeTicketId: number | null;
  signIn: (values: { email: string; password: string }) => Promise<void>;
  register: (values: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    password_confirmation: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (values: { name: string; phone: string | null }) => Promise<ClientUser>;
  retryBootstrap: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

function assertClient(user: ClientUser): void {
  if (user.role !== "client") {
    const error = new Error("Esta aplicación es exclusiva para cuentas de cliente.");
    Object.assign(error, { code: "ROLE_NOT_ALLOWED" });
    throw error;
  }
}

async function fetchCurrentUser(): Promise<ClientUser> {
  const response = await api.get<DataEnvelope<{ user: ClientUser }>>("/auth/me");
  return response.data.data.user;
}

async function fetchActiveTickets(): Promise<ClientTicket[]> {
  const response = await api.get<DataEnvelope<ClientTicket[]>>("/tickets/me/active", {
    params: { page: 1, per_page: 50 },
  });
  return response.data.data;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ClientUser | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [activeTicketId, setActiveTicketId] = useState<number | null>(null);

  const bootstrap = useCallback(async () => {
    setIsReady(false);
    setBootstrapError(null);
    try {
      const tokens = await readTokens();
      if (!tokens.accessToken || !tokens.refreshToken) {
        await clearTokens();
        setUser(null);
        setActiveTicketId(null);
        return;
      }

      await restoreAccessTokenExpiry();
      await refreshIfExpiringSoon();
      const currentUser = await fetchCurrentUser();
      assertClient(currentUser);
      setUser(currentUser);
      const activeTickets = await fetchActiveTickets();
      setActiveTicketId(activeTickets[0]?.id ?? null);
    } catch (error) {
      const parsed = parseApiError(error);
      if (parsed.status === 401 || (error instanceof Error && "code" in error && error.code === "ROLE_NOT_ALLOWED")) {
        await clearTokens();
        setUser(null);
        setActiveTicketId(null);
      } else {
        setBootstrapError(
          parsed.code === "NETWORK_ERROR"
            ? "No se pudo conectar con FilaCero. Revisa tu conexión e inténtalo de nuevo."
            : parsed.message,
        );
      }
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      setActiveTicketId(null);
      router.replace("/(auth)/login");
    });
    void Promise.resolve().then(bootstrap);
    return () => setSessionExpiredHandler(null);
  }, [bootstrap]);

  const signIn = useCallback(async (values: { email: string; password: string }) => {
    const response = await api.post<DataEnvelope<AuthResponse>>("/auth/login", values);
    const session = response.data.data;
    assertClient(session.user);
    await saveTokens(session.access_token, session.refresh_token);
    setUser(session.user);
    setActiveTicketId(null);
    setBootstrapError(null);
  }, []);

  const register = useCallback(
    async (values: {
      name: string;
      email: string;
      phone?: string;
      password: string;
      password_confirmation: string;
    }) => {
      const response = await api.post<DataEnvelope<AuthResponse>>("/auth/register", {
        ...values,
        phone: values.phone || null,
      });
      const session = response.data.data;
      assertClient(session.user);
      await saveTokens(session.access_token, session.refresh_token);
      setUser(session.user);
      setActiveTicketId(null);
      setBootstrapError(null);
    },
    [],
  );

  const logout = useCallback(async () => {
    const tokens = await readTokens();
    try {
      if (tokens.refreshToken) {
        await api.post("/auth/logout", { refresh_token: tokens.refreshToken });
      }
    } finally {
      await clearTokens();
      setUser(null);
      setActiveTicketId(null);
      router.replace("/(auth)/login");
    }
  }, []);

  const updateUser = useCallback(
    async (values: { name: string; phone: string | null }) => {
      const response = await api.put<DataEnvelope<{ user: ClientUser }>>(
        "/users/me",
        values,
      );
      const updatedUser = response.data.data.user;
      setUser(updatedUser);
      return updatedUser;
    },
    [],
  );

  const value = useMemo(
    () => ({
      user,
      isReady,
      bootstrapError,
      activeTicketId,
      signIn,
      register,
      logout,
      updateUser,
      retryBootstrap: bootstrap,
    }),
    [
      user,
      isReady,
      bootstrapError,
      activeTicketId,
      signIn,
      register,
      logout,
      updateUser,
      bootstrap,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
