import React, { useCallback, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  Share,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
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
import { DatePickerField } from "@/components/DatePickerField";
import { ApiError, apiRequest } from "@/services/api";
import { useRealtimeSync } from "@/store/RealtimeSyncProvider";
import { useAppColors } from "@/theme/colors";
import {
  addMonthsToKey,
  currentMonthInSaoPaulo,
  formatDateInSaoPaulo,
  formatMonthInSaoPaulo,
  parseBrazilianDate,
  todayDateKeyInSaoPaulo,
} from "@/utils/date";

type Tool = "forecast" | "calendar" | "health" | "analytics" | "reports";
type FinancialKind = "income" | "expense";

interface MonthlyEntry {
  id: string;
  entry_type: string;
  kind: FinancialKind;
  status: string;
  description: string;
  amount: string;
  occurred_on: string;
  due_on?: string | null;
  category_name?: string | null;
  card_name?: string | null;
  installment_number?: number | null;
  installments_count?: number | null;
  source_type?: string;
}

interface CashflowMonth {
  month: string;
  confirmed_income: string;
  confirmed_expenses: string;
  planned_commitments: string;
  closing_balance: string;
}

interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  event_type: string;
  starts_on: string;
  status: string;
}

interface Overview {
  confirmedBalance: string;
  confirmedIncome: string;
  confirmedExpenses: string;
  plannedCommitments: string;
}

interface FinancialHealth {
  total_score?: string | number | null;
  totalScore?: string | number | null;
  period_start?: string;
  period_end?: string;
}

interface ForecastMonth {
  month: string;
  income: number;
  expenses: number;
  balance: number;
  entries: MonthlyEntry[];
}

interface DayItem {
  id: string;
  date: string;
  title: string;
  kind?: FinancialKind;
  status?: string;
  amount?: string;
  source: string;
}

const money = (value: string | number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    typeof value === "number" ? value : Number(value) || 0,
  );

function monthLabel(month: string) {
  return formatMonthInSaoPaulo(month);
}

function transactionSource(entry: MonthlyEntry) {
  if (entry.entry_type === "card_installment") return "Parcela de cartão";
  if (entry.entry_type === "card_purchase") return "Compra no cartão";
  if (entry.entry_type === "invoice_payment") return "Pagamento de fatura";
  if (entry.entry_type === "subscription") return "Assinatura";
  if (entry.entry_type === "recurrence") return "Recorrência";
  if (entry.installment_number && entry.installments_count) {
    return `Parcela ${entry.installment_number}/${entry.installments_count}`;
  }
  return entry.card_name ?? entry.category_name ?? "Lançamento";
}

function Selector({
  values,
  selected,
  onSelect,
  colors,
}: {
  values: number[];
  selected: number;
  onSelect: (value: number) => void;
  colors: ReturnType<typeof useAppColors>;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      {values.map((value) => (
        <Pressable
          key={value}
          accessibilityRole="button"
          accessibilityState={{ selected: selected === value }}
          onPress={() => onSelect(value)}
          style={{
            minHeight: 38,
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 999,
            borderWidth: 1,
            borderColor: selected === value ? colors.action : colors.border,
            backgroundColor: selected === value ? colors.primaryContainer : colors.surface,
          }}
        >
          <Text style={{ color: selected === value ? colors.primary : colors.textSubtle, fontSize: 12, fontWeight: "600" }}>
            {value} meses
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Metric({
  label,
  value,
  tone,
  caption,
}: {
  label: string;
  value: string;
  tone?: "income" | "expense";
  caption?: string;
}) {
  const colors = useAppColors();
  return (
    <Card style={{ flex: 1, minWidth: "46%", padding: 13, gap: 5 }}>
      <Text style={{ color: colors.muted, fontSize: 11 }}>{label}</Text>
      <Text style={{ color: tone === "income" ? colors.success : tone === "expense" ? colors.error : colors.text, fontSize: 14, fontWeight: "700" }}>
        {value}
      </Text>
      {caption ? <Text style={{ color: colors.muted, fontSize: 10 }}>{caption}</Text> : null}
    </Card>
  );
}

export function ForecastScreen() {
  return <FinancialToolsScreen tool="forecast" />;
}

export function CalendarScreen() {
  return <FinancialToolsScreen tool="calendar" />;
}

export function FinancialHealthScreen() {
  return <FinancialToolsScreen tool="health" />;
}

export function AnalyticsScreen() {
  return <FinancialToolsScreen tool="analytics" />;
}

export function ReportsScreen() {
  return <FinancialToolsScreen tool="reports" />;
}

function FinancialToolsScreen({ tool }: { tool: Tool }) {
  const colors = useAppColors();
  const { version: realtimeVersion } = useRealtimeSync();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);
  const [forecastHorizon, setForecastHorizon] = useState(3);
  const [month, setMonth] = useState(currentMonthInSaoPaulo());
  const [selectedDate, setSelectedDate] = useState(todayDateKeyInSaoPaulo());
  const [period, setPeriod] = useState(6);
  const [forecast, setForecast] = useState<ForecastMonth[]>([]);
  const [entries, setEntries] = useState<MonthlyEntry[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [cashflow, setCashflow] = useState<CashflowMonth[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [health, setHealth] = useState<FinancialHealth | null>(null);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderDate, setReminderDate] = useState(() =>
    formatDateInSaoPaulo(todayDateKeyInSaoPaulo()),
  );
  const [reminderDescription, setReminderDescription] = useState("");
  const [savingReminder, setSavingReminder] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (tool === "forecast") {
        const monthKeys = Array.from({ length: forecastHorizon }, (_, index) =>
          addMonthsToKey(currentMonthInSaoPaulo(), index),
        );
        const [balance, entriesByMonth] = await Promise.all([
          apiRequest<{ data: { confirmed_balance: string } }>("/api/v1/balance"),
          Promise.all(monthKeys.map((key) =>
            apiRequest<{ data: MonthlyEntry[] }>(`/api/v1/transactions?month=${key}`),
          )),
        ]);
        let projectedBalance = Number(balance.data.confirmed_balance);
        const today = todayDateKeyInSaoPaulo();
        setForecast(entriesByMonth.map((response, index) => {
          const upcoming = response.data.filter((entry) =>
            entry.status === "planned" &&
            (entry.due_on ?? entry.occurred_on).slice(0, 10) >= today,
          );
          const income = upcoming
            .filter((entry) => entry.kind === "income")
            .reduce((sum, entry) => sum + Number(entry.amount), 0);
          const expenses = upcoming
            .filter((entry) => entry.kind === "expense")
            .reduce((sum, entry) => sum + Number(entry.amount), 0);
          projectedBalance += income - expenses;
          return { month: monthKeys[index], income, expenses, balance: projectedBalance, entries: upcoming };
        }));
      } else if (tool === "calendar") {
        const [monthEntries, eventResponse] = await Promise.all([
          apiRequest<{ data: MonthlyEntry[] }>(`/api/v1/transactions?month=${month}`),
          apiRequest<{ data: CalendarEvent[] }>("/api/v1/calendar"),
        ]);
        setEntries(monthEntries.data);
        setCalendarEvents(eventResponse.data);
      } else if (tool === "health") {
        const [overviewResponse, healthResponse] = await Promise.all([
          apiRequest<{ data: Overview }>("/api/v1/analytics/overview"),
          apiRequest<{ data: FinancialHealth }>("/api/v1/financial-health"),
        ]);
        setOverview(overviewResponse.data);
        setHealth(healthResponse.data);
      } else {
        const response = await apiRequest<{ data: CashflowMonth[] }>(
          `/api/v1/analytics/cashflow?months=${period}`,
        );
        setCashflow(response.data);
      }
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível carregar os dados deste módulo.",
      );
    } finally {
      setLoading(false);
    }
  }, [tool, forecastHorizon, month, period]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh, realtimeVersion, reloadVersion]),
  );

  const dayItems = useMemo<DayItem[]>(() => [
    ...entries.map((entry) => ({
      id: `${entry.entry_type}:${entry.id}`,
      date: (entry.due_on ?? entry.occurred_on).slice(0, 10),
      title: entry.description,
      kind: entry.kind,
      status: entry.status,
      amount: entry.amount,
      source: transactionSource(entry),
    })),
    ...calendarEvents
      .filter((event) => event.starts_on.slice(0, 7) === month)
      .map((event) => ({
        id: `event:${event.id}`,
        date: event.starts_on.slice(0, 10),
        title: event.title,
        status: event.status,
        source: event.description ?? "Lembrete",
      })),
  ], [entries, calendarEvents, month]);

  const selectedItems = dayItems.filter((item) => item.date === selectedDate);
  const pendingItems = selectedItems.filter((item) => item.status === "planned");
  const selectedIncome = pendingItems
    .filter((item) => item.kind === "income")
    .reduce((sum, item) => sum + Number(item.amount ?? 0), 0);
  const selectedExpenses = pendingItems
    .filter((item) => item.kind === "expense")
    .reduce((sum, item) => sum + Number(item.amount ?? 0), 0);

  async function saveReminder() {
    const startsOn = parseBrazilianDate(reminderDate);
    if (!reminderTitle.trim() || !startsOn) {
      setError("Informe o título e uma data válida (DD/MM/AAAA).");
      return;
    }
    setSavingReminder(true);
    setError("");
    try {
      await apiRequest("/api/v1/calendar/events", {
        method: "POST",
        body: JSON.stringify({
          title: reminderTitle.trim(),
          eventType: "reminder",
          startsOn,
          description: reminderDescription.trim() || undefined,
        }),
      });
      setMonth(startsOn.slice(0, 7));
      setSelectedDate(startsOn);
      setReminderTitle("");
      setReminderDescription("");
      setReminderDate(formatDateInSaoPaulo(todayDateKeyInSaoPaulo()));
      setReminderOpen(false);
      setReloadVersion((version) => version + 1);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível salvar o lembrete.",
      );
    } finally {
      setSavingReminder(false);
    }
  }

  async function shareReport() {
    const header = ["Mês", "Receitas confirmadas", "Despesas confirmadas", "Planejado", "Saldo final"];
    const rows = cashflow.map((row) => [
      row.month.slice(0, 7),
      row.confirmed_income,
      row.confirmed_expenses,
      row.planned_commitments,
      row.closing_balance,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(";"))
      .join("\n");
    try {
      await Share.share({ title: "Relatório Patrimonium", message: csv });
    } catch {
      setError("Não foi possível compartilhar o relatório.");
    }
  }

  const [year, monthNumber] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const firstWeekday = new Date(Date.UTC(year, monthNumber - 1, 1, 12)).getUTCDay();
  const historicalScore = health?.total_score ?? health?.totalScore ?? null;
  const incomeTotal = cashflow.reduce((sum, row) => sum + Number(row.confirmed_income), 0);
  const expensesTotal = cashflow.reduce((sum, row) => sum + Number(row.confirmed_expenses), 0);
  const plannedTotal = cashflow.reduce((sum, row) => sum + Number(row.planned_commitments), 0);
  const maximumFlow = Math.max(1, ...cashflow.flatMap((row) => [
    Number(row.confirmed_income),
    Number(row.confirmed_expenses),
  ]));
  const title: Record<Tool, string> = {
    forecast: "Previsão",
    calendar: "Calendário",
    health: "Saúde financeira",
    analytics: "Análises",
    reports: "Relatórios",
  };
  const subtitle: Record<Tool, string> = {
    forecast: "Compromissos futuros e saldo projetado.",
    calendar: "Lançamentos e lembretes do núcleo familiar.",
    health: "Indicadores financeiros transparentes.",
    analytics: "Receitas e despesas por período.",
    reports: "Resumo financeiro para compartilhar.",
  };

  return (
    <Screen refreshing={loading} onRefresh={() => void refresh()}>
      <BackPageTitle title={title[tool]} subtitle={subtitle[tool]} />
      {error ? <ErrorBanner message={error} /> : null}

      {tool === "forecast" ? (
        <>
          <Selector values={[3, 6, 12]} selected={forecastHorizon} onSelect={setForecastHorizon} colors={colors} />
          {forecast.map((row) => (
            <Card key={row.month}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: "700", textTransform: "capitalize" }}>
                  {monthLabel(row.month)}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 10 }}>
                  {row.entries.length} compromisso{row.entries.length === 1 ? "" : "s"}
                </Text>
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Metric label="Receitas previstas" value={money(row.income)} tone="income" />
                <Metric label="Despesas previstas" value={money(row.expenses)} tone="expense" />
                <Metric label="Saldo projetado" value={money(row.balance)} />
              </View>
              {row.entries.length ? (
                <View style={{ gap: 0 }}>
                  {row.entries.map((entry) => (
                    <View key={`${entry.entry_type}:${entry.id}`} style={{ flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.border }}>
                      <MaterialCommunityIcons name={entry.kind === "income" ? "cash-plus" : "cash-minus"} size={18} color={entry.kind === "income" ? colors.success : colors.error} />
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: colors.text, fontSize: 12, fontWeight: "600" }}>{entry.description}</Text>
                        <Text style={{ color: colors.muted, fontSize: 10 }}>{transactionSource(entry)} · {formatDateInSaoPaulo(entry.due_on ?? entry.occurred_on)}</Text>
                      </View>
                      <Text style={{ color: entry.kind === "income" ? colors.success : colors.error, fontSize: 11, fontWeight: "600" }}>{money(entry.amount)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </Card>
          ))}
          <Card>
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>Como calculamos</Text>
            <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>
              O saldo começa no valor confirmado atual. Somente lançamentos pendentes com vencimento hoje ou no futuro são somados; itens já pagos não entram novamente.
            </Text>
          </Card>
        </>
      ) : null}

      {tool === "calendar" ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" onPress={() => { const next = addMonthsToKey(month, -1); setMonth(next); setSelectedDate(`${next}-01`); }}>
              <MaterialCommunityIcons name="chevron-left" size={26} color={colors.action} />
            </Pressable>
            <Text style={{ flex: 1, color: colors.text, textAlign: "center", fontSize: 15, fontWeight: "700", textTransform: "capitalize" }}>{monthLabel(month)}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" onPress={() => { const next = addMonthsToKey(month, 1); setMonth(next); setSelectedDate(`${next}-01`); }}>
              <MaterialCommunityIcons name="chevron-right" size={26} color={colors.action} />
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setReminderOpen(true)} style={{ width: 38, height: 38, alignItems: "center", justifyContent: "center", borderRadius: 999, backgroundColor: colors.action }}>
              <MaterialCommunityIcons name="plus" size={20} color={colors.onAction} />
            </Pressable>
          </View>
          <Card style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((day) => (
                <Text key={day} style={{ width: "14.285%", color: colors.muted, textAlign: "center", fontSize: 10, fontWeight: "600" }}>{day}</Text>
              ))}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {Array.from({ length: firstWeekday }, (_, index) => <View key={`empty-${index}`} style={{ width: "14.285%", height: 43 }} />)}
              {Array.from({ length: daysInMonth }, (_, index) => {
                const day = index + 1;
                const date = `${month}-${String(day).padStart(2, "0")}`;
                const selected = date === selectedDate;
                const hasEvents = dayItems.some((item) => item.date === date);
                return (
                  <Pressable key={date} accessibilityRole="button" accessibilityLabel={date} accessibilityState={{ selected }} onPress={() => setSelectedDate(date)} style={{ width: "14.285%", height: 43, alignItems: "center", justifyContent: "center" }}>
                    <View style={{ width: 34, height: 34, alignItems: "center", justifyContent: "center", borderRadius: 17, backgroundColor: selected ? colors.action : "transparent", borderWidth: date === todayDateKeyInSaoPaulo() && !selected ? 1 : 0, borderColor: colors.action }}>
                      <Text style={{ color: selected ? colors.onAction : colors.text, fontSize: 12, fontWeight: selected ? "700" : "500" }}>{day}</Text>
                      {hasEvents ? <View style={{ position: "absolute", bottom: 3, width: 4, height: 4, borderRadius: 2, backgroundColor: selected ? colors.onAction : colors.error }} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Card>
          <Card>
            <SectionHeading title={formatDateInSaoPaulo(selectedDate)} />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Metric label="Receitas pendentes" value={money(selectedIncome)} tone="income" />
              <Metric label="Despesas pendentes" value={money(selectedExpenses)} tone="expense" />
            </View>
            {selectedItems.length ? selectedItems.map((item) => (
              <View key={item.id} style={{ flexDirection: "row", alignItems: "center", gap: 9, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.border }}>
                <MaterialCommunityIcons name={item.kind === "income" ? "cash-plus" : item.kind === "expense" ? "cash-minus" : "calendar-month-outline"} size={18} color={item.kind === "income" ? colors.success : item.kind === "expense" ? colors.error : colors.action} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600" }}>{item.title}</Text>
                  <Text style={{ color: colors.muted, fontSize: 10 }}>{item.source} · {item.status === "planned" ? "Pendente" : item.status === "scheduled" ? "Lembrete" : "Confirmado"}</Text>
                </View>
                {item.amount ? <Text style={{ color: colors.text, fontSize: 11 }}>{money(item.amount)}</Text> : null}
              </View>
            )) : <Text style={{ color: colors.muted, fontSize: 12 }}>Nenhum compromisso nesta data.</Text>}
          </Card>
          <Modal visible={reminderOpen} transparent animationType="fade" onRequestClose={() => setReminderOpen(false)}>
            <ModalBackdrop onDismiss={() => setReminderOpen(false)} style={{ justifyContent: "center", padding: 18, backgroundColor: "#00000066" }}>
              <Card>
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: "700" }}>Novo lembrete</Text>
                <Field label="Título" value={reminderTitle} onChangeText={setReminderTitle} maxLength={255} />
                <DatePickerField label="Data" value={reminderDate} onChangeText={setReminderDate} />
                <Field label="Descrição (opcional)" value={reminderDescription} onChangeText={setReminderDescription} maxLength={2000} />
                <PrimaryButton title="Salvar lembrete" onPress={() => void saveReminder()} loading={savingReminder} />
              </Card>
            </ModalBackdrop>
          </Modal>
        </>
      ) : null}

      {tool === "health" ? (
        overview ? (
          <>
            <Card style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
              <MaterialCommunityIcons name="heart-pulse" size={22} color={colors.action} />
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>
                  {historicalScore === null ? "Indicadores sem nota estimada" : `Pontuação registrada: ${historicalScore}/100`}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>
                  {historicalScore === null ? "A API ainda não calcula uma pontuação consolidada. Estes são valores confirmados, sem diagnóstico presumido." : "Pontuação salva pela API; não recalculada nesta tela."}
                </Text>
              </View>
            </Card>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Metric label="Receitas confirmadas no mês" value={money(overview.confirmedIncome)} tone="income" />
              <Metric label="Despesas confirmadas no mês" value={money(overview.confirmedExpenses)} tone="expense" />
              <Metric label="Resultado mensal" value={money(Number(overview.confirmedIncome) - Number(overview.confirmedExpenses))} tone={Number(overview.confirmedIncome) >= Number(overview.confirmedExpenses) ? "income" : "expense"} />
              <Metric label="Saldo confirmado" value={money(overview.confirmedBalance)} caption="Não equivale necessariamente à reserva de emergência" />
            </View>
            <Card>
              <Text style={{ color: colors.text, fontSize: 13, fontWeight: "700" }}>Sobre os indicadores</Text>
              <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 17 }}>
                Compromissos planejados: {money(overview.plannedCommitments)}. Não há fórmula de saúde financeira habilitada para criar uma nota ou recomendação automática.
              </Text>
              {health?.period_start || health?.period_end ? (
                <Text style={{ color: colors.muted, fontSize: 10 }}>
                  Avaliação armazenada: {health.period_start ? formatDateInSaoPaulo(health.period_start) : "—"} a {health.period_end ? formatDateInSaoPaulo(health.period_end) : "—"}
                </Text>
              ) : null}
            </Card>
          </>
        ) : null
      ) : null}

      {tool === "analytics" || tool === "reports" ? (
        <>
          <Selector values={[3, 6, 12]} selected={period} onSelect={setPeriod} colors={colors} />
          {tool === "analytics" ? (
            <>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Metric label="Receitas confirmadas" value={money(incomeTotal)} tone="income" />
                <Metric label="Despesas confirmadas" value={money(expensesTotal)} tone="expense" />
                <Metric label="Resultado" value={money(incomeTotal - expensesTotal)} tone={incomeTotal >= expensesTotal ? "income" : "expense"} />
                <Metric label="Planejado" value={money(plannedTotal)} />
              </View>
              <Card>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>Receitas x despesas por mês</Text>
                <View style={{ gap: 12, marginTop: 6 }}>
                  {cashflow.map((row) => {
                    const income = Number(row.confirmed_income);
                    const expenses = Number(row.confirmed_expenses);
                    return (
                      <View key={row.month} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Text style={{ width: 34, color: colors.muted, fontSize: 10, textTransform: "capitalize" }}>{monthLabel(row.month).slice(0, 3)}</Text>
                        <View style={{ flex: 1, gap: 4 }}>
                          <View style={{ height: 6, width: `${Math.max(1, income / maximumFlow * 100)}%`, borderRadius: 99, backgroundColor: colors.success }} />
                          <View style={{ height: 6, width: `${Math.max(1, expenses / maximumFlow * 100)}%`, borderRadius: 99, backgroundColor: colors.error }} />
                        </View>
                      </View>
                    );
                  })}
                </View>
                <Text style={{ color: colors.muted, fontSize: 10 }}>Verde: receitas · Vermelho: despesas confirmadas</Text>
              </Card>
            </>
          ) : (
            <>
              <Card>
                <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>Resumo do período</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>{cashflow.length} meses · {monthLabel(cashflow[0]?.month ?? currentMonthInSaoPaulo())} a {monthLabel(cashflow[cashflow.length - 1]?.month ?? currentMonthInSaoPaulo())}</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  <Metric label="Receitas" value={money(incomeTotal)} tone="income" />
                  <Metric label="Despesas" value={money(expensesTotal)} tone="expense" />
                  <Metric label="Planejado" value={money(plannedTotal)} />
                  <Metric label="Resultado" value={money(incomeTotal - expensesTotal)} tone={incomeTotal >= expensesTotal ? "income" : "expense"} />
                </View>
                {cashflow.map((row) => (
                  <View key={row.month} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
                    <Text style={{ flex: 1, color: colors.text, fontSize: 11, textTransform: "capitalize" }}>{monthLabel(row.month)}</Text>
                    <Text style={{ color: colors.success, fontSize: 10 }}>{money(row.confirmed_income)}</Text>
                    <Text style={{ color: colors.error, fontSize: 10 }}>{money(row.confirmed_expenses)}</Text>
                  </View>
                ))}
              </Card>
              <PrimaryButton title="Compartilhar relatório CSV" onPress={() => void shareReport()} icon="share-variant-outline" />
            </>
          )}
        </>
      ) : null}
    </Screen>
  );
}
