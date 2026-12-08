import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, View } from "react-native";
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
} from "@/components/ui";

export function FamilySetupScreen() {
  const colors = useAppColors();
  const { affiliate, skipFamilySetup, user } = useSession();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [skipLoading, setSkipLoading] = useState(false);

  async function joinFamily() {
    if (code.trim().length < 20) {
      setError("Informe o código de convite recebido.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await affiliate(code.trim());
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível vincular sua conta.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function continuePersonal() {
    setError("");
    setSkipLoading(true);
    try {
      await skipFamilySetup();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Não foi possível continuar com seu espaço pessoal.",
      );
    } finally {
      setSkipLoading(false);
    }
  }

  return (
    <Screen contentStyle={{ flexGrow: 1, justifyContent: "center" }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ gap: 24 }}
      >
        <BrandHeader />
        <PageTitle
          title={`Bem-vindo${user?.name ? `, ${user.name.split(" ")[0]}` : ""}`}
          subtitle="Sua conta está pronta. Quer vincular-se a um Núcleo Familiar?"
        />
        <Card>
          <Text style={{ color: colors.text, fontSize: 14, lineHeight: 21 }}>
            Você já tem um espaço pessoal. Se recebeu um convite, informe o código
            para compartilhar o espaço com sua família. A afiliação acontece após
            o cadastro e o login.
          </Text>
          {error ? <ErrorBanner message={error} /> : null}
          <Field
            label="Código de convite"
            value={code}
            onChangeText={setCode}
            placeholder="Cole o código recebido"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <PrimaryButton
            title="Vincular ao Núcleo Familiar"
            onPress={joinFamily}
            loading={loading}
            icon="account-multiple-plus-outline"
          />
          <PrimaryButton
            title="Continuar com meu espaço pessoal"
            onPress={continuePersonal}
            loading={skipLoading}
            variant="secondary"
          />
        </Card>
        <Text style={{ color: colors.muted, textAlign: "center", fontSize: 12 }}>
          O convite é válido por 24 horas e pode ser usado uma única vez.
        </Text>
      </KeyboardAvoidingView>
    </Screen>
  );
}
