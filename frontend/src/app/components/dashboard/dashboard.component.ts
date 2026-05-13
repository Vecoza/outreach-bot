import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../shared/toast.service';
import { Company } from '../../models/company.models';

const PAGE_SIZE = 10;

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
  private api   = inject(ApiService);
  private toast = inject(ToastService);

  companies: Company[] = [];
  loading = true;
  statusMenuOpenId: number | null = null;
  currentPage = 1;

  ngOnInit() { this.loadCompanies(); }

  loadCompanies() {
    this.loading = true;
    this.api.getCompanies().subscribe({
      next: (c) => { this.companies = c; this.loading = false; },
      error: () => { this.loading = false; }
    });
  }


  get totalPages(): number { return Math.ceil(this.companies.length / PAGE_SIZE); }
  get pagedCompanies(): Company[] {
    const start = (this.currentPage - 1) * PAGE_SIZE;
    return this.companies.slice(start, start + PAGE_SIZE);
  }
  get pages(): number[] { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }
  goToPage(p: number) {
    if (p >= 1 && p <= this.totalPages) this.currentPage = p;
  }

  updateStatus(company: Company, status: string) {
    this.api.updateCompanyStatus(company.id, status).subscribe({
      next: () => {
        company.status = status as any;
        this.statusMenuOpenId = null;
        this.toast.success(`${company.name} → ${status}`);
      },
      error: () => { this.toast.error('Status update nije uspio.'); }
    });
  }

  toggleStatusMenu(id: number, event: Event) {
    event.stopPropagation();
    this.statusMenuOpenId = this.statusMenuOpenId === id ? null : id;
  }

  closeStatusMenu() { this.statusMenuOpenId = null; }

  get totalCompanies()  { return this.companies.length; }
  get sentCount()       { return this.companies.filter(c => c.status === 'Sent').length; }
  get repliedCount()    { return this.companies.filter(c => c.status === 'Replied').length; }
  get conversionRate()  {
    if (!this.sentCount) return '0.0%';
    return ((this.repliedCount / this.sentCount) * 100).toFixed(1) + '%';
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

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('hr', { day:'2-digit', month:'2-digit', year:'2-digit' });
  }

  canUpdateStatus(status: string): boolean {
    return ['Sent', 'Skipped', 'Replied', 'Rejected'].includes(status);
  }
}
