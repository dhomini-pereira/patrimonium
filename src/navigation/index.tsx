import React from "react";
import { Pressable, Text } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { MaterialTopTabBarProps } from "@react-navigation/material-top-tabs";
import { ActivityIndicator, Dimensions, StyleSheet, View } from "react-native";
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from "@react-navigation/native";
import { createMaterialTopTabNavigator } from "@react-navigation/material-top-tabs";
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
const Tabs = createMaterialTopTabNavigator<MainTabParamList>();

const tabIcons = {
  Home: "home-outline",
  Transactions: "receipt-text-outline",
  Cards: "credit-card-outline",
  More: "view-grid-outline",
} as const;

function MainTabBar({
  state,
  descriptors,
  navigation,
  onAddPress,
}: MaterialTopTabBarProps & { onAddPress: () => void }) {
  const colors = useAppColors();
  const insets = useSafeAreaInsets();

  const addButton = (
    <View key="add" style={{ flex: 1, alignItems: "center" }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Adicionar lançamento"
        onPress={onAddPress}
        style={({ pressed }) => ({
          width: 48,
          height: 48,
          borderRadius: 999,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.action,
          borderWidth: 4,
          borderColor: colors.background,
          marginTop: -22,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <MaterialCommunityIcons name="plus" size={22} color={colors.onAction} />
      </Pressable>
    </View>
  );

  const items = state.routes.map((route, index) => {
    const focused = state.index === index;
    const label = descriptors[route.key].options.title ?? route.name;
    const color = focused ? colors.action : colors.muted;

    const onPress = () => {
      const event = navigation.emit({
        type: "tabPress",
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        navigation.navigate(route.name, route.params);
      }
    };

    return (
      <Pressable
        key={route.key}
        accessibilityRole="button"
        accessibilityState={focused ? { selected: true } : {}}
        onPress={onPress}
        style={{ flex: 1, alignItems: "center", gap: 2 }}
      >
        <MaterialCommunityIcons
          name={tabIcons[route.name as keyof typeof tabIcons]}
          size={24}
          color={color}
        />
        <Text style={{ fontSize: 10, fontWeight: "500", color }}>{label}</Text>
      </Pressable>
    );
  });

  // botão entre a 2ª e a 3ª aba (Lançamentos | + | Cartões)
  const withAdd = [...items.slice(0, 2), addButton, ...items.slice(2)];

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "flex-start",
        height: 64 + insets.bottom,
        paddingTop: 8,
        paddingBottom: Math.max(insets.bottom, 6),
        backgroundColor: colors.surface,
        borderTopColor: colors.border,
        borderTopWidth: StyleSheet.hairlineWidth,
      }}
    >
      {withAdd}
    </View>
  );
}

function MainTabs() {
  const rootNavigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return (
    <Tabs.Navigator
      initialRouteName="Home"
      tabBarPosition="bottom"
      initialLayout={{ width: Dimensions.get("window").width }}
      tabBar={(props) => (
        <MainTabBar
          {...props}
          onAddPress={() => rootNavigation.navigate("AddTransaction")}
        />
      )}
      screenOptions={{
        swipeEnabled: true,
        animationEnabled: true,
        lazy: true,
        lazyPreloadDistance: 1,
      }}
    >
      <Tabs.Screen
        name="Home"
        component={DashboardScreen}
        options={{ title: "Início" }}
      />
      <Tabs.Screen
        name="Transactions"
        component={TransactionsScreen}
        options={{ title: "Lançamentos" }}
      />
      <Tabs.Screen
        name="Cards"
        component={CardsScreen}
        options={{ title: "Cartões" }}
      />
      <Tabs.Screen
        name="More"
        component={MoreNavigator}
        options={{ title: "Mais" }}
      />
    </Tabs.Navigator>
  );
}

export default function AppNavigation() {
  const colors = useAppColors();
  const { user, isLoading, needsFamilySetup } = useSession();
  const baseTheme = colors.background === "#101D2C" ? DarkTheme : DefaultTheme;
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

  const hasBooted = React.useRef(false);
  if (!isLoading) hasBooted.current = true;

  if (isLoading && !hasBooted.current) {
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
          <>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen
              name="AddTransaction"
              component={NewTransactionScreen}
              options={{ presentation: "modal" }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
