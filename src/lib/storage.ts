import { supabase } from './supabase'

export async function getSignedDocumentUrl(storagePath: string, expiresIn = 3600) {
  const { data, error } = await supabase.storage
    .from('thesis-documents')
    .createSignedUrl(storagePath, expiresIn)
  if (error) throw error
  return data.signedUrl
}
