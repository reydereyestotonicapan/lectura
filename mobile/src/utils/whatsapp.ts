const BASE_MESSAGE = 'Hola, escribo desde la app gRafé. Necesito ayuda con: ';

/**
 * Text the support chat opens with. Includes the account email when there is
 * one so the problem can be matched to the account without asking.
 */
export function buildSupportMessage(email?: string | null): string {
  return email ? `Hola, escribo desde la app gRafé (cuenta: ${email}). Necesito ayuda con: ` : BASE_MESSAGE;
}

/** wa.me link that opens a chat with `number` and `message` already typed. */
export function buildWhatsAppUrl(number: string, message: string): string {
  const digits = number.replace(/\D+/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
