import {
  type Control,
  Controller,
  type FieldValues,
  type Path,
} from "react-hook-form";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import type { ReactNode } from "react";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, spacing } from "../theme";

export function Screen({
  children,
  scroll = true,
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  contentStyle?: ViewStyle;
}) {
  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.screenContent, contentStyle]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screenContent, styles.fill, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.brand}>
      <View style={styles.brandMark}>
        <Text style={styles.brandLetter}>F</Text>
      </View>
      <Text style={[styles.brandText, compact && styles.brandCompact]}>FilaCero</Text>
    </View>
  );
}

export function FormField<T extends FieldValues>({
  control,
  name,
  label,
  error,
  ...inputProps
}: Omit<TextInputProps, "value" | "onChangeText" | "onBlur"> & {
  control: Control<T>;
  name: Path<T>;
  label: string;
  error?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <TextInput
            {...inputProps}
            style={[styles.input, error ? styles.inputError : null]}
            value={typeof field.value === "string" ? field.value : ""}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            placeholderTextColor="#a1aaba"
            autoCapitalize={inputProps.autoCapitalize ?? "none"}
            accessibilityLabel={label}
          />
        )}
      />
      {error ? <Text style={styles.fieldError}>{error}</Text> : null}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  secondary = false,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={loading || disabled}
      style={({ pressed }) => [
        styles.button,
        secondary ? styles.secondaryButton : null,
        pressed && !loading && !disabled ? styles.buttonPressed : null,
        loading || disabled ? styles.buttonDisabled : null,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={secondary ? colors.primary : "#fff"} />
      ) : (
        <Text style={[styles.buttonText, secondary ? styles.secondaryButtonText : null]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function InlineMessage({
  message,
  success = false,
}: {
  message: string;
  success?: boolean;
}) {
  return (
    <View style={[styles.message, success ? styles.successMessage : styles.errorMessage]}>
      <Text style={[styles.messageText, success ? styles.successText : styles.errorText]}>
        {message}
      </Text>
    </View>
  );
}

export function PageTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.pageTitle}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export const uiStyles = StyleSheet.create({
  card: {
    padding: spacing.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "700",
  },
  body: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
  },
});

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  screenContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.screen,
    paddingTop: 16,
    paddingBottom: 30,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  brandLetter: { color: "#fff", fontSize: 21, fontWeight: "800" },
  brandText: { color: colors.text, fontSize: 20, fontWeight: "800", letterSpacing: -0.5 },
  brandCompact: { fontSize: 17 },
  field: { gap: 7 },
  label: { color: "#344054", fontSize: 13, fontWeight: "600" },
  input: {
    minHeight: 50,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: 12,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 15,
  },
  inputError: { borderColor: colors.danger },
  fieldError: { color: colors.danger, fontSize: 12 },
  button: {
    minHeight: 50,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  buttonPressed: { backgroundColor: colors.primaryDark, transform: [{ scale: 0.99 }] },
  buttonDisabled: { opacity: 0.65 },
  buttonText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  secondaryButton: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: "#d6e5ff" },
  secondaryButtonText: { color: colors.primary },
  message: { padding: 12, borderWidth: 1, borderRadius: 11 },
  errorMessage: { borderColor: "#f1c8c5", backgroundColor: colors.dangerSoft },
  successMessage: { borderColor: "#c5e8d1", backgroundColor: colors.successSoft },
  messageText: { fontSize: 13, lineHeight: 19 },
  errorText: { color: colors.danger },
  successText: { color: colors.success },
  pageTitle: { gap: 6, marginBottom: 20 },
  title: { color: colors.text, fontSize: 25, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21 },
});
