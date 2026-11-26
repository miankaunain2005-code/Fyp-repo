
import {
    AuthButton,
    AuthIcon,
    AuthShell,
    AuthTitle,
    TEAL,
} from "@/src/components/AuthUI";
import { auth } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { sendEmailVerification } from "firebase/auth";
import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

export default function VerifyEmail() {
    const { user, logout, refreshProfile } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();
    const textDirection = isUrdu ? "rtl" : "ltr";

    const [checking, setChecking] = useState(false);
    const [cooldown, setCooldown] = useState(0);
    const [verified, setVerified] = useState(false);

    const done = useRef(false);

    const pulse = useRef(new Animated.Value(1)).current;
    const pop = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(pulse, {
                    toValue: 1.08,
                    duration: 900,
                    useNativeDriver: true,
                }),
                Animated.timing(pulse, {
                    toValue: 1,
                    duration: 900,
                    useNativeDriver: true,
                }),
            ]),
        );

        loop.start();

        return () => loop.stop();
    }, []);

    const check = async (silent = false) => {
        if (done.current) return;

        try {
            await auth.currentUser?.reload();

            if (auth.currentUser?.emailVerified) {
                done.current = true;
                setVerified(true);

                Animated.spring(pop, {
                    toValue: 1,
                    friction: 5,
                    useNativeDriver: true,
                }).start();

                setTimeout(() => {
                    refreshProfile();
                }, 1600);

                return;
            }

            if (!silent) {
                Alert.alert(
                    t("auth.notVerified"),
                    t("auth.clickVerificationLink"),
                );
            }
        } catch (e) {
            console.log(e);
        }
    };

    useEffect(() => {
        const timer = setInterval(() => check(true), 4000);

        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        if (cooldown <= 0) return;

        const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);

        return () => clearTimeout(timer);
    }, [cooldown]);

    const resend = async () => {
        try {
            if (!auth.currentUser) return;

            await sendEmailVerification(auth.currentUser);

            setCooldown(60);

            Alert.alert(
                t("auth.sentSuccessfully"),
                t("auth.newLinkSent"),
            );
        } catch {
            Alert.alert(
                t("auth.waitRequests"),
                t("auth.tooManyRequests"),
            );
        }
    };

    const handleLogout = async () => {
        await logout();
        router.replace("/(auth)/login");
    };

    if (verified) {
        return (
            <AuthShell>
                <Animated.View
                    style={{
                        transform: [{ scale: pop }],
                        opacity: pop,
                    }}
                >
                    <AuthIcon name="checkmark-circle" tone="green" />
                </Animated.View>

                <AuthTitle
                    title={t("auth.emailVerified")}
                    subtitle={t("auth.thankYouRedirect")}
                />

                <ActivityIndicator color={TEAL} style={{ marginTop: 4 }} />
            </AuthShell>
        );
    }

    return (
        <AuthShell>
            <Animated.View style={{ transform: [{ scale: pulse }] }}>
                <AuthIcon name="mail-unread" tone="teal" />
            </Animated.View>

            <AuthTitle
                title={t("auth.verifyTitle")}
                subtitle={t("auth.verifySubtitle")}
            />

            <View style={s.emailPill}>
                <Ionicons name="mail" size={16} color={TEAL} />

                <Text style={s.emailText} numberOfLines={1}>
                    {user?.email}
                </Text>
            </View>

            <View style={s.steps}>
                <Step n="1" text={t("auth.stepOne")} isUrdu={isUrdu} />
                <Step n="2" text={t("auth.stepTwo")} isUrdu={isUrdu} />
                <Step n="3" text={t("auth.stepThree")} isUrdu={isUrdu} />
            </View>

            <View style={s.waitRow}>
                <ActivityIndicator size="small" color={TEAL} />

                <Text
                    style={[
                        s.waitText,
                        {
                            writingDirection: textDirection,
                            textAlign: isUrdu ? "right" : "left",
                        },
                    ]}
                >
                    {t("auth.waitingVerification")}
                </Text>
            </View>

            <AuthButton
                title={t("auth.verifiedButton")}
                icon="checkmark-done"
                loading={checking}
                onPress={async () => {
                    setChecking(true);
                    await check();
                    setChecking(false);
                }}
            />

            <AuthButton
                title={
                    cooldown > 0
                        ? `${t("auth.resendVerificationIn")} (${cooldown}s)`
                        : t("auth.resendVerification")
                }
                icon="refresh"
                variant="ghost"
                disabled={cooldown > 0}
                onPress={resend}
            />

            <TouchableOpacity
                onPress={handleLogout}
                style={{ marginTop: 18, alignItems: "center" }}
            >
                <Text
                    style={[
                        s.logout,
                        {
                            writingDirection: textDirection,
                            textAlign: isUrdu ? "right" : "left",
                        },
                    ]}
                >
                    {t("auth.wrongEmailLogout")}
                </Text>
            </TouchableOpacity>
        </AuthShell>
    );
}

function Step({
    n,
    text,
    isUrdu,
}: {
    n: string;
    text: string;
    isUrdu: boolean;
}) {
    return (
        <View style={s.step}>
            <View style={s.stepNum}>
                <Text style={s.stepNumT}>{n}</Text>
            </View>

            <Text
                style={[
                    s.stepText,
                    {
                        writingDirection: isUrdu ? "rtl" : "ltr",
                        textAlign: isUrdu ? "right" : "left",
                    },
                ]}
            >
                {text}
            </Text>
        </View>
    );
}

const s = StyleSheet.create({
    emailPill: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "center",
        backgroundColor: "#F0FDFA",
        borderRadius: 20,
        paddingHorizontal: 14,
        paddingVertical: 8,
        maxWidth: "100%",
        borderWidth: 1,
        borderColor: "#99F6E4",
    },
    emailText: {
        color: "#0F172A",
        fontWeight: "800",
        marginLeft: 8,
        flexShrink: 1,
    },
    steps: {
        marginTop: 18,
        marginBottom: 6,
    },
    step: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 10,
    },
    stepNum: {
        width: 26,
        height: 26,
        borderRadius: 13,
        backgroundColor: TEAL,
        justifyContent: "center",
        alignItems: "center",
    },
    stepNumT: {
        color: "#fff",
        fontWeight: "800",
        fontSize: 12,
    },
    stepText: {
        flex: 1,
        marginLeft: 12,
        color: "#334155",
        fontSize: 13.5,
    },
    waitRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        marginVertical: 16,
    },
    waitText: {
        marginLeft: 10,
        color: "#64748B",
        fontSize: 13,
    },
    logout: {
        color: "#DC2626",
        fontWeight: "700",
    },
});
