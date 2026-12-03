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
import { useState } from "react";
import { Clock3, RotateCw, TicketCheck } from "lucide-react-native";
import { api } from "../../api/client";
import {
  apiErrorMessage,
  formatDateTime,
  type PaginatedResponse,
} from "../../api/presentation";
import type { ClientTicket } from "../../auth/AuthProvider";
import { InlineMessage, PageTitle, Screen, uiStyles } from "../../components/AppUI";
import { colors } from "../../theme";

type HistoryFilter = "all" | "completed" | "cancelled" | "no_show" | "expired";

const filters: { value: HistoryFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "completed", label: "Completados" },
  { value: "cancelled", label: "Cancelados" },
  { value: "no_show", label: "Ausentes" },
  { value: "expired", label: "Vencidos" },
];

const statusLabels: Record<ClientTicket["status"], string> = {
  waiting: "En espera",
  called: "Llamado",
  in_service: "En atención",
  completed: "Completado",
  cancelled: "Cancelado",
  no_show: "Ausente",
  expired: "Vencido",
};

function badgeStyle(status: ClientTicket["status"]) {
  if (status === "completed") return styles.badgeCompleted;
  if (status === "cancelled" || status === "no_show") return styles.badgeCancelled;
  if (status === "expired") return styles.badgeExpired;
  return styles.badgeActive;
}

function HistoryCard({ ticket }: { ticket: ClientTicket }) {
  return (
    <View style={styles.ticketCard}>
      <View style={styles.ticketHeader}>
        <View style={styles.ticketCodeRow}>
          <TicketCheck size={18} color={colors.primary} />
          <Text style={styles.ticketCode}>{ticket.code}</Text>
        </View>
        <Text style={[styles.statusBadge, badgeStyle(ticket.status)]}>
          {statusLabels[ticket.status]}
        </Text>
      </View>
      <Text style={styles.establishment}>{ticket.establishment.name}</Text>
      <Text style={styles.service}>{ticket.service.name}</Text>
      <View style={styles.dateRow}>
        <Clock3 size={14} color={colors.muted} />
        <Text style={styles.date}>{formatDateTime(ticket.created_at)}</Text>
      </View>
    </View>
  );
}

export default function HistoryScreen() {
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const historyQuery = useInfiniteQuery({
    queryKey: ["my-tickets", filter],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await api.get<PaginatedResponse<ClientTicket>>("/tickets/me", {
        params: {
          status: filter === "all" ? undefined : filter,
          page: pageParam,
          per_page: 20,
        },
      });
      return response.data;
    },
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.last_page ? lastPage.meta.page + 1 : undefined,
  });
  const tickets = historyQuery.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <FlatList
        data={tickets}
        keyExtractor={(ticket) => String(ticket.id)}
        renderItem={({ item }) => <HistoryCard ticket={item} />}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View>
            <PageTitle title="Historial" subtitle="Consulta los turnos que has tomado." />
            <FlatList
              horizontal
              data={filters}
              keyExtractor={(item) => item.value}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterList}
              renderItem={({ item }) => {
                const selected = filter === item.value;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setFilter(item.value)}
                    style={[styles.filterChip, selected && styles.filterChipSelected]}
                  >
                    <Text style={[styles.filterText, selected && styles.filterTextSelected]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              }}
            />
            {historyQuery.isError ? (
              <View style={styles.errorContainer}>
                <InlineMessage
                  message={apiErrorMessage(historyQuery.error, "No se pudo cargar el historial.")}
                />
                <Pressable
                  accessibilityRole="button"
                  style={styles.retry}
                  onPress={() => void historyQuery.refetch()}
                >
                  <RotateCw size={16} color={colors.primary} />
                  <Text style={styles.retryText}>Reintentar</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          historyQuery.isPending ? (
            <View style={styles.emptyState}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.bodyText}>Cargando historial…</Text>
            </View>
          ) : !historyQuery.isError ? (
            <View style={[uiStyles.card, styles.emptyState]}>
              <Clock3 size={24} color={colors.muted} />
              <Text style={styles.emptyTitle}>No hay turnos para mostrar</Text>
              <Text style={styles.bodyText}>
                Cuando tengas turnos anteriores, aparecerán aquí.
              </Text>
            </View>
          ) : undefined
        }
        ListFooterComponent={
          historyQuery.hasNextPage ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void historyQuery.fetchNextPage()}
              disabled={historyQuery.isFetchingNextPage}
              style={styles.loadMore}
            >
              {historyQuery.isFetchingNextPage ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={styles.loadMoreText}>Cargar más turnos</Text>
              )}
            </Pressable>
          ) : (
            <View style={styles.footerSpace} />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={historyQuery.isRefetching && !historyQuery.isFetchingNextPage}
            onRefresh={() => void historyQuery.refetch()}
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
  filterList: { gap: 8, paddingBottom: 16 },
  filterChip: { minHeight: 38, justifyContent: "center", paddingHorizontal: 13, borderWidth: 1, borderColor: colors.border, borderRadius: 99, backgroundColor: colors.surface },
  filterChipSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  filterText: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  filterTextSelected: { color: "#fff" },
  ticketCard: { padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 15, backgroundColor: colors.surface },
  ticketHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  ticketCodeRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  ticketCode: { color: colors.primary, fontSize: 18, fontWeight: "800", letterSpacing: 0.6 },
  statusBadge: { overflow: "hidden", paddingHorizontal: 9, paddingVertical: 5, borderRadius: 99, fontSize: 11, fontWeight: "700" },
  badgeCompleted: { color: colors.success, backgroundColor: colors.successSoft },
  badgeCancelled: { color: colors.danger, backgroundColor: colors.dangerSoft },
  badgeExpired: { color: colors.warning, backgroundColor: colors.warningSoft },
  badgeActive: { color: colors.primary, backgroundColor: colors.primarySoft },
  establishment: { marginTop: 11, color: colors.text, fontSize: 15, fontWeight: "700" },
  service: { marginTop: 4, color: colors.muted, fontSize: 13 },
  dateRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 12 },
  date: { color: colors.muted, fontSize: 12 },
  errorContainer: { gap: 8, marginBottom: 12 },
  retry: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", paddingVertical: 7 },
  retryText: { color: colors.primary, fontSize: 13, fontWeight: "700" },
  emptyState: { alignItems: "center", justifyContent: "center", gap: 11, paddingVertical: 30, paddingHorizontal: 18 },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: "700", textAlign: "center" },
  bodyText: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" },
  loadMore: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 12, borderRadius: 12, backgroundColor: colors.primarySoft },
  loadMoreText: { color: colors.primary, fontSize: 14, fontWeight: "700" },
  footerSpace: { height: 20 },
});
