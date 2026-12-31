import { buildSupportMessage, buildWhatsAppUrl } from '../../utils/whatsapp';

describe('buildWhatsAppUrl', () => {
  it('keeps only digits and encodes the message', () => {
    expect(buildWhatsAppUrl('+502 5457-7749', 'Hola, ¿ayuda?')).toBe(
      'https://wa.me/50254577749?text=Hola%2C%20%C2%BFayuda%3F'
    );
  });
});

describe('buildSupportMessage', () => {
  it('mentions the account email when signed in', () => {
    expect(buildSupportMessage('ana@example.com')).toContain('(cuenta: ana@example.com)');
  });

  it('omits the account for guests', () => {
    expect(buildSupportMessage(null)).not.toContain('cuenta');
  });
});
