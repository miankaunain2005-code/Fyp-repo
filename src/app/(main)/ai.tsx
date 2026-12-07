import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
    AIChatRole,
    MedicalChatSession,
    createMedicalChatSession,
    sendMedicalMessage,
} from "@/src/services/aiChatService";

import {
    AIChatSummary,
    createAIChat,
    getAIChatMessages,
    getAIChats,
    saveAIChatMessage
} from "@/src/utils/aiChatHistoryService";

type ScreenMessage = {
    id: string;
    text: string;
    sender: "user" | "model";
};

type ChatSession = MedicalChatSession;
const getSafeRole = (role: string | null): AIChatRole => {
    const allowed: AIChatRole[] = [
        "patient",
        "doctor",
        "pharmacy",
        "reception",
        "lab",
        "admin",
    ];

    return allowed.includes(role as AIChatRole)
        ? (role as AIChatRole)
        : "patient";
};

export default function AIChatScreen() {
    const { user, role, loading: authLoading } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const flatListRef = useRef<FlatList<ScreenMessage>>(null);
    const chatSessionRef = useRef<ChatSession | null>(null);

    const [message, setMessage] = useState("");
    const [messages, setMessages] = useState<ScreenMessage[]>([]);
    const [chats, setChats] = useState<AIChatSummary[]>([]);
    const [activeChatId, setActiveChatId] = useState<string | null>(null);

    const [isSending, setIsSending] = useState(false);
    const [isLoadingHistory, setIsLoadingHistory] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [error, setError] = useState("");

    const uid = user?.uid;
    const currentRole = getSafeRole(role);

    const scrollToBottom = useCallback(() => {
        setTimeout(() => {
            flatListRef.current?.scrollToEnd({ animated: true });
        }, 100);
    }, []);

    const loadChatList = useCallback(async () => {
        if (!uid) return;

        try {
            const result = await getAIChats(uid);
            setChats(result);
        } catch (err) {
            console.log("AI CHAT LIST ERROR:", err);
        }
    }, [uid]);

    // Initial setup
    useEffect(() => {
        if (authLoading || !uid) return;

        let mounted = true;

        const initialize = async () => {
            try {
                setIsLoadingHistory(true);

                const result = await getAIChats(uid);

                if (!mounted) return;

                setChats(result);

                const session = await createMedicalChatSession(currentRole);

                if (!mounted) return;

                chatSessionRef.current = session;
            } catch (err: any) {
                console.log("AI INITIALIZATION ERROR:", err);

                if (mounted) {
                    setError(
                        err?.message || "Unable to initialize MediCare AI.",
                    );
                }
            } finally {
                if (mounted) setIsLoadingHistory(false);
            }
        };

        initialize();

        return () => {
            mounted = false;
        };
    }, [uid, authLoading, currentRole]);

    useEffect(() => {
        scrollToBottom();
    }, [messages, scrollToBottom]);

    const startNewChat = async () => {
        if (isSending) return;

        try {
            setError("");

            const session = await createMedicalChatSession(currentRole);

            chatSessionRef.current = session;

            setActiveChatId(null);
            setMessages([]);
            setMessage("");
            setShowHistory(false);
        } catch (err: any) {
            console.log("NEW CHAT ERROR:", err);
            setError(err?.message || "Unable to start a new chat.");
        }
    };

    const openPreviousChat = async (chat: AIChatSummary) => {
        if (!uid || isSending) return;

        try {
            setError("");
            setIsLoadingHistory(true);

            const history = await getAIChatMessages(uid, chat.id);

            const modelHistory = history.map((item) => ({
                role: item.role,
                text: item.text,
            }));
            chatSessionRef.current = await createMedicalChatSession(
                currentRole,
                modelHistory,
            );

            const screenMessages: ScreenMessage[] = history.map((item) => ({
                id: item.id,
                text: item.text,
                sender: item.role,
            }));

            setMessages(screenMessages);
            setActiveChatId(chat.id);
            setShowHistory(false);
        } catch (err: any) {
            console.log("OPEN AI CHAT ERROR:", err);
            setError(err?.message || "Unable to open this conversation.");
        } finally {
            setIsLoadingHistory(false);
        }
    };

    const sendMessage = async () => {
        const cleanMessage = message.trim();

        if (!cleanMessage || isSending || !uid) return;

        setError("");
        setMessage("");
        setIsSending(true);

        const userMessage: ScreenMessage = {
            id: `user-${Date.now()}`,
            text: cleanMessage,
            sender: "user",
        };

        setMessages((previous) => [...previous, userMessage]);

        try {
            if (!chatSessionRef.current) {
                chatSessionRef.current = await createMedicalChatSession(currentRole);
            }

            let chatId = activeChatId;

            if (!chatId) {
                chatId = await createAIChat(uid, cleanMessage);
                setActiveChatId(chatId);
            }

            await saveAIChatMessage(
                uid,
                chatId,
                "user",
                cleanMessage,
            );

            const answer = await sendMedicalMessage(
                chatSessionRef.current,
                cleanMessage,
            );

            const botMessage: ScreenMessage = {
                id: `model-${Date.now()}`,
                text: answer,
                sender: "model",
            };

            setMessages((previous) => [...previous, botMessage]);

            await saveAIChatMessage(
                uid,
                chatId,
                "model",
                answer,
            );

            await loadChatList();
        } catch (err: any) {
            console.log("AI SEND ERROR:", err);

            setError(
                err?.message ||
                "Unable to get a response. Please check your connection and try again.",
            );
        } finally {
            setIsSending(false);
        }
    };

    const renderMessage = ({ item }: { item: ScreenMessage }) => {
        const isUser = item.sender === "user";

        return (
            <View
                style={[
                    styles.messageRow,
                    isUser ? styles.userRow : styles.botRow,
                ]}
            >
                {!isUser && (
                    <View style={styles.smallAvatar}>
                        <Ionicons name="sparkles" size={16} color="#0D9488" />
                    </View>
                )}

                <View
                    style={[
                        styles.messageBubble,
                        isUser ? styles.userBubble : styles.botBubble,
                    ]}
                >
                    <Text
                        style={[
                            styles.messageText,
                            {
                                textAlign: isUrdu ? "right" : "left",
                                writingDirection: isUrdu ? "rtl" : "ltr",
                            },
                            isUser && styles.userMessageText,
                        ]}
                    >
                        {item.text}
                    </Text>
                </View>
            </View>
        );
    };

    if (authLoading || isLoadingHistory && messages.length === 0) {
        return (
            <View style={styles.loadingScreen}>
                <ActivityIndicator size="large" color="#0D9488" />
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 0}
        >
            {/* HEADER */}
            <View style={styles.header}>
                <View style={styles.headerLeft}>
                    <View style={styles.avatar}>
                        <Ionicons name="sparkles" size={25} color="#0D9488" />
                    </View>

                    <View style={{ flex: 1 }}>
                        <Text style={styles.title}>MediCare AI</Text>

                        <Text
                            style={[
                                styles.subtitle,
                                {
                                    textAlign: isUrdu ? "right" : "left",
                                    writingDirection: isUrdu ? "rtl" : "ltr",
                                },
                            ]}
                        >
                            {t("aiChat.subtitle")}
                        </Text>
                    </View>
                </View>

                <View style={styles.headerActions}>
                    <TouchableOpacity
                        style={styles.headerButton}
                        onPress={() => setShowHistory((value) => !value)}
                        disabled={isSending}
                    >
                        <Ionicons
                            name="time-outline"
                            size={22}
                            color="#fff"
                        />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.headerButton}
                        onPress={startNewChat}
                        disabled={isSending}
                    >
                        <Ionicons
                            name="add-circle-outline"
                            size={25}
                            color="#fff"
                        />
                    </TouchableOpacity>
                </View>
            </View>

            {/* CHAT HISTORY */}
            {showHistory && (
                <View style={styles.historyPanel}>
                    <Text style={styles.historyHeading}>
                        Chat History
                    </Text>

                    {chats.length === 0 ? (
                        <Text style={styles.emptyHistory}>
                            No previous conversations.
                        </Text>
                    ) : (
                        <FlatList
                            data={chats}
                            keyExtractor={(item) => item.id}
                            style={styles.historyList}
                            keyboardShouldPersistTaps="handled"
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={[
                                        styles.historyItem,
                                        activeChatId === item.id &&
                                        styles.activeHistoryItem,
                                    ]}
                                    onPress={() => openPreviousChat(item)}
                                >
                                    <Ionicons
                                        name="chatbubble-ellipses-outline"
                                        size={19}
                                        color="#0D9488"
                                    />

                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={styles.historyTitle}
                                            numberOfLines={1}
                                        >
                                            {item.title}
                                        </Text>

                                        <Text
                                            style={styles.historyPreview}
                                            numberOfLines={1}
                                        >
                                            {item.lastMessage}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            )}
                        />
                    )}
                </View>
            )}

            {/* MESSAGES */}
            <FlatList
                ref={flatListRef}
                data={messages}
                renderItem={renderMessage}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.messagesContent}
                style={styles.messagesList}
                ListEmptyComponent={
                    <View style={styles.welcomeContainer}>
                        <View style={styles.welcomeIcon}>
                            <Ionicons
                                name="medical"
                                size={34}
                                color="#0D9488"
                            />
                        </View>

                        <Text style={styles.welcomeTitle}>
                            MediCare AI
                        </Text>

                        <Text
                            style={[
                                styles.welcomeText,
                                {
                                    textAlign: isUrdu ? "right" : "center",
                                    writingDirection: isUrdu ? "rtl" : "ltr",
                                },
                            ]}
                        >
                            {t("aiChat.welcomeMessage")}
                        </Text>
                    </View>
                }
                ListFooterComponent={
                    isSending ? (
                        <View style={styles.typingRow}>
                            <ActivityIndicator color="#0D9488" size="small" />
                            <Text style={styles.typingText}>
                                MediCare AI is thinking...
                            </Text>
                        </View>
                    ) : null
                }
            />

            {/* ERROR */}
            {!!error && (
                <View style={styles.errorContainer}>
                    <Ionicons
                        name="alert-circle-outline"
                        size={18}
                        color="#DC2626"
                    />

                    <Text style={styles.errorText}>
                        {error}
                    </Text>

                    <TouchableOpacity onPress={() => setError("")}>
                        <Ionicons name="close" size={18} color="#DC2626" />
                    </TouchableOpacity>
                </View>
            )}

            {/* INPUT */}
            <View style={styles.inputContainer}>
                <TextInput
                    value={message}
                    onChangeText={setMessage}
                    placeholder={t("aiChat.inputPlaceholder")}
                    placeholderTextColor="#94A3B8"
                    style={[
                        styles.input,
                        {
                            textAlign: isUrdu ? "right" : "left",
                            writingDirection: isUrdu ? "rtl" : "ltr",
                        },
                    ]}
                    multiline
                    maxLength={2000}
                    editable={!isSending}
                />

                <TouchableOpacity
                    style={[
                        styles.sendButton,
                        (!message.trim() || isSending) && styles.disabledSend,
                    ]}
                    onPress={sendMessage}
                    disabled={!message.trim() || isSending || !uid}
                >
                    {isSending ? (
                        <ActivityIndicator color="#fff" size="small" />
                    ) : (
                        <Ionicons name="send" size={21} color="#fff" />
                    )}
                </TouchableOpacity>
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#EEF5FF",
    },

    loadingScreen: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#EEF5FF",
    },

    header: {
        backgroundColor: "#0D9488",
        paddingTop: 55,
        paddingBottom: 18,
        paddingHorizontal: 18,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderBottomLeftRadius: 22,
        borderBottomRightRadius: 22,
    },

    headerLeft: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
    },

    avatar: {
        width: 48,
        height: 48,
        borderRadius: 25,
        backgroundColor: "#fff",
        justifyContent: "center",
        alignItems: "center",
        marginRight: 12,
    },

    title: {
        fontSize: 21,
        fontWeight: "700",
        color: "#fff",
    },

    subtitle: {
        color: "#E0F2F1",
        fontSize: 12,
        marginTop: 3,
    },

    headerActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },

    headerButton: {
        width: 40,
        height: 40,
        alignItems: "center",
        justifyContent: "center",
    },

    messagesList: {
        flex: 1,
    },

    messagesContent: {
        paddingHorizontal: 15,
        paddingTop: 16,
        paddingBottom: 22,
        flexGrow: 1,
    },

    welcomeContainer: {
        flex: 1,
        minHeight: 300,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 20,
    },

    welcomeIcon: {
        width: 75,
        height: 75,
        borderRadius: 40,
        backgroundColor: "#DDF5F1",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 14,
    },

    welcomeTitle: {
        fontSize: 21,
        fontWeight: "700",
        color: "#0F172A",
        marginBottom: 9,
    },

    welcomeText: {
        color: "#64748B",
        fontSize: 14,
        lineHeight: 22,
    },

    messageRow: {
        flexDirection: "row",
        alignItems: "flex-end",
        marginVertical: 6,
    },

    userRow: {
        justifyContent: "flex-end",
    },

    botRow: {
        justifyContent: "flex-start",
    },

    smallAvatar: {
        width: 29,
        height: 29,
        borderRadius: 16,
        backgroundColor: "#DDF5F1",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 7,
    },

    messageBubble: {
        maxWidth: "82%",
        padding: 13,
        borderRadius: 17,
    },

    userBubble: {
        backgroundColor: "#0D9488",
        borderBottomRightRadius: 5,
    },

    botBubble: {
        backgroundColor: "#fff",
        borderBottomLeftRadius: 5,
    },

    messageText: {
        fontSize: 15,
        lineHeight: 22,
        color: "#0F172A",
    },

    userMessageText: {
        color: "#fff",
    },

    typingRow: {
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        gap: 9,
    },

    typingText: {
        fontSize: 13,
        color: "#64748B",
    },

    inputContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        paddingHorizontal: 13,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderTopColor: "#E2E8F0",
        gap: 10,
    },

    input: {
        flex: 1,
        backgroundColor: "#F1F5F9",
        borderRadius: 20,
        paddingHorizontal: 15,
        paddingVertical: 12,
        maxHeight: 110,
        minHeight: 45,
        color: "#0F172A",
        fontSize: 15,
    },

    sendButton: {
        width: 47,
        height: 47,
        borderRadius: 25,
        backgroundColor: "#0D9488",
        alignItems: "center",
        justifyContent: "center",
    },

    disabledSend: {
        opacity: 0.5,
    },

    errorContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginHorizontal: 12,
        marginBottom: 6,
        padding: 10,
        borderRadius: 10,
        backgroundColor: "#FEE2E2",
    },

    errorText: {
        flex: 1,
        color: "#991B1B",
        fontSize: 12,
    },

    historyPanel: {
        backgroundColor: "#fff",
        marginHorizontal: 12,
        marginTop: 10,
        borderRadius: 14,
        padding: 12,
        maxHeight: 220,
    },

    historyHeading: {
        fontSize: 15,
        fontWeight: "700",
        color: "#0F172A",
        marginBottom: 8,
    },

    emptyHistory: {
        color: "#64748B",
        fontSize: 13,
        paddingVertical: 12,
    },

    historyList: {
        maxHeight: 165,
    },

    historyItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 10,
        borderRadius: 9,
    },

    activeHistoryItem: {
        backgroundColor: "#E6F5F2",
    },

    historyTitle: {
        fontSize: 13,
        fontWeight: "600",
        color: "#0F172A",
    },

    historyPreview: {
        fontSize: 11,
        color: "#64748B",
        marginTop: 3,
    },
});