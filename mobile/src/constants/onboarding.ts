import type { IconName } from '../components/ui/Icon';

export type OnboardingSlide = {
  key: string;
  icon: IconName;
  title: string;
  body: string;
};

/** Intro shown on the first app open (before login) and from Cuenta → Ayuda. */
export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    key: 'reading',
    icon: 'book-open',
    title: 'Tu lectura diaria',
    body:
      'Cada día tienes capítulos asignados. Toca "Leer todos" para abrirlos en tu Biblia, o "Reproducir" si prefieres escucharlos. Marca cada capítulo al terminar.',
  },
  {
    key: 'quiz',
    icon: 'check-circle',
    title: 'Responde y crece',
    body:
      'Contesta las preguntas del día para afianzar lo que leíste. Sigue tu progreso del mes y recibe tu reconocimiento mensual.',
  },
  {
    key: 'community',
    icon: 'video',
    title: 'Oración virtual y actividades',
    body:
      'Únete a la oración virtual en sus horarios desde el ícono de video, y entérate de las próximas actividades de la iglesia desde el ícono de calendario.',
  },
  {
    key: 'help',
    icon: 'message-circle',
    title: 'Estamos para ayudarte',
    body:
      'Encuentra lecturas para los niños en su pestaña y escríbenos por WhatsApp desde Cuenta si tienes alguna duda.',
  },
];

export const ONBOARDING_SKIP_LABEL = 'Saltar';
export const ONBOARDING_NEXT_LABEL = 'Siguiente';
export const ONBOARDING_DONE_LABEL = 'Comenzar';
export const ONBOARDING_MENU_LABEL = 'Ver introducción';
