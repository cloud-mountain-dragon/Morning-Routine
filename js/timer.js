(function (MF) {
/**
 * WorkoutTimer
 * Drift-free timestamp-based state machine for Morning Flow:
 * IDLE -> PREP -> ACTIVE <-> TRANSITION -> COMPLETE
 */
class WorkoutTimer {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.exercises = [];
    this.transitionSeconds = 10;

    this.state = 'idle'; // 'idle' | 'prep' | 'active' | 'transition' | 'complete'
    this.isPaused = false;
    this.currentIndex = 0;

    this.phaseDurationMs = 0;
    this.remainingMs = 0;
    this.lastTimestamp = 0;
    this.halfwayTriggered = false;
    this.lastCountdownCue = null;

    this.rafId = null;
    this.fallbackIntervalId = null;
  }

  setRoutine({ exercises, transitionSeconds }) {
    this.exercises = Array.isArray(exercises) ? exercises : [];
    this.transitionSeconds = Math.max(0, Number(transitionSeconds) || 0);
    if (this.currentIndex >= this.exercises.length) {
      this.currentIndex = Math.max(0, this.exercises.length - 1);
    }
  }

  start() {
    if (!this.exercises.length) return;
    this.currentIndex = 0;
    this.isPaused = false;

    if (this.transitionSeconds > 0) {
      this._enterPhase('prep', this.transitionSeconds);
    } else {
      this._enterPhase('active', this.exercises[0].duration);
    }
    this._startLoop();
  }

  pause() {
    if (this.state === 'idle' || this.state === 'complete' || this.isPaused) return;
    this._step(performance.now());
    this.isPaused = true;
    this._stopLoop();
    this._emitTick();
    this.callbacks.onPauseChange?.(true);
  }

  resume() {
    if (this.state === 'idle' || this.state === 'complete' || !this.isPaused) return;
    this.isPaused = false;
    this.lastTimestamp = performance.now();
    this._startLoop();
    this._emitTick();
    this.callbacks.onPauseChange?.(false);
  }

  togglePause() {
    if (this.isPaused) {
      this.resume();
    } else {
      this.pause();
    }
  }

  skip() {
    if (this.state === 'idle' || this.state === 'complete') return;

    if (this.state === 'prep' || this.state === 'transition') {
      const exercise = this.exercises[this.currentIndex];
      this._enterPhase('active', exercise.duration);
    } else if (this.state === 'active') {
      if (this.currentIndex < this.exercises.length - 1) {
        this.currentIndex += 1;
        if (this.transitionSeconds > 0) {
          this._enterPhase('transition', this.transitionSeconds);
        } else {
          this._enterPhase('active', this.exercises[this.currentIndex].duration);
        }
      } else {
        this._finishWorkout();
        return;
      }
    }

    if (!this.isPaused) {
      this.lastTimestamp = performance.now();
      this._startLoop();
    }
  }

  previous() {
    if (this.state === 'idle' || this.state === 'complete') return;

    const elapsedMs = this.phaseDurationMs - this.remainingMs;
    if (this.state === 'active' && elapsedMs > 3000) {
      // Restart current exercise if more than 3 seconds into it
      this._enterPhase('active', this.exercises[this.currentIndex].duration);
    } else if (this.currentIndex > 0) {
      this.currentIndex -= 1;
      this._enterPhase('active', this.exercises[this.currentIndex].duration);
    } else {
      // At first exercise: return to initial prep or restart exercise 1
      if (this.transitionSeconds > 0) {
        this._enterPhase('prep', this.transitionSeconds);
      } else {
        this._enterPhase('active', this.exercises[0].duration);
      }
    }

    if (!this.isPaused) {
      this.lastTimestamp = performance.now();
      this._startLoop();
    }
  }

  reset() {
    this._stopLoop();
    this.state = 'idle';
    this.isPaused = false;
    this.currentIndex = 0;
    this.phaseDurationMs = 0;
    this.remainingMs = 0;
    this.halfwayTriggered = false;
    this.lastCountdownCue = null;
    this.callbacks.onReset?.();
  }

  _enterPhase(newState, durationSeconds) {
    this.state = newState;
    this.phaseDurationMs = Math.max(1, durationSeconds) * 1000;
    this.remainingMs = this.phaseDurationMs;
    this.halfwayTriggered = false;
    this.lastCountdownCue = null;
    this.lastTimestamp = performance.now();

    const exercise = this.exercises[this.currentIndex];
    const nextExercise = this.exercises[this.currentIndex + 1] || null;

    this.callbacks.onPhaseStart?.({
      state: this.state,
      index: this.currentIndex,
      total: this.exercises.length,
      exercise,
      nextExercise,
      durationSeconds
    });

    this._emitTick();
  }

  _finishWorkout() {
    this._stopLoop();
    this.state = 'complete';
    this.isPaused = false;
    this.remainingMs = 0;

    const totalActiveSeconds = this.exercises.reduce((sum, ex) => sum + ex.duration, 0);
    const totalSessionSeconds = totalActiveSeconds + this.exercises.length * this.transitionSeconds;

    this.callbacks.onComplete?.({
      totalExercises: this.exercises.length,
      totalActiveSeconds,
      totalSessionSeconds
    });
  }

  _startLoop() {
    this._stopLoop();
    this.lastTimestamp = performance.now();

    const frame = (now) => {
      if (this.isPaused || this.state === 'idle' || this.state === 'complete') return;
      this._step(now);
      this.rafId = requestAnimationFrame(frame);
    };

    this.rafId = requestAnimationFrame(frame);
    // Background-safe fallback tick if browser pauses rAF
    this.fallbackIntervalId = setInterval(() => {
      if (!this.isPaused && this.state !== 'idle' && this.state !== 'complete') {
        this._step(performance.now());
      }
    }, 250);
  }

  _stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.fallbackIntervalId !== null) {
      clearInterval(this.fallbackIntervalId);
      this.fallbackIntervalId = null;
    }
  }

  _step(now) {
    const delta = Math.max(0, now - this.lastTimestamp);
    this.lastTimestamp = now;
    this.remainingMs = Math.max(0, this.remainingMs - delta);

    const exercise = this.exercises[this.currentIndex];

    // Emit 3-2-1 countdown acoustic cue during prep/transition phases
    if (this.state === 'prep' || this.state === 'transition') {
      const displaySec = Math.ceil(this.remainingMs / 1000);
      if (displaySec >= 1 && displaySec <= 3 && displaySec !== this.lastCountdownCue) {
        this.lastCountdownCue = displaySec;
        this.callbacks.onCountdownTick?.({
          secondsRemaining: displaySec,
          state: this.state,
          exercise
        });
      }
    }

    // Check halfway switch cue for unilateral moves
    if (
      this.state === 'active' &&
      exercise &&
      exercise.unilateral &&
      !this.halfwayTriggered &&
      this.phaseDurationMs >= 10000 &&
      this.remainingMs <= this.phaseDurationMs / 2 &&
      this.remainingMs > 0
    ) {
      this.halfwayTriggered = true;
      this.callbacks.onHalfway?.({
        index: this.currentIndex,
        exercise
      });
    }

    this._emitTick();

    if (this.remainingMs <= 0) {
      this._advanceNaturally();
    }
  }

  _advanceNaturally() {
    if (this.state === 'prep' || this.state === 'transition') {
      const exercise = this.exercises[this.currentIndex];
      this._enterPhase('active', exercise.duration);
    } else if (this.state === 'active') {
      const isLast = this.currentIndex >= this.exercises.length - 1;
      this.callbacks.onExerciseEnd?.({
        index: this.currentIndex,
        exercise: this.exercises[this.currentIndex],
        isLast
      });

      if (isLast) {
        this._finishWorkout();
      } else {
        this.currentIndex += 1;
        if (this.transitionSeconds > 0) {
          this._enterPhase('transition', this.transitionSeconds);
        } else {
          this._enterPhase('active', this.exercises[this.currentIndex].duration);
        }
      }
    }
  }

  _emitTick() {
    const exercise = this.exercises[this.currentIndex] || null;
    const nextExercise = this.exercises[this.currentIndex + 1] || null;
    const progress = this.phaseDurationMs > 0 ? 1 - this.remainingMs / this.phaseDurationMs : 0;

    this.callbacks.onTick?.({
      state: this.state,
      isPaused: this.isPaused,
      index: this.currentIndex,
      total: this.exercises.length,
      exercise,
      nextExercise,
      remainingMs: this.remainingMs,
      phaseDurationMs: this.phaseDurationMs,
      progress: Math.min(1, Math.max(0, progress)),
      halfwayTriggered: this.halfwayTriggered
    });
  }
}

MF.WorkoutTimer = WorkoutTimer;
})(window.MorningFlow = window.MorningFlow || {});
