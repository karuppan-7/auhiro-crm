/**
 * Normalize a phone number to digits only for consistent storage and deduplication.
 * e.g. "+91 98765-43210" -> "919876543210"
 */
export function normalizePhone(rawPhone) {
  if (!rawPhone || typeof rawPhone !== 'string') return '';
  return rawPhone.replace(/\D/g, '');
}
