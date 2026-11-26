// Recognizer ki galtiyan inventory ke dawai ke naam se theek karta hai.

// Aam galtiyan: "suna hua" -> "sahi naam". Yahan khud add karte rahein.
export const ALIASES: Record<string, string> = {
    "pana doll": "Panadol",
    "panda doll": "Panadol",
    "panel doll": "Panadol",
    "augment in": "Augmentin",
    "argument in": "Augmentin",
    "brew fen": "Brufen",
    "bruffen": "Brufen",
    "flag il": "Flagyl",
    "ar tem": "Arinac",
};

const STOP = new Set([
    "symptoms", "symptom", "diagnosis", "medicines", "medicine", "notes", "note",
    "morning", "afternoon", "night", "after", "before", "meal", "days", "day",
    "twice", "thrice", "next", "tablet", "tablets", "capsule", "syrup", "and", "with",
    "fever", "cough", "pain", "cold", "throat", "viral", "infection", "once", "daily",
]);

const norm = (s: string) =>
    s.toLowerCase()
        .replace(/ph/g, "f")
        .replace(/c(?=[aou])/g, "k")
        .replace(/[^a-z]/g, "");

function lev(a: string, b: string) {
    const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++)
        for (let j = 1; j <= b.length; j++)
            dp[i][j] = Math.min(
                dp[i - 1][j] + 1,
                dp[i][j - 1] + 1,
                dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
            );
    return dp[a.length][b.length];
}

export function correctText(raw: string, inventory: { name?: string }[]): string {
    let text = raw;

    // 1) Alias list
    for (const [bad, good] of Object.entries(ALIASES)) {
        text = text.replace(new RegExp(`\\b${bad}\\b`, "gi"), good);
    }

    // 2) Inventory ke naam se milte jhulte lafz
    const brands = inventory
        .map((m) => String(m.name || "").trim())
        .filter(Boolean)
        .map((full) => ({ full, brand: full.split(/\s+/)[0] }))
        .map((x) => ({ ...x, key: norm(x.brand) }))
        .filter((x) => x.key.length >= 4);

    const words = text.split(/\s+/);
    const out: string[] = [];
    let i = 0;

    while (i < words.length) {
        let done = false;
        // 1 se 3 lafz tak jod kar dekhein ("pana doll" -> "panadol")
        for (let n = 3; n >= 1 && !done; n--) {
            if (i + n > words.length) continue;
            const chunk = words.slice(i, i + n);
            if (chunk.some((w) => !/^[A-Za-z]+$/.test(w) || STOP.has(w.toLowerCase()))) continue;
            const key = norm(chunk.join(""));
            if (key.length < 4) continue;

            let best: { brand: string; d: number } | null = null;
            for (const b of brands) {
                const d = lev(key, b.key);
                const limit = Math.max(1, Math.floor(b.key.length * 0.3));
                if (d <= limit && (!best || d < best.d)) best = { brand: b.brand, d };
            }
            if (best) {
                out.push(best.brand);
                i += n;
                done = true;
            }
        }
        if (!done) {
            out.push(words[i]);
            i++;
        }
    }
    return out.join(" ");
}