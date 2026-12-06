import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import { Text, View } from "react-native";
import { colors } from "@/constants/theme";
import { PASSWORD_RULES } from "@/lib/auth";

/** Live checklist under a new-password field: shows progress, not just failure. */
export default function PasswordRules({ password }: { password: string }) {
  return (
    <View className="auth-rules">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        return (
          <View
            key={rule.id}
            className="auth-rule-row"
            accessibilityLabel={`${rule.label}: ${met ? "met" : "not met"}`}
          >
            <Ionicons
              name={met ? "checkmark-circle" : "ellipse-outline"}
              size={14}
              color={met ? colors.success : colors.mutedForeground}
            />
            <Text className={clsx("auth-rule-text", met && "auth-rule-text-met")}>
              {rule.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
