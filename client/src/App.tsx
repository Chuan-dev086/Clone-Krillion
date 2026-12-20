import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { getTodayDive, submitDiveAnswer } from './api/dive';
import type { DiveAnswerResult, DivePrompt, Tier } from './types/dive';
import './App.css';

const QUESTION_MS = 25_000;
const METERS_PER_POINT = 10;
const MAX_DEPTH_METERS = 7_000;
const TOTAL_BARS = 6;

type Phase = 'answering' | 'feedback' | 'summary';
type CopyStatus = 'idle' | 'copied' | 'failed';

const TIER_DISPLAY: Record<Tier, { emoji: string; rank: number; tone: string }> = {
  Plankton: { emoji: '🦠', rank: 1, tone: 'plankton' },
  'Too Clever': { emoji: '🧠', rank: 2, tone: 'clever' },
  Schooler: { emoji: '🐟', rank: 3, tone: 'schooler' },
  Rare: { emoji: '💎', rank: 4, tone: 'rare' },
  'Deep Cut': { emoji: '🦑', rank: 5, tone: 'deep-cut' },
  'One in a Krillion': { emoji: '🐋', rank: 6, tone: 'krillion' },
  Missed: { emoji: '🫧', rank: 0, tone: 'missed' },
};

const OCEAN_ZONES = [
  { name: 'Sunlight Zone', min: 0, max: 1_000, tone: 'sunlight' },
  { name: 'Twilight Zone', min: 1_001, max: 2_500, tone: 'twilight' },
  { name: 'Midnight Zone', min: 2_501, max: 4_500, tone: 'midnight' },
  { name: 'Abyssal Zone', min: 4_501, max: 6_000, tone: 'abyssal' },
  { name: 'Hadal Trench', min: 6_001, max: 7_000, tone: 'hadal' },
] as const;

const BUBBLES = [
  { left: '6%', size: 8, duration: 11, delay: -2 },
  { left: '14%', size: 14, duration: 14, delay: -7 },
  { left: '22%', size: 6, duration: 9, delay: -4 },
  { left: '31%', size: 11, duration: 13, delay: -9 },
  { left: '40%', size: 7, duration: 10, delay: -1 },
  { left: '49%', size: 16, duration: 16, delay: -11 },
  { left: '58%', size: 9, duration: 12, delay: -5 },
  { left: '67%', size: 12, duration: 15, delay: -8 },
  { left: '75%', size: 6, duration: 9.5, delay: -3 },
  { left: '83%', size: 13, duration: 13.5, delay: -6 },
  { left: '90%', size: 8, duration: 11.5, delay: -10 },
  { left: '95%', size: 10, duration: 12.5, delay: -4.5 },
] as const;

const TIER_LINES: ReadonlyArray<{
  tier: Tier;
  label: string;
  points: number;
  meters: string;
  tone: string;
  top: number;
  duration: number;
}> = [
  { tier: 'Plankton', label: 'PLANKTON', points: 10, meters: '100m', tone: 'plankton', top: 12, duration: 1.1 },
  { tier: 'Too Clever', label: 'TOO CLEVER', points: 15, meters: '150m', tone: 'clever', top: 28, duration: 1.25 },
  { tier: 'Schooler', label: 'SCHOOLER', points: 30, meters: '300m', tone: 'schooler', top: 44, duration: 1.45 },
  { tier: 'Rare', label: 'UNCOMMON', points: 45, meters: '450m', tone: 'rare', top: 60, duration: 1.65 },
  { tier: 'Deep Cut', label: 'RARE', points: 60, meters: '600m', tone: 'deep-cut', top: 76, duration: 1.85 },
  { tier: 'One in a Krillion', label: 'ONE IN A KRILLION', points: 100, meters: '1,000m', tone: 'krillion', top: 92, duration: 2 },
];

const TIER_SUBTITLES: Record<Tier, string> = {
  Plankton: 'The answer everyone blurts out.',
  'Too Clever': 'Overthinking it just a little.',
  Schooler: 'Swimming right with the crowd.',
  Rare: 'Not the first thought on the dock.',
  'Deep Cut': 'Now we are getting somewhere dark.',
  'One in a Krillion': 'Absolute trench legend.',
  Missed: '',
};

const CAPSULE_BUBBLES = [
  { left: '22%', size: 5, delay: 0.05 },
  { left: '35%', size: 7, delay: 0.12 },
  { left: '48%', size: 4, delay: 0.02 },
  { left: '58%', size: 6, delay: 0.16 },
  { left: '68%', size: 5, delay: 0.09 },
  { left: '78%', size: 4, delay: 0.2 },
] as const;

function getZone(meters: number) {
  return OCEAN_ZONES.find((zone) => meters <= zone.max) ?? OCEAN_ZONES[OCEAN_ZONES.length - 1];
}

function formatMeters(meters: number): string {
  return meters.toLocaleString('en-US');
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

function tierBars(tier: Tier): string {
  const { rank } = TIER_DISPLAY[tier];
  return '▰'.repeat(rank) + '▱'.repeat(TOTAL_BARS - rank);
}

function buildSpoilerFreeText(results: DiveAnswerResult[], totalMeters: number): string {
  const zone = getZone(totalMeters);
  const tierLines = results.map((result) => {
    const { emoji } = TIER_DISPLAY[result.tier];
    return `${emoji} ${tierBars(result.tier)}`;
  });

  return [
    'Krillion Daily Dive — Spoiler-Free Result',
    ...tierLines,
    `Depth: ${formatMeters(totalMeters)} m / ${formatMeters(MAX_DEPTH_METERS)} m (${zone.name})`,
  ].join('\n');
}

function App() {
  const [prompts, setPrompts] = useState<DivePrompt[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [phase, setPhase] = useState<Phase>('answering');
  const [feedbackStage, setFeedbackStage] = useState<'drop' | 'reveal'>('drop');
  const [current, setCurrent] = useState(0);
  const [results, setResults] = useState<DiveAnswerResult[]>([]);
  const [answer, setAnswer] = useState('');
  const [timeLeftMs, setTimeLeftMs] = useState(QUESTION_MS);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');
  const [isDiving, setIsDiving] = useState(false);
  const [zoneBanner, setZoneBanner] = useState<string | null>(null);
  const [displayMeters, setDisplayMeters] = useState(0);

  // Single-flight guard so rapid clicks or the timeout cannot double-submit.
  const submittingRef = useRef(false);
  const displayMetersRef = useRef(0);
  const divingTimerRef = useRef<number | null>(null);
  const bannerTimerRef = useRef<number | null>(null);
  const stageTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    getTodayDive()
      .then((data) => {
        if (!cancelled) {
          setPrompts(data);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(getErrorMessage(error, "Could not load today's dive."));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const submitCurrent = useCallback(
    async (rawAnswer: string, timedOut: boolean) => {
      const prompt = prompts?.[current];
      if (!prompt || submittingRef.current) {
        return;
      }

      const submittedAnswer = timedOut ? '' : rawAnswer.trim();
      submittingRef.current = true;
      setSubmitting(true);
      setSubmitError(null);

      try {
        const response = await submitDiveAnswer({
          promptId: prompt.id,
          answer: submittedAnswer,
          timedOut,
        });

        const prevMeters = results.reduce((sum, result) => sum + result.points, 0) * METERS_PER_POINT;
        const nextMeters = prevMeters + response.metersAdded;

        if (response.metersAdded > 0) {
          setIsDiving(true);
          if (divingTimerRef.current !== null) {
            window.clearTimeout(divingTimerRef.current);
          }
          divingTimerRef.current = window.setTimeout(() => {
            setIsDiving(false);
            divingTimerRef.current = null;
          }, 1000);

          const prevZone = getZone(prevMeters);
          const nextZone = getZone(nextMeters);
          if (nextZone.name !== prevZone.name) {
            setZoneBanner(`↓ Entering ${nextZone.name}`);
            if (bannerTimerRef.current !== null) {
              window.clearTimeout(bannerTimerRef.current);
            }
            bannerTimerRef.current = window.setTimeout(() => {
              setZoneBanner(null);
              bannerTimerRef.current = null;
            }, 2200);
          }
        }

        if (stageTimerRef.current !== null) {
          window.clearTimeout(stageTimerRef.current);
          stageTimerRef.current = null;
        }
        const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        if (response.valid && !reducedMotion) {
          const targetLine = TIER_LINES.find((line) => line.tier === response.tier);
          setFeedbackStage('drop');
          stageTimerRef.current = window.setTimeout(() => {
            setFeedbackStage('reveal');
            stageTimerRef.current = null;
          }, Math.round((targetLine?.duration ?? 1.6) * 1000) + 350);
        } else {
          setFeedbackStage('reveal');
        }

        setResults((previous) => [
          ...previous,
          {
            ...response,
            promptId: prompt.id,
            category: prompt.category,
            answer: submittedAnswer,
            timedOut,
          },
        ]);
        setPhase('feedback');
      } catch (error) {
        setSubmitError(getErrorMessage(error, 'Could not submit your answer. Please try again.'));
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [current, prompts, results],
  );

  useEffect(() => {
    if (phase !== 'answering' || !prompts?.[current]) {
      return;
    }

    const deadline = Date.now() + QUESTION_MS;
    let timeoutStarted = false;

    const tick = () => {
      const remaining = Math.max(0, deadline - Date.now());
      setTimeLeftMs(remaining);

      if (remaining === 0 && !timeoutStarted) {
        timeoutStarted = true;
        void submitCurrent('', true);
      }
    };

    const interval = window.setInterval(tick, 100);
    return () => window.clearInterval(interval);
  }, [current, phase, prompts, submitCurrent]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (timeLeftMs <= 0 || !answer.trim()) {
      return;
    }
    void submitCurrent(answer, false);
  };

  const handleRetry = () => {
    void submitCurrent(answer, timeLeftMs <= 0);
  };

  const revealAnswer = () => {
    if (stageTimerRef.current !== null) {
      window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
    setFeedbackStage('reveal');
  };

  const handleNext = () => {
    if (!prompts) {
      return;
    }

    if (stageTimerRef.current !== null) {
      window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
    setFeedbackStage('drop');

    if (current + 1 >= prompts.length) {
      setPhase('summary');
      return;
    }

    setAnswer('');
    setSubmitError(null);
    setTimeLeftMs(QUESTION_MS);
    setCurrent((value) => value + 1);
    setPhase('answering');
  };

  const handleReload = () => {
    if (stageTimerRef.current !== null) {
      window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = null;
    }
    setFeedbackStage('drop');
    setPrompts(null);
    setLoadError(null);
    setPhase('answering');
    setCurrent(0);
    setResults([]);
    setAnswer('');
    setSubmitError(null);
    setTimeLeftMs(QUESTION_MS);
    setCopyStatus('idle');
    setIsDiving(false);
    setZoneBanner(null);
    setDisplayMeters(0);
    displayMetersRef.current = 0;
    setReloadKey((key) => key + 1);
  };

  const handleCopy = async () => {
    const text = buildSpoilerFreeText(results, totalMeters);
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  };

  const currentPrompt = prompts?.[current];
  const currentResult = phase === 'feedback' ? results[results.length - 1] : undefined;
  const totalPoints = results.reduce((sum, result) => sum + result.points, 0);
  const totalMeters = totalPoints * METERS_PER_POINT;
  const depthPercent = Math.min(100, (totalMeters / MAX_DEPTH_METERS) * 100);
  const depthRatio = Math.min(1, totalMeters / MAX_DEPTH_METERS);
  const currentZone = getZone(totalMeters);
  const shellStyle = { '--depth-ratio': depthRatio } as CSSProperties;
  const timerPercent = Math.max(0, Math.min(100, (timeLeftMs / QUESTION_MS) * 100));
  const secondsLeft = Math.ceil(timeLeftMs / 1000);

  useEffect(() => {
    const from = displayMetersRef.current;
    const to = totalMeters;
    if (from === to) {
      return;
    }

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || to === 0) {
      displayMetersRef.current = to;
      setDisplayMeters(to);
      return;
    }

    const durationMs = 600;
    const start = performance.now();
    let frameId = 0;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(from + (to - from) * eased);
      displayMetersRef.current = next;
      setDisplayMeters(next);

      if (progress < 1) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frameId);
  }, [totalMeters]);

  useEffect(() => {
    return () => {
      if (divingTimerRef.current !== null) {
        window.clearTimeout(divingTimerRef.current);
      }
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      if (stageTimerRef.current !== null) {
        window.clearTimeout(stageTimerRef.current);
      }
    };
  }, []);

  const rulerStart = Math.max(0, Math.floor((displayMeters - 200) / 100) * 100);
  const rulerMarks = Array.from({ length: 9 }, (_, index) => rulerStart + index * 100);

  const atmosphereLayer = (
    <>
      <div className="god-rays" aria-hidden="true" />
      <aside className="depth-ruler" aria-hidden="true">
        {rulerMarks.map((mark) => {
          const offsetPx = (mark - displayMeters) * 0.42;
          return (
            <div
              key={mark}
              className="ruler-tick"
              style={{ transform: `translateY(${offsetPx}px)` }}
            >
              <span>{mark === 0 ? '0m' : `-${mark}m`}</span>
            </div>
          );
        })}
      </aside>
    </>
  );

  const bubblesLayer = (
    <div className={isDiving ? 'bubbles is-diving' : 'bubbles'} aria-hidden="true">
      {BUBBLES.map((bubble) => (
        <span
          key={bubble.left}
          className="bubble"
          style={
            {
              left: bubble.left,
              width: `${bubble.size}px`,
              height: `${bubble.size}px`,
              '--bubble-duration': `${bubble.duration}s`,
              animationDelay: `${bubble.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );

  if (prompts === null) {
    return (
      <main className="app-shell">
        <div className="ocean-glow" aria-hidden="true" />
        <section className="panel status-panel" aria-live="polite">
          {loadError ? (
            <>
              <p className="eyebrow">Daily Dive</p>
              <h1>Couldn&apos;t reach the depths</h1>
              <p className="status-copy" role="alert">{loadError}</p>
              <button className="primary-button" type="button" onClick={handleReload}>
                Try again
              </button>
            </>
          ) : (
            <>
              <div className="sonar" aria-hidden="true" />
              <p className="eyebrow">Daily Dive</p>
              <h1>Descending to the dive site…</h1>
              <p className="status-copy">Loading today&apos;s seven prompts.</p>
            </>
          )}
        </section>
      </main>
    );
  }

  if (prompts.length === 0) {
    return (
      <main className="app-shell">
        <div className="ocean-glow" aria-hidden="true" />
        <section className="panel status-panel">
          <p className="eyebrow">Daily Dive</p>
          <h1>No prompts have surfaced yet</h1>
          <p className="status-copy">The dive site is empty, so there is nothing to play right now.</p>
          <button className="primary-button" type="button" onClick={handleReload}>
            Reload dive
          </button>
        </section>
      </main>
    );
  }

  if (phase === 'summary') {
    return (
      <main className="app-shell" style={shellStyle}>
        <div className="ocean-glow" aria-hidden="true" />
        {bubblesLayer}
        <div className="dive-layout">
          <header className="dive-header">
            <div>
              <p className="eyebrow">Dive complete</p>
              <h1>Your descent, logged</h1>
            </div>
            <div className="depth-chip">
              <span>{currentZone.name}</span>
              <strong>{formatMeters(displayMeters)} m</strong>
            </div>
          </header>

          <section className="panel summary-panel">
            <div className="summary-top">
              <div>
                <p className="summary-label">Final score</p>
                <p className="summary-score">
                  {totalPoints} <span>pts</span>
                </p>
                <span className={`zone-badge zone-${currentZone.tone}`}>{currentZone.name}</span>
              </div>
              <div className="summary-actions">
                <button className="primary-button" type="button" onClick={() => void handleCopy()}>
                  {copyStatus === 'copied'
                    ? 'Copied!'
                    : copyStatus === 'failed'
                      ? 'Copy failed — retry'
                      : 'Copy Spoiler-Free Result'}
                </button>
                <button className="ghost-button" type="button" onClick={handleReload}>
                  Dive again
                </button>
              </div>
            </div>

            {copyStatus === 'failed' && (
              <p className="inline-error" role="alert">
                Clipboard access was blocked. Please allow clipboard access and try again.
              </p>
            )}
            {copyStatus === 'copied' && (
              <p className="inline-success" role="status">
                Spoiler-free result copied to your clipboard.
              </p>
            )}

            <ol className="result-list">
              {results.map((result, index) => {
                const tier = TIER_DISPLAY[result.tier];
                return (
                  <li className="result-row" key={result.promptId}>
                    <div className="result-head">
                      <span className="result-number">{index + 1}</span>
                      <div>
                        <p className="result-category">{result.category}</p>
                        <p className="result-answer">
                          Your answer:{' '}
                          <strong>{result.timedOut ? 'Time ran out' : result.answer || '—'}</strong>
                        </p>
                      </div>
                      <span className={`tier-badge tier-${tier.tone}`}>
                        {tier.emoji} {result.tier}
                      </span>
                    </div>
                    <div className="result-stats">
                      <span>{result.points} pts</span>
                      <span>+{formatMeters(result.metersAdded)} m</span>
                    </div>
                    {result.sampleRareAnswers.length > 0 && (
                      <p className="rare-samples">
                        <span>Rare answers:</span> {result.sampleRareAnswers.join(' · ')}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      </main>
    );
  }

  const isFeedback = phase === 'feedback' && currentResult !== undefined;
  const isDropStage = isFeedback && currentResult.valid && feedbackStage === 'drop';
  const timerDanger = secondsLeft <= 5;

  return (
    <main className="app-shell" style={shellStyle}>
      <div className="ocean-glow" aria-hidden="true" />
      {atmosphereLayer}
      {bubblesLayer}
      <div className="dive-layout">
        {zoneBanner && (
          <div className={`zone-banner zone-${currentZone.tone}`} role="status" aria-live="polite">
            {zoneBanner}
          </div>
        )}
        <header className="hud-bar" aria-label="Dive status">
          <div className="hud-box">
            <span>Depth</span>
            <strong>{formatMeters(displayMeters)}m</strong>
          </div>
          <div className="hud-center">
            <div className="hud-pips" aria-hidden="true">
              {prompts.map((promptItem, index) => (
                <span
                  key={promptItem.id}
                  className={
                    index < current
                      ? 'hud-pip done'
                      : index === current
                        ? 'hud-pip active'
                        : 'hud-pip'
                  }
                />
              ))}
            </div>
            <p className="hud-prompt-label">
              Prompt {current + 1} of {prompts.length}
            </p>
          </div>
          <div className="hud-box hud-box-right">
            <span>Score</span>
            <strong>{totalPoints}</strong>
          </div>
        </header>

        {!isDropStage && (
          <section className="panel depth-panel" aria-label="Diving depth meter">
          <div className="depth-header">
            <span className={`zone-badge zone-${currentZone.tone}`}>{currentZone.name}</span>
            <span className="depth-range">
              {formatMeters(displayMeters)} m / {formatMeters(MAX_DEPTH_METERS)} m
            </span>
          </div>
          <div
            className="depth-track"
            role="progressbar"
            aria-label="Depth descended"
            aria-valuemin={0}
            aria-valuemax={MAX_DEPTH_METERS}
            aria-valuenow={totalMeters}
          >
            <div className="depth-fill" style={{ width: `${depthPercent}%` }} />
          </div>
          <div className="zone-markers" aria-hidden="true">
            {OCEAN_ZONES.map((zone) => (
              <span
                key={zone.name}
                className={zone.name === currentZone.name ? 'zone-marker active' : 'zone-marker'}
              >
                {zone.name.replace(' Zone', '')}
              </span>
            ))}
          </div>
          </section>
        )}

        {!isFeedback ? (
          <section key={current} className="panel question-panel">
            <div className="question-topline">
              <span className="question-count">
                Question {current + 1} / {prompts.length}
              </span>
              <span
                className={timerDanger ? 'timer-readout timer-danger' : 'timer-readout'}
                aria-label={`${secondsLeft} seconds remaining`}
              >
                {secondsLeft}s
              </span>
            </div>
            <div
              className={timerDanger ? 'timer-track timer-track-danger' : 'timer-track'}
              role="progressbar"
              aria-label="Time remaining"
              aria-valuemin={0}
              aria-valuemax={QUESTION_MS}
              aria-valuenow={Math.round(timeLeftMs)}
            >
              <div className="timer-fill" style={{ width: `${timerPercent}%` }} />
            </div>

            <p className="prompt-label">Name something that fits:</p>
            <h2 className="prompt-category">{currentPrompt?.category}</h2>

            <form className="answer-form" onSubmit={handleSubmit}>
              <label className="sr-only" htmlFor="answer-input">
                Your answer
              </label>
              <input
                id="answer-input"
                className="answer-input"
                type="text"
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder="Type your answer…"
                autoComplete="off"
                autoFocus
                maxLength={80}
                disabled={submitting || timeLeftMs <= 0}
              />
              <button
                className="primary-button"
                type="submit"
                disabled={submitting || timeLeftMs <= 0 || !answer.trim()}
              >
                {submitting ? 'Judging answer...' : 'Submit'}
              </button>
            </form>

            {submitError && (
              <div className="inline-error error-row" role="alert">
                <span>{submitError}</span>
                <button className="text-button" type="button" onClick={handleRetry} disabled={submitting}>
                  Retry
                </button>
              </div>
            )}

            <p className="question-hint">
              Blank answers and timeouts score 0. Valid answers climb the rarity tiers.
            </p>
          </section>
        ) : currentResult.valid ? (
          feedbackStage === 'drop' ? (
            <section
              className="dive-feedback dive-feedback-drop"
              aria-live="polite"
              role="button"
              tabIndex={0}
              aria-label="Answer diving. Click or press Enter to skip to the result."
              onClick={revealAnswer}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  revealAnswer();
                }
              }}
            >
              <div className="dive-feedback-head">
                <p className="prompt-label">
                  {currentPrompt?.category} · <span className="dive-feedback-status">Valid answer</span>
                </p>
                <span className={`zone-badge zone-${currentZone.tone}`}>{currentZone.name}</span>
              </div>

              {(() => {
                const targetLine = TIER_LINES.find((line) => line.tier === currentResult.tier) ?? TIER_LINES[0];
                return (
                  <div className="tier-stage tier-stage-open">
                    <div
                      className="tier-track"
                      style={
                        {
                          '--target-y': `${targetLine.top}%`,
                          '--drop-duration': `${targetLine.duration}s`,
                        } as CSSProperties
                      }
                    >
                      {TIER_LINES.map((line) => (
                        <div
                          key={line.tier}
                          className={`tier-line tier-${line.tone}${currentResult.tier === line.tier ? ' active' : ''}`}
                          style={{ top: `${line.top}%` }}
                        >
                          <span>
                            {line.label} · {line.points} ({line.meters})
                          </span>
                        </div>
                      ))}
                      <div
                        key={`${currentResult.promptId}-capsule`}
                        className={`answer-capsule tier-${TIER_DISPLAY[currentResult.tier].tone}`}
                      >
                        <div className="capsule-bubbles" aria-hidden="true">
                          {CAPSULE_BUBBLES.map((bubble) => (
                            <span
                              key={bubble.left}
                              style={{
                                left: bubble.left,
                                width: `${bubble.size}px`,
                                height: `${bubble.size}px`,
                                animationDelay: `${bubble.delay}s`,
                              }}
                            />
                          ))}
                        </div>
                        <strong>
                          &quot;{currentResult.answer.toUpperCase()}&quot;
                          <span className="capsule-arrow" aria-hidden="true">▼</span>
                        </strong>
                        <span className="capsule-readout">
                          +{currentResult.points} pts · ↓ {formatMeters(currentResult.metersAdded)}m
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </section>
          ) : (
            <section
              key={`${currentResult.promptId}-reveal`}
              className={`tier-reveal tier-${TIER_DISPLAY[currentResult.tier].tone}`}
              aria-live="polite"
            >
              <span className="reveal-bubble" aria-hidden="true" />
              <p className="reveal-kicker">{currentPrompt?.category}</p>
              <h2 className="reveal-title">
                {TIER_LINES.find((line) => line.tier === currentResult.tier)?.label ?? currentResult.tier}
              </h2>
              <p className="reveal-answer">&quot;{currentResult.answer}&quot;</p>
              <p className="reveal-readout">
                +{currentResult.points} PTS · sink {formatMeters(currentResult.metersAdded)}m
              </p>
              <p className="reveal-subtitle">{TIER_SUBTITLES[currentResult.tier]}</p>
              <button className="descend-button" type="button" onClick={handleNext} autoFocus>
                DESCEND ▼
              </button>
            </section>
          )
        ) : (
          <section className="panel feedback-panel" aria-live="polite">
            <div className="question-topline">
              <span className="question-count">
                Question {current + 1} / {prompts.length}
              </span>
              <span className="feedback-status">
                {currentResult.timedOut ? 'Time expired' : currentResult.valid ? 'Valid answer' : 'No match'}
              </span>
            </div>

            <p className="prompt-label">{currentPrompt?.category}</p>
            <p className="feedback-answer">
              {currentResult.timedOut ? (
                'You ran out of time.'
              ) : (
                <>
                  You answered: <strong>{currentResult.answer || '—'}</strong>
                </>
              )}
            </p>

            <div className={`tier-card tier-${TIER_DISPLAY[currentResult.tier].tone}`}>
              <div className="tier-card-main">
                <span className="tier-emoji" aria-hidden="true">
                  {TIER_DISPLAY[currentResult.tier].emoji}
                </span>
                <div>
                  <p className="tier-caption">Rarity tier</p>
                  <h2 className="tier-name">{currentResult.tier}</h2>
                </div>
              </div>
              <div className="tier-points">
                <strong>{currentResult.points}</strong>
                <span>pts</span>
                <small className="depth-gained">
                  {currentResult.metersAdded > 0
                    ? `↓ +${formatMeters(currentResult.metersAdded)} m`
                    : '0 m'}
                </small>
                <span className={`zone-badge zone-${currentZone.tone}`}>{currentZone.name}</span>
              </div>
            </div>

            <div className="tier-stage" aria-hidden="true">
              {TIER_LINES.map((line) => (
                <div
                  key={line.tier}
                  className={`tier-line tier-${line.tone}${currentResult.tier === line.tier ? ' active' : ''}`}
                  style={{ top: `${line.top}%` }}
                >
                  <span>
                    {line.tier} · {line.points}
                  </span>
                </div>
              ))}
            </div>

            {currentResult.sampleRareAnswers.length > 0 && (
              <div className="samples">
                <p className="samples-title">Rare answers for this prompt</p>
                <ul className="sample-list">
                  {currentResult.sampleRareAnswers.map((sample) => (
                    <li key={sample}>{sample}</li>
                  ))}
                </ul>
              </div>
            )}

            <button className="primary-button next-button" type="button" onClick={handleNext} autoFocus>
              {current + 1 >= prompts.length ? 'See dive summary' : 'Next question'}
            </button>
          </section>
        )}
      </div>
    </main>
  );
}

export default App;
