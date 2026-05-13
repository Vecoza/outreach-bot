export interface UserProfile {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  gitHub?: string;
  linkedIn?: string;
  aboutMe?: string;
  cvFiles: CvFile[];
  portfolioLinks: PortfolioLink[];
}

export interface CvFile {
  id: number;
  fileName: string;
  description?: string;
  skills?: string;
  uploadedAt: string;
}

export interface PortfolioLink {
  id: number;
  title: string;
  url: string;
}
