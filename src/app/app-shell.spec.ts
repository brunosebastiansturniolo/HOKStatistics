import { TestBed } from '@angular/core/testing';
import { LocationStrategy } from '@angular/common';
import { provideRouter, Router, withHashLocation } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { AppShell } from './app-shell';
import { routes } from './app.routes';

describe('AppShell routes', () => {
  afterEach(() => localStorage.clear());

  it('serves the intro at the root and the existing builder at the hash route', async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AppShell],
      providers: [provideRouter(routes, withHashLocation())],
    }).compileComponents();
    const fixture = TestBed.createComponent(AppShell);
    fixture.detectChanges();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-intro-page')).toBeTruthy();
    expect(router.url).toBe('/');

    await router.navigateByUrl('/builder');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.app-shell')).toBeTruthy();
    expect(TestBed.inject(LocationStrategy).prepareExternalUrl(router.url)).toBe('#/builder');
    fixture.destroy();
  });
});