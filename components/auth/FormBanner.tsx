import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import { Text, View } from "react-native";
import { colors } from "@/constants/theme";

interface FormBannerProps {
  message?: string;
  tone?: "error" | "info";
}

/** Form-level feedback that belongs to no single field. */
export default function FormBanner({ message, tone = "error" }: FormBannerProps) {
  if (!message) return null;
  const isInfo = tone === "info";

  return (
    <View
      className={clsx("auth-banner", isInfo && "auth-banner-info")}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ionicons
        name={isInfo ? "checkmark-circle" : "alert-circle"}
        size={18}
        color={isInfo ? colors.success : colors.destructive}
      />
      <Text className={clsx("auth-banner-text", isInfo && "auth-banner-text-info")}>
        {message}
      </Text>
    </View>
  );
}
