(function (MF) {
const { MorningAudioEngine, RoutineEditor, WorkoutTimer, WakeLockManager } = MF;
const {
  computeTotalSeconds,
  formatDuration,
  loadActiveRoutine,
  loadAmbientPreference,
  saveActiveRoutine,
  saveAmbientPreference
} = MF.storage;

const RING_RADIUS = 102;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

class MorningFlowApp {
  constructor() {
    this.routine = null;
    this.toastTimer = null;
    this.wasRunningBeforeEditor = false;

    // DOM References
    this.welcomeView = document.getElementById('welcomeView');
    this.sessionView = document.getElementById('sessionView');
    this.completeView = document.getElementById('completeView');
    this.sessionProgressWrap = document.getElementById('sessionProgressWrap');

    this.greetingText = document.getElementById('greetingText');
    this.summaryCount = document.getElementById('summaryCount');
    this.summaryDuration = document.getElementById('summaryDuration');
    this.summaryBuffer = document.getElementById('summaryBuffer');
    this.phaseChips = document.getElementById('phaseChips');

    this.sessionProgressFill = document.getElementById('sessionProgressFill');
    this.phaseBadge = document.getElementById('phaseBadge');
    this.stepCounter = document.getElementById('stepCounter');
    this.statePill = document.getElementById('statePill');
    this.exerciseName = document.getElementById('exerciseName');
    this.exerciseCue = document.getElementById('exerciseCue');
    this.timerRingProgress = document.getElementById('timerRingProgress');
    this.timerDigits = document.getElementById('timerDigits');
    this.timerSubLabel = document.getElementById('timerSubLabel');
    this.sideCuePill = document.getElementById('sideCuePill');
    this.upNextBar = document.getElementById('upNextBar');
    this.upNextName = document.getElementById('upNextName');

    this.completeMovesCount = document.getElementById('completeMovesCount');
    this.completeTotalTime = document.getElementById('completeTotalTime');

    this.ambientToggleBtn = document.getElementById('ambientToggleBtn');
    this.editBtn = document.getElementById('editBtn');
    this.beginFlowBtn = document.getElementById('beginFlowBtn');
    this.playPauseBtn = document.getElementById('playPauseBtn');
    this.playIcon = document.getElementById('playIcon');
    this.pauseIcon = document.getElementById('pauseIcon');
    this.prevBtn = document.getElementById('prevBtn');
    this.skipBtn = document.getElementById('skipBtn');
    this.resetBtn = document.getElementById('resetBtn');
    this.restartBtn = document.getElementById('restartBtn');
    this.backHomeBtn = document.getElementById('backHomeBtn');
    this.toastEl = document.getElementById('toast');

    // Initialize SVG ring stroke geometry
    this.timerRingProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
    this.timerRingProgress.style.strokeDashoffset = '0';

    // Core Subsystems (pure acoustic — no TTS voice)
    this.audio = new MorningAudioEngine();
    this.wakeLock = new WakeLockManager();

    this.timer = new WorkoutTimer({
      onPhaseStart: (payload) => this._handlePhaseStart(payload),
      onTick: (payload) => this._handleTick(payload),
      onCountdownTick: () => this.audio.playCountdownTap(),
      onHalfway: (payload) => this._handleHalfway(payload),
      onExerciseEnd: (payload) => this._handleExerciseEnd(payload),
      onPauseChange: (paused) => this._handlePauseChange(paused),
      onComplete: (stats) => this._handleComplete(stats),
      onReset: () => this._handleReset()
    });

    this.editor = new RoutineEditor({
      onSave: (updated) => this._handleRoutineSaved(updated),
      onClose: () => {
        if (this.wasRunningBeforeEditor && this.timer.state !== 'idle' && this.timer.state !== 'complete') {
          this.timer.resume();
        }
        this.wasRunningBeforeEditor = false;
      },
      onToast: (msg) => this.showToast(msg)
    });
  }

  async init() {
    this._setGreeting();

    const ambientPref = loadAmbientPreference();
    this.audio.setAmbientEnabled(ambientPref);
    this._syncAmbientButton(ambientPref);

    this.routine = await loadActiveRoutine();
    this.audio.setCustomAudioUrl(this.routine.ambientAudioUrl);
    this.timer.setRoutine(this.routine);
    this._renderWelcomeSummary();

    this._bindEvents();
    this._registerServiceWorker();
  }

  _setGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) {
      this.greetingText.textContent = 'Good Morning';
    } else if (hour < 17) {
      this.greetingText.textContent = 'Good Afternoon';
    } else {
      this.greetingText.textContent = 'Calm Movement';
    }
  }

  _renderWelcomeSummary() {
    if (!this.routine) return;
    const count = this.routine.exercises.length;
    const totalSec = computeTotalSeconds(this.routine);

    this.summaryCount.textContent = String(count);
    this.summaryDuration.textContent = formatDuration(totalSec);
    this.summaryBuffer.textContent = `${this.routine.transitionSeconds}s`;

    const phases = [];
    for (const ex of this.routine.exercises) {
      if (ex.phase && !phases.includes(ex.phase)) {
        phases.push(ex.phase);
      }
    }
    this.phaseChips.innerHTML = '';
    phases.slice(0, 5).forEach((phase) => {
      const chip = document.createElement('span');
      chip.className = 'phase-chip';
      chip.textContent = phase;
      this.phaseChips.appendChild(chip);
    });
  }

  _bindEvents() {
    this.beginFlowBtn.addEventListener('click', () => this._beginWorkout());
    this.restartBtn.addEventListener('click', () => this._beginWorkout());

    this.backHomeBtn.addEventListener('click', () => {
      this.audio.stopAmbient();
      this.wakeLock.release();
      this.timer.reset();
    });

    this.playPauseBtn.addEventListener('click', () => {
      this.audio.unlock();
      this.timer.togglePause();
    });

    this.skipBtn.addEventListener('click', () => {
      this.timer.skip();
    });

    this.prevBtn.addEventListener('click', () => {
      this.timer.previous();
    });

    this.resetBtn.addEventListener('click', () => {
      this.audio.stopAmbient();
      this.wakeLock.release();
      this.timer.reset();
      this.showToast('Session reset');
    });

    this.ambientToggleBtn.addEventListener('click', () => {
      const next = !this.audio.ambientEnabled;
      this.audio.unlock();
      this.audio.setAmbientEnabled(next);
      saveAmbientPreference(next);
      this._syncAmbientButton(next);

      if (next && this.timer.state !== 'idle' && !this.audio.isPlayingAmbient) {
        const mode = this.timer.state === 'active' ? 'active' : 'rest';
        this.audio.startAmbient(mode);
      }
      this.showToast(next ? 'Morning ambience on' : 'Morning ambience muted');
    });

    this.editBtn.addEventListener('click', () => {
      this.wasRunningBeforeEditor =
        this.timer.state !== 'idle' && this.timer.state !== 'complete' && !this.timer.isPaused;
      if (this.wasRunningBeforeEditor) {
        this.timer.pause();
      }
      this.editor.open(this.routine);
    });

    // Keyboard shortcuts on desktop when editor is closed
    document.addEventListener('keydown', (e) => {
      if (this.editor.isOpen) return;
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (this.timer.state === 'idle') {
          this._beginWorkout();
        } else if (this.timer.state !== 'complete') {
          this.timer.togglePause();
        }
      } else if (e.code === 'ArrowRight' && this.timer.state !== 'idle' && this.timer.state !== 'complete') {
        e.preventDefault();
        this.timer.skip();
      } else if (e.code === 'ArrowLeft' && this.timer.state !== 'idle' && this.timer.state !== 'complete') {
        e.preventDefault();
        this.timer.previous();
      }
    });
  }

  async _beginWorkout() {
    if (!this.routine || !this.routine.exercises.length) {
      this.showToast('Add at least one move to begin');
      return;
    }

    this.audio.unlock();
    const initialMode = this.routine.transitionSeconds > 0 ? 'rest' : 'active';
    await this.audio.startAmbient(initialMode);
    await this.wakeLock.acquire();

    this._showView('session');
    this.timer.start();
  }

  _handlePhaseStart({ state, index, total, exercise, nextExercise }) {
    document.body.dataset.mode = state;

    this.phaseBadge.textContent = exercise.phase || 'Morning Flow';
    this.stepCounter.textContent = `${index + 1} / ${total}`;

    const overallPct = ((index + (state === 'active' ? 0.5 : 0.15)) / total) * 100;
    this.sessionProgressFill.style.width = `${Math.min(100, Math.max(4, overallPct))}%`;

    this.exerciseName.textContent = exercise.name;
    this.exerciseCue.textContent = exercise.cue || 'Move mindfully with smooth, steady breaths.';

    this.sideCuePill.classList.remove('is-switched');
    if (state === 'active' && exercise.unilateral) {
      this.sideCuePill.textContent = 'Switch at halfway';
      this.sideCuePill.classList.remove('hidden');
    } else {
      this.sideCuePill.classList.add('hidden');
    }

    if (state === 'prep') {
      this.statePill.textContent = 'Get Ready · First Move';
      this.timerSubLabel.textContent = 'starting soon';
      this.upNextBar.classList.add('hidden');
      this.audio.setAmbienceMode('rest');
    } else if (state === 'transition') {
      this.statePill.textContent = 'Rest & Breathe · Next Up';
      this.timerSubLabel.textContent = 'get ready';
      this.upNextBar.classList.add('hidden');
      this.audio.setAmbienceMode('rest');
    } else if (state === 'active') {
      this.statePill.textContent = 'Move & Breathe';
      this.timerSubLabel.textContent = 'seconds';
      this.audio.setAmbienceMode('active');
      this.audio.playStartChime();

      if (nextExercise) {
        this.upNextName.textContent = nextExercise.name;
        this.upNextBar.classList.remove('hidden');
      } else {
        this.upNextName.textContent = 'Final move — savor it';
        this.upNextBar.classList.remove('hidden');
      }
    }

    this._syncPlayPauseIcons(this.timer.isPaused);
  }

  _handleTick({ remainingMs, progress, isPaused }) {
    const displaySeconds = Math.max(0, Math.ceil(remainingMs / 1000));
    this.timerDigits.textContent = String(displaySeconds);

    const offset = RING_CIRCUMFERENCE * progress;
    this.timerRingProgress.style.strokeDashoffset = `${offset}`;

    if (isPaused) {
      this.timerSubLabel.textContent = 'paused';
    }
  }

  _handleHalfway() {
    this.audio.playHalfwayChime();
    this.sideCuePill.textContent = 'Switch Sides';
    this.sideCuePill.classList.remove('hidden');
    this.sideCuePill.classList.add('is-switched');
  }

  _handleExerciseEnd({ isLast }) {
    if (!isLast) {
      this.audio.playEndChime();
    }
  }

  _handlePauseChange(paused) {
    this._syncPlayPauseIcons(paused);
    if (paused) {
      this.wakeLock.release();
      this.timerSubLabel.textContent = 'paused';
    } else {
      this.wakeLock.acquire();
      this.timerSubLabel.textContent =
        this.timer.state === 'active' ? 'seconds' : 'get ready';
    }
  }

  _handleComplete({ totalExercises, totalSessionSeconds }) {
    this.wakeLock.release();
    this.audio.setAmbienceMode('rest');
    this.audio.playCompleteChord();

    document.body.dataset.mode = 'complete';
    this.sessionProgressFill.style.width = '100%';
    this.completeMovesCount.textContent = String(totalExercises);
    this.completeTotalTime.textContent = formatDuration(totalSessionSeconds);

    this._showView('complete');
  }

  _handleReset() {
    document.body.dataset.mode = 'idle';
    this.sessionProgressFill.style.width = '0%';
    this._showView('welcome');
  }

  _handleRoutineSaved(updated) {
    this.routine = saveActiveRoutine(updated);
    this.timer.setRoutine(this.routine);
    this._renderWelcomeSummary();

    if (this.timer.state !== 'idle' && this.timer.state !== 'complete') {
      this.audio.stopAmbient();
      this.wakeLock.release();
      this.wasRunningBeforeEditor = false;
      this.timer.reset();
    }

    this.showToast('Routine saved');
  }

  _showView(name) {
    this.welcomeView.classList.toggle('hidden', name !== 'welcome');
    this.sessionView.classList.toggle('hidden', name !== 'session');
    this.completeView.classList.toggle('hidden', name !== 'complete');
    this.sessionProgressWrap.classList.toggle('hidden', name !== 'session');
  }

  _syncPlayPauseIcons(isPaused) {
    this.playIcon.classList.toggle('hidden', !isPaused);
    this.pauseIcon.classList.toggle('hidden', isPaused);
    this.playPauseBtn.setAttribute('aria-label', isPaused ? 'Resume workout' : 'Pause workout');
  }

  _syncAmbientButton(enabled) {
    this.ambientToggleBtn.classList.toggle('is-on', enabled);
    this.ambientToggleBtn.setAttribute('aria-pressed', String(enabled));
  }

  showToast(message) {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastEl.textContent = message;
    this.toastEl.classList.remove('hidden');
    this.toastTimer = setTimeout(() => {
      this.toastEl.classList.add('hidden');
      this.toastTimer = null;
    }, 2400);
  }

  _registerServiceWorker() {
    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {
          // Gracefully ignore SW registration issues on unsupported setups
        });
      });
    }
  }
}

const app = new MorningFlowApp();
app.init();
})(window.MorningFlow = window.MorningFlow || {});
