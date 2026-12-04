import { Component, ElementRef, inject, OnDestroy, signal, ViewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GameDataStore } from './game-data';
import { IntroCinematicAudio } from './intro-cinematic-audio';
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
export class IntroPage implements OnDestroy {
  private static readonly openingDurationMs = 20_000;
  private readonly settingsStore = inject(IntroSettingsStore);
  private readonly gameData = inject(GameDataStore);
  private threeScene: { setPointer(x: number, y: number): void; dispose(): void } | null = null;
  private splashTimer?: ReturnType<typeof setTimeout>;
  private cinematicTimer?: ReturnType<typeof setTimeout>;
  private readonly cinematicAudio = new IntroCinematicAudio();
  private destroyed = false;
  protected readonly settings = signal(this.settingsStore.load());
  protected readonly locales = this.gameData.loadLocales();
  protected readonly language = signal(this.readLanguage());
  protected readonly message = signal('');
  protected readonly error = signal('');
  protected readonly logoAnimationComplete = signal(false);
  protected readonly qualitySelected = signal(false);
  protected readonly openingCinematic = signal(false);
  protected readonly cinematicStarted = signal(false);
  protected readonly sceneLoading = signal(false);
  protected readonly sceneReady = signal(false);
  protected readonly sceneFailed = signal(false);

  constructor() {
    this.splashTimer = setTimeout(() => this.revealQualityPicker(), 3200);
  }

  @ViewChild('threeHost')
  set threeHost(reference: ElementRef<HTMLDivElement> | undefined) {
    if (!reference) {
      this.threeScene?.dispose();
      this.threeScene = null;
      this.sceneReady.set(false);
      this.sceneLoading.set(false);
      return;
    }

    const host = reference.nativeElement;
    const opening = this.openingCinematic();
    this.sceneLoading.set(true);
    this.sceneFailed.set(false);
    const canMount = () => !this.destroyed && host.isConnected && !this.lightMode
      && (opening ? this.openingCinematic() : this.cinematicStarted());
    const onReady = () => {
      this.sceneReady.set(true);
      this.sceneLoading.set(false);
    };
    const onFailure = () => {
      if (this.destroyed || !host.isConnected) return;
      host.replaceChildren();
      host.hidden = true;
      this.sceneLoading.set(false);
      this.sceneReady.set(false);
      this.sceneFailed.set(true);
    };

    if (opening) {
      void import('./intro-opening-scene').then(({ IntroOpeningScene }) => {
        if (!canMount()) return;
        this.threeScene?.dispose();
        this.threeScene = new IntroOpeningScene(host, onReady, () => this.finishOpeningCinematic());
      }).catch(onFailure);
      return;
    }

    void import('./intro-3d-scene').then(({ IntroThreeScene }) => {
      if (!canMount()) return;
      this.threeScene?.dispose();
      this.threeScene = new IntroThreeScene(host, onReady);
    }).catch(onFailure);
  }

  protected get lightMode(): boolean {
    return this.settings().mode === 'light';
  }

  protected get heavyMode(): boolean {
    return !this.lightMode;
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.splashTimer) clearTimeout(this.splashTimer);
    if (this.cinematicTimer) clearTimeout(this.cinematicTimer);
    this.cinematicAudio.stop();
    this.threeScene?.dispose();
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
    this.sceneReady.set(false);
    this.sceneFailed.set(false);
    this.sceneLoading.set(next.mode === 'cinematic' && this.cinematicStarted());
    this.saveSettings(next);
  }

  protected chooseQuality(mode: IntroSettings['mode']): void {
    const next: IntroSettings = { ...this.settings(), mode };
    this.settings.set(next);
    this.qualitySelected.set(true);
    this.cinematicStarted.set(false);
    this.sceneReady.set(false);
    this.sceneFailed.set(false);
    this.saveSettings(next);
    if (mode === 'cinematic') {
      this.beginOpeningCinematic();
      return;
    }
    this.openingCinematic.set(false);
    this.sceneLoading.set(false);
  }

  protected enterRealm(): void {
    this.openingCinematic.set(false);
    this.cinematicStarted.set(true);
    this.sceneFailed.set(false);
    this.sceneReady.set(false);
    this.sceneLoading.set(this.heavyMode);
  }

  protected skipOpeningCinematic(): void {
    this.finishOpeningCinematic();
  }

  protected returnToQualityChoice(): void {
    if (this.cinematicTimer) clearTimeout(this.cinematicTimer);
    this.cinematicTimer = undefined;
    this.cinematicAudio.stop();
    this.qualitySelected.set(false);
    this.openingCinematic.set(false);
    this.cinematicStarted.set(false);
    this.sceneReady.set(false);
    this.sceneLoading.set(false);
    this.sceneFailed.set(false);
  }

  protected finishLogoAnimation(event: AnimationEvent): void {
    if (event.target !== event.currentTarget || event.animationName !== 'splash-dismiss') return;
    this.revealQualityPicker();
  }

  protected moveScene(event: PointerEvent): void {
    if (this.lightMode || event.pointerType === 'touch') return;
    const stage = event.currentTarget as HTMLElement;
    const bounds = stage.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    stage.style.setProperty('--pointer-x', `${x * -18}px`);
    stage.style.setProperty('--pointer-y', `${y * -14}px`);
    this.threeScene?.setPointer(x * 2, y * 2);
  }

  protected resetScene(event: PointerEvent): void {
    (event.currentTarget as HTMLElement).style.setProperty('--pointer-x', '0px');
    (event.currentTarget as HTMLElement).style.setProperty('--pointer-y', '0px');
    this.threeScene?.setPointer(0, 0);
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

  private beginOpeningCinematic(): void {
    if (this.cinematicTimer) clearTimeout(this.cinematicTimer);
    this.cinematicStarted.set(false);
    this.openingCinematic.set(true);
    this.sceneReady.set(false);
    this.sceneFailed.set(false);
    this.sceneLoading.set(true);
    this.cinematicAudio.start();
    this.cinematicTimer = setTimeout(() => this.finishOpeningCinematic(), IntroPage.openingDurationMs);
  }

  private finishOpeningCinematic(): void {
    if (!this.openingCinematic()) return;
    if (this.cinematicTimer) clearTimeout(this.cinematicTimer);
    this.cinematicTimer = undefined;
    this.openingCinematic.set(false);
    this.sceneLoading.set(false);
    this.cinematicAudio.stop();
  }

  private revealQualityPicker(): void {
    this.logoAnimationComplete.set(true);
    if (this.splashTimer) clearTimeout(this.splashTimer);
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