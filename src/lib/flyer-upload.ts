import { auth } from '@wix/essentials';
import { files } from '@wix/media';
import { fileTypeFromBuffer } from 'file-type';
import { MAX_FLYER_BYTES } from './events';
import { SubmissionError } from './submission';

const FLYER_FOLDER = '/event-calendar-flyers';
const READY_CHECKS = 10;
const READY_INTERVAL_MS = 1000;

export type Flyer = { bytes: Uint8Array<ArrayBuffer>; mimeType: 'image/jpeg' | 'image/png' };

export async function validateFlyer(file: File): Promise<Flyer> {
  if (file.size === 0 || file.size > MAX_FLYER_BYTES) {
    throw new SubmissionError('Julisteen on oltava enintään 5 MB.');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  let detected;
  try {
    detected = await fileTypeFromBuffer(bytes);
  } catch {
    throw new SubmissionError('Julisteen tiedostomuoto ei ole kelvollinen.');
  }
  if (detected?.mime !== 'image/jpeg' && detected?.mime !== 'image/png') {
    throw new SubmissionError('Julisteen on oltava JPEG- tai PNG-kuva.');
  }
  return { bytes, mimeType: detected.mime };
}

async function waitForReady(fileId: string): Promise<string> {
  for (let attempt = 0; attempt < READY_CHECKS; attempt++) {
    const file = await auth.elevate(files.getFileDescriptor)(fileId);
    if (file.operationStatus === 'FAILED') throw new Error('Wix failed to process the flyer');
    if (file.operationStatus === 'READY' && file.mediaType === 'IMAGE' && file.url) {
      const url = new URL(file.url);
      if (url.protocol !== 'https:') throw new Error('Wix returned an invalid flyer URL');
      return url.href;
    }
    if (attempt < READY_CHECKS - 1) {
      await new Promise((resolve) => setTimeout(resolve, READY_INTERVAL_MS));
    }
  }
  throw new Error('Wix did not finish processing the flyer');
}

export async function uploadFlyer(flyer: Flyer): Promise<{ id: string; url: string }> {
  const extension = flyer.mimeType === 'image/png' ? 'png' : 'jpg';
  const { uploadUrl } = await auth.elevate(files.generateFileUploadUrl)(flyer.mimeType, {
    fileName: `flyer-${crypto.randomUUID()}.${extension}`,
    filePath: FLYER_FOLDER,
    private: false,
  });
  if (!uploadUrl) throw new Error('Wix returned no flyer upload URL');
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': flyer.mimeType },
    body: flyer.bytes,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Wix flyer upload failed: ${response.status}`);
  const result: unknown = await response.json();
  if (!result || typeof result !== 'object' || !('file' in result) ||
      !result.file || typeof result.file !== 'object' || !('id' in result.file) ||
      typeof result.file.id !== 'string' || !result.file.id) {
    throw new Error('Wix flyer upload returned no file ID');
  }
  const id = result.file.id;
  try {
    return { id, url: await waitForReady(id) };
  } catch (error) {
    try {
      await auth.elevate(files.bulkDeleteFiles)([id], { permanent: true });
    } catch (cleanupError) {
      console.error('Failed to remove unsuccessful flyer upload', id, cleanupError);
    }
    throw error;
  }
}
