export const normalizeDigits = (v: string): string => (v || "").replace(/\D/g, "");

// DD-MM-YYYY (din <= 31, mahina <= 12)
export const formatDOBInput = (text: string): string => {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  let d = digits.slice(0, 2);
  let m = digits.slice(2, 4);
  const y = digits.slice(4, 8);
  if (d.length === 2 && Number(d) > 31) d = "31";
  if (d === "00") d = "01";
  if (m.length === 2 && Number(m) > 12) m = "12";
  if (m === "00") m = "01";
  let out = d;
  if (digits.length > 2) out += "-" + m;
  if (digits.length > 4) out += "-" + y;
  return out;
};

export const isValidDOB = (dob: string): boolean => {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec((dob || "").trim());
  if (!m) return false;
  const day = +m[1], month = +m[2], year = +m[3];
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day &&
    year >= 1900 &&
    date <= new Date()
  );
};

// 03XX-XXXXXXX
export const formatPhoneInput = (text: string): string => {
  const d = text.replace(/\D/g, "").slice(0, 11);
  return d.length > 4 ? `${d.slice(0, 4)}-${d.slice(4)}` : d;
};
export const isValidPhone = (v: string): boolean => /^03\d{9}$/.test(normalizeDigits(v));

// 12345-1234567-1
export const formatCnicInput = (text: string): string => {
  const d = text.replace(/\D/g, "").slice(0, 13);
  if (d.length > 12) return `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`;
  if (d.length > 5) return `${d.slice(0, 5)}-${d.slice(5)}`;
  return d;
};

export const formatAgeInput = (text: string): string => {
  const d = text.replace(/\D/g, "").slice(0, 3);
  return d && Number(d) > 120 ? "120" : d;
};

export const formatCodeInput = (text: string, len = 6): string =>
  text.replace(/\D/g, "").slice(0, len);

// P-000012
export const formatPatientIdInput = (text: string): string => {
  const d = text.replace(/\D/g, "").slice(0, 6);
  if (d) return `P-${d}`;
  return text.toUpperCase().startsWith("P") ? "P" : "";
};

export const formatTidInput = (text: string): string =>
  text.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 20);

export const formatIbanInput = (text: string): string =>
  text.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 24);

// qty, stock, fee
export const formatAmountInput = (text: string, max = 7): string =>
  text.replace(/\D/g, "").slice(0, max);

// price (2 decimal tak)
export const formatDecimalInput = (text: string, maxInt = 7): string => {
  const clean = text.replace(/[^0-9.]/g, "");
  const [int = "", ...rest] = clean.split(".");
  const head = int.slice(0, maxInt);
  return rest.length ? `${head}.${rest.join("").slice(0, 2)}` : head;
};

export const formatNameInput = (text: string, max = 50): string =>
  text.replace(/[0-9]/g, "").replace(/\s{2,}/g, " ").slice(0, max);

// Admin staff form ke liye
export const formatStaffField = (key: string, value: string): string => {
  switch (key) {
    case "phone": return formatPhoneInput(value);
    case "cnic": return formatCnicInput(value);
    case "fee": return formatAmountInput(value, 6);
    case "name": return formatNameInput(value);
    default: return value;
  }
};

export const staffMaxLength = (key: string, multiline?: boolean): number => {
  switch (key) {
    case "phone": return 12;
    case "cnic": return 15;
    case "fee": return 6;
    case "name": return 50;
    case "licenseNo": return 20;
    default: return multiline ? 200 : 60;
  }
};