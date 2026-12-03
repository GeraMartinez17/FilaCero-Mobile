import { parseApiError } from "./client";

export type PageMeta = {
  page: number;
  per_page: number;
  total: number;
  last_page: number;
};

export type PaginatedResponse<T> = {
  data: T[];
  meta: PageMeta;
};

export function apiErrorMessage(error: unknown, fallback: string): string {
  const parsed = parseApiError(error);
  if (parsed.code === "NETWORK_ERROR") {
    return "No se pudo conectar con FilaCero. Revisa tu conexión e inténtalo de nuevo.";
  }
  if (parsed.code === "TOO_MANY_REQUESTS") {
    return "Hay demasiadas solicitudes. Espera un momento e inténtalo de nuevo.";
  }
  if (parsed.code === "UNAUTHENTICATED" || parsed.code === "TOKEN_EXPIRED") {
    return "Tu sesión ya no es válida. Inicia sesión de nuevo.";
  }
  return parsed.message || fallback;
}

export function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
