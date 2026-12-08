import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { GoalsScreen } from "@/screens/GoalsScreen";
import {
  AnalyticsScreen,
  CalendarScreen,
  FinancialHealthScreen,
  ForecastScreen,
  ReportsScreen,
} from "@/screens/FinancialToolsScreen";
import { MoreScreen } from "@/screens/MoreScreen";
import { RecurrencesScreen } from "@/screens/RecurrencesScreen";
import { SubscriptionsScreen } from "@/screens/SubscriptionsScreen";
import { WealthScreen } from "@/screens/WealthScreen";
import type { MoreStackParamList } from "./types";

const Stack = createNativeStackNavigator<MoreStackParamList>();

export function MoreNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="More" component={MoreScreen} />
      <Stack.Screen name="Goals" component={GoalsScreen} />
      <Stack.Screen name="Wealth" component={WealthScreen} />
      <Stack.Screen name="Subscriptions" component={SubscriptionsScreen} />
      <Stack.Screen name="Recurrences" component={RecurrencesScreen} />
      <Stack.Screen name="Forecast" component={ForecastScreen} />
      <Stack.Screen name="Calendar" component={CalendarScreen} />
      <Stack.Screen name="FinancialHealth" component={FinancialHealthScreen} />
      <Stack.Screen name="Analytics" component={AnalyticsScreen} />
      <Stack.Screen name="Reports" component={ReportsScreen} />
    </Stack.Navigator>
  );
}
