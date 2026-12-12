(function (MF) {
const { cloneRoutine, computeTotalSeconds, formatDuration, loadDefaultRoutine } = MF.storage;

/**
 * RoutineEditor
 * Bottom-sheet drawer for adjusting exercise durations, cues, unilateral switch,
 * order, adding/deleting exercises, and resetting to defaults.
 */
class RoutineEditor {
  constructor({ onSave, onClose, onToast }) {
    this.onSave = onSave;
    this.onClose = onClose;
    this.onToast = onToast || (() => {});

    this.backdrop = document.getElementById('editorBackdrop');
    this.subtitle = document.getElementById('editorSubtitle');
    this.listEl = document.getElementById('editorList');
    this.bufferLabel = document.getElementById('bufferValueLabel');

    this.closeBtn = document.getElementById('closeEditorBtn');
    this.bufferMinusBtn = document.getElementById('bufferMinusBtn');
    this.bufferPlusBtn = document.getElementById('bufferPlusBtn');
    this.addBtn = document.getElementById('addExerciseBtn');
    this.resetDefaultsBtn = document.getElementById('resetDefaultsBtn');
    this.saveBtn = document.getElementById('saveEditorBtn');

    this.draft = null;
    this.isOpen = false;

    this._bindStaticEvents();
  }

  _bindStaticEvents() {
    this.closeBtn.addEventListener('click', () => this.close());
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.close();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.isOpen) {
        this.close();
      }
    });

    this.bufferMinusBtn.addEventListener('click', () => {
      if (!this.draft) return;
      this.draft.transitionSeconds = Math.max(0, this.draft.transitionSeconds - 1);
      this._updateSummary();
    });

    this.bufferPlusBtn.addEventListener('click', () => {
      if (!this.draft) return;
      this.draft.transitionSeconds = Math.min(30, this.draft.transitionSeconds + 1);
      this._updateSummary();
    });

    this.addBtn.addEventListener('click', () => {
      if (!this.draft) return;
      this.draft.exercises.push({
        id: `custom-${Date.now()}`,
        name: 'New Mobility Move',
        phase: 'Custom Flow',
        duration: 30,
        unilateral: false,
        cue: 'Move slowly with steady, relaxed morning breaths.'
      });
      this._renderList();
      this._updateSummary();

      requestAnimationFrame(() => {
        this.listEl.scrollTo({ top: this.listEl.scrollHeight, behavior: 'smooth' });
        const inputs = this.listEl.querySelectorAll('.editor-name-input');
        const lastInput = inputs[inputs.length - 1];
        if (lastInput) {
          lastInput.focus();
          lastInput.select();
        }
      });
    });

    this.resetDefaultsBtn.addEventListener('click', async () => {
      try {
        this.draft = await loadDefaultRoutine();
        this._renderList();
        this._updateSummary();
        this.onToast('Loaded default 20-move routine — tap Save to apply');
      } catch {
        this.onToast('Could not reload defaults');
      }
    });

    this.saveBtn.addEventListener('click', () => {
      if (!this.draft || this.draft.exercises.length === 0) {
        this.onToast('Keep at least one exercise in your flow');
        return;
      }
      this.onSave(cloneRoutine(this.draft));
      this.close();
    });
  }

  open(currentRoutine) {
    this.draft = cloneRoutine(currentRoutine);
    this.isOpen = true;
    this._renderList();
    this._updateSummary();

    this.backdrop.classList.remove('hidden');
    this.backdrop.setAttribute('aria-hidden', 'false');
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.backdrop.classList.add('hidden');
    this.backdrop.setAttribute('aria-hidden', 'true');
    this.onClose?.();
  }

  _updateSummary() {
    if (!this.draft) return;
    const count = this.draft.exercises.length;
    const total = computeTotalSeconds(this.draft);
    this.bufferLabel.textContent = `${this.draft.transitionSeconds}s`;
    this.subtitle.textContent = `${count} ${count === 1 ? 'move' : 'moves'} · ${formatDuration(total)} total`;
  }

  _renderList() {
    this.listEl.innerHTML = '';
    const total = this.draft.exercises.length;

    this.draft.exercises.forEach((ex, idx) => {
      const card = document.createElement('div');
      card.className = 'editor-card';

      // Top row: Index + Name input
      const topRow = document.createElement('div');
      topRow.className = 'editor-card-top';

      const indexBadge = document.createElement('span');
      indexBadge.className = 'editor-index';
      indexBadge.textContent = String(idx + 1);

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'editor-name-input';
      nameInput.value = ex.name;
      nameInput.placeholder = 'Exercise name';
      nameInput.setAttribute('aria-label', `Exercise ${idx + 1} name`);
      nameInput.addEventListener('input', (e) => {
        ex.name = e.target.value;
      });

      topRow.append(indexBadge, nameInput);

      // Middle row: Form cue textarea
      const cueInput = document.createElement('textarea');
      cueInput.className = 'editor-cue-input';
      cueInput.rows = 2;
      cueInput.value = ex.cue;
      cueInput.placeholder = 'Short form cue (English)...';
      cueInput.setAttribute('aria-label', `Exercise ${idx + 1} form cue`);
      cueInput.addEventListener('input', (e) => {
        ex.cue = e.target.value;
      });

      // Bottom controls row: Duration stepper + Switch sides checkbox + Reorder/Delete
      const controlsRow = document.createElement('div');
      controlsRow.className = 'editor-card-controls';

      const stepper = document.createElement('div');
      stepper.className = 'stepper';

      const minusBtn = document.createElement('button');
      minusBtn.type = 'button';
      minusBtn.className = 'stepper-btn';
      minusBtn.textContent = '−';
      minusBtn.setAttribute('aria-label', `Decrease duration for ${ex.name}`);

      const durVal = document.createElement('span');
      durVal.className = 'stepper-value';
      durVal.textContent = `${ex.duration}s`;

      const plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'stepper-btn';
      plusBtn.textContent = '+';
      plusBtn.setAttribute('aria-label', `Increase duration for ${ex.name}`);

      minusBtn.addEventListener('click', () => {
        ex.duration = Math.max(5, ex.duration - 5);
        durVal.textContent = `${ex.duration}s`;
        this._updateSummary();
      });

      plusBtn.addEventListener('click', () => {
        ex.duration = Math.min(300, ex.duration + 5);
        durVal.textContent = `${ex.duration}s`;
        this._updateSummary();
      });

      stepper.append(minusBtn, durVal, plusBtn);

      const switchLabel = document.createElement('label');
      switchLabel.className = 'editor-switch-label';
      const switchCheck = document.createElement('input');
      switchCheck.type = 'checkbox';
      switchCheck.checked = Boolean(ex.unilateral);
      switchCheck.addEventListener('change', (e) => {
        ex.unilateral = e.target.checked;
      });
      const switchText = document.createElement('span');
      switchText.textContent = 'Switch sides';
      switchLabel.append(switchCheck, switchText);

      const orderWrap = document.createElement('div');
      orderWrap.className = 'editor-order-actions';

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'mini-icon-btn';
      upBtn.textContent = '↑';
      upBtn.title = 'Move up';
      upBtn.setAttribute('aria-label', `Move ${ex.name} up`);
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', () => {
        if (idx === 0) return;
        const arr = this.draft.exercises;
        [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
        this._renderList();
      });

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'mini-icon-btn';
      downBtn.textContent = '↓';
      downBtn.title = 'Move down';
      downBtn.setAttribute('aria-label', `Move ${ex.name} down`);
      downBtn.disabled = idx === total - 1;
      downBtn.addEventListener('click', () => {
        if (idx >= total - 1) return;
        const arr = this.draft.exercises;
        [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
        this._renderList();
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'mini-icon-btn delete-btn';
      delBtn.textContent = '✕';
      delBtn.title = 'Delete exercise';
      delBtn.setAttribute('aria-label', `Delete ${ex.name}`);
      delBtn.disabled = total <= 1;
      delBtn.addEventListener('click', () => {
        if (this.draft.exercises.length <= 1) return;
        this.draft.exercises.splice(idx, 1);
        this._renderList();
        this._updateSummary();
      });

      orderWrap.append(upBtn, downBtn, delBtn);
      controlsRow.append(stepper, switchLabel, orderWrap);

      card.append(topRow, cueInput, controlsRow);
      this.listEl.appendChild(card);
    });
  }
}

MF.RoutineEditor = RoutineEditor;
})(window.MorningFlow = window.MorningFlow || {});
