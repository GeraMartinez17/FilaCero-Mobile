import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const ACCESS_TOKEN_KEY = "filacero.access_token";
const REFRESH_TOKEN_KEY = "filacero.refresh_token";

export type StoredTokens = {
  accessToken: string | null;
  refreshToken: string | null;
};

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return typeof window === "undefined" ? null : window.localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function readTokens(): Promise<StoredTokens> {
  const [accessToken, refreshToken] = await Promise.all([
    getItem(ACCESS_TOKEN_KEY),
    getItem(REFRESH_TOKEN_KEY),
  ]);
  return { accessToken, refreshToken };
}

export function readAccessToken(): Promise<string | null> {
  return getItem(ACCESS_TOKEN_KEY);
}

export function readRefreshToken(): Promise<string | null> {
  return getItem(REFRESH_TOKEN_KEY);
}

export async function saveAccessToken(accessToken: string): Promise<void> {
  await setItem(ACCESS_TOKEN_KEY, accessToken);
}

export async function saveRefreshToken(refreshToken: string): Promise<void> {
  await setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export async function saveTokens(
  accessToken: string,
  refreshToken: string,
): Promise<void> {
  await saveRefreshToken(refreshToken);
  await saveAccessToken(accessToken);
}

export async function clearTokens(): Promise<void> {
  await Promise.all([
    deleteItem(ACCESS_TOKEN_KEY),
    deleteItem(REFRESH_TOKEN_KEY),
  ]);
}
