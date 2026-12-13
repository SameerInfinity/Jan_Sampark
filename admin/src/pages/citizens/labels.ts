import type { Language } from '@/lib/types';

export const ROLE_LABEL: Record<'CITIZEN' | 'STUDENT', string> = { CITIZEN: 'Citizen', STUDENT: 'Student' };

export const LANGUAGE_LABEL: Record<Language, string> = { EN: 'English', HI: 'Hindi', MR: 'Marathi' };

export const GENDER_LABEL: Record<string, string> = {
  MALE: 'Male',
  FEMALE: 'Female',
  OTHER: 'Other',
  UNDISCLOSED: 'Not disclosed',
};
