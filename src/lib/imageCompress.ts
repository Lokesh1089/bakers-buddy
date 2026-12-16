import imageCompression from 'browser-image-compression'
import { createUniqueId } from './uniqueId'

export async function compressImage(file: File): Promise<File> {
  const compressed = await imageCompression(file, {
    maxSizeMB: 0.2,
    maxWidthOrHeight: 1200,
    useWebWorker: true,
    fileType: 'image/webp',
  })
  return new File([compressed], `${file.name.replace(/\.[^.]+$/, '')}.webp`, {
    type: 'image/webp',
    lastModified: Date.now(),
  })
}

export function storageImageName(originalName: string): string {
  const base = originalName.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-_]/gi, '-')
  return `${base}-${createUniqueId()}.webp`
}
