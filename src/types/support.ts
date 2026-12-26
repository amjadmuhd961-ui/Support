export type ConversationStatus = 'active' | 'resolved' | 'escalated';

export type KnowledgeSourceType = 'note' | 'pdf' | 'faq' | 'website' | 'troubleshooting';

export interface GroundingSource {
  title: string;
  url: string;
}

export interface EscalationPayload {
  founderName: string;
  founderTitle: string;
  whatsappNumber: string;
  whatsappLink: string;
  issueSummary: string;
  platformOrProduct: string;
  attemptedSteps: string;
  unresolvedProblem: string;
  reasonRequired: string;
}

export interface SupportMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  imageDataUrl?: string;
  imageMimeType?: string;
  sources?: GroundingSource[];
  followUpSuggestions?: string[];
  escalation?: EscalationPayload | null;
  feedback?: 'helpful' | 'not_helpful' | null;
  createdAt: string;
}

export interface SupportConversation {
  id: string;
  visitorId: string;
  ownerUid?: string;
  title: string;
  topic: string;
  status: ConversationStatus;
  satisfactionRating?: number;
  feedbackComment?: string;
  failedAttempts: number;
  attemptedSolutions: string[];
  messages: SupportMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeEntry {
  id: string;
  title: string;
  category: string;
  sourceType: KnowledgeSourceType;
  content: string;
  keywords: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
  category: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  productInfo: string;
  aiInstructions: string;
  whatsappNumber: string;
  whatsappLink: string;
  escalationMessage: string;
  updatedAt: string;
}
