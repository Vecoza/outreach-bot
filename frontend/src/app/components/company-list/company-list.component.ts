import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { Company } from '../../models/company.models';

@Component({
  selector: 'app-company-list',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './company-list.component.html'
})
export class CompanyListComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);

  companies: Company[] = [];
  loading = false;

  newCompany = { name: '', website: '', contactEmail: '' };
  bulkText = '';
  showBulkInput = false;
  addingBulk = false;

  ngOnInit() { this.loadCompanies(); }

  loadCompanies() {
    this.loading = true;
    this.api.getCompanies().subscribe({
      next: (c) => { this.companies = c; this.loading = false; },
      error: () => { this.loading = false; }
    });
  }

  addCompany() {
    if (!this.newCompany.name) return;
    this.api.addCompany(
      this.newCompany.name,
      this.newCompany.website || undefined,
      this.newCompany.contactEmail || undefined
    ).subscribe({
      next: (c) => {
        this.companies.unshift(c);
        this.newCompany = { name: '', website: '', contactEmail: '' };
      }
    });
  }

  addBulk() {
    const lines = this.bulkText.trim().split('\n').filter(l => l.trim());
    const parsed = lines.map(line => {
      const parts = line.split(',').map(s => s.trim());
      return { name: parts[0], website: parts[1] || undefined };
    }).filter(c => c.name);

    if (!parsed.length) return;
    this.addingBulk = true;
    this.api.addBulkCompanies(parsed).subscribe({
      next: (companies) => {
        this.companies.unshift(...companies);
        this.bulkText = '';
        this.showBulkInput = false;
        this.addingBulk = false;
      },
      error: () => { this.addingBulk = false; }
    });
  }

  deleteCompany(id: number) {
    this.api.deleteCompany(id).subscribe({
      next: () => { this.companies = this.companies.filter(c => c.id !== id); }
    });
  }

  startOutreach() {
    const pending = this.companies.filter(c => c.status === 'Pending' || c.status === 'Error');
    if (pending.length === 0) return;
    this.router.navigate(['/outreach']);
  }

  getStatusClass(status: string): string {
    const map: Record<string, string> = {
      Pending: 'badge-pending',
      Analyzing: 'badge-analyzing',
      Analyzed: 'badge-analyzed',
      Sent: 'badge-sent',
      Skipped: 'badge-skipped',
      Error: 'badge-error'
    };
    return map[status] || 'badge-pending';
  }

  getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      Pending: 'Na čekanju', Analyzing: 'Analizira se...',
      Analyzed: 'Analizirano', Sent: 'Poslano',
      Skipped: 'Preskočeno', Error: 'Greška'
    };
    return map[status] || status;
  }

  get pendingCount() { return this.companies.filter(c => c.status === 'Pending').length; }
  get sentCount() { return this.companies.filter(c => c.status === 'Sent').length; }
}
