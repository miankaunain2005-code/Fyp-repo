
import { getHospital } from "@/src/utils/labService";
import { getPharmacyInfo } from "@/src/utils/pharmacyInfo";
import { storage } from "@/src/utils/storage";
import { Alert, Platform } from "react-native";

/* 
 * PDF export (prescription, bills, lab report, OPD slip)
 * English / Urdu support
 *  */

const BRAND = "#0D9488";

type Org = { name?: string; address?: string; phone?: string };

/*  LANGUAGE HELPERS  */

const isUrdu = () => storage.getString("app_language") === "ur";

const tr = (english: string, urdu: string) =>
    isUrdu() ? urdu : english;

const statusText = (value: any) => {
    if (value === "Paid") return tr("Paid", "ادا شدہ");
    if (value === "Unpaid") return tr("Unpaid", "غیر ادا شدہ");
    if (value === "Pending") return tr("Pending", "زیرِ انتظار");
    if (value === "Report Ready") return tr("Report Ready", "رپورٹ تیار ہے");
    if (value === "Delivered") return tr("Delivered", "ڈیلیور ہو گیا");
    return value || "-";
};

/*  HELPERS  */

// User ka likha hua text HTML me jaane se pehle saaf karte hain
export const esc = (v: any) =>
    String(v ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

const dash = (v: any) =>
    v === undefined || v === null || String(v).trim() === ""
        ? "-"
        : esc(v);

const fmtTs = (t: any) => {
    try {
        const d = t?.toDate
            ? t.toDate()
            : t?.seconds
                ? new Date(t.seconds * 1000)
                : null;

        return d
            ? d.toLocaleDateString(isUrdu() ? "ur-PK" : "en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
            }) +
            ", " +
            d.toLocaleTimeString(isUrdu() ? "ur-PK" : "en-GB", {
                hour: "2-digit",
                minute: "2-digit",
            })
            : "-";
    } catch {
        return "-";
    }
};

const money = (n: any) => `Rs ${Number(n || 0).toFixed(0)}`;

const CSS = `
*{box-sizing:border-box}
body{font-family:-apple-system,Roboto,Helvetica,Arial,sans-serif;color:#0F172A;margin:0;padding:26px;font-size:13px;line-height:1.6}
.head{text-align:center;border-bottom:3px solid ${BRAND};padding-bottom:12px;margin-bottom:16px}
.org{font-size:22px;font-weight:800}
.sub{color:#64748B;font-size:12px;margin-top:3px}
.title{display:inline-block;margin-top:10px;background:${BRAND};color:#fff;letter-spacing:1px;font-weight:700;padding:5px 16px;border-radius:4px;font-size:12px}
h2{font-size:13px;color:${BRAND};text-transform:uppercase;letter-spacing:1px;margin:18px 0 6px;border-bottom:1px solid #E2E8F0;padding-bottom:4px}
table{width:100%;border-collapse:collapse}
.kv td{padding:4px 6px;vertical-align:top}
.kv .k{color:#64748B;width:17%}
.kv .v{font-weight:700;width:33%}
.data th{background:#F1F5F9;text-align:left;font-size:12px;padding:7px 6px;border:1px solid #E2E8F0}
.data td{padding:7px 6px;border:1px solid #E2E8F0;vertical-align:top}
.r{text-align:right}
.c{text-align:center}
.tot td{font-weight:800;font-size:14px;background:#F0FDFA}
.box{border:1px solid #E2E8F0;border-radius:6px;padding:8px 10px;background:#F8FAFC;white-space:pre-wrap}
.badge{display:inline-block;padding:2px 10px;border-radius:10px;font-weight:700;font-size:12px}
.ok{background:#DCFCE7;color:#166534}
.warn{background:#FEF3C7;color:#92400E}
.bad{color:#DC2626;font-weight:800}
.low{color:#D97706;font-weight:800}
.foot{margin-top:26px;text-align:center;color:#94A3B8;font-size:11px;border-top:1px dashed #CBD5E1;padding-top:8px}
.sign{margin-top:34px;text-align:right;font-weight:700}
.sign span{display:inline-block;border-top:1px solid #0F172A;padding-top:4px;min-width:150px;text-align:center}
.small{color:#64748B;font-size:11px}
`;

/*  PAGE BUILDER  */

const page = (
    org: Org,
    title: string,
    body: string,
    foot = tr(
        "Computer generated document.",
        "یہ کمپیوٹر سے تیار کردہ دستاویز ہے۔"
    )
) => `<!DOCTYPE html>
<html lang="${isUrdu() ? "ur" : "en"}" dir="${isUrdu() ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<style>
${CSS}
body {
    direction: ${isUrdu() ? "rtl" : "ltr"};
    text-align: ${isUrdu() ? "right" : "left"};
}
.data th {
    text-align: ${isUrdu() ? "right" : "left"};
}
.r {
    text-align: ${isUrdu() ? "left" : "right"};
}
.sign {
    text-align: ${isUrdu() ? "left" : "right"};
}
</style>
</head>
<body>
<div class="head">
  <div class="org">${esc(org.name || "MediCare AI Hospital")}</div>
  ${org.address ? `<div class="sub">${esc(org.address)}</div>` : ""}
  ${org.phone ? `<div class="sub">${tr("Phone", "فون")}: ${esc(org.phone)}</div>` : ""}
  <div class="title">${esc(title)}</div>
</div>
${body}
<div class="foot">${esc(foot)}</div>
</body></html>`;

// [[label, value], ...] ko 2-2 ki rows me
const kv = (pairs: [string, any][]) => {
    let rows = "";

    for (let i = 0; i < pairs.length; i += 2) {
        const a = pairs[i];
        const b = pairs[i + 1];

        rows += `<tr>
<td class="k">${esc(a[0])}</td>
<td class="v">${dash(a[1])}</td>
${b
                ? `<td class="k">${esc(b[0])}</td><td class="v">${dash(b[1])}</td>`
                : "<td></td><td></td>"
            }
</tr>`;
    }

    return `<table class="kv">${rows}</table>`;
};

const safeHospital = async (): Promise<Org> => {
    try {
        return await getHospital();
    } catch {
        return {};
    }
};

/* ================================================================
   PRESCRIPTION
================================================================ */

export const prescriptionHtml = async (p: any) => {
    const org = await safeHospital();

    const meds = (p.medicines || [])
        .map((m: any, i: number) => {
            const timing = [
                m.morning && tr("Morning", "صبح"),
                m.afternoon && tr("Afternoon", "دوپہر"),
                m.night && tr("Night", "رات"),
            ]
                .filter(Boolean)
                .join(", ");

            return `<tr>
<td class="c">${i + 1}</td>
<td><b>${dash(m.medicineName)}</b></td>
<td>${dash(m.dosage)}</td>
<td class="c">${dash(m.quantity)}</td>
<td>${dash(m.duration)}</td>
<td>${dash(timing)}</td>
<td>${dash(m.instructions)}</td>
</tr>`;
        })
        .join("");

    const labRows = (p.labTests || [])
        .map(
            (t: any, i: number) =>
                `<tr><td class="c">${i + 1}</td><td>${dash(t.name)}</td></tr>`
        )
        .join("");

    const labBlock =
        labRows || p.labNotes
            ? `<h2>${tr("Lab Tests", "لیب ٹیسٹ")}</h2>
${labRows
                ? `<table class="data">
<tr>
<th class="c" style="width:6%">#</th>
<th>${tr("Test", "ٹیسٹ")}</th>
</tr>
${labRows}
</table>`
                : ""}
${p.labNotes
                ? `<div class="box" style="margin-top:6px">${esc(p.labNotes)}</div>`
                : ""}`
            : "";

    const body = `
<h2>${tr("Patient", "مریض")}</h2>
${kv([
        [tr("Name", "نام"), p.patientName],
        [tr("Patient ID", "مریض کا شناختی نمبر"), p.patientId],
        [tr("Age", "عمر"), p.age],
        [tr("Gender", "جنس"), p.gender],
        [tr("Phone", "فون"), p.phone],
        [tr("Date", "تاریخ"), [p.date, p.time].filter(Boolean).join("  ")],
    ])}

<h2>${tr("Consultation", "طبی معائنہ")}</h2>
${kv([
        [
            tr("Doctor", "ڈاکٹر"),
            p.doctorName
                ? `Dr. ${String(p.doctorName).replace(/^dr\.?\s*/i, "")}`
                : "",
        ],
    ])}

<div class="small" style="margin-top:8px">${tr("Symptoms", "علامات")}</div>
<div class="box">${dash(p.symptoms)}</div>

<div class="small" style="margin-top:8px">${tr("Diagnosis", "تشخیص")}</div>
<div class="box">${dash(p.diagnosis)}</div>

<div class="small" style="margin-top:8px">${tr("Clinical Notes", "طبی نوٹس")}</div>
<div class="box">${p.notes ? esc(p.notes) : tr("No notes", "کوئی نوٹس نہیں")}</div>

<h2>&#8478; ${tr("Prescribed Medicines", "تجویز کردہ ادویات")}</h2>

<table class="data">
<tr>
<th class="c" style="width:4%">#</th>
<th>${tr("Medicine", "دوا")}</th>
<th>${tr("Dosage", "خوراک")}</th>
<th class="c">${tr("Qty", "تعداد")}</th>
<th>${tr("Duration", "دورانیہ")}</th>
<th>${tr("Timing", "وقت")}</th>
<th>${tr("Instructions", "ہدایات")}</th>
</tr>
${meds || `<tr><td colspan="7" class="c">${tr("No medicines", "کوئی دوا موجود نہیں")}</td></tr>`}
</table>

${labBlock}

<div class="sign">
<span>${esc(
        p.doctorName
            ? `Dr. ${String(p.doctorName).replace(/^dr\.?\s*/i, "")}`
            : tr("Doctor", "ڈاکٹر")
    )}</span>
</div>`;

    return page(
        org,
        tr("PRESCRIPTION", "نسخہ"),
        body,
        tr(
            "Computer generated prescription. Follow your doctor's advice.",
            "یہ کمپیوٹر سے تیار کردہ نسخہ ہے۔ اپنے ڈاکٹر کی ہدایات پر عمل کریں۔"
        )
    );
};

/* ================================================================
   PHARMACY BILL
================================================================ */

export const pharmacyBillHtml = async (b: any) => {
    let org: Org = {};

    try {
        org = await getPharmacyInfo();
    } catch { }

    const items = (b.items || [])
        .map((it: any, i: number) => {
            const qty = Number(it.qty) || 0;
            const price = Number(it.price) || 0;

            const extra = [
                it.replaced && it.originalName
                    ? `${tr("Replaced from", "کے بجائے تبدیل کی گئی")}: ${it.originalName}`
                    : "",
                it.dosage
                    ? `${tr("Dosage", "خوراک")}: ${it.dosage}`
                    : "",
                it.instructions
                    ? `${tr("Instructions", "ہدایات")}: ${it.instructions}`
                    : "",
            ]
                .filter(Boolean)
                .map(esc)
                .join("<br/>");

            return `<tr>
<td class="c">${i + 1}</td>
<td><b>${dash(it.selectedName || it.name)}</b>
${extra ? `<div class="small">${extra}</div>` : ""}
</td>
<td class="c">${qty}</td>
<td class="r">${money(price)}</td>
<td class="r">${money(qty * price)}</td>
</tr>`;
        })
        .join("");

    const paid = b.paymentStatus === "Paid";

    const body = `
${kv([
        [tr("Bill No", "بل نمبر"), b.billNumber || b.id],
        [tr("Date", "تاریخ"), fmtTs(b.createdAt)],
        [tr("Patient", "مریض"), b.patientName],
        [tr("Patient ID", "مریض کا شناختی نمبر"), b.patientId],
        [tr("Phone", "فون"), b.phone || b.patientPhone],
        [tr("Doctor", "ڈاکٹر"), b.doctorName],
        [
            tr("Source", "ذریعہ"),
            b.source === "online"
                ? tr("Online Order (Home Delivery)", "آن لائن آرڈر (گھر تک ڈیلیوری)")
                : tr("Pharmacy Counter", "فارمیسی کاؤنٹر"),
        ],
        [tr("Dispensed By", "دوا فراہم کرنے والا"), b.pharmacistName],
    ])}

${b.source === "online" && b.deliveryAddress
            ? `<div class="small" style="margin-top:6px">${tr("Delivery address", "ڈیلیوری کا پتہ")}</div>
<div class="box">${esc(b.deliveryAddress)}</div>`
            : ""
        }

<h2>${tr("Medicines", "ادویات")}</h2>

<table class="data">
<tr>
<th class="c" style="width:5%">#</th>
<th>${tr("Medicine", "دوا")}</th>
<th class="c">${tr("Qty", "تعداد")}</th>
<th class="r">${tr("Unit Price", "فی یونٹ قیمت")}</th>
<th class="r">${tr("Amount", "رقم")}</th>
</tr>

${items || `<tr><td colspan="5" class="c">${tr("No items", "کوئی آئٹم موجود نہیں")}</td></tr>`}

<tr class="tot">
<td colspan="4" class="r">${tr("Total", "کل رقم")}</td>
<td class="r">${money(b.total)}</td>
</tr>
</table>

${b.paymentMethod
            ? `<p style="margin-top:12px">
${tr("Payment", "ادائیگی")}: <b>${b.paymentMethod === "cod"
                ? tr("Cash on Delivery", "ڈیلیوری پر نقد ادائیگی")
                : tr("Online", "آن لائن")
            }</b> &nbsp;
<span class="badge ${paid ? "ok" : "warn"}">${esc(statusText(b.paymentStatus || "Unpaid"))}</span>
</p>`
            : ""
        }`;

    return page(
        org,
        tr("PHARMACY BILL", "فارمیسی بل"),
        body,
        tr(
            "Thank you. Medicines once dispensed are not returnable.",
            "شکریہ۔ ایک بار فراہم کی گئی ادویات واپس نہیں کی جا سکتیں۔"
        )
    );
};

/* ================================================================
   LAB BILL
================================================================ */

export const labBillHtml = async (o: any) => {
    const org = await safeHospital();

    const rows = (o.tests || [])
        .map(
            (t: any, i: number) =>
                `<tr>
<td class="c">${i + 1}</td>
<td>${dash(t.name)}</td>
<td class="r">${money(t.price)}</td>
</tr>`
        )
        .join("");

    const body = `
${kv([
        [tr("Order No", "آرڈر نمبر"), o.orderNo],
        [tr("Date", "تاریخ"), fmtTs(o.createdAt)],
        [tr("Patient", "مریض"), o.patientName],
        [tr("Patient ID", "مریض کا شناختی نمبر"), o.patientId],
        [
            tr("Age / Gender", "عمر / جنس"),
            [o.age, o.gender].filter(Boolean).join(" / "),
        ],
        [
            tr("Referred By", "تجویز کنندہ"),
            o.doctorName ? `Dr. ${o.doctorName}` : tr("Self", "خود"),
        ],
    ])}

<h2>${tr("Tests", "ٹیسٹ")}</h2>

<table class="data">
<tr>
<th class="c" style="width:6%">#</th>
<th>${tr("Test", "ٹیسٹ")}</th>
<th class="r">${tr("Price", "قیمت")}</th>
</tr>

${rows || `<tr><td colspan="3" class="c">${tr("No tests", "کوئی ٹیسٹ موجود نہیں")}</td></tr>`}

<tr class="tot">
<td colspan="2" class="r">${tr("Total", "کل رقم")}</td>
<td class="r">${money(o.total)}</td>
</tr>
</table>

<p style="margin-top:12px">
${tr("Payment", "ادائیگی")}:
<span class="badge ${o.paid ? "ok" : "warn"}">
${o.paid ? tr("Paid", "ادا شدہ") : tr("Unpaid", "غیر ادا شدہ")}
</span>

&nbsp; ${tr("Report", "رپورٹ")}:
<b>${esc(statusText(o.status))}</b>
</p>`;

    return page(
        org,
        tr("LAB BILL", "لیب بل"),
        body,
        tr("Computer generated bill.", "یہ کمپیوٹر سے تیار کردہ بل ہے۔")
    );
};

/* ================================================================
   LAB REPORT
================================================================ */

export const labReportHtml = async (o: any) => {
    const org = await safeHospital();

    const ready =
        o.status === "Report Ready" || o.status === "Delivered";

    const tests = (o.tests || [])
        .map((t: any) => {
            const rows = (t.parameters || [])
                .map((p: any) => {
                    const high = p.flag === "High";
                    const low = p.flag === "Low";

                    const cls = high ? "bad" : low ? "low" : "";

                    const normal =
                        p.low != null || p.high != null
                            ? `${p.low ?? ""} - ${p.high ?? ""}`
                            : "-";

                    return `<tr>
<td>${dash(p.name)}</td>
<td class="${cls}">
${dash(p.value)}${high ? " &#9650;" : low ? " &#9660;" : ""}
</td>
<td>${dash(p.unit)}</td>
<td>${esc(normal)}</td>
</tr>`;
                })
                .join("");

            return `<h2>${esc(t.name)}</h2>
<table class="data">
<tr>
<th>${tr("Parameter", "پیرامیٹر")}</th>
<th>${tr("Result", "نتیجہ")}</th>
<th>${tr("Unit", "یونٹ")}</th>
<th>${tr("Normal Range", "معمول کی حد")}</th>
</tr>
${rows}
</table>`;
        })
        .join("");

    const body = `
${kv([
        [tr("Patient", "مریض"), o.patientName],
        [tr("Patient ID", "مریض کا شناختی نمبر"), o.patientId],
        [
            tr("Age / Gender", "عمر / جنس"),
            [o.age, o.gender].filter(Boolean).join(" / "),
        ],
        [tr("Order No", "آرڈر نمبر"), o.orderNo],
        [
            tr("Referred By", "تجویز کنندہ"),
            o.doctorName ? `Dr. ${o.doctorName}` : tr("Self", "خود"),
        ],
        [
            tr("Reported", "رپورٹ کی تاریخ"),
            ready ? fmtTs(o.readyAt) : tr("Pending", "زیرِ انتظار"),
        ],
    ])}

${tests}

${o.remarks
            ? `<h2>${tr("Remarks", "ریمارکس")}</h2>
<div class="box">${esc(o.remarks)}</div>`
            : ""
        }

<p class="small" style="margin-top:10px">
<span class="bad">&#9650; ${tr("High", "زیادہ")}</span>
&nbsp;
<span class="low">&#9660; ${tr("Low", "کم")}</span>
&nbsp;
${tr(
            "values are outside the normal range.",
            "یہ نتائج معمول کی حد سے باہر ہیں۔"
        )}
</p>

${o.technicianName
            ? `<div class="sign">
<span>${esc(o.technicianName)}<br/>
<span class="small" style="border:0">${tr("Lab Technician", "لیب ٹیکنیشن")}</span>
</span>
</div>`
            : ""
        }`;

    return page(
        org,
        tr("LABORATORY REPORT", "لیبارٹری رپورٹ"),
        body,
        tr(
            "Computer generated report. Please consult your doctor for interpretation.",
            "یہ کمپیوٹر سے تیار کردہ رپورٹ ہے۔ نتائج کی تشریح کے لیے اپنے ڈاکٹر سے مشورہ کریں۔"
        )
    );
};

/* ================================================================
   OPD SLIP
================================================================ */

// Activation code jaan boojh kar PDF me nahi dalta (share hone par ghalat haath me na jaye)
// Walk-in patient ke liye: app se jodne wala code (slip par chhapta hai)

const codeBox = (patientId: any, code: any) => `
<div style="margin-top:16px;border:2px dashed ${BRAND};border-radius:8px;padding:12px;text-align:center;background:#F0FDFA">
  <div class="small">${tr("MOBILE APP ACTIVATION CODE", "موبائل ایپ ایکٹیویشن کوڈ")}</div>
  <div style="font-size:30px;font-weight:800;letter-spacing:8px;color:#047857;margin:4px 0">${esc(code)}</div>
  <div class="small">
    ${tr(
    "When signing up in the app, enter Patient ID",
    "ایپ میں سائن اپ کرتے وقت مریض کا شناختی نمبر"
)}
    <b>${esc(patientId)}</b>
    ${tr("and this code.", "اور یہ کوڈ درج کریں۔")}
    <br/>
    ${tr(
    "This code can only be used once. It expires after linking. Do not share it with anyone.",
    "یہ کوڈ صرف ایک بار استعمال ہو سکتا ہے۔ ریکارڈ لنک ہونے کے بعد ختم ہو جائے گا۔ اسے کسی کے ساتھ شیئر نہ کریں۔"
)}
  </div>
</div>`;

// OPD slip. Activation code tab chhapta hai jab slip me code ho
export const slipHtml = async (d: any) => {
    const org = await safeHospital();

    const body = `
<div style="text-align:center;margin:6px 0 14px">
  <div class="small">${tr("TOKEN", "ٹوکن")}</div>
  <div style="font-size:38px;font-weight:800;color:${BRAND}">${dash(d?.token)}</div>
</div>

${kv([
        [tr("Patient ID", "مریض کا شناختی نمبر"), d?.patientId],
        [tr("Name", "نام"), d?.name],
        [tr("Age", "عمر"), d?.age],
        [tr("Gender", "جنس"), d?.gender],
        [tr("DOB", "تاریخ پیدائش"), d?.DOB],
        [tr("Phone", "فون"), d?.phone],
        [tr("Doctor", "ڈاکٹر"), d?.doctorName],
        [
            tr("Date / Time", "تاریخ / وقت"),
            [d?.date, d?.time].filter(Boolean).join("  "),
        ],
    ])}

${d?.fee
            ? `<p style="margin-top:8px">
${tr("Fee", "فیس")}: <b>${money(d.fee)}</b> &nbsp;
<span class="badge ${d.paymentStatus === "Paid" ? "ok" : "warn"}">
${esc(statusText(d.paymentStatus || ""))}
</span>
</p>`
            : ""
        }

<div class="small" style="margin-top:10px">${tr("Symptoms", "علامات")}</div>
<div class="box">${dash(d?.symptoms)}</div>

${d?.activationCode ? codeBox(d.patientId, d.activationCode) : ""}
`;

    return page(
        org,
        tr("OPD SLIP", "او پی ڈی سلپ"),
        body,
        tr(
            "Please bring this slip when you visit the doctor.",
            "ڈاکٹر کے پاس آتے وقت یہ سلپ ساتھ لائیں۔"
        )
    );
};

/* ================================================================
   NATIVE PDF HELPERS
================================================================ */

const loadNative = () => {
    try {
        const Print = require("expo-print");
        const Sharing = require("expo-sharing");

        let FS: any = null;

        try {
            FS = require("expo-file-system/legacy");
        } catch {
            try {
                FS = require("expo-file-system");
            } catch {
                FS = null;
            }
        }

        return { Print, Sharing, FS };
    } catch (e) {
        console.log("PDF MODULES MISSING:", e);
        return null;
    }
};

const needRebuild = () =>
    Alert.alert(
        tr("PDF Not Available", "پی ڈی ایف دستیاب نہیں"),
        tr(
            "A new dev build of the app is required for PDF export (npx expo run:android or npx expo run:ios).",
            "پی ڈی ایف ایکسپورٹ کرنے کے لیے ایپ کی نئی ڈیولپمنٹ بلڈ درکار ہے (npx expo run:android یا npx expo run:ios)۔"
        )
    );

const isCancel = (e: any) =>
    /cancel|did not complete/i.test(String(e?.message || e));

const fileSafe = (t: string) =>
    (t || "Document")
        .replace(/[^\w\- ]+/g, "")
        .trim()
        .replace(/\s+/g, "_")
        .slice(0, 60) || "Document";

// Creates the PDF and gives it a proper file name
const makePdf = async (n: any, html: string, name: string) => {
    const { uri } = await n.Print.printToFileAsync({ html });

    if (!n.FS?.cacheDirectory) return uri as string;

    const dest = `${n.FS.cacheDirectory}${fileSafe(name)}.pdf`;

    try {
        await n.FS.deleteAsync(dest, { idempotent: true });
        await n.FS.copyAsync({ from: uri, to: dest });
        return dest as string;
    } catch {
        return uri as string;
    }
};

/* ================================================================
   DOWNLOAD PDF
================================================================ */

// Android -> folder you choose
// iOS -> share sheet "Save to Files"

export const downloadPdf = async (html: string, name = "Document") => {
    const n = loadNative();

    if (!n) return needRebuild();

    try {
        // Fallback if file-system module is missing
        if (!n.FS) {
            await n.Print.printAsync({ html });
            return;
        }

        const uri = await makePdf(n, html, name);

        if (Platform.OS === "android" && n.FS.StorageAccessFramework) {
            const SAF = n.FS.StorageAccessFramework;

            const b64 = await n.FS.readAsStringAsync(uri, {
                encoding: n.FS.EncodingType?.Base64 ?? "base64",
            });

            const fileName = `${fileSafe(name)}_${Date.now()}`;

            const save = async (dir: string) => {
                const f = await SAF.createFileAsync(
                    dir,
                    fileName,
                    "application/pdf"
                );

                await n.FS.writeAsStringAsync(f, b64, {
                    encoding: n.FS.EncodingType?.Base64 ?? "base64",
                });
            };

            const done = () =>
                Alert.alert(
                    tr("Saved ✅", "محفوظ ہو گیا ✅"),
                    tr(
                        "The PDF was saved to the folder you selected.",
                        "پی ڈی ایف آپ کے منتخب کردہ فولڈر میں محفوظ ہو گئی ہے۔"
                    )
                );

            const saved = storage.getString("pdfDir");

            if (saved) {
                try {
                    await save(saved);
                    done();
                    return;
                } catch {
                    storage.remove("pdfDir");
                }
            }

            const perm = await SAF.requestDirectoryPermissionsAsync();

            if (!perm.granted) return;

            storage.set("pdfDir", perm.directoryUri);

            await save(perm.directoryUri);
            done();

            return;
        }

        // iOS: the share sheet has "Save to Files"
        if (!(await n.Sharing.isAvailableAsync())) {
            Alert.alert(
                tr("Download", "ڈاؤن لوڈ"),
                tr(
                    "Saving is not available on this device.",
                    "اس ڈیوائس پر محفوظ کرنے کی سہولت دستیاب نہیں ہے۔"
                )
            );
            return;
        }

        await n.Sharing.shareAsync(uri, {
            mimeType: "application/pdf",
            UTI: "com.adobe.pdf",
            dialogTitle: name,
        });
    } catch (e) {
        if (!isCancel(e)) throw e;
    }
};

/* ================================================================
   SHARE PDF
================================================================ */

// WhatsApp, Email, Drive ...

export const sharePdf = async (html: string, title = "Document") => {
    const n = loadNative();

    if (!n) return needRebuild();

    try {
        const uri = await makePdf(n, html, title);

        if (!(await n.Sharing.isAvailableAsync())) {
            Alert.alert(
                tr("Share", "شیئر کریں"),
                tr(
                    "Sharing is not available on this device.",
                    "اس ڈیوائس پر شیئر کرنے کی سہولت دستیاب نہیں ہے۔"
                )
            );
            return;
        }

        await n.Sharing.shareAsync(uri, {
            mimeType: "application/pdf",
            UTI: "com.adobe.pdf",
            dialogTitle: title,
        });
    } catch (e) {
        if (!isCancel(e)) throw e;
    }
};
