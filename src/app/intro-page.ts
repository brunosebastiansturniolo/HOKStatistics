import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameDataStore } from './game-data';
import {
  IntroSettings,
  IntroSettingsStore,
  MAX_INTRO_PORTRAIT_BYTES,
  validateIntroSettings,
} from './intro-settings';

@Component({
  imports: [RouterLink],
  selector: 'app-intro-page',
  templateUrl: './intro-page.html',
})
export class IntroPage {
  private readonly settingsStore = inject(IntroSettingsStore);
  private readonly gameData = inject(GameDataStore);
  protected readonly settings = signal(this.settingsStore.load());
  protected readonly locales = this.gameData.loadLocales();
  protected readonly language = signal(this.readLanguage());
  protected readonly message = signal('');
  protected readonly error = signal('');

  protected get lightMode(): boolean {
    return this.settings().mode === 'light';
  }

  protected text(key: string): string {
    const locale = this.locales.find((entry) => entry.locale === this.language())
      ?? this.locales.find((entry) => entry.locale === 'es');
    return locale?.messages[key] ?? key;
  }

  protected languageName(locale: string): string {
    return ({ es: 'Español', en: 'English', 'zh-CN': '简体中文' } as Record<string, string>)[locale] ?? locale;
  }

  protected setLanguage(event: Event): void {
    const locale = (event.target as HTMLSelectElement).value;
    this.language.set(locale);
    try {
      localStorage.setItem('honor-of-kings.language', locale);
      document.documentElement.lang = locale;
    } catch {
      // The selected language still applies for this page when storage is disabled.
    }
  }

  protected toggleLightMode(): void {
    const next: IntroSettings = { ...this.settings(), mode: this.lightMode ? 'cinematic' : 'light' };
    this.settings.set(next);
    this.saveSettings(next);
  }

  protected moveScene(event: PointerEvent): void {
    if (this.lightMode || event.pointerType === 'touch') return;
    const stage = event.currentTarget as HTMLElement;
    const bounds = stage.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    stage.style.setProperty('--pointer-x', `${x * -18}px`);
    stage.style.setProperty('--pointer-y', `${y * -14}px`);
  }

  protected resetScene(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).style.setProperty('--pointer-x', '0px');
    (event.currentTarget as HTMLElement).style.setProperty('--pointer-y', '0px');
  }

  protected choosePortrait(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > MAX_INTRO_PORTRAIT_BYTES) {
      this.error.set(this.text('Use a PNG, JPEG or WebP portrait under 1 MB.'));
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const next = validateIntroSettings({ ...this.settings(), portraitDataUrl: reader.result });
        if (!this.settingsStore.save(next)) throw new Error(this.text('Could not save this image in browser storage.'));
        this.settings.set(next);
        this.error.set('');
        this.message.set(this.text('Portrait saved locally and included in workspace backups.'));
      } catch (reason) {
        this.error.set(reason instanceof Error ? reason.message : this.text('Could not read this image.'));
      } finally {
        input.value = '';
      }
    };
    reader.onerror = () => {
      this.error.set(this.text('Could not read this image.'));
      input.value = '';
    };
    reader.readAsDataURL(file);
  }

  protected removePortrait(): void {
    const next = { ...this.settings(), portraitDataUrl: null };
    this.settings.set(next);
    this.saveSettings(next);
    this.message.set(this.text('Original artwork restored.'));
  }

  protected exportIntro(): void {
    this.downloadJson({
      format: 'honor-of-kings-intro',
      version: 1,
      exportedAt: new Date().toISOString(),
      intro: this.settings(),
    }, 'honor-of-kings-intro.json');
    this.message.set(this.text('Portable intro settings downloaded.'));
  }

  protected async importIntro(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error(this.text('Invalid intro JSON file.'));
      const record = parsed as Record<string, unknown>;
      if (record['format'] !== 'honor-of-kings-intro' || record['version'] !== 1) throw new Error(this.text('This is not a supported intro settings file.'));
      const next = validateIntroSettings(record['intro']);
      if (!this.settingsStore.save(next)) throw new Error(this.text('Could not save these settings in browser storage.'));
      this.settings.set(next);
      this.error.set('');
      this.message.set(this.text('Intro settings imported successfully.'));
    } catch (reason) {
      this.error.set(reason instanceof Error ? reason.message : this.text('Could not read the JSON file.'));
    } finally {
      input.value = '';
    }
  }

  private saveSettings(settings: IntroSettings): void {
    if (!this.settingsStore.save(settings)) this.error.set(this.text('Could not save settings in browser storage.'));
    else this.error.set('');
  }

  private readLanguage(): string {
    try {
      const stored = localStorage.getItem('honor-of-kings.language');
      return this.locales.some((locale) => locale.locale === stored) ? stored! : 'es';
    } catch {
      return 'es';
    }
  }

  private downloadJson(data: unknown, filename: string): void {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }
}