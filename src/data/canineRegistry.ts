import { CanineCredential, ValidationLogEntry } from '../types/canine';

export const INITIAL_CREDENTIALS: CanineCredential[] = [
  {
    id: 'RAZ-670-001',
    badgeNumber: '001',
    name: 'LOLA',
    pedigreeName: "TERROR OF THE ANDES — LOLA'S LEGACY",
    breed: 'Pitbull Terrier',
    weight: '45 KG',
    location: 'Maipú, Mendoza',
    age: '2 Años',
    ownerName: 'NAHUEL RODRIGUEZ COSTA',
    ownerDni: '33.462.670',
    microchipIso: '900215000334670',
    rabiesVaccineDate: '2026-08-14',
    veterinarian: 'Dr. Martín Quiroga · MP 4182 MZA',
    biometricScore: 99.94,
    status: 'verified',
    photoUrl: '/lola.png',
  },
  {
    id: 'RAZ-412-002',
    badgeNumber: '002',
    name: 'KODA',
    pedigreeName: 'GUARDIÁN DEL ACONCAGUA — LINEA SUR',
    breed: 'Ovejero Alemán',
    weight: '38 KG',
    location: 'Chacras de Coria, Mendoza',
    age: '4 Años',
    ownerName: 'SOFÍA BENÍTEZ LÓPEZ',
    ownerDni: '36.819.412',
    microchipIso: '900215000368412',
    rabiesVaccineDate: '2026-06-22',
    veterinarian: 'Dra. Carolina Paz · MP 3890 MZA',
    biometricScore: 99.87,
    status: 'verified',
    photoUrl: '',
  },
  {
    id: 'RAZ-198-003',
    badgeNumber: '003',
    name: 'BRUNO',
    pedigreeName: 'PAMPA NOBLE — REGISTRO FEDERAL',
    breed: 'Dogo Argentino',
    weight: '47 KG',
    location: 'Nueva Córdoba, Córdoba',
    age: '3 Años',
    ownerName: 'TOMÁS VILLALBA',
    ownerDni: '31.504.198',
    microchipIso: '900215000315198',
    rabiesVaccineDate: '2026-09-03',
    veterinarian: 'Dr. Federico Sosa · MP 5104 CBA',
    biometricScore: 97.45,
    status: 'pending',
    photoUrl: '',
  },
];

export const INITIAL_VALIDATION_LOGS: ValidationLogEntry[] = [
  {
    id: 'VAL-9012',
    credentialId: 'RAZ-670-001',
    canineName: 'LOLA',
    channel: 'Mi Argentina',
    timestamp: '2026-11-28 18:15',
    hash: '9F84B2C1E70D3A41',
    detail: 'Confirmación en padrón digital y vinculación con DNI 33.462.670.',
  },
  {
    id: 'VAL-9011',
    credentialId: 'RAZ-670-001',
    canineName: 'LOLA',
    channel: 'Sello Jurídico-Digital',
    timestamp: '2026-11-27 14:40',
    hash: '4A12E89C3B7D1024',
    detail: 'Certificado criptográfico emitido para traslado interprovincial.',
  },
];

export function buildCredentialQrUrl(cred: CanineCredential): string {
  const cleanDni = cred.ownerDni.replace(/\./g, '');
  const params = new URLSearchParams({
    id: cred.id,
    dni: cleanDni,
    titular: cred.ownerName,
    especie: cred.breed,
    nombre: cred.pedigreeName,
  });
  return `https://razaid.ar/validar?${params.toString()}`;
}

export async function sha256Short(input: string, length = 16): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return hex.slice(0, length);
}

export function downloadJson(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
