import { X, Volume2, VolumeX, Music, Sparkles, RotateCcw } from 'lucide-react';
import { DRONE_ORDER, DRONE_SPECS } from '../game/constants';
import type { GameSettings, PlayerStats } from '../game/types';
import { DroneSilhouette } from './DroneArtwork';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}

function ModalShell({
  title,
  onClose,
  children,
  maxWidth = 'max-w-2xl',
}: ModalShellProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#02060D]/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className={`relative w-full ${maxWidth} max-h-[88vh] flex flex-col border border-[#00E5FF]/35 bg-[#081322]/95 shadow-[0_0_40px_rgba(0,229,255,0.16)] rounded-md`}
      >
        <div className="flex items-center justify-between border-b border-[#00E5FF]/20 px-6 py-4">
          <h2
            id="modal-title"
            className="font-display text-lg sm:text-xl font-bold tracking-wide text-[#E6F4FF]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="flex h-10 w-10 items-center justify-center rounded border border-[#00E5FF]/25 text-[#94B8D7] transition-colors hover:border-[#00E5FF] hover:text-white focus-visible:outline-2 focus-visible:outline-[#00E5FF]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="tactical-scroll overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
}

export function HowToPlayModal({ onClose }: { onClose: () => void }) {
  return (
    <ModalShell title="Cómo jugar — Manual táctico" onClose={onClose} maxWidth="max-w-3xl">
      <div className="space-y-6 text-base text-[#C4DCF0]">
        <section className="space-y-2">
          <h3 className="font-display text-sm font-semibold text-[#00E5FF]">
            Objetivo de la misión
          </h3>
          <p className="leading-relaxed">
            Cada comandante despliega cinco drones en una cuadrícula de 10×10. En tu turno
            puedes realizar un ataque básico gratuito o activar una habilidad especial
            consumiendo energía. Gana quien neutralice primero los cinco drones enemigos.
          </p>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="border border-[#00E5FF]/20 bg-[#050B14]/70 p-4 rounded">
            <h3 className="font-display text-sm font-semibold text-[#00FFA3] mb-1.5">
              Sistema de energía
            </h3>
            <p className="text-sm leading-relaxed">
              Inicias con 3 puntos de energía. Al comienzo de cada turno posterior al primero
              recuperas 2 puntos, hasta un máximo de 10. La acción básica no consume energía.
            </p>
          </div>
          <div className="border border-[#00E5FF]/20 bg-[#050B14]/70 p-4 rounded">
            <h3 className="font-display text-sm font-semibold text-[#FFB800] mb-1.5">
              Controles de teclado
            </h3>
            <p className="text-sm leading-relaxed">
              Despliegue: tecla R para rotar. Batalla: flechas para mover el selector,
              Enter o Espacio para confirmar disparo, P o Esc para pausar.
            </p>
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="font-display text-sm font-semibold text-[#00E5FF]">
            Escuadrón y habilidades
          </h3>
          <div className="space-y-2.5">
            {DRONE_ORDER.map((id) => {
              const spec = DRONE_SPECS[id];
              return (
                <div
                  key={id}
                  className="flex flex-col sm:flex-row sm:items-center gap-3 border border-[#00E5FF]/15 bg-[#050B14]/60 p-3 rounded"
                >
                  <div className="w-28 shrink-0 flex items-center justify-center bg-[#081322] p-2 rounded border border-[#00E5FF]/15">
                    <DroneSilhouette id={id} className="h-7 w-auto" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-display text-sm font-bold text-white">
                        {spec.name} · {spec.length} casillas
                      </span>
                      <span className="text-xs font-semibold text-[#00E5FF] tabular-nums">
                        {spec.abilityName} ({spec.abilityCost} energía)
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#A5C4DE]">{spec.abilityDescription}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 bg-[#00E5FF] text-[#050B14] font-display text-sm font-bold rounded hover:bg-[#33ECFF] transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function SettingsModal({
  settings,
  onUpdate,
  onClose,
}: {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onClose: () => void;
}) {
  return (
    <ModalShell title="Configuración del sistema" onClose={onClose} maxWidth="max-w-lg">
      <div className="space-y-4">
        <button
          type="button"
          onClick={() =>
            onUpdate({ ...settings, soundEnabled: !settings.soundEnabled })
          }
          className="flex w-full items-center justify-between border border-[#00E5FF]/20 bg-[#050B14]/70 px-4 py-3.5 rounded text-left transition-colors hover:border-[#00E5FF]/50"
        >
          <div className="flex items-center gap-3">
            {settings.soundEnabled ? (
              <Volume2 className="h-5 w-5 text-[#00E5FF]" />
            ) : (
              <VolumeX className="h-5 w-5 text-[#64748B]" />
            )}
            <div>
              <div className="font-display text-sm font-semibold text-white">
                Efectos de sonido
              </div>
              <div className="text-xs text-[#94B8D7]">
                Impactos, radar, escudos y alertas tácticas
              </div>
            </div>
          </div>
          <span
            className={`font-display text-xs font-bold ${
              settings.soundEnabled ? 'text-[#00FFA3]' : 'text-[#64748B]'
            }`}
          >
            {settings.soundEnabled ? 'Activado' : 'Desactivado'}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            onUpdate({ ...settings, musicEnabled: !settings.musicEnabled })
          }
          className="flex w-full items-center justify-between border border-[#00E5FF]/20 bg-[#050B14]/70 px-4 py-3.5 rounded text-left transition-colors hover:border-[#00E5FF]/50"
        >
          <div className="flex items-center gap-3">
            <Music
              className={`h-5 w-5 ${
                settings.musicEnabled ? 'text-[#00E5FF]' : 'text-[#64748B]'
              }`}
            />
            <div>
              <div className="font-display text-sm font-semibold text-white">
                Música ambiental
              </div>
              <div className="text-xs text-[#94B8D7]">
                Atmósfera electrónica de centro de comando
              </div>
            </div>
          </div>
          <span
            className={`font-display text-xs font-bold ${
              settings.musicEnabled ? 'text-[#00FFA3]' : 'text-[#64748B]'
            }`}
          >
            {settings.musicEnabled ? 'Activada' : 'Desactivada'}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            onUpdate({ ...settings, reduceMotion: !settings.reduceMotion })
          }
          className="flex w-full items-center justify-between border border-[#00E5FF]/20 bg-[#050B14]/70 px-4 py-3.5 rounded text-left transition-colors hover:border-[#00E5FF]/50"
        >
          <div className="flex items-center gap-3">
            <Sparkles
              className={`h-5 w-5 ${
                settings.reduceMotion ? 'text-[#FFB800]' : 'text-[#00E5FF]'
              }`}
            />
            <div>
              <div className="font-display text-sm font-semibold text-white">
                Reducir animaciones
              </div>
              <div className="text-xs text-[#94B8D7]">
                Minimiza barridos, partículas y transiciones visuales
              </div>
            </div>
          </div>
          <span
            className={`font-display text-xs font-bold ${
              settings.reduceMotion ? 'text-[#FFB800]' : 'text-[#94B8D7]'
            }`}
          >
            {settings.reduceMotion ? 'Activado' : 'Estándar'}
          </span>
        </button>

        <div className="flex justify-end pt-3">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 bg-[#00E5FF] text-[#050B14] font-display text-sm font-bold rounded hover:bg-[#33ECFF] transition-colors"
          >
            Guardar y cerrar
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function StatsModal({
  stats,
  onReset,
  onClose,
}: {
  stats: PlayerStats;
  onReset: () => void;
  onClose: () => void;
}) {
  const winRate =
    stats.gamesPlayed > 0
      ? Math.round((stats.victories / stats.gamesPlayed) * 100)
      : 0;
  const accuracy =
    stats.totalShots > 0
      ? Math.round((stats.totalHits / stats.totalShots) * 100)
      : 0;

  const metrics = [
    { label: 'Partidas jugadas', value: stats.gamesPlayed, accent: 'text-white' },
    { label: 'Victorias', value: stats.victories, accent: 'text-[#00FFA3]' },
    { label: 'Derrotas', value: stats.defeats, accent: 'text-[#FF405C]' },
    { label: 'Tasa de victoria', value: `${winRate}%`, accent: 'text-[#00E5FF]' },
    { label: 'Mejor puntuación', value: stats.bestScore, accent: 'text-[#FFB800]' },
    { label: 'Precisión media', value: `${accuracy}%`, accent: 'text-[#00E5FF]' },
    {
      label: 'Drones neutralizados',
      value: stats.dronesNeutralized,
      accent: 'text-[#00FFA3]',
    },
    {
      label: 'Habilidades usadas',
      value: stats.abilitiesUsed,
      accent: 'text-white',
    },
  ];

  return (
    <ModalShell title="Estadísticas de combate" onClose={onClose} maxWidth="max-w-xl">
      <div className="space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {metrics.map((m) => (
            <div
              key={m.label}
              className="border border-[#00E5FF]/20 bg-[#050B14]/75 p-3.5 rounded"
            >
              <div className="text-xs text-[#94B8D7]">{m.label}</div>
              <div
                className={`mt-1 font-display text-2xl font-bold tabular-nums ${m.accent}`}
              >
                {m.value}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-2 border border-[#FF405C]/40 px-4 py-2 text-sm font-semibold text-[#FF405C] rounded hover:bg-[#FF405C]/10 transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
            Reiniciar estadísticas
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 bg-[#00E5FF] text-[#050B14] font-display text-sm font-bold rounded hover:bg-[#33ECFF] transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function PauseModal({
  settings,
  onUpdateSettings,
  onResume,
  onRestart,
  onExitToMenu,
}: {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onResume: () => void;
  onRestart: () => void;
  onExitToMenu: () => void;
}) {
  return (
    <ModalShell title="Partida en pausa" onClose={onResume} maxWidth="max-w-md">
      <div className="space-y-3">
        <button
          type="button"
          onClick={onResume}
          className="w-full py-3 px-4 bg-[#00E5FF] text-[#050B14] font-display text-sm font-bold rounded hover:bg-[#33ECFF] transition-colors"
        >
          Reanudar batalla
        </button>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                soundEnabled: !settings.soundEnabled,
              })
            }
            className="flex items-center justify-center gap-2 border border-[#00E5FF]/25 bg-[#050B14]/70 py-2.5 px-3 text-sm font-semibold text-[#E6F4FF] rounded hover:border-[#00E5FF]"
          >
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#00E5FF]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#64748B]" />
            )}
            Sonido: {settings.soundEnabled ? 'Sí' : 'No'}
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({
                ...settings,
                musicEnabled: !settings.musicEnabled,
              })
            }
            className="flex items-center justify-center gap-2 border border-[#00E5FF]/25 bg-[#050B14]/70 py-2.5 px-3 text-sm font-semibold text-[#E6F4FF] rounded hover:border-[#00E5FF]"
          >
            <Music
              className={`h-4 w-4 ${
                settings.musicEnabled ? 'text-[#00FFA3]' : 'text-[#64748B]'
              }`}
            />
            Música: {settings.musicEnabled ? 'Sí' : 'No'}
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            onUpdateSettings({
              ...settings,
              reduceMotion: !settings.reduceMotion,
            })
          }
          className="w-full flex items-center justify-between border border-[#00E5FF]/25 bg-[#050B14]/70 py-2.5 px-4 text-sm font-semibold text-[#E6F4FF] rounded hover:border-[#00E5FF]"
        >
          <span>Reducir animaciones</span>
          <span className={settings.reduceMotion ? 'text-[#FFB800]' : 'text-[#94B8D7]'}>
            {settings.reduceMotion ? 'Activado' : 'Estándar'}
          </span>
        </button>

        <div className="border-t border-[#00E5FF]/15 pt-3 space-y-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 border border-[#FFB800]/50 text-[#FFB800] font-display text-sm font-semibold rounded hover:bg-[#FFB800]/10 transition-colors"
          >
            Reiniciar partida
          </button>
          <button
            type="button"
            onClick={onExitToMenu}
            className="w-full py-2.5 px-4 border border-[#FF405C]/45 text-[#FF405C] font-display text-sm font-semibold rounded hover:bg-[#FF405C]/10 transition-colors"
          >
            Salir al menú principal
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
