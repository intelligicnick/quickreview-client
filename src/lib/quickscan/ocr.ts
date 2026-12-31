import { createWorker, OEM, PSM, type Worker } from 'tesseract.js';

export type OcrLine = { text: string; confidence: number };
export type OcrResult = { text: string; meanConfidence: number; lines: OcrLine[] };

let workerPromise: Promise<Worker> | null = null;
let onActivity: (() => void) | null = null;

/** Gives up when the engine reports no progress for this long. */
const STALL_MS = 60_000;

function withStallTimeout<T>(work: Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => reject(new Error('OCR timed out')), STALL_MS);
    };
    onActivity = arm;
    arm();
    work.then(resolve, reject).finally(() => {
      clearTimeout(timer);
      if (onActivity === arm) onActivity = null;
    });
  });
}

function getWorker(): Promise<Worker> {
  workerPromise ??= new Promise<Worker>((resolve, reject) => {
    // Tesseract never settles when language data fails to load, so fail through errorHandler.
    createWorker('eng+hin', OEM.LSTM_ONLY, {
      logger: () => onActivity?.(),
      errorHandler: (err) => reject(new Error(String(err))),
    }).then(async (worker) => {
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
        preserve_interword_spaces: '1',
        user_defined_dpi: '300',
      });
      resolve(worker);
    }).catch(reject);
  });
  return workerPromise;
}

/** Stops the engine, e.g. when the user cancels a scan. */
export function stopOcr() {
  const pending = workerPromise;
  workerPromise = null;
  void pending?.then((worker) => worker.terminate()).catch(() => undefined);
}

export async function recognizeCardBlob(blob: Blob): Promise<OcrResult> {
  const pending = getWorker();
  try {
    const { data } = await withStallTimeout(pending.then((worker) => worker.recognize(blob, {}, { text: true, blocks: true })));
    const lines = (data.blocks ?? []).flatMap((block) =>
      block.paragraphs.flatMap((p) => p.lines.map((line) => ({ text: line.text.trim(), confidence: line.confidence }))),
    );
    return {
      text: (data.text ?? '').trim(),
      meanConfidence: Number.isFinite(data.confidence) ? data.confidence : 0,
      lines,
    };
  } catch (err) {
    if (workerPromise === pending) stopOcr();
    throw err;
  }
}

export function ocrConfidenceBand(mean: number): 'low' | 'medium' | 'high' {
  if (mean >= 75) return 'high';
  if (mean >= 45) return 'medium';
  return 'low';
}
