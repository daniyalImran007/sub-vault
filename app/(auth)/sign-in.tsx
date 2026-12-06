import { useSignIn } from "@clerk/expo";
import { Link, router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import AuthButton from "@/components/auth/AuthButton";
import AuthField from "@/components/auth/AuthField";
import AuthLayout from "@/components/auth/AuthLayout";
import CodeInput from "@/components/auth/CodeInput";
import FormBanner from "@/components/auth/FormBanner";
import { useResendCooldown } from "@/hooks/useResendCooldown";
import {
  hasErrors,
  maskEmail,
  normalizeEmail,
  parseAuthError,
  validateCode,
  validateEmail,
  validatePasswordPresent,
  type FieldErrors,
} from "@/lib/auth";
import { finalizeSession } from "@/lib/finalizeSession";

type Field = "email" | "password" | "code";
type SecondFactor = "email_code" | "phone_code" | "totp";

const FIELDS: readonly Field[] = ["email", "password", "code"];

const FACTOR_COPY: Record<SecondFactor, { title: string; subtitle: (email: string) => string }> = {
  email_code: {
    title: "Check your email",
    subtitle: (email) => `For your security, enter the 6-digit code we sent to ${maskEmail(email)}.`,
  },
  phone_code: {
    title: "Check your phone",
    subtitle: () => "Enter the 6-digit code we texted to your phone.",
  },
  totp: {
    title: "Two-step verification",
    subtitle: () => "Enter the 6-digit code from your authenticator app.",
  },
};

export default function SignIn() {
  const { signIn } = useSignIn();
  const params = useLocalSearchParams<{ email?: string; notice?: string }>();

  const [email, setEmail] = useState(params.email ?? "");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [formError, setFormError] = useState<string>();
  const [notice, setNotice] = useState(params.notice);
  const [factor, setFactor] = useState<SecondFactor | null>(null);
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

  const finish = async () => {
    const message = await finalizeSession(signIn);
    if (message) setFormError(message);
  };

  /** Sends the code for whichever second factor this account supports. */
  const startSecondFactor = async () => {
    const supported = signIn.supportedSecondFactors.map((f) => f.strategy);
    const next = (["email_code", "phone_code", "totp"] as const).find((s) =>
      supported.includes(s),
    );

    if (!next) {
      setFormError(
        "This account uses a verification method this app doesn't support yet. Please contact support.",
      );
      return;
    }

    if (next !== "totp") {
      const { error } =
        next === "email_code" ? await signIn.mfa.sendEmailCode() : await signIn.mfa.sendPhoneCode();
      if (error) return showError(error);
      cooldown.start();
    }

    setCode("");
    setFactor(next);
  };

  const handleSignIn = async () => {
    if (busy) return;
    const nextErrors = {
      email: validateEmail(email),
      password: validatePasswordPresent(password),
    };
    setErrors(nextErrors);
    setFormError(undefined);
    setNotice(undefined);
    if (hasErrors(nextErrors)) {
      if (!nextErrors.email && nextErrors.password) passwordRef.current?.focus();
      return;
    }

    setBusy(true);
    try {
      const { error } = await signIn.password({
        emailAddress: normalizeEmail(email),
        password,
      });
      if (error) return showError(error);

      switch (signIn.status) {
        case "complete":
          return await finish();
        case "needs_second_factor":
        case "needs_client_trust": // new device: Clerk asks for an email code
          return await startSecondFactor();
        default:
          setFormError("We couldn't finish signing you in. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (value = code) => {
    if (busy || !factor) return;
    const codeError = validateCode(value);
    if (codeError) return setErrors({ code: codeError });

    setBusy(true);
    try {
      const { error } =
        factor === "email_code"
          ? await signIn.mfa.verifyEmailCode({ code: value })
          : factor === "phone_code"
            ? await signIn.mfa.verifyPhoneCode({ code: value })
            : await signIn.mfa.verifyTOTP({ code: value });

      if (error) {
        setCode("");
        return showError(error);
      }
      if (signIn.status === "complete") return await finish();
      setFormError("We couldn't verify that code. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (!cooldown.canResend || busy || !factor || factor === "totp") return;
    setFormError(undefined);
    const { error } =
      factor === "email_code" ? await signIn.mfa.sendEmailCode() : await signIn.mfa.sendPhoneCode();
    if (error) return showError(error);
    cooldown.start();
    setNotice("A new code is on its way.");
  };

  const handleBack = async () => {
    await signIn.reset();
    setFactor(null);
    setCode("");
    setPassword("");
    setErrors({});
    setFormError(undefined);
    setNotice(undefined);
  };

  if (factor) {
    const copy = FACTOR_COPY[factor];
    return (
      <AuthLayout
        title={copy.title}
        subtitle={copy.subtitle(normalizeEmail(email))}
        onBack={handleBack}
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
            title="Verify and continue"
            loadingTitle="Verifying…"
            onPress={() => handleVerify()}
            loading={busy}
            disabled={code.length === 0}
          />
        </View>

        {factor !== "totp" && (
          <View className="auth-resend-row">
            <Text className="auth-link-copy">Didn&apos;t get it?</Text>
            <Pressable onPress={handleResend} disabled={!cooldown.canResend} hitSlop={8}>
              <Text className={cooldown.canResend ? "auth-link" : "auth-link-copy"}>
                {cooldown.canResend ? "Resend code" : `Resend in ${cooldown.remaining}s`}
              </Text>
            </Pressable>
          </View>
        )}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to keep every subscription and renewal in view."
    >
      <View className="auth-form">
        <FormBanner message={notice} tone="info" />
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
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
          editable={!busy}
        />

        <AuthField
          ref={passwordRef}
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            clearFieldError("password");
          }}
          error={errors.password}
          secureToggle
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={handleSignIn}
          editable={!busy}
          labelAccessory={
            <Pressable
              hitSlop={8}
              accessibilityRole="link"
              onPress={() =>
                router.push({
                  pathname: "/(auth)/forgot-password",
                  params: email ? { email: normalizeEmail(email) } : {},
                })
              }
            >
              <Text className="auth-link">Forgot password?</Text>
            </Pressable>
          }
        />

        <AuthButton title="Sign in" loadingTitle="Signing in…" onPress={handleSignIn} loading={busy} />

        <View className="auth-link-row">
          <Text className="auth-link-copy">Don&apos;t have an account?</Text>
          <Link href="/(auth)/sign-up" replace asChild>
            <Pressable hitSlop={8} accessibilityRole="link">
              <Text className="auth-link">Create account</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </AuthLayout>
  );
}
