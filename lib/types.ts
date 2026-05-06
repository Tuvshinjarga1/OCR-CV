export interface Education {
  degree: string | null;
  university: string | null;
  graduation_year: number | null;
  gpa: string | null;
  field_of_study: string | null;
}

export interface Experience {
  company: string | null;
  position: string | null;
  start_date: string | null;
  end_date: string | null;
  duration_years: number | null;
  responsibilities: string[];
}

export interface Certification {
  name: string | null;
  issuer: string | null;
  date: string | null;
}

export interface PersonalInfo {
  full_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  linkedin: string | null;
  github: string | null;
}

export interface Candidate {
  id: string;
  file_name: string;
  pdf_path: string;
  uploaded_at: string;
  raw_text: string;
  personal: PersonalInfo;
  education: Education[];
  experience: Experience[];
  skills: {
    technical: string[];
    soft: string[];
    languages: string[];
  };
  total_experience_years: number | null;
  certifications: Certification[];
  summary: string | null;
  status: "new" | "shortlisted" | "rejected";
  favorite: boolean;
  notes: string;
}

export interface DBSchema {
  candidates: Candidate[];
}

export interface FilterState {
  expMin: number;
  expMax: number;
  educationLevels: string[];
  skills: string[];
  keywords: string;
  location: string;
  gradYearMin: number | null;
  gradYearMax: number | null;
  companies: string[];
  logic: "AND" | "OR";
  sort: "newest" | "experience" | "alpha";
}
