export interface ProfitImportJobEntry {
  userEmail: string;
  windsorEmail: string;
  amountUSD: number;
  profitDate: string; // ISO string
  note?: string;
}

export interface ProfitImportJobPayload {
  entries: ProfitImportJobEntry[];
  requestedBy: string;
  requestedAt: string;
}

export interface BonusDistributeJobPayload {
  profitEntryIds: string[];
  requestedAt: string;
}
