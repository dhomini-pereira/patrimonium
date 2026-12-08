import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { apiRequest, ApiError } from "@/services/api";
import { DatePickerField } from "@/components/DatePickerField";
import { useAppColors } from "@/theme/colors";
import { Card, ErrorBanner, Field, PageTitle, PrimaryButton, Screen } from "@/components/ui";
import {
  formatDateInSaoPaulo,
  parseBrazilianDate,
  todayDateKeyInSaoPaulo,
} from "@/utils/date";
import type { MainTabScreenProps } from "@/navigation/types";

type TransactionKind = "income" | "expense";

function normalizeAmount(value: string): string | null {
  const normalized = value.trim().replace(",", ".");
  const [whole] = normalized.split(".");
  if (
    !/^\d{1,17}(?:\.\d{1,2})?$/.test(normalized) ||
    !whole ||
    Number(normalized) <= 0
  ) {
    return null;
  }
  return normalized;
}

export function NewTransactionScreen({
  navigation,
}: MainTabScreenProps<"AddTransaction">) {
  const colors = useAppColors();
  const [kind, setKind] = useState<TransactionKind>("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [occurredOn, setOccurredOn] = useState(() =>
    formatDateInSaoPaulo(todayDateKeyInSaoPaulo()),
  );
  const [installmentPlan, setInstallmentPlan] = useState(false);
  const [installmentCount, setInstallmentCount] = useState("2");
  const [recurrence, setRecurrence] = useState(false);
  const [businessDayNumber, setBusinessDayNumber] = useState(5);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    const decimalAmount = normalizeAmount(amount);
    const apiDate = parseBrazilianDate(occurredOn);
    if (!description.trim()) {
      setError("Informe a descrição do lançamento.");
      return;
    }
    if (!decimalAmount) {
      setError("Informe um valor maior que zero, com até duas casas decimais.");
      return;
    }
    if (!apiDate) {
      setError("Informe uma data válida no formato DD/MM/AAAA.");
      return;
    }

    setError("");
    setLoading(true);
    try {
      if (recurrence) {
        await apiRequest("/api/v1/transaction-recurrences", {
          method: "POST",
          body: JSON.stringify({
            kind,
            name: description.trim(),
            amount: decimalAmount,
            businessDayNumber,
            startsOn: apiDate,
          }),
        });
      } else if (installmentPlan) {
        const count = Number(installmentCount);
        if (!Number.isInteger(count) || count < 2 || count > 360) {
          setError("Informe uma quantidade de parcelas entre 2 e 360.");
          return;
        }
        await apiRequest("/api/v1/installment-plans", {
          method: "POST",
          body: JSON.stringify({
            kind,
            name: description.trim(),
            amount: decimalAmount,
            count,
            firstDueOn: apiDate,
          }),
        });
      } else {
        await apiRequest("/api/v1/transactions", {
          method: "POST",
          body: JSON.stringify({
            kind,
            description: description.trim(),
            amount: decimalAmount,
            occurredOn: apiDate,
            status: "confirmed",
          }),
        });
      }
      setDescription("");
      setAmount("");
      setInstallmentPlan(false);
      setInstallmentCount("2");
      setRecurrence(false);
      setBusinessDayNumber(5);
      navigation.navigate("Transactions");
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível registrar o lançamento.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ gap: 20 }}
      >
        <PageTitle
          title="Novo lançamento"
          subtitle="Registre uma receita ou despesa confirmada."
        />
        <Card>
          {error ? <ErrorBanner message={error} /> : null}
          <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600" }}>
            Tipo de lançamento
          </Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
          {(
            [
              ["expense", "Despesa", "arrow-down"],
              ["income", "Receita", "arrow-up"],
            ] as const
          ).map(([value, label, icon]) => {
            const selected = kind === value;
            const tint = value === "income" ? colors.success : colors.error;
            return (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setKind(value)}
                style={{
                  flex: 1,
                  minHeight: 44,
                  borderWidth: 1,
                  borderColor: selected ? tint : colors.border,
                  borderRadius: 8,
                  backgroundColor: selected
                    ? value === "income"
                      ? colors.successContainer
                      : colors.errorContainer
                    : colors.surface,
                  flexDirection: "row",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 7,
                }}
              >
                <MaterialCommunityIcons
                  name={icon}
                  size={17}
                  color={selected ? tint : colors.muted}
                />
                <Text style={{ color: selected ? tint : colors.text, fontSize: 13, fontWeight: "600" }}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
          </View>
          <Field
            label="Descrição"
            value={description}
            onChangeText={setDescription}
            placeholder="ex.: Mercado"
            maxLength={500}
            returnKeyType="next"
          />
          <Field
            label="Valor"
            value={amount}
            onChangeText={setAmount}
            placeholder="0,00"
            keyboardType="decimal-pad"
            returnKeyType="next"
          />
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: installmentPlan }}
            onPress={() => {
              setInstallmentPlan((enabled) => !enabled);
              setRecurrence(false);
            }}
            style={{ flexDirection: "row", alignItems: "center", gap: 9 }}
          >
            <MaterialCommunityIcons
              name={installmentPlan ? "checkbox-marked" : "checkbox-blank-outline"}
              size={21}
              color={colors.action}
            />
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
              Criar série de parcelas
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: recurrence }}
            onPress={() => {
              setRecurrence((enabled) => !enabled);
              setInstallmentPlan(false);
            }}
            style={{ flexDirection: "row", alignItems: "center", gap: 9 }}
          >
            <MaterialCommunityIcons
              name={recurrence ? "checkbox-marked" : "checkbox-blank-outline"}
              size={21}
              color={colors.action}
            />
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
              Repetir mensalmente por dia útil
            </Text>
          </Pressable>
          {installmentPlan ? (
            <Field
              label="Quantidade de parcelas (2 a 360)"
              value={installmentCount}
              onChangeText={setInstallmentCount}
              keyboardType="number-pad"
              placeholder="12"
            />
          ) : null}
          {recurrence ? (
            <View style={{ gap: 8 }}>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600" }}>
                Qual dia útil do mês?
              </Text>
              <View style={{ flexDirection: "row", gap: 7 }}>
                {[1, 2, 3, 4, 5].map((day) => {
                  const selected = businessDayNumber === day;
                  return (
                    <Pressable
                      key={day}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setBusinessDayNumber(day)}
                      style={{
                        flex: 1,
                        minHeight: 40,
                        borderRadius: 8,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: selected ? colors.action : colors.surface,
                        borderWidth: 1,
                        borderColor: selected ? colors.action : colors.border,
                      }}
                    >
                      <Text style={{ color: selected ? colors.onAction : colors.text, fontSize: 12, fontWeight: "600" }}>
                        {day}º
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>
                Considera dias úteis de segunda a sexta e feriados nacionais, estaduais e municipais do Rio de Janeiro. A previsão só altera o saldo quando você confirmar o recebimento.
              </Text>
            </View>
          ) : null}
          <DatePickerField
            label={
              installmentPlan
                ? "Data da primeira parcela"
                : recurrence
                  ? "Mês inicial da recorrência"
                  : "Data"
            }
            value={occurredOn}
            onChangeText={setOccurredOn}
          />
          <PrimaryButton
            title={
              installmentPlan
                ? "Criar parcelamento"
                : recurrence
                  ? "Criar recorrência"
                  : "Salvar lançamento"
            }
            onPress={submit}
            loading={loading}
            icon="check"
          />
          <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
            Lançamentos confirmados atualizam o Meu Saldo. Valores são enviados à
            API como reais e centavos.
          </Text>
        </Card>
      </KeyboardAvoidingView>
    </Screen>
  );
}
