import type { Difficulty, DroneId, DroneSpec } from './types';

export const GRID_SIZE = 10;
export const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] as const;
export const ROW_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] as const;

export const INITIAL_ENERGY = 3;
export const ENERGY_PER_TURN = 2;
export const MAX_ENERGY = 10;

export const CAMOUFLAGE_DURATION = 2;
export const SHIELD_DURATION = 2;
export const PULSE_DURATION = 2;

export const DRONE_ORDER: DroneId[] = [
  'phantom',
  'falcon',
  'viper',
  'titan',
  'leviathan',
];

export const DRONE_SPECS: Record<DroneId, DroneSpec> = {
  phantom: {
    id: 'phantom',
    name: 'PHANTOM',
    role: 'Infiltración furtiva',
    length: 2,
    abilityId: 'camuflaje',
    abilityName: 'CAMUFLAJE',
    abilityCost: 3,
    abilityShort: 'Oculta un dron propio del radar durante 2 turnos enemigos.',
    abilityDescription:
      'Oculta un dron propio frente al radar durante los siguientes dos turnos enemigos. Los impactos básicos siguen funcionando.',
  },
  falcon: {
    id: 'falcon',
    name: 'FALCON',
    role: 'Reconocimiento táctico',
    length: 3,
    abilityId: 'radar',
    abilityName: 'RADAR',
    abilityCost: 3,
    abilityShort: 'Escanea un área de 3×3 y cuenta segmentos intactos enemigos.',
    abilityDescription:
      'Permite seleccionar un área de 3×3 y conocer cuántas casillas contienen segmentos enemigos intactos, sin revelar sus posiciones exactas.',
  },
  viper: {
    id: 'viper',
    name: 'VIPER',
    role: 'Ataque rápido',
    length: 3,
    abilityId: 'doble_accion',
    abilityName: 'DOBLE ACCIÓN',
    abilityCost: 5,
    abilityShort: 'Ejecuta dos disparos en casillas enemigas distintas en un turno.',
    abilityDescription:
      'Permite seleccionar dos casillas enemigas diferentes durante el mismo turno.',
  },
  titan: {
    id: 'titan',
    name: 'TITAN',
    role: 'Blindaje pesado',
    length: 4,
    abilityId: 'escudo',
    abilityName: 'ESCUDO',
    abilityCost: 4,
    abilityShort: 'Protege una casilla propia intacta durante 2 turnos o 1 impacto.',
    abilityDescription:
      'Protege una casilla propia intacta durante los siguientes dos turnos enemigos o hasta bloquear una acción.',
  },
  leviathan: {
    id: 'leviathan',
    name: 'LEVIATHAN',
    role: 'Guerra electrónica',
    length: 5,
    abilityId: 'pulso_digital',
    abilityName: 'PULSO DIGITAL',
    abilityCost: 6,
    abilityShort: 'Bloquea las habilidades especiales enemigas durante 2 turnos.',
    abilityDescription:
      'Impide que el adversario utilice habilidades especiales durante sus siguientes dos turnos. Puede seguir realizando acciones básicas.',
  },
};

export const DIFFICULTY_LABELS: Record<Difficulty, { title: string; subtitle: string }> = {
  facil: {
    title: 'Fácil',
    subtitle: 'IA exploratoria con selección aleatoria y uso ocasional de habilidades.',
  },
  normal: {
    title: 'Normal',
    subtitle: 'IA táctica con seguimiento de impactos y gestión equilibrada de energía.',
  },
  dificil: {
    title: 'Difícil',
    subtitle: 'IA probabilística avanzada con análisis de radar y estrategia energética.',
  },
};

export const TACTICAL_MESSAGES = {
  deployed: 'Escuadrón desplegado',
  signalDetected: 'Señal enemiga detectada',
  scanComplete: 'Exploración completada',
  interference: 'Interferencia detectada',
  shieldActive: 'Escudo activado',
  enemyNeutralized: 'Dron enemigo neutralizado',
  enemyTurn: 'Turno del adversario',
  sectorSecured: 'Sector asegurado',
} as const;
