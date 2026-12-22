import React from "react";
import { KeyboardAvoidingView, Platform, StyleProp, ViewStyle } from "react-native";

export default function KeyboardView({
    children,
    style,
    offset = 0,
}: {
    children: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    offset?: number;
}) {
    return (
        <KeyboardAvoidingView
            style={[{ flex: 1 }, style]}
            behavior="padding"
            keyboardVerticalOffset={offset}
        >
            {children}
        </KeyboardAvoidingView>
    );
}

// Har ScrollView par lagayein: <ScrollView {...kbScroll}>
export const kbScroll = {
    keyboardShouldPersistTaps: "handled",
    keyboardDismissMode: Platform.OS === "ios" ? "interactive" : "on-drag",
} as const;