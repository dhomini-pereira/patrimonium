import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { apiRequest, ApiError } from "@/services/api";
import { useSession } from "@/store/SessionProvider";
import { useRealtimeSync } from "@/store/RealtimeSyncProvider";
import { useAppColors } from "@/theme/colors";
import {
  addDaysToDateKey,
  currentMonthInSaoPaulo,
  dateKeyInSaoPaulo,
  endOfMonthDateKey,
  formatDateInSaoPaulo,
  formatDateTimeInSaoPaulo,
  formatMonthInSaoPaulo,
  formatShortMonthInSaoPaulo,
  todayDateKeyInSaoPaulo,
} from "@/utils/date";
import {
  BrandHeader,
  Card,
  ErrorBanner,
  ModalBackdrop,
  PageTitle,
  Screen,
  SectionHeading,
  ThemeButton,
} from "@/components/ui";
import type { MainTabScreenProps } from "@/navigation/types";

interface ApiResponse<T> {
  data: T;
}
interface BalanceResponse {
  data: { confirmed_balance: string };
}

interface CashflowMonth {
  month: string;
  confirmed_income: string;
  confirmed_expenses: string;
  planned_commitments: string;
  planned_expenses: string;
  planned_income: string;
  upcoming_planned_income: string;
  upcoming_planned_expenses: string;
  closing_balance: string;
}

interface Transaction {
  id: string;
  kind: "income" | "expense";
  status: "planned" | "confirmed" | "cancelled";
  description: string;
  amount: string;
  occurred_on: string;
  category_name?: string | null;
}

interface CalendarEvent {
  id: string;
  title: string;
  event_type: string;
  starts_on: string;
  source_id?: string | null;
  status: string;
}

interface Subscription {
  id: string;
  name: string;
  amount: string;
  next_charge_on: string;
  status: string;
}

interface Goal {
  id: string;
  name: string;
  current_amount: string;
  target_amount: string;
  deadline?: string | null;
  status: string;
}

interface WealthSummary {
  assets: string;
  investments: string;
  debts: string;
  netWorth: string;
}

interface MarketQuote {
  symbol: string;
  name: string;
  price: number;
  changePercent24h: number | null;
  updatedAt: string | null;
}

interface FinancialHealth {
  total_score?: string | number | null;
  totalScore?: string | number | null;
  indicators?: Record<string, string | number | null>;
  savings_capacity?: string | number | null;
  income_commitment?: string | number | null;
  emergency_reserve?: string | number | null;
  budget_organization?: string | number | null;
  debt_exposure?: string | number | null;
}

interface UpcomingItem {
  id: string;
  title: string;
  date: string;
  amount?: string;
  kind?: "income" | "expense";
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  source: string;
}

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const quoteCurrency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 2,
});

function money(value: string | number | undefined): string {
  const parsed = Number(value);
  return value !== undefined && Number.isFinite(parsed)
    ? currency.format(parsed)
    : "—";
}

function currentMonthKey(): string {
  return currentMonthInSaoPaulo();
}

function dateKey(value: string | null | undefined): string {
  return value ? dateKeyInSaoPaulo(value) : "";
}

function monthLabel(value: string): string {
  return formatMonthInSaoPaulo(value);
}

function shortMonthLabel(value: string): string {
  return formatShortMonthInSaoPaulo(value.slice(0, 7));
}

function dayLabel(value: string): string {
  const key = dateKey(value);
  return key ? formatDateInSaoPaulo(key) : "Data não informada";
}

function monthEndLabel(value: string): string {
  return formatDateInSaoPaulo(endOfMonthDateKey(value));
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

function Metric({
  title,
  value,
  caption,
  icon,
  tint,
  valueColor,
}: {
  title: string;
  value: string;
  caption: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  tint: string;
  valueColor?: string;
}) {
  const colors = useAppColors();
  return (
    <Card style={{ flex: 1, minWidth: "45%", gap: 8, padding: 14 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "600" }}>
          {title}
        </Text>
        <MaterialCommunityIcons name={icon} size={19} color={tint} />
      </View>
      <Text
        style={{
          color: valueColor ?? colors.text,
          fontSize: 16,
          fontWeight: "600",
          fontVariant: ["tabular-nums"],
        }}
      >
        {value}
      </Text>
      <Text style={{ color: colors.muted, fontSize: 11 }}>{caption}</Text>
    </Card>
  );
}

function LoadingOrEmpty({
  loading,
  message,
}: {
  loading: boolean;
  message: string;
}) {
  const colors = useAppColors();
  return (
    <View
      style={{
        minHeight: 54,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
      }}
    >
      {loading ? <ActivityIndicator size="small" color={colors.action} /> : null}
      <Text style={{ color: colors.muted, fontSize: 13 }}>{message}</Text>
    </View>
  );
}

function ProgressBar({ value, color }: { value: number; color: string }) {
  const colors = useAppColors();
  const width = `${Math.max(0, Math.min(100, value))}%` as `${number}%`;
  return (
    <View
      style={{
        height: 7,
        overflow: "hidden",
        borderRadius: 999,
        backgroundColor: colors.border,
      }}
    >
      <View
        style={{
          height: "100%",
          width,
          borderRadius: 999,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

function buildUpcomingItems(
  transactions: Transaction[],
  calendar: CalendarEvent[],
  subscriptions: Subscription[],
): UpcomingItem[] {
  const today = todayDateKeyInSaoPaulo();
  const end = addDaysToDateKey(today, 30);
  const items: UpcomingItem[] = [];
  const representedSourceIds = new Set<string>();

  const add = (item: UpcomingItem) => {
    if (item.date >= today && item.date <= end) items.push(item);
  };

  for (const transaction of transactions) {
    if (transaction.status !== "planned") continue;
    const date = dateKey(transaction.occurred_on);
    add({
      id: `transaction-${transaction.id}`,
      title: transaction.description,
      date,
      amount: transaction.amount,
      kind: transaction.kind,
      icon: transaction.kind === "income" ? "cash-plus" : "calendar-clock-outline",
      source: "Lançamento planejado",
    });
    representedSourceIds.add(transaction.id);
  }

  for (const subscription of subscriptions) {
    if (subscription.status !== "active") continue;
    const date = dateKey(subscription.next_charge_on);
    add({
      id: `subscription-${subscription.id}`,
      title: subscription.name,
      date,
      amount: subscription.amount,
      kind: "expense",
      icon: "autorenew",
      source: "Assinatura",
    });
    representedSourceIds.add(subscription.id);
  }

  for (const event of calendar) {
    if (event.status !== "scheduled") continue;
    if (event.source_id && representedSourceIds.has(event.source_id)) continue;
    add({
      id: `calendar-${event.id}`,
      title: event.title,
      date: dateKey(event.starts_on),
      icon: "calendar-month-outline",
      source: "Lembrete",
    });
  }

  return items.sort((left, right) => left.date.localeCompare(right.date));
}

export function DashboardScreen({
  navigation,
}: MainTabScreenProps<"Home">) {
  const { version: realtimeVersion } = useRealtimeSync();
  const colors = useAppColors();
  const { user } = useSession();
  const [balance, setBalance] = useState<string | null>(null);
  const [cashflow, setCashflow] = useState<CashflowMonth[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [calendar, setCalendar] = useState<CalendarEvent[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [wealth, setWealth] = useState<WealthSummary | null>(null);
  const [quotes, setQuotes] = useState<MarketQuote[]>([]);
  const [quotesError, setQuotesError] = useState("");
  const [quotesLoading, setQuotesLoading] = useState(false);
  const [health, setHealth] = useState<FinancialHealth | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hidden, setHidden] = useState(false);
  const [loading, setLoading] = useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthKey);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    const results = await Promise.allSettled([
      apiRequest<BalanceResponse>("/api/v1/balance"),
      apiRequest<ApiResponse<CashflowMonth[]>>("/api/v1/analytics/cashflow?months=12"),
      apiRequest<ApiResponse<Transaction[]>>("/api/v1/transactions"),
      apiRequest<ApiResponse<CalendarEvent[]>>("/api/v1/calendar"),
      apiRequest<ApiResponse<Subscription[]>>("/api/v1/subscriptions"),
      apiRequest<ApiResponse<Goal[]>>("/api/v1/goals"),
      apiRequest<ApiResponse<WealthSummary>>("/api/v1/wealth"),
      apiRequest<ApiResponse<FinancialHealth>>("/api/v1/financial-health"),
    ]);

    const nextErrors: Record<string, string> = {};
    const setFailure = (key: string, reason: unknown, fallback: string) => {
      nextErrors[key] = errorMessage(reason, fallback);
    };

    const [
      balanceResult,
      cashflowResult,
      transactionsResult,
      calendarResult,
      subscriptionsResult,
      goalsResult,
      wealthResult,
      healthResult,
    ] = results;

    if (balanceResult.status === "fulfilled") {
      setBalance(balanceResult.value.data.confirmed_balance);
    } else {
      setFailure("balance", balanceResult.reason, "Não foi possível carregar o saldo.");
    }

    if (cashflowResult.status === "fulfilled") {
      setCashflow(cashflowResult.value.data);
    } else {
      setFailure("cashflow", cashflowResult.reason, "Não foi possível carregar o fluxo mensal.");
    }

    if (transactionsResult.status === "fulfilled") {
      setTransactions(transactionsResult.value.data);
    } else {
      setFailure("transactions", transactionsResult.reason, "Não foi possível carregar os lançamentos.");
    }

    if (calendarResult.status === "fulfilled") {
      setCalendar(calendarResult.value.data);
    } else {
      setFailure("calendar", calendarResult.reason, "Não foi possível carregar os lembretes.");
    }

    if (subscriptionsResult.status === "fulfilled") {
      setSubscriptions(subscriptionsResult.value.data);
    } else {
      setFailure("subscriptions", subscriptionsResult.reason, "Não foi possível carregar as assinaturas.");
    }

    if (goalsResult.status === "fulfilled") {
      setGoals(goalsResult.value.data);
    } else {
      setFailure("goals", goalsResult.reason, "Não foi possível carregar as metas.");
    }

    if (wealthResult.status === "fulfilled") {
      setWealth(wealthResult.value.data);
    } else {
      setFailure("wealth", wealthResult.reason, "Não foi possível carregar o patrimônio.");
    }

    if (healthResult.status === "fulfilled") {
      setHealth(healthResult.value.data);
    } else {
      setFailure("health", healthResult.reason, "Não foi possível carregar a saúde financeira.");
    }

    setErrors(nextErrors);
    setLoading(false);
  }, []);

  const loadQuotes = useCallback(async () => {
    setQuotesLoading(true);
    setQuotesError("");
    try {
      const response = await apiRequest<ApiResponse<MarketQuote[]>>(
        "/api/v1/market-quotes",
      );
      setQuotes(response.data);
    } catch (requestError) {
      setQuotesError(
        errorMessage(requestError, "Não foi possível carregar as cotações."),
      );
    } finally {
      setQuotesLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadOverview();
      void loadQuotes();
    }, [loadOverview, loadQuotes, realtimeVersion]),
  );

  const currentMonth = currentMonthKey();
  const selectedData = cashflow.find(
    (row) => dateKey(row.month).slice(0, 7) === selectedMonth,
  );
  const isCurrentPeriod = selectedMonth === currentMonth;
  const shownBalance = isCurrentPeriod
    ? balance
    : selectedData?.closing_balance ?? null;
  const monthlyIncome = selectedData?.confirmed_income;
  const monthlyExpenses = selectedData?.confirmed_expenses;
  const monthlyPlannedExpenses = selectedData?.planned_expenses;
  const monthlyResult =
    monthlyIncome !== undefined && monthlyExpenses !== undefined
      ? Number(monthlyIncome) - Number(monthlyExpenses)
      : undefined;
  const projectedBalance =
    isCurrentPeriod &&
    balance !== null &&
    selectedData !== undefined
      ? Number(balance) +
        Number(selectedData.upcoming_planned_income) -
        Number(selectedData.upcoming_planned_expenses)
      : undefined;
  const chartRows = cashflow.slice(-4);
  const maxChartValue = Math.max(
    1,
    ...chartRows.flatMap((row) => [
      Number(row.confirmed_income) || 0,
      Number(row.confirmed_expenses) || 0,
    ]),
  );
  const recentTransactions = transactions
    .filter((transaction) => transaction.status !== "cancelled")
    .slice(0, 3);
  const upcomingItems = useMemo(
    () => buildUpcomingItems(transactions, calendar, subscriptions).slice(0, 3),
    [transactions, calendar, subscriptions],
  );
  const activeGoals = goals.filter((goal) => goal.status === "active").slice(0, 2);
  const healthScore = health?.total_score ?? health?.totalScore;
  const indicatorValues = health?.indicators
    ? Object.values(health.indicators)
    : [
        health?.savings_capacity,
        health?.income_commitment,
        health?.emergency_reserve,
        health?.budget_organization,
        health?.debt_exposure,
      ];
  const availableIndicators = indicatorValues.filter(
    (value) => value !== null && value !== undefined,
  ).length;
  const periodOptions = cashflow.slice(-3).reverse();

  return (
    <>
      <Screen
        contentStyle={{ paddingTop: 12 }}
        refreshing={loading}
        onRefresh={() => void Promise.all([loadOverview(), loadQuotes()])}
      >
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <BrandHeader subtitle={`Olá, ${user?.name.split(" ")[0] ?? "bem-vindo(a)"}`} />
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <ThemeButton />
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 999,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.primaryContainer,
              }}
            >
              <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "600" }}>
                {user?.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0]?.toUpperCase())
                  .join("")}
              </Text>
            </View>
          </View>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <PageTitle title="Visão geral" subtitle="Seu patrimônio, sob controle." />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Selecionar mês: ${monthLabel(selectedMonth)}`}
            onPress={() => setMonthPickerOpen(true)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              paddingVertical: 9,
              paddingHorizontal: 10,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
            }}
          >
            <Text
              numberOfLines={1}
              style={{ color: colors.text, fontSize: 12, fontWeight: "600", maxWidth: 112 }}
            >
              {monthLabel(selectedMonth)}
            </Text>
            <MaterialCommunityIcons name="chevron-down" size={17} color={colors.muted} />
          </Pressable>
        </View>

        {errors.balance ? <ErrorBanner message={errors.balance} /> : null}
        <Card
          style={{
            backgroundColor: colors.primary,
            borderColor: colors.primary,
            padding: 20,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <MaterialCommunityIcons name="wallet-outline" size={20} color={colors.gold} />
              <Text style={{ color: colors.onPrimary, fontSize: 14, fontWeight: "600" }}>
                Meu Saldo
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={hidden ? "Exibir saldo" : "Ocultar saldo"}
              onPress={() => setHidden((value) => !value)}
            >
              <MaterialCommunityIcons
                name={hidden ? "eye-off-outline" : "eye-outline"}
                size={20}
                color={colors.onPrimary}
              />
            </Pressable>
          </View>
          <Text
            style={{
              color: colors.onPrimary,
              fontSize: 28,
              lineHeight: 36,
              fontWeight: "600",
              fontVariant: ["tabular-nums"],
            }}
          >
            {shownBalance === null
              ? "—"
              : hidden
                ? "R$ ••••••"
                : money(shownBalance)}
          </Text>
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: `${colors.onPrimary}30`,
              paddingTop: 12,
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 8,
            }}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: colors.onPrimary, opacity: 0.8, fontSize: 12 }}>
                {isCurrentPeriod
                  ? "Saldo confirmado"
                  : `Saldo confirmado em ${monthEndLabel(selectedMonth)}`}
              </Text>
              {projectedBalance !== undefined ? (
                <>
                  <Text style={{ color: colors.onPrimary, fontSize: 12, fontWeight: "600" }}>
                    Previsão ao fim do mês:{" "}
                    {hidden ? "R$ ••••••" : money(projectedBalance)}
                  </Text>
                  <Text style={{ color: colors.onPrimary, opacity: 0.75, fontSize: 10 }}>
                    Considera apenas lançamentos planejados cadastrados.
                  </Text>
                </>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate("Transactions")}
              style={{ flexDirection: "row", alignItems: "center", gap: 2 }}
            >
              <Text style={{ color: colors.onPrimary, fontSize: 12, fontWeight: "600" }}>
                Histórico
              </Text>
              <MaterialCommunityIcons name="chevron-right" size={17} color={colors.onPrimary} />
            </Pressable>
          </View>
        </Card>

        <View style={{ gap: 12 }}>
          <SectionHeading title="Cotações" />
          {quotesError ? <ErrorBanner message={quotesError} /> : null}
          {quotes.length ? (
            <Card style={{ paddingVertical: 6, gap: 0 }}>
              {quotes.map((quote, index) => (
                <View
                  key={quote.symbol}
                  style={{
                    minHeight: 62,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    borderBottomWidth: index === quotes.length - 1 ? 0 : 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 10,
                      backgroundColor: colors.primaryContainer,
                    }}
                  >
                    <Text style={{ color: colors.primary, fontSize: 11, fontWeight: "700" }}>
                      {quote.symbol}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
                      {quote.name}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 10 }}>
                      {quote.updatedAt
                        ? `Atualizado ${formatDateTimeInSaoPaulo(quote.updatedAt)}`
                        : "Cotação de mercado"}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 3 }}>
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700" }}>
                      {quoteCurrency.format(quote.price)}
                    </Text>
                    {quote.changePercent24h !== null ? (
                      <Text
                        style={{
                          color:
                            quote.changePercent24h >= 0
                              ? colors.success
                              : colors.error,
                          fontSize: 11,
                          fontWeight: "600",
                        }}
                      >
                        {quote.changePercent24h >= 0 ? "+" : ""}
                        {quote.changePercent24h.toLocaleString("pt-BR", {
                          maximumFractionDigits: 2,
                        })}
                        %
                      </Text>
                    ) : null}
                  </View>
                </View>
              ))}
            </Card>
          ) : (
            <Card style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              {quotesLoading ? <ActivityIndicator size="small" color={colors.action} /> : null}
              <Text style={{ color: colors.muted, fontSize: 12, flex: 1 }}>
                {quotesLoading
                  ? "Carregando cotações..."
                  : quotesError
                    ? "Cotações indisponíveis."
                    : "Nenhuma cotação retornada."}
              </Text>
            </Card>
          )}
          <Text style={{ color: colors.muted, fontSize: 10 }}>
            Valores informativos. Cotações externas podem ter atraso.
          </Text>
        </View>

        <SectionHeading
          title="Resumo financeiro"
          action="Novo lançamento"
          onAction={() => navigation.navigate("AddTransaction")}
        />
        {errors.cashflow ? <ErrorBanner message={errors.cashflow} /> : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          <Metric
            title="Receitas"
            value={monthlyIncome === undefined ? "—" : money(monthlyIncome)}
            caption="Confirmadas no mês"
            icon="trending-up"
            tint={colors.success}
          />
          <Metric
            title="Despesas"
            value={monthlyExpenses === undefined ? "—" : money(monthlyExpenses)}
            caption="Confirmadas no mês"
            icon="trending-down"
            tint={colors.error}
          />
          <Metric
            title="Planejado"
            value={monthlyPlannedExpenses === undefined ? "—" : money(monthlyPlannedExpenses)}
            caption="Despesas ainda não confirmadas"
            icon="calendar-clock-outline"
            tint={colors.gold}
          />
          <Metric
            title="Saldo do mês"
            value={monthlyResult === undefined ? "—" : money(monthlyResult)}
            caption="Receitas menos despesas"
            icon="scale-balance"
            tint={colors.action}
            valueColor={
              monthlyResult === undefined
                ? colors.text
                : monthlyResult >= 0
                  ? colors.success
                  : colors.error
            }
          />
        </View>

        {selectedData ? (
          <Card
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              backgroundColor: colors.primaryContainer,
              borderColor: colors.border,
            }}
          >
            <MaterialCommunityIcons name="lightbulb-on-outline" size={20} color={colors.primary} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: colors.primary, fontSize: 12, lineHeight: 18 }}>
                {`Há ${money(selectedData.planned_commitments)} em lançamentos planejados para ${monthLabel(selectedMonth)}.`}
              </Text>
              <Text style={{ color: colors.primary, opacity: 0.8, fontSize: 11, lineHeight: 16 }}>
                Assinaturas e recorrências aparecem separadamente nos próximos compromissos.
              </Text>
            </View>
          </Card>
        ) : null}

        <Card style={{ gap: 16 }}>
          <View style={{ gap: 4 }}>
            <Text style={{ color: colors.text, fontSize: 17, fontWeight: "600" }}>
              Receitas × Despesas
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              Últimos 4 meses · valores confirmados
            </Text>
          </View>
          {chartRows.length ? (
            <View style={{ flexDirection: "row", gap: 12, height: 130 }}>
              {chartRows.map((row) => {
                const income = Number(row.confirmed_income) || 0;
                const expenses = Number(row.confirmed_expenses) || 0;
                const incomeHeight = income > 0 ? Math.max(4, (income / maxChartValue) * 92) : 0;
                const expenseHeight =
                  expenses > 0 ? Math.max(4, (expenses / maxChartValue) * 92) : 0;
                const isSelected =
                  dateKey(row.month).slice(0, 7) === selectedMonth;
                return (
                  <View
                    key={row.month}
                    style={{
                      flex: 1,
                      alignItems: "center",
                      justifyContent: "flex-end",
                      gap: 8,
                    }}
                  >
                    <View
                      style={{
                        flex: 1,
                        width: "100%",
                        flexDirection: "row",
                        alignItems: "flex-end",
                        justifyContent: "center",
                        gap: 5,
                      }}
                    >
                      <View
                        accessibilityLabel={`Receitas ${money(income)}`}
                        style={{
                          width: 12,
                          height: incomeHeight,
                          borderTopLeftRadius: 4,
                          borderTopRightRadius: 4,
                          backgroundColor: isSelected ? colors.primary : colors.action,
                        }}
                      />
                      <View
                        accessibilityLabel={`Despesas ${money(expenses)}`}
                        style={{
                          width: 12,
                          height: expenseHeight,
                          borderTopLeftRadius: 4,
                          borderTopRightRadius: 4,
                          backgroundColor: colors.error,
                        }}
                      />
                    </View>
                    <Text
                      style={{
                        color: isSelected ? colors.text : colors.muted,
                        fontSize: 11,
                        fontWeight: isSelected ? "600" : "400",
                      }}
                    >
                      {shortMonthLabel(row.month)}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <LoadingOrEmpty
              loading={loading && !errors.cashflow}
              message={errors.cashflow ? "Gráfico indisponível." : "Sem dados mensais."}
            />
          )}
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 18 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.action }} />
              <Text style={{ color: colors.muted, fontSize: 11 }}>Receitas</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.error }} />
              <Text style={{ color: colors.muted, fontSize: 11 }}>Despesas</Text>
            </View>
          </View>
        </Card>

        <View style={{ gap: 12 }}>
          <SectionHeading
            title="Próximos compromissos"
            action="Lançamentos"
            onAction={() => navigation.navigate("Transactions")}
          />
          {errors.transactions ? <ErrorBanner message={errors.transactions} /> : null}
          {errors.calendar ? <ErrorBanner message={errors.calendar} /> : null}
          {errors.subscriptions ? <ErrorBanner message={errors.subscriptions} /> : null}
          {upcomingItems.length ? (
            <Card style={{ paddingVertical: 4, gap: 0 }}>
              {upcomingItems.map((item, index) => (
                <View
                  key={item.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    paddingVertical: 12,
                    borderBottomWidth: index === upcomingItems.length - 1 ? 0 : 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 8,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: colors.primaryContainer,
                    }}
                  >
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={19}
                      color={item.kind === "income" ? colors.success : colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text numberOfLines={1} style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
                      {item.title}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                      {dayLabel(item.date)} · {item.source}
                    </Text>
                  </View>
                  {item.amount !== undefined ? (
                    <Text
                      style={{
                        color: item.kind === "income" ? colors.success : colors.text,
                        fontSize: 12,
                        fontWeight: "600",
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {money(item.amount)}
                    </Text>
                  ) : null}
                </View>
              ))}
            </Card>
          ) : (
            <Card>
              <LoadingOrEmpty
                loading={loading && !errors.transactions}
                message={
                  Object.keys(errors).some((key) =>
                    ["transactions", "calendar", "subscriptions"].includes(key),
                  )
                    ? "Não foi possível carregar todos os compromissos."
                    : "Nenhum compromisso para os próximos 30 dias."
                }
              />
            </Card>
          )}
        </View>

        <View style={{ gap: 12 }}>
          <SectionHeading title="Metas em andamento" />
          {errors.goals ? <ErrorBanner message={errors.goals} /> : null}
          {activeGoals.length ? (
            activeGoals.map((goal) => {
              const target = Number(goal.target_amount);
              const current = Number(goal.current_amount);
              const progress =
                target > 0 && Number.isFinite(target) && Number.isFinite(current)
                  ? Math.max(0, Math.min(100, (current / target) * 100))
                  : 0;
              return (
                <Card key={goal.id} style={{ gap: 10 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
                      <MaterialCommunityIcons name="target" size={20} color={colors.gold} />
                      <Text numberOfLines={1} style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>
                        {goal.name}
                      </Text>
                    </View>
                    <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "600" }}>
                      {`${progress.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
                    </Text>
                  </View>
                  <ProgressBar value={progress} color={colors.primary} />
                  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                      {`${money(goal.current_amount)} de ${money(goal.target_amount)}`}
                    </Text>
                    {goal.deadline ? (
                      <Text style={{ color: colors.muted, fontSize: 11 }}>
                        Prazo: {formatDateInSaoPaulo(goal.deadline)}
                      </Text>
                    ) : null}
                  </View>
                </Card>
              );
            })
          ) : (
            <Card>
              <LoadingOrEmpty
                loading={loading && !errors.goals}
                message={errors.goals ? "Metas indisponíveis." : "Nenhuma meta ativa cadastrada."}
              />
            </Card>
          )}
        </View>

        <View style={{ gap: 12 }}>
          <View style={{ gap: 4 }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "600" }}>
              Resumo patrimonial
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              Separado do Meu Saldo
            </Text>
          </View>
          {errors.wealth ? <ErrorBanner message={errors.wealth} /> : null}
          {wealth ? (
            <Card style={{ gap: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <View style={{ gap: 4 }}>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>Patrimônio líquido</Text>
                  <Text style={{ color: colors.text, fontSize: 21, fontWeight: "600" }}>
                    {money(wealth.netWorth)}
                  </Text>
                </View>
                <MaterialCommunityIcons name="bank-outline" size={24} color={colors.gold} />
              </View>
              <View
                style={{
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                  paddingTop: 12,
                  flexDirection: "row",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                {[
                  { label: "Ativos", value: wealth.assets, color: colors.text },
                  { label: "Passivos", value: wealth.debts, color: colors.error },
                  { label: "Investido", value: wealth.investments, color: colors.success },
                ].map((item) => (
                  <View key={item.label} style={{ flex: 1, gap: 4 }}>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>{item.label}</Text>
                    <Text
                      numberOfLines={1}
                      style={{
                        color: item.color,
                        fontSize: 12,
                        fontWeight: "600",
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {money(item.value)}
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          ) : (
            <Card>
              <LoadingOrEmpty
                loading={loading && !errors.wealth}
                message={errors.wealth ? "Resumo patrimonial indisponível." : "Sem dados patrimoniais."}
              />
            </Card>
          )}
        </View>

        <View style={{ gap: 12 }}>
          <View style={{ gap: 4 }}>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "600" }}>
              Saúde financeira
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              Indicadores calculados a partir dos dados cadastrados
            </Text>
          </View>
          {errors.health ? <ErrorBanner message={errors.health} /> : null}
          <Card style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View
              style={{
                width: 50,
                height: 50,
                borderRadius: 25,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.successContainer,
              }}
            >
              <Text style={{ color: colors.success, fontSize: 17, fontWeight: "600" }}>
                {healthScore === null || healthScore === undefined
                  ? "—"
                  : Math.round(Number(healthScore))}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: colors.text, fontSize: 14, fontWeight: "600" }}>
                {healthScore === null || healthScore === undefined
                  ? "Análise ainda não calculada"
                  : `${Number(healthScore).toLocaleString("pt-BR")} / 100`}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {availableIndicators}/5 indicadores disponíveis
              </Text>
            </View>
          </Card>
        </View>

        <View style={{ gap: 12 }}>
          <SectionHeading
            title="Lançamentos recentes"
            action="Ver extrato"
            onAction={() => navigation.navigate("Transactions")}
          />
          {errors.transactions ? <ErrorBanner message={errors.transactions} /> : null}
          {recentTransactions.length ? (
            <Card style={{ paddingVertical: 4, gap: 0 }}>
              {recentTransactions.map((transaction, index) => (
                <View
                  key={transaction.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    paddingVertical: 12,
                    borderBottomWidth: index === recentTransactions.length - 1 ? 0 : 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 8,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor:
                        transaction.kind === "income"
                          ? colors.successContainer
                          : colors.errorContainer,
                    }}
                  >
                    <MaterialCommunityIcons
                      name={transaction.kind === "income" ? "cash-plus" : "cash-minus"}
                      size={19}
                      color={transaction.kind === "income" ? colors.success : colors.error}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text numberOfLines={1} style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
                      {transaction.description}
                    </Text>
                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                      {transaction.status === "planned" ? "Planejado · " : ""}
                      {transaction.category_name ?? "Sem categoria"} · {dayLabel(transaction.occurred_on)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      color: transaction.kind === "income" ? colors.success : colors.text,
                      fontSize: 12,
                      fontWeight: "600",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {transaction.kind === "income" ? "+" : "−"}
                    {money(transaction.amount)}
                  </Text>
                </View>
              ))}
            </Card>
          ) : (
            <Card>
              <LoadingOrEmpty
                loading={loading && !errors.transactions}
                message={errors.transactions ? "Lançamentos indisponíveis." : "Nenhum lançamento cadastrado."}
              />
            </Card>
          )}
        </View>
      </Screen>

      <Modal
        visible={monthPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMonthPickerOpen(false)}
      >
        <ModalBackdrop
          onDismiss={() => setMonthPickerOpen(false)}
          style={{
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            backgroundColor: "rgba(0, 0, 0, 0.45)",
          }}
        >
          <View
            style={[
              {
                width: "100%",
                maxWidth: 360,
                borderWidth: 1,
                borderRadius: 12,
                padding: 18,
                gap: 8,
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "600" }}>
              Selecionar mês
            </Text>
            {periodOptions.length ? (
              periodOptions.map((period) => {
                const key = dateKey(period.month).slice(0, 7);
                const selected = key === selectedMonth;
                return (
                  <Pressable
                    key={period.month}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setSelectedMonth(key);
                      setMonthPickerOpen(false);
                    }}
                    style={{
                      minHeight: 44,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? colors.action : colors.text,
                        fontSize: 14,
                        fontWeight: selected ? "600" : "400",
                        textTransform: "capitalize",
                      }}
                    >
                      {monthLabel(key)}
                    </Text>
                    {selected ? (
                      <MaterialCommunityIcons name="check" size={19} color={colors.action} />
                    ) : null}
                  </Pressable>
                );
              })
            ) : (
              <LoadingOrEmpty
                loading={loading}
                message={errors.cashflow ? "Períodos indisponíveis." : "Carregando períodos."}
              />
            )}
          </View>
        </ModalBackdrop>
      </Modal>
    </>
  );
}
