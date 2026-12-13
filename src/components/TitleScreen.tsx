import { Volume2, VolumeX, Music, Play, RotateCcw, BookOpen, Settings, BarChart3 } from 'lucide-react';
import { DIFFICULTY_LABELS } from '../game/constants';
import type { Difficulty, GameSettings, MatchState } from '../game/types';
import { HeroCommandDrone } from './DroneArtwork';

interface TitleScreenProps {
  difficulty: Difficulty;
  savedMatch: MatchState | null;
  settings: GameSettings;
  onSelectDifficulty: (d: Difficulty) => void;
  onNewGame: () => void;
  onContinueGame: () => void;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
  onOpenStats: () => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
}

export function TitleScreen({
  difficulty,
  savedMatch,
  settings,
  onSelectDifficulty,
  onNewGame,
  onContinueGame,
  onOpenHowToPlay,
  onOpenSettings,
  onOpenStats,
  onToggleSound,
  onToggleMusic,
}: TitleScreenProps) {
  const difficulties: Difficulty[] = ['facil', 'normal', 'dificil'];

  return (
    <main className="relative z-10 min-h-screen flex flex-col justify-between px-5 py-6 sm:px-10 sm:py-8 max-w-7xl mx-auto">
      {/* Compact audio utilities top-right */}
      <div className="flex items-center justify-between">
        <div className="text-xs sm:text-sm tracking-widest text-[#7FA6C7] font-display">
          CENTRO DE COMANDO TÁCTICO
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={settings.soundEnabled ? 'Silenciar efectos' : 'Activar efectos'}
            className="flex h-10 w-10 items-center justify-center rounded border border-[#00E5FF]/25 bg-[#081322]/80 text-[#00E5FF] hover:border-[#00E5FF] transition-colors"
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#64748B]" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            aria-label={settings.musicEnabled ? 'Desactivar música ambiental' : 'Activar música ambiental'}
            className="flex h-10 w-10 items-center justify-center rounded border border-[#00E5FF]/25 bg-[#081322]/80 hover:border-[#00E5FF] transition-colors"
          >
            <Music
              className={`h-4 w-4 ${
                settings.musicEnabled ? 'text-[#00FFA3]' : 'text-[#64748B]'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Asymmetric focal showcase: Title & Command Menu on left, Animated Drone over holographic grid on right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center my-auto py-6">
        <div className="lg:col-span-6 space-y-7">
          <div className="space-y-3">
            {/* Custom SVG tactical emblem lockup */}
            <div className="flex items-center gap-3">
              <svg
                viewBox="0 0 40 40"
                className="h-10 w-10 shrink-0"
                aria-hidden="true"
              >
                <polygon
                  points="20,2 37,11 37,29 20,38 3,29 3,11"
                  fill="rgba(0,229,255,0.12)"
                  stroke="#00E5FF"
                  strokeWidth="2"
                />
                <circle cx="20" cy="20" r="6" fill="none" stroke="#00FFA3" strokeWidth="2" />
                <circle cx="20" cy="20" r="2" fill="#00E5FF" />
              </svg>
              <span className="font-display text-sm font-semibold tracking-[0.22em] text-[#00E5FF]">
                GUERRA DE DRONES
              </span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white">
              DRONE GRID
            </h1>
            <p className="text-base sm:text-lg text-[#A5C4DE] max-w-xl leading-relaxed">
              Estrategia naval de próxima generación. Oculta tu escuadrón en la
              cuadrícula holográfica, gestiona tu energía y neutraliza la flota hostil.
            </p>
          </div>

          {/* Difficulty Selector */}
          <div className="space-y-2.5 max-w-lg">
            <div className="text-xs font-display tracking-wider text-[#8FB3D4]">
              NIVEL DE DIFICULTAD DE LA IA
            </div>
            <div
              className="grid grid-cols-3 gap-2 p-1 bg-[#081322]/90 border border-[#00E5FF]/25 rounded"
              role="group"
              aria-label="Seleccionar dificultad"
            >
              {difficulties.map((d) => {
                const active = difficulty === d;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onSelectDifficulty(d)}
                    className={`py-2.5 px-3 font-display text-xs sm:text-sm font-bold rounded transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#00E5FF] text-[#050B14]'
                        : 'text-[#9CC0DF] hover:text-white hover:bg-[#0E2038]'
                    }`}
                  >
                    {DIFFICULTY_LABELS[d].title}
                  </button>
                );
              })}
            </div>
            <p className="text-sm text-[#8FB3D4]">{DIFFICULTY_LABELS[difficulty].subtitle}</p>
          </div>

          {/* Primary & Secondary Actions */}
          <div className="space-y-3 max-w-lg">
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                data-start="true"
                onClick={onNewGame}
                className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-[#00E5FF] text-[#050B14] font-display text-sm sm:text-base font-bold rounded hover:bg-[#3CEBFF] transition-colors shadow-[0_0_24px_rgba(0,229,255,0.3)] whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                Nueva partida
              </button>

              <button
                type="button"
                onClick={onContinueGame}
                disabled={!savedMatch}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 border font-display text-sm font-bold rounded transition-colors whitespace-nowrap ${
                  savedMatch
                    ? 'border-[#00FFA3]/60 bg-[#00FFA3]/10 text-[#00FFA3] hover:bg-[#00FFA3]/20'
                    : 'border-[#1E324B] bg-[#081322]/50 text-[#526D8A] cursor-not-allowed'
                }`}
              >
                <RotateCcw className="h-4 w-4" />
                {savedMatch
                  ? `Continuar (Ronda ${savedMatch.round})`
                  : 'Continuar partida'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={onOpenHowToPlay}
                className="inline-flex items-center justify-center gap-2 border border-[#00E5FF]/25 bg-[#081322]/85 py-2.5 px-3 text-sm font-semibold text-[#C8E1F7] rounded hover:border-[#00E5FF]/60 hover:text-white transition-colors whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4 text-[#00E5FF] shrink-0" />
                Cómo jugar
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="inline-flex items-center justify-center gap-2 border border-[#00E5FF]/25 bg-[#081322]/85 py-2.5 px-3 text-sm font-semibold text-[#C8E1F7] rounded hover:border-[#00E5FF]/60 hover:text-white transition-colors whitespace-nowrap"
              >
                <Settings className="h-4 w-4 text-[#00E5FF] shrink-0" />
                Configuración
              </button>
              <button
                type="button"
                onClick={onOpenStats}
                className="inline-flex items-center justify-center gap-2 border border-[#00E5FF]/25 bg-[#081322]/85 py-2.5 px-3 text-sm font-semibold text-[#C8E1F7] rounded hover:border-[#00E5FF]/60 hover:text-white transition-colors whitespace-nowrap"
              >
                <BarChart3 className="h-4 w-4 text-[#00E5FF] shrink-0" />
                Estadísticas
              </button>
            </div>
          </div>
        </div>

        {/* Animated Futuristic Drone floating over holographic grid */}
        <div className="lg:col-span-6 flex items-center justify-center">
          <div className="relative w-full max-w-[460px] aspect-[5/4] flex items-center justify-center">
            {/* Perspective holographic base grid */}
            <div
              className="absolute inset-x-4 bottom-2 h-40 border border-[#00E5FF]/30 bg-[#081B33]/40 rounded"
              style={{
                transform: 'perspective(540px) rotateX(62deg)',
                backgroundImage:
                  'linear-gradient(to right, rgba(0, 229, 255, 0.25) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 229, 255, 0.25) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
                boxShadow: '0 0 40px rgba(0, 229, 255, 0.14)',
              }}
              aria-hidden="true"
            />

            {/* Radar sweep circle */}
            <div
              className={`absolute w-72 h-72 rounded-full border border-[#00E5FF]/20 ${
                settings.reduceMotion ? '' : 'animate-radar-sweep'
              }`}
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(0,229,255,0.16), transparent 65deg, transparent 360deg)',
              }}
              aria-hidden="true"
            />

            {/* Floating Hero Drone */}
            <div
              className={`relative z-10 w-full flex justify-center ${
                settings.reduceMotion ? '' : 'animate-drone-hover'
              }`}
            >
              <HeroCommandDrone />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom clean control hint */}
      <div className="text-center sm:text-left text-xs text-[#7397B8] tracking-wide">
        Enter / Espacio Iniciar partida · R Rotar dron en despliegue · P Pausar en combate
      </div>
    </main>
  );
}
