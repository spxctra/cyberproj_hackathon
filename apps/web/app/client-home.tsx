"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clipboard,
  FileText,
  HelpCircle,
  Info,
  LockKeyhole,
  MessageCircleQuestion,
  Mic,
  MicOff,
  Paperclip,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import styles from "./page.module.css";

type Screen =
  | "start"
  | "identity"
  | "describe"
  | "details"
  | "review"
  | "receipt"
  | "track";
type Draft = {
  taxonomyId: string;
  categoryLabel: string;
  subcategoryLabel: string;
  urgency: string;
  narrative: string;
  confidence: string;
  classificationReason: string;
  evidenceSignals: string[];
  amount: string;
  transactionDate: string;
  transactionTime: string;
  transactionReference: string;
  paymentProvider: string;
  victimLocation: string;
  complaintPreview: string;
  mode: string;
  model: string;
  evidenceSelected: boolean;
  identityLinked: boolean;
  identityName: string;
  identityAadhaar: string;
  identityPan: string;
};

type DictationAlternative = { transcript: string };
type DictationResult = ArrayLike<DictationAlternative> & { isFinal?: boolean };
type DictationEvent = { results: ArrayLike<DictationResult>; resultIndex?: number };
type DictationRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: (event: DictationEvent) => void;
  onend: () => void;
  onerror: () => void;
};
type DictationConstructor = new () => DictationRecognition;

const stages: Screen[] = ["describe", "details", "review", "receipt"];
const taxonomy = [
  {
    id: "financial-fraud/upi-collect-request-scam",
    categoryLabel: "Financial fraud",
    subcategoryLabel: "UPI collect-request scam",
    urgency: "Time-critical",
    required: [
      "amount",
      "transactionDate",
      "transactionTime",
      "transactionReference",
      "paymentProvider",
      "victimLocation",
    ],
  },
  {
    id: "financial-fraud/phishing-induced-payment-loss",
    categoryLabel: "Financial fraud",
    subcategoryLabel: "Phishing-induced payment loss",
    urgency: "Time-critical",
    required: [
      "amount",
      "transactionDate",
      "transactionReference",
      "paymentProvider",
      "victimLocation",
    ],
  },
  {
    id: "financial-fraud/unauthorised-card-or-account-debit",
    categoryLabel: "Financial fraud",
    subcategoryLabel: "Unauthorised card or account debit",
    urgency: "Time-critical",
    required: [
      "amount",
      "transactionDate",
      "transactionReference",
      "paymentProvider",
      "victimLocation",
    ],
  },
  {
    id: "financial-fraud/fake-loan-or-credit-app",
    categoryLabel: "Financial fraud",
    subcategoryLabel: "Fake loan or credit-app fraud",
    urgency: "Time-critical",
    required: [
      "amount",
      "transactionDate",
      "paymentProvider",
      "victimLocation",
    ],
  },
  {
    id: "financial-fraud/unspecified-payment-scam",
    categoryLabel: "Financial fraud",
    subcategoryLabel: "Unspecified payment scam",
    urgency: "Time-critical",
    required: ["amount", "transactionDate", "victimLocation"],
  },
] as const;
const fieldNames: Record<string, string> = {
  amount: "amount",
  transactionDate: "date",
  transactionTime: "time",
  transactionReference: "reference number",
  paymentProvider: "bank or payment app",
  victimLocation: "your location",
};
const blank = (): Draft => ({
  taxonomyId: "",
  categoryLabel: "",
  subcategoryLabel: "",
  urgency: "",
  narrative: "",
  confidence: "",
  classificationReason: "",
  evidenceSignals: [],
  amount: "",
  transactionDate: "",
  transactionTime: "",
  transactionReference: "",
  paymentProvider: "",
  victimLocation: "",
  complaintPreview: "",
  mode: "",
  model: "",
  evidenceSelected: false,
  identityLinked: false,
  identityName: "",
  identityAadhaar: "",
  identityPan: "",
});

export default function Home() {
  const [screen, setScreen] = useState<Screen>("start");
  const [narrative, setNarrative] = useState("");
  const [draft, setDraft] = useState<Draft>(blank());
  const [showHelp, setShowHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [triageError, setTriageError] = useState("");
  const [identityConsent, setIdentityConsent] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [readingEvidence, setReadingEvidence] = useState(false);
  const [evidenceJustApplied, setEvidenceJustApplied] = useState(false);
  const [supportingEvidence, setSupportingEvidence] = useState<string[]>([]);
  const [dictating, setDictating] = useState(false);
  const [inputLanguage, setInputLanguage] = useState("en-IN");
  const recognitionRef = useRef<DictationRecognition | null>(null);
  const dictationBaseRef = useRef("");
  const [hasCase, setHasCase] = useState(false);
  const [caseReference, setCaseReference] = useState("");
  const [trackError, setTrackError] = useState("");
  const rules = taxonomy.find((item) => item.id === draft.taxonomyId);
  const missing = rules ? rules.required.filter((key) => !draft[key]) : [];
  const currentIndex = stages.indexOf(screen);
  const isJourney = currentIndex >= 0;
  const reset = () => {
    setNarrative("");
    setDraft(blank());
    setAcknowledged(false);
    setSupportingEvidence([]);
    setTriageError("");
    setTrackError("");
    setScreen("start");
  };
  const update = (key: keyof Draft, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const analyse = async () => {
    setLoading(true);
    setTriageError("");
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "triage", text: narrative }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          result.error || "AI triage is temporarily unavailable.",
        );
      const node = taxonomy.find((item) => item.id === result.taxonomyId);
      if (!node || result.mode !== "live-ai")
        throw new Error("AI triage did not return a usable classification.");
      setDraft({
        ...blank(),
        taxonomyId: node.id,
        categoryLabel: node.categoryLabel,
        subcategoryLabel: node.subcategoryLabel,
        urgency: node.urgency,
        narrative,
        confidence: result.confidence || "medium",
        classificationReason:
          result.classificationReason ||
          "The model matched the details in your description.",
        evidenceSignals: Array.isArray(result.evidenceSignals)
          ? result.evidenceSignals
          : [],
        amount: result.amount || "",
        transactionDate: result.transactionDate || "",
        transactionTime: result.transactionTime || "",
        transactionReference: result.transactionReference || "",
        paymentProvider: result.paymentProvider || "",
        victimLocation: result.victimLocation || "",
        identityLinked: draft.identityLinked,
        identityName: draft.identityName,
        identityAadhaar: draft.identityAadhaar,
        identityPan: draft.identityPan,
        mode: "live-ai",
        model: result.model || "",
      });
      setScreen("details");
    } catch (error) {
      setTriageError(
        error instanceof Error
          ? error.message
          : "AI triage is temporarily unavailable. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };
  const toggleDictation = () => {
    if (typeof window === "undefined") return;
    const speechWindow = window as typeof window & {
      SpeechRecognition?: DictationConstructor;
      webkitSpeechRecognition?: DictationConstructor;
    };
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setTriageError(
        "Dictation is not supported in this browser. You can type the description instead.",
      );
      return;
    }
    if (dictating) {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setDictating(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    dictationBaseRef.current = narrative.trim();
    recognition.lang = inputLanguage;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || "")
        .join(" ");
      const base = dictationBaseRef.current;
      setNarrative(`${base}${base && transcript ? " " : ""}${transcript}`.trim());
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setDictating(false);
    };
    recognition.onerror = () => {
      setDictating(false);
      setTriageError(
        "We could not hear that. Please try again or type the description.",
      );
    };
    recognition.start();
    setDictating(true);
  };
  const generate = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview", fields: draft }),
      });
      const result = await response.json();
      if (!response.ok || !result.complaintPreview) throw new Error();
      setDraft((current) => ({
        ...current,
        complaintPreview: result.complaintPreview,
        mode: result.mode,
        model: result.model || current.model,
      }));
    } catch {
      setDraft((current) => ({
        ...current,
        mode: "deterministic-fallback",
        complaintPreview: `I wish to report a suspected ${current.subcategoryLabel.toLowerCase()}. I request that the reviewed facts be recorded and examined.`,
      }));
    } finally {
      setLoading(false);
      setScreen("review");
    }
  };
  const useDemoEvidence = () => {
    if (readingEvidence) return;
    setReadingEvidence(true);
    setTimeout(() => {
      setDraft((current) => ({
        ...current,
        evidenceSelected: true,
        paymentProvider: "Northstar Bank",
        transactionReference: "CARD7N2L9S0K",
      }));
      setReadingEvidence(false);
      setEvidenceJustApplied(true);
      setTimeout(() => setEvidenceJustApplied(false), 1100);
    }, 720);
  };
  const removeEvidence = () => {
    setEvidenceJustApplied(false);
    setDraft((current) => ({
      ...current,
      evidenceSelected: false,
      paymentProvider: "",
      transactionReference: "",
    }));
  };
  const toggleSupportingEvidence = (label: string) =>
    setSupportingEvidence((current) =>
      current.includes(label)
        ? current.filter((item) => item !== label)
        : [...current, label],
    );
  const copyCase = async () => {
    try {
      await navigator.clipboard.writeText("CCS-2026-0825-1842");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  const progress = useMemo(
    () => (isJourney ? `Step ${currentIndex + 1} of ${stages.length}` : ""),
    [currentIndex, isJourney],
  );
  const modelLabel =
    draft.mode === "live-ai"
      ? `Live ${draft.model || "model"}`
      : "Reviewed draft";

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button className={styles.wordmark} onClick={reset}>
          <span className={styles.logo}>C</span>
          <span>Cyber Sahay</span>
        </button>
        <div className={styles.headerActions}>
          <button
            className={styles.headerLink}
            onClick={() => setScreen("track")}
          >
            Track a case
          </button>
          <button
            className={styles.iconButton}
            onClick={() => setShowHelp(true)}
            aria-label="Open help"
          >
            <HelpCircle size={18} />
          </button>
        </div>
      </header>
      <div className={styles.pageRule} />
      <section className={styles.urgent}>
        <div className={styles.urgentInner}>
          <ShieldCheck size={17} />
          <span>
            <strong>Lost money recently?</strong> Call <b>1930</b> from your
            phone first.
          </span>
          <button
            className={styles.urgentLink}
            onClick={() => setShowHelp(true)}
          >
            What should I do now?
          </button>
        </div>
      </section>
      {isJourney && (
        <div className={styles.progressWrap}>
          <div className={styles.progressRow}>
            <span>{progress}</span>
            <span>
              {screen === "receipt"
                ? "Ready to track"
                : "You can go back at any time"}
            </span>
          </div>
          <div className={styles.progressTrack}>
            <div
              className={styles.progressFill}
              style={{
                width: `${((currentIndex + 1) / stages.length) * 100}%`,
              }}
            />
          </div>
        </div>
      )}
      <section
        className={`${styles.content} ${screen === "start" ? styles.startContent : ""}`}
      >
        {screen === "start" && (
          <div className={styles.startView}>
            <div className={styles.startCopy}>
              <div className={styles.smallLabel}>
                A simpler way to report cyber fraud
              </div>
              <h1>
                Tell us what happened.
                <br />
                <span>We&apos;ll help with the rest.</span>
              </h1>
              <p className={styles.intro}>
                Use your own words. AI reads the incident, explains its reading,
                and highlights the details still needed.
              </p>
              <div className={styles.startActions}>
                <button
                  className={styles.primary}
                  onClick={() => setScreen("identity")}
                >
                  Start a report <ArrowRight size={16} />
                </button>
                <button
                  className={styles.secondary}
                  onClick={() => setScreen("track")}
                >
                  Track an existing case
                </button>
              </div>
              <p className={styles.safeNote}>
                <LockKeyhole size={14} /> Hackathon prototype. All identity,
                evidence, and case data is synthetic.
              </p>
            </div>
          </div>
        )}
        {screen === "identity" && (
          <div className={styles.task}>
            <div className={styles.taskHeader}>
              <div>
                <div className={styles.smallLabel}>Optional step</div>
                <h2>Continue with DigiLocker</h2>
                <p>
                  For this demo, a made-up profile can attach your identity to
                  the report.
                </p>
              </div>
              <span className={styles.aiMark}>Mock only</span>
            </div>
            <div className={styles.identityCard}>
              <div className={styles.identityLogo}>D</div>
              <div>
                <strong>Mock DigiLocker</strong>
                <p>No real government account is connected.</p>
              </div>
            </div>
            <div className={styles.profile}>
              <div>
                <span>Name</span>
                <strong>Aarav Mehta</strong>
              </div>
              <div>
                <span>Aadhaar</span>
                <strong>•••• •••• 4312</strong>
              </div>
              <div>
                <span>PAN</span>
                <strong>••••••Q7K</strong>
              </div>
            </div>
            <label className={styles.confirm}>
              <input
                type="checkbox"
                checked={identityConsent}
                onChange={(event) => setIdentityConsent(event.target.checked)}
              />
              <span>I consent to use this synthetic profile for the demo.</span>
            </label>
            <div className={styles.taskFooter}>
              <button className={styles.back} onClick={reset}>
                <ArrowLeft size={15} /> Back
              </button>
              <div className={styles.identityActions}>
                <button
                  className={styles.secondary}
                  onClick={() => setScreen("describe")}
                >
                  Skip for now
                </button>
                <button
                  className={styles.primary}
                  disabled={!identityConsent}
                  onClick={() => {
                    setDraft((current) => ({
                      ...current,
                      identityLinked: true,
                      identityName: "Aarav Mehta",
                      identityAadhaar: "•••• •••• 4312",
                      identityPan: "••••••Q7K",
                    }));
                    setScreen("describe");
                  }}
                >
                  Use this demo profile <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
        {screen === "describe" && (
          <div className={styles.task}>
            <div className={styles.taskHeader}>
              <div>
                <div className={styles.smallLabel}>Step 1 of 4</div>
                <h2>What happened?</h2>
                <p>
                  Use your own words. Our AI will identify the fraud pattern and
                  pull out useful details.
                </p>
              </div>
              <span className={styles.aiMark}>
                <Sparkles size={14} /> AI triage
              </span>
            </div>
            <div className={styles.taskBody}>
              <label className={styles.fieldLabel} htmlFor="narrative">
                Your description
              </label>
              <div className={styles.inputTools}>
                <select
                  className={styles.languageSelect}
                  value={inputLanguage}
                  onChange={(event) => setInputLanguage(event.target.value)}
                  aria-label="Description language"
                >
                  <option value="en-IN">English (India)</option>
                  <option value="hi-IN">Hindi</option>
                  <option value="bn-IN">Bengali</option>
                  <option value="mr-IN">Marathi</option>
                  <option value="ta-IN">Tamil</option>
                  <option value="te-IN">Telugu</option>
                  <option value="kn-IN">Kannada</option>
                  <option value="gu-IN">Gujarati</option>
                </select>
                <button
                  type="button"
                  className={styles.dictationButton}
                  onClick={toggleDictation}
                  aria-label={dictating ? "Stop dictation" : "Start dictation"}
                >
                  {dictating ? <MicOff size={16} /> : <Mic size={16} />}
                  {dictating ? "Listening..." : "Dictate"}
                </button>
              </div>
              <textarea
                id="narrative"
                className={styles.textarea}
                value={narrative}
                onChange={(event) => setNarrative(event.target.value)}
                rows={7}
                placeholder="Tell us what happened. You can write or speak in your preferred language."
              />
              <p className={styles.fieldNote}>
                Type or dictate in any listed language. The form and formal
                report stay in English; your plain-language summary can follow
                your language.
              </p>
              {triageError && (
                <div className={styles.triageError}>
                  <Info size={15} />
                  <span>{triageError}</span>
                </div>
              )}
            </div>
            <div className={styles.taskFooter}>
              <button className={styles.back} onClick={reset}>
                <ArrowLeft size={15} /> Back
              </button>
              <button
                className={styles.primary}
                disabled={loading || !narrative.trim()}
                onClick={analyse}
              >
                {loading
                  ? "Analysing your description..."
                  : triageError
                    ? "Retry AI triage"
                    : "Analyse incident"}{" "}
                {!loading && <ArrowRight size={16} />}
              </button>
            </div>
          </div>
        )}
        {false && (
          <div className={styles.task}>
            <div className={styles.taskHeader}>
              <div>
                <div className={styles.smallLabel}>AI incident assessment</div>
                <h2>Here&apos;s what we understood.</h2>
                <p>
                  We&apos;ve turned your description into a clear
                  financial-fraud report. Please check the reading before you
                  continue.
                </p>
              </div>
              <span className={styles.aiMark}>
                <Sparkles size={14} /> {modelLabel}
              </span>
            </div>
            <div className={styles.assessmentHero}>
              <div>
                <span className={styles.sectionKicker}>
                  Reported fraud pattern
                </span>
                <strong>{draft.subcategoryLabel}</strong>
                <p>{draft.classificationReason}</p>
              </div>
              <div className={styles.confidenceRead}>
                <span className={styles.sectionKicker}>AI confidence</span>
                <strong>{draft.confidence}</strong>
                <small>Based only on the details you gave us.</small>
              </div>
            </div>
            <div className={styles.financialSnapshot}>
              <div>
                <span className={styles.sectionKicker}>Reported loss</span>
                <strong>
                  {draft.amount ? `Rs ${draft.amount}` : "Amount not mentioned"}
                </strong>
                <small>
                  {draft.amount
                    ? "The amount the model found in your description."
                    : "You can add this on the next screen."}
                </small>
              </div>
              <div>
                <span className={styles.sectionKicker}>
                  Evidence that could help
                </span>
                <strong>
                  {draft.evidenceSelected
                    ? "Screenshot details found"
                    : "Bank alert or receipt"}
                </strong>
                <small>
                  {draft.evidenceSelected
                    ? "The bank and reference were read from your selected screenshot."
                    : "A screenshot can add the bank and reference number automatically."}
                </small>
              </div>
              <div>
                <span className={styles.sectionKicker}>When it happened</span>
                <strong>{draft.transactionDate || "Date not mentioned"}</strong>
                <small>
                  {draft.transactionTime
                    ? `Reported time: ${draft.transactionTime}`
                    : "You can add the time next."}
                </small>
              </div>
              <div className={styles.priorityPanel}>
                <span className={styles.sectionKicker}>Immediate priority</span>
                <strong className={styles.urgency}>{draft.urgency}</strong>
                <small>Call 1930 first if money was lost recently.</small>
              </div>
            </div>
            <div className={styles.assessmentDetails}>
              <div className={styles.reasonBlock}>
                <span className={styles.sectionKicker}>
                  Why the model read it this way
                </span>
                {draft.evidenceSignals.length > 0 ? (
                  <ul>
                    {draft.evidenceSignals.map((signal) => (
                      <li key={signal}>{signal}</li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    The model used the description you gave to identify this
                    report type.
                  </p>
                )}
              </div>
              <div className={styles.nextSteps}>
                <span className={styles.sectionKicker}>
                  Ready for the report
                </span>
                <strong>
                  {missing.length
                    ? "A few details are still missing"
                    : "Your key details are ready"}
                </strong>
                <p>
                  {missing.length
                    ? `Next, add ${missing.map((key) => fieldNames[key]).join(", ")}.`
                    : "Review the extracted details, then create the report draft."}
                </p>
              </div>
            </div>
            <div className={styles.taskFooter}>
              <button
                className={styles.back}
                onClick={() => setScreen("describe")}
              >
                <ArrowLeft size={15} /> Edit description
              </button>
              <button
                className={styles.primary}
                onClick={() => setScreen("details")}
              >
                Review details <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}
        {screen === "details" && (
          <div className={styles.task}>
            <div className={styles.taskHeader}>
              <div>
                <div className={styles.smallLabel}>Step 2 of 4</div>
                <h2>Check the details</h2>
                <p>
                  These are editable facts, not assumptions. Blank means it was
                  not in your description.
                </p>
              </div>
              <span className={styles.aiMark}>
                <Sparkles size={14} /> {modelLabel}
              </span>
            </div>
            <div className={styles.aiDetailsStrip}>
              <Sparkles size={15} />
              <div>
                <strong>AI identified: {draft.subcategoryLabel || "Financial fraud"}</strong>
                <span>{draft.classificationReason}</span>
                {draft.evidenceSignals.length > 0 && (
                  <small>Signals: {draft.evidenceSignals.join(" · ")}</small>
                )}
              </div>
              <em>{draft.confidence} confidence</em>
            </div>
            <div className={styles.detailsLayout}>
              <div className={styles.detailForm}>
                <div className={styles.infoStrip}>
                  <Info size={15} />
                  <span>
                    {missing.length
                      ? `Still needed: ${missing.map((key) => fieldNames[key]).join(", ")}.`
                      : "The required details are present."}
                  </span>
                </div>
                <div className={styles.detailGrid}>
                  {(
                    [
                      ["amount", "Amount"],
                      ["transactionDate", "Date"],
                      ["transactionTime", "Time"],
                      ["transactionReference", "Reference number"],
                      ["paymentProvider", "Bank or payment app"],
                    ] as [keyof Draft, string][]
                  ).map(([key, label]) => (
                    <label className={styles.detailField} key={key}>
                      <span>{label}</span>
                      <input
                        className={styles.field}
                        value={draft[key] as string}
                        onChange={(event) => update(key, event.target.value)}
                        placeholder="Not provided"
                      />
                      <small>
                        <Sparkles size={11} />{" "}
                        {draft[key]
                          ? draft.evidenceSelected &&
                            (key === "paymentProvider" ||
                              key === "transactionReference")
                            ? "Extracted from demo screenshot"
                            : "Extracted from your description"
                          : "Not found in your description"}
                      </small>
                    </label>
                  ))}
                </div>
                <label className={styles.fieldLabel} htmlFor="location">
                  Where were you when this happened?
                </label>
                <select
                  id="location"
                  className={styles.field}
                  value={draft.victimLocation}
                  onChange={(event) =>
                    update("victimLocation", event.target.value)
                  }
                >
                  <option value="">Choose location</option>
                  <option>Delhi</option>
                  <option>Gurgaon</option>
                  <option>Bangalore</option>
                  <option>Kolkata</option>
                  <option>Pune</option>
                  <option>Mumbai</option>
                </select>
                <div className={styles.supportingEvidence}>
                  <div>
                    <span className={styles.sectionKicker}>
                      Supporting evidence
                    </span>
                    <strong>Attach screenshots that support your report</strong>
                    <p>
                      In a real report, these could be bank alerts, receipts,
                      phishing messages, or chat screenshots. This demo uses
                      synthetic samples.
                    </p>
                  </div>
                  <div className={styles.evidenceOptions}>
                    {[
                      "Bank alert screenshot",
                      "Phishing message screenshot",
                      "Chat screenshot",
                    ].map((label) => (
                      <button
                        type="button"
                        key={label}
                        className={`${styles.evidenceOption} ${supportingEvidence.includes(label) ? styles.evidenceOptionSelected : ""}`}
                        onClick={() => toggleSupportingEvidence(label)}
                      >
                        <Paperclip size={14} />
                        <span>
                          {supportingEvidence.includes(label)
                            ? "Attached"
                            : "Attach"}
                        </span>
                        {label}
                      </button>
                    ))}
                  </div>
                  {supportingEvidence.length > 0 && (
                    <p className={styles.attachmentStatus}>
                      <Check size={13} /> {supportingEvidence.length} synthetic{" "}
                      {supportingEvidence.length === 1 ? "file" : "files"}{" "}
                      attached to this demo report
                    </p>
                  )}
                </div>
              </div>
              <aside className={styles.evidencePreview}>
                {draft.evidenceSelected ? (
                  <>
                    <div className={styles.previewLabel}>
                      <FileText size={14} /> Synthetic screenshot selected
                    </div>
                    <div className={styles.demoAlert}>
                      <strong>Northstar Bank Alerts</strong>
                      <span>Card transaction detected</span>
                      <b>Rs {draft.amount || "--"}</b>
                      <small>
                        {draft.transactionDate || "Date not provided"}
                        {draft.transactionTime
                          ? ` · ${draft.transactionTime}`
                          : ""}
                      </small>
                      <em>Ref CARD7N2L9S0K</em>
                      <i>SYNTHETIC DEMO - NOT A REAL TRANSACTION</i>
                    </div>
                    <p>
                      Northstar Bank and reference <strong>CARD7N2L9S0K</strong>{" "}
                      are fixed demo extractions. The displayed amount, date,
                      and time come from your description.
                    </p>
                    <button
                      className={styles.secondary}
                      onClick={removeEvidence}
                    >
                      Remove screenshot
                    </button>
                  </>
                ) : (
                  <div className={styles.evidenceEmpty}>
                    <div className={styles.uploadPrompt}>
                      <div className={styles.uploadPromptHeading}>
                        <FileText size={23} />
                        <div>
                          <strong>Add a screenshot</strong>
                          <span>Optional, but useful</span>
                        </div>
                      </div>
                      <p>
                        Upload a bank alert, UPI receipt, or message in the real
                        service.
                      </p>
                      <div className={styles.uploadBenefit}>
                        <Sparkles size={14} />
                        <span>
                          AI reads the bank and reference number, so you type
                          less.
                        </span>
                      </div>
                      <div className={styles.demoChoice}>
                        <span>Demo evidence</span>
                        <small>
                          A synthetic bank alert is provided for this
                          walkthrough.
                        </small>
                        <button
                          className={`${styles.primary} ${readingEvidence ? styles.evidenceLoading : ""}`}
                          onClick={useDemoEvidence}
                          disabled={readingEvidence}
                        >
                          {readingEvidence ? (
                            <>
                              <span className={styles.spinner} /> Reading
                              screenshot...
                            </>
                          ) : evidenceJustApplied ? (
                            <>
                              <Check size={15} /> Details added
                            </>
                          ) : (
                            "Use demo screenshot"
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </aside>
            </div>
            <div className={styles.taskFooter}>
              <button
                className={styles.back}
                onClick={() => setScreen("describe")}
              >
                <ArrowLeft size={15} /> Back
              </button>
              <button
                className={styles.primary}
                disabled={loading}
                onClick={generate}
              >
                {loading ? "Writing report..." : "Generate report draft"}{" "}
                {!loading && <ArrowRight size={16} />}
              </button>
            </div>
          </div>
        )}
        {screen === "review" && (
          <div className={styles.task}>
            <div className={styles.taskHeader}>
              <div>
                <div className={styles.smallLabel}>Step 3 of 4</div>
                <h2>Read it before we submit</h2>
                <p>
                  First, check the plain-language version. Then review the
                  formal format that would be submitted.
                </p>
              </div>
              <span className={styles.aiMark}>
                <Sparkles size={14} />{" "}
                {draft.mode === "live-ai"
                  ? `Written by ${draft.model}`
                  : "Reviewed draft"}
              </span>
            </div>
            <div className={styles.reviewLabel}>Plain-language summary</div>
            <div className={styles.reviewText}>{draft.complaintPreview}</div>
            <button
              className={styles.textAction}
              disabled={loading}
              onClick={generate}
            >
              {loading ? "Regenerating..." : "Regenerate from reviewed facts"}
            </button>
            <div className={styles.formalReport}>
              <div className={styles.formalHeader}>
                <strong>FORMAL CYBER INCIDENT REPORT</strong>
                <span>Draft for review</span>
              </div>
              <div className={styles.formalRow}>
                <span>Complainant</span>
                <strong>
                  {draft.identityLinked ? draft.identityName : "Not linked"}
                </strong>
              </div>
              <div className={styles.formalRow}>
                <span>Identity source</span>
                <strong>
                  {draft.identityLinked
                    ? "Mock DigiLocker profile"
                    : "Not provided"}
                </strong>
              </div>
              <div className={styles.formalRow}>
                <span>Government ID</span>
                <strong>
                  {draft.identityLinked
                    ? `Aadhaar ${draft.identityAadhaar} · PAN ${draft.identityPan}`
                    : "Not provided"}
                </strong>
              </div>
              <div className={styles.formalRow}>
                <span>Subject</span>
                <strong>
                  Report of suspected {draft.subcategoryLabel.toLowerCase()}
                </strong>
              </div>
              <p>
                1. I,{" "}
                {draft.identityLinked ? draft.identityName : "the complainant"},
                submit this report regarding a suspected{" "}
                {draft.subcategoryLabel.toLowerCase()}.
              </p>
              <p>
                2. The incident was reported as occurring{" "}
                {draft.transactionDate
                  ? `on ${draft.transactionDate}`
                  : "on a date to be confirmed"}
                {draft.transactionTime ? ` at ${draft.transactionTime}` : ""}
                {draft.victimLocation ? ` in ${draft.victimLocation}` : ""}.
              </p>
              <p>
                3. The reported loss is{" "}
                {draft.amount ? `Rs ${draft.amount}` : "to be confirmed"}
                {draft.paymentProvider
                  ? ` through ${draft.paymentProvider}`
                  : ""}
                {draft.transactionReference
                  ? `, reference ${draft.transactionReference}`
                  : ""}
                .
              </p>
              <p>
                4. I request that this information and any supporting evidence
                be recorded and reviewed.
              </p>
              <div className={styles.formalFooter}>
                Prepared from user-confirmed facts · Synthetic demo document
              </div>
            </div>
            <div className={styles.identitySummary}>
              <div className={styles.identitySummaryIcon}>D</div>
              <div>
                <strong>
                  {draft.identityLinked
                    ? "DigiLocker profile attached"
                    : "DigiLocker not attached"}
                </strong>
                <p>
                  {draft.identityLinked
                    ? `This report is associated with ${draft.identityName}; Aadhaar ${draft.identityAadhaar} and PAN ${draft.identityPan} were auto-filled from the mock profile.`
                    : "You skipped the optional identity step. The report can still be submitted."}
                </p>
              </div>
            </div>
            <div className={styles.reviewDetails}>
              <div>
                <span>Type</span>
                <strong>{draft.subcategoryLabel}</strong>
              </div>
              <div>
                <span>Amount</span>
                <strong>
                  {draft.amount ? `Rs ${draft.amount}` : "Not provided"}
                </strong>
              </div>
              <div>
                <span>Reference</span>
                <strong>{draft.transactionReference || "Not provided"}</strong>
              </div>
              <div>
                <span>Where</span>
                <strong>{draft.victimLocation || "Not provided"}</strong>
              </div>
            </div>
            {missing.length > 0 && (
              <div className={styles.infoStrip}>
                <Info size={15} />
                <span>
                  Missing details:{" "}
                  {missing.map((key) => fieldNames[key]).join(", ")}. A real
                  service could ask for them later.
                </span>
              </div>
            )}
            <label className={styles.confirm}>
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(event) => setAcknowledged(event.target.checked)}
              />
              <span>
                I have checked these details. I understand this demo does not
                contact a government service.
              </span>
            </label>
            <div className={styles.taskFooter}>
              <button
                className={styles.back}
                onClick={() => setScreen("details")}
              >
                <ArrowLeft size={15} /> Edit details
              </button>
              <button
                className={styles.primary}
                disabled={!acknowledged}
                onClick={() => {
                  setHasCase(true);
                  setCaseReference("CCS-2026-0825-1842");
                  setScreen("receipt");
                }}
              >
                Submit demo report <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}
        {screen === "receipt" && (
          <div className={styles.task}>
            <div className={styles.receiptTop}>
              <span className={styles.receiptIcon}>
                <Check size={21} />
              </span>
              <div>
                <div className={styles.smallLabel}>Demo receipt</div>
                <h2>Your reference number is ready.</h2>
                <p>Use it to see the example case timeline.</p>
              </div>
            </div>
            <div className={styles.caseNumber}>
              <span>REFERENCE NUMBER</span>
              <strong>CCS-2026-0825-1842</strong>
              <button className={styles.copyButton} onClick={copyCase}>
                <Clipboard size={14} /> {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className={styles.receiptNote}>
              <Info size={15} />
              <p>
                Nothing was sent to NCRP, 1930, a police station, a bank, or a
                payment provider. This is a synthetic case for the prototype.
              </p>
            </div>
            <div className={styles.receiptActions}>
              <button
                className={styles.primary}
                onClick={() => setScreen("track")}
              >
                See case timeline <ArrowRight size={16} />
              </button>
              <button className={styles.secondary} onClick={reset}>
                Start another report
              </button>
            </div>
          </div>
        )}
        {screen === "track" && (
          <div className={styles.trackView}>
            <div className={styles.trackHeader}>
              <div>
                <div className={styles.smallLabel}>Case tracking</div>
                <h2>Find your case</h2>
                <p>Look up the progress of a report you have submitted in this demo.</p>
              </div>
              <button
                className={styles.iconButton}
                onClick={() => setScreen("start")}
                aria-label="Close case tracking"
              >
                <X size={18} />
              </button>
            </div>
            {!hasCase ? (
              <div className={styles.trackEmpty}>
                <div className={styles.trackEmptyIcon}><FileText size={24} /></div>
                <h3>No reports to track yet</h3>
                <p>Once you submit a demo report, we&apos;ll give you a reference number and a case timeline here.</p>
                <button className={styles.primary} onClick={() => setScreen("identity")}><ArrowRight size={16} /> Start a report</button>
              </div>
            ) : (
              <>
            <div className={styles.trackSummary}>
              <div><span className={styles.sectionKicker}>Your demo case</span><strong>CCS-2026-0825-1842</strong><small>Created from your submitted report · Synthetic data</small></div>
              <span className={styles.demoTag}>Active</span>
            </div>
            <div className={styles.trackForm}>
              <label className={styles.fieldLabel} htmlFor="caseNumber">
                Reference number
              </label>
              <input
                id="caseNumber"
                className={styles.field}
                value={caseReference}
                onChange={(event) => { setCaseReference(event.target.value); setTrackError(""); }}
                placeholder="e.g. CCS-2026-0825-1842"
              />
              <button
                className={styles.primary}
                onClick={() => {
                  if (caseReference.trim() !== "CCS-2026-0825-1842") { setTrackError("Enter the reference number shown on your receipt."); return; }
                  setTrackError("");
                }}
              >
                Refresh case status <ArrowRight size={16} />
              </button>
              {trackError && <p className={styles.trackError}>{trackError}</p>}
            </div>
            <div className={styles.timeline}>
              <div className={styles.timelineHeading}>
                <span className={styles.smallLabel}>Demo case timeline</span>
                <span className={styles.demoTag}>Synthetic</span>
              </div>
              {[
                ["Received", "25 Aug, 10:49 AM", "Your report was received."],
                [
                  "Being checked",
                  "25 Aug, 11:02 AM",
                  "The reported facts are being checked.",
                ],
                [
                  "Sent to the local team",
                  "25 Aug, 11:18 AM",
                  "In a real service, this would be the relevant cyber cell.",
                ],
              ].map(([title, time, copy], index) => (
                <div className={styles.timelineItem} key={title}>
                  <span
                    className={`${styles.timelineDot} ${index === 2 ? styles.currentDot : ""}`}
                  >
                    {index < 2 && <Check size={12} />}
                  </span>
                  <div>
                    <div className={styles.timelineTitle}>
                      <strong>{title}</strong>
                      <span>{time}</span>
                    </div>
                    <p>{copy}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className={styles.nextBox}>
              <MessageCircleQuestion size={17} />
              <div>
                <strong>What happens next?</strong>
                <p>
                  A reviewer would usually check the details and add an update.
                  This demo does not predict an outcome.
                </p>
              </div>
            </div>
              </>
            )}
          </div>
        )}
      </section>
      <footer className={styles.footer}>
        <span>Cyber Sahay</span>
        <button onClick={() => setShowHelp(true)}>About this prototype</button>
      </footer>
      {showHelp && (
        <div
          className={styles.modalBackdrop}
          onClick={() => setShowHelp(false)}
        >
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className={styles.modalClose}
              onClick={() => setShowHelp(false)}
              aria-label="Close help"
            >
              <X size={18} />
            </button>
            <div className={styles.modalIcon}>
              <HelpCircle size={19} />
            </div>
            <h2>Need help right now?</h2>
            <p>
              If money moved recently, call <strong>1930</strong> from your
              phone and contact your bank or payment provider through an
              official channel. Never share an OTP, PIN, or password.
            </p>
            <div className={styles.modalDivider} />
            <p className={styles.modalMuted}>
              This prototype uses synthetic accounts, evidence, routing, and
              case updates. It cannot freeze money or file a real report.
            </p>
            <button
              className={styles.primary}
              onClick={() => setShowHelp(false)}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
