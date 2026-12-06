import { clsx } from "clsx";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { colors } from "@/constants/theme";

interface AuthButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** Text shown next to the spinner, e.g. "Signing in…". */
  loadingTitle?: string;
}

export default function AuthButton({
  title,
  onPress,
  loading,
  disabled,
  loadingTitle,
}: AuthButtonProps) {
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      accessibilityLabel={loading ? (loadingTitle ?? title) : title}
    >
      {({ pressed }) => (
        <View
          className={clsx(
            "auth-button",
            inactive && "auth-button-disabled",
            pressed && !inactive && "auth-button-pressed",
          )}
        >
          {loading ? (
            <View className="auth-button-row">
              <ActivityIndicator size="small" color={colors.primary} />
              <Text className="auth-button-text">{loadingTitle ?? title}</Text>
            </View>
          ) : (
            <Text className="auth-button-text">{title}</Text>
          )}
        </View>
      )}
    </Pressable>
  );
}
