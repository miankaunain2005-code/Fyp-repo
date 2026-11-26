import { COLORS } from "@/src/constants/theme";
import { useLanguage } from "@/src/context/LanguageContext";
import React, { useEffect, useRef, useState } from "react";
import {
    Animated,
    Keyboard,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export const TAB_BAR_HEIGHT = 64;
const GREY = COLORS.textMuted;

function TabItem({
    focused,
    label,
    accent,
    icon,
    badge,
    onPress,
    onLongPress,
}: {
    focused: boolean;
    label: string;
    accent: string;
    icon: any;
    badge?: string | number;
    onPress: () => void;
    onLongPress: () => void;
}) {
    const { isUrdu } = useLanguage();
    const p = useRef(new Animated.Value(focused ? 1 : 0)).current;

    useEffect(() => {
        Animated.spring(p, {
            toValue: focused ? 1 : 0,
            useNativeDriver: true,
            friction: 7,
            tension: 90,
        }).start();
    }, [focused]);

    const scale = p.interpolate({
        inputRange: [0, 1],
        outputRange: [0.4, 1],
    });

    return (
        <Pressable
            onPress={onPress}
            onLongPress={onLongPress}
            style={s.item}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
        >
            <Animated.View
                pointerEvents="none"
                style={[
                    s.bubble,
                    {
                        backgroundColor: accent,
                        opacity: p,
                        transform: [{ scale }],
                    },
                ]}
            />

            <Animated.View style={s.iconBox}>
                {icon
                    ? icon({
                        color: focused ? "#fff" : GREY,
                        size: 24,
                        focused,
                    })
                    : null}

                {badge !== undefined && badge !== null && badge !== "" && (
                    <View style={s.badge}>
                        <Text style={s.badgeT}>{badge}</Text>
                    </View>
                )}
            </Animated.View>

            <Text
                numberOfLines={1}
                allowFontScaling={false}
                style={[
                    s.label,
                    {
                        color: focused ? accent : GREY,
                        fontWeight: focused ? "800" : "600",
                        writingDirection: isUrdu ? "rtl" : "ltr",
                    },
                ]}
            >
                {label}
            </Text>
        </Pressable>
    );
}

export default function AppTabBar({
    state,
    descriptors,
    navigation,
    accent = "#0D9488",
}: any) {
    const insets = useSafeAreaInsets();
    const [keyboard, setKeyboard] = useState(false);

    useEffect(() => {
        const show = Keyboard.addListener(
            Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
            () => setKeyboard(true)
        );

        const hide = Keyboard.addListener(
            Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
            () => setKeyboard(false)
        );

        return () => {
            show.remove();
            hide.remove();
        };
    }, []);

    if (keyboard) return null;

    // Only real tabs (hidden detail screens have href: null / no icon)
    const items = state.routes
        .map((route: any, index: number) => ({
            route,
            index,
            options: descriptors[route.key].options,
        }))
        .filter(
            ({ options }: any) =>
                options.href !== null && !!options.tabBarIcon
        );

    return (
        <View
            style={[
                s.bar,
                {
                    paddingBottom: Math.max(insets.bottom, 8),
                    height: TAB_BAR_HEIGHT + Math.max(insets.bottom, 8),
                },
            ]}
        >
            {items.map(({ route, index, options }: any) => {
                const focused = state.index === index;

                const onPress = () => {
                    const event = navigation.emit({
                        type: "tabPress",
                        target: route.key,
                        canPreventDefault: true,
                    });

                    if (!focused && !event.defaultPrevented) {
                        navigation.navigate(route.name, route.params);
                    }
                };

                const onLongPress = () =>
                    navigation.emit({
                        type: "tabLongPress",
                        target: route.key,
                    });

                return (
                    <TabItem
                        key={route.key}
                        focused={focused}
                        label={String(options.title ?? route.name)}
                        accent={accent}
                        icon={options.tabBarIcon}
                        badge={options.tabBarBadge}
                        onPress={onPress}
                        onLongPress={onLongPress}
                    />
                );
            })}
        </View>
    );
}

// Use in layouts: <Tabs tabBar={appTabBar()} ...>

const s = StyleSheet.create({
    bar: {
        flexDirection: "row",
        backgroundColor: COLORS.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderTopWidth: 1,
        borderColor: COLORS.border,
        elevation: 20,
        shadowColor: "#000",
        shadowOpacity: 0.1,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: -4 },
    },
    item: {
        flex: 1,
        height: TAB_BAR_HEIGHT,
        alignItems: "center",
        justifyContent: "flex-end",
        paddingBottom: 9,
    },
    bubble: {
        position: "absolute",
        top: 0,
        width: 50,
        height: 50,
        borderRadius: 25,
        borderWidth: 5,
        borderColor: "#fff",
        elevation: 6,
    },
    iconBox: {
        position: "absolute",
        top: 12,
        width: 28,
        height: 28,
        alignItems: "center",
        justifyContent: "center",
    },
    label: { fontSize: 10 },
    badge: {
        position: "absolute",
        top: -4,
        right: -8,
        minWidth: 17,
        height: 17,
        borderRadius: 9,
        paddingHorizontal: 4,
        backgroundColor: "#DC2626",
        borderWidth: 1.5,
        borderColor: "#fff",
        justifyContent: "center",
        alignItems: "center",
    },
    badgeT: {
        color: "#fff",
        fontSize: 9,
        fontWeight: "800",
    },
});