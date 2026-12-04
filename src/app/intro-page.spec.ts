import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IntroCinematicAudio } from './intro-cinematic-audio';
import { IntroPage } from './intro-page';

describe('IntroPage', () => {
  function finishSplash(compiled: HTMLElement): void {
    const splash = compiled.querySelector('.intro-splash');
    if (!splash) throw new Error('Logo splash is missing.');
    const event = new Event('animationend', { bubbles: true });
    Object.defineProperty(event, 'animationName', { value: 'splash-dismiss' });
    splash.dispatchEvent(event);
  }
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [IntroPage],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('plays the separate full-mode prologue after selection, then opens the seal and landing screen', async () => {
    const fixture = TestBed.createComponent(IntroPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.intro-splash__crest img')?.getAttribute('src')).toBe('assets/hok-emblem.svg');
    expect(compiled.querySelector('.experience-gate')).toBeNull();
    expect(compiled.querySelector('.cinematic-prelude')).toBeNull();
    expect(compiled.querySelector('.cinematic-experience')).toBeNull();

    finishSplash(compiled);
    fixture.detectChanges();
    expect(compiled.querySelector('.experience-gate h2')?.textContent).toContain('Elige cómo entrar');

    const startMusic = vi.spyOn(IntroCinematicAudio.prototype, 'start').mockImplementation(() => undefined);
    const stopMusic = vi.spyOn(IntroCinematicAudio.prototype, 'stop').mockImplementation(() => undefined);
    vi.useFakeTimers();
    compiled.querySelector<HTMLButtonElement>('.experience-option--heavy')?.click();
    fixture.detectChanges();
    expect(startMusic).toHaveBeenCalledOnce();
    expect(compiled.querySelector('.opening-cinematic')).toBeTruthy();
    expect(compiled.querySelector('.opening-cinematic__title')).toBeNull();
    expect(compiled.querySelector('.opening-cinematic')?.textContent).not.toContain('Prólogo cinematográfico original');
    expect(compiled.querySelector('.opening-cinematic')?.textContent).not.toContain('Devara contra Arli');
    expect(compiled.querySelector('.opening-cinematic__canvas')).toBeTruthy();
    expect(compiled.querySelector('.opening-cinematic__progress')).toBeTruthy();
    expect(compiled.querySelector('.cinematic-prelude')).toBeNull();
    expect(compiled.querySelector('.cinematic-experience')).toBeNull();
    vi.advanceTimersByTime(19_999);
    fixture.detectChanges();
    expect(compiled.querySelector('.opening-cinematic')).toBeTruthy();
    vi.advanceTimersByTime(1);
    fixture.detectChanges();
    expect(compiled.querySelector('.opening-cinematic')).toBeNull();
    expect(stopMusic).toHaveBeenCalledOnce();
    expect(compiled.querySelector('.cinematic-prelude h1')?.textContent).toContain('El reino te espera');
    expect(compiled.querySelector('.intro-three-host')).toBeNull();

    compiled.querySelector<HTMLButtonElement>('.prelude-back')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.experience-gate')).toBeTruthy();
    expect(compiled.querySelector('.cinematic-prelude')).toBeNull();
    compiled.querySelector<HTMLButtonElement>('.experience-option--heavy')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.opening-cinematic')).toBeTruthy();
    compiled.querySelector<HTMLButtonElement>('.opening-cinematic__skip')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.cinematic-prelude')).toBeTruthy();

    compiled.querySelector<HTMLButtonElement>('.cinematic-launch')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.cinematic-experience')).toBeTruthy();
    expect(compiled.querySelector('.cinematic-character img')?.getAttribute('src')).toBe('assets/intro/immortal-dancer.svg');
    expect(compiled.querySelector<HTMLAnchorElement>('.cinematic-enter')?.getAttribute('href')).toBe('/builder');
  });

  it('offers the lightweight scene after the logo and localizes the cover', async () => {
    const fixture = TestBed.createComponent(IntroPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    finishSplash(compiled);
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.experience-option--light')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.intro-screen')?.classList.contains('intro-screen--light')).toBe(true);
    expect(compiled.querySelector('.cinematic-prelude')).toBeTruthy();
    expect(compiled.querySelector('.intro-three-host')).toBeNull();
    expect(localStorage.getItem('honor-of-kings.intro.v1')).toContain('"mode":"light"');

    const language = compiled.querySelector<HTMLSelectElement>('.intro-language select')!;
    language.value = 'zh-CN';
    language.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(compiled.querySelector('.cinematic-prelude h1')?.textContent).toContain('仙境正等待');
    expect(localStorage.getItem('honor-of-kings.language')).toBe('zh-CN');

    compiled.querySelector<HTMLButtonElement>('.cinematic-launch')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.cinematic-experience')).toBeTruthy();
    expect(compiled.querySelector('.intro-three-host')).toBeNull();
  });

  it('creates a separate WebGL host for the opening and preserves the landing scene after the seal', async () => {
    const fixture = TestBed.createComponent(IntroPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.intro-three-host')).toBeNull();
    finishSplash(compiled);
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.experience-option--heavy')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.opening-cinematic__canvas')).toBeTruthy();
    expect(compiled.querySelector('.cinematic-prelude')).toBeNull();
    expect(compiled.querySelector('.opening-cinematic')).toBeTruthy();

    compiled.querySelector<HTMLButtonElement>('.opening-cinematic__skip')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.cinematic-prelude')).toBeTruthy();

    compiled.querySelector<HTMLButtonElement>('.cinematic-launch')?.click();
    fixture.detectChanges();

    expect(compiled.querySelector('.intro-three-host')).toBeTruthy();
    expect(localStorage.getItem('honor-of-kings.intro.v1')).toContain('"mode":"cinematic"');
  });

  it('imports and exports the cover settings as a portable JSON package', async () => {
    const fixture = TestBed.createComponent(IntroPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    finishSplash(compiled);
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.experience-option--light')?.click();
    fixture.detectChanges();
    compiled.querySelector<HTMLButtonElement>('.cinematic-launch')?.click();
    fixture.detectChanges();

    const settings = { mode: 'light', portraitDataUrl: 'data:image/jpeg;base64,AA==' };
    const file = new File([JSON.stringify({ format: 'honor-of-kings-intro', version: 1, intro: settings })], 'intro.json', { type: 'application/json' });
    const input = compiled.querySelector<HTMLInputElement>('.intro-file-input')!;
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();

    expect(JSON.parse(localStorage.getItem('honor-of-kings.intro.v1') ?? '{}')).toEqual(settings);
    expect(compiled.querySelector('.intro-feedback')?.textContent).toContain('importó correctamente');

    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:intro');
    const revokeObjectUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    compiled.querySelector<HTMLButtonElement>('.cinematic-bottom-bar__actions button:last-child')?.click();
    const backup = JSON.parse(await (createObjectUrl.mock.calls[0][0] as Blob).text());

    expect(backup.format).toBe('honor-of-kings-intro');
    expect(backup.intro).toEqual(settings);
    expect(revokeObjectUrl).toHaveBeenCalled();
    expect(anchorClick).toHaveBeenCalled();
  });
});