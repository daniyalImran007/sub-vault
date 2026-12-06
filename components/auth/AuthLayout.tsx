import { Ionicons } from "@expo/vector-icons";
import { styled } from "nativewind";
import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView as RNSafeAreaView } from "react-native-safe-area-context";
import { colors } from "@/constants/theme";

const SafeAreaView = styled(RNSafeAreaView);

interface AuthLayoutProps {
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
  /** Rendered under the card, e.g. "New to SubVault? Create an account". */
  footer?: ReactNode;
  /** Shows a back button: used by multi-step flows (verify, reset). */
  onBack?: () => void;
  /** The brand block is large; hide it on follow-up steps to keep focus on the task. */
  showBrand?: boolean;
}

export function AuthBrand() {
  return (
    <View className="auth-brand-block" accessibilityRole="header">
      <View className="auth-logo-wrap">
        <View className="auth-logo-mark">
          <Text className="auth-logo-mark-text">S</Text>
        </View>
        <View>
          <Text className="auth-wordmark">SubVault</Text>
          <Text className="auth-wordmark-sub">Smart subscriptions</Text>
        </View>
      </View>
    </View>
  );
}

export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  onBack,
  showBrand = true,
}: AuthLayoutProps) {
  return (
    <SafeAreaView className="auth-safe-area" edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        className="auth-screen"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="auth-scroll"
          contentContainerClassName="auth-content"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {onBack && (
            <View className="auth-header-row">
              <Pressable
                onPress={onBack}
                className="auth-back"
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Go back"
              >
                <Ionicons name="chevron-back" size={22} color={colors.primary} />
              </Pressable>
            </View>
          )}

          {showBrand && <AuthBrand />}

          <View className="items-center">
            <Text className="auth-title text-center" accessibilityRole="header">
              {title}
            </Text>
            <Text className="auth-subtitle">{subtitle}</Text>
          </View>

          <View className="auth-card">{children}</View>

          {footer}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
