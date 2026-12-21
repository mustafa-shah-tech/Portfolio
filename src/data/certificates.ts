import { certificateOverride } from './portfolio-content.mjs';

export interface Certificate {
  title: string;
  issuer: string;
  issued?: string;
  verificationUrl?: string;
  image?: string;
}

// Add entries only after the owner confirms the credential and approves its public display.
// Images are paths relative to public/ and must be cleared of anything private.
export const certificates: readonly Certificate[] = certificateOverride ?? [];
