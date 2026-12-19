import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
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
  const tierLines = results.map((result) => {
    const { emoji } = TIER_DISPLAY[result.tier];
    return `${emoji} ${tierBars(result.tier)}`;
  });

  return [
    'Krillion Daily Dive — Spoiler-Free Result',
    ...tierLines,
    `Depth: ${formatMeters(totalMeters)} m / ${formatMeters(MAX_DEPTH_METERS)} m`,
  ].join('\n');
}

function App() {
  const [prompts, setPrompts] = useState<DivePrompt[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [phase, setPhase] = useState<Phase>('answering');
  const [current, setCurrent] = useState(0);
  const [results, setResults] = useState<DiveAnswerResult[]>([]);
  const [answer, setAnswer] = useState('');
  const [timeLeftMs, setTimeLeftMs] = useState(QUESTION_MS);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');

  // Single-flight guard so rapid clicks or the timeout cannot double-submit.
  const submittingRef = useRef(false);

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
    [current, prompts],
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

  const handleNext = () => {
    if (!prompts) {
      return;
    }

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

  const handleRestart = () => {
    setCurrent(0);
    setResults([]);
    setAnswer('');
    setSubmitError(null);
    setTimeLeftMs(QUESTION_MS);
    setCopyStatus('idle');
    setPhase('answering');
  };

  const handleReload = () => {
    setPrompts(null);
    setLoadError(null);
    setPhase('answering');
    setCurrent(0);
    setResults([]);
    setAnswer('');
    setSubmitError(null);
    setTimeLeftMs(QUESTION_MS);
    setCopyStatus('idle');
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
  const timerPercent = Math.max(0, Math.min(100, (timeLeftMs / QUESTION_MS) * 100));
  const secondsLeft = Math.ceil(timeLeftMs / 1000);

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
      <main className="app-shell">
        <div className="ocean-glow" aria-hidden="true" />
        <div className="dive-layout">
          <header className="dive-header">
            <div>
              <p className="eyebrow">Dive complete</p>
              <h1>Your descent, logged</h1>
            </div>
            <div className="depth-chip">
              <span>Total depth</span>
              <strong>{formatMeters(totalMeters)} m</strong>
            </div>
          </header>

          <section className="panel summary-panel">
            <div className="summary-top">
              <div>
                <p className="summary-label">Final score</p>
                <p className="summary-score">
                  {totalPoints} <span>pts</span>
                </p>
              </div>
              <div className="summary-actions">
                <button className="primary-button" type="button" onClick={() => void handleCopy()}>
                  {copyStatus === 'copied'
                    ? 'Copied!'
                    : copyStatus === 'failed'
                      ? 'Copy failed — retry'
                      : 'Copy Spoiler-Free Result'}
                </button>
                <button className="ghost-button" type="button" onClick={handleRestart}>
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
  const timerDanger = secondsLeft <= 5;

  return (
    <main className="app-shell">
      <div className="ocean-glow" aria-hidden="true" />
      <div className="dive-layout">
        <header className="dive-header">
          <div>
            <p className="eyebrow">Daily Dive</p>
            <h1>Krillion Deep-Sea Trivia</h1>
          </div>
          <div className="depth-chip">
            <span>Depth</span>
            <strong>{formatMeters(totalMeters)} m</strong>
          </div>
        </header>

        <section className="panel depth-panel" aria-label="Depth progress">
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
          <div className="depth-scale">
            <span>0 m</span>
            <span>{formatMeters(totalMeters)} m descended</span>
            <span>{formatMeters(MAX_DEPTH_METERS)} m</span>
          </div>
        </section>

        {!isFeedback ? (
          <section className="panel question-panel">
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
                <small>+{formatMeters(currentResult.metersAdded)} m</small>
              </div>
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
