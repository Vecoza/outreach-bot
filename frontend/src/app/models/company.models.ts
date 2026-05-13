export interface Company {
  id: number;
  name: string;
  website?: string;
  contactEmail?: string;
  status: CompanyStatus;
  createdAt: string;
  analysis?: CompanyAnalysis;
}

export type CompanyStatus = 'Pending' | 'Analyzing' | 'Analyzed' | 'Sent' | 'Skipped' | 'Error' | 'Replied' | 'Rejected';

export interface CompanyAnalysis {
  description?: string;
  industry?: string;
  techStack?: string;
  culture?: string;
  hasOpenPositions: boolean;
  openPositions?: OpenPosition[];
  selectedCvId?: string;
  generatedSubject?: string;
  generatedBody?: string;
}

export interface OpenPosition {
  title: string;
  url?: string;
  description?: string;
}
