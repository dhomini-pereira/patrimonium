import React, { useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  Share,
  Switch,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ApiError, createFamilyInvitation } from "@/services/api";
import { useSession } from "@/store/SessionProvider";
import { useBiometricLock } from "@/store/BiometricLockProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { useAppColors } from "@/theme/colors";
import { formatDateTimeInSaoPaulo } from "@/utils/date";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { MoreStackParamList } from "@/navigation/types";
import {
  Card,
  ErrorBanner,
  Field,
  ModalBackdrop,
  PageTitle,
  PrimaryButton,
  Screen,
  SectionHeading,
} from "@/components/ui";

type Props = NativeStackScreenProps<MoreStackParamList, "More">;

export function MoreScreen({ navigation }: Props) {
  const colors = useAppColors();
  const { preference, setPreference } = useTheme();
  const { user, affiliate, signOut } = useSession();
  const { enabled: biometricEnabled, setEnabled: setBiometricEnabled } =
    useBiometricLock();
  const [error, setError] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [inviteExpiry, setInviteExpiry] = useState("");
  const [inviteLoading, setInviteLoading] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joinLoading, setJoinLoading] = useState(false);
  const [biometricError, setBiometricError] = useState("");

  async function toggleBiometricLock(enabled: boolean) {
    setBiometricError("");
    try {
      await setBiometricEnabled(enabled);
    } catch (requestError) {
      setBiometricError(
        requestError instanceof Error
          ? requestError.message
          : "Não foi possível atualizar o bloqueio biométrico.",
      );
    }
  }

  async function makeInvitation() {
    setError("");
    setInviteCode("");
    setInviteLoading(true);
    try {
      const invitation = await createFamilyInvitation();
      setInviteCode(invitation.code);
      setInviteExpiry(formatDateTimeInSaoPaulo(invitation.expiresAt));
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível criar o convite.",
      );
    } finally {
      setInviteLoading(false);
    }
  }

  async function shareInvitation() {
    try {
      await Share.share({
        message: `Use este código para entrar no meu Núcleo Familiar Patrimonium: ${inviteCode}. O convite expira em ${inviteExpiry}.`,
      });
    } catch {
      setError("Não foi possível abrir o compartilhamento do convite.");
    }
  }

  async function joinFamily() {
    if (joinCode.trim().length < 20) {
      setError("Informe o código de convite recebido.");
      return;
    }
    setError("");
    setJoinLoading(true);
    try {
      await affiliate(joinCode.trim());
      setJoinCode("");
      setJoinOpen(false);
      setInviteCode("");
      Alert.alert("Núcleo Familiar", "Sua conta foi vinculada com sucesso.");
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível vincular sua conta.",
      );
    } finally {
      setJoinLoading(false);
    }
  }

  async function logOut() {
    try {
      await signOut();
    } catch (requestError) {
      Alert.alert(
        "Sessão encerrada",
        requestError instanceof ApiError
          ? requestError.message
          : "A sessão foi encerrada neste dispositivo, mas não foi possível notificar a API.",
      );
    }
  }

  return (
    <Screen>
      <PageTitle title="Mais" subtitle="Sua conta e seu Núcleo Familiar." />
      {error ? <ErrorBanner message={error} /> : null}
      <Card style={{ flexDirection: "row", alignItems: "center" }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 999,
            backgroundColor: colors.primaryContainer,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: colors.primary, fontWeight: "600" }}>
            {user?.name
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase())
              .join("")}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: "600" }}>
            {user?.name}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{user?.email}</Text>
        </View>
      </Card>

      <SectionHeading title="Núcleo Familiar" />
      <Card>
        <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19 }}>
          Convide até uma pessoa para compartilhar o espaço financeiro ou use um
          código recebido para vincular sua conta.
        </Text>
        <PrimaryButton
          title="Criar convite"
          onPress={makeInvitation}
          loading={inviteLoading}
          icon="account-multiple-plus-outline"
        />
        {inviteCode ? (
          <View style={{ gap: 10 }}>
            <View
              style={{
                borderRadius: 8,
                backgroundColor: colors.surfaceSubtle,
                borderWidth: 1,
                borderColor: colors.border,
                padding: 12,
                gap: 4,
              }}
            >
              <Text style={{ color: colors.muted, fontSize: 11 }}>Código de convite</Text>
              <Text
                selectable
                style={{
                  color: colors.text,
                  fontSize: 14,
                  fontWeight: "600",
                  letterSpacing: 0.4,
                }}
              >
                {inviteCode}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 11 }}>
                Expira em {inviteExpiry} • uso único
              </Text>
            </View>
            <PrimaryButton
              title="Compartilhar convite"
              onPress={shareInvitation}
              variant="secondary"
              icon="share-variant-outline"
            />
          </View>
        ) : null}
        <PrimaryButton
          title="Tenho um código de convite"
          onPress={() => {
            setError("");
            setJoinOpen(true);
          }}
          variant="secondary"
          icon="account-multiple-outline"
        />
      </Card>

      <SectionHeading title="Módulos" />
      <Card style={{ gap: 0, paddingVertical: 0 }}>
        {(
          [
            ["Patrimônio", "Wealth", "chart-box-outline"],
            ["Metas", "Goals", "flag-outline"],
            ["Assinaturas", "Subscriptions", "autorenew"],
            ["Recorrências", "Recurrences", "calendar-sync"],
            ["Previsão", "Forecast", "chart-timeline-variant"],
            ["Calendário", "Calendar", "calendar-month-outline"],
            ["Saúde financeira", "FinancialHealth", "heart-pulse"],
            ["Análises", "Analytics", "chart-bar"],
            ["Relatórios", "Reports", "file-chart-outline"],
          ] as const
        ).map(([label, route, icon], index, modules) => (
            <Pressable
              key={route}
              accessibilityRole="button"
              onPress={() => navigation.navigate(route)}
              style={{
                minHeight: 50,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                borderBottomWidth: index === modules.length - 1 ? 0 : 1,
                borderBottomColor: colors.border,
              }}
            >
              <MaterialCommunityIcons
                name={icon}
                size={19}
                color={colors.muted}
              />
              <Text style={{ color: colors.textSubtle, fontSize: 13, flex: 1 }}>
                {label}
              </Text>
              <MaterialCommunityIcons name="chevron-right" size={18} color={colors.muted} />
            </Pressable>
          ))}
      </Card>

      <SectionHeading title="Segurança" />
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <MaterialCommunityIcons
            name="fingerprint"
            size={26}
            color={colors.primary}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>
              Bloqueio biométrico
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>
              Solicitar biometria ao abrir ou retornar ao app.
            </Text>
          </View>
          <Switch
            value={biometricEnabled}
            onValueChange={(value) => void toggleBiometricLock(value)}
            trackColor={{ false: colors.border, true: colors.primaryContainer }}
            thumbColor={biometricEnabled ? colors.action : colors.muted}
            accessibilityLabel="Ativar bloqueio biométrico"
          />
        </View>
        {biometricError ? (
          <Text style={{ color: colors.error, fontSize: 12 }}>
            {biometricError}
          </Text>
        ) : null}
        <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>
          A sessão permanece protegida neste dispositivo e expira após sete dias sem renovação.
        </Text>
      </Card>

      <SectionHeading title="Aparência" />
      <Card style={{ flexDirection: "row", gap: 8 }}>
        {(
          [
            ["automatic", "Automático"],
            ["light", "Claro"],
            ["dark", "Escuro"],
          ] as const
        ).map(([value, label]) => {
          const selected = preference === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                void setPreference(value).catch((themeError: unknown) => {
                  Alert.alert(
                    "Aparência",
                    themeError instanceof Error
                      ? themeError.message
                      : "Não foi possível salvar sua preferência.",
                  );
                });
              }}
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                minHeight: 40,
                borderRadius: 8,
                backgroundColor: selected ? colors.primaryContainer : colors.surface,
                borderWidth: 1,
                borderColor: selected ? colors.primary : colors.border,
              }}
            >
              <Text
                style={{
                  color: selected ? colors.primary : colors.textSubtle,
                  fontSize: 12,
                  fontWeight: selected ? "600" : "400",
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </Card>

      <Pressable
        accessibilityRole="button"
        onPress={() =>
          Alert.alert("Sair da conta", "Deseja encerrar sua sessão neste dispositivo?", [
            { text: "Cancelar", style: "cancel" },
            { text: "Sair", style: "destructive", onPress: () => void logOut() },
          ])
        }
        style={{
          minHeight: 46,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 8,
          flexDirection: "row",
          justifyContent: "center",
          alignItems: "center",
          gap: 8,
        }}
      >
        <MaterialCommunityIcons name="logout" size={18} color={colors.error} />
        <Text style={{ color: colors.error, fontSize: 14, fontWeight: "600" }}>
          Sair da conta
        </Text>
      </Pressable>

      <Modal
        visible={joinOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setJoinOpen(false)}
      >
        <ModalBackdrop
          onDismiss={() => setJoinOpen(false)}
          style={{
            justifyContent: "center",
            padding: 20,
            backgroundColor: "#00000066",
          }}
        >
          <Card>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: "600" }}>
                Vincular ao Núcleo Familiar
              </Text>
              <Pressable onPress={() => setJoinOpen(false)} accessibilityRole="button">
                <MaterialCommunityIcons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>
            <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
              A afiliação está disponível quando seu espaço pessoal ainda não tem
              lançamentos nem outros dados financeiros.
            </Text>
            {error ? <ErrorBanner message={error} /> : null}
            <Field
              label="Código de convite"
              value={joinCode}
              onChangeText={setJoinCode}
              placeholder="Cole o código recebido"
              autoCapitalize="none"
              autoCorrect={false}
            />
            <PrimaryButton
              title="Vincular conta"
              onPress={joinFamily}
              loading={joinLoading}
              icon="account-multiple-plus-outline"
            />
          </Card>
        </ModalBackdrop>
      </Modal>
    </Screen>
  );
}
