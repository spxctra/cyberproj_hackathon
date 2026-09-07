import { NextResponse } from "next/server";

const taxonomy = [
  {
    id: "financial-fraud/upi-collect-request-scam",
    categoryLabel: "Financial fraud",
    subcategoryLabel: "UPI collect-request scam",
  },
  {
    id: "financial-fraud/phishing-induced-payment-loss",
    categoryLabel: "Financial fraud",
    subcategoryLabel: "Phishing-induced payment loss",
  },
  {
    id: "financial-fraud/unauthorised-card-or-account-debit",
    categoryLabel: "Financial fraud",
    subcategoryLabel: "Unauthorised card or account debit",
  },
  {
    id: "financial-fraud/fake-loan-or-credit-app",
    categoryLabel: "Financial fraud",
    subcategoryLabel: "Fake loan or credit-app fraud",
  },
  {
    id: "financial-fraud/unspecified-payment-scam",
    categoryLabel: "Financial fraud",
    subcategoryLabel: "Unspecified payment scam",
  },
] as const;

const supportedIds: string[] = taxonomy.map((item) => item.id);
const supportedLocations = [
  "Delhi",
  "Gurgaon",
  "Bangalore",
  "Kolkata",
  "Pune",
  "Mumbai",
] as const;
const clean = (value: unknown) =>
  typeof value === "string" ? value.trim().slice(0, 4000) : "";
const confidence = (value: unknown): "low" | "medium" | "high" => {
  if (value === "high" || value === "medium" || value === "low") return value;
  if (typeof value === "number" && Number.isFinite(value)) {
    return value >= 0.8 ? "high" : value >= 0.55 ? "medium" : "low";
  }
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "high" || normalized === "medium" || normalized === "low")
      return normalized;
    const numeric = Number(normalized.replace(/%$/, ""));
    if (Number.isFinite(numeric)) {
      const score = numeric > 1 ? numeric / 100 : numeric;
      return score >= 0.8 ? "high" : score >= 0.55 ? "medium" : "low";
    }
  }
  return "medium";
};
const monthNumbers: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

function formatAmount(value: string) {
  const digits = value.replace(/[^\d.]/g, "");
  if (!digits) return "";
  const [whole, decimal] = digits.split(".");
  const formatted = Number(whole || "0").toLocaleString("en-IN");
  return decimal ? `${formatted}.${decimal.slice(0, 2)}` : formatted;
}

function formatDate(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  const numeric = trimmed.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
  if (numeric)
    return `${numeric[1].padStart(2, "0")}/${numeric[2].padStart(2, "0")}/${numeric[3]}`;
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const words = trimmed.match(
    /(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:[\s,]+(\d{4}))?/i,
  );
  if (!words) return trimmed;
  const month = monthNumbers[words[2].toLowerCase()];
  return `${words[1].padStart(2, "0")}/${month}/${words[3] || "2026"}`;
}

function formatTime(value: string) {
  const match = value.trim().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (!match) return value.trim();
  let hour = Number(match[1]);
  const minute = match[2] ?? "00";
  const meridiem = match[3].toLowerCase();
  if (meridiem === "pm" && hour !== 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  return `${String(hour).padStart(2, "0")}:${minute}`;
}

function canonicalLocation(value: string) {
  const match = supportedLocations.find(
    (location) => location.toLowerCase() === value.trim().toLowerCase(),
  );
  return match ?? "";
}

function normalizeTaxonomyId(value: unknown) {
  const raw = clean(value);
  if (!raw) return "";
  const exact = taxonomy.find((item) => item.id === raw);
  if (exact) return exact.id;
  const normalized = raw.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const labelMatch = taxonomy.find(
    (item) =>
      item.subcategoryLabel.toLowerCase().replace(/[^a-z0-9]+/g, "_") ===
      normalized,
  );
  if (labelMatch) return labelMatch.id;

  // Models occasionally abbreviate a taxonomy leaf. These aliases only
  // normalize the model's declared label; they never inspect the narrative.
  if (
    normalized.includes("upi") &&
    (normalized.includes("collect") || normalized.includes("qr") || normalized.includes("pin"))
  )
    return taxonomy[0].id;
  if (
    normalized.includes("phish") ||
    normalized.includes("fake_link") ||
    normalized.includes("fraudulent_link")
  )
    return taxonomy[1].id;
  if (
    (normalized.includes("unauthor") || normalized.includes("unknown")) &&
    (normalized.includes("debit") || normalized.includes("card") || normalized.includes("account"))
  )
    return taxonomy[2].id;
  if (
    normalized.includes("loan") ||
    normalized.includes("credit_app") ||
    normalized.includes("creditapp")
  )
    return taxonomy[3].id;
  if (normalized.includes("payment") || normalized.includes("scam"))
    return taxonomy[4].id;
  return "";
}

function fallbackPreview(
  incident: (typeof taxonomy)[number],
  fields: Record<string, unknown>,
) {
  const details = [
    clean(fields.transactionDate) && `on ${clean(fields.transactionDate)}`,
    clean(fields.transactionTime) && `at ${clean(fields.transactionTime)}`,
    clean(fields.amount) && `involving Rs ${clean(fields.amount)}`,
    clean(fields.paymentProvider) && `through ${clean(fields.paymentProvider)}`,
    clean(fields.transactionReference) &&
      `with reference ${clean(fields.transactionReference)}`,
    clean(fields.victimLocation) &&
      `while I was in ${clean(fields.victimLocation)}`,
  ]
    .filter(Boolean)
    .join(", ");
  return `I wish to report a suspected ${incident.subcategoryLabel.toLowerCase()}. I request that this incident be recorded and reviewed${details ? ` ${details}` : ""}. I have provided the details currently available to me and will provide any further supporting information when available.`;
}

async function askModel(
  messages: { role: "system" | "user"; content: string }[],
  isUsable: (data: Record<string, unknown>) => boolean = () => true,
) {
  const apiKey = process.env.SUBROUTER_API_KEY ?? process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  const baseUrl = (
    process.env.SUBROUTER_BASE_URL ?? "https://api.43-161-200-52.sslip.io"
  ).replace(/\/$/, "");
  const models = [
    ...new Set([process.env.OPENAI_MODEL ?? "gpt-5.6-luna", "gpt-5.6-terra"]),
  ];
  const call = async (model: string) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    const response = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0,
        max_tokens: 420,
        response_format: { type: "json_object" },
      }),
      signal: controller.signal,
    }).catch(() => null);
    clearTimeout(timeout);
    if (!response?.ok) throw new Error(`Model ${model} returned an error`);
    const data = await response.json().catch(() => ({}));
    const content = data.choices?.[0]?.message?.content;
    const parsed = JSON.parse(
      typeof content === "string"
        ? content.replace(/^```json\s*|\s*```$/g, "")
        : "{}",
    ) as Record<string, unknown>;
    if (!isUsable(parsed)) throw new Error(`Model ${model} returned unusable data`);
    return { data: parsed, model };
  };
  // Keep the fallback sequential. Some Subrouter deployments rate-limit two
  // simultaneous requests for the same key; a fast 503 from Luna then cleanly
  // falls through to Terra without making both requests fail together.
  for (const model of models) {
    try {
      return await call(model);
    } catch {
      // Try the next configured model when this one is unavailable, times out,
      // or returns malformed/unusable JSON.
    }
  }
  return null;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const action = body.action === "preview" ? "preview" : "triage";
  const text = clean(body.text);

  if (action === "preview") {
    const fields =
      body.fields && typeof body.fields === "object"
        ? (body.fields as Record<string, unknown>)
        : {};
    const incident =
      taxonomy.find((item) => item.id === fields.taxonomyId) ?? taxonomy[1];
    const response = await askModel([
      {
        role: "system",
        content:
          "Write a concise, plain-language, first-person summary for a citizen to review before submitting a cybercrime complaint. Return JSON only: {complaintPreview}. LANGUAGE IS A HARD REQUIREMENT: complaintPreview MUST use the primary language used in the supplied narrative. If the narrative is Hindi, Bengali, Marathi, Tamil, Telugu, Kannada, or Gujarati, write the whole prose in that language, not English; only factual proper names and values may remain unchanged. If it is mixed, use its dominant language. Preserve factual values exactly and do not translate or alter amounts, dates, times, institutions, transaction numbers, or locations. Use ONLY supplied structured facts. Do not repeat raw wording mechanically. Do not invent a date, amount, institution, transaction number, location, accusation, legal conclusion, or outcome. Mention absent details only when necessary as 'I will provide it when available' or the natural equivalent in the selected language. No advice, no recovery guarantee, no headings, 70-130 words.",
      },
      {
        role: "user",
        content: JSON.stringify({
          category: incident.categoryLabel,
          incidentType: incident.subcategoryLabel,
          narrative: clean(fields.narrative),
          amount: clean(fields.amount),
          transactionDate: clean(fields.transactionDate),
          transactionTime: clean(fields.transactionTime),
          transactionReference: clean(fields.transactionReference),
          paymentProvider: clean(fields.paymentProvider),
          victimLocation: clean(fields.victimLocation),
        }),
      },
    ], (data) => Boolean(clean(data.complaintPreview)));
    const complaintPreview = clean(response?.data?.complaintPreview);
    if (complaintPreview)
      return NextResponse.json({
        mode: "live-ai",
        model: response?.model,
        complaintPreview,
      });
    return NextResponse.json({
      mode: "deterministic-fallback",
      complaintPreview: fallbackPreview(incident, fields),
    });
  }

  if (!text)
    return NextResponse.json(
      { error: "A description is required." },
      { status: 400 },
    );
  const response = await askModel([
    {
      role: "system",
    content: `You are a bounded financial-fraud intake assistant. Return JSON only with: taxonomyId, confidence (low|medium|high), classificationReason, evidenceSignals (array of up to 3 short phrases grounded in the text), amount, transactionDate, transactionTime, transactionReference, paymentProvider, victimLocation. Select exactly one taxonomyId: ${JSON.stringify(taxonomy)}. Classification rules are strict: use UPI collect-request scam whenever UPI, QR, collect request, UPI PIN, or payment app is explicitly mentioned; use phishing-induced payment loss whenever phishing, a fraudulent link, a fake website, email, or SMS led to the loss; use unauthorised card or account debit for an unknown debit, card charge, account transfer, or unauthorised transaction; use fake loan or credit-app fraud only for loan/app coercion; use unspecified payment scam ONLY when no other mechanism is stated. Never select unspecified payment scam when one of those mechanisms appears. classificationReason and every evidenceSignals item MUST be in plain English, even when the user writes in another language. Translate signal meaning into concise English instead of quoting non-English text. Extract only facts explicitly stated. Return amount using ASCII numerals with Indian digit grouping, date in English as DD/MM/YYYY (infer the demo year 2026 when the user gives only day and month), and time in 24-hour HH:MM. For victimLocation, return exactly one matching English value from ${JSON.stringify(supportedLocations)} only if that city is explicitly mentioned in the user text; otherwise return an empty string. Use empty strings for absent facts. classificationReason must explain the classification without legal conclusions. Never invent details.`,
    },
    { role: "user", content: text },
  ], (data) =>
    Boolean(
      normalizeTaxonomyId(
        data.taxonomyId ??
          data.categoryId ??
          data.incidentType ??
          data.subcategory,
      ),
    ),
  );
  const result = response?.data;
  const taxonomyId = normalizeTaxonomyId(
    result?.taxonomyId ??
      result?.categoryId ??
      result?.incidentType ??
      result?.subcategory,
  );
  if (!supportedIds.includes(taxonomyId))
    return NextResponse.json(
      {
        error:
          "AI triage is temporarily unavailable. Please try again in a moment; no category was guessed.",
        retryable: true,
      },
      { status: 503 },
    );
  return NextResponse.json({
    mode: "live-ai",
    model: response?.model,
    taxonomyId,
    confidence: confidence(result?.confidence),
    classificationReason:
      clean(result?.classificationReason) ||
      "The model matched the details in your description to this incident type.",
    evidenceSignals: Array.isArray(result?.evidenceSignals)
      ? result.evidenceSignals.map(clean).filter(Boolean).slice(0, 3)
      : [],
    amount: formatAmount(clean(result?.amount)),
    transactionDate: formatDate(clean(result?.transactionDate)),
    transactionTime: formatTime(clean(result?.transactionTime)),
    transactionReference: clean(result?.transactionReference),
    paymentProvider: clean(result?.paymentProvider),
    victimLocation: canonicalLocation(clean(result?.victimLocation)),
  });
}
