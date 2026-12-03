import { useTranslation } from "@/src/hooks/useTranslation";
import {
    ExpoSpeechRecognitionModule,
    useSpeechRecognitionEvent,
} from "expo-speech-recognition";
import { useEffect, useRef, useState } from "react";
const DEBUG = false;

const log = (...a: any[]) => {
    if (DEBUG) console.log("[voice]", ...a);
};

// Naya interim pichle interim ki "agli kadi" hai ya naya segment?
const isContinuation = (prev: string, next: string) => {
    const p = prev.toLowerCase().trim();
    const n = next.toLowerCase().trim();

    if (!p) return true;
    if (!n) return true;
    const k = Math.min(3, p.length, n.length);
    // shuru ke 3 harf same hon to wohi segment hai (kuch lafz badal sakte hain)
    if (p.slice(0, k) === n.slice(0, k)) return true;
    // pichla text naye text ke andar maujood ho
    if (n.includes(p.slice(0, Math.min(p.length, 12)))) return true;
    return false;
};

export function useVoiceDictation(lang: string, hints: string[] = []) {
    const [listening, setListening] = useState(false);
    const [text, setTextState] = useState("");
    const [interim, setInterim] = useState("");
    const [error, setError] = useState("");

    const want = useRef(false); // user ne Stop nahi dabaya
    const committed = useRef("");
    const interimRef = useRef("");
    const timer = useRef<any>(null);

    const setText = (t: string) => {
        committed.current = t;
        setTextState(t);
    };

    const commit = (t: string) => {
        const clean = t.trim();
        if (!clean) return;
        committed.current = (committed.current + " " + clean).trim();
        setTextState(committed.current);
        log("commit ->", committed.current);
    };
    const { t } = useTranslation();
    const begin = () => {
        ExpoSpeechRecognitionModule.start({
            lang,
            interimResults: true,
            continuous: true,
            addsPunctuation: false,
            contextualStrings: hints.slice(0, 100),
            androidIntentOptions: {
                EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 10000,
                EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 10000,
                EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS: 60000,
            },
        });
    };

    useSpeechRecognitionEvent("start", () => {
        log("start");
        setListening(true);
    });

    useSpeechRecognitionEvent("result", (e: any) => {
        const t: string = e.results?.[0]?.transcript ?? "";
        log("result", e.isFinal ? "FINAL" : "interim", JSON.stringify(t));

        if (e.isFinal) {
            // Final se pehle jo interim tha wo isi ka hissa hai
            interimRef.current = "";
            setInterim("");
            commit(t);
            return;
        }

        // Naya segment shuru hua? Pichla interim save kar lo
        if (interimRef.current && !isContinuation(interimRef.current, t)) {
            log("segment reset, saving previous interim");
            commit(interimRef.current);
        }
        interimRef.current = t;
        setInterim(t);
    });

    useSpeechRecognitionEvent("end", () => {
        log("end, want =", want.current);
        if (interimRef.current) {
            commit(interimRef.current);
            interimRef.current = "";
            setInterim("");
        }
        if (want.current) {
            clearTimeout(timer.current);
            timer.current = setTimeout(() => {
                if (want.current) {
                    try { begin(); } catch { }
                }
            }, 350);
        } else {
            setListening(false);
        }
    });

    useSpeechRecognitionEvent("error", (e: any) => {
        log("error", e.error, e.message);
        if (e.error === "no-speech" || e.error === "aborted") return;
        want.current = false;
        setListening(false);
        setError(`${e.error}: ${e.message || ""}`);
    });

    const start = async () => {
        try {
            const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
            if (!perm.granted) {
                setError(t("voiceDictation.permissionDenied"));
                return;
            }
            setError("");
            want.current = true;
            begin();
        } catch (e: any) {
            want.current = false;
            setError(e?.message || t("voiceDictation.recordingFailed"));
        }
    };

    const stop = () => {
        want.current = false;
        clearTimeout(timer.current);
        try { ExpoSpeechRecognitionModule.stop(); } catch { }
    };

    const abort = () => {
        want.current = false;
        clearTimeout(timer.current);
        try { ExpoSpeechRecognitionModule.abort(); } catch { }
    };

    // Sirf recording band hone par hi hath se edit hota hai
    const edit = (t: string) => {
        if (want.current) return;
        interimRef.current = "";
        setInterim("");
        setText(t);
    };

    useEffect(() => () => {
        want.current = false;
        clearTimeout(timer.current);
        try { ExpoSpeechRecognitionModule.abort(); } catch { }
    }, []);

    const display = interim ? (text + " " + interim).trim() : text;

    return { listening, display, setText, edit, error, start, stop, abort };
}