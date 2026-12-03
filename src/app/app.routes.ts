import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./intro-page').then((module) => module.IntroPage),
  },
  {
    path: 'builder',
    loadComponent: () => import('./app').then((module) => module.App),
  },
  { path: '**', redirectTo: '' },
];
