import { toastDuration } from '../../components/ui/feedback';

describe('toastDuration', () => {
  it('keeps short messages up for at least 3 seconds', () => {
    expect(toastDuration('Sin conexión')).toBe(3000);
  });

  it('gives longer messages more time, up to 7 seconds', () => {
    const saved = 'Respuestas guardadas. Se enviarán solas cuando haya conexión, y entonces verás tu resultado.';
    expect(toastDuration(saved)).toBeGreaterThan(5000);
    expect(toastDuration('x'.repeat(500))).toBe(7000);
  });
});
