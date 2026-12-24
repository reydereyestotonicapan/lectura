import { Alert, Linking } from 'react-native';
import { getSupportInfo } from '../api/support';
import { buildSupportMessage, buildWhatsAppUrl } from '../utils/whatsapp';

export const SUPPORT_LABEL = 'Ayuda por WhatsApp';
const SUPPORT_ERROR_MESSAGE = 'No se pudo abrir WhatsApp en este momento. Inténtalo de nuevo más tarde.';

/** Opens the support WhatsApp chat (number from the backend). */
export async function openSupportChat(email?: string | null): Promise<void> {
  try {
    const { whatsapp_number: number } = await getSupportInfo();
    if (!number) {
      Alert.alert(SUPPORT_LABEL, SUPPORT_ERROR_MESSAGE);
      return;
    }
    // wa.me opens the WhatsApp app when installed, otherwise WhatsApp Web.
    await Linking.openURL(buildWhatsAppUrl(number, buildSupportMessage(email)));
  } catch {
    Alert.alert(SUPPORT_LABEL, SUPPORT_ERROR_MESSAGE);
  }
}
