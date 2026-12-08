import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

export type RootStackParamList = {
  Login: undefined;
  Register: undefined;
  FamilySetup: undefined;
  Main: undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Transactions: undefined;
  AddTransaction: undefined;
  Cards: undefined;
  More: undefined;
};

export type MoreStackParamList = {
  More: undefined;
  Goals: undefined;
  Wealth: undefined;
  Subscriptions: undefined;
  Recurrences: undefined;
  Forecast: undefined;
  Calendar: undefined;
  FinancialHealth: undefined;
  Analytics: undefined;
  Reports: undefined;
};

export type LoginScreenProps = NativeStackScreenProps<RootStackParamList, "Login">;
export type RegisterScreenProps = NativeStackScreenProps<RootStackParamList, "Register">;
export type FamilySetupScreenProps = NativeStackScreenProps<
  RootStackParamList,
  "FamilySetup"
>;
export type MainTabScreenProps<T extends keyof MainTabParamList> =
  BottomTabScreenProps<MainTabParamList, T>;
