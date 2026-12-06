import { useSignUp } from "@clerk/expo";
import { Link } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import AuthButton from "@/components/auth/AuthButton";
import AuthField from "@/components/auth/AuthField";
import AuthLayout from "@/components/auth/AuthLayout";
import CodeInput from "@/components/auth/CodeInput";
import FormBanner from "@/components/auth/FormBanner";
import PasswordRules from "@/components/auth/PasswordRules";
import { useResendCooldown } from "@/hooks/useResendCooldown";
import {
  hasErrors,
  maskEmail,
  normalizeEmail,
  parseAuthError,
  validateCode,
  validateEmail,
  validateNewPassword,
  type FieldErrors,
} from "@/lib/auth";
import { finalizeSession } from "@/lib/finalizeSession";

type Field = "email" | "password" | "code";
const FIELDS: readonly Field[] = ["email", "password", "code"];

export default function SignUp() {
  const { signUp } = useSignUp();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [formError, setFormError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [verifying, setVerifying] = useState(false);
  const [busy, setBusy] = useState(false);

  const passwordRef = useRef<TextInput>(null);
  const cooldown = useResendCooldown();

  const clearFieldError = (field: Field) => {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setFormError(undefined);
  };

  const showError = (error: unknown) => {
    const parsed = parseAuthError(error, FIELDS);
    setErrors(parsed.fields);
    setFormError(parsed.form);
  };

  const handleSignUp = async () => {
    if (busy) return;
    const nextErrors = {
      email: validateEmail(email),
      password: validateNewPassword(password),
    };
    setErrors(nextErrors);
    setFormError(undefined);
    if (hasErrors(nextErrors)) {
      if (!nextErrors.email && nextErrors.password) passwordRef.current?.focus();
      return;
    }

    setBusy(true);
    try {
      const { error } = await signUp.password({
        emailAddress: normalizeEmail(email),
        password,
      });
      if (error) return showError(error);

      // The Clerk instance requires fields this form doesn't collect (e.g. username).
      if (signUp.missingFields.length > 0) {
        setFormError(
          "Sign-up needs more details than this form collects. Please contact support.",
        );
        if (__DEV__) {
          console.warn("[auth] Clerk sign-up missing fields:", signUp.missingFields);
        }
        return;
      }

      const { error: sendError } = await signUp.verifications.sendEmailCode();
      if (sendError) return showError(sendError);

      cooldown.start();
      setCode("");
      setVerifying(true);
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (value = code) => {
    if (busy) return;
    const codeError = validateCode(value);
    if (codeError) return setErrors({ code: codeError });

    setBusy(true);
    try {
      const { error } = await signUp.verifications.verifyEmailCode({ code: value });
      if (error) {
        setCode("");
        return showError(error);
      }
      if (signUp.status === "complete") {
        const message = await finalizeSession(signUp);
        if (message) setFormError(message);
        return;
      }
      setFormError("We couldn't finish creating your account. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (!cooldown.canResend || busy) return;
    setFormError(undefined);
    const { error } = await signUp.verifications.sendEmailCode();
    if (error) return showError(error);
    cooldown.start();
    setNotice("A new code is on its way.");
  };

  const handleChangeEmail = async () => {
    await signUp.reset();
    setVerifying(false);
    setCode("");
    setErrors({});
    setFormError(undefined);
    setNotice(undefined);
  };

  if (verifying) {
    return (
      <AuthLayout
        title="Verify your email"
        subtitle={
          <>
            Enter the 6-digit code we sent to{" "}
            <Text className="auth-email-strong">{maskEmail(normalizeEmail(email))}</Text>
          </>
        }
        onBack={handleChangeEmail}
        showBrand={false}
        footer={
          <View className="auth-link-row">
            <Text className="auth-link-copy">Wrong email?</Text>
            <Pressable onPress={handleChangeEmail} hitSlop={8} accessibilityRole="button">
              <Text className="auth-link">Change it</Text>
            </Pressable>
          </View>
        }
      >
        <View className="auth-form">
          <FormBanner message={formError} />
          <FormBanner message={notice} tone="info" />
          <CodeInput
            value={code}
            onChange={(v) => {
              setCode(v);
              clearFieldError("code");
            }}
            onComplete={handleVerify}
            error={errors.code}
            editable={!busy}
          />
          <AuthButton
            title="Verify and continue"
            loadingTitle="Creating your account…"
            onPress={() => handleVerify()}
            loading={busy}
            disabled={code.length === 0}
          />
        </View>

        <View className="auth-resend-row">
          <Text className="auth-link-copy">Didn&apos;t get it?</Text>
          <Pressable onPress={handleResend} disabled={!cooldown.canResend} hitSlop={8}>
            <Text className={cooldown.canResend ? "auth-link" : "auth-link-copy"}>
              {cooldown.canResend ? "Resend code" : `Resend in ${cooldown.remaining}s`}
            </Text>
          </Pressable>
        </View>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Track every subscription, catch every renewal, and stop paying for what you don't use."
    >
      <View className="auth-form">
        <FormBanner message={formError} />

        <AuthField
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            clearFieldError("email");
          }}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          editable={!busy}
        />

        <AuthField
          ref={passwordRef}
          label="Password"
          placeholder="Create a password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            clearFieldError("password");
          }}
          error={errors.password}
          hint={<PasswordRules password={password} />}
          secureToggle
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={handleSignUp}
          editable={!busy}
        />

        <AuthButton
          title="Create account"
          loadingTitle="Creating account…"
          onPress={handleSignUp}
          loading={busy}
        />

        <View className="auth-link-row">
          <Text className="auth-link-copy">Already have an account?</Text>
          <Link href="/(auth)/sign-in" replace asChild>
            <Pressable hitSlop={8} accessibilityRole="link">
              <Text className="auth-link">Sign in</Text>
            </Pressable>
          </Link>
        </View>

        {/* Needed only on web if the Clerk app uses legacy bot protection; skipped on iOS/Android. */}
        <View nativeID="clerk-captcha" />
      </View>
    </AuthLayout>
  );
}
