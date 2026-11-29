export type AppTab = 'credential' | 'registry' | 'validator';

export type CredentialStatus = 'verified' | 'pending';

export interface CanineCredential {
  docId?: string;
  id: string;
  badgeNumber: string;
  name: string;
  pedigreeName: string;
  breed: string;
  weight: string;
  location: string;
  age: string;
  ownerName: string;
  ownerDni: string;
  microchipIso: string;
  rabiesVaccineDate: string;
  veterinarian: string;
  biometricScore: number;
  status: CredentialStatus;
  photoUrl: string;
}

export type ValidationChannel =
  | 'Mi Argentina'
  | 'Sello Jurídico-Digital'
  | 'Google Wallet'
  | 'Escáner Óptico';

export interface ValidationLogEntry {
  id: string;
  credentialId: string;
  credentialDocId?: string;
  canineName: string;
  channel: ValidationChannel;
  timestamp: string;
  dateKey?: string;
  hash: string;
  detail: string;
}

export interface UserPresenceRecord {
  uid: string;
  displayName: string;
  photoURL: string;
  online: boolean;
  activeSection: AppTab;
  lastSeenLabel: string;
  lastSeenMillis: number;
}
