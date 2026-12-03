// src/utils/stockStatus.ts
import {
    findMedicineInInventory,
    InventoryMedicine,
} from "@/src/utils/medicineMatch";

export type StockState = "full" | "partial" | "out" | "missing";

export type StockStatus = {
    state: StockState;
    inv?: InventoryMedicine;
    required: number;
    available: number;
};

const norm = (v: any) =>
    String(v || "")
        .toLowerCase()
        .replace(/\s+/g, "")
        .trim();

/**
 * Nuskhe ki ek dawai ki halat: live stock aur zaroori quantity (din x bar x dose) ke hisab se.
 * full    -> stock >= required
 * partial -> 0 < stock < required
 * out     -> stock = 0
 * missing -> inventory mein dawai mili hi nahi
 */
export const getStockStatus = (
    medicineName: string,
    required: number,
    inventory: InventoryMedicine[],
): StockStatus => {
    const inv = findMedicineInInventory(medicineName, inventory);

    if (!inv) return { state: "missing", required, available: 0 };

    const available = Math.max(0, Number(inv.stock) || 0);

    if (available >= required) return { state: "full", inv, required, available };
    if (available > 0) return { state: "partial", inv, required, available };

    return { state: "out", inv, required, available };
};

/**
 * Alternates: same salt + same strength. Stock > 0 wale sab aate hain.
 * Poori quantity wale pehle, phir kam stock wale (patient ko "kam" ka ishara milta hai).
 * Patient sirf isi list mein se chun sakta hai.
 */
export const getAlternates = (
    inv: InventoryMedicine | undefined,
    inventory: InventoryMedicine[],
    required: number,
): InventoryMedicine[] => {
    if (!inv || !norm(inv.salt)) return [];

    const stockOf = (m: InventoryMedicine) => Number(m.stock) || 0;

    return inventory
        .filter(
            (m) =>
                m.id !== inv.id &&
                norm(m.salt) === norm(inv.salt) &&
                norm(m.strength) === norm(inv.strength) &&
                stockOf(m) > 0,
        )
        .sort((a, b) => {
            const fullA = stockOf(a) >= required ? 0 : 1;
            const fullB = stockOf(b) >= required ? 0 : 1;

            if (fullA !== fullB) return fullA - fullB;
            if (fullA === 1) return stockOf(b) - stockOf(a);

            return (Number(a.price) || 0) - (Number(b.price) || 0);
        });
};
