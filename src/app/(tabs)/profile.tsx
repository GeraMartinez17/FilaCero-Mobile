import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { LogOut, UserRound } from "lucide-react-native";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { api, parseApiError } from "../../api/client";
import { useAuth } from "../../auth/useAuth";
import {
  changePasswordSchema,
  profileSchema,
} from "../../auth/schemas";
import {
  FormField,
  InlineMessage,
  PageTitle,
  PrimaryButton,
  Screen,
  uiStyles,
} from "../../components/AppUI";
import { colors } from "../../theme";
import type { ClientUser } from "../../auth/AuthProvider";

type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof changePasswordSchema>;
type UserEnvelope = { data: { user: ClientUser } };

function messageFor(error: unknown): string {
  const parsed = parseApiError(error);
  if (parsed.code === "NETWORK_ERROR") {
    return "No se pudo conectar con FilaCero. Revisa tu conexión.";
  }
  return parsed.message;
}

export default function ProfileScreen() {
  const { user, updateUser, logout } = useAuth();
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ["profile", "me"],
    queryFn: async () => {
      const response = await api.get<UserEnvelope>("/auth/me");
      return response.data.data.user;
    },
    initialData: user ?? undefined,
    staleTime: 0,
  });
  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user?.name ?? "", phone: user?.phone ?? "" },
  });
  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      current_password: "",
      new_password: "",
      new_password_confirmation: "",
    },
  });

  useEffect(() => {
    if (profileQuery.data) {
      profileForm.reset({
        name: profileQuery.data.name,
        phone: profileQuery.data.phone ?? "",
      });
    }
  }, [profileForm, profileQuery.data]);

  const profileMutation = useMutation({
    mutationFn: (values: ProfileValues) =>
      updateUser({ name: values.name, phone: values.phone || null }),
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(["profile", "me"], updatedUser);
    },
  });
  const passwordMutation = useMutation({
    mutationFn: (values: PasswordValues) => api.put("/users/me/password", values),
    onSuccess: () => passwordForm.reset(),
  });

  const saveProfile = profileForm.handleSubmit(async (values) => {
    profileMutation.reset();
    try {
      await profileMutation.mutateAsync(values);
    } catch {
      return;
    }
  });
  const savePassword = passwordForm.handleSubmit(async (values) => {
    if (user && values.new_password.toLocaleLowerCase() === user.email.toLocaleLowerCase()) {
      passwordForm.setError("new_password", {
        message: "La contraseña no puede ser igual al correo.",
      });
      return;
    }
    if (values.new_password === values.current_password) {
      passwordForm.setError("new_password", {
        message: "La contraseña nueva debe ser distinta de la actual.",
      });
      return;
    }
    passwordMutation.reset();
    try {
      await passwordMutation.mutateAsync(values);
    } catch {
      return;
    }
  });

  const confirmLogout = () => {
    Alert.alert("Cerrar sesión", "¿Quieres salir de tu cuenta?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Cerrar sesión",
        style: "destructive",
        onPress: () => {
          void logout().catch((error: unknown) => {
            Alert.alert("Sesión cerrada", messageFor(error));
          });
        },
      },
    ]);
  };

  return (
    <Screen>
      <PageTitle title="Mi perfil" subtitle="Administra tus datos y la seguridad de tu cuenta." />

      <View style={[uiStyles.card, styles.profileCard]}>
        <View style={styles.profileAvatar}><UserRound size={23} color={colors.primary} /></View>
        <View style={styles.profileIdentity}>
          <Text style={styles.profileName}>{profileQuery.data?.name ?? user?.name}</Text>
          <Text style={styles.profileEmail}>{profileQuery.data?.email ?? user?.email}</Text>
        </View>
      </View>

      <View style={[uiStyles.card, styles.section]}>
        <Text style={styles.sectionTitle}>Datos personales</Text>
        <Text style={styles.sectionDescription}>Tu correo electrónico no se puede modificar.</Text>
        <View style={styles.form}>
          <FormField
            control={profileForm.control}
            name="name"
            label="Nombre"
            autoCapitalize="words"
            autoComplete="name"
            textContentType="name"
            error={profileForm.formState.errors.name?.message}
          />
          <FormField
            control={profileForm.control}
            name="phone"
            label="Teléfono"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            error={profileForm.formState.errors.phone?.message}
          />
          <View style={styles.field}>
            <Text style={styles.label}>Correo electrónico</Text>
            <View style={styles.readonlyInput}>
              <Text style={styles.readonlyText}>{profileQuery.data?.email ?? user?.email ?? "—"}</Text>
            </View>
          </View>
          {profileQuery.isError ? <InlineMessage message={messageFor(profileQuery.error)} /> : null}
          {profileMutation.isError ? <InlineMessage message={messageFor(profileMutation.error)} /> : null}
          {profileMutation.isSuccess ? <InlineMessage message="Perfil actualizado correctamente." success /> : null}
          <PrimaryButton
            title="Guardar cambios"
            onPress={() => void saveProfile()}
            loading={profileMutation.isPending}
          />
        </View>
      </View>

      <View style={[uiStyles.card, styles.section]}>
        <Text style={styles.sectionTitle}>Cambiar contraseña</Text>
        <Text style={styles.sectionDescription}>
          Usa entre 8 y 64 caracteres, incluyendo al menos una letra y un número.
        </Text>
        <View style={styles.form}>
          <FormField
            control={passwordForm.control}
            name="current_password"
            label="Contraseña actual"
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            error={passwordForm.formState.errors.current_password?.message}
          />
          <FormField
            control={passwordForm.control}
            name="new_password"
            label="Contraseña nueva"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            error={passwordForm.formState.errors.new_password?.message}
          />
          <FormField
            control={passwordForm.control}
            name="new_password_confirmation"
            label="Confirmar contraseña nueva"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            error={passwordForm.formState.errors.new_password_confirmation?.message}
          />
          {passwordMutation.isError ? <InlineMessage message={messageFor(passwordMutation.error)} /> : null}
          {passwordMutation.isSuccess ? <InlineMessage message="Contraseña actualizada correctamente." success /> : null}
          <PrimaryButton
            title="Actualizar contraseña"
            onPress={() => void savePassword()}
            loading={passwordMutation.isPending}
          />
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [styles.logout, pressed && styles.logoutPressed]}
        onPress={confirmLogout}
      >
        <LogOut size={18} color={colors.danger} />
        <Text style={styles.logoutText}>Cerrar sesión</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileCard: { flexDirection: "row", alignItems: "center", gap: 13, marginBottom: 14 },
  profileAvatar: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: colors.primarySoft },
  profileIdentity: { flex: 1, gap: 3 },
  profileName: { color: colors.text, fontSize: 16, fontWeight: "700" },
  profileEmail: { color: colors.muted, fontSize: 13 },
  section: { marginBottom: 14 },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: "700" },
  sectionDescription: { marginTop: 5, marginBottom: 18, color: colors.muted, fontSize: 13, lineHeight: 19 },
  form: { gap: 15 },
  field: { gap: 7 },
  label: { color: "#344054", fontSize: 13, fontWeight: "600" },
  readonlyInput: { minHeight: 50, justifyContent: "center", paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: "#f7f8fa" },
  readonlyText: { color: "#7b8799", fontSize: 15 },
  logout: { minHeight: 50, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, marginTop: 5, borderWidth: 1, borderColor: "#f1c8c5", borderRadius: 12, backgroundColor: colors.surface },
  logoutPressed: { backgroundColor: colors.dangerSoft },
  logoutText: { color: colors.danger, fontSize: 14, fontWeight: "700" },
});
