import React from "react";
import { ActivityIndicator, View } from "react-native";
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppColors } from "@/theme/colors";
import { useSession } from "@/store/SessionProvider";
import { MoreNavigator } from "./MoreNavigator";
import { LoginScreen, RegisterScreen } from "@/screens/AuthScreens";
import { CardsScreen } from "@/screens/CardsScreen";
import { DashboardScreen } from "@/screens/DashboardScreen";
import { FamilySetupScreen } from "@/screens/FamilySetupScreen";
import { NewTransactionScreen } from "@/screens/NewTransactionScreen";
import { TransactionsScreen } from "@/screens/TransactionsScreen";
import type { MainTabParamList, RootStackParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<MainTabParamList>();

const tabIcons = {
  Home: "home-outline",
  Transactions: "receipt-text-outline",
  AddTransaction: "plus",
  Cards: "credit-card-outline",
  More: "view-grid-outline",
} as const;

function MainTabs() {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();
  return (
    <Tabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        animation: "shift",
        transitionSpec: {
          animation: "spring",
          config: { stiffness: 180, damping: 24, mass: 0.8 },
        },
        tabBarActiveTintColor: colors.action,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          height: 64 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 6),
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "500" },
        tabBarIcon: ({ color, size, focused }) => (
          <View
            style={
              route.name === "AddTransaction"
                ? {
                    width: 48,
                    height: 48,
                    borderRadius: 999,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.action,
                    borderWidth: 4,
                    borderColor: colors.background,
                    marginTop: -22,
                  }
                : undefined
            }
          >
            <MaterialCommunityIcons
              name={tabIcons[route.name]}
              size={route.name === "AddTransaction" ? 22 : size}
              color={
                route.name === "AddTransaction"
                  ? colors.onAction
                  : focused
                    ? colors.action
                    : color
              }
            />
          </View>
        ),
      })}
    >
      <Tabs.Screen name="Home" component={DashboardScreen} options={{ title: "Início" }} />
      <Tabs.Screen
        name="Transactions"
        component={TransactionsScreen}
        options={{ title: "Lançamentos" }}
      />
      <Tabs.Screen
        name="AddTransaction"
        component={NewTransactionScreen}
        options={{ title: "Adicionar" }}
      />
      <Tabs.Screen name="Cards" component={CardsScreen} options={{ title: "Cartões" }} />
      <Tabs.Screen name="More" component={MoreNavigator} options={{ title: "Mais" }} />
    </Tabs.Navigator>
  );
}

export default function AppNavigation() {
  const colors = useAppColors();
  const { user, isLoading, needsFamilySetup } = useSession();
  const baseTheme =
    colors.background === "#101D2C" ? DarkTheme : DefaultTheme;
  const theme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      background: colors.background,
      card: colors.surface,
      text: colors.text,
      border: colors.border,
      primary: colors.action,
    },
  };

  if (isLoading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.action} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator
        key={
          user
            ? needsFamilySetup
              ? "family-setup"
              : "authenticated"
            : "unauthenticated"
        }
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {!user ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : needsFamilySetup ? (
          <Stack.Screen name="FamilySetup" component={FamilySetupScreen} />
        ) : (
          <Stack.Screen name="Main" component={MainTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
