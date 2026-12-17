// Uploads to Tanish's S3 bucket (amplify/storage/resource.ts).
// Users may only write to lectures/{their Cognito identity ID}/*.
import { isCancelError, uploadData } from 'aws-amplify/storage'
import { contentTypeFor, safeFileName } from './upload-rules.ts'

export { isCancelError }

export type UploadHandle = {
  /** Resolves with the S3 key (the API's `fileKey`) when the upload finishes. */
  result: Promise<string>
  cancel: () => void
}

/**
 * Starts uploading a lecture file to lectures/{identityId}/{timestamp}-{filename}.
 * identityId is filled in by Amplify from the signed-in user.
 * Large files are uploaded in parts automatically.
 */
export function uploadLectureFile(file: File, onProgress: (percent: number) => void): UploadHandle {
  const fileName = `${Date.now()}-${safeFileName(file.name)}`
  const task = uploadData({
    path: ({ identityId }) => `lectures/${identityId}/${fileName}`,
    data: file,
    options: {
      contentType: contentTypeFor(file),
      onProgress: ({ transferredBytes, totalBytes }) => {
        const total = totalBytes ?? file.size
        if (total > 0) onProgress(Math.min(100, Math.floor((transferredBytes / total) * 100)))
      },
    },
  })
  return {
    result: task.result.then((item) => item.path),
    cancel: () => task.cancel(),
  }
}

/** Friendly message for a failed upload. */
export function uploadErrorMessage(err: unknown): string {
  const name = err instanceof Error ? err.name : ''
  if (name === 'NetworkError' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return 'Upload failed because the connection dropped. Check your internet and try again.'
  }
  if (name === 'AccessDenied' || name === 'NoCredentials' || name === 'InvalidIdentityPoolConfigurationException') {
    return 'padhAI couldn’t save your file (permission problem). Try signing out and back in, then upload again.'
  }
  console.error('Upload failed', err)
  return 'Upload failed. Please try again. If it keeps happening, try a smaller file or a different network.'
}
