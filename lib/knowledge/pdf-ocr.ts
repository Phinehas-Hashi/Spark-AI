"use client";

export type OcrPage = { page: number; text: string };

const MAX_OCR_PAGES = 20;
const MAX_PAGE_CHARACTERS = 12_000;
const MAX_TOTAL_CHARACTERS = 160_000;

export async function extractScannedPdfText(
  file: File,
  onProgress?: (message: string) => void,
): Promise<OcrPage[]> {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return [];

  onProgress?.("Checking PDF pages for selectable text…");
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjs.getDocument({ data: bytes, useSystemFonts: true }).promise;
  const pagesToRead: Array<{ page: number; viewport: ReturnType<Awaited<ReturnType<typeof pdf.getPage>>["getViewport"]> }> = [];

  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const selectableText = content.items
        .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
        .join(" ")
        .trim();
      if (selectableText.length < 20) {
        pagesToRead.push({ page: pageNumber, viewport: page.getViewport({ scale: 1.35 }) });
      }
      page.cleanup();
    }

    if (pagesToRead.length === 0) {
      onProgress?.("No scanned pages detected; indexing selectable PDF text…");
      return [];
    }
    if (pagesToRead.length > MAX_OCR_PAGES) {
      throw new Error(`This PDF has ${pagesToRead.length} scanned pages. OCR currently supports up to ${MAX_OCR_PAGES} scanned pages per document.`);
    }

    onProgress?.(`Preparing English OCR for ${pagesToRead.length} scanned page(s)…`);
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng", 1);
    const recognized: OcrPage[] = [];
    let totalCharacters = 0;

    try {
      for (let index = 0; index < pagesToRead.length; index += 1) {
        const item = pagesToRead[index];
        onProgress?.(`Reading scanned page ${index + 1} of ${pagesToRead.length}…`);
        const page = await pdf.getPage(item.page);
        const viewport = item.viewport;
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Your browser could not prepare a page for OCR.");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, canvasContext: context, viewport }).promise;
        const result = await worker.recognize(canvas);
        const text = result.data.text.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").trim();
        canvas.width = 0;
        canvas.height = 0;
        page.cleanup();

        if (text.length > MAX_PAGE_CHARACTERS) {
          throw new Error(`OCR text on page ${item.page} exceeds the supported page limit.`);
        }
        totalCharacters += text.length;
        if (totalCharacters > MAX_TOTAL_CHARACTERS) {
          throw new Error("The scanned text exceeds the Knowledge Base OCR size limit.");
        }
        if (text.length >= 20) recognized.push({ page: item.page, text });
      }
    } finally {
      await worker.terminate();
    }

    return recognized;
  } finally {
    await pdf.destroy();
  }
}
