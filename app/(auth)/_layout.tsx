import { useAuth } from "@clerk/expo";
import { Redirect, Stack } from "expo-router";
import { colors } from "@/constants/theme";

export default function AuthLayout() {
  const { isLoaded, isSignedIn } = useAuth();

  // A signed-in user has no business on sign-in/sign-up: send them home.
  if (!isLoaded) return null;
  if (isSignedIn) return <Redirect href="/" />;

  return (
    <Stack
      initialRouteName="sign-in"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="sign-in" options={{ animation: "fade" }} />
      <Stack.Screen name="sign-up" options={{ animation: "fade" }} />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}
