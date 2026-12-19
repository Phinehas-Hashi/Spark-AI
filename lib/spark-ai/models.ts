export const GROQ_MODEL_ID = "groq/openai/gpt-oss-120b";

export const FREE_CHAT_MODELS = [
  {
    id: "nvidia/nemotron-3.5-lightning-free",
    name: "Nemotron 3.5 Lightning Free",
    provider: "NVIDIA",
    note: "General-purpose reasoning, chat and tool-use model.",
    capabilities: ["Reasoning", "Tool use", "Structured output"],
    contextWindow: 1_000_000,
    maxOutputTokens: 65_000,
    dataNotice: "Provider may retain prompts and responses for model improvement.",
  },
  {
    id: "recursive/flint-v1.1",
    name: "Flint v1.1",
    provider: "Recursive",
    note: "Reasoning model with strong coding and agentic workflow orientation.",
    capabilities: ["Reasoning", "Coding", "Tool use", "Structured output"],
    contextWindow: 262_144,
    maxOutputTokens: 262_144,
    dataNotice: "Provider does not advertise zero-data-retention or no-training guarantees.",
  },
  {
    id: "reflection/beam-contributor",
    name: "Beam 1.0 Contributor",
    provider: "Reflection",
    note: "Reasoning model for coding and agentic workflows.",
    capabilities: ["Reasoning", "Coding", "Tool use", "Structured output"],
    contextWindow: 1_048_576,
    maxOutputTokens: 131_072,
    dataNotice: "Provider does not advertise zero-data-retention or no-training protections; treat prompts and outputs as potentially retained and used for improvement.",
  },
  {
    id: GROQ_MODEL_ID,
    name: "GPT-OSS 120B",
    provider: "Groq",
    note: "Open-weight reasoning and general-purpose model served directly through Groq.",
    capabilities: ["Reasoning", "Coding", "Tool use"],
    contextWindow: 131_072,
    maxOutputTokens: 65_536,
    dataNotice: "Groq Free plan is rate-limited; provider data-handling terms apply. Do not submit sensitive or confidential information.",
  },
  {
    id: "subquadratic/subq-savant-1.4",
    name: "SubQ Savant 1.4",
    provider: "Subquadratic",
    note: "Long-context reasoning model with image and document input support.",
    capabilities: ["Long context", "Vision", "File input", "Reasoning", "Tool use"],
    contextWindow: 4_194_304,
    maxOutputTokens: 4_194_304,
    dataNotice: "Provider does not advertise zero-data-retention or no-training guarantees.",
  },
] as const;

export const DEFAULT_FREE_CHAT_MODEL = GROQ_MODEL_ID;
export type FreeChatModelId = (typeof FREE_CHAT_MODELS)[number]["id"];

export function isFreeChatModel(value: unknown): value is FreeChatModelId {
  return typeof value === "string" && FREE_CHAT_MODELS.some((model) => model.id === value);
}

export const MODEL_DATA_HANDLING_NOTICE =
  "Spark AI routes chat directly to Groq's Free plan when the provider account remains on that plan. Free access is rate-limited and shared at organization level; limits can change. A Groq Developer plan is billable. Paid fallbacks are disabled. Provider data-retention terms still apply, so do not submit sensitive, confidential or personal records.";
