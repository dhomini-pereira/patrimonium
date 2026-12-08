import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  AppState,
  Pressable,
  Text,
  View,
} from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAppColors } from "@/theme/colors";
import { useSession } from "@/store/SessionProvider";

const preferenceKey = "patrimonium.biometric-lock.enabled";

interface BiometricLockContextValue {
  enabled: boolean;
  setEnabled(enabled: boolean): Promise<void>;
}

const BiometricLockContext = createContext<BiometricLockContextValue | null>(null);

function lockError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Não foi possível acessar a autenticação biométrica.";
}

export function BiometricLockProvider({
  children,
}: React.PropsWithChildren) {
  const colors = useAppColors();
  const { user, isLoading } = useSession();
  const [enabled, setEnabledState] = useState(false);
  const [preferenceLoaded, setPreferenceLoaded] = useState(false);
  const [preferenceError, setPreferenceError] = useState("");
  const [authenticatedUserId, setAuthenticatedUserId] = useState<string | null>(null);
  const [authenticating, setAuthenticating] = useState(false);
  const [authenticationError, setAuthenticationError] = useState("");
  const authenticationInProgress = useRef(false);
  const userId = user?.id ?? null;

  const loadPreference = useCallback(async () => {
    setPreferenceError("");
    try {
      const saved = await SecureStore.getItemAsync(preferenceKey);
      setEnabledState(saved === "true");
      setPreferenceLoaded(true);
    } catch (error) {
      setPreferenceError(lockError(error));
    }
  }, []);

  useEffect(() => {
    void loadPreference();
  }, [loadPreference]);

  const authenticate = useCallback(async () => {
    if (authenticationInProgress.current) return false;
    authenticationInProgress.current = true;
    setAuthenticating(true);
    setAuthenticationError("");
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Desbloquear Patrimonium",
        cancelLabel: "Cancelar",
      });
      if (!result.success) {
        setAuthenticationError(
          result.error === "user_cancel"
            ? "Autenticação cancelada. Toque para tentar novamente."
            : "Não foi possível confirmar sua identidade. Tente novamente.",
        );
        return false;
      }
      setAuthenticatedUserId(userId);
      return true;
    } catch (error) {
      setAuthenticationError(lockError(error));
      return false;
    } finally {
      authenticationInProgress.current = false;
      setAuthenticating(false);
    }
  }, [userId]);

  useEffect(() => {
    if (!preferenceLoaded || isLoading) return;
    if (!userId || !enabled) {
      setAuthenticatedUserId(null);
      return;
    }
    if (authenticatedUserId !== userId) void authenticate();
  }, [
    authenticatedUserId,
    authenticate,
    enabled,
    isLoading,
    preferenceLoaded,
    userId,
  ]);

  useEffect(() => {
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener("change", (nextState) => {
      const wasBackgrounded =
        previousState === "background" || previousState === "inactive";
      previousState = nextState;
      if (!enabled || !userId) return;
      if (nextState !== "active") {
        setAuthenticatedUserId(null);
      } else if (wasBackgrounded) {
        setAuthenticatedUserId(null);
        void authenticate();
      }
    });
    return () => subscription.remove();
  }, [authenticate, enabled, userId]);

  const setEnabled = useCallback(
    async (nextEnabled: boolean) => {
      if (nextEnabled) {
        if (!(await LocalAuthentication.hasHardwareAsync())) {
          throw new Error("Este dispositivo não possui biometria compatível.");
        }
        if (!(await LocalAuthentication.isEnrolledAsync())) {
          throw new Error("Cadastre uma biometria nas configurações do dispositivo primeiro.");
        }
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: "Ativar bloqueio biométrico",
          cancelLabel: "Cancelar",
        });
        if (!result.success) {
          throw new Error("A autenticação foi cancelada; o bloqueio não foi ativado.");
        }
        await SecureStore.setItemAsync(preferenceKey, "true");
        setEnabledState(true);
        setAuthenticatedUserId(userId);
        setAuthenticationError("");
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Confirmar desativação do bloqueio",
        cancelLabel: "Cancelar",
      });
      if (!result.success) {
        throw new Error("A autenticação foi cancelada; o bloqueio continua ativado.");
      }
      await SecureStore.deleteItemAsync(preferenceKey);
      setEnabledState(false);
      setAuthenticatedUserId(null);
      setAuthenticationError("");
    },
    [userId],
  );

  const value = useMemo(
    () => ({ enabled, setEnabled }),
    [enabled, setEnabled],
  );

  if (!preferenceLoaded) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          backgroundColor: colors.background,
          padding: 24,
        }}
      >
        {preferenceError ? (
          <>
            <Text style={{ color: colors.error, textAlign: "center" }}>
              Não foi possível carregar a configuração do bloqueio biométrico:{" "}
              {preferenceError}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => void loadPreference()}
              style={{
                minHeight: 44,
                paddingHorizontal: 18,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.action,
              }}
            >
              <Text style={{ color: colors.onAction, fontWeight: "600" }}>
                Tentar novamente
              </Text>
            </Pressable>
          </>
        ) : (
          <ActivityIndicator size="large" color={colors.action} />
        )}
      </View>
    );
  }

  if (
    !isLoading &&
    userId &&
    enabled &&
    authenticatedUserId !== userId
  ) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 18,
          padding: 28,
          backgroundColor: colors.background,
        }}
      >
        <View
          style={{
            width: 76,
            height: 76,
            borderRadius: 38,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.primaryContainer,
          }}
        >
          <MaterialCommunityIcons
            name="fingerprint"
            size={42}
            color={colors.primary}
          />
        </View>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: "700" }}>
          Patrimonium bloqueado
        </Text>
        <Text style={{ color: colors.muted, textAlign: "center", lineHeight: 20 }}>
          Confirme sua identidade para acessar suas informações financeiras.
        </Text>
        {authenticationError ? (
          <Text style={{ color: colors.error, textAlign: "center" }}>
            {authenticationError}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          disabled={authenticating}
          onPress={() => void authenticate()}
          style={{
            minHeight: 48,
            minWidth: 190,
            paddingHorizontal: 20,
            borderRadius: 12,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 9,
            backgroundColor: colors.action,
            opacity: authenticating ? 0.75 : 1,
          }}
        >
          {authenticating ? (
            <ActivityIndicator color={colors.onAction} />
          ) : (
            <MaterialCommunityIcons
              name="lock-open-variant-outline"
              size={19}
              color={colors.onAction}
            />
          )}
          <Text style={{ color: colors.onAction, fontSize: 14, fontWeight: "600" }}>
            {authenticating ? "Aguardando biometria" : "Desbloquear"}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <BiometricLockContext.Provider value={value}>
      {children}
    </BiometricLockContext.Provider>
  );
}

export function useBiometricLock() {
  const value = useContext(BiometricLockContext);
  if (!value) {
    throw new Error("useBiometricLock precisa estar dentro de BiometricLockProvider.");
  }
  return value;
}
