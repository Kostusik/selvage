import type { Routes } from '@angular/router';
import { guestOnly, requireRole } from './core/guards';
import { SiteLayout } from './features/site-layout';

export const routes: Routes = [
  {
    path: 'admin',
    canActivate: [requireRole('admin')],
    loadComponent: () => import('./features/admin/admin-layout').then((m) => m.AdminLayout),
    children: [
      { path: '', title: 'Cutting table. Selvage', data: { noindex: true }, loadComponent: () => import('./features/admin/table').then((m) => m.TablePage) },
      { path: 'rolls', title: 'Rolls. Selvage', data: { noindex: true }, loadComponent: () => import('./features/admin/rolls').then((m) => m.RollsPage) },
    ],
  },
  {
    path: '',
    component: SiteLayout,
    children: [
      { path: '', title: 'Selvage. Fabric by the metre', loadComponent: () => import('./features/home/home').then((m) => m.HomePage) },
      { path: 'fabrics', title: 'Linen, cotton, wool and silk. Selvage', data: { description: 'Twelve fabrics by the metre with weight, width and care. Filter by fibre and colour, or pick a remnant for less.' }, loadComponent: () => import('./features/fabrics/fabrics').then((m) => m.FabricsPage) },
      { path: 'fabrics/:slug', title: 'Fabric by the metre. Selvage', loadComponent: () => import('./features/fabrics/fabric').then((m) => m.FabricPage) },
      { path: 'plan', title: 'How much fabric do I need? Selvage', data: { description: 'Choose what you want to sew and your size, and get a cutting plan with the exact length of fabric to order.' }, loadComponent: () => import('./features/plan/plan-page').then((m) => m.PlanPage) },
      { path: 'basket', title: 'Basket. Selvage', data: { noindex: true }, loadComponent: () => import('./features/basket/basket-page').then((m) => m.BasketPage) },
      { path: 'order/:id', title: 'Your order. Selvage', data: { noindex: true }, loadComponent: () => import('./features/order/order-page').then((m) => m.OrderPage) },
      { path: 'account', title: 'Your orders. Selvage', data: { noindex: true }, canActivate: [requireRole('client')], loadComponent: () => import('./features/account/account').then((m) => m.AccountPage) },
      { path: 'login', title: 'Log in. Selvage', data: { noindex: true }, canActivate: [guestOnly], loadComponent: () => import('./features/auth/login').then((m) => m.Login) },
      { path: 'register', title: 'Create an account. Selvage', data: { noindex: true }, canActivate: [guestOnly], loadComponent: () => import('./features/auth/register').then((m) => m.Register) },
      { path: '**', title: 'Page not found. Selvage', data: { noindex: true }, loadComponent: () => import('./features/not-found').then((m) => m.NotFound) },
    ],
  },
];
