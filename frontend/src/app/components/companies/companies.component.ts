import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../shared/toast.service';
import { UserProfile } from '../../models/profile.models';
import { Company } from '../../models/company.models';

interface ParsedCompany { name: string; website?: string; contactEmail?: string; }

const PAGE_SIZE = 10;

@Component({
  selector: 'app-companies',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './companies.component.html',
  styleUrl: './companies.component.css'
})
export class CompaniesComponent implements OnInit {
  private api    = inject(ApiService);
  private router = inject(Router);
  private toast  = inject(ToastService);

  companies: Company[] = [];
  profile: UserProfile | null = null;
  loading = false;
  activeTab: 'manual' | 'bulk' = 'manual';

  // Manual form
  manual = { name: '', website: '', contactEmail: '' };
  manualError = '';
  addingManual = false;

  // Bulk
  bulkText = '';
  bulkParsed: ParsedCompany[] = [];
  bulkError = '';
  addingBulk = false;
  showBulkPreview = false;

  // Slide-in panel
  selectedCompany: Company | null = null;
  panelAnalyzing = false;
  panelError = '';

  // Pagination
  currentPage = 1;

  ngOnInit() {
    this.loadCompanies();
    this.api.getProfile().subscribe({ next: (p) => { this.profile = p; } });
  }

  loadCompanies() {
    this.loading = true;
    this.api.getCompanies().subscribe({
      next: (c) => { this.companies = c; this.loading = false; },
      error: () => { this.loading = false; }
    });
  }

  // ── Pagination ───────────────────────────────
  get totalPages(): number { return Math.ceil(this.companies.length / PAGE_SIZE); }
  get pagedCompanies(): Company[] {
    const start = (this.currentPage - 1) * PAGE_SIZE;
    return this.companies.slice(start, start + PAGE_SIZE);
  }
  get pages(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  goToPage(p: number) {
    if (p >= 1 && p <= this.totalPages) this.currentPage = p;
  }

  // ── Slide-in panel ───────────────────────────
  openPanel(company: Company) {
    this.selectedCompany = company;
    this.panelError = '';
  }

  closePanel() {
    this.selectedCompany = null;
    this.panelError = '';
    this.panelAnalyzing = false;
  }

  analyzeFromPanel() {
    if (!this.selectedCompany || !this.profile) return;
    this.panelAnalyzing = true;
    this.panelError = '';

    this.api.analyzeCompany(this.selectedCompany.id, this.profile.id).subscribe({
      next: () => {
        this.api.getCompanies().subscribe({
          next: (companies) => {
            const updated = companies.find(c => c.id === this.selectedCompany?.id);
            if (updated) {
              const idx = this.companies.findIndex(c => c.id === updated.id);
              if (idx !== -1) this.companies[idx] = updated;
              this.selectedCompany = updated;
            }
            this.panelAnalyzing = false;
            this.toast.success(`${this.selectedCompany?.name} analiziran.`);
          }
        });
      },
      error: () => {
        this.panelAnalyzing = false;
        this.panelError = 'Greška pri analizi. Pokušaj ponovo.';
        this.toast.error('Analiza nije uspjela.');
      }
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

  get panelDescription(): string {
    const desc = this.selectedCompany?.analysis?.description ?? '';
    return this.extractField(desc, 'description') ?? desc;
  }

  get panelIndustry(): string {
    const ind = this.selectedCompany?.analysis?.industry ?? '';
    if (ind && !ind.trim().startsWith('{')) return ind;
    return this.extractField(this.selectedCompany?.analysis?.description ?? '', 'industry') ?? ind;
  }

  get panelTechStack(): string {
    const tech = this.selectedCompany?.analysis?.techStack ?? '';
    if (tech && !tech.trim().startsWith('{') && !tech.trim().startsWith('[')) return tech;
    return this.extractField(this.selectedCompany?.analysis?.description ?? '', 'techStack') ?? tech;
  }

  get panelCulture(): string {
    const culture = this.selectedCompany?.analysis?.culture ?? '';
    if (culture && !culture.trim().startsWith('{')) return culture;
    return this.extractField(this.selectedCompany?.analysis?.description ?? '', 'culture') ?? culture;
  }

  get panelMail(): { subject: string; body: string } {
    const a = this.selectedCompany?.analysis;
    if (!a) return { subject: '', body: '' };
    for (const val of [a.generatedBody ?? '', a.generatedSubject ?? '']) {
      const mail = this.parseMailBlob(val);
      if (mail) return mail;
    }
    return { subject: a.generatedSubject ?? 'Aplikacija za posao', body: a.generatedBody ?? '' };
  }

  sendMailFromPanel() {
    const c = this.selectedCompany;
    if (!c?.analysis) return;
    const { subject, body } = this.panelMail;
    const to  = c.contactEmail ?? '';
    const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.open(url, '_blank');
    this.api.recordAction(c.id, true).subscribe({
      next: () => {
        const idx = this.companies.findIndex(x => x.id === c.id);
        if (idx !== -1) this.companies[idx] = { ...this.companies[idx], status: 'Sent' };
        if (this.selectedCompany) this.selectedCompany = { ...this.selectedCompany, status: 'Sent' };
        this.toast.success(`Mail za ${c.name} otvoren u Gmailu.`);
      }
    });
  }

  updateStatusFromPanel(status: string) {
    const c = this.selectedCompany;
    if (!c) return;
    this.api.updateCompanyStatus(c.id, status).subscribe({
      next: () => {
        const idx = this.companies.findIndex(x => x.id === c.id);
        if (idx !== -1) this.companies[idx] = { ...this.companies[idx], status: status as any };
        this.selectedCompany = { ...c, status: status as any };
        this.toast.success(`Status → ${status}`);
      }
    });
  }

  // ── Manual add ───────────────────────────────
  addManual() {
    this.manualError = '';
    if (!this.manual.name.trim()) { this.manualError = 'Naziv firme je obavezan.'; return; }
    this.addingManual = true;
    this.api.addCompany(
      this.manual.name.trim(),
      this.manual.website.trim() || undefined,
      this.manual.contactEmail.trim() || undefined
    ).subscribe({
      next: (c) => {
        this.companies.unshift(c);
        this.manual = { name: '', website: '', contactEmail: '' };
        this.addingManual = false;
        this.toast.success(`${c.name} dodana.`);
      },
      error: () => { this.manualError = 'Greška pri dodavanju.'; this.addingManual = false; }
    });
  }

  // ── Bulk ─────────────────────────────────────
  parseBulk() {
    this.bulkError = '';
    this.bulkParsed = [];
    const lines = this.bulkText.trim().split('\n').filter(l => l.trim());
    if (!lines.length) { this.bulkError = 'Unesi barem jednu firmu.'; return; }
    for (const line of lines) {
      const trimmed = line.trim();
      const parenMatch = trimmed.match(/^(.+?)\(([^)]*)\)$/);
      if (parenMatch) {
        const name    = parenMatch[1].trim();
        const parts   = parenMatch[2].split(',').map(s => s.trim()).filter(Boolean);
        const website = parts.find(p => p.includes('.') && !p.includes('@'));
        const email   = parts.find(p => p.includes('@'));
        this.bulkParsed.push({ name, website, contactEmail: email });
      } else {
        const parts   = trimmed.split(',').map(s => s.trim());
        this.bulkParsed.push({ name: parts[0], website: parts[1] });
      }
    }
    this.showBulkPreview = true;
  }

  confirmBulk() {
    if (!this.bulkParsed.length) return;
    this.addingBulk = true;
    this.api.addBulkCompanies(this.bulkParsed).subscribe({
      next: (companies) => {
        this.companies.unshift(...companies);
        this.bulkText = '';
        this.bulkParsed = [];
        this.showBulkPreview = false;
        this.addingBulk = false;
        this.toast.success(`${companies.length} firmi dodano.`);
      },
      error: () => { this.bulkError = 'Greška pri dodavanju.'; this.addingBulk = false; }
    });
  }

  cancelBulkPreview() { this.showBulkPreview = false; this.bulkParsed = []; }

  deleteCompany(id: number, event: Event) {
    event.stopPropagation();
    if (this.selectedCompany?.id === id) this.closePanel();
    this.api.deleteCompany(id).subscribe({
      next: () => {
        this.companies = this.companies.filter(c => c.id !== id);
        this.toast.success('Firma uklonjena.');
      }
    });
  }

  startOutreach() { this.router.navigate(['/outreach']); }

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

  getTechTags(tech: string): string[] {
    return (tech || '').split(',').map(s => s.trim()).filter(Boolean);
  }

  getSelectedCvName(): string {
    const c = this.selectedCompany;
    if (!c?.analysis?.selectedCvId || !this.profile) return '';
    const cv = this.profile.cvFiles.find(x => x.id === parseInt(c.analysis!.selectedCvId!));
    return cv?.fileName ?? '';
  }

  get pendingCount() {
    return this.companies.filter(c => c.status === 'Pending' || c.status === 'Analyzed').length;
  }
}
