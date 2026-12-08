import React, { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRealtimeSync } from "@/store/RealtimeSyncProvider";
import { ApiError, apiRequest } from "@/services/api";
import { useAppColors } from "@/theme/colors";
import {
  Card,
  ErrorBanner,
  PageTitle,
  Screen,
} from "@/components/ui";

interface Recurrence {
  id: string;
  name: string;
  kind: "income" | "expense";
  amount: string;
  business_day_number: number;
  starts_on: string;
  status: "active" | "paused";
}

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function RecurrencesScreen() {
  const { version: realtimeVersion } = useRealtimeSync();
  const colors = useAppColors();
  const [recurrences, setRecurrences] = useState<Recurrence[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadRecurrences = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest<{ data: Recurrence[] }>(
        "/api/v1/transaction-recurrences",
      );
      setRecurrences(response.data);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível carregar as recorrências.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadRecurrences();
    }, [loadRecurrences, realtimeVersion]),
  );

  async function toggleRecurrence(recurrence: Recurrence) {
    const status = recurrence.status === "active" ? "paused" : "active";
    setUpdatingId(recurrence.id);
    setError("");
    try {
      const response = await apiRequest<{ data: Recurrence }>(
        `/api/v1/transaction-recurrences/${recurrence.id}`,
        { method: "PATCH", body: JSON.stringify({ status }) },
      );
      setRecurrences((current) =>
        current.map((item) =>
          item.id === recurrence.id ? response.data : item,
        ),
      );
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível atualizar a recorrência.",
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <Screen refreshing={loading} onRefresh={() => void loadRecurrences()}>
      <PageTitle
        title="Recorrências"
        subtitle="Previsões mensais pelo dia útil escolhido."
      />
      {error ? <ErrorBanner message={error} /> : null}
      {recurrences.length ? (
        <View style={{ gap: 8 }}>
          {recurrences.map((recurrence) => {
            const active = recurrence.status === "active";
            return (
              <Card
                key={recurrence.id}
                style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 9,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: active
                      ? colors.primaryContainer
                      : colors.surfaceSubtle,
                  }}
                >
                  <MaterialCommunityIcons
                    name={recurrence.kind === "income" ? "cash-plus" : "cash-minus"}
                    size={20}
                    color={recurrence.kind === "income" ? colors.success : colors.primary}
                  />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>
                    {recurrence.name}
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>
                    {currency.format(Number(recurrence.amount))} · {recurrence.business_day_number}º dia útil
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 10 }}>
                    {active ? "Ativa" : "Pausada"}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={active ? "Pausar recorrência" : "Retomar recorrência"}
                  disabled={updatingId === recurrence.id}
                  onPress={() => void toggleRecurrence(recurrence)}
                  style={{ padding: 8 }}
                >
                  <MaterialCommunityIcons
                    name={active ? "pause-circle-outline" : "play-circle-outline"}
                    size={23}
                    color={active ? colors.error : colors.success}
                  />
                </Pressable>
              </Card>
            );
          })}
        </View>
      ) : (
        <Card style={{ alignItems: "center", gap: 8, paddingVertical: 26 }}>
          <MaterialCommunityIcons
            name="calendar-sync"
            size={28}
            color={colors.muted}
          />
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>
            {loading ? "Carregando recorrências" : "Nenhuma recorrência cadastrada"}
          </Text>
          <Text style={{ color: colors.muted, textAlign: "center", fontSize: 12, lineHeight: 18 }}>
            Use o botão Adicionar para criar uma recorrência no dia útil desejado.
          </Text>
        </Card>
      )}
      <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>
        As previsões não alteram o saldo. Confirme o pagamento ou recebimento na aba Lançamentos.
      </Text>
    </Screen>
  );
}
