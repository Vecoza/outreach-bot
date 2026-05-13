import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../shared/toast.service';
import { UserProfile } from '../../models/profile.models';

@Component({
  selector: 'app-profile-setup',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profile-setup.component.html'
})
export class ProfileSetupComponent implements OnInit {
  private api    = inject(ApiService);
  private router = inject(Router);
  private toast  = inject(ToastService);

  profile: UserProfile | null = null;
  loading = true;

  // Identity edit
  editingIdentity = false;
  identityForm = { firstName: '', lastName: '', email: '', gitHub: '', linkedIn: '', aboutMe: '' };
  savingIdentity = false;

  // CV
  showCvForm = false;
  newCv = { fileName: '', description: '', skills: '' };
  newCvFile: File | null = null;
  cvError = '';

  // Portfolio
  showPortfolioForm = false;
  newPortfolio = { title: '', url: '' };
  portfolioError = '';

  ngOnInit() {
    this.api.getProfile().subscribe({
      next: (p) => { this.profile = p; this.loading = false; this.syncForm(); },
      error: () => { this.loading = false; this.router.navigate(['/onboarding']); }
    });
  }

  syncForm() {
    if (!this.profile) return;
    this.identityForm = {
      firstName: this.profile.firstName  ?? '',
      lastName:  this.profile.lastName   ?? '',
      email:     this.profile.email      ?? '',
      gitHub:    this.profile.gitHub     ?? '',
      linkedIn:  this.profile.linkedIn   ?? '',
      aboutMe:   this.profile.aboutMe    ?? ''
    };
  }

  startEditIdentity() { this.syncForm(); this.editingIdentity = true; }
  cancelEditIdentity() { this.editingIdentity = false; this.syncForm(); }

  saveIdentity() {
    if (!this.profile) return;
    this.savingIdentity = true;
    this.api.saveProfile(this.identityForm).subscribe({
      next: (p) => {
        this.profile        = p;
        this.editingIdentity = false;
        this.savingIdentity  = false;
        this.syncForm();
        this.toast.success('Profil ažuriran.');
      },
      error: () => { this.savingIdentity = false; this.toast.error('Greška pri čuvanju.'); }
    });
  }

  onCvFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      this.newCvFile = input.files[0];
      this.newCv.fileName = input.files[0].name;
    }
  }

  addCv() {
    this.cvError = '';
    if (!this.newCv.fileName || !this.newCv.description || !this.newCv.skills) {
      this.cvError = 'Popuni sva polja.'; return;
    }
    const obs = this.newCvFile
      ? this.api.uploadCv(this.newCvFile, this.newCv.description, this.newCv.skills)
      : this.api.uploadCvText(this.newCv.fileName, this.newCv.description, this.newCv.skills);
    obs.subscribe({
      next: (cv) => {
        this.profile?.cvFiles.push(cv);
        this.newCv = { fileName: '', description: '', skills: '' };
        this.newCvFile = null;
        this.showCvForm = false;
        this.toast.success('CV dodan.');
      },
      error: () => { this.cvError = 'Greška pri dodavanju.'; }
    });
  }

  deleteCv(id: number) {
    this.api.deleteCv(id).subscribe({
      next: () => {
        if (this.profile) this.profile.cvFiles = this.profile.cvFiles.filter(c => c.id !== id);
        this.toast.success('CV obrisan.');
      }
    });
  }

  addPortfolio() {
    this.portfolioError = '';
    if (!this.newPortfolio.title || !this.newPortfolio.url) {
      this.portfolioError = 'Popuni naziv i URL.'; return;
    }
    this.api.addPortfolio(this.newPortfolio.title, this.newPortfolio.url).subscribe({
      next: (link) => {
        this.profile?.portfolioLinks.push(link);
        this.newPortfolio = { title: '', url: '' };
        this.showPortfolioForm = false;
        this.toast.success('Link dodan.');
      },
      error: () => { this.portfolioError = 'Greška pri dodavanju.'; }
    });
  }

  deletePortfolio(id: number) {
    this.api.deletePortfolio(id).subscribe({
      next: () => {
        if (this.profile) this.profile.portfolioLinks = this.profile.portfolioLinks.filter(l => l.id !== id);
        this.toast.success('Link obrisan.');
      }
    });
  }

  getSkillTags(skills: string): string[] {
    return (skills || '').split(',').map(s => s.trim()).filter(Boolean);
  }

  resetSession() {
    if (confirm('Ovo će te prebaciti na onboarding. Nastavi?')) {
      this.router.navigate(['/onboarding']);
    }
  }
}
