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
import { useRealtimeSync } from "@/store/RealtimeSyncProvider";
import { apiRequest, ApiError } from "@/services/api";
import {
  Card,
  ErrorBanner,
  Field,
  ModalBackdrop,
  PageTitle,
  PrimaryButton,
  Screen,
  SectionHeading,
} from "@/components/ui";
import { useAppColors } from "@/theme/colors";
import {
  calendarDaysBetween,
  formatDateInSaoPaulo,
  todayDateKeyInSaoPaulo,
} from "@/utils/date";

interface CreditCardInvoice {
  id: string;
  status: string;
  due_date: string;
  total_amount: string;
  paid_amount: string;
}

interface CreditCard {
  id: string;
  name: string;
  last_four_digits: string | null;
  credit_limit: string;
  closing_day: number;
  due_day: number;
  used_amount: string;
  invoices: CreditCardInvoice[];
}

interface CreditCardResponse {
  data: Omit<CreditCard, "invoices">[];
}

interface InvoiceResponse {
  data: CreditCardInvoice[];
}

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function numberValue(value: string): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function remainingInvoice(invoice: CreditCardInvoice): number {
  return Math.max(
    0,
    numberValue(invoice.total_amount) - numberValue(invoice.paid_amount),
  );
}

function openInvoices(card: CreditCard): CreditCardInvoice[] {
  return card.invoices.filter(
    (invoice) => invoice.status !== "paid" && remainingInvoice(invoice) > 0,
  );
}

function cardInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase("pt-BR"))
    .join("");
}

export function CardsScreen() {
  const { version: realtimeVersion } = useRealtimeSync();
  const colors = useAppColors();
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [name, setName] = useState("");
  const [limit, setLimit] = useState("");
  const [closingDay, setClosingDay] = useState("");
  const [dueDay, setDueDay] = useState("");
  const [lastFour, setLastFour] = useState("");

  const loadCards = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest<CreditCardResponse>(
        "/api/v1/credit-cards",
      );
      const cardsWithInvoices = await Promise.all(
        response.data.map(async (card) => {
          const invoices = await apiRequest<InvoiceResponse>(
            `/api/v1/credit-cards/${card.id}/invoices`,
          );
          return { ...card, invoices: invoices.data };
        }),
      );
      setCards(cardsWithInvoices);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível carregar os cartões.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadCards();
    }, [loadCards, realtimeVersion]),
  );

  const summary = useMemo(() => {
    const outstanding = cards.flatMap(openInvoices);
    const openTotal = outstanding.reduce(
      (total, invoice) => total + remainingInvoice(invoice),
      0,
    );
    const nextInvoice = [...outstanding].sort((a, b) =>
      a.due_date.localeCompare(b.due_date),
    )[0];
    const usedLimit = cards.reduce(
      (total, card) => total + numberValue(card.used_amount),
      0,
    );
    const totalLimit = cards.reduce(
      (total, card) => total + numberValue(card.credit_limit),
      0,
    );
    return { openTotal, nextInvoice, usedLimit, totalLimit };
  }, [cards]);

  async function addCard() {
    const parsedLimit = Number(limit.trim().replace(/\./g, "").replace(",", "."));
    const parsedClosingDay = Number(closingDay);
    const parsedDueDay = Number(dueDay);
    const cleanLastFour = lastFour.trim();
    if (!name.trim()) {
      setFormError("Informe o nome do cartão.");
      return;
    }
    if (!Number.isFinite(parsedLimit) || parsedLimit < 0) {
      setFormError("Informe um limite válido.");
      return;
    }
    if (
      !Number.isInteger(parsedClosingDay) ||
      parsedClosingDay < 1 ||
      parsedClosingDay > 31 ||
      !Number.isInteger(parsedDueDay) ||
      parsedDueDay < 1 ||
      parsedDueDay > 31
    ) {
      setFormError("Informe dias de fechamento e vencimento entre 1 e 31.");
      return;
    }
    if (cleanLastFour && !/^\d{4}$/.test(cleanLastFour)) {
      setFormError("Os últimos dígitos devem conter exatamente 4 números.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      await apiRequest("/api/v1/credit-cards", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          creditLimit: parsedLimit.toFixed(2),
          closingDay: parsedClosingDay,
          dueDay: parsedDueDay,
          ...(cleanLastFour ? { lastFourDigits: cleanLastFour } : {}),
        }),
      });
      setAddOpen(false);
      setName("");
      setLimit("");
      setClosingDay("");
      setDueDay("");
      setLastFour("");
      await loadCards();
    } catch (requestError) {
      setFormError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível adicionar o cartão.",
      );
    } finally {
      setSaving(false);
    }
  }

  const today = todayDateKeyInSaoPaulo();

  return (
    <>
      <Screen refreshing={loading} onRefresh={() => void loadCards()}>
        <PageTitle
          title="Cartões"
          subtitle={`${cards.length} ${cards.length === 1 ? "cartão cadastrado" : "cartões cadastrados"}`}
        />

        {error ? <ErrorBanner message={error} /> : null}

        <Card style={{ backgroundColor: colors.primary, borderColor: colors.primary }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.onPrimary, fontSize: 13, fontWeight: "600" }}>
                Total de faturas abertas
              </Text>
              <Text style={{ color: colors.onPrimary, fontSize: 26, fontWeight: "700", marginTop: 6 }}>
                {currency.format(summary.openTotal)}
              </Text>
              <Text style={{ color: colors.onPrimary, opacity: 0.85, fontSize: 12, marginTop: 4 }}>
                Vencimento próximo:{" "}
                {summary.nextInvoice
                  ? currency.format(remainingInvoice(summary.nextInvoice))
                  : currency.format(0)}
              </Text>
            </View>
            <MaterialCommunityIcons
              name="credit-card-outline"
              size={28}
              color={colors.gold}
            />
          </View>
        </Card>

        <View style={{ flexDirection: "row", gap: 12 }}>
          <Card style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Limite utilizado</Text>
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: "700" }}>
              {currency.format(summary.usedLimit)}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              De {currency.format(summary.totalLimit)}
            </Text>
          </Card>
          <Card style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Limite disponível</Text>
            <Text style={{ color: colors.success, fontSize: 16, fontWeight: "700" }}>
              {currency.format(Math.max(0, summary.totalLimit - summary.usedLimit))}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {cards.length} {cards.length === 1 ? "cartão" : "cartões"}
            </Text>
          </Card>
        </View>

        <SectionHeading
          title="Seus cartões"
          action="Adicionar"
          onAction={() => {
            setFormError("");
            setAddOpen(true);
          }}
        />

        {loading && cards.length === 0 ? (
          <ActivityIndicator color={colors.action} />
        ) : cards.length === 0 ? (
          <Card>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: "600" }}>
              Nenhum cartão cadastrado
            </Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              Adicione seu primeiro cartão para acompanhar limites e faturas.
            </Text>
          </Card>
        ) : (
          cards.map((card, index) => {
            const invoices = openInvoices(card);
            const nextInvoice = [...invoices].sort((a, b) =>
              a.due_date.localeCompare(b.due_date),
            )[0];
            const used = numberValue(card.used_amount);
            const limitAmount = numberValue(card.credit_limit);
            const usage = limitAmount > 0 ? Math.min(1, used / limitAmount) : 0;
            const daysToDue = nextInvoice
              ? calendarDaysBetween(today, nextInvoice.due_date.slice(0, 10))
              : null;
            const isPrimary = index === 0;
            const cardBackground = isPrimary ? colors.primary : colors.surface;
            const cardText = isPrimary ? colors.onPrimary : colors.text;
            const cardMuted = isPrimary ? colors.onPrimary : colors.muted;

            return (
              <Card
                key={card.id}
                style={{
                  backgroundColor: cardBackground,
                  borderColor: isPrimary ? colors.primary : colors.border,
                }}
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: isPrimary ? colors.gold : colors.muted, fontSize: 11, fontWeight: "600" }}>
                      CARTÃO {card.last_four_digits ? `•••• ${card.last_four_digits}` : ""}
                    </Text>
                    <Text style={{ color: cardText, fontSize: 16, fontWeight: "700", marginTop: 4 }}>
                      {card.name}
                    </Text>
                  </View>
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: isPrimary ? "rgba(255,255,255,0.14)" : colors.primaryContainer,
                    }}
                  >
                    <Text style={{ color: isPrimary ? colors.onPrimary : colors.primary, fontWeight: "700" }}>
                      {cardInitials(card.name)}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", gap: 8 }}>
                  <View>
                    <Text style={{ color: cardMuted, opacity: 0.8, fontSize: 12 }}>
                      {nextInvoice ? "Fatura em aberto" : "Fatura atual"}
                    </Text>
                    <Text style={{ color: cardText, fontSize: 20, fontWeight: "700", marginTop: 2 }}>
                      {currency.format(nextInvoice ? remainingInvoice(nextInvoice) : 0)}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end" }}>
                    <Text style={{ color: cardMuted, fontSize: 12 }}>
                      Fecha dia {card.closing_day}
                    </Text>
                    <Text style={{ color: cardMuted, fontSize: 12 }}>
                      Vence dia {card.due_day}
                    </Text>
                    {nextInvoice ? (
                      <Text style={{ color: cardMuted, fontSize: 12, marginTop: 2 }}>
                        {daysToDue !== null && daysToDue < 0
                          ? `Venceu ${formatDateInSaoPaulo(nextInvoice.due_date)}`
                          : `Vence ${formatDateInSaoPaulo(nextInvoice.due_date)}`}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={{ gap: 5 }}>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: isPrimary ? "rgba(255,255,255,0.22)" : colors.border, overflow: "hidden" }}>
                    <View
                      style={{
                        height: 6,
                        width: `${usage * 100}%`,
                        borderRadius: 3,
                        backgroundColor: usage >= 0.9 ? colors.error : colors.gold,
                      }}
                    />
                  </View>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: cardMuted, fontSize: 12 }}>
                      Usado: {currency.format(used)}
                    </Text>
                    <Text style={{ color: cardMuted, fontSize: 12 }}>
                      Disp.: {currency.format(Math.max(0, limitAmount - used))}
                    </Text>
                  </View>
                </View>
              </Card>
            );
          })
        )}

        <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: "center" }}>
          Controle manual: limites e faturas podem divergir dos valores da instituição emissora.
        </Text>
      </Screen>

      <Modal
        visible={addOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAddOpen(false)}
      >
        <ModalBackdrop
          onDismiss={() => setAddOpen(false)}
          style={{ justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.45)" }}
        >
          <View
            style={{
              backgroundColor: colors.background,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              padding: 20,
              gap: 14,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>
                Novo cartão
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fechar"
                onPress={() => setAddOpen(false)}
                hitSlop={12}
              >
                <MaterialCommunityIcons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>
            {formError ? <ErrorBanner message={formError} /> : null}
            <Field label="Nome" value={name} onChangeText={setName} placeholder="Ex.: Cartão principal" />
            <Field
              label="Limite (R$)"
              value={limit}
              onChangeText={setLimit}
              keyboardType="decimal-pad"
              placeholder="5000,00"
            />
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Dia de fechamento"
                  value={closingDay}
                  onChangeText={setClosingDay}
                  keyboardType="number-pad"
                  placeholder="10"
                  maxLength={2}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Dia de vencimento"
                  value={dueDay}
                  onChangeText={setDueDay}
                  keyboardType="number-pad"
                  placeholder="17"
                  maxLength={2}
                />
              </View>
            </View>
            <Field
              label="Últimos 4 dígitos (opcional)"
              value={lastFour}
              onChangeText={setLastFour}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="1234"
            />
            <PrimaryButton
              title="Salvar cartão"
              onPress={() => void addCard()}
              loading={saving}
            />
          </View>
        </ModalBackdrop>
      </Modal>
    </>
  );
}
