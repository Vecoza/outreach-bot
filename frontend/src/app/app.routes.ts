import { Routes } from '@angular/router';
import { OnboardingComponent } from './components/onboarding/onboarding.component';
import { ProfileSetupComponent } from './components/profile-setup/profile-setup.component';
import { CompaniesComponent } from './components/companies/companies.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { OutreachQueueComponent } from './components/outreach-queue/outreach-queue.component';
import { authGuard, onboardingGuard } from './guards/auth.guard';
import { CompanyDetailComponent } from './components/company-detail/company-detail.component';


export const routes: Routes = [
  { path: '',           redirectTo: '/onboarding', pathMatch: 'full' },
  { path: 'onboarding', component: OnboardingComponent, canActivate: [onboardingGuard] },
  { path: 'dashboard',  component: DashboardComponent,  canActivate: [authGuard] },
  { path: 'companies',  component: CompaniesComponent,  canActivate: [authGuard] },
   { path: 'companies/:id',component: CompanyDetailComponent, canActivate: [authGuard] },
  { path: 'profile',    component: ProfileSetupComponent, canActivate: [authGuard] },
  { path: 'outreach',   component: OutreachQueueComponent, canActivate: [authGuard] },
  { path: '**',         redirectTo: '/onboarding' }
];
