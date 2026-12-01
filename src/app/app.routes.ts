import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'tabs',
    loadComponent: () => import('./pages/tabs/tabs.page').then((m) => m.TabsPage),
    children: [
      { path: '', redirectTo: 'today', pathMatch: 'full' },
      {
        path: 'today',
        loadComponent: () => import('./pages/list/list.page').then((m) => m.ListPage),
        data: { view: 'today' },
      },
      {
        path: 'planned',
        loadComponent: () => import('./pages/list/list.page').then((m) => m.ListPage),
        data: { view: 'planned' },
      },
      {
        path: 'lists',
        loadComponent: () => import('./pages/lists/lists.page').then((m) => m.ListsPage),
      },
    ],
  },
  // My Day and Planned became tabs, so old smart-list links land on them.
  { path: 'list/myday', redirectTo: 'tabs/today', pathMatch: 'full' },
  { path: 'list/planned', redirectTo: 'tabs/planned', pathMatch: 'full' },
  {
    path: 'list/:listId',
    loadComponent: () => import('./pages/list/list.page').then((m) => m.ListPage),
  },
  {
    path: 'settings',
    loadComponent: () => import('./pages/settings/settings.page').then((m) => m.SettingsPage),
  },
  { path: '', redirectTo: 'tabs/today', pathMatch: 'full' },
  {
    path: '**',
    redirectTo: 'tabs/today',
  },
];
