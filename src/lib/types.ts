export type AbuseTag =
  | "sexual_harassment"
  | "extortion"
  | "intimidation"
  | "grade_manipulation"
  | "verbal_abuse";

export const ABUSE_TAGS: AbuseTag[] = [
  "sexual_harassment",
  "extortion",
  "intimidation",
  "grade_manipulation",
  "verbal_abuse",
];

export interface University {
  id: string;
  name: string;
  slug: string;
  acronym: string;
  type: "federal" | "state" | "private";
  state: string;
  departments: string[];
}

export interface Lecturer {
  id: string;
  name: string;
  universityId: string;
  department: string;
  courses: string[];
  avgTeachingRating: number;
  avgSafetyRating: number;
  reviewCount: number;
  abuseTags: Partial<Record<AbuseTag, number>>;
  createdAt: string;
}

export type ReviewStatus = "published" | "pending" | "rejected" | "removed";

export interface Review {
  id: string;
  lecturerId: string | null;
  universityId: string;
  department: string;
  courseCode: string | null;
  teachingRating: number;
  safetyRating: number;
  reviewText: string;
  yearInfo: string;
  abuseTags: AbuseTag[];
  status: ReviewStatus;
  moderated: boolean; // true = checked and approved by the moderator
  upvotes: number;
  downvotes: number;
  createdAt: string;
}

export const REPORT_REASONS = {
  false: "This is false or defamatory",
  identifies_student: "It could identify the reviewer or another student",
  hate: "Hate speech or threats",
  spam: "Spam or not a real experience",
  wrong_lecturer: "Wrong lecturer or university",
  other: "Something else",
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;
