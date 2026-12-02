import type { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';
import { AppShellComponent } from './layout/app-shell.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.page').then((module) => module.LoginPage),
  },
  {
    path: 'app',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'home',
        loadComponent: () => import('./features/home/home.page').then((module) => module.HomePage),
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/profile/profile.page').then((module) => module.ProfilePage),
      },
      {
        path: 'types',
        loadComponent: () => import('./features/inspection-types/types.page').then((module) => module.TypesPage),
      },
      {
        path: 'inspections/new',
        loadComponent: () =>
          import('./features/inspection-form/inspection-form.page').then((module) => module.InspectionFormPage),
      },
      {
        path: 'inspections/:id',
        loadComponent: () =>
          import('./features/inspection-detail/inspection-detail.page').then((module) => module.InspectionDetailPage),
      },
      {
        path: 'inspections',
        loadComponent: () => import('./features/inspection-history/history.page').then((module) => module.HistoryPage),
      },
      { path: '', redirectTo: 'home', pathMatch: 'full' },
    ],
  },
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' },
];
