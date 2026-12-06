import { useSignIn } from "@clerk/expo";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import AuthButton from "@/components/auth/AuthButton";
import AuthField from "@/components/auth/AuthField";
import AuthLayout from "@/components/auth/AuthLayout";
import CodeInput from "@/components/auth/CodeInput";
import FormBanner from "@/components/auth/FormBanner";
import PasswordRules from "@/components/auth/PasswordRules";
import { useResendCooldown } from "@/hooks/useResendCooldown";
import {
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
type Step = "request" | "code" | "password";
const FIELDS: readonly Field[] = ["email", "password", "code"];

export default function ForgotPassword() {
  const { signIn } = useSignIn();
  const params = useLocalSearchParams<{ email?: string }>();

  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState(params.email ?? "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [formError, setFormError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState(false);
  const cooldown = useResendCooldown();

  // Start from a clean attempt: a half-finished sign-in would otherwise leak in.
  useEffect(() => {
    void signIn.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showError = (error: unknown) => {
    const parsed = parseAuthError(error, FIELDS);
    setErrors(parsed.fields);
    setFormError(parsed.form);
  };

  const clearFieldError = (field: Field) => {
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setFormError(undefined);
  };

  const sendCode = async () => {
    const { error: createError } = await signIn.create({ identifier: normalizeEmail(email) });
    if (createError) return showError(createError);
    const { error } = await signIn.resetPasswordEmailCode.sendCode();
    if (error) return showError(error);
    cooldown.start();
    return true;
  };

  const handleRequest = async () => {
    if (busy) return;
    const emailError = validateEmail(email);
    setErrors({ email: emailError });
    setFormError(undefined);
    if (emailError) return;

    setBusy(true);
    try {
      if (await sendCode()) {
        setCode("");
        setStep("code");
      }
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
      const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code: value });
      if (error) {
        setCode("");
        return showError(error);
      }
      setNotice(undefined);
      setStep("password");
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (!cooldown.canResend || busy) return;
    setFormError(undefined);
    const { error } = await signIn.resetPasswordEmailCode.sendCode();
    if (error) return showError(error);
    cooldown.start();
    setNotice("A new code is on its way.");
  };

  const handleReset = async () => {
    if (busy) return;
    const passwordError = validateNewPassword(password);
    setErrors({ password: passwordError });
    setFormError(undefined);
    if (passwordError) return;

    setBusy(true);
    try {
      const { error } = await signIn.resetPasswordEmailCode.submitPassword({
        password,
        signOutOfOtherSessions: true,
      });
      if (error) return showError(error);

      if (signIn.status === "complete") {
        const message = await finalizeSession(signIn);
        if (message) setFormError(message);
        return;
      }

      // e.g. MFA is on: the password is changed, so send them through normal sign-in.
      await signIn.reset();
      router.replace({
        pathname: "/(auth)/sign-in",
        params: {
          email: normalizeEmail(email),
          notice: "Password updated. Sign in with your new password.",
        },
      });
    } finally {
      setBusy(false);
    }
  };

  const goBack = () => {
    setErrors({});
    setFormError(undefined);
    setNotice(undefined);
    if (step === "request") return router.back();
    void signIn.reset();
    setStep("request");
  };

  if (step === "code") {
    return (
      <AuthLayout
        title="Check your email"
        subtitle={
          <>
            Enter the 6-digit code we sent to{" "}
            <Text className="auth-email-strong">{maskEmail(normalizeEmail(email))}</Text>
          </>
        }
        onBack={goBack}
        showBrand={false}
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
            title="Continue"
            loadingTitle="Checking code…"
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

  if (step === "password") {
    return (
      <AuthLayout
        title="Set a new password"
        subtitle="Choose a strong password you haven't used here before."
        onBack={goBack}
        showBrand={false}
      >
        <View className="auth-form">
          <FormBanner message={formError} />
          <AuthField
            label="New password"
            placeholder="Create a new password"
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              clearFieldError("password");
            }}
            error={errors.password}
            hint={<PasswordRules password={password} />}
            secureToggle
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={handleReset}
            editable={!busy}
          />
          <AuthButton
            title="Update password"
            loadingTitle="Updating…"
            onPress={handleReset}
            loading={busy}
          />
        </View>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter the email you use for SubVault and we'll send you a reset code."
      onBack={goBack}
      showBrand={false}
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
          autoFocus={!email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="send"
          onSubmitEditing={handleRequest}
          editable={!busy}
        />
        <AuthButton
          title="Send reset code"
          loadingTitle="Sending…"
          onPress={handleRequest}
          loading={busy}
        />
      </View>
    </AuthLayout>
  );
}
