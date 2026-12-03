import { zodResolver } from "@hookform/resolvers/zod";
import { Link, router } from "expo-router";
import { ArrowRight, LockKeyhole } from "lucide-react-native";
import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { z } from "zod";
import { parseApiError } from "../../api/client";
import { useAuth } from "../../auth/useAuth";
import { loginSchema } from "../../auth/schemas";
import { Brand, FormField, InlineMessage, PrimaryButton, Screen } from "../../components/AppUI";
import { colors } from "../../theme";

type LoginValues = z.infer<typeof loginSchema>;

const loginErrors: Record<string, string> = {
  INVALID_CREDENTIALS: "El correo o la contraseña no son correctos.",
  ACCOUNT_DISABLED: "Esta cuenta está desactivada. Contacta al administrador.",
  ROLE_NOT_ALLOWED: "FilaCero móvil es exclusiva para cuentas de cliente.",
  TOO_MANY_REQUESTS: "Demasiados intentos. Espera un momento y vuelve a intentarlo.",
  NETWORK_ERROR: "No se pudo conectar con FilaCero. Revisa tu conexión.",
};

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const submit = form.handleSubmit(async (values) => {
    setServerError(null);
    try {
      await signIn(values);
      router.replace("/(tabs)/establishments");
    } catch (error) {
      const parsed = parseApiError(error);
      const code =
        error instanceof Error && "code" in error && typeof error.code === "string"
          ? error.code
          : parsed.code;
      setServerError(loginErrors[code] ?? parsed.message);
    }
  });

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.keyboard}
      >
        <Brand />
        <View style={styles.hero}>
          <View style={styles.iconCircle}><LockKeyhole color={colors.primary} size={24} /></View>
          <Text style={styles.title}>Qué gusto verte</Text>
          <Text style={styles.subtitle}>Inicia sesión para consultar tus turnos.</Text>
        </View>
        <View style={styles.form}>
          <FormField
            control={form.control}
            name="email"
            label="Correo electrónico"
            placeholder="nombre@correo.com"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            autoCapitalize="none"
            error={form.formState.errors.email?.message}
          />
          <FormField
            control={form.control}
            name="password"
            label="Contraseña"
            placeholder="Tu contraseña"
            secureTextEntry
            autoComplete="password"
            textContentType="password"
            error={form.formState.errors.password?.message}
          />
          {serverError ? <InlineMessage message={serverError} /> : null}
          <PrimaryButton
            title="Iniciar sesión"
            onPress={() => void submit()}
            loading={form.formState.isSubmitting}
          />
        </View>
        <View style={styles.registerLine}>
          <Text style={styles.registerPrompt}>¿Primera vez en FilaCero?</Text>
          <Link href="/(auth)/register" asChild>
            <Pressable accessibilityRole="link" style={styles.registerLink}>
              <Text style={styles.registerLinkText}>Crea tu cuenta</Text>
              <ArrowRight size={16} color={colors.primary} />
            </Pressable>
          </Link>
        </View>
        <Text style={styles.footnote}>Acceso exclusivo para clientes</Text>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  hero: { gap: 9, marginTop: 44, marginBottom: 28 },
  iconCircle: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 17,
    backgroundColor: colors.primarySoft,
    marginBottom: 8,
  },
  title: { color: colors.text, fontSize: 29, fontWeight: "800", letterSpacing: -0.6 },
  subtitle: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  form: { gap: 18 },
  registerLine: { alignItems: "center", gap: 7, marginTop: 26 },
  registerPrompt: { color: colors.muted, fontSize: 13 },
  registerLink: { flexDirection: "row", alignItems: "center", gap: 5, padding: 6 },
  registerLinkText: { color: colors.primary, fontSize: 14, fontWeight: "700" },
  footnote: { marginTop: "auto", paddingTop: 30, color: "#929bad", fontSize: 12, textAlign: "center" },
});
