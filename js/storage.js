(function (MF) {
const ROUTINE_STORAGE_KEY = 'morning_flow_routine_v1';
const AMBIENT_STORAGE_KEY = 'morning_flow_ambient_v1';

let defaultRoutineCache = null;

function sanitizeExercise(ex, index) {
  return {
    id: typeof ex.id === 'string' && ex.id.trim() ? ex.id.trim() : `move-${Date.now()}-${index}`,
    name: typeof ex.name === 'string' && ex.name.trim() ? ex.name.trim() : `Move ${index + 1}`,
    phase: typeof ex.phase === 'string' && ex.phase.trim() ? ex.phase.trim() : 'Morning Flow',
    duration: Math.min(300, Math.max(5, Math.round(Number(ex.duration) || 30))),
    unilateral: Boolean(ex.unilateral),
    cue: typeof ex.cue === 'string' ? ex.cue.trim() : ''
  };
}

function sanitizeRoutine(data) {
  const exercises = Array.isArray(data?.exercises)
    ? data.exercises.map((ex, i) => sanitizeExercise(ex, i))
    : [];

  return {
    version: 1,
    title: typeof data?.title === 'string' && data.title.trim() ? data.title.trim() : 'Morning Mobility Flow',
    transitionSeconds: Math.min(60, Math.max(0, Math.round(Number(data?.transitionSeconds ?? 10)))),
    ambientAudioUrl: typeof data?.ambientAudioUrl === 'string' && data.ambientAudioUrl.trim() ? data.ambientAudioUrl.trim() : null,
    exercises
  };
}

function cloneRoutine(routine) {
  return JSON.parse(JSON.stringify(routine));
}

async function loadDefaultRoutine() {
  if (defaultRoutineCache) {
    return cloneRoutine(defaultRoutineCache);
  }
  try {
    if (window.location.protocol !== 'file:') {
      const res = await fetch('./data/routine.json');
      if (res.ok) {
        const raw = await res.json();
        defaultRoutineCache = sanitizeRoutine(raw);
        return cloneRoutine(defaultRoutineCache);
      }
    }
  } catch {
    // Fall back to embedded routine config when opened directly via file://
  }

  if (window.MORNING_FLOW_DEFAULT_ROUTINE) {
    defaultRoutineCache = sanitizeRoutine(window.MORNING_FLOW_DEFAULT_ROUTINE);
    return cloneRoutine(defaultRoutineCache);
  }
  throw new Error('Failed to load routine configuration');
}

async function loadActiveRoutine() {
  const defaults = await loadDefaultRoutine();
  try {
    const saved = localStorage.getItem(ROUTINE_STORAGE_KEY);
    if (!saved) return defaults;
    const parsed = sanitizeRoutine(JSON.parse(saved));
    if (parsed.exercises.length === 0) return defaults;
    return parsed;
  } catch {
    return defaults;
  }
}

function saveActiveRoutine(routine) {
  const clean = sanitizeRoutine(routine);
  try {
    localStorage.setItem(ROUTINE_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors in restricted private browsing
  }
  return clean;
}

async function resetActiveRoutineToDefault() {
  try {
    localStorage.removeItem(ROUTINE_STORAGE_KEY);
  } catch {
    // Ignore
  }
  return loadDefaultRoutine();
}

function loadAmbientPreference() {
  try {
    const val = localStorage.getItem(AMBIENT_STORAGE_KEY);
    if (val === null) return true;
    return val === 'true';
  } catch {
    return true;
  }
}

function saveAmbientPreference(enabled) {
  try {
    localStorage.setItem(AMBIENT_STORAGE_KEY, String(Boolean(enabled)));
  } catch {
    // Ignore
  }
}

function computeTotalSeconds(routine) {
  const active = routine.exercises.reduce((sum, ex) => sum + ex.duration, 0);
  const buffers = routine.exercises.length * routine.transitionSeconds;
  return active + buffers;
}

function formatDuration(totalSeconds) {
  const secs = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  if (mins === 0) return `${rem}s`;
  if (rem === 0) return `${mins}m`;
  return `${mins}m ${rem}s`;
}

MF.storage = {
  cloneRoutine,
  loadDefaultRoutine,
  loadActiveRoutine,
  saveActiveRoutine,
  resetActiveRoutineToDefault,
  loadAmbientPreference,
  saveAmbientPreference,
  computeTotalSeconds,
  formatDuration
};
})(window.MorningFlow = window.MorningFlow || {});
