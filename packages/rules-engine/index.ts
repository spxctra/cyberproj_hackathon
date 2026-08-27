export type Urgency = "time-critical" | "high-priority" | "standard";

export type TaxonomyNode = {
  id: string;
  label: string;
  urgency: Urgency;
  requiredFields: string[];
};

export type RoutingResult = { cell: string; nodalOfficer: string; email: string; reason: string };

const taxonomy: TaxonomyNode[] = [
  { id: "financial-fraud/upi-payment-scam", label: "Financial fraud / UPI / payment scam", urgency: "time-critical", requiredFields: ["amount", "transactionDate", "transactionTime", "transactionReference", "paymentProvider", "victimLocation"] },
  { id: "financial-fraud/card-account-debit", label: "Financial fraud / card / account debit", urgency: "time-critical", requiredFields: ["amount", "transactionDate", "transactionReference", "paymentProvider", "victimLocation"] },
  { id: "financial-fraud/phishing-leading-to-loss", label: "Financial fraud / phishing leading to loss", urgency: "time-critical", requiredFields: ["amount", "transactionDate", "transactionReference", "paymentProvider", "victimLocation"] },
  { id: "harassment-stalking/repeated-threatening-messages", label: "Harassment or stalking / repeated messages", urgency: "high-priority", requiredFields: ["incidentDate", "victimLocation", "evidence"] },
];

export function getTaxonomyNode(id: string): TaxonomyNode | undefined {
  return taxonomy.find((node) => node.id === id);
}

export function requiredFieldsFor(id: string): string[] {
  return [...(getTaxonomyNode(id)?.requiredFields ?? [])];
}

export function validateTaxonomySuggestion(id: string): { accepted: boolean; reasonCode: string } {
  return getTaxonomyNode(id) ? { accepted: true, reasonCode: "TAXONOMY_ID_ALLOWED" } : { accepted: false, reasonCode: "TAXONOMY_ID_UNKNOWN" };
}

export function completeness(id: string, fields: Record<string, unknown>) {
  const required = requiredFieldsFor(id);
  const missing = required.filter((field) => fields[field] === undefined || fields[field] === null || fields[field] === "");
  return { complete: missing.length === 0, missing, reasonCode: missing.length ? "REQUIRED_FIELDS_MISSING" : "REQUIRED_FIELDS_CONFIRMED" };
}

export function routeLocation(location: string, directory: Record<string, RoutingResult>, fallback: RoutingResult): RoutingResult {
  return directory[location] ?? fallback;
}

export function isEscalationEligible(currentState: string, elapsedHours: number, escalationAfterHours = 48): boolean {
  return currentState !== "closed-with-update" && elapsedHours >= escalationAfterHours;
}

export function canTransition(from: string, to: string): boolean {
  return [["acknowledged", "under-review"], ["under-review", "assigned-to-jurisdiction"], ["assigned-to-jurisdiction", "action-update"], ["action-update", "closed-with-update"]].some(([source, target]) => source === from && target === to);
}
