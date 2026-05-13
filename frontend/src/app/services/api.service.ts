import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { UserProfile, CvFile, PortfolioLink } from '../models/profile.models';
import { Company } from '../models/company.models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = 'http://localhost:5000/api';

  // Profile
  getProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.base}/profile`);
  }
  saveProfile(data: Partial<UserProfile>): Observable<UserProfile> {
    return this.http.post<UserProfile>(`${this.base}/profile`, data);
  }
  uploadCv(file: File, description: string, skills: string): Observable<CvFile> {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('description', description);
    fd.append('skills', skills);
    return this.http.post<CvFile>(`${this.base}/profile/cv`, fd);
  }
  uploadCvText(fileName: string, description: string, skills: string): Observable<CvFile> {
    const fd = new FormData();
    const blob = new Blob([fileName], { type: 'text/plain' });
    fd.append('file', blob, fileName);
    fd.append('description', description);
    fd.append('skills', skills);
    return this.http.post<CvFile>(`${this.base}/profile/cv`, fd);
  }
  deleteCv(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/profile/cv/${id}`);
  }
  addPortfolio(title: string, url: string): Observable<PortfolioLink> {
    return this.http.post<PortfolioLink>(`${this.base}/profile/portfolio`, { title, url });
  }
  deletePortfolio(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/profile/portfolio/${id}`);
  }

  // Companies
  getCompanies(): Observable<Company[]> {
    return this.http.get<Company[]>(`${this.base}/companies`);
  }
  addCompany(name: string, website?: string, contactEmail?: string): Observable<Company> {
    return this.http.post<Company>(`${this.base}/companies`, { name, website, contactEmail });
  }
  addBulkCompanies(companies: { name: string; website?: string }[]): Observable<Company[]> {
    return this.http.post<Company[]>(`${this.base}/companies/bulk`, companies);
  }
  deleteCompany(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/companies/${id}`);
  }
  updateCompanyStatus(companyId: number, status: string): Observable<void> {
    return this.http.patch<void>(`${this.base}/companies/${companyId}/status`, { status });
  }

  // Outreach
  analyzeCompany(companyId: number, userProfileId: number): Observable<any> {
    return this.http.post(`${this.base}/outreach/analyze`, { companyId, userProfileId });
  }
  recordAction(companyId: number, send: boolean): Observable<void> {
    return this.http.post<void>(`${this.base}/outreach/action`, { companyId, send });
  }
  regenerateMail(payload: {
    companyId: number;
    userProfileId: number;
    currentSubject: string;
    currentBody: string;
    prompt: string;
  }): Observable<{ subject: string; body: string }> {
    return this.http.post<{ subject: string; body: string }>(
      `${this.base}/outreach/regenerate-mail`, payload
    );
  }
}
