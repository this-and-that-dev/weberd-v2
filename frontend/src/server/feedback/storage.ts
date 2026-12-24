import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { validateFeedbackAttachmentFiles } from "@/features/feedback/feedback-policy.mjs";

export const FEEDBACK_UPLOAD_DIR = process.env.FEEDBACK_UPLOAD_DIR || path.join(process.cwd(), ".uploads", "feedback");

export type FeedbackFileLike = {
  arrayBuffer: () => Promise<ArrayBuffer>;
  name: string;
  size: number;
  type: string;
};

export type PreparedFeedbackFile = {
  fileSize: number;
  finalRelativePath: string;
  mimeType: string;
  originalFileName: string;
  storedFileName: string;
  temporaryPath: string;
};

export type CommittedFeedbackFile = PreparedFeedbackFile & {
  finalPath: string;
};

export function readFeedbackFiles(formData: FormData): FeedbackFileLike[] {
  const files: FeedbackFileLike[] = [];

  for (const value of formData.getAll("attachments")) {
    if (typeof value !== "object" || value === null) {
      continue;
    }

    const candidate = value as Partial<FeedbackFileLike>;
    if (
      typeof candidate.name === "string" &&
      candidate.name.length > 0 &&
      typeof candidate.size === "number" &&
      candidate.size > 0 &&
      typeof candidate.type === "string" &&
      typeof candidate.arrayBuffer === "function"
    ) {
      files.push({
        arrayBuffer: candidate.arrayBuffer.bind(candidate),
        name: candidate.name,
        size: candidate.size,
        type: candidate.type,
      });
    }
  }

  return files;
}

export async function prepareFeedbackFiles(files: FeedbackFileLike[]) {
  const validation = validateFeedbackAttachmentFiles(files);
  if (!validation.ok) {
    throw new Error(validation.errors[0] ?? "첨부파일을 확인하세요.");
  }

  const temporaryDir = path.join(FEEDBACK_UPLOAD_DIR, "tmp");
  await mkdir(temporaryDir, { recursive: true });

  const prepared: PreparedFeedbackFile[] = [];

  for (const file of files) {
    const storedFileName = `${randomUUID()}.${getFileExtension(file.name)}`;
    const temporaryPath = path.join(temporaryDir, storedFileName);
    const finalRelativePath = path.join(storedFileName.slice(0, 2), storedFileName);
    const buffer = Buffer.from(await file.arrayBuffer());

    await writeFile(temporaryPath, buffer);
    prepared.push({
      fileSize: file.size,
      finalRelativePath,
      mimeType: file.type,
      originalFileName: file.name,
      storedFileName,
      temporaryPath,
    });
  }

  return prepared;
}

export async function commitStoredFeedbackFiles(preparedFiles: PreparedFeedbackFile[]) {
  const committed: CommittedFeedbackFile[] = [];

  for (const file of preparedFiles) {
    const finalPath = path.join(FEEDBACK_UPLOAD_DIR, file.finalRelativePath);
    await mkdir(path.dirname(finalPath), { recursive: true });
    await rename(file.temporaryPath, finalPath);
    committed.push({
      ...file,
      finalPath,
    });
  }

  return committed;
}

export async function cleanupStoredFeedbackFiles(files: Array<PreparedFeedbackFile | CommittedFeedbackFile>) {
  await Promise.all(
    files.map(async (file) => {
      const candidatePath = "finalPath" in file ? file.finalPath : file.temporaryPath;
      await rm(candidatePath, { force: true }).catch(() => undefined);
    }),
  );
}

export async function readFeedbackAttachmentFile(storagePath: string) {
  const absolutePath = path.resolve(FEEDBACK_UPLOAD_DIR, storagePath);
  const uploadRoot = path.resolve(FEEDBACK_UPLOAD_DIR);

  if (!absolutePath.startsWith(uploadRoot)) {
    throw new Error("첨부파일 경로가 올바르지 않습니다.");
  }

  return readFile(absolutePath);
}

export function isFeedbackAttachmentFileNotFound(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

function getFileExtension(fileName: string) {
  const extension = fileName.toLowerCase().split(".").pop();
  return extension && /^[a-z0-9]+$/.test(extension) ? extension : "bin";
}
