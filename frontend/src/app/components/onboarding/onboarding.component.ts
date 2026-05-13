import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../services/api.service';

interface CvEntry { fileName: string; description: string; skills: string; file?: File; }
interface PortfolioEntry { title: string; url: string; }

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './onboarding.component.html',
  styleUrl: './onboarding.component.css'
})
export class OnboardingComponent implements OnInit {
  private fb     = inject(FormBuilder);
  private api    = inject(ApiService);
  private router = inject(Router);

  step = 1;
  saving = false;
  error = '';


  profileForm: FormGroup = this.fb.group({
    firstName: ['', Validators.required],
    lastName:  ['', Validators.required],
    email:     ['', [Validators.required, Validators.email]],
    github:    [''],
    linkedIn:  [''],
    aboutMe:   ['']
  });


  cvList: CvEntry[] = [];
  newCv: CvEntry = { fileName: '', description: '', skills: '' };
  newCvFile: File | null = null;
  cvError = '';

  portfolioList: PortfolioEntry[] = [];
  newPortfolio: PortfolioEntry = { title: '', url: '' };
  portfolioError = '';

  ngOnInit() {
    this.api.getProfile().subscribe({
      next: (p) => { this.router.navigate(['/dashboard']); },
      error: () => {  }
    });
  }

  get progressWidth(): string {
    return `${(this.step / 3) * 100}%`;
  }

  get stepLabel(): string {
    return `STEP_0${this.step} / 03`;
  }

  get stepSubLabel(): string {
    const labels: Record<number, string> = {
      1: 'ONBOARDING // IDENTITY',
      2: 'ONBOARDING // CV_FILES',
      3: 'ONBOARDING // PORTFOLIO'
    };
    return labels[this.step];
  }


  goToStep2() {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    this.step = 2;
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
      this.cvError = 'Popuni sva polja za CV.';
      return;
    }
    this.cvList.push({ ...this.newCv, file: this.newCvFile ?? undefined });
    this.newCv = { fileName: '', description: '', skills: '' };
    this.newCvFile = null;
    const fileInput = document.getElementById('cv-file-input') as HTMLInputElement;
    if (fileInput) fileInput.value = '';
  }

  removeCv(index: number) {
    this.cvList.splice(index, 1);
  }

  goToStep3() {
    if (this.cvList.length === 0) {
      this.cvError = 'Dodaj barem jedan CV.';
      return;
    }
    this.step = 3;
  }

  
  addPortfolio() {
    this.portfolioError = '';
    if (!this.newPortfolio.title || !this.newPortfolio.url) {
      this.portfolioError = 'Popuni naziv i URL.';
      return;
    }
    this.portfolioList.push({ ...this.newPortfolio });
    this.newPortfolio = { title: '', url: '' };
  }

  removePortfolio(index: number) {
    this.portfolioList.splice(index, 1);
  }

  async finishSetup() {
    if (this.portfolioList.length === 0) {
      this.portfolioError = 'Dodaj barem jedan portfolio link.';
      return;
    }
    this.saving = true;
    this.error = '';

    try {
   
      const profileData = this.profileForm.value;
      const profile = await this.api.saveProfile(profileData).toPromise();
      if (!profile) throw new Error('Profile save failed');


      for (const cv of this.cvList) {
        if (cv.file) {
          await this.api.uploadCv(cv.file, cv.description, cv.skills).toPromise();
        } else {

          await this.api.uploadCvText(cv.fileName, cv.description, cv.skills).toPromise();
        }
      }

      for (const link of this.portfolioList) {
        await this.api.addPortfolio(link.title, link.url).toPromise();
      }

      this.router.navigate(['/dashboard']);
    } catch (e) {
      this.error = 'Greška pri čuvanju. Pokušaj ponovo.';
      this.saving = false;
    }
  }

  isEmailValid(): boolean {
    const emailCtrl = this.profileForm.get('email');
    return !!(emailCtrl?.valid && emailCtrl?.value);
  }

  getSkillTags(skills: string): string[] {
    return skills.split(',').map(s => s.trim()).filter(Boolean);
  }
}
