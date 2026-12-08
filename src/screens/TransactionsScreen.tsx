import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  Share,
  Text,
  TextInput,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { useRealtimeSync } from "@/store/RealtimeSyncProvider";
import { apiRequest, ApiError } from "@/services/api";
import { DatePickerField } from "@/components/DatePickerField";
import { useAppColors } from "@/theme/colors";
import {
  Card,
  ErrorBanner,
  Field,
  ModalBackdrop,
  PageTitle,
  PrimaryButton,
  Screen,
  ThemeButton,
} from "@/components/ui";
import {
  addMonthsToKey,
  currentMonthInSaoPaulo,
  formatDateInSaoPaulo,
  formatMonthInSaoPaulo,
  parseBrazilianDate,
} from "@/utils/date";
import type { MainTabScreenProps } from "@/navigation/types";

interface MonthlyEntry {
  id: string;
  entry_type: "transaction" | "card_purchase" | "card_installment" | "invoice_payment" | "subscription" | "recurrence";
  kind: "income" | "expense";
  status: "confirmed" | "planned" | "paid" | "anticipated";
  description: string;
  amount: string;
  occurred_on: string;
  category_name?: string | null;
  card_name?: string | null;
  installment_number?: number | null;
  installments_count?: number | null;
  due_on?: string | null;
  source_type?: string;
  subscription_id?: string | null;
  installment_group_id?: string | null;
  recurrence_id?: string | null;
}

type Filter = "all" | "income" | "expense" | "card";
interface InstallmentScheduleResponse {
  data: {
    name: string;
    installments: {
      installment_number: number;
      installments_count: number;
      due_on: string;
      status: "paid" | "pending";
    }[];
  };
}

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function currentMonth(): string {
  return currentMonthInSaoPaulo();
}

function changeMonth(month: string, offset: number): string {
  return addMonthsToKey(month, offset);
}

function formatMonth(month: string): string {
  return formatMonthInSaoPaulo(month);
}

function displayDate(value: string | null | undefined): string {
  if (!value) return "";
  return formatDateInSaoPaulo(value);
}

function amount(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeAmount(value: string): string | null {
  const normalized = value.trim().replace(",", ".");
  const [whole] = normalized.split(".");
  if (!/^\d{1,17}(?:\.\d{1,2})?$/.test(normalized) || !whole || Number(normalized) <= 0) {
    return null;
  }
  return normalized;
}

function isCardEntry(entry: MonthlyEntry): boolean {
  return (
    entry.entry_type === "card_installment" ||
    entry.entry_type === "card_purchase" ||
    entry.entry_type === "invoice_payment"
  );
}

function entryDetails(entry: MonthlyEntry): string {
  if (entry.entry_type === "card_installment") {
    const installment =
      entry.installment_number && entry.installments_count
        ? `Parcela ${entry.installment_number}/${entry.installments_count}`
        : "Parcela";
    const card = entry.card_name ?? "Cartão";
    const due = entry.due_on && entry.due_on !== entry.occurred_on
      ? ` · Venc. ${displayDate(entry.due_on)}`
      : "";
    return `${displayDate(entry.occurred_on)} · ${installment} · ${card}${due}`;
  }
  if (entry.installment_group_id && entry.installment_number && entry.installments_count) {
    return `${displayDate(entry.occurred_on)} · Parcela ${entry.installment_number}/${entry.installments_count}`;
  }
  if (entry.entry_type === "subscription") {
    return `${displayDate(entry.occurred_on)} · Assinatura${entry.category_name ? ` · ${entry.category_name}` : ""}`;
  }
  if (entry.entry_type === "invoice_payment") {
    return `${displayDate(entry.occurred_on)} · Pagamento de fatura`;
  }
  if (entry.entry_type === "card_purchase") {
    return `${displayDate(entry.occurred_on)} · Cartão${entry.card_name ? ` · ${entry.card_name}` : ""}`;
  }
  return `${displayDate(entry.occurred_on)} · ${
    entry.kind === "income" ? "Receita" : "Despesa"
  }${entry.category_name ? ` · ${entry.category_name}` : ""}`;
}

function statusLabel(entry: MonthlyEntry): string {
  if (entry.entry_type === "subscription") return "Previsto";
  if (entry.entry_type === "recurrence") return "Previsão";
  if (entry.status === "anticipated") return "Antecipada";
  if (entry.entry_type === "card_installment") {
    return entry.status === "confirmed" || entry.status === "paid" ? "Pago" : "Na fatura";
  }
  if (entry.entry_type === "card_purchase") return "Na fatura";
  if (entry.status === "planned") return "Pendente";
  return entry.kind === "expense" ? "Pago" : "Confirmado";
}

export function TransactionsScreen({
  navigation,
}: MainTabScreenProps<"Transactions">) {
  const { version: realtimeVersion } = useRealtimeSync();
  const colors = useAppColors();
  const [transactions, setTransactions] = useState<MonthlyEntry[]>([]);
  const [loadedMonth, setLoadedMonth] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sharingId, setSharingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [editingEntry, setEditingEntry] = useState<MonthlyEntry | null>(null);
  const [editForm, setEditForm] = useState({
    description: "",
    amount: "",
    kind: "expense" as "income" | "expense",
    status: "confirmed" as "confirmed" | "planned",
    occurredOn: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const requestSequence = useRef(0);

  const loadTransactions = useCallback(async () => {
    const requestId = ++requestSequence.current;
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest<{ data: MonthlyEntry[] }>(
        `/api/v1/transactions?month=${selectedMonth}`,
      );
      if (requestId !== requestSequence.current) return;
      setTransactions(response.data);
      setLoadedMonth(selectedMonth);
    } catch (requestError) {
      if (requestId !== requestSequence.current) return;
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível carregar os lançamentos.",
      );
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [selectedMonth]);

  useFocusEffect(
    useCallback(() => {
      void loadTransactions();
    }, [loadTransactions, realtimeVersion]),
  );

  async function shareInstallmentSchedule(entry: MonthlyEntry) {
    if (!entry.installment_group_id) return;
    setSharingId(entry.id);
    setError("");
    try {
      const sourceType =
        entry.source_type === "card"
          ? "card"
          : entry.source_type === "asset_installment"
            ? "asset"
            : "custom";
      const response = await apiRequest<InstallmentScheduleResponse>(
        `/api/v1/installment-plans/${sourceType}/${entry.installment_group_id}`,
      );
      const message = [
        `${response.data.name}:`,
        "",
        ...response.data.installments.map(
          (installment) =>
            `Parcela ${installment.installment_number}/${installment.installments_count} (${displayDate(installment.due_on)}) - ${installment.status === "paid" ? "Pago" : "Pendente"}`,
        ),
      ].join("\n");
      await Share.share({ message });
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível gerar ou compartilhar o resumo das parcelas.",
      );
    } finally {
      setSharingId(null);
    }
  }

  async function confirmInstallment(entry: MonthlyEntry) {
    setConfirmingId(entry.id);
    setError("");
    try {
      await apiRequest(`/api/v1/transactions/${entry.id}/confirm`, {
        method: "POST",
      });
      await loadTransactions();
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível marcar a parcela como paga.",
      );
    } finally {
      setConfirmingId(null);
    }
  }

  async function confirmRecurrence(entry: MonthlyEntry) {
    if (!entry.recurrence_id) return;
    setConfirmingId(entry.id);
    setError("");
    try {
      await apiRequest(
        `/api/v1/transaction-recurrences/${entry.recurrence_id}/confirm`,
        {
          method: "POST",
          body: JSON.stringify({ occurredOn: entry.occurred_on }),
        },
      );
      await loadTransactions();
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível confirmar a recorrência.",
      );
    } finally {
      setConfirmingId(null);
    }
  }

  function openEdit(entry: MonthlyEntry) {
    setError("");
    setEditingEntry(entry);
    setEditForm({
      description: entry.description,
      amount: entry.amount,
      kind: entry.kind,
      status: entry.status === "planned" ? "planned" : "confirmed",
      occurredOn: displayDate(entry.occurred_on),
    });
  }

  async function saveEdit() {
    if (!editingEntry) return;
    const decimalAmount = normalizeAmount(editForm.amount);
    const occurredOn = parseBrazilianDate(editForm.occurredOn);
    if (!editForm.description.trim() || !decimalAmount || !occurredOn) {
      setError("Revise descrição, valor e data (DD/MM/AAAA).");
      return;
    }

    setSavingEdit(true);
    setError("");
    try {
      await apiRequest(`/api/v1/transactions/${editingEntry.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          description: editForm.description.trim(),
          amount: decimalAmount,
          kind: editForm.kind,
          status: editForm.status,
          occurredOn,
        }),
      });
      setEditingEntry(null);
      await loadTransactions();
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível salvar as alterações.",
      );
    } finally {
      setSavingEdit(false);
    }
  }

  function confirmDelete(entry: MonthlyEntry) {
    Alert.alert(
      "Excluir lançamento",
      `Deseja excluir “${entry.description}”?${entry.status === "confirmed" ? " O saldo será estornado." : ""}`,
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Excluir",
          style: "destructive",
          onPress: () => {
            void (async () => {
              setDeletingId(entry.id);
              setError("");
              try {
                await apiRequest(`/api/v1/transactions/${entry.id}`, { method: "DELETE" });
                await loadTransactions();
              } catch (requestError) {
                setError(
                  requestError instanceof ApiError
                    ? requestError.message
                    : "Não foi possível excluir o lançamento.",
                );
              } finally {
                setDeletingId(null);
              }
            })();
          },
        },
      ],
    );
  }

  const periodTransactions =
    loadedMonth === selectedMonth ? transactions : [];
  const visibleTransactions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-BR");
    return periodTransactions.filter((entry) => {
      const matchesKind =
        filter === "all" ||
        (filter === "card"
          ? isCardEntry(entry)
          : entry.kind === filter);
      const matchesSearch =
        !query ||
        entry.description.toLocaleLowerCase("pt-BR").includes(query) ||
        (entry.category_name ?? "").toLocaleLowerCase("pt-BR").includes(query) ||
        (entry.card_name ?? "").toLocaleLowerCase("pt-BR").includes(query);
      return matchesKind && matchesSearch;
    });
  }, [periodTransactions, filter, search]);

  const income = periodTransactions
    .filter((entry) => entry.kind === "income" && entry.status === "confirmed")
    .reduce((total, entry) => total + amount(entry.amount), 0);
  const expenses = periodTransactions
    .filter(
      (entry) =>
        entry.kind === "expense" &&
        (entry.status === "confirmed" ||
          entry.status === "paid" ||
          entry.status === "anticipated"),
    )
    .reduce((total, entry) => total + amount(entry.amount), 0);

  const filters: ReadonlyArray<[Filter, string]> = [
    ["all", "Todos"],
    ["income", "Receitas"],
    ["expense", "Despesas"],
    ["card", "Cartão"],
  ];
  const [year] = selectedMonth.split("-").map(Number);
  const canGoBack = year > 1900;
  const canGoForward = year < 9999;
  const isCurrentPeriod = selectedMonth === currentMonth();

  return (
    <Screen refreshing={loading} onRefresh={() => void loadTransactions()}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <PageTitle
          title="Transações"
          subtitle={`${formatMonth(selectedMonth)} · ${
            loadedMonth === selectedMonth
              ? `${periodTransactions.length} registros`
              : loading
                ? "carregando"
                : "—"
          }`}
        />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ThemeButton />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Adicionar lançamento"
            onPress={() => navigation.navigate("AddTransaction")}
            style={{
              height: 40,
              width: 40,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 999,
              backgroundColor: colors.action,
            }}
          >
            <MaterialCommunityIcons name="plus" size={22} color={colors.onAction} />
          </Pressable>
        </View>
      </View>

      <Card
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingVertical: 8,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mês anterior"
          disabled={!canGoBack}
          onPress={() => setSelectedMonth((month) => changeMonth(month, -1))}
          style={{ padding: 6, opacity: canGoBack ? 1 : 0.35 }}
        >
          <MaterialCommunityIcons name="chevron-left" size={24} color={colors.text} />
        </Pressable>
        <View style={{ alignItems: "center", gap: 2 }}>
          <Text
            style={{
              color: colors.text,
              fontSize: 14,
              fontWeight: "600",
              textTransform: "capitalize",
            }}
          >
            {formatMonth(selectedMonth)}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 10 }}>
            {isCurrentPeriod ? "Período atual" : "Consultar período"}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Próximo mês"
          disabled={!canGoForward}
          onPress={() => setSelectedMonth((month) => changeMonth(month, 1))}
          style={{ padding: 6, opacity: canGoForward ? 1 : 0.35 }}
        >
          <MaterialCommunityIcons name="chevron-right" size={24} color={colors.text} />
        </Pressable>
      </Card>

      <View
        style={{
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 8,
          backgroundColor: colors.surface,
          paddingHorizontal: 12,
          gap: 8,
        }}
      >
        <MaterialCommunityIcons name="magnify" size={19} color={colors.muted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por descrição, categoria ou cartão"
          placeholderTextColor={colors.muted}
          style={{ flex: 1, color: colors.text, fontSize: 13, paddingVertical: 9 }}
          accessibilityLabel="Buscar lançamentos"
        />
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {filters.map(([value, label]) => {
          const selected = filter === value;
          return (
            <Pressable
              key={value}
              onPress={() => setFilter(value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 8,
                borderRadius: 999,
                borderWidth: selected ? 0 : 1,
                borderColor: colors.border,
                backgroundColor: selected ? colors.action : colors.surface,
              }}
            >
              <Text
                style={{
                  color: selected ? colors.onAction : colors.textSubtle,
                  fontSize: 12,
                  fontWeight: "600",
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Card style={{ flex: 1, padding: 12, gap: 4 }}>
          <Text style={{ color: colors.muted, fontSize: 11 }}>Entradas confirmadas</Text>
          <Text style={{ color: colors.success, fontSize: 14, fontWeight: "600" }}>
            +{loadedMonth === selectedMonth ? currency.format(income) : "—"}
          </Text>
        </Card>
        <Card style={{ flex: 1, padding: 12, gap: 4 }}>
          <Text style={{ color: colors.muted, fontSize: 11 }}>Saídas confirmadas</Text>
          <Text style={{ color: colors.error, fontSize: 14, fontWeight: "600" }}>
            -{loadedMonth === selectedMonth ? currency.format(expenses) : "—"}
          </Text>
        </Card>
      </View>

      {error ? <ErrorBanner message={error} /> : null}
      <View style={{ gap: 0 }} accessibilityLabel="Lista de lançamentos">
        {visibleTransactions.length ? (
          visibleTransactions.map((entry, index) => {
            const isIncome = entry.kind === "income";
            const isCard = isCardEntry(entry);
            const isSubscription = entry.entry_type === "subscription";
            const isRecurrence = entry.entry_type === "recurrence";
            const isUserManagedInstallment =
              entry.source_type === "asset_installment" ||
              entry.source_type === "installment_plan";
            const canManageEntry =
              entry.entry_type === "transaction" && entry.source_type === "manual";
            const canShareInstallment =
              !!entry.installment_group_id &&
              !!entry.installment_number &&
              !!entry.installments_count;
            const status = statusLabel(entry);
            const isPending = entry.status === "planned";
            const icon = isSubscription || isRecurrence
              ? "autorenew"
              : isCard
                ? "credit-card-outline"
                : isIncome
                  ? "cash-plus"
                  : "cash-minus";
            const statusColor =
              entry.status === "confirmed" ||
              entry.status === "paid" ||
              entry.status === "anticipated"
                ? colors.success
                : colors.onGoldContainer;
            const statusBackground =
              entry.status === "confirmed" ||
              entry.status === "paid" ||
              entry.status === "anticipated"
                ? colors.successContainer
                : isCard
                  ? colors.primaryContainer
                  : colors.goldContainer;

            return (
              <Card
                key={`${entry.entry_type}:${entry.id}`}
                style={{
                  padding: 14,
                  borderBottomLeftRadius: index === visibleTransactions.length - 1 ? 12 : 0,
                  borderBottomRightRadius: index === visibleTransactions.length - 1 ? 12 : 0,
                  borderTopLeftRadius: index === 0 ? 12 : 0,
                  borderTopRightRadius: index === 0 ? 12 : 0,
                  marginTop: index === 0 ? 0 : -1,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 8,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: isIncome ? colors.successContainer : colors.primaryContainer,
                    }}
                  >
                    <MaterialCommunityIcons
                      name={icon}
                      size={19}
                      color={isIncome ? colors.success : colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text
                      numberOfLines={1}
                      style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}
                    >
                      {entry.description}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                      {entryDetails(entry)}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 5 }}>
                    <Text
                      style={{
                        color: isPending
                          ? colors.text
                          : isIncome
                            ? colors.success
                            : colors.error,
                        fontSize: 13,
                        fontWeight: "600",
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {isIncome ? "+" : "-"}
                      {currency.format(amount(entry.amount))}
                    </Text>
                    <Text
                      style={{
                        color: statusColor,
                        backgroundColor: statusBackground,
                        paddingHorizontal: 7,
                        paddingVertical: 3,
                        overflow: "hidden",
                        borderRadius: 999,
                        fontSize: 10,
                      }}
                    >
                      {status}
                    </Text>
                  </View>
                </View>
                {canShareInstallment ? (
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "flex-end",
                      gap: 14,
                      marginTop: 10,
                    }}
                  >
                    {isUserManagedInstallment && entry.status === "planned" ? (
                      <Pressable
                        accessibilityRole="button"
                        disabled={confirmingId === entry.id}
                        onPress={() => void confirmInstallment(entry)}
                      >
                        <Text style={{ color: colors.success, fontSize: 12, fontWeight: "600" }}>
                          {confirmingId === entry.id ? "Salvando..." : "Marcar como pago"}
                        </Text>
                      </Pressable>
                    ) : null}
                    {isRecurrence && entry.status === "planned" ? (
                      <View style={{ alignItems: "flex-end", marginTop: 10 }}>
                        <Pressable
                          accessibilityRole="button"
                          disabled={confirmingId === entry.id}
                          onPress={() => void confirmRecurrence(entry)}
                        >
                          <Text style={{ color: colors.success, fontSize: 12, fontWeight: "600" }}>
                            {confirmingId === entry.id
                              ? "Confirmando..."
                              : entry.kind === "income"
                                ? "Confirmar recebimento"
                                : "Confirmar pagamento"}
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}
                    <Pressable
                      accessibilityRole="button"
                      disabled={sharingId === entry.id}
                      onPress={() => void shareInstallmentSchedule(entry)}
                      style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
                    >
                      <MaterialCommunityIcons
                        name="share-variant-outline"
                        size={15}
                        color={colors.action}
                      />
                      <Text style={{ color: colors.action, fontSize: 12, fontWeight: "600" }}>
                        {sharingId === entry.id ? "Preparando..." : "Compartilhar parcelas"}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
                {canManageEntry ? (
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "flex-end",
                      gap: 16,
                      marginTop: 10,
                    }}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${entry.description}`}
                      onPress={() => openEdit(entry)}
                      style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
                    >
                      <MaterialCommunityIcons name="pencil-outline" size={15} color={colors.action} />
                      <Text style={{ color: colors.action, fontSize: 12, fontWeight: "600" }}>
                        Editar
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir ${entry.description}`}
                      disabled={deletingId === entry.id}
                      onPress={() => confirmDelete(entry)}
                      style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
                    >
                      <MaterialCommunityIcons name="delete-outline" size={15} color={colors.error} />
                      <Text style={{ color: colors.error, fontSize: 12, fontWeight: "600" }}>
                        {deletingId === entry.id ? "Excluindo…" : "Excluir"}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </Card>
            );
          })
        ) : (
          <Card style={{ alignItems: "center", paddingVertical: 28, gap: 8 }}>
            <MaterialCommunityIcons
              name={search ? "magnify" : "receipt-text-outline"}
              size={28}
              color={colors.muted}
            />
            <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>
              {search
                ? "Nenhum resultado"
                : loading
                  ? "Carregando transações"
                  : "Ainda não há lançamentos"}
            </Text>
            <Text style={{ color: colors.muted, textAlign: "center", fontSize: 12 }}>
              {search
                ? "Tente outra descrição, categoria ou cartão."
                : "Transações, parcelas e previsões de assinaturas deste mês aparecerão aqui."}
            </Text>
          </Card>
        )}
      </View>
      {loading ? (
        <Text style={{ color: colors.muted, textAlign: "center", fontSize: 12 }}>
          Atualizando lançamentos…
        </Text>
      ) : null}
      <Modal
        visible={Boolean(editingEntry)}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingEntry(null)}
      >
        <ModalBackdrop
          onDismiss={() => setEditingEntry(null)}
          style={{
            justifyContent: "center",
            padding: 18,
            backgroundColor: "#00000066",
          }}
        >
          <Card style={{ width: "100%" }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ color: colors.text, fontSize: 17, fontWeight: "700" }}>
                Editar lançamento
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fechar edição"
                onPress={() => setEditingEntry(null)}
              >
                <MaterialCommunityIcons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>
            <Field
              label="Descrição"
              value={editForm.description}
              onChangeText={(description) => setEditForm((current) => ({ ...current, description }))}
              maxLength={500}
            />
            <Field
              label="Valor (R$)"
              value={editForm.amount}
              onChangeText={(value) => setEditForm((current) => ({ ...current, amount: value }))}
              keyboardType="decimal-pad"
              placeholder="0,00"
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["expense", "income"] as const).map((kind) => (
                <Pressable
                  key={kind}
                  accessibilityRole="button"
                  accessibilityState={{ selected: editForm.kind === kind }}
                  onPress={() => setEditForm((current) => ({ ...current, kind }))}
                  style={{
                    flex: 1,
                    minHeight: 42,
                    borderRadius: 8,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: editForm.kind === kind ? colors.action : colors.border,
                    backgroundColor: editForm.kind === kind ? colors.primaryContainer : colors.surface,
                  }}
                >
                  <Text style={{ color: editForm.kind === kind ? colors.primary : colors.text, fontSize: 12, fontWeight: "600" }}>
                    {kind === "income" ? "Receita" : "Despesa"}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {(["confirmed", "planned"] as const).map((status) => (
                <Pressable
                  key={status}
                  accessibilityRole="button"
                  accessibilityState={{ selected: editForm.status === status }}
                  onPress={() => setEditForm((current) => ({ ...current, status }))}
                  style={{
                    flex: 1,
                    minHeight: 42,
                    borderRadius: 8,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: editForm.status === status ? colors.action : colors.border,
                    backgroundColor: editForm.status === status ? colors.primaryContainer : colors.surface,
                  }}
                >
                  <Text style={{ color: editForm.status === status ? colors.primary : colors.text, fontSize: 12, fontWeight: "600" }}>
                    {status === "confirmed" ? "Confirmado" : "Planejado"}
                  </Text>
                </Pressable>
              ))}
            </View>
            <DatePickerField
              label="Data"
              value={editForm.occurredOn}
              onChangeText={(occurredOn) => setEditForm((current) => ({ ...current, occurredOn }))}
            />
            {error ? <ErrorBanner message={error} /> : null}
            <PrimaryButton title="Salvar alterações" onPress={() => void saveEdit()} loading={savingEdit} />
          </Card>
        </ModalBackdrop>
      </Modal>
    </Screen>
  );
}
