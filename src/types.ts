export type AppState = 'start' | 'admin-pin' | 'admin-dashboard' | 'survey' | 'finished' | 'password' | 'hold';
export type QuestionType = 'mood' | 'multiple-choice' | 'linear-scale';

export interface Question {
  id: string;
  type: QuestionType;
  title: string;
  subtitle?: string;
  options?: string[];
  order: number;
}

export interface SurveyResponse {
  id?: string;
  userId: string;
  username: string;
  avatar: string;
  answers: string; // JSON stringified
  submittedAt: string;
}

export interface UserProfile {
  uid: string;
  username: string;
  avatar: string;
  role: 'user' | 'admin';
  createdAt: string;
}
