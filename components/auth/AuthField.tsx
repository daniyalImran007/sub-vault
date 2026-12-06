import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import { useState, type ReactNode, type Ref } from "react";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { colors } from "@/constants/theme";

interface AuthFieldProps extends Omit<TextInputProps, "className"> {
  label: string;
  error?: string;
  /** Turns the field into a password field with a show/hide toggle. */
  secureToggle?: boolean;
  /** Slot on the right of the label, e.g. a "Forgot password?" link. */
  labelAccessory?: ReactNode;
  /** Content under the input when there is no error, e.g. password rules. */
  hint?: ReactNode;
  ref?: Ref<TextInput>;
}

export default function AuthField({
  label,
  error,
  secureToggle,
  labelAccessory,
  hint,
  onFocus,
  onBlur,
  ref,
  ...inputProps
}: AuthFieldProps) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  return (
    <View className="auth-field">
      <View className="auth-label-row">
        <Text className="auth-label" nativeID={`${label}-label`}>
          {label}
        </Text>
        {labelAccessory}
      </View>

      <View
        className={clsx(
          "auth-input-wrap",
          focused && "auth-input-wrap-focused",
          error && "auth-input-wrap-error",
        )}
      >
        <TextInput
          ref={ref}
          className="auth-input-field"
          placeholderTextColor={colors.mutedForeground}
          selectionColor={colors.accent}
          secureTextEntry={secureToggle && !revealed}
          multiline={false}
          numberOfLines={1}
          accessibilityLabel={label}
          accessibilityLabelledBy={`${label}-label`}
          accessibilityHint={error}
          aria-invalid={!!error}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...inputProps}
        />
        {secureToggle && (
          <Pressable
            onPress={() => setRevealed((r) => !r)}
            className="auth-input-toggle"
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={revealed ? "Hide password" : "Show password"}
          >
            <Ionicons
              name={revealed ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={colors.mutedForeground}
            />
          </Pressable>
        )}
      </View>

      {error ? (
        <Text className="auth-error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : (
        hint
      )}
    </View>
  );
}
