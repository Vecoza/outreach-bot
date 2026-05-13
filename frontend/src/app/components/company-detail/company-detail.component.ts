import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../shared/toast.service';
import { UserProfile } from '../../models/profile.models';
import { Company } from '../../models/company.models';

@Component({
  selector: 'app-company-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './company-detail.component.html'
})
export class CompanyDetailComponent implements OnInit {
  private route  = inject(ActivatedRoute);
  private router = inject(Router);
  private api    = inject(ApiService);
  private toast  = inject(ToastService);

  company: Company | null = null;
  profile: UserProfile | null = null;
  loading = true;
  analyzing = false;
  analyzeError = '';


  editingMail = false;
  editSubject = '';
  editBody    = '';

 
  aiPrompt     = '';
  regenerating = false;
  regenError   = '';
  mailHistory: { subject: string; body: string }[] = [];


  showStatusMenu = false;

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!id) { this.router.navigate(['/dashboard']); return; }

    this.api.getProfile().subscribe({ next: (p) => { this.profile = p; } });
    this.loadCompany(id);
  }

  loadCompany(id: number) {
    this.loading = true;
    this.api.getCompanies().subscribe({
      next: (companies) => {
        this.company = companies.find(c => c.id === id) ?? null;
        if (!this.company) { this.router.navigate(['/dashboard']); return; }
        if (this.company.analysis) {
          this.initMailEditor(
            this.company.analysis.generatedSubject ?? '',
            this.company.analysis.generatedBody ?? ''
          );
        }
        this.loading = false;
      },
      error: () => { this.loading = false; }
    });
  }

 
  private extractField(blob: string, field: string): string | null {
    const t = (blob ?? '').trim();
    if (!t.startsWith('{')) return null;
 
    try {
      const parsed = JSON.parse(t);
      const v = parsed[field];
      if (v != null) return Array.isArray(v) ? v.join(', ') : String(v);
    } catch {}
    
    const strMatch = t.match(new RegExp(`"${field}"\\s*:\\s*"([^"\\\\]*(?:\\\\.[^"\\\\]*)*)"`));
    if (strMatch?.[1]) return strMatch[1];
  
    const arrMatch = t.match(new RegExp(`"${field}"\\s*:\\s*\\[([^\\]]*)\\]`));
    if (arrMatch?.[1])
      return arrMatch[1].replace(/"/g, '').split(',').map(s => s.trim()).filter(Boolean).join(', ');
    return null;
  }

  private parseMailBlob(value: string): { subject: string; body: string } | null {
    const t = (value ?? '').trim();
    if (!t.startsWith('{')) return null;
    try {
      const p = JSON.parse(t);
      if (p?.subject && p?.body) return { subject: p.subject, body: p.body };
    } catch {}
    try {
      const subjectMatch = t.match(/"subject"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
      const bodyKeyIdx   = t.indexOf('"body"');
      if (subjectMatch?.[1] && bodyKeyIdx >= 0) {
        const afterBodyKey = t.slice(bodyKeyIdx + 6).replace(/^\s*:\s*"/, '');
        const lastQuote    = afterBodyKey.lastIndexOf('"');
        if (lastQuote > 0)
          return { subject: subjectMatch[1], body: afterBodyKey.slice(0, lastQuote).trim() };
      }
    } catch {}
    return null;
  }

  get displayDescription(): string {
    const desc = this.company?.analysis?.description ?? '';
    return this.extractField(desc, 'description') ?? desc;
  }

  get displayIndustry(): string {
    const ind = this.company?.analysis?.industry ?? '';
    if (ind && !ind.trim().startsWith('{')) return ind;
    return this.extractField(this.company?.analysis?.description ?? '', 'industry') ?? ind;
  }

  get displayTechStack(): string {
    const tech = this.company?.analysis?.techStack ?? '';
    if (tech && !tech.trim().startsWith('{') && !tech.trim().startsWith('[')) return tech;
    return this.extractField(this.company?.analysis?.description ?? '', 'techStack') ?? tech;
  }

  get displayCulture(): string {
    const culture = this.company?.analysis?.culture ?? '';
    if (culture && !culture.trim().startsWith('{')) return culture;
    return this.extractField(this.company?.analysis?.description ?? '', 'culture') ?? culture;
  }

  initMailEditor(subject: string, body: string) {
    let finalSubject = subject;
    let finalBody    = body;

   
    for (const val of [body, subject]) {
      const mail = this.parseMailBlob(val);
      if (mail) { finalSubject = mail.subject; finalBody = mail.body; break; }
    }

    this.editSubject = finalSubject;
    this.editBody    = finalBody;
    this.mailHistory = [{ subject: finalSubject, body: finalBody }];
  }

  analyze() {
    if (!this.company || !this.profile) return;
    this.analyzing    = true;
    this.analyzeError = '';

    this.api.analyzeCompany(this.company.id, this.profile.id).subscribe({
      next: () => {
        this.api.getCompanies().subscribe({
          next: (companies) => {
            const updated = companies.find(c => c.id === this.company?.id);
            if (updated) {
              this.company = updated;
              this.initMailEditor(
                updated.analysis?.generatedSubject ?? '',
                updated.analysis?.generatedBody ?? ''
              );
            }
            this.analyzing = false;
            this.toast.success('Analiza završena.');
          }
        });
      },
      error: () => {
        this.analyzing    = false;
        this.analyzeError = 'Greška pri analizi. Pokušaj ponovo.';
        this.toast.error('Analiza nije uspjela.');
      }
    });
  }

  sendMail() {
    if (!this.company) return;
    const subject = this.editSubject || this.company.analysis?.generatedSubject || 'Aplikacija za posao';
    const body    = this.editBody    || this.company.analysis?.generatedBody    || '';
    const to      = this.company.contactEmail ?? '';
    const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(url, '_blank');

    this.api.recordAction(this.company.id, true).subscribe({
      next: () => {
        if (this.company) this.company = { ...this.company, status: 'Sent' };
        this.toast.success('Mail otvoren u Gmailu.');
      }
    });
  }

  regenerateMail() {
    if (!this.company || !this.profile || !this.aiPrompt.trim()) return;
    this.regenerating = true;
    this.regenError   = '';

    this.api.regenerateMail({
      companyId:      this.company.id,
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
        this.toast.success('Mail regenerisan.');
      },
      error: () => {
        this.regenError   = 'Greška pri regeneraciji.';
        this.regenerating = false;
      }
    });
  }

  revertMail() {
    if (this.mailHistory.length < 2) return;
    this.mailHistory.pop();
    const prev = this.mailHistory[this.mailHistory.length - 1];
    this.editSubject = prev.subject;
    this.editBody    = prev.body;
    this.toast.info('Vraćena prethodna verzija.');
  }

  updateStatus(status: string) {
    if (!this.company) return;
    this.api.updateCompanyStatus(this.company.id, status).subscribe({
      next: () => {
        if (this.company) this.company = { ...this.company, status: status as any };
        this.showStatusMenu = false;
        this.toast.success(`Status → ${status}`);
      }
    });
  }

  getTechTags(tech: string): string[] {
    return (tech || '').split(',').map(s => s.trim()).filter(Boolean);
  }

  getSkillTags(skills: string): string[] {
    return (skills || '').split(',').map(s => s.trim()).filter(Boolean);
  }

  getSelectedCv() {
    if (!this.company?.analysis?.selectedCvId || !this.profile) return null;
    return this.profile.cvFiles.find(c => c.id === parseInt(this.company!.analysis!.selectedCvId!)) ?? null;
  }

  getBadgeClass(status: string): string {
    const map: Record<string, string> = {
      Pending:'badge-pending', Analyzing:'badge-analyzing', Analyzed:'badge-analyzed',
      Sent:'badge-sent', Skipped:'badge-skipped', Replied:'badge-replied',
      Rejected:'badge-rejected', Error:'badge-error'
    };
    return map[status] || 'badge-pending';
  }

  getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      Pending:'PENDING', Analyzing:'ANALYZING', Analyzed:'ANALYZED', Sent:'SENT',
      Skipped:'SKIPPED', Replied:'REPLIED', Rejected:'REJECTED', Error:'ERROR'
    };
    return map[status] || status.toUpperCase();
  }

  get canRevert(): boolean { return this.mailHistory.length >= 2; }
}
