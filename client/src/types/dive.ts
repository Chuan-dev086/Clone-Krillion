export type Tier =
  | 'Plankton'
  | 'Too Clever'
  | 'Schooler'
  | 'Rare'
  | 'Deep Cut'
  | 'One in a Krillion'
  | 'Missed';

export interface DivePrompt {
  id: string;
  category: string;
}

export interface SubmitAnswerRequest {
  promptId: string;
  answer: string;
  timedOut: boolean;
}

export interface SubmitAnswerResponse {
  valid: boolean;
  tier: Tier;
  points: number;
  metersAdded: number;
  sampleRareAnswers: string[];
}

export interface DiveAnswerResult extends SubmitAnswerResponse {
  promptId: string;
  category: string;
  answer: string;
  timedOut: boolean;
}
