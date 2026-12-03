import { zodResolver } from "@hookform/resolvers/zod";
import { Link, router } from "expo-router";
import { ArrowLeft, UserRoundPlus } from "lucide-react-native";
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
import { registerSchema } from "../../auth/schemas";
import { Brand, FormField, InlineMessage, PrimaryButton, Screen } from "../../components/AppUI";
import { colors } from "../../theme";

type RegisterValues = z.infer<typeof registerSchema>;

export default function RegisterScreen() {
  const { register: registerClient } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      password: "",
      password_confirmation: "",
    },
  });

  const submit = form.handleSubmit(async ({ phone, ...values }) => {
    setServerError(null);
    try {
      await registerClient({ ...values, phone: phone || undefined });
      router.replace("/(tabs)/establishments");
    } catch (error) {
      const parsed = parseApiError(error);
      const message =
        parsed.code === "EMAIL_TAKEN"
          ? "Ya existe una cuenta con ese correo."
          : parsed.code === "TOO_MANY_REQUESTS"
            ? "Demasiados intentos. Espera un momento y vuelve a intentarlo."
            : parsed.code === "NETWORK_ERROR"
              ? "No se pudo conectar con FilaCero. Revisa tu conexión."
              : parsed.message;
      setServerError(message);
    }
  });

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.keyboard}
      >
        <Link href="/(auth)/login" asChild>
          <Pressable style={styles.back} accessibilityRole="link">
            <ArrowLeft size={18} color={colors.muted} />
            <Text style={styles.backText}>Volver</Text>
          </Pressable>
        </Link>
        <Brand />
        <View style={styles.hero}>
          <View style={styles.iconCircle}><UserRoundPlus color={colors.primary} size={24} /></View>
          <Text style={styles.title}>Crea tu cuenta</Text>
          <Text style={styles.subtitle}>Regístrate para encontrar y seguir tus turnos.</Text>
        </View>
        <View style={styles.form}>
          <FormField
            control={form.control}
            name="name"
            label="Nombre completo"
            placeholder="Tu nombre"
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
            error={form.formState.errors.name?.message}
          />
          <FormField
            control={form.control}
            name="email"
            label="Correo electrónico"
            placeholder="nombre@correo.com"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
            error={form.formState.errors.email?.message}
          />
          <FormField
            control={form.control}
            name="phone"
            label="Teléfono (opcional)"
            placeholder="951 000 0000"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            error={form.formState.errors.phone?.message}
          />
          <FormField
            control={form.control}
            name="password"
            label="Contraseña"
            placeholder="8 a 64 caracteres"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            error={form.formState.errors.password?.message}
          />
          <FormField
            control={form.control}
            name="password_confirmation"
            label="Confirmar contraseña"
            placeholder="Escribe de nuevo tu contraseña"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            error={form.formState.errors.password_confirmation?.message}
          />
          <Text style={styles.passwordHint}>
            Usa de 8 a 64 caracteres, incluyendo al menos una letra y un número. No uses
            tu correo como contraseña.
          </Text>
          {serverError ? <InlineMessage message={serverError} /> : null}
          <PrimaryButton
            title="Crear cuenta"
            onPress={() => void submit()}
            loading={form.formState.isSubmitting}
          />
        </View>
        <View style={styles.loginLine}>
          <Text style={styles.registerPrompt}>¿Ya tienes una cuenta?</Text>
          <Link href="/(auth)/login" asChild>
            <Pressable accessibilityRole="link" style={styles.registerLink}>
              <Text style={styles.registerLinkText}>Inicia sesión</Text>
            </Pressable>
          </Link>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  back: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 8, marginBottom: 12 },
  backText: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  hero: { gap: 8, marginTop: 20, marginBottom: 22 },
  iconCircle: {
    width: 50,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    marginBottom: 7,
  },
  title: { color: colors.text, fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  form: { gap: 15 },
  passwordHint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  registerPrompt: { color: colors.muted, fontSize: 13 },
  registerLink: { padding: 5 },
  registerLinkText: { color: colors.primary, fontSize: 14, fontWeight: "700" },
  loginLine: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 5, marginTop: 18 },
});
