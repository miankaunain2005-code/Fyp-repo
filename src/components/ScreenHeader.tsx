import React from "react";
import { StyleProp, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Header ka upar ka padding har device ke status bar / notch ke hisab se
export default function ScreenHeader({
    style, children, extraTop = 14,
}: { style?: StyleProp<ViewStyle>; children: React.ReactNode; extraTop?: number }) {
    const insets = useSafeAreaInsets();
    return <View style={[style, { paddingTop: insets.top + extraTop }]}>{children}</View>;
}