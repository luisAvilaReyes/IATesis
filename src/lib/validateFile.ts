const MAX_BYTES = 50 * 1024 * 1024 // 50 MB

export type ValidatedFileType = 'pdf' | 'docx'

export type FileValidationResult =
  | { ok: true; type: ValidatedFileType }
  | { ok: false; error: string }

/** Magic bytes: PDF %PDF-, DOCX PK (ZIP) */
async function readHeader(file: File, length = 8): Promise<Uint8Array> {
  const slice = file.slice(0, length)
  const buf = await slice.arrayBuffer()
  return new Uint8Array(buf)
}

function bytesMatch(header: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((b, i) => header[offset + i] === b)
}

export async function validateThesisFile(file: File): Promise<FileValidationResult> {
  if (file.size === 0) {
    return { ok: false, error: 'El archivo está vacío.' }
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, error: 'El archivo supera el límite de 50 MB.' }
  }

  const header = await readHeader(file, 8)
  const name = file.name.toLowerCase()

  // PDF: %PDF
  if (bytesMatch(header, [0x25, 0x50, 0x44, 0x46])) {
    if (!name.endsWith('.pdf')) {
      return { ok: false, error: 'El contenido es PDF pero la extensión no coincide.' }
    }
    return { ok: true, type: 'pdf' }
  }

  // DOCX / OOXML: PK\x03\x04 (ZIP)
  if (bytesMatch(header, [0x50, 0x4b, 0x03, 0x04]) || bytesMatch(header, [0x50, 0x4b, 0x05, 0x06])) {
    if (!name.endsWith('.docx')) {
      return { ok: false, error: 'El contenido parece Word (ZIP) pero usa extensión incorrecta.' }
    }
    return { ok: true, type: 'docx' }
  }

  return {
    ok: false,
    error: 'Archivo no válido. Solo se aceptan PDF o DOCX íntegros (no renombres otros formatos).',
  }
}
