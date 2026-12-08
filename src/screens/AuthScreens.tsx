import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ApiError } from "@/services/api";
import { useAppColors } from "@/theme/colors";
import { useSession } from "@/store/SessionProvider";
import {
  BrandHeader,
  Card,
  ErrorBanner,
  Field,
  PageTitle,
  PrimaryButton,
  Screen,
  ThemeButton,
} from "@/components/ui";
import type { LoginScreenProps, RegisterScreenProps } from "@/navigation/types";

export function LoginScreen({ navigation }: LoginScreenProps) {
  const colors = useAppColors();
  const { signIn } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError("Informe seu e-mail e sua senha.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      await signIn(normalizedEmail, password);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível entrar. Tente novamente.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen contentStyle={{ flexGrow: 1, justifyContent: "center" }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ gap: 24 }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <BrandHeader />
          <ThemeButton />
        </View>
        <View style={{ gap: 20 }}>
          <PageTitle
            title="Acessar conta"
            subtitle="Entre com seu e-mail e senha."
          />
          <Card>
            {error ? <ErrorBanner message={error} /> : null}
            <Field
              label="E-mail"
              value={email}
              onChangeText={setEmail}
              placeholder="seu@email.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
            />
            <Field
              label="Senha"
              value={password}
              onChangeText={setPassword}
              placeholder="Sua senha"
              secureTextEntry={!showPassword}
              autoComplete="password"
              textContentType="password"
              returnKeyType="done"
              onSubmitEditing={submit}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowPassword((value) => !value)}
              style={{ alignSelf: "flex-end", flexDirection: "row", gap: 6 }}
            >
              <MaterialCommunityIcons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={17}
                color={colors.muted}
              />
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {showPassword ? "Ocultar senha" : "Mostrar senha"}
              </Text>
            </Pressable>
            <PrimaryButton title="Entrar" onPress={submit} loading={loading} />
            <Text
              style={{
                color: colors.muted,
                fontSize: 12,
                lineHeight: 18,
                textAlign: "center",
              }}
            >
              A redefinição de senha é feita pelo gerenciamento da conta.
            </Text>
          </Card>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <Text style={{ color: colors.muted, fontSize: 14 }}>
              Ainda não tem conta?{" "}
            </Text>
            <Pressable onPress={() => navigation.navigate("Register")}>
              <Text style={{ color: colors.action, fontSize: 14, fontWeight: "600" }}>
                Criar conta
              </Text>
            </Pressable>
          </View>
        </View>
        <Text style={{ color: colors.muted, textAlign: "center", fontSize: 12 }}>
          Patrimonium • Ambiente privado familiar
        </Text>
      </KeyboardAvoidingView>
    </Screen>
  );
}

export function RegisterScreen({ navigation }: RegisterScreenProps) {
  const colors = useAppColors();
  const { signUp } = useSession();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    const normalizedEmail = email.trim().toLowerCase();
    if (name.trim().length < 2) {
      setError("Informe seu nome completo.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Informe um endereço de e-mail válido.");
      return;
    }
    if (password.length < 8) {
      setError("Sua senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      await signUp(name.trim(), normalizedEmail, password);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível criar a conta. Tente novamente.",
      );
    } finally {
      setLoading(false);
    }
  }

  const strength = password.length >= 12 ? 3 : password.length >= 8 ? 2 : password ? 1 : 0;
  const strengthLabel = ["Força da senha", "Fraca", "Média", "Forte"][strength];
  const strengthColor =
    strength === 3 ? colors.success : strength === 2 ? colors.gold : colors.error;

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ gap: 20 }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
          >
            <MaterialCommunityIcons name="arrow-left" size={19} color={colors.action} />
            <Text style={{ color: colors.action, fontSize: 13, fontWeight: "600" }}>
              Voltar ao login
            </Text>
          </Pressable>
          <ThemeButton />
        </View>
        <View style={{ gap: 20 }}>
          <View
            style={{
              alignSelf: "flex-start",
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: colors.goldContainer,
            }}
          >
            <Text style={{ color: colors.onGoldContainer, fontSize: 11, fontWeight: "500" }}>
              Cadastro privado • Máx. 2 contas por núcleo
            </Text>
          </View>
          <PageTitle
            title="Criar conta"
            subtitle="Cadastro direto, sem confirmação por e-mail."
          />
          <Card>
            {error ? <ErrorBanner message={error} /> : null}
            <Field
              label="Nome completo"
              value={name}
              onChangeText={setName}
              placeholder="ex.: Mariana Oliveira"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
            />
            <Field
              label="E-mail"
              value={email}
              onChangeText={setEmail}
              placeholder="seu@email.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
            />
            <Field
              label="Senha"
              value={password}
              onChangeText={setPassword}
              placeholder="Crie uma senha (mínimo 8 caracteres)"
              secureTextEntry={!showPassword}
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="next"
            />
            <View style={{ gap: 6 }}>
              <View
                accessibilityLabel={strengthLabel}
                style={{ height: 5, borderRadius: 999, backgroundColor: colors.border }}
              >
                <View
                  style={{
                    width: `${(strength / 3) * 100}%`,
                    height: 5,
                    borderRadius: 999,
                    backgroundColor: strengthColor,
                  }}
                />
              </View>
              <Text style={{ color: colors.muted, fontSize: 11 }}>{strengthLabel}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowPassword((value) => !value)}
              style={{ alignSelf: "flex-end", flexDirection: "row", gap: 6 }}
            >
              <MaterialCommunityIcons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={17}
                color={colors.muted}
              />
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {showPassword ? "Ocultar senha" : "Mostrar senha"}
              </Text>
            </Pressable>
            <Field
              label="Confirmar senha"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Repita sua senha"
              secureTextEntry={!showPassword}
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="done"
              onSubmitEditing={submit}
            />
            <PrimaryButton
              title="Criar conta"
              onPress={submit}
              loading={loading}
            />
            <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
              A vinculação a um Núcleo Familiar pode ser feita depois que você entrar.
            </Text>
          </Card>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <Text style={{ color: colors.muted, fontSize: 14 }}>Já possui conta? </Text>
            <Pressable onPress={() => navigation.navigate("Login")}>
              <Text style={{ color: colors.action, fontSize: 14, fontWeight: "600" }}>
                Entrar
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
