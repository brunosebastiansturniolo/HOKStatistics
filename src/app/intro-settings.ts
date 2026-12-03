import { Injectable } from '@angular/core';

export type IntroMode = 'cinematic' | 'light';

export interface IntroSettings {
  mode: IntroMode;
  portraitDataUrl: string | null;
}

export const INTRO_STORAGE_KEY = 'honor-of-kings.intro.v1';
export const MAX_INTRO_PORTRAIT_BYTES = 1024 * 1024;
export const DEFAULT_INTRO_SETTINGS: IntroSettings = {
  mode: 'cinematic',
  portraitDataUrl: null,
};

export function validateIntroSettings(value: unknown): IntroSettings {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('The intro settings must be a JSON object.');
  }

  const settings = value as Record<string, unknown>;
  if (settings['mode'] !== 'cinematic' && settings['mode'] !== 'light') {
    throw new Error('The intro mode must be "cinematic" or "light".');
  }

  const portrait = settings['portraitDataUrl'];
  if (portrait !== null && portrait !== undefined) {
    if (typeof portrait !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(portrait)) {
      throw new Error('The intro portrait must be an embedded PNG, JPEG, or WebP image.');
    }
    if (portrait.length > Math.ceil(MAX_INTRO_PORTRAIT_BYTES * 4 / 3) + 128) {
      throw new Error('The intro portrait exceeds the 1 MB limit.');
    }
  }

  return {
    mode: settings['mode'],
    portraitDataUrl: portrait ?? null,
  };
}

@Injectable({ providedIn: 'root' })
export class IntroSettingsStore {
  load(): IntroSettings {
    try {
      const stored = typeof localStorage === 'undefined' ? null : localStorage.getItem(INTRO_STORAGE_KEY);
      if (stored) return validateIntroSettings(JSON.parse(stored) as unknown);
    } catch {
      // Ignore unavailable storage or invalid saved preferences.
    }

    const prefersReducedMotion = typeof window !== 'undefined'
      && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return { ...DEFAULT_INTRO_SETTINGS, mode: prefersReducedMotion ? 'light' : 'cinematic' };
  }

  save(settings: IntroSettings): boolean {
    try {
      if (typeof localStorage === 'undefined') return false;
      localStorage.setItem(INTRO_STORAGE_KEY, JSON.stringify(validateIntroSettings(settings)));
      return true;
    } catch {
      return false;
    }
  }
}