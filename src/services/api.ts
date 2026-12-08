import Constants from "expo-constants";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const SESSION_KEY = "patrimonium-session";
const configuredApiUrl =
  process.env.EXPO_PUBLIC_API_URL ?? Constants.expoConfig?.extra?.apiUrl;
const defaultApiUrl =
  Platform.OS === "android" ? "http://10.0.2.2:3333" : "http://localhost:3333";
const API_URL = (configuredApiUrl || defaultApiUrl).replace(/\/+$/, "");

export function getSocketUrl(): string {
  return process.env.EXPO_PUBLIC_SOCKET_URL ?? API_URL;
}

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface StoredSession {
  user: User;
  familyId: string;
  accessToken: string;
  refreshToken: string;
  needsFamilySetup: boolean;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function readSession(): Promise<StoredSession | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as StoredSession;
  } catch {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    return null;
  }
}

export async function saveSession(session: StoredSession): Promise<void> {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(SESSION_KEY);
}

let sessionExpiredHandler: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

async function expireSession(): Promise<void> {
  try {
    await clearSession();
  } finally {
    sessionExpiredHandler?.();
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;

  const responseText = await response.text();
  let payload: unknown;
  try {
    payload = responseText ? JSON.parse(responseText) : undefined;
  } catch {
    throw new ApiError("A API retornou uma resposta inválida.", response.status);
  }

  if (!response.ok) {
    const body = payload as
      | { error?: { code?: string; message?: string }; message?: string }
      | undefined;
    throw new ApiError(
      body?.error?.message ??
        body?.message ??
        "Não foi possível concluir a solicitação.",
      response.status,
      body?.error?.code,
    );
  }
  return payload as T;
}

async function fetchApi(
  path: string,
  init: RequestInit,
  accessToken?: string,
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  try {
    return await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError(
        `Não foi possível conectar à API (${API_URL}). Verifique o endereço e a rede.`,
      );
    }
    throw error;
  }
}

let refreshInProgress: Promise<StoredSession> | null = null;

async function refreshSession(): Promise<StoredSession> {
  if (!refreshInProgress) {
    refreshInProgress = (async () => {
      const current = await readSession();
      if (!current) throw new ApiError("Sua sessão expirou. Entre novamente.", 401);

      const response = await fetchApi("/api/v1/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      const refreshed = await parseResponse<
        Pick<StoredSession, "user" | "accessToken" | "refreshToken"> & {
          familyId?: string;
        }
      >(response);
      const next = {
        ...current,
        ...refreshed,
        familyId: refreshed.familyId ?? current.familyId,
      };
      await saveSession(next);
      return next;
    })().finally(() => {
      refreshInProgress = null;
    });
  }
  return refreshInProgress;
}

export async function publicRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetchApi(path, init);
  return parseResponse<T>(response);
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const session = await readSession();
  const response = await fetchApi(path, init, session?.accessToken);
  if (response.status !== 401 || !session) return parseResponse<T>(response);

  try {
    const refreshed = await refreshSession();
    const retry = await fetchApi(path, init, refreshed.accessToken);
    if (retry.status === 401) {
      throw new ApiError("Sua sessão expirou. Entre novamente.", 401);
    }
    return parseResponse<T>(retry);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    throw error;
  }
}

export async function authenticate(
  endpoint: "/api/v1/auth/login" | "/api/v1/auth/register",
  body: Record<string, string>,
): Promise<Omit<StoredSession, "needsFamilySetup">> {
  return publicRequest(endpoint, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function affiliateWithFamily(code: string): Promise<void> {
  const response = await apiRequest<{
    data: { familyId: string; accessToken: string };
  }>("/api/v1/family/affiliations", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
  const current = await readSession();
  if (!current) throw new ApiError("Entre novamente para vincular sua conta.", 401);
  await saveSession({
    ...current,
    familyId: response.data.familyId,
    accessToken: response.data.accessToken,
    needsFamilySetup: false,
  });
}

export async function createFamilyInvitation(): Promise<{
  code: string;
  expiresAt: string;
}> {
  const response = await apiRequest<{
    data: { code: string; expiresAt: string };
  }>("/api/v1/family/invitations", { method: "POST" });
  return response.data;
}

export async function restoreSession(): Promise<StoredSession | null> {
  const current = await readSession();
  if (!current) return null;

  try {
    const response = await apiRequest<{
      user: User;
      familyId: string;
    }>("/api/v1/auth/me");
    const restored = { ...current, ...response };
    await saveSession(restored);
    return restored;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await clearSession();
      return null;
    }
    return current;
  }
}
