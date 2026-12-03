import { useEffect } from "react";
import { ActivityIndicator, Text, View, StyleSheet } from "react-native";
import { router } from "expo-router";
import { Brand, PrimaryButton } from "../components/AppUI";
import { useAuth } from "../auth/useAuth";
import { colors } from "../theme";

export default function StartupScreen() {
  const {
    user,
    isReady,
    bootstrapError,
    activeTicketId,
    retryBootstrap,
  } = useAuth();

  useEffect(() => {
    if (!isReady || bootstrapError) return;
    if (!user) {
      router.replace("/(auth)/login");
      return;
    }
    router.replace(
      activeTicketId ? "/(tabs)/active-ticket" : "/(tabs)/establishments",
    );
  }, [activeTicketId, bootstrapError, isReady, user]);

  return (
    <View style={styles.container}>
      <Brand />
      {bootstrapError ? (
        <>
          <Text style={styles.error}>{bootstrapError}</Text>
          <PrimaryButton title="Reintentar" onPress={() => void retryBootstrap()} />
          <PrimaryButton
            title="Ir a iniciar sesión"
            secondary
            onPress={() => router.replace("/(auth)/login")}
          />
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.message}>Comprobando tu sesión…</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    padding: 28,
    backgroundColor: colors.background,
  },
  message: { color: colors.muted, fontSize: 14 },
  error: {
    color: colors.danger,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
});
