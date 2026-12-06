import { useClerk, useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import { router } from "expo-router";
import { styled } from "nativewind";
import { useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, Text, View } from "react-native";
import { SafeAreaView as RNSafeAreaView } from "react-native-safe-area-context";
import images from "@/constants/images";
import { colors } from "@/constants/theme";

const SafeAreaView = styled(RNSafeAreaView);

const Settings = () => {
  const { signOut } = useClerk();
  const { user } = useUser();
  const [loggingOut, setLoggingOut] = useState(false);

  const email = user?.primaryEmailAddress?.emailAddress;
  const name = user?.fullName || email?.split("@")[0] || "Your account";

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      // Ends the Clerk session and clears the token saved in SecureStore, so the
      // next launch also starts signed out.
      await signOut();
      // The auth guards would redirect anyway; replacing also clears the tab
      // history so "back" can't return to a signed-in screen.
      router.replace("/(auth)/sign-in");
    } catch {
      setLoggingOut(false);
      Alert.alert("Couldn't log out", "Please check your connection and try again.");
    }
  };

  const confirmLogout = () =>
    Alert.alert("Log out?", "You'll need to sign in again to see your subscriptions.", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: handleLogout },
    ]);

  return (
    <SafeAreaView className="flex-1 bg-background p-5">
      <Text className="list-title">Settings</Text>

      <View className="mt-5 sub-card bg-card flex-row items-center gap-4">
        <Image
          source={user?.hasImage ? { uri: user.imageUrl } : images.avatar}
          className="size-14 rounded-full"
        />
        <View className="min-w-0 flex-1">
          <Text className="sub-title" numberOfLines={1}>
            {name}
          </Text>
          <Text className="sub-meta" numberOfLines={1}>
            {email ?? "—"}
          </Text>
        </View>
      </View>

      <Pressable
        onPress={confirmLogout}
        disabled={loggingOut}
        accessibilityRole="button"
        accessibilityLabel="Log out"
        accessibilityState={{ disabled: loggingOut, busy: loggingOut }}
        className={clsx(
          "mt-6 flex-row items-center justify-center gap-2 rounded-full border border-destructive/25 bg-destructive/10 py-4",
          loggingOut && "opacity-60",
        )}
      >
        {loggingOut ? (
          <ActivityIndicator color={colors.destructive} />
        ) : (
          <>
            <Ionicons name="log-out-outline" size={20} color={colors.destructive} />
            <Text className="text-base font-sans-bold text-destructive">Log out</Text>
          </>
        )}
      </Pressable>
    </SafeAreaView>
  );
};

export default Settings;
