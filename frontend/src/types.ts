// Mirrors the JSON returned by the Spring Boot API.

export type Verdict = "STRONG" | "GOOD" | "FAIR" | "WEAK" | "OFFER_BELOW_MARKET" | "NO_PIPELINE";
export type PartKey = "package" | "placement" | "talent" | "trend" | "quality";

export type CompanyStatus = "NONE" | "PENDING" | "VERIFIED" | "REJECTED";

export interface User {
  id: number;
  email: string;
  fullName: string;
  companyName: string;
  role: "HR" | "ADMIN";
  emailVerified: boolean;
  companyStatus: CompanyStatus;
  jobTitle: string | null;
}

export interface Preferences {
  theme?: "light" | "dark" | "system";
  motion?: "full" | "reduced";
  startPage?: "home" | "search";
  driveReminders?: boolean;
  weeklyDigest?: boolean;
  verificationUpdates?: boolean;
}

export interface Account {
  id: number;
  email: string;
  fullName: string;
  companyName: string;
  role: "HR" | "ADMIN";
  emailVerified: boolean;
  jobTitle: string | null;
  phone: string | null;
  companyWebsite: string | null;
  linkedinUrl: string | null;
  companyStatus: CompanyStatus;
  companyMethod: "DOMAIN" | "ADMIN" | null;
  companyNote: string | null;
  companyRequestedAt: string | null;
  companyReviewedAt: string | null;
  personalEmail: boolean;
  preferences: Preferences;
  createdAt: string;
  mailEnabled: boolean;
}

export interface CodeSent {
  emailed: boolean;
  sentTo: string;
  devCode: string | null;
  resendInSeconds: number;
}

export interface VerificationRequest {
  userId: number;
  fullName: string;
  email: string;
  personalEmail: boolean;
  companyName: string;
  jobTitle: string | null;
  companyWebsite: string | null;
  linkedinUrl: string | null;
  note: string | null;
  status: CompanyStatus;
  method: "DOMAIN" | "ADMIN" | null;
  requestedAt: string | null;
  reviewedAt: string | null;
}

export interface City {
  name: string;
  state: string;
  latitude: number;
  longitude: number;
  colleges: number;
}

export interface Role {
  code: string;
  name: string;
  category: string;
  skills: string[];
  branchWeights: Record<string, number>;
  allUgShare: number;
}

export interface ScoreComponent {
  key: PartKey;
  label: string;
  points: number;
  maxPoints: number;
  explanation: string;
}

export interface BranchFit {
  branch: string;
  shortName: string;
  weight: number;
  graduating: number;
  placed: number;
  placementPercent: number;
  medianLpa: number;
  averageLpa: number;
  highestLpa: number;
}

export interface YearPoint {
  year: number;
  placementPercent: number;
  medianLpa: number;
}

export interface CampusScore {
  collegeId: number;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  naacGrade: string | null;
  nirfRank: number | null;
  /** BRANCH: branch-wise data. COLLEGE: only college-wide figures were available. */
  dataLevel: "BRANCH" | "COLLEGE" | "NONE";
  score: number;
  verdict: Verdict;
  verdictLabel: string;
  components: ScoreComponent[];
  latestYear: number;
  relevantGraduates: number;
  placementPercent: number;
  medianLpa: number;
  averageLpa: number;
  salarySigma: number;
  offerPercentile: number;
  reachableCandidates: number;
  expectedHires: number;
  suggestedOfferLpa: number;
  branches: BranchFit[];
  trend: YearPoint[];
  insights: string[];
}

export interface PlanStop {
  collegeId: number;
  name: string;
  score: number;
  expectedHires: number;
}

export interface HiringPlan {
  openings: number;
  covered: number;
  shortfall: number;
  stops: PlanStop[];
  summary: string;
}

export interface SearchRequest {
  city: string;
  radiusKm: number;
  roleCode: string;
  openings: number;
  offerLpa: number;
}

export interface SearchResponse {
  city: string;
  state: string;
  centerLatitude: number;
  centerLongitude: number;
  radiusKm: number;
  role: Role;
  openings: number;
  offerLpa: number;
  collegesFound: number;
  results: CampusScore[];
  plan: HiringPlan;
  listedFound?: number;
  listed?: Listing[];
}

export interface BranchYear {
  branch: string;
  year: number;
  graduating: number;
  placed: number;
  medianLpa: number;
  averageLpa: number;
  highestLpa: number;
  higherStudies: number;
  source: string | null;
}

export interface CollegeInfo {
  id: number;
  code: string;
  name: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  naacGrade: string | null;
  nirfRank: number | null;
  nirfRankLabel: string | null;
  institutionType: string | null;
  established: number | null;
  dataNote: string | null;
}

export interface CollegeDetail {
  college: CollegeInfo;
  stats: BranchYear[];
  score: CampusScore | null;
}

export type ShortlistStatus = "SHORTLISTED" | "CONTACTED" | "DRIVE_SCHEDULED" | "HIRED" | "DROPPED";

export interface ShortlistItem {
  id: number;
  collegeId: number;
  collegeName: string;
  city: string;
  roleCode: string;
  roleName: string;
  openings: number;
  offerLpa: number;
  score: number;
  status: ShortlistStatus;
  notes: string | null;
  driveDate: string | null;
  updatedAt: string;
}

export interface ImportResult {
  rowsRead: number;
  created: number;
  updated: number;
  errors: string[];
}

export interface AdminCollege {
  id: number;
  code: string;
  name: string;
  city: string;
  naacGrade: string | null;
  nirfRank: string | null;
  branches: number;
  latestYear: number;
}

export interface YearSummary {
  year: number;
  graduating: number;
  placed: number;
  placementPercent: number;
  medianLpa: number;
  higherStudies: number;
}

export interface CollegeSummary {
  id: number;
  name: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
  nirfRank: number | null;
  nirfRankLabel: string | null;
  institutionType: string | null;
  source: string | null;
  years: YearSummary[];
}

/** A campus that publishes no placement figures: listed from the AICTE directory, never scored. */
export interface Listing {
  id: number;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  institutionType: string | null;
  programs: string | null;
}

export interface DirectoryStatus {
  state: "idle" | "running" | "done" | "failed";
  listed: number;
  message: string | null;
}
