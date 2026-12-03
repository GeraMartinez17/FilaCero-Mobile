import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import {
  ArrowRight,
  Check,
  Clock3,
  MapPin,
  Phone,
  Search,
  X,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { api, parseApiError } from "../../api/client";
import { apiErrorMessage, type PaginatedResponse } from "../../api/presentation";
import { InlineMessage, PageTitle, PrimaryButton, Screen } from "../../components/AppUI";
import { colors } from "../../theme";

type Establishment = {
  id: number;
  name: string;
  description: string | null;
  address: string;
  phone: string | null;
  accepting_tickets: boolean;
  is_active: boolean;
};

type Service = {
  id: number;
  establishment_id: number;
  name: string;
  description: string | null;
  avg_duration_min: number;
  is_active: boolean;
};

type EstablishmentEnvelope = { data: { establishment: Establishment } };
type ServicesEnvelope = { data: Service[] };
type TicketEnvelope = { data: { id: number; code: string } };

function activeTicketIdFromError(error: unknown): number | null {
  const details = parseApiError(error).details;
  if (!details || typeof details !== "object" || !("ticket_id" in details)) return null;
  const id = details.ticket_id;
  return typeof id === "number" && Number.isInteger(id) ? id : null;
}

function EstablishmentCard({
  establishment,
  onPress,
}: {
  establishment: Establishment;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${establishment.name}, ${establishment.address}. ${
        establishment.accepting_tickets ? "Recibe turnos" : "Recepción cerrada"
      }`}
      onPress={onPress}
      style={({ pressed }) => [styles.establishmentCard, pressed && styles.pressed]}
    >
      <View style={styles.cardTop}>
        <Text style={styles.establishmentName}>{establishment.name}</Text>
        <View
          style={[
            styles.receivingBadge,
            establishment.accepting_tickets ? styles.receivingOpen : styles.receivingClosed,
          ]}
        >
          <View
            style={[
              styles.statusDot,
              establishment.accepting_tickets ? styles.statusDotOpen : styles.statusDotClosed,
            ]}
          />
          <Text
            style={[
              styles.receivingText,
              establishment.accepting_tickets ? styles.receivingTextOpen : styles.receivingTextClosed,
            ]}
          >
            {establishment.accepting_tickets ? "Recibe turnos" : "Cerrado"}
          </Text>
        </View>
      </View>
      <View style={styles.addressRow}>
        <MapPin size={16} color={colors.muted} />
        <Text style={styles.address}>{establishment.address}</Text>
      </View>
      <View style={styles.cardFooter}>
        <Text style={styles.detailsLink}>Ver servicios</Text>
        <ArrowRight size={17} color={colors.primary} />
      </View>
    </Pressable>
  );
}

export default function EstablishmentsScreen() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [querySearch, setQuerySearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setQuerySearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const establishmentsQuery = useInfiniteQuery({
    queryKey: ["establishments", "client", querySearch],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const response = await api.get<PaginatedResponse<Establishment>>("/establishments", {
        params: { q: querySearch || undefined, page: pageParam, per_page: 20 },
      });
      return response.data;
    },
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.last_page ? lastPage.meta.page + 1 : undefined,
  });

  const establishmentQuery = useQuery({
    queryKey: ["establishment", selectedId],
    enabled: selectedId !== null,
    queryFn: async () => {
      if (selectedId === null) throw new Error("Selecciona un establecimiento.");
      const response = await api.get<EstablishmentEnvelope>(`/establishments/${selectedId}`);
      return response.data.data.establishment;
    },
  });
  const servicesQuery = useQuery({
    queryKey: ["establishment-services", selectedId],
    enabled: selectedId !== null,
    queryFn: async () => {
      if (selectedId === null) throw new Error("Selecciona un establecimiento.");
      const response = await api.get<ServicesEnvelope>(
        `/establishments/${selectedId}/services`,
      );
      return response.data.data;
    },
  });

  const requestTicket = useMutation({
    mutationFn: async () => {
      if (selectedId === null || selectedServiceId === null) {
        throw new Error("Selecciona un servicio para solicitar tu turno.");
      }
      const response = await api.post<TicketEnvelope>("/tickets", {
        establishment_id: selectedId,
        service_id: selectedServiceId,
      });
      return response.data.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["my-active-tickets"] });
      setSelectedId(null);
      setSelectedServiceId(null);
      router.replace("/(tabs)/active-ticket");
    },
    onError: (error) => {
      const code = parseApiError(error).code;
      if (code === "RECEPTION_CLOSED") {
        void queryClient.invalidateQueries({ queryKey: ["establishments", "client"] });
        void queryClient.invalidateQueries({ queryKey: ["establishment", selectedId] });
      } else if (code === "ACTIVE_TICKET_EXISTS") {
        void queryClient.invalidateQueries({ queryKey: ["my-active-tickets"] });
      }
    },
  });

  const establishments =
    establishmentsQuery.data?.pages.flatMap((page) => page.data) ?? [];
  const selectedEstablishment = establishmentQuery.data;
  const activeTicketId = requestTicket.isError
    ? activeTicketIdFromError(requestTicket.error)
    : null;
  const requestErrorCode = requestTicket.isError
    ? parseApiError(requestTicket.error).code
    : null;

  const openEstablishment = (id: number) => {
    setSelectedServiceId(null);
    requestTicket.reset();
    setSelectedId(id);
  };
  const closeDetails = () => {
    setSelectedId(null);
    setSelectedServiceId(null);
    requestTicket.reset();
  };

  return (
    <Screen scroll={false} contentStyle={styles.screen}>
      <FlatList
        data={establishments}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <EstablishmentCard
            establishment={item}
            onPress={() => openEstablishment(item.id)}
          />
        )}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListHeaderComponent={
          <View>
            <PageTitle
              title="Encuentra tu lugar"
              subtitle="Explora establecimientos y elige el servicio que necesitas."
            />
            <View style={styles.searchBox}>
              <Search size={19} color={colors.muted} />
              <TextInput
                accessibilityLabel="Buscar establecimientos"
                placeholder="Buscar por nombre"
                placeholderTextColor={colors.muted}
                value={search}
                onChangeText={setSearch}
                returnKeyType="search"
                style={styles.searchInput}
              />
              {search ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Limpiar búsqueda"
                  onPress={() => setSearch("")}
                  hitSlop={8}
                >
                  <X size={18} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>
            {establishmentsQuery.isError ? (
              <View style={styles.listError}>
                <InlineMessage
                  message={apiErrorMessage(
                    establishmentsQuery.error,
                    "No se pudieron cargar los establecimientos.",
                  )}
                />
                <PrimaryButton
                  title="Reintentar"
                  secondary
                  onPress={() => void establishmentsQuery.refetch()}
                />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          establishmentsQuery.isPending ? (
            <View style={styles.emptyState}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.muted}>Cargando establecimientos…</Text>
            </View>
          ) : !establishmentsQuery.isError ? (
            <View style={styles.emptyState}>
              <MapPin size={25} color={colors.muted} />
              <Text style={styles.emptyTitle}>No encontramos establecimientos</Text>
              <Text style={styles.muted}>
                Prueba con otro nombre o vuelve a intentarlo más tarde.
              </Text>
            </View>
          ) : undefined
        }
        ListFooterComponent={
          establishmentsQuery.hasNextPage ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void establishmentsQuery.fetchNextPage()}
              disabled={establishmentsQuery.isFetchingNextPage}
              style={styles.loadMore}
            >
              {establishmentsQuery.isFetchingNextPage ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={styles.loadMoreText}>Cargar más</Text>
              )}
            </Pressable>
          ) : (
            <View style={styles.listEndSpace} />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={establishmentsQuery.isRefetching && !establishmentsQuery.isFetchingNextPage}
            onRefresh={() => void establishmentsQuery.refetch()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />

      <Modal
        visible={selectedId !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeDetails}
      >
        <View style={styles.modalRoot}>
          <View style={styles.modalHeader}>
            <View>
              <Text style={styles.modalEyebrow}>PASO 1 DE 3 · ESTABLECIMIENTO</Text>
              <Text style={styles.modalTitle}>Solicitar turno</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar detalle"
              onPress={closeDetails}
              style={styles.closeButton}
            >
              <X size={21} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={styles.modalContent}
            keyboardShouldPersistTaps="handled"
          >
            {establishmentQuery.isPending || servicesQuery.isPending ? (
              <View style={styles.emptyState}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.muted}>Cargando información…</Text>
              </View>
            ) : establishmentQuery.isError || servicesQuery.isError ? (
              <View style={styles.formGap}>
                <InlineMessage
                  message={apiErrorMessage(
                    establishmentQuery.error ?? servicesQuery.error,
                    "No se pudo cargar el establecimiento.",
                  )}
                />
                <PrimaryButton
                  title="Reintentar"
                  secondary
                  onPress={() => {
                    void establishmentQuery.refetch();
                    void servicesQuery.refetch();
                  }}
                />
              </View>
            ) : selectedEstablishment ? (
              <>
                <View style={styles.detailCard}>
                  <View style={styles.detailTitleRow}>
                    <Text style={styles.detailName}>{selectedEstablishment.name}</Text>
                    <View
                      style={[
                        styles.receivingBadge,
                        selectedEstablishment.accepting_tickets
                          ? styles.receivingOpen
                          : styles.receivingClosed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.receivingText,
                          selectedEstablishment.accepting_tickets
                            ? styles.receivingTextOpen
                            : styles.receivingTextClosed,
                        ]}
                      >
                        {selectedEstablishment.accepting_tickets ? "Abierto" : "Cerrado"}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.addressRow}>
                    <MapPin size={16} color={colors.muted} />
                    <Text style={styles.address}>{selectedEstablishment.address}</Text>
                  </View>
                  {selectedEstablishment.phone ? (
                    <View style={styles.addressRow}>
                      <Phone size={15} color={colors.muted} />
                      <Text style={styles.address}>{selectedEstablishment.phone}</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.servicesHeading}>
                  <View>
                    <Text style={styles.sectionTitle}>Elige un servicio</Text>
                    <Text style={styles.muted}>PASO 2 DE 3</Text>
                  </View>
                </View>
                {servicesQuery.data?.filter((service) => service.is_active).length ? (
                  servicesQuery.data
                    .filter((service) => service.is_active)
                    .map((service) => {
                      const selected = selectedServiceId === service.id;
                      return (
                        <Pressable
                          key={service.id}
                          accessibilityRole="radio"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`${service.name}, duración estimada ${service.avg_duration_min} minutos`}
                          onPress={() => {
                            setSelectedServiceId(service.id);
                            requestTicket.reset();
                          }}
                          style={({ pressed }) => [
                            styles.serviceCard,
                            selected && styles.serviceCardSelected,
                            pressed && styles.pressed,
                          ]}
                        >
                          <View style={styles.serviceInfo}>
                            <Text style={styles.serviceName}>{service.name}</Text>
                            {service.description ? (
                              <Text style={styles.serviceDescription}>{service.description}</Text>
                            ) : null}
                            <View style={styles.durationRow}>
                              <Clock3 size={14} color={colors.muted} />
                              <Text style={styles.durationText}>
                                Aproximadamente {service.avg_duration_min} min
                              </Text>
                            </View>
                          </View>
                          <View style={[styles.radio, selected && styles.radioSelected]}>
                            {selected ? <Check size={14} color="#fff" /> : null}
                          </View>
                        </Pressable>
                      );
                    })
                ) : (
                  <Text style={styles.muted}>Este establecimiento no tiene servicios disponibles.</Text>
                )}

                {requestTicket.isError ? (
                  <View style={styles.formGap}>
                    <InlineMessage
                      message={
                        requestErrorCode === "ACTIVE_TICKET_EXISTS"
                          ? activeTicketId === null
                            ? "Ya tienes un turno activo. Puedes consultarlo desde Mi turno."
                            : `Ya tienes un turno activo (ID ${activeTicketId}).`
                          : requestErrorCode === "RECEPTION_CLOSED"
                            ? "La recepción acaba de cerrar. Actualizamos la disponibilidad."
                            : apiErrorMessage(
                                requestTicket.error,
                                "No se pudo solicitar el turno.",
                              )
                      }
                    />
                    {activeTicketId !== null ? (
                      <PrimaryButton
                        title="Ver mi turno activo"
                        secondary
                        onPress={() => {
                          closeDetails();
                          router.replace("/(tabs)/active-ticket");
                        }}
                      />
                    ) : null}
                  </View>
                ) : null}

                <View style={styles.requestFooter}>
                  <Text style={styles.stepThree}>PASO 3 DE 3 · CONFIRMACIÓN</Text>
                  <PrimaryButton
                    title="Solicitar turno"
                    loading={requestTicket.isPending}
                    disabled={
                      selectedServiceId === null ||
                      !selectedEstablishment.accepting_tickets
                    }
                    onPress={() => requestTicket.mutate()}
                  />
                </View>
              </>
            ) : null}
          </ScrollView>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingTop: 16, paddingBottom: 0 },
  listContent: { flexGrow: 1, paddingBottom: 25 },
  separator: { height: 12 },
  searchBox: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 16,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: 13,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, minHeight: 48, color: colors.text, fontSize: 15 },
  establishmentCard: {
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.78 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  establishmentName: { flex: 1, color: colors.text, fontSize: 16, fontWeight: "700" },
  receivingBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 99 },
  receivingOpen: { backgroundColor: colors.successSoft },
  receivingClosed: { backgroundColor: "#f1f3f6" },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusDotOpen: { backgroundColor: colors.success },
  statusDotClosed: { backgroundColor: colors.muted },
  receivingText: { fontSize: 11, fontWeight: "700" },
  receivingTextOpen: { color: colors.success },
  receivingTextClosed: { color: colors.muted },
  addressRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginTop: 11 },
  address: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 19 },
  cardFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  detailsLink: { color: colors.primary, fontSize: 13, fontWeight: "700" },
  listError: { gap: 10, marginBottom: 14 },
  emptyState: { alignItems: "center", justifyContent: "center", gap: 12, paddingVertical: 35, paddingHorizontal: 15 },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: "700", textAlign: "center" },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" },
  loadMore: { minHeight: 50, alignItems: "center", justifyContent: "center", marginTop: 12, borderRadius: 12, backgroundColor: colors.primarySoft },
  loadMoreText: { color: colors.primary, fontSize: 14, fontWeight: "700" },
  listEndSpace: { height: 20 },
  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  modalEyebrow: { color: colors.primary, fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  modalTitle: { marginTop: 4, color: colors.text, fontSize: 20, fontWeight: "800" },
  closeButton: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderRadius: 13, backgroundColor: colors.background },
  modalContent: { gap: 12, padding: 20, paddingBottom: 32 },
  detailCard: { gap: 2, padding: 16, borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface },
  detailTitleRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  detailName: { flex: 1, color: colors.text, fontSize: 18, fontWeight: "800" },
  servicesHeading: { marginTop: 9, marginBottom: 1 },
  sectionTitle: { color: colors.text, fontSize: 17, fontWeight: "700" },
  serviceCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 15, borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.surface },
  serviceCardSelected: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  serviceInfo: { flex: 1, gap: 5 },
  serviceName: { color: colors.text, fontSize: 15, fontWeight: "700" },
  serviceDescription: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  durationRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 2 },
  durationText: { color: colors.muted, fontSize: 12 },
  radio: { width: 23, height: 23, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: colors.inputBorder, borderRadius: 12 },
  radioSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  formGap: { gap: 10 },
  requestFooter: { gap: 10, marginTop: 8, paddingTop: 15, borderTopWidth: 1, borderTopColor: colors.border },
  stepThree: { color: colors.muted, fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
});
