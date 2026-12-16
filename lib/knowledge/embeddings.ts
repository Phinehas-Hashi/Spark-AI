"use client";

const EMBEDDING_MODEL = "Xenova/all-MiniLM-L6-v2";
const EMBEDDING_DIMENSIONS = 384;
const BATCH_SIZE = 8;

type FeatureExtractor = (
  texts: string[],
  options: { pooling: "mean"; normalize: true },
) => Promise<{ tolist(): number[][] }>;

let extractorPromise: Promise<FeatureExtractor> | null = null;

async function getExtractor(): Promise<FeatureExtractor> {
  if (typeof window === "undefined") {
    throw new Error("Local embeddings are available only in the browser.");
  }
  if (!extractorPromise) {
    extractorPromise = import("@huggingface/transformers").then(async ({ pipeline }) => {
      const extractor = await pipeline("feature-extraction", EMBEDDING_MODEL, { dtype: "q8" });
      return extractor as unknown as FeatureExtractor;
    }).catch((error) => {
      extractorPromise = null;
      throw error;
    });
  }
  return extractorPromise;
}

/**
 * Generate normalized 384-dimensional embeddings in the user's browser.
 * Document text is processed locally; only resulting vectors are sent to Spark AI.
 */
export async function embedTexts(
  texts: string[],
  onProgress?: (completed: number, total: number) => void,
): Promise<number[][]> {
  if (!texts.length) return [];
  if (texts.some((text) => typeof text !== "string" || !text.trim())) {
    throw new Error("Embedding input must contain non-empty text.");
  }

  const extractor = await getExtractor();
  const vectors: number[][] = [];

  for (let offset = 0; offset < texts.length; offset += BATCH_SIZE) {
    const batch = texts.slice(offset, offset + BATCH_SIZE);
    const output = await extractor(batch, { pooling: "mean", normalize: true });
    const batchVectors = output.tolist();

    if (batchVectors.length !== batch.length || batchVectors.some((vector) =>
      vector.length !== EMBEDDING_DIMENSIONS || vector.some((value) => !Number.isFinite(value))
    )) {
      throw new Error("The local embedding model returned an invalid vector.");
    }

    vectors.push(...batchVectors);
    onProgress?.(vectors.length, texts.length);
  }

  return vectors;
}

export const KNOWLEDGE_EMBEDDING_MODEL = EMBEDDING_MODEL;
export const KNOWLEDGE_EMBEDDING_DIMENSIONS = EMBEDDING_DIMENSIONS;
