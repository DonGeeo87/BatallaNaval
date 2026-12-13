import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { BattleScreen } from './components/BattleScreen';
import { DeploymentScreen } from './components/DeploymentScreen';
import {
  HowToPlayModal,
  PauseModal,
  SettingsModal,
  StatsModal,
} from './components/Modals';
import { ResultsScreen } from './components/ResultsScreen';
import { TitleScreen } from './components/TitleScreen';
import { chooseAIMove } from './game/ai';
import {
  buildAIObservation,
  calculateMatchScore,
  countNeutralizedDrones,
  createInitialMatch,
  executeBasicAttack,
  executeCamouflage,
  executeDigitalPulse,
  executeDoubleAction,
  executeRadar,
  executeShield,
  resolvePlayerDoubleActionStep,
  startBattle,
} from './game/engine';
import {
  clearActiveMatch,
  loadActiveMatch,
  loadSettings,
  loadStats,
  resetStats,
  saveActiveMatch,
  saveSettings,
  saveStats,
} from './game/storage';
import type {
  CellCoord,
  Difficulty,
  DroneId,
  GameSettings,
  MatchState,
  PlacedDrone,
  PlayerStats,
} from './game/types';

export default function App() {
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [stats, setStats] = useState<PlayerStats>(() => loadStats());
  const [savedMatch, setSavedMatch] = useState<MatchState | null>(() =>
    loadActiveMatch()
  );
  const [match, setMatch] = useState<MatchState | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return createInitialMatch('normal');
      }
    }
    return null;
  });

  const [isPaused, setIsPaused] = useState(false);
  const [activeModal, setActiveModal] = useState<
    null | 'howToPlay' | 'settings' | 'stats'
  >(null);

  const recordedMatchIdRef = useRef<string | null>(null);
  const aiTimerRef = useRef<number | null>(null);

  // Sync audio preferences & reduce-motion root class
  useEffect(() => {
    soundEngine.setPreferences(settings.soundEnabled, settings.musicEnabled);
    saveSettings(settings);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle(
        'reduce-motion',
        settings.reduceMotion
      );
    }
  }, [settings]);

  // Unlock Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Mirror state machine to document.body.dataset
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!match) {
      document.body.dataset.state = 'title';
      document.body.dataset.phase = 'title';
      return;
    }
    if (isPaused) {
      document.body.dataset.state = 'paused';
      document.body.dataset.phase = 'paused';
      return;
    }
    if (match.phase === 'RESULTS') {
      document.body.dataset.state = 'gameover';
      document.body.dataset.phase = 'results';
      return;
    }
    document.body.dataset.state = 'playing';
    document.body.dataset.phase =
      match.phase === 'DEPLOYMENT' ? 'deployment' : 'battle';
  }, [match, isPaused]);

  // Persist active match & record stats when finished
  useEffect(() => {
    if (!match) return;

    if (match.phase === 'DEPLOYMENT' || match.phase === 'BATTLE') {
      saveActiveMatch(match);
      setSavedMatch(match);
    } else if (match.phase === 'RESULTS') {
      clearActiveMatch();
      setSavedMatch(null);

      if (recordedMatchIdRef.current !== match.id) {
        recordedMatchIdRef.current = match.id;
        const score = calculateMatchScore(match);
        const isWin = match.winner === 'player';
        const neutralized = countNeutralizedDrones(match.ai);

        setStats((prev) => {
          const next: PlayerStats = {
            gamesPlayed: prev.gamesPlayed + 1,
            victories: prev.victories + (isWin ? 1 : 0),
            defeats: prev.defeats + (isWin ? 0 : 1),
            bestScore: Math.max(prev.bestScore, score),
            totalShots: prev.totalShots + match.player.telemetry.shotsFired,
            totalHits: prev.totalHits + match.player.telemetry.shotsHit,
            dronesNeutralized: prev.dronesNeutralized + neutralized,
            abilitiesUsed:
              prev.abilitiesUsed + match.player.telemetry.abilitiesUsed,
          };
          saveStats(next);
          return next;
        });

        soundEngine.play(isWin ? 'victory' : 'defeat');
      }
    }
  }, [match]);

  // Execute AI turn automatically after 1.1s - 1.5s delay
  useEffect(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }

    if (!match || match.phase !== 'BATTLE' || match.turn !== 'ai' || isPaused) {
      return;
    }

    const delayMs = settings.reduceMotion ? 900 : 1200 + Math.floor(Math.random() * 450);

    aiTimerRef.current = window.setTimeout(() => {
      setMatch((current) => {
        if (
          !current ||
          current.phase !== 'BATTLE' ||
          current.turn !== 'ai'
        ) {
          return current;
        }

        const obs = buildAIObservation(current);
        const move = chooseAIMove(obs);

        let next = current;
        switch (move.type) {
          case 'BASIC_ATTACK':
            next = executeBasicAttack(current, 'ai', move.target);
            break;
          case 'ABILITY_RADAR':
            next = executeRadar(current, 'ai', move.center);
            soundEngine.play('radar');
            break;
          case 'ABILITY_DOUBLE':
            next = executeDoubleAction(current, 'ai', move.targets);
            break;
          case 'ABILITY_SHIELD':
            next = executeShield(current, 'ai', move.target);
            soundEngine.play('shield');
            break;
          case 'ABILITY_CAMOUFLAGE':
            next = executeCamouflage(current, 'ai', move.droneId);
            soundEngine.play('camouflage');
            break;
          case 'ABILITY_DIGITAL_PULSE':
            next = executeDigitalPulse(current, 'ai');
            soundEngine.play('pulse');
            break;
        }

        const outcome = next.player.lastShotMarker?.outcome;
        if (move.type === 'BASIC_ATTACK' || move.type === 'ABILITY_DOUBLE') {
          if (outcome === 'NEUTRALIZED') soundEngine.play('neutralized');
          else if (outcome === 'HIT') soundEngine.play('hit');
          else if (outcome === 'BLOCKED') soundEngine.play('blocked');
          else if (outcome === 'MISS') soundEngine.play('miss');
        }

        if (next.phase === 'BATTLE' && next.turn === 'player') {
          window.setTimeout(() => soundEngine.play('energy'), 180);
        }

        return next;
      });
    }, delayMs);

    return () => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [match, isPaused, settings.reduceMotion]);

  const handleStartNewGame = useCallback(() => {
    soundEngine.unlock();
    soundEngine.play('click');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setIsPaused(false);
    setActiveModal(null);
    recordedMatchIdRef.current = null;
    const fresh = createInitialMatch(difficulty);
    setMatch(fresh);
  }, [difficulty]);

  const handleContinueGame = useCallback(() => {
    if (!savedMatch) return;
    soundEngine.unlock();
    soundEngine.play('click');
    setIsPaused(false);
    setActiveModal(null);
    setDifficulty(savedMatch.difficulty);
    setMatch(savedMatch);
  }, [savedMatch]);

  // Title screen shortcuts: Enter / Space to start, M to mute
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'm' || e.key === 'M') {
        setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
        return;
      }

      if (!match && !activeModal && (e.key === 'Enter' || e.key === ' ')) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON') return;
        e.preventDefault();
        handleStartNewGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [match, activeModal, handleStartNewGame]);

  const handleUpdateFleet = useCallback(
    (fleet: Record<DroneId, PlacedDrone | null>) => {
      setMatch((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          player: {
            ...prev.player,
            drones: fleet,
          },
        };
      });
    },
    []
  );

  const handleLaunchBattle = useCallback(
    (fleet: Record<DroneId, PlacedDrone | null>) => {
      soundEngine.play('deploy');
      setMatch((prev) => {
        if (!prev) return prev;
        const withFleet: MatchState = {
          ...prev,
          player: { ...prev.player, drones: fleet },
        };
        return startBattle(withFleet);
      });
    },
    []
  );

  const playOutcomeAudio = (next: MatchState) => {
    const outcome = next.ai.lastShotMarker?.outcome;
    if (outcome === 'NEUTRALIZED') soundEngine.play('neutralized');
    else if (outcome === 'HIT') soundEngine.play('hit');
    else if (outcome === 'BLOCKED') soundEngine.play('blocked');
    else if (outcome === 'MISS') soundEngine.play('miss');
  };

  const handlePlayerBasicAttack = (target: CellCoord) => {
    setMatch((prev) => {
      if (!prev) return prev;
      const next = executeBasicAttack(prev, 'player', target);
      playOutcomeAudio(next);
      return next;
    });
  };

  const handlePlayerRadar = (center: CellCoord) => {
    soundEngine.play('radar');
    setMatch((prev) => (prev ? executeRadar(prev, 'player', center) : prev));
  };

  const handlePlayerCamouflage = (droneId: DroneId) => {
    soundEngine.play('camouflage');
    setMatch((prev) =>
      prev ? executeCamouflage(prev, 'player', droneId) : prev
    );
  };

  const handlePlayerShield = (target: CellCoord) => {
    soundEngine.play('shield');
    setMatch((prev) => (prev ? executeShield(prev, 'player', target) : prev));
  };

  const handlePlayerDigitalPulse = () => {
    soundEngine.play('pulse');
    setMatch((prev) => (prev ? executeDigitalPulse(prev, 'player') : prev));
  };

  const handlePlayerDoubleStep = (target: CellCoord) => {
    setMatch((prev) => {
      if (!prev) return prev;
      const next = resolvePlayerDoubleActionStep(prev, target);
      playOutcomeAudio(next);
      return next;
    });
  };

  const handlePause = () => {
    soundEngine.play('click');
    setIsPaused(true);
  };

  const handleResume = () => {
    soundEngine.play('click');
    setIsPaused(false);
  };

  const handleRestartMatch = () => {
    soundEngine.play('click');
    setIsPaused(false);
    recordedMatchIdRef.current = null;
    setMatch(createInitialMatch(match?.difficulty ?? difficulty));
  };

  const handleExitToMenu = () => {
    soundEngine.play('click');
    setIsPaused(false);
    setMatch(null);
    setSavedMatch(loadActiveMatch());
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#050B14] text-[#E6F4FF]">
      <AmbientBackdrop reduceMotion={settings.reduceMotion} />

      {!match && (
        <TitleScreen
          difficulty={difficulty}
          savedMatch={savedMatch}
          settings={settings}
          onSelectDifficulty={(d) => {
            soundEngine.play('click');
            setDifficulty(d);
          }}
          onNewGame={handleStartNewGame}
          onContinueGame={handleContinueGame}
          onOpenHowToPlay={() => {
            soundEngine.play('click');
            setActiveModal('howToPlay');
          }}
          onOpenSettings={() => {
            soundEngine.play('click');
            setActiveModal('settings');
          }}
          onOpenStats={() => {
            soundEngine.play('click');
            setActiveModal('stats');
          }}
          onToggleSound={() => {
            setSettings((prev) => ({
              ...prev,
              soundEnabled: !prev.soundEnabled,
            }));
          }}
          onToggleMusic={() => {
            setSettings((prev) => ({
              ...prev,
              musicEnabled: !prev.musicEnabled,
            }));
          }}
        />
      )}

      {match && match.phase === 'DEPLOYMENT' && (
        <DeploymentScreen
          difficulty={match.difficulty}
          initialFleet={match.player.drones}
          onUpdateFleet={handleUpdateFleet}
          onStartBattle={handleLaunchBattle}
          onBackToMenu={handleExitToMenu}
        />
      )}

      {match && match.phase === 'BATTLE' && (
        <BattleScreen
          match={match}
          reduceMotion={settings.reduceMotion}
          onPause={handlePause}
          onBasicAttack={handlePlayerBasicAttack}
          onUseRadar={handlePlayerRadar}
          onUseCamouflage={handlePlayerCamouflage}
          onUseShield={handlePlayerShield}
          onUseDigitalPulse={handlePlayerDigitalPulse}
          onDoubleActionStep={handlePlayerDoubleStep}
        />
      )}

      {match && match.phase === 'RESULTS' && (
        <ResultsScreen
          match={match}
          onPlayAgain={handleRestartMatch}
          onBackToMenu={handleExitToMenu}
        />
      )}

      {isPaused && (
        <PauseModal
          settings={settings}
          onUpdateSettings={setSettings}
          onResume={handleResume}
          onRestart={handleRestartMatch}
          onExitToMenu={handleExitToMenu}
        />
      )}

      {activeModal === 'howToPlay' && (
        <HowToPlayModal onClose={() => setActiveModal(null)} />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={settings}
          onUpdate={setSettings}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'stats' && (
        <StatsModal
          stats={stats}
          onReset={() => setStats(resetStats())}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}
