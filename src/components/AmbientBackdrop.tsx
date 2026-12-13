interface AmbientBackdropProps {
  reduceMotion: boolean;
}

const PARTICLES = [
  { left: '8%', top: '18%', size: 2, delay: '0s', opacity: 0.45 },
  { left: '16%', top: '72%', size: 3, delay: '1.2s', opacity: 0.35 },
  { left: '28%', top: '34%', size: 2, delay: '0.7s', opacity: 0.4 },
  { left: '42%', top: '82%', size: 2, delay: '2.1s', opacity: 0.3 },
  { left: '54%', top: '14%', size: 3, delay: '1.6s', opacity: 0.4 },
  { left: '67%', top: '64%', size: 2, delay: '0.4s', opacity: 0.35 },
  { left: '78%', top: '26%', size: 2, delay: '2.6s', opacity: 0.45 },
  { left: '88%', top: '78%', size: 3, delay: '1.1s', opacity: 0.3 },
  { left: '93%', top: '42%', size: 2, delay: '0.9s', opacity: 0.4 },
];

export function AmbientBackdrop({ reduceMotion }: AmbientBackdropProps) {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050B14]"
      aria-hidden="true"
    >
      {/* Subtle deep command radial illumination */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 75% 55% at 50% 15%, rgba(0, 229, 255, 0.10), transparent 70%), radial-gradient(ellipse 55% 45% at 82% 85%, rgba(255, 64, 92, 0.06), transparent 70%)',
        }}
      />

      {/* Holographic grid */}
      <div
        className={`absolute inset-0 opacity-20 ${reduceMotion ? '' : 'animate-holo-drift'}`}
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(0, 229, 255, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(0, 229, 255, 0.16) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Subtle scanline interference pass */}
      {!reduceMotion && (
        <div
          className="animate-scanline absolute inset-x-0 h-24"
          style={{
            background:
              'linear-gradient(to bottom, transparent, rgba(0, 229, 255, 0.06), transparent)',
          }}
        />
      )}

      {/* Ambient digital particles */}
      {PARTICLES.map((p, idx) => (
        <span
          key={idx}
          className={`absolute rounded-full bg-[#00E5FF] ${
            reduceMotion ? '' : 'animate-pulse'
          }`}
          style={{
            left: p.left,
            top: p.top,
            width: `${p.size}px`,
            height: `${p.size}px`,
            opacity: p.opacity,
            animationDelay: p.delay,
          }}
        />
      ))}
    </div>
  );
}
