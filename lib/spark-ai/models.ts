export const FREE_CHAT_MODELS = [
  { id: "nvidia/nemotron-3.5-lightning-free", name: "Nemotron 3.5 Lightning", provider: "NVIDIA", note: "General chat · reasoning · tools" },
  { id: "recursive/flint-v1.1", name: "Flint v1.1", provider: "Recursive", note: "General chat · reasoning" },
  { id: "reflection/beam-contributor", name: "Beam 1.0 Contributor", provider: "Reflection", note: "General chat · long context" },
  { id: "stealth/glyph-cluster", name: "Glyph Cluster", provider: "Stealth", note: "General chat · early access" },
  { id: "subquadratic/subq-savant-1.4", name: "SubQ Savant 1.4", provider: "Subquadratic", note: "General chat · long-context reasoning" },
] as const;
export const DEFAULT_FREE_CHAT_MODEL = FREE_CHAT_MODELS[0].id;
export type FreeChatModelId = (typeof FREE_CHAT_MODELS)[number]["id"];
export function isFreeChatModel(value: unknown): value is FreeChatModelId {
  return typeof value === "string" && FREE_CHAT_MODELS.some((model) => model.id === value);
}
