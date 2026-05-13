import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../shared/toast.service';
import { UserProfile } from '../../models/profile.models';
import { Company } from '../../models/company.models';

type QueueItem = Company & { analyzing: boolean; error?: string };
interface MailVersion { subject: string; body: string; }

@Component({
  selector: 'app-outreach-queue',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './outreach-queue.component.html'
})
export class OutreachQueueComponent implements OnInit {
  private api    = inject(ApiService);
  private router = inject(Router);
  private toast  = inject(ToastService);

  queue: QueueItem[] = [];
  profile: UserProfile | null = null;
  currentIndex = 0;
  loadingProfile = true;
  done = false;
  stats = { sent: 0, skipped: 0, total: 0 };

  editMode    = false;
  editSubject = '';
  editBody    = '';
  mailHistory: MailVersion[] = [];

  aiPrompt        = '';
  regenerating    = false;
  regenerateError = '';

  ngOnInit() {
    this.api.getProfile().subscribe({
      next: (p) => {
        this.profile = p;
        this.loadingProfile = false;
        this.loadQueue();
      },
      error: () => { this.loadingProfile = false; }
    });
  }

  loadQueue() {
    this.api.getCompanies().subscribe({
      next: (companies) => {
        this.queue = companies
          .filter(c => ['Pending', 'Error', 'Analyzed'].includes(c.status))
          .map(c => ({ ...c, analyzing: false }));
        this.stats.total = this.queue.length;
        if (this.queue.length > 0) this.processCurrentItem();
      }
    });
  }

  get current(): QueueItem | undefined { return this.queue[this.currentIndex]; }
  get progress(): number {
    return this.stats.total > 0 ? Math.round((this.currentIndex / this.stats.total) * 100) : 0;
  }

  processCurrentItem() {
    const item = this.current;
    if (!item) return;
    this.resetEditor();
    if (item.status === 'Analyzed' && item.analysis) {
      this.initEditor(item.analysis.generatedSubject ?? '', item.analysis.generatedBody ?? '');
    } else {
      this.analyzeCurrentCompany();
    }
  }

  analyzeCurrentCompany() {
    const item = this.current;
    if (!item || !this.profile) return;
    item.analyzing = true;
    item.error = undefined;

    this.api.analyzeCompany(item.id, this.profile.id).subscribe({
      next: () => {
        this.api.getCompanies().subscribe({
          next: (companies) => {
            const updated = companies.find(c => c.id === item.id);
            if (updated) {
              Object.assign(item, updated, { analyzing: false });
              this.initEditor(
                updated.analysis?.generatedSubject ?? '',
                updated.analysis?.generatedBody ?? ''
              );
            }
          }
        });
      },
      error: () => {
        item.analyzing = false;
        item.error = 'Greška pri analizi firme.';
        this.toast.error(`Analiza ${item.name} nije uspjela.`);
      }
    });
  }

  initEditor(subject: string, body: string) {
    this.editSubject = subject;
    this.editBody    = body;
    this.mailHistory = [{ subject, body }];
    this.editMode    = false;
  }

  resetEditor() {
    this.editSubject     = '';
    this.editBody        = '';
    this.mailHistory     = [];
    this.editMode        = false;
    this.aiPrompt        = '';
    this.regenerateError = '';
  }

  toggleEditMode() { this.editMode = !this.editMode; }

  regenerateMail() {
    const item = this.current;
    if (!item || !this.profile || !this.aiPrompt.trim()) return;
    this.regenerating    = true;
    this.regenerateError = '';

    this.api.regenerateMail({
      companyId:      item.id,
      userProfileId:  this.profile.id,
      currentSubject: this.editSubject,
      currentBody:    this.editBody,
      prompt:         this.aiPrompt
    }).subscribe({
      next: (result) => {
        this.mailHistory.push({ subject: this.editSubject, body: this.editBody });
        this.editSubject  = result.subject;
        this.editBody     = result.body;
        this.aiPrompt     = '';
        this.regenerating = false;
        this.editMode     = true;
        this.toast.success('Mail regenerisan.');
      },
      error: () => {
        this.regenerateError = 'Greška pri regeneraciji. Pokušaj ponovo.';
        this.regenerating    = false;
        this.toast.error('Regeneracija nije uspjela.');
      }
    });
  }

  revertMail() {
    if (!this.canRevert) return;
    this.mailHistory.pop();
    const prev = this.mailHistory[this.mailHistory.length - 1];
    this.editSubject = prev.subject;
    this.editBody    = prev.body;
    this.toast.info('Vraćena prethodna verzija.');
  }

  sendMail() {
    const item = this.current;
    if (!item || !this.profile) return;

    const to      = item.contactEmail ?? '';
    const subject = this.editSubject || item.analysis?.generatedSubject || 'Aplikacija za posao';
    const body    = this.editBody    || item.analysis?.generatedBody    || '';

    const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(url, '_blank');

    this.api.recordAction(item.id, true).subscribe();
    this.toast.success(`Mail za ${item.name} otvoren u Gmailu.`);
    this.stats.sent++;
    this.nextItem();
  }

  skipCompany() {
    const item = this.current;
    if (!item) return;
    this.api.recordAction(item.id, false).subscribe();
    this.stats.skipped++;
    this.nextItem();
  }

  nextItem() {
    this.currentIndex++;
    if (this.currentIndex >= this.queue.length) {
      this.done = true;
    } else {
      this.processCurrentItem();
    }
  }

  getSelectedCv() {
    const item = this.current;
    if (!item?.analysis?.selectedCvId || !this.profile) return null;
    return this.profile.cvFiles.find(c => c.id === parseInt(item.analysis!.selectedCvId!)) ?? null;
  }

  getSkillTags(skills: string): string[] {
    return (skills || '').split(',').map(s => s.trim()).filter(Boolean);
  }

  getTechTags(techStack: string): string[] {
    return (techStack || '').split(',').map(s => s.trim()).filter(Boolean);
  }

  get canRevert(): boolean { return this.mailHistory.length >= 2; }
  goToDashboard() { this.router.navigate(['/dashboard']); }
}
