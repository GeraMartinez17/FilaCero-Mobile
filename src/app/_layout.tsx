import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { AuthProvider } from "../auth/AuthProvider";
import { colors } from "../theme";
import "../api/client";

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            staleTime: 15_000,
          },
        },
      }),
  );

  useEffect(() => {
    const unsubscribe = focusManager.setEventListener((setFocused) => {
      const onAppStateChange = (status: AppStateStatus) => {
        setFocused(status === "active");
      };
      const subscription = AppState.addEventListener("change", onAppStateChange);
      return () => subscription.remove();
    });
    return unsubscribe;
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
        </Stack>
      </AuthProvider>
    </QueryClientProvider>
  );
}
