import axios, {
  create,
  isAxiosError,
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";
import { AppState } from "react-native";
import {
  clearTokens,
  readAccessToken,
  readRefreshToken,
  saveAccessToken,
  saveRefreshToken,
} from "../auth/tokenStorage";

const baseURL =
  process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:8000/api/v1";
const REFRESH_BEFORE_EXPIRY_MS = 2 * 60 * 1000;

type ApiErrorEnvelope = {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
  request_id?: string;
};

type RefreshResponse = {
  data: {
    access_token: string;
    refresh_token: string;
    token_type: "Bearer";
    expires_in: number;
  };
};

type RetryConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
};

export type ParsedApiError = {
  code: string;
  message: string;
  details: unknown;
  requestId: string | null;
  status: number | null;
};

export const api: AxiosInstance = create({
  baseURL,
  headers: { "Content-Type": "application/json" },
  withCredentials: false,
});

let accessTokenExpiresAt = 0;
let refreshInFlight: Promise<string> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

function expirationFromJwt(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload || typeof globalThis.atob !== "function") return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = globalThis.atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
    const exp: unknown = (JSON.parse(decoded) as { exp?: unknown }).exp;
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

export function parseApiError(error: unknown): ParsedApiError {
  const axiosError = isAxiosError<ApiErrorEnvelope>(error) ? error : null;
  const responseData = axiosError?.response?.data;
  return {
    code: responseData?.error?.code ?? "NETWORK_ERROR",
    message:
      responseData?.error?.message ??
      (error instanceof Error ? error.message : "Ocurrió un error inesperado."),
    details: responseData?.error?.details ?? null,
    requestId: responseData?.request_id ?? null,
    status: axiosError?.response?.status ?? null,
  };
}

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

function handleExpiredSession(): void {
  accessTokenExpiresAt = 0;
  sessionExpiredHandler?.();
}

async function storeSession(
  accessToken: string,
  refreshToken: string,
  expiresIn: number,
): Promise<void> {
  // Refresh tokens rotate: persist the replacement before making its access token usable.
  await saveRefreshToken(refreshToken);
  await saveAccessToken(accessToken);
  accessTokenExpiresAt = Date.now() + expiresIn * 1000;
}

export async function restoreAccessTokenExpiry(): Promise<void> {
  const accessToken = await readAccessToken();
  accessTokenExpiresAt = accessToken ? expirationFromJwt(accessToken) ?? 0 : 0;
}

async function requestRefresh(): Promise<string> {
  const refreshToken = await readRefreshToken();
  if (!refreshToken) {
    await clearTokens();
    handleExpiredSession();
    throw new Error("No hay una sesión que se pueda renovar.");
  }

  try {
    const response = await axios.post<RefreshResponse>(
      `${baseURL}/auth/refresh`,
      { refresh_token: refreshToken },
      { headers: { "Content-Type": "application/json" }, withCredentials: false },
    );
    const { access_token, refresh_token, expires_in } = response.data.data;
    await storeSession(access_token, refresh_token, expires_in);
    return access_token;
  } catch (error) {
    if (parseApiError(error).status === 401) {
      await clearTokens();
      handleExpiredSession();
    }
    throw error;
  }
}

export async function refreshAccessToken(failedAccessToken?: string): Promise<string> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const currentAccessToken = await readAccessToken();
    if (
      currentAccessToken &&
      currentAccessToken !== failedAccessToken &&
      (accessTokenExpiresAt === 0 || accessTokenExpiresAt > Date.now())
    ) {
      return currentAccessToken;
    }
    return requestRefresh();
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

export async function refreshIfExpiringSoon(): Promise<boolean> {
  const accessToken = await readAccessToken();
  const refreshToken = await readRefreshToken();
  if (!accessToken || !refreshToken) return false;

  if (accessTokenExpiresAt === 0) {
    accessTokenExpiresAt = expirationFromJwt(accessToken) ?? 0;
  }
  if (
    accessTokenExpiresAt === 0 ||
    accessTokenExpiresAt - Date.now() <= REFRESH_BEFORE_EXPIRY_MS
  ) {
    await refreshAccessToken(accessToken);
    return true;
  }
  return false;
}

api.interceptors.request.use(async (config) => {
  const url = config.url ?? "";
  const isPublicAuth = /^\/?auth\/(login|register|refresh)$/.test(url);
  if (!isPublicAuth) {
    const token = await readAccessToken();
    if (token) config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorEnvelope>) => {
    const config = error.config as RetryConfig | undefined;
    if (
      error.response?.status !== 401 ||
      error.response.data?.error?.code !== "TOKEN_EXPIRED" ||
      !config ||
      config._retry
    ) {
      return Promise.reject(error);
    }

    config._retry = true;
    const authorization = config.headers.get("Authorization");
    const failedToken =
      typeof authorization === "string" && authorization.startsWith("Bearer ")
        ? authorization.slice("Bearer ".length)
        : undefined;
    try {
      const newAccessToken = await refreshAccessToken(failedToken);
      config.headers.set("Authorization", `Bearer ${newAccessToken}`);
      return api.request(config);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);

let previousAppState: string = AppState.currentState ?? "active";
AppState.addEventListener("change", (nextAppState) => {
  const returnedToForeground =
    previousAppState !== "active" && nextAppState === "active";
  previousAppState = nextAppState;

  if (returnedToForeground) {
    void refreshIfExpiringSoon().catch((error: unknown) => {
      if (parseApiError(error).status !== 401) {
        console.warn("No se pudo renovar la sesión al volver a la app.", parseApiError(error));
      }
    });
  }
});
