import { useInfiniteQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  Bell,
  BellRing,
  Clock3,
  RotateCw,
  TicketCheck,
  TriangleAlert,
} from "lucide-react-native";
import { api } from "../../api/client";
import {
  apiErrorMessage,
  formatDateTime,
  type PaginatedResponse,
} from "../../api/presentation";
import { InlineMessage, PageTitle, Screen, uiStyles } from "../../components/AppUI";
import { colors } from "../../theme";

type NotificationType = "ticket_created" | "ticket_near" | "ticket_called";
type NotificationStatus = "pending" | "sent" | "expired" | "failed";

type ClientNotification = {
  id: number;
  ticket_id: number;
  type: NotificationType;
  status: NotificationStatus;
  title: string;
  establishment_name: string;
  code: string;
  created_at: string;
};

function statusStyle(status: NotificationStatus) {
  if (status === "sent") return styles.statusSent;
  if (status === "pending") return styles.statusPending;
  if (status === "expired") return styles.statusExpired;
  return styles.statusFailed;
}

function statusLabel(status: NotificationStatus): string {
  const labels: Record<NotificationStatus, string> = {
    sent: "Enviado",
    pending: "Pendiente",
    expired: "Vencido",
    failed: "Fallido",
  };
  return labels[status];
}

function typeLabel(type: NotificationType): string {
  const labels: Record<NotificationType, string> = {
    ticket_created: "Confirmación de turno",
    ticket_near: "Aviso de turno próximo",
    ticket_called: "Llamado a atención",
  };
  return labels[type];
}

function NotificationCard({ notification }: { notification: ClientNotification }) {
  return (
    <View style={styles.notificationCard}>
      <View style={styles.cardTop}>
        <View style={styles.iconBox}>
          {notification.type === "ticket_near" ? (
            <BellRing size={20} color={colors.primary} />
          ) : notification.type === "ticket_called" ? (
            <TicketCheck size={20} color={colors.primary} />
          ) : (
            <Bell size={20} color={colors.primary} />
          )}
        </View>
        <View style={styles.notificationContent}>
          <Text style={styles.notificationTitle}>{notification.title}</Text>
          <Text style={styles.typeLabel}>{typeLabel(notification.type)}</Text>
        </View>
        <Text style={[styles.statusBadge, statusStyle(notification.status)]}>
          {statusLabel(notification.status)}
        </Text>
      </View>
      <View style={styles.divider} />
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Establecimiento</Text>
        <Text style={styles.infoValue}>{notification.establishment_name}</Text>
      </View>
      <View style={styles.infoRow}>
        <Text style={styles.infoLabel}>Turno</Text>
        <Text style={styles.ticketCode}>{notification.code}</Text>
      </View>
      <View style={styles.dateRow}>
        <Clock3 size={14} color={colors.muted} />
        <Text style={styles.date}>{formatDateTime(notification.created_at)}</Text>
      </View>
    </View>
  );
}

export default function NotificationsScreen() {
  const notificationsQuery = useInfiniteQuery({
    queryKey: ["my-notifications"],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await api.get<PaginatedResponse<ClientNotification>>(
        "/notifications/me",
        { params: { page: pageParam, per_page: 20 } },
      );
      return response.data;
    },
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.last_page ? lastPage.meta.page + 1 : undefined,
  });
  const notifications =
    notificationsQuery.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <FlatList
        data={notifications}
        keyExtractor={(notification) => String(notification.id)}
        renderItem={({ item }) => <NotificationCard notification={item} />}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View>
            <PageTitle
              title="Avisos"
              subtitle="Actualizaciones importantes sobre tus turnos."
            />
            {notificationsQuery.isError ? (
              <View style={styles.errorContainer}>
                <InlineMessage
                  message={apiErrorMessage(
                    notificationsQuery.error,
                    "No se pudieron cargar tus avisos.",
                  )}
                />
                <Pressable
                  accessibilityRole="button"
                  style={styles.retry}
                  onPress={() => void notificationsQuery.refetch()}
                >
                  <RotateCw size={16} color={colors.primary} />
                  <Text style={styles.retryText}>Reintentar</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          notificationsQuery.isPending ? (
            <View style={styles.emptyState}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.bodyText}>Cargando avisos…</Text>
            </View>
          ) : !notificationsQuery.isError ? (
            <View style={[uiStyles.card, styles.emptyState]}>
              <View style={styles.emptyIcon}>
                <TriangleAlert size={23} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>Aún no tienes avisos</Text>
              <Text style={styles.bodyText}>
                Aquí aparecerán las novedades de tus turnos.
              </Text>
            </View>
          ) : undefined
        }
        ListFooterComponent={
          notificationsQuery.hasNextPage ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void notificationsQuery.fetchNextPage()}
              disabled={notificationsQuery.isFetchingNextPage}
              style={styles.loadMore}
            >
              {notificationsQuery.isFetchingNextPage ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={styles.loadMoreText}>Cargar más avisos</Text>
              )}
            </Pressable>
          ) : (
            <View style={styles.footerSpace} />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={
              notificationsQuery.isRefetching && !notificationsQuery.isFetchingNextPage
            }
            onRefresh={() => void notificationsQuery.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: 16, paddingBottom: 0 },
  listContent: { flexGrow: 1, paddingBottom: 25 },
  separator: { height: 11 },
  notificationCard: { padding: 15, borderWidth: 1, borderColor: colors.border, borderRadius: 15, backgroundColor: colors.surface },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  iconBox: { width: 40, height: 40, alignItems: "center", justifyContent: "center", borderRadius: 13, backgroundColor: colors.primarySoft },
  notificationContent: { flex: 1, gap: 4 },
  notificationTitle: { color: colors.text, fontSize: 14, fontWeight: "700", lineHeight: 19 },
  typeLabel: { color: colors.muted, fontSize: 11 },
  statusBadge: { overflow: "hidden", paddingHorizontal: 8, paddingVertical: 5, borderRadius: 99, fontSize: 10, fontWeight: "700" },
  statusSent: { color: colors.success, backgroundColor: colors.successSoft },
  statusPending: { color: colors.warning, backgroundColor: colors.warningSoft },
  statusExpired: { color: colors.muted, backgroundColor: "#f1f3f6" },
  statusFailed: { color: colors.danger, backgroundColor: colors.dangerSoft },
  divider: { height: 1, marginVertical: 13, backgroundColor: colors.border },
  infoRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 8 },
  infoLabel: { color: colors.muted, fontSize: 12 },
  infoValue: { flex: 1, color: colors.text, fontSize: 12, fontWeight: "600", textAlign: "right" },
  ticketCode: { color: colors.primary, fontSize: 14, fontWeight: "800" },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  date: { color: colors.muted, fontSize: 11 },
  errorContainer: { gap: 8, marginBottom: 12 },
  retry: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingVertical: 7 },
  retryText: { color: colors.primary, fontSize: 13, fontWeight: "700" },
  emptyState: { alignItems: "center", justifyContent: "center", gap: 11, paddingVertical: 30, paddingHorizontal: 18 },
  emptyIcon: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: colors.primarySoft },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: "700", textAlign: "center" },
  bodyText: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" },
  loadMore: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 12, borderRadius: 12, backgroundColor: colors.primarySoft },
  loadMoreText: { color: colors.primary, fontSize: 14, fontWeight: "700" },
  footerSpace: { height: 20 },
});
