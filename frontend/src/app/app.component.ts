import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { filter } from 'rxjs/operators';
import { ApiService } from './services/api.service';
import { ToastComponent } from './shared/toast.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule, ToastComponent],
  styleUrl: './app.component.css',
  templateUrl: './app.component.html'
})
export class AppComponent implements OnInit {
  private router = inject(Router);
  private api    = inject(ApiService);

  showSidebar     = false;
  profileName     = '';
  companyCount    = 0;
  isProfileActive = false;

  ngOnInit() {
    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e) => {
      const url = (e as NavigationEnd).urlAfterRedirects;
      this.showSidebar     = !url.includes('/onboarding');
      this.isProfileActive = url.includes('/profile');
      if (this.showSidebar) this.loadSidebarData();
    });

    if (!window.location.pathname.includes('onboarding')) {
      this.isProfileActive = window.location.pathname.includes('/profile');
      this.loadSidebarData();
    }
  }

  loadSidebarData() {
    this.api.getProfile().subscribe({
      next: (p) => { this.profileName = `${p.firstName} ${p.lastName}`; },
      error: () => {}
    });
    this.api.getCompanies().subscribe({
      next: (c) => { this.companyCount = c.length; },
      error: () => {}
    });
  }
}
