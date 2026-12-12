import type { BankProfile } from "@/types";

export type BankProfileTemplate = Omit<BankProfile, "id" | "createdAt">;

export const BUILT_IN_PROFILES: BankProfileTemplate[] = [
  {
    name: "CommBank",
    dateColumn: "col0",
    descriptionColumn: "col2",
    amountColumn: "col1",
    debitColumn: null,
    creditColumn: null,
    dateFormat: "DD/MM/YYYY",
    skipRows: 0,
    delimiter: ",",
    negativeIsDebit: true,
    extraMappings: JSON.stringify({
      filenamePatterns: ["CSVData*.csv"],
      hasHeader: false,
      positionalColumns: {
        date: 0,
        amount: 1,
        description: 2,
      },
    }),
    isSystem: true,
  },
  {
    name: "Monzo",
    dateColumn: "Date",
    descriptionColumn: "Name",
    amountColumn: "Amount",
    debitColumn: null,
    creditColumn: null,
    dateFormat: "DD/MM/YYYY",
    skipRows: 0,
    delimiter: ",",
    negativeIsDebit: true,
    extraMappings: null,
    isSystem: true,
  },
  {
    name: "Wise",
    dateColumn: "Created on",
    descriptionColumn: "Target name",
    amountColumn: "Source amount (after fees)",
    debitColumn: null,
    creditColumn: null,
    dateFormat: "YYYY-MM-DD HH:mm",
    skipRows: 0,
    delimiter: ",",
    negativeIsDebit: true,
    extraMappings: JSON.stringify({
      filenamePatterns: ["transaction-history*.csv"],
      directionColumn: "Direction",
      outValues: ["OUT"],
      inValues: ["IN"],
      descriptionInColumn: "Source name",
      descriptionOutColumn: "Target name",
      descriptionFallbackColumns: ["Reference", "Source name", "Target name"],
      skipDirections: ["NEUTRAL"],
      skipTransactionIdColumn: "ID",
      skipTransactionIdPrefixes: ["BALANCE_TRANSACTION"],
      sourceAmountColumn: "Source amount (after fees)",
      sourceCurrencyColumn: "Source currency",
      targetAmountColumn: "Target amount (after fees)",
      targetCurrencyColumn: "Target currency",
      sourceTimeZone: "UTC",
      targetTimeZone: "Australia/Sydney",
    }),
    isSystem: true,
  },
  {
    name: "Amex",
    dateColumn: "Date",
    descriptionColumn: "Description",
    amountColumn: "Amount",
    debitColumn: null,
    creditColumn: null,
    dateFormat: "DD/MM/YYYY",
    skipRows: 0,
    delimiter: ",",
    negativeIsDebit: false,
    extraMappings: JSON.stringify({
      filenamePatterns: ["activity*.csv"],
      descriptionCreditSubstrings: ["ONLINE PAYMENT RECEIVED"],
    }),
    isSystem: true,
  },
  {
    name: "ING",
    dateColumn: "Date",
    descriptionColumn: "Description",
    amountColumn: null,
    debitColumn: "Debit",
    creditColumn: "Credit",
    dateFormat: "DD/MM/YYYY",
    skipRows: 0,
    delimiter: ",",
    negativeIsDebit: true,
    extraMappings: null,
    isSystem: true,
  },
  {
    name: "Coles",
    dateColumn: "Date",
    descriptionColumn: "Transaction Details",
    amountColumn: "Amount",
    debitColumn: null,
    creditColumn: null,
    dateFormat: "DD MMM YY",
    skipRows: 0,
    delimiter: ",",
    negativeIsDebit: true,
    extraMappings: JSON.stringify({
      filenamePatterns: ["Transactions.csv", "Transactions (*).csv"],
      merchantColumn: "Merchant Name",
      accountReferenceColumn: "Account Number",
      pendingFlagColumn: "Processed On",
      pendingWhenEmpty: true,
    }),
    isSystem: true,
  },
  {
    name: "Kiwi Bank",
    dateColumn: "Effective Date",
    descriptionColumn: "Description",
    amountColumn: "Amount",
    debitColumn: null,
    creditColumn: null,
    dateFormat: "YYYY-MM-DD",
    skipRows: 0,
    delimiter: ",",
    negativeIsDebit: true,
    extraMappings: null,
    isSystem: true,
  },
];

// Column aliases used for auto-detection
export const COLUMN_ALIASES: Record<string, string[]> = {
  date: ["date", "transaction date", "trans date", "posted date"],
  description: [
    "description",
    "name",
    "merchant",
    "payee",
    "memo",
    "details",
    "narrative",
  ],
  amount: ["amount", "value", "transaction amount"],
  debit: ["debit", "withdrawal", "debit amount", "money out"],
  credit: ["credit", "deposit", "credit amount", "money in"],
};

type ProfileWithExtraMappings = Pick<
  BankProfileTemplate,
  "extraMappings" | "name"
>;

function parseExtraMappings(
  profile: ProfileWithExtraMappings,
): Record<string, unknown> | null {
  if (!profile.extraMappings) return null;
  try {
    const parsed = JSON.parse(profile.extraMappings);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch {
    return null;
  }
}

export function bankProfileFilenamePatterns(
  profile: ProfileWithExtraMappings,
): string[] {
  const mappings = parseExtraMappings(profile);
  const patterns = mappings?.filenamePatterns;
  if (!Array.isArray(patterns)) return [];

  return patterns
    .filter((pattern): pattern is string => typeof pattern === "string")
    .map((pattern) => pattern.trim())
    .filter(Boolean);
}

function filenameBasename(filename: string): string {
  const normalised = filename.replace(/\\/g, "/");
  return normalised.split("/").pop() ?? filename;
}

function wildcardToRegExp(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  const wildcarded = escaped.replace(/\*/g, ".*").replace(/\?/g, ".");
  return new RegExp(`^${wildcarded}$`, "i");
}

export function filenameMatchesWildcard(
  filename: string,
  pattern: string,
): boolean {
  return wildcardToRegExp(pattern.trim()).test(filenameBasename(filename));
}

export function bankProfileMatchesFilename(
  profile: ProfileWithExtraMappings,
  filename: string,
): boolean {
  return bankProfileFilenamePatterns(profile).some((pattern) =>
    filenameMatchesWildcard(filename, pattern),
  );
}

export function commBankHeaderColumns(headers: string[]) {
  const find = (name: string) =>
    headers.find((header) => header.toLowerCase() === name);
  const dateColumn = find("transaction date");
  const descriptionColumn = find("description");
  const amountColumn = find("amount");

  if (dateColumn && descriptionColumn && amountColumn && find("balance")) {
    return { dateColumn, descriptionColumn, amountColumn };
  }
  return null;
}

export function detectBankProfile(
  headers: string[],
  filename?: string,
): BankProfileTemplate | null {
  if (filename) {
    const filenameMatch = BUILT_IN_PROFILES.find((profile) =>
      bankProfileMatchesFilename(profile, filename),
    );
    if (filenameMatch) return filenameMatch;
  }

  const lowerHeaders = headers.map((h) => h.toLowerCase().trim());

  for (const profile of BUILT_IN_PROFILES) {
    if (profile.name === "CommBank" && commBankHeaderColumns(lowerHeaders)) {
      return profile;
    }
    const dateMatch = lowerHeaders.includes(profile.dateColumn.toLowerCase());
    const descMatch = lowerHeaders.includes(
      profile.descriptionColumn.toLowerCase(),
    );
    const amountMatch = profile.amountColumn
      ? lowerHeaders.includes(profile.amountColumn.toLowerCase())
      : Boolean(
          profile.debitColumn &&
            profile.creditColumn &&
            lowerHeaders.includes(profile.debitColumn.toLowerCase()) &&
            lowerHeaders.includes(profile.creditColumn.toLowerCase()),
        );
    if (dateMatch && descMatch && amountMatch) {
      return profile;
    }
  }

  return null;
}

export function parseDateToISO(dateStr: string, format: string): string | null {
  try {
    if (format === "YYYY-MM-DD HH:mm") {
      const match = dateStr
        .trim()
        .match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/);
      if (!match) return null;
      const year = Number.parseInt(match[1], 10);
      const month = Number.parseInt(match[2], 10);
      const day = Number.parseInt(match[3], 10);
      if (
        Number.isNaN(year) ||
        Number.isNaN(month) ||
        Number.isNaN(day) ||
        month < 1 ||
        month > 12 ||
        day < 1 ||
        day > 31
      ) {
        return null;
      }
      return `${match[1]}-${match[2]}-${match[3]}`;
    }

    if (format === "DD MMM YY" || format === "DD MMM YYYY") {
      const match = dateStr
        .trim()
        .match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{2}|\d{4})$/);
      if (!match) return null;

      const day = parseInt(match[1], 10);
      const monthToken = match[2].toLowerCase().replace(/\./g, "");
      const yearRaw = match[3];

      const monthMap: Record<string, number> = {
        jan: 1,
        january: 1,
        feb: 2,
        february: 2,
        mar: 3,
        march: 3,
        apr: 4,
        april: 4,
        may: 5,
        jun: 6,
        june: 6,
        jul: 7,
        july: 7,
        aug: 8,
        august: 8,
        sep: 9,
        sept: 9,
        september: 9,
        oct: 10,
        october: 10,
        nov: 11,
        november: 11,
        dec: 12,
        december: 12,
      };

      const month = monthMap[monthToken];
      if (!month) return null;

      let year: number;
      if (yearRaw.length === 2) {
        const yy = parseInt(yearRaw, 10);
        // 00–69 -> 2000–2069, 70–99 -> 1970–1999
        year = yy <= 69 ? 2000 + yy : 1900 + yy;
      } else {
        year = parseInt(yearRaw, 10);
      }

      if (
        Number.isNaN(year) ||
        day < 1 ||
        day > 31 ||
        month < 1 ||
        month > 12
      ) {
        return null;
      }

      return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(
        day,
      ).padStart(2, "0")}`;
    }

    const parts = dateStr.trim().split(/[/\-.]/);
    if (parts.length !== 3) return null;

    let year: string, month: string, day: string;

    if (format === "DD/MM/YYYY") {
      [day, month, year] = parts;
    } else if (format === "YYYY-MM-DD") {
      [year, month, day] = parts;
    } else if (format === "MM/DD/YYYY") {
      [month, day, year] = parts;
    } else {
      return null;
    }

    // Validate
    const y = parseInt(year, 10);
    const m = parseInt(month, 10);
    const d = parseInt(day, 10);
    if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d)) return null;
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;

    return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  } catch {
    return null;
  }
}
