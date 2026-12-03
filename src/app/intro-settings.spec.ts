import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_INTRO_SETTINGS,
  IntroSettingsStore,
  INTRO_STORAGE_KEY,
  validateIntroSettings,
} from './intro-settings';

describe('IntroSettingsStore', () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('uses the cinematic scene by default and persists the lightweight mode', () => {
    const store = new IntroSettingsStore();
    expect(store.load()).toEqual(DEFAULT_INTRO_SETTINGS);

    const settings = { mode: 'light' as const, portraitDataUrl: null };
    expect(store.save(settings)).toBe(true);
    expect(localStorage.getItem(INTRO_STORAGE_KEY)).toBe(JSON.stringify(settings));
    expect(store.load()).toEqual(settings);
  });

  it('uses the lightweight mode when the operating system requests reduced motion', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({ matches: true }));
    localStorage.removeItem(INTRO_STORAGE_KEY);

    expect(new IntroSettingsStore().load().mode).toBe('light');
  });

  it('accepts portable embedded raster portraits and rejects unsupported formats or oversized data', () => {
    expect(validateIntroSettings({
      mode: 'cinematic',
      portraitDataUrl: 'data:image/webp;base64,AA==',
    }).portraitDataUrl).toBe('data:image/webp;base64,AA==');

    expect(() => validateIntroSettings({ mode: 'light', portraitDataUrl: 'data:image/svg+xml;base64,AA==' }))
      .toThrow('PNG, JPEG, or WebP');
    expect(() => validateIntroSettings({ mode: 'light', portraitDataUrl: `data:image/png;base64,${'A'.repeat(1_400_000)}` }))
      .toThrow('1 MB limit');
  });
});