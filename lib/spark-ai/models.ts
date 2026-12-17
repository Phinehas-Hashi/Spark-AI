export const FREE_CHAT_MODELS = [
  { id: "nvidia/nemotron-3.5-lightning-free", name: "Nemotron 3.5 Lightning", provider: "NVIDIA", note: "Preview testing only · trial endpoint · do not submit sensitive data" },
] as const;
export const DEFAULT_FREE_CHAT_MODEL = FREE_CHAT_MODELS[0].id;
export type FreeChatModelId = (typeof FREE_CHAT_MODELS)[number]["id"];
export function isFreeChatModel(value: unknown): value is FreeChatModelId {
  return value === DEFAULT_FREE_CHAT_MODEL;
}
