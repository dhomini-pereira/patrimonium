import React, { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";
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
import { parseBrazilianDate } from "@/utils/date";
import { parseBrazilianAmount } from "@/utils/money";

type WealthSection = "assets" | "investments" | "debts";
interface Asset {
  id: string;
  name: string;
  category: string;
  current_value: string;
}

interface Investment {
  id: string;
  name: string;
  institution: string | null;
  kind: string;
  current_value: string;
}

interface Debt {
  id: string;
  name: string;
  kind: string;
  current_balance: string;
  status: string;
}

interface WealthSummary {
  assets: string;
  investments: string;
  debts: string;
  netWorth: string;
}

interface DataResponse<T> {
  data: T;
}

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const sectionLabels: Record<WealthSection, string> = {
  assets: "Bens e ativos",
  investments: "Investimentos",
  debts: "Dívidas",
};

const assetCategories = [
  "Imóveis",
  "Veículos",
  "Eletrônicos",
  "Móveis",
  "Equipamentos",
  "Joias",
  "Outros",
];

export function WealthScreen() {
  const { version: realtimeVersion } = useRealtimeSync();
  const colors = useAppColors();
  const [summary, setSummary] = useState<WealthSummary | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [section, setSection] = useState<WealthSection>("assets");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [institution, setInstitution] = useState("");
  const [acquisitionDate, setAcquisitionDate] = useState("");
  const [installmentPlanEnabled, setInstallmentPlanEnabled] = useState(false);
  const [installmentAmount, setInstallmentAmount] = useState("");
  const [installmentCount, setInstallmentCount] = useState("");
  const [firstDueOn, setFirstDueOn] = useState("");

  const loadWealth = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [wealthResponse, assetsResponse, investmentsResponse, debtsResponse] =
        await Promise.all([
          apiRequest<DataResponse<WealthSummary>>("/api/v1/wealth"),
          apiRequest<DataResponse<Asset[]>>("/api/v1/assets"),
          apiRequest<DataResponse<Investment[]>>("/api/v1/investments"),
          apiRequest<DataResponse<Debt[]>>("/api/v1/debt"),
        ]);
      setSummary(wealthResponse.data);
      setAssets(assetsResponse.data);
      setInvestments(investmentsResponse.data);
      setDebts(debtsResponse.data);
    } catch (requestError) {
      setError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível carregar o patrimônio.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadWealth();
    }, [loadWealth, realtimeVersion]),
  );

  const rows = useMemo(() => {
    if (section === "assets") {
      return assets.map((asset) => ({
        id: asset.id,
        name: asset.name,
        detail: asset.category,
        value: asset.current_value,
      }));
    }
    if (section === "investments") {
      return investments.map((investment) => ({
        id: investment.id,
        name: investment.name,
        detail: [investment.kind, investment.institution].filter(Boolean).join(" · "),
        value: investment.current_value,
      }));
    }
    return debts
      .filter((debt) => debt.status === "active")
      .map((debt) => ({
        id: debt.id,
        name: debt.name,
        detail: debt.kind,
        value: debt.current_balance,
      }));
  }, [assets, debts, investments, section]);

  async function addRecord() {
    const parsedAmount = parseBrazilianAmount(amount);
    if (!name.trim()) {
      setFormError("Informe uma descrição.");
      return;
    }
    if (!parsedAmount) {
      setFormError("Informe um valor válido maior que zero.");
      return;
    }
    if (section === "assets" && !category.trim()) {
      setFormError("Informe a categoria do bem.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      if (section === "assets") {
        const parsedInstallmentAmount = installmentPlanEnabled
          ? parseBrazilianAmount(installmentAmount)
          : null;
        const count = Number(installmentCount);
        const parsedFirstDueOn = installmentPlanEnabled
          ? parseBrazilianDate(firstDueOn)
          : null;
        if (
          installmentPlanEnabled &&
          (!parsedInstallmentAmount ||
            !Number.isInteger(count) ||
            count < 1 ||
            count > 360 ||
            !parsedFirstDueOn)
        ) {
          setFormError("Informe valor, quantidade (1 a 360) e primeira data válidos para as parcelas.");
          setSaving(false);
          return;
        }
        await apiRequest("/api/v1/assets", {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            category: category.trim(),
            currentValue: parsedAmount,
            ...(acquisitionDate
              ? { acquisitionDate: parseBrazilianDate(acquisitionDate) }
              : {}),
            ...(installmentPlanEnabled
              ? {
                  installmentPlan: {
                    amount: parsedInstallmentAmount,
                    count,
                    firstDueOn: parsedFirstDueOn,
                  },
                }
              : {}),
          }),
        });
      } else if (section === "investments") {
        await apiRequest("/api/v1/investments", {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            kind: category.trim() || "outro",
            ...(institution.trim() ? { institution: institution.trim() } : {}),
            currentValue: parsedAmount,
            contributionTotal: parsedAmount,
          }),
        });
      } else {
        await apiRequest("/api/v1/debt", {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            kind: category.trim() || "outro",
            principalAmount: parsedAmount,
            currentBalance: parsedAmount,
          }),
        });
      }
      setFormOpen(false);
      setName("");
      setCategory("");
      setAmount("");
      setInstitution("");
      setAcquisitionDate("");
      setInstallmentPlanEnabled(false);
      setInstallmentAmount("");
      setInstallmentCount("");
      setFirstDueOn("");
      await loadWealth();
    } catch (requestError) {
      setFormError(
        requestError instanceof ApiError
          ? requestError.message
          : "Não foi possível adicionar este item.",
      );
    } finally {
      setSaving(false);
    }
  }

  const sectionTotal =
    section === "assets"
      ? summary?.assets
      : section === "investments"
        ? summary?.investments
        : summary?.debts;

  return (
    <>
      <Screen refreshing={loading} onRefresh={() => void loadWealth()}>
        <BackPageTitle title="Patrimônio" subtitle="Bens, investimentos e obrigações." />
        {error ? <ErrorBanner message={error} /> : null}
        <Card style={{ backgroundColor: colors.primary, borderColor: colors.primary }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: colors.onPrimary, fontSize: 13, fontWeight: "600" }}>
              Patrimônio líquido
            </Text>
            <MaterialCommunityIcons name="bank-outline" size={23} color={colors.gold} />
          </View>
          <Text style={{ color: colors.onPrimary, fontSize: 28, fontWeight: "700" }}>
            {summary ? currency.format(Number(summary.netWorth)) : "—"}
          </Text>
          <Text style={{ color: colors.onPrimary, opacity: 0.85, fontSize: 12 }}>
            Ativos {currency.format(Number(summary?.assets ?? 0) + Number(summary?.investments ?? 0))} −
            {" "}Passivos {currency.format(Number(summary?.debts ?? 0))}
          </Text>
        </Card>
        <View style={{ flexDirection: "row", gap: 10 }}>
          {[
            ["Ativos", summary?.assets ?? "0", colors.success],
            ["Investido", summary?.investments ?? "0", colors.primary],
            ["Passivos", summary?.debts ?? "0", colors.error],
          ].map(([label, value, tint]) => (
            <Card key={label} style={{ flex: 1, padding: 12 }}>
              <Text style={{ color: colors.muted, fontSize: 11 }}>{label}</Text>
              <Text numberOfLines={1} style={{ color: tint, fontSize: 13, fontWeight: "700" }}>
                {currency.format(Number(value))}
              </Text>
            </Card>
          ))}
        </View>

        <View style={{ flexDirection: "row", gap: 6, padding: 4, borderRadius: 10, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          {(["assets", "investments", "debts"] as const).map((value) => {
            const selected = section === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setSection(value)}
                style={{
                  flex: 1,
                  minHeight: 40,
                  justifyContent: "center",
                  alignItems: "center",
                  borderRadius: 7,
                  backgroundColor: selected ? colors.action : "transparent",
                }}
              >
                <Text style={{ color: selected ? colors.onAction : colors.muted, fontSize: 11, fontWeight: "600" }}>
                  {sectionLabels[value]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <SectionHeading
          title={sectionLabels[section]}
          action="Adicionar"
          onAction={() => {
            setFormError("");
            setCategory(section === "assets" ? assetCategories[0] : "");
            setFormOpen(true);
          }}
        />
        <Text style={{ color: colors.muted, fontSize: 12 }}>
          Total: {currency.format(Number(sectionTotal ?? 0))}
        </Text>
        {loading && rows.length === 0 ? (
          <ActivityIndicator color={colors.action} />
        ) : rows.length === 0 ? (
          <Card>
            <Text style={{ color: colors.text, fontWeight: "600" }}>Nenhum item cadastrado</Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              Adicione itens manualmente para acompanhar a evolução do seu patrimônio.
            </Text>
          </Card>
        ) : (
          <Card style={{ paddingVertical: 4, gap: 0 }}>
            {rows.map((row, index) => (
              <View
                key={row.id}
                style={{
                  minHeight: 58,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  borderBottomWidth: index === rows.length - 1 ? 0 : 1,
                  borderBottomColor: colors.border,
                }}
              >
                <MaterialCommunityIcons
                  name={section === "debts" ? "receipt-text-outline" : section === "assets" ? "home-outline" : "chart-line"}
                  size={20}
                  color={section === "debts" ? colors.error : colors.primary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>{row.name}</Text>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>{row.detail}</Text>
                </View>
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: "600" }}>
                  {currency.format(Number(row.value))}
                </Text>
              </View>
            ))}
          </Card>
        )}
        <Text style={{ color: colors.muted, fontSize: 12, textAlign: "center" }}>
          Valores patrimoniais são informativos e não alteram o Meu Saldo.
        </Text>
      </Screen>

      <Modal visible={formOpen} transparent animationType="slide" onRequestClose={() => setFormOpen(false)}>
        <ModalBackdrop
          onDismiss={() => setFormOpen(false)}
          style={{ justifyContent: "flex-end", backgroundColor: "#00000066" }}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{
              maxHeight: "90%",
              backgroundColor: colors.background,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
            }}
            contentContainerStyle={{ padding: 20, gap: 14 }}
          >
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: colors.text, fontSize: 20, fontWeight: "700" }}>
                Adicionar · {sectionLabels[section]}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => setFormOpen(false)}>
                <MaterialCommunityIcons name="close" size={22} color={colors.muted} />
              </Pressable>
            </View>
            {formError ? <ErrorBanner message={formError} /> : null}
            <Field label="Nome" value={name} onChangeText={setName} placeholder="Ex.: Apartamento" />
            {section === "assets" ? (
              <View style={{ gap: 8 }}>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
                  Categoria
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {assetCategories.map((assetCategory) => {
                    const selected = category === assetCategory;
                    return (
                      <Pressable
                        key={assetCategory}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => setCategory(assetCategory)}
                        style={{
                          paddingHorizontal: 12,
                          minHeight: 36,
                          borderRadius: 18,
                          alignItems: "center",
                          justifyContent: "center",
                          backgroundColor: selected ? colors.primaryContainer : colors.surface,
                          borderWidth: 1,
                          borderColor: selected ? colors.action : colors.border,
                        }}
                      >
                        <Text style={{ color: selected ? colors.primary : colors.muted, fontSize: 12, fontWeight: "600" }}>
                          {assetCategory}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : (
              <Field
                label="Tipo"
                value={category}
                onChangeText={setCategory}
                placeholder="Renda fixa, ações, empréstimo..."
              />
            )}
            {section === "investments" ? (
              <Field label="Instituição (opcional)" value={institution} onChangeText={setInstitution} placeholder="Banco ou corretora" />
            ) : null}
            <Field label={section === "debts" ? "Saldo devedor (R$)" : "Valor atual (R$)"} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="10000,00" />
            {section === "assets" ? (
              <>
                <DatePickerField
                  label="Data de aquisição (opcional)"
                  value={acquisitionDate}
                  onChangeText={setAcquisitionDate}
                  optional
                />
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: installmentPlanEnabled }}
                  onPress={() => setInstallmentPlanEnabled((enabled) => !enabled)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}
                >
                  <MaterialCommunityIcons
                    name={installmentPlanEnabled ? "checkbox-marked" : "checkbox-blank-outline"}
                    size={21}
                    color={colors.action}
                  />
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
                    Ainda estou pagando em parcelas
                  </Text>
                </Pressable>
                {installmentPlanEnabled ? (
                  <>
                    <Field
                      label="Valor de cada parcela (R$)"
                      value={installmentAmount}
                      onChangeText={setInstallmentAmount}
                      keyboardType="decimal-pad"
                      placeholder="1500,00"
                    />
                    <Field
                      label="Quantidade de parcelas"
                      value={installmentCount}
                      onChangeText={setInstallmentCount}
                      keyboardType="number-pad"
                      placeholder="10"
                    />
                    <DatePickerField
                      label="Vencimento da primeira parcela"
                      value={firstDueOn}
                      onChangeText={setFirstDueOn}
                    />
                    <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>
                      As parcelas serão incluídas como despesas planejadas nos lançamentos dos meses correspondentes.
                    </Text>
                  </>
                ) : null}
              </>
            ) : null}
            <PrimaryButton title="Salvar item" onPress={() => void addRecord()} loading={saving} />
          </ScrollView>
        </ModalBackdrop>
      </Modal>
    </>
  );
}
