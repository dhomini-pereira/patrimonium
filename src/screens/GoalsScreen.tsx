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

interface Goal {
  id: string;
  name: string;
  target_amount: string;
  current_amount: string;
  deadline: string | null;
  status: string;
}

interface GoalsResponse {
  data: Goal[];
}

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function GoalsScreen() {
  const { version: realtimeVersion } = useRealtimeSync();
  const colors = useAppColors();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [contributionGoal, setContributionGoal] = useState<Goal | null>(null);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState("");
  const [contribution, setContribution] = useState("");

  const loadGoals = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest<GoalsResponse>("/api/v1/goals");
      setGoals(response.data);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível carregar as metas.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadGoals();
    }, [loadGoals, realtimeVersion]),
  );

  const totals = useMemo(() => {
    const active = goals.filter((goal) => goal.status === "active");
    const saved = goals.reduce((sum, goal) => sum + Number(goal.current_amount), 0);
    const targetAmount = goals.reduce((sum, goal) => sum + Number(goal.target_amount), 0);
    return {
      saved,
      target: targetAmount,
      progress: targetAmount > 0 ? Math.min(100, (saved / targetAmount) * 100) : 0,
      activeCount: active.length,
      completedCount: goals.filter((goal) => goal.status === "completed").length,
    };
  }, [goals]);

  async function createGoal() {
    const targetAmount = parseBrazilianAmount(target);
    const parsedDeadline = deadline.trim() ? parseBrazilianDate(deadline) : undefined;
    if (!name.trim()) {
      setFormError("Informe o nome da meta.");
      return;
    }
    if (!targetAmount) {
      setFormError("Informe um valor desejado válido.");
      return;
    }
    if (deadline.trim() && !parsedDeadline) {
      setFormError("Informe um prazo válido no formato DD/MM/AAAA.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      await apiRequest("/api/v1/goals", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          targetAmount,
          ...(parsedDeadline ? { deadline: parsedDeadline } : {}),
        }),
      });
      setCreateOpen(false);
      setName("");
      setTarget("");
      setDeadline("");
      await loadGoals();
    } catch (requestError) {
      setFormError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível criar a meta.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function addContribution() {
    if (!contributionGoal) return;
    const amount = parseBrazilianAmount(contribution);
    if (!amount) {
      setFormError("Informe um valor de aporte válido.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      await apiRequest(`/api/v1/goals/${contributionGoal.id}/contributions`, {
        method: "POST",
        body: JSON.stringify({
          amount,
          contributedOn: todayDateKeyInSaoPaulo(),
        }),
      });
      setContributionGoal(null);
      setContribution("");
      await loadGoals();
    } catch (requestError) {
      setFormError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível registrar o aporte.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Screen refreshing={loading} onRefresh={() => void loadGoals()}>
        <BackPageTitle title="Metas financeiras" subtitle="Planeje e acompanhe seus objetivos." />
        {error ? <ErrorBanner message={error} /> : null}
        <Card style={{ backgroundColor: colors.primary, borderColor: colors.primary }}>
          <Text style={{ color: colors.onPrimary, fontSize: 13, fontWeight: "600" }}>
            Total acumulado em metas
          </Text>
          <Text style={{ color: colors.onPrimary, fontSize: 26, fontWeight: "700" }}>
            {currency.format(totals.saved)}
          </Text>
          <Text style={{ color: colors.onPrimary, opacity: 0.85, fontSize: 12 }}>
            De {currency.format(totals.target)} desejados · Progresso geral{" "}
            {totals.progress.toFixed(1).replace(".", ",")}%
          </Text>
          <View style={{ height: 7, borderRadius: 4, backgroundColor: `${colors.onPrimary}40`, overflow: "hidden" }}>
            <View
              style={{
                width: `${totals.progress}%`,
                height: 7,
                borderRadius: 4,
                backgroundColor: colors.gold,
              }}
            />
          </View>
        </Card>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Card style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Ativas</Text>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: "700" }}>
              {totals.activeCount}
            </Text>
          </Card>
          <Card style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Concluídas</Text>
            <Text style={{ color: colors.success, fontSize: 17, fontWeight: "700" }}>
              {totals.completedCount}
            </Text>
          </Card>
        </View>

        <SectionHeading
          title="Suas metas"
          action="Nova meta"
          onAction={() => {
            setFormError("");
            setCreateOpen(true);
          }}
        />
        {loading && goals.length === 0 ? (
          <ActivityIndicator color={colors.action} />
        ) : goals.length === 0 ? (
          <Card>
            <Text style={{ color: colors.text, fontWeight: "600" }}>Nenhuma meta cadastrada</Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              Defina um valor e, se quiser, uma data limite para seu objetivo.
            </Text>
          </Card>
        ) : (
          goals.map((goal) => {
            const targetAmount = Number(goal.target_amount);
            const currentAmount = Number(goal.current_amount);
            const progress =
              targetAmount > 0
                ? Math.max(0, Math.min(100, (currentAmount / targetAmount) * 100))
                : 0;
            const complete = goal.status === "completed" || progress >= 100;
            return (
              <Card key={goal.id}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      backgroundColor: colors.goldContainer,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <MaterialCommunityIcons name="flag-outline" size={20} color={colors.gold} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: "600" }}>
                      {goal.name}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>
                      {goal.deadline
                        ? `Prazo: ${formatDateInSaoPaulo(goal.deadline)}`
                        : "Sem prazo definido"}
                    </Text>
                  </View>
                  <Text style={{ color: complete ? colors.success : colors.primary, fontSize: 12, fontWeight: "600" }}>
                    {complete ? "Concluída" : `${Math.round(progress)}%`}
                  </Text>
                </View>
                <View style={{ height: 7, borderRadius: 4, backgroundColor: colors.border, overflow: "hidden" }}>
                  <View
                    style={{
                      width: `${progress}%`,
                      height: 7,
                      borderRadius: 4,
                      backgroundColor: complete ? colors.success : colors.action,
                    }}
                  />
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>
                    {currency.format(currentAmount)} de {currency.format(targetAmount)}
                  </Text>
                  {!complete ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setFormError("");
                        setContributionGoal(goal);
                      }}
                    >
                      <Text style={{ color: colors.action, fontSize: 13, fontWeight: "600" }}>
                        Registrar aporte
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </Card>
            );
          })
        )}
        <Text style={{ color: colors.muted, fontSize: 12, textAlign: "center" }}>
          Aportes para metas são controles de planejamento e não alteram o Meu Saldo.
        </Text>
      </Screen>

      <Modal visible={createOpen} transparent animationType="slide" onRequestClose={() => setCreateOpen(false)}>
        <ModalBackdrop
          onDismiss={() => setCreateOpen(false)}
          style={{ justifyContent: "flex-end", backgroundColor: "#00000066" }}
        >
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 14 }}>
            <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>Nova meta</Text>
            {formError ? <ErrorBanner message={formError} /> : null}
            <Field label="Nome" value={name} onChangeText={setName} placeholder="Ex.: Reserva de emergência" />
            <Field label="Valor desejado (R$)" value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder="10000,00" />
            <DatePickerField
              label="Data limite (opcional)"
              value={deadline}
              onChangeText={setDeadline}
              optional
            />
            <PrimaryButton title="Criar meta" onPress={() => void createGoal()} loading={saving} />
          </View>
        </ModalBackdrop>
      </Modal>

      <Modal
        visible={contributionGoal !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setContributionGoal(null)}
      >
        <ModalBackdrop
          onDismiss={() => setContributionGoal(null)}
          style={{ justifyContent: "flex-end", backgroundColor: "#00000066" }}
        >
          <View style={{ backgroundColor: colors.background, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, gap: 14 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>Registrar aporte</Text>
              <Pressable accessibilityRole="button" onPress={() => setContributionGoal(null)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>
            {formError ? <ErrorBanner message={formError} /> : null}
            {contributionGoal ? (
              <Text style={{ color: colors.muted, fontSize: 13 }}>{contributionGoal.name}</Text>
            ) : null}
            <Field label="Valor do aporte (R$)" value={contribution} onChangeText={setContribution} keyboardType="decimal-pad" placeholder="500,00" />
            <PrimaryButton title="Salvar aporte" onPress={() => void addContribution()} loading={saving} />
          </View>
        </ModalBackdrop>
      </Modal>
    </>
  );
}
