export type OnboardingSlide = {
  key: string;
  emoji: string;
  title: string;
  body: string;
};

/** Intro shown on the first app open (before login) and from Cuenta → Ayuda. */
export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    key: 'reading',
    emoji: '📖',
    title: 'Tu lectura diaria',
    body:
      'Cada día tienes capítulos asignados. Toca "Leer todos" para abrirlos en tu Biblia, o "Reproducir" si prefieres escucharlos. Marca cada capítulo al terminar.',
  },
  {
    key: 'quiz',
    emoji: '✅',
    title: 'Responde y crece',
    body:
      'Contesta las preguntas del día para afianzar lo que leíste. Sigue tu progreso del mes y recibe tu reconocimiento mensual.',
  },
  {
    key: 'community',
    emoji: '🙏',
    title: 'Oración virtual y actividades',
    body:
      'Únete a la oración virtual en sus horarios y entérate de las próximas actividades de la iglesia desde la campana 🔔.',
  },
  {
    key: 'help',
    emoji: '💬',
    title: 'Estamos para ayudarte',
    body:
      'Encuentra lecturas para los niños en su pestaña y escríbenos por WhatsApp desde Cuenta si tienes alguna duda.',
  },
];

export const ONBOARDING_SKIP_LABEL = 'Saltar';
export const ONBOARDING_NEXT_LABEL = 'Siguiente';
export const ONBOARDING_DONE_LABEL = 'Comenzar';
export const ONBOARDING_MENU_LABEL = 'Ver introducción';
