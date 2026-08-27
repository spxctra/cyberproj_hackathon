import { canTransition, completeness, isEscalationEligible, validateTaxonomySuggestion } from "./index";

describe("rules engine", () => {
  it("accepts only closed taxonomy IDs", () => {
    expect(validateTaxonomySuggestion("financial-fraud/upi-payment-scam").accepted).toBe(true);
    expect(validateTaxonomySuggestion("made-up/crime").accepted).toBe(false);
  });
  it("reports deterministic missing fields", () => {
    expect(completeness("financial-fraud/upi-payment-scam", { amount: "8450" }).missing).toContain("transactionReference");
  });
  it("enforces state transitions and SLA boundary", () => {
    expect(canTransition("acknowledged", "under-review")).toBe(true);
    expect(canTransition("acknowledged", "closed-with-update")).toBe(false);
    expect(isEscalationEligible("assigned-to-jurisdiction", 48)).toBe(true);
    expect(isEscalationEligible("closed-with-update", 96)).toBe(false);
  });
});
