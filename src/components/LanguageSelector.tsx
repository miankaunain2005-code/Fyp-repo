
import { useLanguage } from "@/src/context/LanguageContext";
import React from "react";
import {
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { COLORS } from "../constants/theme";

const LanguageSelector = () => {
    const { language, setLanguage } = useLanguage();

    return (
        <View style={styles.container}>
            <View style={styles.selector}>
                <TouchableOpacity
                    activeOpacity={0.85}
                    style={[
                        styles.option,
                        language === "en" && styles.activeOption,
                    ]}
                    onPress={() => setLanguage("en")}
                >
                    <Text
                        style={[
                            styles.optionText,
                            language === "en" && styles.activeText,
                        ]}
                    >
                        EN
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.85}
                    style={[
                        styles.option,
                        language === "ur" && styles.activeOption,
                    ]}
                    onPress={() => setLanguage("ur")}
                >
                    <Text
                        style={[
                            styles.optionText,
                            language === "ur" && styles.activeText,
                        ]}
                    >
                        UR
                    </Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

export default LanguageSelector;

const styles = StyleSheet.create({
    container: {
        alignItems: "flex-end",
        marginRight: 25,
        marginTop: 10,
    },
    selector: {
        width: 100,
        height: 30,
        borderWidth: 2,
        borderColor: COLORS.border,
        borderRadius: 35,
        flexDirection: "row",
        overflow: "hidden",
        backgroundColor: "#FFFFFF",
    },
    option: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        borderRadius: 35,
    },
    activeOption: {
        backgroundColor: COLORS.primaryDark,
    },
    optionText: {
        fontSize: 14,
        fontWeight: "700",
        color: COLORS.primary,
    },
    activeText: {
        color: "#FFFFFF",
    },
});
