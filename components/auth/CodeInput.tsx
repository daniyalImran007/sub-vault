import { clsx } from "clsx";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { OTP_LENGTH } from "@/lib/auth";

interface CodeInputProps {
  value: string;
  onChange: (code: string) => void;
  /** Called once every digit is filled: lets the screen verify without a tap. */
  onComplete?: (code: string) => void;
  error?: string;
  editable?: boolean;
}

/**
 * Six boxes backed by one hidden TextInput, so iOS/Android one-time-code
 * autofill and paste both fill every box at once.
 */
export default function CodeInput({
  value,
  onChange,
  onComplete,
  error,
  editable = true,
}: CodeInputProps) {
  const inputRef = useRef<TextInput>(null);
  const [focused, setFocused] = useState(true);

  const handleChange = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, OTP_LENGTH);
    onChange(digits);
    if (digits.length === OTP_LENGTH) onComplete?.(digits);
  };

  return (
    <View className="auth-field">
      <Pressable
        className="auth-otp-row"
        onPress={() => inputRef.current?.focus()}
        accessible={false}
      >
        {Array.from({ length: OTP_LENGTH }, (_, i) => {
          const isActive =
            focused && (i === value.length || (i === OTP_LENGTH - 1 && value.length === OTP_LENGTH));
          return (
            <View
              key={i}
              className={clsx(
                "auth-otp-cell",
                isActive && "auth-otp-cell-active",
                error && "auth-otp-cell-error",
              )}
            >
              <Text className="auth-otp-digit">{value[i] ?? ""}</Text>
            </View>
          );
        })}

        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={handleChange}
          editable={editable}
          maxLength={OTP_LENGTH}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          autoFocus
          caretHidden
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={`Verification code, ${OTP_LENGTH} digits`}
          accessibilityHint={error}
          style={styles.hiddenInput}
        />
      </Pressable>

      {error && (
        <Text className="auth-error text-center" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Covers the boxes so taps land on the real input; near-zero opacity keeps paste menus working.
  hiddenInput: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.015,
    color: "transparent",
  },
});
