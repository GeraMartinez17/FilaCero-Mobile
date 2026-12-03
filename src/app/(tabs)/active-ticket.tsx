import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  AlertTriangle,
  ArrowLeft,
  Clock3,
  MapPin,
  RotateCw,
  TicketCheck,
  UserRound,
  X,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { api, parseApiError } from "../../api/client";
import {
  apiErrorMessage,
  formatDateTime,
  type PaginatedResponse,
} from "../../api/presentation";
import type { ClientTicket } from "../../auth/AuthProvider";
import { InlineMessage, PageTitle, PrimaryButton, Screen, uiStyles } from "../../components/AppUI";
import { colors } from "../../theme";

type TicketEnvelope = { data: ClientTicket };
type TicketStatus = ClientTicket["status"];

const activeStatuses: TicketStatus[] = ["waiting", "called", "in_service"];

const statusLabels: Record<TicketStatus, string> = {
  waiting: "En espera",
  called: "Te están llamando",
  in_service: "En atención",
  completed: "Completado",
  cancelled: "Cancelado",
  no_show: "Ausente",
  expired: "Vencido",
};

function isActiveStatus(status: TicketStatus | undefined): boolean {
  return status !== undefined && activeStatuses.includes(status);
}

function statusStyle(status: TicketStatus) {
  if (status === "called") return styles.statusCalled;
  if (status === "in_service" || status === "completed") return styles.statusSuccess;
  if (status === "cancelled" || status === "no_show" || status === "expired") {
    return styles.statusMuted;
  }
  return styles.statusWaiting;
}

export default function ActiveTicketScreen() {
  const queryClient = useQueryClient();
  const [isForeground, setIsForeground] = useState(AppState.currentState === "active");
  const [cancelVisible, setCancelVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setIsForeground(state === "active");
    });
    return () => subscription.remove();
  }, []);

  const activeTicketsQuery = useQuery({
    queryKey: ["my-active-tickets"],
    enabled: isForeground,
    queryFn: async () => {
      const response = await api.get<PaginatedResponse<ClientTicket>>("/tickets/me/active", {
        params: { page: 1, per_page: 20 },
      });
      return response.data;
    },
    refetchInterval: (query) =>
      isForeground && (query.state.data?.data.length ?? 0) > 0 ? 12_000 : false,
    refetchIntervalInBackground: false,
  });

  const activeTicket = activeTicketsQuery.data?.data.find((item) =>
    isActiveStatus(item.status),
  );
  const ticketId = activeTicket?.id ?? null;

  const ticketQuery = useQuery({
    queryKey: ["ticket", ticketId],
    enabled: ticketId !== null && isForeground,
    queryFn: async () => {
      if (ticketId === null) throw new Error("No hay un turno activo.");
      const response = await api.get<TicketEnvelope>(`/tickets/${ticketId}`);
      return response.data.data;
    },
    refetchInterval: (query) =>
      isForeground && isActiveStatus(query.state.data?.status) ? 12_000 : false,
    refetchIntervalInBackground: false,
  });

  const cancelTicket = useMutation({
    mutationFn: async () => {
      if (ticketId === null) throw new Error("No hay un turno que cancelar.");
      const reason = cancelReason.trim();
      const response = await api.patch<TicketEnvelope>(
        `/tickets/${ticketId}/cancel`,
        reason ? { reason } : {},
      );
      return response.data.data;
    },
    onSuccess: (ticket) => {
      queryClient.setQueryData(["ticket", ticket.id], ticket);
      setCancelVisible(false);
      setCancelReason("");
      void queryClient.invalidateQueries({ queryKey: ["my-active-tickets"] });
      void queryClient.invalidateQueries({ queryKey: ["my-tickets"] });
    },
    onError: (error) => {
      if (parseApiError(error).code === "INVALID_STATE") {
        setCancelVisible(false);
        void queryClient.invalidateQueries({ queryKey: ["my-active-tickets"] });
        void queryClient.invalidateQueries({ queryKey: ["ticket", ticketId] });
      }
    },
  });

  const ticket = ticketQuery.data;
  const canCancel = ticket?.status === "waiting" || ticket?.status === "called";
  const cancelStateConflict =
    cancelTicket.isError && parseApiError(cancelTicket.error).code === "INVALID_STATE";

  return (
    <Screen>
      <PageTitle
        title="Mi turno"
        subtitle="Sigue el avance de tu turno y consulta la fila en tiempo real."
      />

      {activeTicketsQuery.isPending || (ticketId !== null && ticketQuery.isPending) ? (
        <View style={[uiStyles.card, styles.loadingState]}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.bodyText}>Buscando la información de tu turno…</Text>
        </View>
      ) : activeTicketsQuery.isError ? (
        <View style={uiStyles.card}>
          <InlineMessage
            message={apiErrorMessage(
              activeTicketsQuery.error,
              "No se pudo consultar tu turno activo.",
            )}
          />
          <Pressable
            accessibilityRole="button"
            style={styles.retry}
            onPress={() => void activeTicketsQuery.refetch()}
          >
            <RotateCw size={17} color={colors.primary} />
            <Text style={styles.retryText}>Reintentar</Text>
          </Pressable>
        </View>
      ) : ticketId === null ? (
        <View style={[uiStyles.card, styles.emptyCard]}>
          <View style={styles.emptyIcon}>
            <TicketCheck size={26} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>No tienes un turno activo</Text>
          <Text style={styles.bodyText}>
            Busca un establecimiento y solicita tu turno. Aquí podrás seguir su avance.
          </Text>
          <PrimaryButton
            title="Buscar establecimiento"
            onPress={() => router.replace("/(tabs)/establishments")}
          />
        </View>
      ) : ticketQuery.isError ? (
        <View style={uiStyles.card}>
          <InlineMessage
            message={apiErrorMessage(ticketQuery.error, "No se pudo cargar el detalle del turno.")}
          />
          <Pressable
            accessibilityRole="button"
            style={styles.retry}
            onPress={() => void ticketQuery.refetch()}
          >
            <RotateCw size={17} color={colors.primary} />
            <Text style={styles.retryText}>Reintentar</Text>
          </Pressable>
        </View>
      ) : ticket ? (
        <View style={uiStyles.card}>
          <View style={styles.ticketTop}>
            <Text style={styles.ticketEyebrow}>TU TURNO</Text>
            <Text style={[styles.statusBadge, statusStyle(ticket.status)]}>
              {statusLabels[ticket.status]}
            </Text>
          </View>

          <Text accessibilityLabel={`Código de turno ${ticket.code}`} style={styles.code}>
            {ticket.code}
          </Text>
          <View style={styles.infoRow}>
            <MapPin size={17} color={colors.primary} />
            <Text style={styles.establishment}>{ticket.establishment.name}</Text>
          </View>
          <Text style={styles.serviceName}>{ticket.service.name}</Text>
          <View style={styles.dateRow}>
            <Clock3 size={15} color={colors.muted} />
            <Text style={styles.dateText}>Solicitado {formatDateTime(ticket.created_at)}</Text>
          </View>

          {ticket.status === "waiting" ? (
            <View style={styles.waitingContent}>
              {ticket.position !== null && ticket.position <= 3 ? (
                <View accessibilityRole="alert" style={styles.nearAlert}>
                  <AlertTriangle size={18} color={colors.warning} />
                  <Text style={styles.nearAlertText}>¡Tu turno está muy cerca!</Text>
                </View>
              ) : null}
              <View style={styles.metrics}>
                <View style={styles.metric}>
                  <Text style={styles.metricValue}>{ticket.position ?? "—"}</Text>
                  <Text style={styles.metricLabel}>Posición</Text>
                </View>
                <View style={styles.metric}>
                  <Text style={styles.metricValue}>{ticket.people_ahead ?? "—"}</Text>
                  <Text style={styles.metricLabel}>Personas delante</Text>
                </View>
                <View style={styles.metric}>
                  <Text style={styles.metricValue}>
                    {ticket.estimated_wait_min === null
                      ? "—"
                      : `${ticket.estimated_wait_min} min`}
                  </Text>
                  <Text style={styles.metricLabel}>Espera estimada</Text>
                </View>
              </View>
            </View>
          ) : null}

          {ticket.status === "called" ? (
            <View accessibilityRole="alert" style={styles.calledAlert}>
              <TicketCheck size={23} color="#fff" />
              <Text style={styles.calledTitle}>¡Es tu turno!</Text>
              <Text style={styles.calledBody}>Acércate a ser atendido.</Text>
              {ticket.attended_by_name ? (
                <View style={styles.attendantRow}>
                  <UserRound size={15} color="#fff" />
                  <Text style={styles.attendantText}>
                    Te atiende {ticket.attended_by_name}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {ticket.status === "in_service" ? (
            <View style={styles.inService}>
              <Text style={styles.inServiceTitle}>En atención</Text>
              {ticket.attended_by_name ? (
                <Text style={styles.inServiceBody}>Te atiende {ticket.attended_by_name}</Text>
              ) : null}
            </View>
          ) : null}

          {!isActiveStatus(ticket.status) ? (
            <View style={styles.terminalInfo}>
              <Text style={styles.bodyText}>
                Este turno ya terminó. Puedes consultar su resultado en el Historial.
              </Text>
              <PrimaryButton
                title="Buscar otro establecimiento"
                secondary
                onPress={() => router.replace("/(tabs)/establishments")}
              />
            </View>
          ) : null}

          {cancelStateConflict ? (
            <InlineMessage message="Este turno ya no se puede cancelar porque la atención pudo haber comenzado. Actualizamos su estado." />
          ) : cancelTicket.isError ? (
            <InlineMessage
              message={apiErrorMessage(
                cancelTicket.error,
                "No se pudo cancelar el turno. Inténtalo de nuevo.",
              )}
            />
          ) : null}

          {canCancel ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                cancelTicket.reset();
                setCancelReason("");
                setCancelVisible(true);
              }}
              style={({ pressed }) => [styles.cancelButton, pressed && styles.cancelPressed]}
            >
              <X size={17} color={colors.danger} />
              <Text style={styles.cancelText}>Cancelar turno</Text>
            </Pressable>
          ) : null}

          {isActiveStatus(ticket.status) ? (
            <View style={styles.refreshInfo}>
              <Clock3 size={14} color={colors.muted} />
              <Text style={styles.refreshText}>
                {isForeground
                  ? "Actualización automática cada 12 segundos"
                  : "La actualización se reanudará al volver a la app"}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <Modal
        visible={cancelVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.cancelModal}>
            <View style={styles.modalHeading}>
              <Text style={styles.cancelTitle}>¿Cancelar tu turno?</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar"
                onPress={() => setCancelVisible(false)}
                hitSlop={8}
              >
                <X size={21} color={colors.muted} />
              </Pressable>
            </View>
            <Text style={styles.bodyText}>
              Esta acción no se puede deshacer. Si quieres, puedes indicarnos el motivo.
            </Text>
            {cancelTicket.isError ? (
              <InlineMessage
                message={
                  parseApiError(cancelTicket.error).code === "INVALID_STATE"
                    ? "El turno ya no se puede cancelar porque la atención pudo haber comenzado. Actualizamos su estado."
                    : apiErrorMessage(
                        cancelTicket.error,
                        "No se pudo cancelar el turno. Inténtalo de nuevo.",
                      )
                }
              />
            ) : null}
            <TextInput
              accessibilityLabel="Motivo opcional de cancelación"
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="Motivo (opcional)"
              placeholderTextColor={colors.muted}
              maxLength={255}
              multiline
              textAlignVertical="top"
              style={styles.reasonInput}
            />
            <PrimaryButton
              title="Confirmar cancelación"
              loading={cancelTicket.isPending}
              onPress={() => cancelTicket.mutate()}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setCancelVisible(false)}
              style={styles.keepButton}
            >
              <ArrowLeft size={16} color={colors.primary} />
              <Text style={styles.keepText}>Conservar mi turno</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  loadingState: { minHeight: 150, alignItems: "center", justifyContent: "center", gap: 12 },
  bodyText: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  emptyCard: { alignItems: "center", gap: 12, paddingVertical: 28 },
  emptyIcon: { width: 54, height: 54, alignItems: "center", justifyContent: "center", borderRadius: 18, backgroundColor: colors.primarySoft },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: "700", textAlign: "center" },
  retry: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 14, paddingVertical: 8 },
  retryText: { color: colors.primary, fontSize: 14, fontWeight: "700" },
  ticketTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  ticketEyebrow: { color: colors.muted, fontSize: 11, fontWeight: "800", letterSpacing: 1.1 },
  statusBadge: { overflow: "hidden", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, fontSize: 12, fontWeight: "700" },
  statusWaiting: { color: colors.primary, backgroundColor: colors.primarySoft },
  statusCalled: { color: "#fff", backgroundColor: colors.danger },
  statusSuccess: { color: colors.success, backgroundColor: colors.successSoft },
  statusMuted: { color: colors.muted, backgroundColor: "#f1f3f6" },
  code: { marginTop: 15, color: colors.primary, fontSize: 58, fontWeight: "800", letterSpacing: 2 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  establishment: { flex: 1, color: colors.text, fontSize: 17, fontWeight: "700" },
  serviceName: { marginTop: 5, color: colors.muted, fontSize: 14 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 12 },
  dateText: { color: colors.muted, fontSize: 12 },
  waitingContent: { marginTop: 20 },
  nearAlert: { flexDirection: "row", alignItems: "center", gap: 9, padding: 12, borderWidth: 1, borderColor: "#f2dbab", borderRadius: 12, backgroundColor: colors.warningSoft },
  nearAlertText: { color: colors.warning, fontSize: 14, fontWeight: "700" },
  metrics: { flexDirection: "row", justifyContent: "space-between", gap: 6, marginTop: 17, paddingTop: 17, borderTopWidth: 1, borderTopColor: colors.border },
  metric: { flex: 1, alignItems: "center", gap: 5 },
  metricValue: { color: colors.text, fontSize: 17, fontWeight: "700", textAlign: "center" },
  metricLabel: { color: colors.muted, fontSize: 10, textAlign: "center" },
  calledAlert: { alignItems: "center", gap: 7, marginTop: 22, padding: 20, borderRadius: 16, backgroundColor: colors.danger },
  calledTitle: { color: "#fff", fontSize: 21, fontWeight: "800" },
  calledBody: { color: "#fff", fontSize: 15 },
  attendantRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  attendantText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  inService: { gap: 5, marginTop: 20, padding: 15, borderRadius: 13, backgroundColor: colors.successSoft },
  inServiceTitle: { color: colors.success, fontSize: 16, fontWeight: "700" },
  inServiceBody: { color: colors.success, fontSize: 13 },
  terminalInfo: { gap: 12, marginTop: 20 },
  cancelButton: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 20, borderWidth: 1, borderColor: "#f1c8c5", borderRadius: 12, backgroundColor: colors.surface },
  cancelPressed: { backgroundColor: colors.dangerSoft },
  cancelText: { color: colors.danger, fontSize: 14, fontWeight: "700" },
  refreshInfo: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 17 },
  refreshText: { color: colors.muted, fontSize: 11, textAlign: "center" },
  modalBackdrop: { flex: 1, justifyContent: "center", padding: 22, backgroundColor: "#11182799" },
  cancelModal: { gap: 14, padding: 20, borderRadius: 18, backgroundColor: colors.surface },
  modalHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cancelTitle: { color: colors.text, fontSize: 19, fontWeight: "800" },
  reasonInput: { minHeight: 88, padding: 12, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: 12, color: colors.text, fontSize: 14 },
  keepButton: { minHeight: 42, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  keepText: { color: colors.primary, fontSize: 14, fontWeight: "700" },
});
