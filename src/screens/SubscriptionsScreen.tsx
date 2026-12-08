import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRealtimeSync } from "@/store/RealtimeSyncProvider";
import { apiRequest, ApiError } from "@/services/api";
import { DatePickerField } from "@/components/DatePickerField";
import {
  BackPageTitle,
  Card,
  ErrorBanner,
  Field,
  ModalBackdrop,
  PrimaryButton,
  Screen,
  SectionHeading,
} from "@/components/ui";
import { useAppColors } from "@/theme/colors";
import {
  formatDateInSaoPaulo,
  parseBrazilianDate,
  todayDateKeyInSaoPaulo,
} from "@/utils/date";
import { parseBrazilianAmount } from "@/utils/money";

type Periodicity = "monthly" | "yearly" | "weekly";
type SubscriptionStatus = "active" | "paused" | "cancelled";

interface Subscription {
  id: string;
  name: string;
  amount: string;
  periodicity: Periodicity;
  next_charge_on: string;
  status: SubscriptionStatus;
}

interface SubscriptionResponse {
  data: Subscription[];
}

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const periodicityLabels: Record<Periodicity, string> = {
  weekly: "Semanal",
  monthly: "Mensal",
  yearly: "Anual",
};

function monthlyAmount(subscription: Subscription): number {
  const amount = Number(subscription.amount);
  if (!Number.isFinite(amount)) return 0;
  if (subscription.periodicity === "weekly") return amount * (52 / 12);
  if (subscription.periodicity === "yearly") return amount / 12;
  return amount;
}

export function SubscriptionsScreen() {
  const { version: realtimeVersion } = useRealtimeSync();
  const colors = useAppColors();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [periodicity, setPeriodicity] = useState<Periodicity>("monthly");
  const [nextChargeOn, setNextChargeOn] = useState("");

  const loadSubscriptions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest<SubscriptionResponse>("/api/v1/subscriptions");
      setSubscriptions(response.data);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível carregar as assinaturas.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadSubscriptions();
    }, [loadSubscriptions, realtimeVersion]),
  );

  const totals = useMemo(() => {
    const active = subscriptions.filter((subscription) => subscription.status === "active");
    return {
      monthly: active.reduce((sum, subscription) => sum + monthlyAmount(subscription), 0),
      yearly: active.reduce((sum, subscription) => sum + monthlyAmount(subscription) * 12, 0),
      activeCount: active.length,
      pausedCount: subscriptions.filter((subscription) => subscription.status === "paused").length,
    };
  }, [subscriptions]);

  async function createSubscription() {
    const parsedAmount = parseBrazilianAmount(amount);
    const parsedDate = parseBrazilianDate(nextChargeOn);
    if (!name.trim()) {
      setFormError("Informe o nome do serviço.");
      return;
    }
    if (!parsedAmount) {
      setFormError("Informe um valor válido.");
      return;
    }
    if (!parsedDate) {
      setFormError("Informe a próxima cobrança no formato DD/MM/AAAA.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      await apiRequest("/api/v1/subscriptions", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          amount: parsedAmount,
          periodicity,
          nextChargeOn: parsedDate,
        }),
      });
      setFormOpen(false);
      setName("");
      setAmount("");
      setPeriodicity("monthly");
      setNextChargeOn(formatDateInSaoPaulo(todayDateKeyInSaoPaulo()));
      await loadSubscriptions();
    } catch (requestError) {
      setFormError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível cadastrar a assinatura.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(subscription: Subscription) {
    const status: SubscriptionStatus =
      subscription.status === "active" ? "paused" : "active";
    try {
      await apiRequest(`/api/v1/subscriptions/${subscription.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadSubscriptions();
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível atualizar a assinatura.",
      );
    }
  }

  return (
    <>
      <Screen refreshing={loading} onRefresh={() => void loadSubscriptions()}>
        <BackPageTitle title="Assinaturas" subtitle="Serviços e próximas cobranças." />
        {error ? <ErrorBanner message={error} /> : null}
        <Card style={{ backgroundColor: colors.primary, borderColor: colors.primary }}>
          <Text style={{ color: colors.onPrimary, fontSize: 13, fontWeight: "600" }}>
            Total mensal estimado · ativas
          </Text>
          <Text style={{ color: colors.onPrimary, fontSize: 26, fontWeight: "700" }}>
            {currency.format(totals.monthly)}
          </Text>
          <Text style={{ color: colors.onPrimary, opacity: 0.85, fontSize: 12 }}>
            Estimativa anual: {currency.format(totals.yearly)}
          </Text>
        </Card>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Card style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Ativas</Text>
            <Text style={{ color: colors.success, fontSize: 17, fontWeight: "700" }}>
              {totals.activeCount}
            </Text>
          </Card>
          <Card style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Pausadas</Text>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: "700" }}>
              {totals.pausedCount}
            </Text>
          </Card>
        </View>
        <SectionHeading
          title="Suas assinaturas"
          action="Adicionar"
          onAction={() => {
            setFormError("");
            if (!nextChargeOn) {
              setNextChargeOn(formatDateInSaoPaulo(todayDateKeyInSaoPaulo()));
            }
            setFormOpen(true);
          }}
        />
        {loading && subscriptions.length === 0 ? (
          <ActivityIndicator color={colors.action} />
        ) : subscriptions.length === 0 ? (
          <Card>
            <Text style={{ color: colors.text, fontWeight: "600" }}>Nenhuma assinatura cadastrada</Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              Cadastre seus serviços para acompanhar os próximos vencimentos.
            </Text>
          </Card>
        ) : (
          subscriptions.map((subscription) => {
            const active = subscription.status === "active";
            return (
              <Card key={subscription.id} style={{ padding: 14 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: colors.primaryContainer }}>
                    <MaterialCommunityIcons name="autorenew" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>
                      {subscription.name}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {periodicityLabels[subscription.periodicity]} · próxima cobrança{" "}
                      {formatDateInSaoPaulo(subscription.next_charge_on)}
                    </Text>
                  </View>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700" }}>
                    {currency.format(Number(subscription.amount))}
                  </Text>
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: active ? colors.success : colors.muted, fontSize: 12, fontWeight: "600" }}>
                    {active ? "Ativa" : subscription.status === "paused" ? "Pausada" : "Cancelada"}
                  </Text>
                  {subscription.status !== "cancelled" ? (
                    <Pressable accessibilityRole="button" onPress={() => void toggleStatus(subscription)}>
                      <Text style={{ color: colors.action, fontSize: 12, fontWeight: "600" }}>
                        {active ? "Pausar" : "Retomar"}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </Card>
            );
          })
        )}
        <Text style={{ color: colors.muted, fontSize: 12, textAlign: "center" }}>
          Previsões de assinatura não criam lançamentos recorrentes nem reduzem o saldo automaticamente.
        </Text>
      </Screen>

      <Modal visible={formOpen} transparent animationType="slide" onRequestClose={() => setFormOpen(false)}>
        <ModalBackdrop
          onDismiss={() => setFormOpen(false)}
          style={{ justifyContent: "flex-end", backgroundColor: "#00000066" }}
        >
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 14 }}>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>Nova assinatura</Text>
            {formError ? <ErrorBanner message={formError} /> : null}
            <Field label="Serviço" value={name} onChangeText={setName} placeholder="Ex.: Streaming" />
            <Field label="Valor por cobrança (R$)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="39,90" />
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["weekly", "monthly", "yearly"] as const).map((value) => {
                const selected = periodicity === value;
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setPeriodicity(value)}
                    style={{
                      flex: 1,
                      minHeight: 42,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: selected ? colors.action : colors.border,
                      backgroundColor: selected ? colors.primaryContainer : colors.surface,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: selected ? colors.primary : colors.muted, fontSize: 12, fontWeight: "600" }}>
                      {periodicityLabels[value]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <DatePickerField
              label="Próxima cobrança"
              value={nextChargeOn}
              onChangeText={setNextChargeOn}
            />
            <PrimaryButton title="Salvar assinatura" onPress={() => void createSubscription()} loading={saving} />
          </View>
        </ModalBackdrop>
      </Modal>
    </>
  );
}
