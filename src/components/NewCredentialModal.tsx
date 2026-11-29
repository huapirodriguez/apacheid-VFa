import React, { useState } from 'react';
import { motion } from 'motion/react';
import { PlusCircle, X } from 'lucide-react';
import { CanineCredential } from '../types/canine';

interface NewCredentialModalProps {
  nextNumber: number;
  onClose: () => void;
  onCreate: (credential: CanineCredential) => void;
}

export const NewCredentialModal: React.FC<NewCredentialModalProps> = ({
  nextNumber,
  onClose,
  onCreate,
}) => {
  const paddedNumber = String(nextNumber).padStart(3, '0');
  const [name, setName] = useState('');
  const [pedigreeName, setPedigreeName] = useState('');
  const [breed, setBreed] = useState('');
  const [weight, setWeight] = useState('');
  const [location, setLocation] = useState('');
  const [age, setAge] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerDni, setOwnerDni] = useState('');
  const [microchipIso, setMicrochipIso] = useState(`900215000334${paddedNumber}`);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().slice(0, 60).toUpperCase();
    const cleanBreed = breed.trim().slice(0, 60);
    const cleanWeight = weight.trim().slice(0, 24).toUpperCase();
    const cleanLocation = location.trim().slice(0, 80);
    const cleanAge = age.trim().slice(0, 24);
    const cleanOwnerName = ownerName.trim().slice(0, 80).toUpperCase();
    const cleanOwnerDni = ownerDni.trim().slice(0, 24);
    const cleanChip = microchipIso.trim().slice(0, 32);

    if (
      !cleanName ||
      !cleanBreed ||
      !cleanWeight ||
      !cleanLocation ||
      !cleanAge ||
      !cleanOwnerName ||
      cleanOwnerDni.length < 4 ||
      cleanChip.length < 6
    ) {
      return;
    }

    const cleanDniDigits = cleanOwnerDni.replace(/\D/g, '') || '000';
    const suffix = cleanDniDigits.slice(-3).padStart(3, '0');
    const newCred: CanineCredential = {
      id: `RAZ-${suffix}-${paddedNumber}`,
      badgeNumber: paddedNumber,
      name: cleanName,
      pedigreeName: (pedigreeName.trim() || `${cleanName} — REGISTRO RAZAID`).slice(0, 120).toUpperCase(),
      breed: cleanBreed,
      weight: cleanWeight,
      location: cleanLocation,
      age: cleanAge,
      ownerName: cleanOwnerName,
      ownerDni: cleanOwnerDni,
      microchipIso: cleanChip,
      rabiesVaccineDate: new Date().toISOString().slice(0, 10),
      veterinarian: 'Dr. Martín Quiroga · MP 4182 MZA',
      biometricScore: 99.85,
      status: 'verified',
      photoUrl: '',
    };
    onCreate(newCred);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 py-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-blue-400">
              DNI CANINO N° {paddedNumber}
            </p>
            <h2 className="mt-0.5 text-base font-bold text-slate-50">
              Emitir nueva credencial canina
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar formulario"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-medium text-slate-300">Nombre del canino</label>
              <input
                required
                minLength={1}
                maxLength={60}
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. THOR"
                className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-medium text-slate-300">Raza</label>
              <input
                required
                minLength={1}
                maxLength={60}
                type="text"
                value={breed}
                onChange={(e) => setBreed(e.target.value)}
                placeholder="Ej. Pitbull Terrier"
                className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-slate-300">
              Nombre de Pedigree (opcional)
            </label>
            <input
              type="text"
              maxLength={120}
              value={pedigreeName}
              onChange={(e) => setPedigreeName(e.target.value)}
              placeholder="Ej. GUARDIÁN DE LOS ANDES"
              className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block font-medium text-slate-300">Peso</label>
              <input
                required
                minLength={1}
                maxLength={24}
                type="text"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="Ej. 32 KG"
                className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-medium text-slate-300">Edad</label>
              <input
                required
                minLength={1}
                maxLength={24}
                type="text"
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="Ej. 3 Años"
                className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-medium text-slate-300">Ubicación</label>
              <input
                required
                minLength={1}
                maxLength={80}
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ej. Godoy Cruz, MZA"
                className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-slate-800 pt-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-medium text-slate-300">Titular registrado</label>
              <input
                required
                minLength={1}
                maxLength={80}
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Nombre y Apellido"
                className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block font-medium text-slate-300">DNI del titular</label>
              <input
                required
                minLength={4}
                maxLength={24}
                type="text"
                value={ownerDni}
                onChange={(e) => setOwnerDni(e.target.value)}
                placeholder="Ej. 35.120.440"
                className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block font-medium text-slate-300">Microchip ISO-11784</label>
            <input
              required
              minLength={6}
              maxLength={32}
              type="text"
              value={microchipIso}
              onChange={(e) => setMicrochipIso(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-slate-700 px-4 font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-5 font-semibold text-white hover:bg-blue-500"
            >
              <PlusCircle size={15} />
              Emitir DNI Canino
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
