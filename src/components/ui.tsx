import React from "react";
import {
  ActivityIndicator,
  Alert,
  PanResponder,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type GestureResponderEvent,
  View,
  type TextInputProps,
  type ViewProps,
} from "react-native";
import {
  useNavigation,
  type NavigationProp,
  type ParamListBase,
} from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAppColors } from "@/theme/colors";
import { useTheme } from "@/theme/ThemeProvider";
import type { MainTabParamList } from "@/navigation/types";

const mainTabOrder: ReadonlyArray<keyof MainTabParamList> = [
  "Home",
  "Transactions",
  "AddTransaction",
  "Cards",
  "More",
];

export function Screen({
  children,
  contentStyle,
  refreshing = false,
  onRefresh,
}: React.PropsWithChildren<{
  contentStyle?: ViewProps["style"];
  refreshing?: boolean;
  onRefresh?: () => void;
}>) {
  const colors = useAppColors();
  const navigation = useNavigation<NavigationProp<MainTabParamList>>();
  const swipeResponder = React.useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_event, gesture) => {
          const currentState = navigation.getState();
          const tabNavigation =
            currentState.type === "tab"
              ? navigation
              : navigation.getParent<NavigationProp<ParamListBase>>();
          return (
            tabNavigation?.getState().type === "tab" &&
            Math.abs(gesture.dx) > 24 &&
            Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.25
          );
        },
        onPanResponderRelease: (_event, gesture) => {
          if (Math.abs(gesture.dx) < 70) return;
          const currentState = navigation.getState();
          const tabNavigation =
            currentState.type === "tab"
              ? navigation
              : navigation.getParent<NavigationProp<MainTabParamList>>();
          if (!tabNavigation || tabNavigation.getState().type !== "tab") return;
          const activeRoute = tabNavigation
            .getState()
            .routes[tabNavigation.getState().index]?.name;
          const activeIndex = mainTabOrder.indexOf(
            activeRoute as keyof MainTabParamList,
          );
          const nextIndex = activeIndex + (gesture.dx < 0 ? 1 : -1);
          const nextRoute = mainTabOrder[nextIndex];
          if (nextRoute) tabNavigation.navigate(nextRoute);
        },
      }),
    [navigation],
  );
  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        {...swipeResponder.panHandlers}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.action}
              colors={[colors.action]}
            />
          ) : undefined
        }
        contentContainerStyle={[styles.screenContent, contentStyle]}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function BrandHeader({ subtitle }: { subtitle?: string }) {
  const colors = useAppColors();
  return (
    <View style={styles.brandRow}>
      <View style={[styles.brandMark, { backgroundColor: colors.primary }]}>
        <MaterialCommunityIcons
          name="shield-star-outline"
          size={23}
          color={colors.gold}
        />
      </View>
      <View>
        <Text style={[styles.brandTitle, { color: colors.text }]}>Patrimonium</Text>
        <Text style={[styles.brandSubtitle, { color: colors.muted }]}>
          {subtitle ?? "Seu patrimônio, sob controle."}
        </Text>
      </View>
    </View>
  );
}

export function ThemeButton() {
  const colors = useAppColors();
  const { dark, toggleTheme } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dark ? "Ativar tema claro" : "Ativar tema escuro"}
      onPress={() => {
        void toggleTheme().catch((error: unknown) => {
          Alert.alert(
            "Aparência",
            error instanceof Error
              ? error.message
              : "Não foi possível salvar a preferência de tema.",
          );
        });
      }}
      style={{
        width: 36,
        height: 36,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 999,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      <MaterialCommunityIcons
        name={dark ? "white-balance-sunny" : "moon-waning-crescent"}
        size={18}
        color={colors.text}
      />
    </Pressable>
  );
}

export function PageTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.pageTitle}>
      <Text style={[styles.headline, { color: colors.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

export function BackPageTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  const colors = useAppColors();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        onPress={() => navigation.goBack()}
        hitSlop={8}
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
        }}
      >
        <MaterialCommunityIcons name="arrow-left" size={19} color={colors.text} />
      </Pressable>
      <PageTitle title={title} subtitle={subtitle} />
    </View>
  );
}

export function Card({
  children,
  style,
}: React.PropsWithChildren<{ style?: ViewProps["style"] }>) {
  const colors = useAppColors();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Field({
  label,
  error,
  ...inputProps
}: TextInputProps & { label: string; error?: string }) {
  const colors = useAppColors();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <TextInput
        {...inputProps}
        placeholderTextColor={colors.muted}
        style={[
          styles.input,
          {
            color: colors.text,
            backgroundColor: colors.background,
            borderColor: error ? colors.error : colors.border,
          },
        ]}
      />
      {error ? (
        <Text style={[styles.fieldError, { color: colors.error }]}>{error}</Text>
      ) : null}
    </View>
  );
}

export function ModalBackdrop({
  children,
  onDismiss,
  style,
}: React.PropsWithChildren<{
  onDismiss: () => void;
  style?: ViewProps["style"];
}>) {
  const stopPropagation = (event: GestureResponderEvent) => {
    event.stopPropagation();
  };
  return (
    <View style={[StyleSheet.absoluteFill, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fechar janela"
        onPress={onDismiss}
        style={StyleSheet.absoluteFill}
      />
      <Pressable onPress={stopPropagation} style={{ alignSelf: "stretch" }}>
        {children}
      </Pressable>
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading,
  disabled,
  icon,
  variant = "primary",
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  variant?: "primary" | "secondary";
}) {
  const colors = useAppColors();
  const isSecondary = variant === "secondary";
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: isSecondary ? colors.primaryContainer : colors.action,
          opacity: pressed || disabled ? 0.78 : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={isSecondary ? colors.primary : colors.onAction} />
      ) : (
        <View style={styles.buttonContent}>
          {icon ? (
            <MaterialCommunityIcons
              name={icon}
              size={19}
              color={isSecondary ? colors.primary : colors.onAction}
            />
          ) : null}
          <Text
            style={[
              styles.buttonText,
              { color: isSecondary ? colors.primary : colors.onAction },
            ]}
          >
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  const colors = useAppColors();
  return (
    <View
      accessibilityRole="alert"
      style={[styles.errorBanner, { backgroundColor: colors.errorContainer }]}
    >
      <MaterialCommunityIcons name="alert-circle-outline" size={18} color={colors.error} />
      <Text style={[styles.errorText, { color: colors.error }]}>{message}</Text>
    </View>
  );
}

export function SectionHeading({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  const colors = useAppColors();
  return (
    <View style={styles.sectionHeading}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction} accessibilityRole="button">
          <Text style={[styles.actionText, { color: colors.action }]}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screenContent: { flexGrow: 1, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 28, gap: 20 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 40, height: 40, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  brandTitle: { fontSize: 18, fontWeight: "600" },
  brandSubtitle: { fontSize: 12, marginTop: 2 },
  pageTitle: { gap: 4 },
  headline: { fontSize: 24, lineHeight: 32, fontWeight: "600" },
  subtitle: { fontSize: 14, lineHeight: 20 },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  field: { gap: 6 },
  label: { fontSize: 12, lineHeight: 16, fontWeight: "600" },
  input: { height: 46, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 14 },
  fieldError: { fontSize: 12 },
  button: { minHeight: 46, borderRadius: 8, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  buttonContent: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  buttonText: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  errorBanner: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 8, padding: 12 },
  errorText: { flex: 1, fontSize: 12, lineHeight: 17 },
  sectionHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: "600" },
  actionText: { fontSize: 13, fontWeight: "600" },
});
