(function (MF) {
/**
 * WakeLockManager
 * Keeps the mobile screen awake during workouts using navigator.wakeLock,
 * with visibilitychange re-acquisition and silent graceful fallback.
 */
class WakeLockManager {
  constructor() {
    this.sentinel = null;
    this.shouldHold = false;
    this.supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.shouldHold) {
          this._request();
        }
      });
    }
  }

  async acquire() {
    this.shouldHold = true;
    await this._request();
  }

  async release() {
    this.shouldHold = false;
    if (this.sentinel) {
      try {
        await this.sentinel.release();
      } catch {
        // Ignore release errors
      }
      this.sentinel = null;
    }
  }

  async _request() {
    if (!this.supported || this.sentinel) return;
    try {
      this.sentinel = await navigator.wakeLock.request('screen');
      this.sentinel.addEventListener('release', () => {
        this.sentinel = null;
      });
    } catch {
      // Gracefully degrade if battery saver / browser denies wake lock
      this.sentinel = null;
    }
  }
}

MF.WakeLockManager = WakeLockManager;
})(window.MorningFlow = window.MorningFlow || {});
