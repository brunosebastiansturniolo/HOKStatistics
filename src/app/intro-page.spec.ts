import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { IntroPage } from './intro-page';

describe('IntroPage', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [IntroPage],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => localStorage.clear());

  it('renders the original xianxia cover and links into the build workspace', async () => {
    const fixture = TestBed.createComponent(IntroPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('h1')?.textContent).toContain('Forja tu');
    expect(compiled.querySelector('.intro-logo-reveal__sigil img')?.getAttribute('src')).toBe('assets/hok-emblem.svg');
    expect(compiled.querySelector('.intro-logo-reveal__wordmark')?.textContent).toContain('FORJA');
    expect(compiled.querySelector('.intro-splash__crest img')?.getAttribute('src')).toBe('assets/hok-emblem.svg');
    expect(compiled.querySelector('.scene-world')).toBeTruthy();
    expect(compiled.querySelector('.scene-cinematic__impact')).toBeTruthy();
    expect(compiled.querySelector('.scene-cinematic__cut')).toBeTruthy();
    expect(compiled.querySelector('.scene-cinematic__lens')).toBeTruthy();
    expect(compiled.querySelector('.immortal-portrait')?.getAttribute('src')).toBe('assets/intro/immortal-dancer.svg');
    expect(compiled.querySelector<HTMLAnchorElement>('.enter-forge')?.getAttribute('href')).toBe('/builder');
  });

  it('lets the user switch to lightweight motion and localizes the cover', async () => {
    const fixture = TestBed.createComponent(IntroPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    compiled.querySelector<HTMLButtonElement>('.motion-toggle')?.click();
    fixture.detectChanges();
    expect(compiled.querySelector('.intro-screen')?.classList.contains('intro-screen--light')).toBe(true);
    expect(compiled.querySelector('.intro-splash')).toBeNull();
    expect(localStorage.getItem('honor-of-kings.intro.v1')).toContain('"mode":"light"');

    const language = compiled.querySelector<HTMLSelectElement>('.intro-language select')!;
    language.value = 'zh-CN';
    language.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(compiled.querySelector('.intro-copy h1')?.textContent).toContain('铸就你的');
    expect(localStorage.getItem('honor-of-kings.language')).toBe('zh-CN');
  });

  it('imports and exports the cover settings as a portable JSON package', async () => {
    const fixture = TestBed.createComponent(IntroPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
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
    compiled.querySelector<HTMLButtonElement>('.intro-portability button:last-child')?.click();
    const backup = JSON.parse(await (createObjectUrl.mock.calls[0][0] as Blob).text());

    expect(backup.format).toBe('honor-of-kings-intro');
    expect(backup.intro).toEqual(settings);
    expect(revokeObjectUrl).toHaveBeenCalled();
    expect(anchorClick).toHaveBeenCalled();
  });
});