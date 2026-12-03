
import BackButton from "@/src/components/BackButton";
import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { isPaymentNotif, patientOf } from "@/src/utils/notificationService";
import { rejectOrderPayment, verifyOrderPayment } from "@/src/utils/orderPayment";
import {
    copyText,
    rejectAppointmentPayment,
    verifyAppointmentPayment,
} from "@/src/utils/paymentService";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
    collection,
    doc,
    onSnapshot,
    query,
    updateDoc,
    where,
    writeBatch,
} from "firebase/firestore";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

const when = (ts: any) => {
    try {
        const d = ts?.toDate ? ts.toDate() : null;
        return d ? d.toLocaleString() : "";
    } catch {
        return "";
    }
};

const digits = (s: any) => String(s ?? "").replace(/\D/g, "");

const matches = (n: any, q: string) => {
    const t = q.trim().toLowerCase();
    if (!t) return true;

    const fields = [
        n.title,
        n.body,
        n.txnId,
        n.sender,
        n.token,
        n.patientName,
        n.patientId,
        n.phone,
        n.refId,
        n.refId ? `#${String(n.refId).slice(0, 8)}` : "",
        n.method,
        n.result,
        n.doneBy,
        n.amount ? `rs ${n.amount}` : "",
        patientOf(n),
        n.doneByRole,
    ].map((x) => String(x ?? "").toLowerCase());

    if (fields.some((f) => f.includes(t))) return true;

    const dq = digits(t);
    if (dq.length >= 3) {
        return fields.some((f) => digits(f).includes(dq));
    }

    return false;
};

export default function NotificationsList({
    role,
    title,
    mode = "role",
}: {
    role: string;
    title?: string;
    mode?: "role" | "user";
}) {
    const { user, profile } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const [items, setItems] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [main, setMain] = useState<"pay" | "upd">("upd");
    const [filter, setFilter] = useState<"new" | "all">("new");
    const [search, setSearch] = useState("");
    const [busyId, setBusyId] = useState("");
    const [rejecting, setRejecting] = useState<any>(null);
    const [reason, setReason] = useState("");

    const initDone = useRef(false);

    const rtl = isUrdu
        ? {
            writingDirection: "rtl" as const,
            textAlign: "right" as const,
        }
        : {};

    const rowDirection = isUrdu
        ? ("row-reverse" as const)
        : ("row" as const);

    const quickReasons = [
        t("notifications.quickReason1"),
        t("notifications.quickReason2"),
        t("notifications.quickReason3"),
        t("notifications.quickReason4"),
    ];

    const me = {
        uid: user?.uid || "",
        name: profile?.name || user?.email?.split("@")[0] || "Staff",
    };

    useEffect(() => {
        if (mode === "user" && !user?.uid) return;

        const q =
            mode === "user"
                ? query(
                    collection(db, "notifications"),
                    where("toUid", "==", user!.uid),
                )
                : query(
                    collection(db, "notifications"),
                    where("toRole", "==", role),
                );

        const unsub = onSnapshot(
            q,
            (s) => {
                const list = s.docs.map((d) => ({
                    id: d.id,
                    ...(d.data() as any),
                }));

                list.sort(
                    (a, b) =>
                        (b.createdAt?.toMillis?.() || 0) -
                        (a.createdAt?.toMillis?.() || 0),
                );

                setItems(list);
                setLoading(false);
            },
            (e) => {
                console.log("[notifications]", e.code);
                setLoading(false);
            },
        );

        return unsub;
    }, [role, mode, user?.uid]);

    const payAll = useMemo(
        () => items.filter(isPaymentNotif),
        [items],
    );

    const updAll = useMemo(
        () => items.filter((n) => !isPaymentNotif(n)),
        [items],
    );

    const payNew = payAll.filter((n) => n.status === "new").length;
    const updNew = updAll.filter((n) => n.status === "new").length;

    const searching = search.trim().length > 0;

    const payHits = useMemo(
        () =>
            searching
                ? payAll.filter((n) => matches(n, search))
                : payAll,
        [payAll, search, searching],
    );

    const updHits = useMemo(
        () =>
            searching
                ? updAll.filter((n) => matches(n, search))
                : updAll,
        [updAll, search, searching],
    );

    useEffect(() => {
        if (loading || initDone.current) return;

        initDone.current = true;
        setMain(payNew > 0 ? "pay" : "upd");
    }, [loading, payNew]);

    useEffect(() => {
        if (!searching) return;

        const cur = main === "pay" ? payHits.length : updHits.length;
        const oth = main === "pay" ? updHits.length : payHits.length;

        if (cur === 0 && oth > 0) {
            setMain(main === "pay" ? "upd" : "pay");
        }
    }, [search]);

    const base = main === "pay" ? payHits : updHits;

    const otherCount =
        main === "pay" ? updHits.length : payHits.length;

    const list = searching
        ? base
        : filter === "new"
            ? base.filter((n) => n.status === "new")
            : base;

    const markSeen = async (id: string) => {
        try {
            await updateDoc(doc(db, "notifications", id), {
                status: "seen",
            });
        } catch (e) {
            console.log(e);
        }
    };

    const markAllSeen = async () => {
        const targets = list.filter(
            (n) => n.status === "new" && n.type !== "payment",
        );

        if (targets.length === 0) return;

        try {
            const batch = writeBatch(db);

            targets.forEach((n) =>
                batch.update(doc(db, "notifications", n.id), {
                    status: "seen",
                }),
            );

            await batch.commit();
        } catch (e) {
            console.log(e);

            Alert.alert(
                t("notifications.error"),
                t("notifications.seenFailed"),
            );
        }
    };

    const openDetail = (n: any) => {
        if (n.status === "new" && n.type !== "payment") {
            markSeen(n.id);
        }

        router.push({
            pathname: "/notification-detail",
            params: { id: n.id },
        } as any);
    };

    const verify = (n: any) => {
        Alert.alert(
            t("notifications.paymentVerifyTitle"),
            t("notifications.paymentVerifyMessage")
                .replace("{amount}", String(n.amount ?? ""))
                .replace("{tid}", String(n.txnId ?? ""))
                .replace("{sender}", String(n.sender ?? "")),
            [
                {
                    text: t("notifications.no"),
                    style: "cancel",
                },
                {
                    text: t("notifications.yesPaid"),
                    onPress: async () => {
                        setBusyId(n.id);

                        try {
                            const p: any = {
                                id: n.id,
                                refId: n.refId,
                                billId: n.billId,
                                method: n.method,
                                fromUid: n.fromUid,
                                amount: n.amount,
                                txnId: n.txnId,
                                sender: n.sender,
                            };

                            if (n.refType === "order") {
                                await verifyOrderPayment(p, me);
                            } else {
                                await verifyAppointmentPayment(p, me);
                            }
                        } catch (e) {
                            console.log(e);

                            Alert.alert(
                                t("notifications.error"),
                                t("notifications.verifyFailed"),
                            );
                        }

                        setBusyId("");
                    },
                },
            ],
        );
    };

    const doReject = async () => {
        if (!rejecting) return;

        if (!reason.trim()) {
            Alert.alert(
                t("notifications.reason"),
                t("notifications.enterRejectReason"),
            );
            return;
        }

        const n = rejecting;
        setBusyId(n.id);

        try {
            const p: any = {
                id: n.id,
                refId: n.refId,
                txnId: n.txnId,
                fromUid: n.fromUid,
                amount: n.amount,
                method: n.method,
                sender: n.sender,
            };

            if (n.refType === "order") {
                await rejectOrderPayment(p, reason.trim(), me);
            } else {
                await rejectAppointmentPayment(p, reason.trim(), me);
            }

            setRejecting(null);
            setReason("");
        } catch (e) {
            console.log(e);

            Alert.alert(
                t("notifications.error"),
                t("notifications.rejectFailed"),
            );
        }

        setBusyId("");
    };

    const showBanner =
        main === "upd" && payNew > 0 && !searching;

    const canMarkAll = list.some(
        (n) => n.status === "new" && n.type !== "payment",
    );

    return (
        <View style={{ flex: 1, backgroundColor: "#F0FDFA" }}>
            {/* Header */}
            <View
                style={[
                    s.header,
                    { flexDirection: rowDirection },
                ]}
            >
                <BackButton />

                <View
                    style={{
                        marginLeft: isUrdu ? 0 : 15,
                        marginRight: isUrdu ? 15 : 0,
                        flex: 1,
                    }}
                >
                    <Text style={[s.headerTitle, rtl]}>
                        {title || t("notifications.title")}
                    </Text>

                    <Text style={[s.headerSub, rtl]}>
                        {payNew} {t("notifications.paymentCount")} •{" "}
                        {updNew} {t("notifications.updateCount")} (
                        {t("notifications.newLabel")})
                    </Text>
                </View>
            </View>

            {/* Search */}
            <View
                style={[
                    s.searchBox,
                    { flexDirection: rowDirection },
                ]}
            >
                <Ionicons
                    name="search"
                    size={19}
                    color="#64748B"
                />

                <TextInput
                    value={search}
                    onChangeText={setSearch}
                    placeholder={t("notifications.searchPlaceholder")}
                    placeholderTextColor="#94A3B8"
                    autoCapitalize="none"
                    style={[
                        s.searchInput,
                        rtl,
                        {
                            marginLeft: isUrdu ? 0 : 10,
                            marginRight: isUrdu ? 10 : 0,
                        },
                    ]}
                    returnKeyType="search"
                />

                {searching && (
                    <TouchableOpacity
                        onPress={() => setSearch("")}
                        hitSlop={10}
                    >
                        <Ionicons
                            name="close-circle"
                            size={20}
                            color="#94A3B8"
                        />
                    </TouchableOpacity>
                )}
            </View>

            {/* Main tabs */}
            <View
                style={[
                    s.mainTabs,
                    { flexDirection: rowDirection },
                ]}
            >
                <TouchableOpacity
                    style={[
                        s.mainTab,
                        main === "pay" && s.mainTabPay,
                    ]}
                    onPress={() => setMain("pay")}
                >
                    <Ionicons
                        name="card"
                        size={17}
                        color={main === "pay" ? "#fff" : "#B91C1C"}
                    />

                    <Text
                        style={[
                            s.mainTabT,
                            main === "pay" && { color: "#fff" },
                        ]}
                    >
                        {t("notifications.payments")}
                    </Text>

                    {(searching ? payHits.length : payNew) > 0 && (
                        <View
                            style={[
                                s.pill,
                                main === "pay" && {
                                    backgroundColor: "#fff",
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    s.pillT,
                                    main === "pay" && {
                                        color: "#B91C1C",
                                    },
                                ]}
                            >
                                {searching ? payHits.length : payNew}
                            </Text>
                        </View>
                    )}
                </TouchableOpacity>

                <TouchableOpacity
                    style={[
                        s.mainTab,
                        main === "upd" && s.mainTabUpd,
                    ]}
                    onPress={() => setMain("upd")}
                >
                    <Ionicons
                        name="notifications"
                        size={17}
                        color={main === "upd" ? "#fff" : "#0D9488"}
                    />

                    <Text
                        style={[
                            s.mainTabT,
                            main === "upd" && { color: "#fff" },
                        ]}
                    >
                        {t("notifications.updates")}
                    </Text>

                    {(searching ? updHits.length : updNew) > 0 && (
                        <View
                            style={[
                                s.pill,
                                {
                                    backgroundColor:
                                        main === "upd" ? "#fff" : "#0D9488",
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    s.pillT,
                                    {
                                        color:
                                            main === "upd" ? "#0D9488" : "#fff",
                                    },
                                ]}
                            >
                                {searching ? updHits.length : updNew}
                            </Text>
                        </View>
                    )}
                </TouchableOpacity>
            </View>

            {/* Payment banner */}
            {showBanner && (
                <TouchableOpacity
                    style={[
                        s.banner,
                        { flexDirection: rowDirection },
                    ]}
                    onPress={() => setMain("pay")}
                >
                    <Ionicons
                        name="alert-circle"
                        size={20}
                        color="#B91C1C"
                    />

                    <Text style={[s.bannerT, rtl]}>
                        {mode === "role"
                            ? t("notifications.bannerVerify").replace(
                                "{count}",
                                String(payNew),
                            )
                            : t("notifications.bannerPatient").replace(
                                "{count}",
                                String(payNew),
                            )}
                    </Text>

                    <Ionicons
                        name={isUrdu ? "chevron-back" : "chevron-forward"}
                        size={18}
                        color="#B91C1C"
                    />
                </TouchableOpacity>
            )}

            {/* Search results / filters */}
            {searching ? (
                <View style={s.resultRow}>
                    <Text style={[s.resultT, rtl]}>
                        {t("notifications.searchResult")
                            .replace("{count}", String(list.length))
                            .replace("{query}", search.trim())
                            .replace(
                                "{tab}",
                                main === "pay"
                                    ? t("notifications.payments")
                                    : t("notifications.updates"),
                            )}
                    </Text>

                    {otherCount > 0 && (
                        <TouchableOpacity
                            onPress={() =>
                                setMain(main === "pay" ? "upd" : "pay")
                            }
                        >
                            <Text style={[s.resultLink, rtl]}>
                                {t("notifications.moreFound")
                                    .replace(
                                        "{tab}",
                                        main === "pay"
                                            ? t("notifications.updates")
                                            : t("notifications.payments"),
                                    )
                                    .replace("{count}", String(otherCount))}
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>
            ) : (
                <View
                    style={[
                        s.filterRow,
                        { flexDirection: rowDirection },
                    ]}
                >
                    <View
                        style={{
                            flexDirection: rowDirection,
                            gap: 8,
                        }}
                    >
                        {(["new", "all"] as const).map((k) => (
                            <TouchableOpacity
                                key={k}
                                style={[
                                    s.chip,
                                    filter === k && s.chipOn,
                                ]}
                                onPress={() => setFilter(k)}
                            >
                                <Text
                                    style={[
                                        s.chipT,
                                        filter === k && { color: "#fff" },
                                    ]}
                                >
                                    {k === "new"
                                        ? t("notifications.new")
                                        : t("notifications.all")}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {canMarkAll && (
                        <TouchableOpacity onPress={markAllSeen}>
                            <Text
                                style={[
                                    {
                                        color: "#0D9488",
                                        fontWeight: "800",
                                        fontSize: 12,
                                    },
                                    rtl,
                                ]}
                            >
                                {t("notifications.markAllSeen")}
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>
            )}

            {/* Notifications */}
            {loading ? (
                <ActivityIndicator
                    size="large"
                    color="#0D9488"
                    style={{ marginTop: 50 }}
                />
            ) : (
                <ScrollView
                    contentContainerStyle={{
                        padding: 16,
                        paddingBottom: 140,
                    }}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {list.length === 0 ? (
                        <View
                            style={{
                                alignItems: "center",
                                marginTop: 60,
                            }}
                        >
                            <Ionicons
                                name={
                                    searching
                                        ? "search-outline"
                                        : main === "pay"
                                            ? "card-outline"
                                            : "notifications-off-outline"
                                }
                                size={64}
                                color="#CBD5E1"
                            />

                            <Text style={[s.empty, rtl]}>
                                {searching
                                    ? t("notifications.noSearchResults")
                                    : filter === "new"
                                        ? main === "pay"
                                            ? t("notifications.noNewPayment")
                                            : t("notifications.noNewUpdate")
                                        : t("notifications.nothingFound")}
                            </Text>

                            {searching && (
                                <Text style={[s.emptyHint, rtl]}>
                                    {t("notifications.searchHint")}
                                </Text>
                            )}
                        </View>
                    ) : (
                        list.map((n) => {
                            const isNew = n.status === "new";
                            const isAction = n.type === "payment";
                            const who = patientOf(n);

                            return (
                                <View
                                    key={n.id}
                                    style={[
                                        s.card,
                                        isNew &&
                                        (isAction
                                            ? s.cardPay
                                            : s.cardNew),
                                        isUrdu && isNew && {
                                            borderLeftWidth: 0,
                                            borderRightWidth: 4,
                                            borderRightColor: isAction
                                                ? "#EF4444"
                                                : "#0D9488",
                                        },
                                    ]}
                                >
                                    <View
                                        style={[
                                            s.rowTop,
                                            { flexDirection: rowDirection },
                                        ]}
                                    >
                                        <View
                                            style={[
                                                s.dot,
                                                {
                                                    backgroundColor: isNew
                                                        ? "#EF4444"
                                                        : "#CBD5E1",
                                                    marginRight: isUrdu ? 0 : 8,
                                                    marginLeft: isUrdu ? 8 : 0,
                                                },
                                            ]}
                                        />

                                        <Text style={[s.cardTitle, rtl]}>
                                            {n.title}
                                        </Text>
                                    </View>

                                    <Text style={[s.body, rtl]}>
                                        {n.body}
                                    </Text>

                                    {!!who && (
                                        <Text style={[s.who, rtl]}>
                                            👤 {t("notifications.patient")}: {who}
                                        </Text>
                                    )}

                                    {isAction && (
                                        <View
                                            style={[
                                                s.tidBox,
                                                {
                                                    flexDirection: rowDirection,
                                                },
                                            ]}
                                        >
                                            <View style={{ flex: 1 }}>
                                                <Text style={[s.tidLabel, rtl]}>
                                                    TID
                                                </Text>

                                                <Text style={s.tid}>
                                                    {n.txnId}
                                                </Text>

                                                <Text style={[s.tidSub, rtl]}>
                                                    {t("notifications.sender")}:{" "}
                                                    {n.sender}
                                                    {n.refType === "order"
                                                        ? ""
                                                        : ` • ${t("notifications.token")}: ${n.token}`}
                                                </Text>
                                            </View>

                                            <TouchableOpacity
                                                style={s.copyBtn}
                                                onPress={() =>
                                                    copyText(
                                                        n.txnId,
                                                        "TID copied",
                                                    )
                                                }
                                            >
                                                <Ionicons
                                                    name="copy-outline"
                                                    size={16}
                                                    color="#0D9488"
                                                />
                                            </TouchableOpacity>
                                        </View>
                                    )}

                                    {!!n.refType && (
                                        <TouchableOpacity
                                            style={[
                                                s.openBtn,
                                                {
                                                    flexDirection: rowDirection,
                                                },
                                            ]}
                                            onPress={() => openDetail(n)}
                                        >
                                            <Ionicons
                                                name="open-outline"
                                                size={15}
                                                color="#0D9488"
                                            />

                                            <Text
                                                style={[
                                                    s.openText,
                                                    {
                                                        marginLeft: isUrdu ? 0 : 6,
                                                        marginRight: isUrdu ? 6 : 0,
                                                    },
                                                ]}
                                            >
                                                {t("notifications.detail")}
                                            </Text>
                                        </TouchableOpacity>
                                    )}

                                    <Text style={s.time}>
                                        {when(n.createdAt)}
                                    </Text>

                                    {isAction ? (
                                        isNew ? (
                                            busyId === n.id ? (
                                                <ActivityIndicator
                                                    color="#0D9488"
                                                    style={{ marginTop: 10 }}
                                                />
                                            ) : (
                                                <View
                                                    style={[
                                                        s.actions,
                                                        {
                                                            flexDirection:
                                                                rowDirection,
                                                        },
                                                    ]}
                                                >
                                                    <TouchableOpacity
                                                        style={[
                                                            s.rejectBtn,
                                                            {
                                                                flexDirection:
                                                                    rowDirection,
                                                            },
                                                        ]}
                                                        onPress={() => {
                                                            setRejecting(n);
                                                            setReason("");
                                                        }}
                                                    >
                                                        <Ionicons
                                                            name="close-circle"
                                                            size={18}
                                                            color="#DC2626"
                                                        />

                                                        <Text
                                                            style={[
                                                                s.rejectText,
                                                                {
                                                                    marginLeft: isUrdu
                                                                        ? 0
                                                                        : 6,
                                                                    marginRight: isUrdu
                                                                        ? 6
                                                                        : 0,
                                                                },
                                                            ]}
                                                        >
                                                            {t("notifications.reject")}
                                                        </Text>
                                                    </TouchableOpacity>

                                                    <TouchableOpacity
                                                        style={[
                                                            s.paidBtn,
                                                            {
                                                                flexDirection:
                                                                    rowDirection,
                                                            },
                                                        ]}
                                                        onPress={() => verify(n)}
                                                    >
                                                        <Ionicons
                                                            name="checkmark-circle"
                                                            size={18}
                                                            color="#fff"
                                                        />

                                                        <Text
                                                            style={[
                                                                s.paidText,
                                                                {
                                                                    marginLeft: isUrdu
                                                                        ? 0
                                                                        : 6,
                                                                    marginRight: isUrdu
                                                                        ? 6
                                                                        : 0,
                                                                },
                                                            ]}
                                                        >
                                                            {t("notifications.paid")}
                                                        </Text>
                                                    </TouchableOpacity>
                                                </View>
                                            )
                                        ) : (
                                            <View style={{ marginTop: 10 }}>
                                                <Text
                                                    style={[
                                                        s.done,
                                                        {
                                                            marginTop: 0,
                                                            color:
                                                                n.result === "Paid"
                                                                    ? "#15803D"
                                                                    : "#B91C1C",
                                                        },
                                                        rtl,
                                                    ]}
                                                >
                                                    {n.result === "Paid"
                                                        ? `✅ ${t("notifications.paid")}`
                                                        : `❌ ${t("notifications.rejected")}`}
                                                </Text>

                                                {!!n.doneBy && (
                                                    <Text style={[s.verBy, rtl]}>
                                                        {n.result === "Paid"
                                                            ? t("notifications.verifiedBy")
                                                            : t("notifications.rejectedBy")}
                                                        : {n.doneBy}
                                                        {n.doneByRole
                                                            ? ` (${n.doneByRole})`
                                                            : ""}
                                                    </Text>
                                                )}

                                                {!!n.doneAt && (
                                                    <Text style={s.verTime}>
                                                        {when(n.doneAt)}
                                                    </Text>
                                                )}
                                            </View>
                                        )
                                    ) : isNew ? (
                                        <TouchableOpacity
                                            onPress={() => markSeen(n.id)}
                                            style={{
                                                marginTop: 10,
                                                alignSelf: isUrdu
                                                    ? "flex-end"
                                                    : "flex-start",
                                            }}
                                        >
                                            <Text
                                                style={[
                                                    {
                                                        color: "#0D9488",
                                                        fontWeight: "800",
                                                    },
                                                    rtl,
                                                ]}
                                            >
                                                {t("notifications.seen")}
                                            </Text>
                                        </TouchableOpacity>
                                    ) : null}
                                </View>
                            );
                        })
                    )}
                </ScrollView>
            )}

            {/* Reject payment modal */}
            <Modal
                visible={!!rejecting}
                transparent
                animationType="fade"
                onRequestClose={() => setRejecting(null)}
            >
                <KeyboardAvoidingView
                    style={s.overlay}
                    behavior={Platform.OS === "ios" ? "padding" : undefined}
                >
                    <View style={s.modal}>
                        <Text style={[s.modalTitle, rtl]}>
                            {t("notifications.rejectPaymentTitle")}
                        </Text>

                        <Text style={[s.modalSub, rtl]}>
                            {t("notifications.rejectPaymentSubtitle")}
                        </Text>

                        <View
                            style={[
                                s.quickRow,
                                { flexDirection: rowDirection },
                            ]}
                        >
                            {quickReasons.map((q) => (
                                <TouchableOpacity
                                    key={q}
                                    style={s.quick}
                                    onPress={() => setReason(q)}
                                >
                                    <Text style={[s.quickText, rtl]}>
                                        {q}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <TextInput
                            value={reason}
                            onChangeText={setReason}
                            placeholder={t("notifications.reasonPlaceholder")}
                            style={[s.input, rtl]}
                            multiline
                        />

                        <View
                            style={[
                                s.actions,
                                { flexDirection: rowDirection },
                            ]}
                        >
                            <TouchableOpacity
                                style={s.cancelBtn}
                                onPress={() => setRejecting(null)}
                            >
                                <Text
                                    style={{
                                        color: "#475569",
                                        fontWeight: "700",
                                    }}
                                >
                                    {t("notifications.cancel")}
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={s.confirmReject}
                                onPress={doReject}
                                disabled={!!busyId}
                            >
                                {busyId ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <Text
                                        style={{
                                            color: "#fff",
                                            fontWeight: "800",
                                        }}
                                    >
                                        {t("notifications.reject")}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    );
}

const s = StyleSheet.create({
    header: {
        backgroundColor: "#0D9488",
        paddingTop: 55,
        paddingBottom: 25,
        paddingHorizontal: 20,
        flexDirection: "row",
        alignItems: "center",
        borderBottomLeftRadius: 25,
        borderBottomRightRadius: 25,
    },
    headerTitle: {
        color: "#fff",
        fontSize: 22,
        fontWeight: "800",
    },
    headerSub: {
        color: "#CCFBF1",
        marginTop: 3,
        fontSize: 12,
    },
    searchBox: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        marginHorizontal: 16,
        marginTop: 16,
        borderRadius: 14,
        height: 48,
        paddingHorizontal: 14,
        elevation: 2,
        borderWidth: 1,
        borderColor: "#E2E8F0",
    },
    searchInput: {
        flex: 1,
        fontSize: 14,
        color: "#0F172A",
    },
    mainTabs: {
        flexDirection: "row",
        gap: 10,
        marginHorizontal: 16,
        marginTop: 12,
    },
    mainTab: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        paddingVertical: 13,
        borderRadius: 14,
        backgroundColor: "#fff",
        borderWidth: 1.5,
        borderColor: "#E2E8F0",
    },
    mainTabPay: {
        backgroundColor: "#DC2626",
        borderColor: "#DC2626",
    },
    mainTabUpd: {
        backgroundColor: "#0D9488",
        borderColor: "#0D9488",
    },
    mainTabT: {
        fontWeight: "800",
        color: "#334155",
        fontSize: 14,
    },
    pill: {
        backgroundColor: "#DC2626",
        minWidth: 22,
        height: 22,
        borderRadius: 11,
        paddingHorizontal: 6,
        justifyContent: "center",
        alignItems: "center",
    },
    pillT: {
        color: "#fff",
        fontWeight: "800",
        fontSize: 12,
    },
    banner: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#FEE2E2",
        marginHorizontal: 16,
        marginTop: 12,
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: "#FCA5A5",
    },
    bannerT: {
        flex: 1,
        color: "#991B1B",
        fontWeight: "700",
        fontSize: 12,
        marginHorizontal: 8,
    },
    filterRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginHorizontal: 16,
        marginTop: 12,
    },
    resultRow: {
        marginHorizontal: 16,
        marginTop: 12,
    },
    resultT: {
        color: "#334155",
        fontWeight: "700",
        fontSize: 12,
    },
    resultLink: {
        color: "#0D9488",
        fontWeight: "800",
        fontSize: 12,
        marginTop: 4,
    },
    chip: {
        paddingHorizontal: 16,
        paddingVertical: 7,
        borderRadius: 20,
        backgroundColor: "#E2E8F0",
    },
    chipOn: {
        backgroundColor: "#334155",
    },
    chipT: {
        color: "#475569",
        fontWeight: "700",
        fontSize: 12,
    },
    empty: {
        color: "#94A3B8",
        marginTop: 12,
        fontWeight: "600",
    },
    emptyHint: {
        color: "#94A3B8",
        marginTop: 8,
        fontSize: 12,
        textAlign: "center",
        paddingHorizontal: 20,
        lineHeight: 18,
    },
    card: {
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 16,
        marginBottom: 14,
        elevation: 2,
    },
    cardNew: {
        borderLeftWidth: 4,
        borderLeftColor: "#0D9488",
    },
    cardPay: {
        borderLeftWidth: 4,
        borderLeftColor: "#EF4444",
    },
    rowTop: {
        flexDirection: "row",
        alignItems: "center",
    },
    dot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    cardTitle: {
        fontSize: 16,
        fontWeight: "800",
        color: "#0F172A",
        flex: 1,
    },
    body: {
        color: "#475569",
        marginTop: 6,
        fontSize: 13,
    },
    who: {
        color: "#0F172A",
        marginTop: 6,
        fontSize: 12,
        fontWeight: "700",
    },
    tidBox: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#F8FAFC",
        borderRadius: 12,
        padding: 12,
        marginTop: 10,
    },
    tidLabel: {
        fontSize: 11,
        color: "#64748B",
        fontWeight: "700",
    },
    tid: {
        fontSize: 18,
        fontWeight: "800",
        color: "#0F172A",
        letterSpacing: 0.5,
    },
    tidSub: {
        fontSize: 12,
        color: "#64748B",
        marginTop: 2,
    },
    openBtn: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 10,
    },
    openText: {
        color: "#0D9488",
        fontWeight: "700",
        fontSize: 13,
    },
    copyBtn: {
        backgroundColor: "#CCFBF1",
        padding: 10,
        borderRadius: 10,
    },
    time: {
        color: "#94A3B8",
        fontSize: 11,
        marginTop: 8,
    },
    actions: {
        flexDirection: "row",
        gap: 10,
        marginTop: 12,
    },
    rejectBtn: {
        flex: 1,
        height: 46,
        borderRadius: 12,
        borderWidth: 1.5,
        borderColor: "#DC2626",
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
    },
    rejectText: {
        color: "#DC2626",
        fontWeight: "800",
    },
    paidBtn: {
        flex: 1,
        height: 46,
        borderRadius: 12,
        backgroundColor: "#16A34A",
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
    },
    paidText: {
        color: "#fff",
        fontWeight: "800",
    },
    done: {
        marginTop: 10,
        fontWeight: "800",
    },
    verBy: {
        color: "#334155",
        fontWeight: "700",
        fontSize: 12,
        marginTop: 3,
    },
    verTime: {
        color: "#94A3B8",
        fontSize: 11,
        marginTop: 2,
    },
    overlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.5)",
        justifyContent: "center",
        padding: 24,
    },
    modal: {
        backgroundColor: "#fff",
        borderRadius: 20,
        padding: 20,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: "800",
        color: "#0F172A",
    },
    modalSub: {
        color: "#64748B",
        marginTop: 4,
        marginBottom: 12,
    },
    quickRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginBottom: 12,
    },
    quick: {
        backgroundColor: "#F1F5F9",
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 14,
    },
    quickText: {
        color: "#475569",
        fontSize: 12,
        fontWeight: "600",
    },
    input: {
        borderWidth: 1,
        borderColor: "#E5E7EB",
        borderRadius: 10,
        padding: 12,
        minHeight: 60,
        textAlignVertical: "top",
    },
    cancelBtn: {
        flex: 1,
        height: 46,
        borderRadius: 12,
        backgroundColor: "#F1F5F9",
        justifyContent: "center",
        alignItems: "center",
    },
    confirmReject: {
        flex: 1,
        height: 46,
        borderRadius: 12,
        backgroundColor: "#DC2626",
        justifyContent: "center",
        alignItems: "center",
    },
});
