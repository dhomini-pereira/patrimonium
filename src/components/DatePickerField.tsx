import React, { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ModalBackdrop } from "@/components/ui";
import { useAppColors } from "@/theme/colors";
import {
  addMonthsToKey,
  formatDateInSaoPaulo,
  formatMonthInSaoPaulo,
  parseBrazilianDate,
  todayDateKeyInSaoPaulo,
} from "@/utils/date";

const weekDays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export function DatePickerField({
  label,
  value,
  onChangeText,
  optional = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  optional?: boolean;
}) {
  const colors = useAppColors();
  const [visible, setVisible] = useState(false);
  const selectedDate = parseBrazilianDate(value);
  const [displayMonth, setDisplayMonth] = useState(() =>
    (selectedDate ?? todayDateKeyInSaoPaulo()).slice(0, 7),
  );

  useEffect(() => {
    if (visible) {
      setDisplayMonth((selectedDate ?? todayDateKeyInSaoPaulo()).slice(0, 7));
    }
  }, [selectedDate, visible]);

  const [yearText, monthText] = displayMonth.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const firstDayOffset =
    (new Date(Date.UTC(year, month - 1, 1, 12)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0, 12)).getUTCDate();
  const selectedKey = selectedDate ?? "";

  function chooseDay(day: number) {
    const dateKey = `${yearText}-${monthText}-${String(day).padStart(2, "0")}`;
    onChangeText(formatDateInSaoPaulo(dateKey));
    setVisible(false);
  }

  return (
    <>
      <View style={{ gap: 6 }}>
        <Text style={{ color: colors.text, fontSize: 13, fontWeight: "600" }}>
          {label}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value || "Selecionar data"}`}
          onPress={() => setVisible(true)}
          style={{
            minHeight: 46,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 8,
            backgroundColor: colors.background,
            paddingHorizontal: 12,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Text style={{ color: value ? colors.text : colors.muted, fontSize: 14 }}>
            {value || "Selecionar data"}
          </Text>
          <MaterialCommunityIcons
            name="calendar-month-outline"
            size={19}
            color={colors.action}
          />
        </Pressable>
      </View>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <ModalBackdrop
          onDismiss={() => setVisible(false)}
          style={{
            justifyContent: "center",
            alignItems: "center",
            padding: 20,
            backgroundColor: "#00000066",
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 360,
              borderRadius: 18,
              borderWidth: 1,
              borderColor: colors.border,
              backgroundColor: colors.surface,
              padding: 18,
              gap: 14,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mês anterior"
                onPress={() => setDisplayMonth((current) => addMonthsToKey(current, -1))}
                hitSlop={8}
                style={{ padding: 8 }}
              >
                <MaterialCommunityIcons
                  name="chevron-left"
                  size={24}
                  color={colors.action}
                />
              </Pressable>
              <Text
                style={{
                  color: colors.text,
                  fontSize: 16,
                  fontWeight: "700",
                  textTransform: "capitalize",
                }}
              >
                {formatMonthInSaoPaulo(displayMonth)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Próximo mês"
                onPress={() => setDisplayMonth((current) => addMonthsToKey(current, 1))}
                hitSlop={8}
                style={{ padding: 8 }}
              >
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={24}
                  color={colors.action}
                />
              </Pressable>
            </View>
            <View style={{ flexDirection: "row" }}>
              {weekDays.map((day, index) => (
                <Text
                  key={`${day}-${index}`}
                  style={{
                    width: "14.285%",
                    color: colors.muted,
                    textAlign: "center",
                    fontSize: 11,
                    fontWeight: "600",
                  }}
                >
                  {day}
                </Text>
              ))}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {Array.from({ length: firstDayOffset }, (_, index) => (
                <View key={`blank-${index}`} style={{ width: "14.285%", height: 42 }} />
              ))}
              {Array.from({ length: daysInMonth }, (_, index) => {
                const day = index + 1;
                const dayKey = `${yearText}-${monthText}-${String(day).padStart(2, "0")}`;
                const selected = dayKey === selectedKey;
                return (
                  <Pressable
                    key={dayKey}
                    accessibilityRole="button"
                    accessibilityLabel={String(day)}
                    accessibilityState={{ selected }}
                    onPress={() => chooseDay(day)}
                    style={{
                      width: "14.285%",
                      height: 42,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 17,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: selected ? colors.action : "transparent",
                      }}
                    >
                      <Text
                        style={{
                          color: selected ? colors.onAction : colors.text,
                          fontSize: 13,
                          fontWeight: selected ? "700" : "500",
                        }}
                      >
                        {day}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
            {optional ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onChangeText("");
                  setVisible(false);
                }}
                style={{ alignSelf: "flex-end", padding: 4 }}
              >
                <Text style={{ color: colors.action, fontSize: 13, fontWeight: "600" }}>
                  Limpar data
                </Text>
              </Pressable>
            ) : null}
          </View>
        </ModalBackdrop>
      </Modal>
    </>
  );
}
