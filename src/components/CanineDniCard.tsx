import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  FlipHorizontal2,
  ShieldCheck,
  Syringe,
  Upload,
  X,
} from 'lucide-react';
import { CanineCredential, ValidationChannel } from '../types/canine';
import { buildCredentialQrUrl, sha256Short } from '../data/canineRegistry';

interface CanineDniCardProps {
  credential: CanineCredential;
  onUpdatePhoto: (id: string, photoDataUrl: string) => void;
  onRecordValidation: (channel: ValidationChannel, hash: string, detail: string) => void;
}

function EscudoArgentina({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <ellipse cx="50" cy="68" rx="42" ry="48" fill="#74B9E7" />
      <ellipse cx="50" cy="68" rx="42" ry="48" fill="none" stroke="#1a3a6e" strokeWidth="1.5" />
      <path d="M8,55 Q50,18 92,55 Q80,30 50,22 Q20,30 8,55Z" fill="#2176AE" />
      <path d="M8,55 Q10,68 8,81 Q50,90 92,81 Q90,68 92,55 Q50,72 8,55Z" fill="#f8fafc" />
      <path d="M8,81 Q20,108 50,114 Q80,108 92,81 Q50,90 8,81Z" fill="#2176AE" />
      <circle cx="50" cy="22" r="12" fill="#F5C100" />
      {Array.from({ length: 16 }).map((_, i) => {
        const a = ((i * 360) / 16) * (Math.PI / 180);
        const long = i % 2 === 0;
        const r1 = 13;
        const r2 = long ? 21 : 17;
        return (
          <line
            key={i}
            x1={50 + r1 * Math.cos(a)}
            y1={22 + r1 * Math.sin(a)}
            x2={50 + r2 * Math.cos(a)}
            y2={22 + r2 * Math.sin(a)}
            stroke="#F5C100"
            strokeWidth={long ? 2 : 1.2}
            strokeLinecap="round"
          />
        );
      })}
      <circle cx="50" cy="22" r="5" fill="#1a3a6e" />
      <circle cx="50" cy="22" r="2.5" fill="#F5C100" />
      <ellipse
        cx="50"
        cy="68"
        rx="42"
        ry="48"
        fill="none"
        stroke="#2d6a2d"
        strokeWidth="3.5"
        strokeDasharray="4 3"
        opacity="0.5"
      />
    </svg>
  );
}

function SolMayo({ size = 18 }: { size?: number }) {
  const rays = Array.from({ length: 16 });
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="20" cy="20" r="8.5" fill="#F5C100" />
      {rays.map((_, i) => {
        const a = (i * 360) / 16;
        const rad = (a * Math.PI) / 180;
        const long = i % 2 === 0;
        const r1 = 10;
        const r2 = long ? 18 : 14;
        return (
          <line
            key={i}
            x1={20 + r1 * Math.cos(rad)}
            y1={20 + r1 * Math.sin(rad)}
            x2={20 + r2 * Math.cos(rad)}
            y2={20 + r2 * Math.sin(rad)}
            stroke="#F5C100"
            strokeWidth={long ? 2.5 : 1.5}
            strokeLinecap="round"
          />
        );
      })}
      <circle cx="20" cy="20" r="4.5" fill="#3b82f6" />
      <circle cx="20" cy="20" r="2" fill="#F5C100" />
    </svg>
  );
}

function ScanVisor() {
  return (
    <div className="relative h-[56px] w-full overflow-hidden bg-black">
      <div className="scan-grid absolute inset-0 opacity-50" />
      <div className="absolute left-2 top-2 h-3.5 w-3.5 border-l-2 border-t-2 border-[#00ff88]" />
      <div className="absolute right-2 top-2 h-3.5 w-3.5 border-r-2 border-t-2 border-[#00ff88]" />
      <div className="absolute bottom-2 left-2 h-3.5 w-3.5 border-b-2 border-l-2 border-[#00ff88]" />
      <div className="absolute bottom-2 right-2 h-3.5 w-3.5 border-b-2 border-r-2 border-[#00ff88]" />
      <div className="scan-line" />
      <div className="relative z-10 flex h-full items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-[0.26em] text-[#00ff88]/80">
        <span className="text-[11px] opacity-60">⬡</span>
        Biometric Scan Active
        <span className="text-[11px] opacity-60">⬡</span>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  highlight = false,
  small = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  small?: boolean;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="font-mono text-[9px] font-medium uppercase tracking-[0.2em] text-slate-400">
        {label}
      </p>
      <p
        className={`font-mono font-bold leading-snug ${
          highlight ? 'tracking-wider text-blue-400' : 'text-slate-50'
        } ${small ? 'text-[12.5px]' : 'mb-1.5 text-[15px]'}`}
      >
        {value}
      </p>
    </div>
  );
}

export const CanineDniCard: React.FC<CanineDniCardProps> = ({
  credential,
  onUpdatePhoto,
  onRecordValidation,
}) => {
  const [face, setFace] = useState<'front' | 'back'>('front');
  const [imgFailed, setImgFailed] = useState(false);
  const [copiedQr, setCopiedQr] = useState(false);
  const [stamped, setStamped] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cardHash, setCardHash] = useState('...');
  const [feedbackModal, setFeedbackModal] = useState<
    | null
    | { title: string; subtitle: string; codeLabel: string; codeValue: string; detail: string }
  >(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const qrUrl = buildCredentialQrUrl(credential);

  useEffect(() => {
    setImgFailed(!credential.photoUrl);
  }, [credential.id, credential.photoUrl]);

  useEffect(() => {
    let cancelled = false;
    sha256Short(`${credential.id}|${credential.ownerDni}|${credential.microchipIso}`, 32).then(
      (hash) => {
        if (!cancelled) setCardHash(hash);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [credential]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!cameraOpen) {
      stopCamera();
      return;
    }
    let cancelled = false;
    const initCamera = async () => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('El navegador no expone captura de video.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch {
        if (!cancelled) {
          setCameraError('No se pudo acceder a la cámara. Puedes subir una imagen local.');
        }
      }
    };
    initCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [cameraOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdatePhoto(credential.id, reader.result);
        setImgFailed(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCaptureCamera = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 592;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    onUpdatePhoto(credential.id, dataUrl);
    setImgFailed(false);
    setCameraOpen(false);
  };

  const handleCopyQr = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopiedQr(true);
      window.setTimeout(() => setCopiedQr(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleWallet = async () => {
    const hash = await sha256Short(`wallet|${credential.id}|${Date.now()}`, 16);
    onRecordValidation('Google Wallet', hash, `Pase PKPASS / Wallet preparado para ${credential.name}.`);
    setFeedbackModal({
      title: 'Pase Google Wallet listo',
      subtitle: `${credential.name} · ${credential.id}`,
      codeLabel: 'Identificador de pase',
      codeValue: `GW-${hash}`,
      detail: `Credencial vinculada al titular ${credential.ownerName} (DNI ${credential.ownerDni}).`,
    });
  };

  const handleArgentina = async () => {
    const hash = await sha256Short(`${qrUrl}|${Date.now()}`, 16);
    onRecordValidation('Mi Argentina', hash, `Validación federal confirmada para ${credential.id}.`);
    setFeedbackModal({
      title: 'Validado en Mi Argentina',
      subtitle: `${credential.id} · Estado Verificado`,
      codeLabel: 'Firma SHA-256 de padrón',
      codeValue: hash,
      detail: 'Identidad canina y DNI del titular verificados sin inconsistencias.',
    });
  };

  const handleSeal = async () => {
    setStamped(true);
    const hash = await sha256Short(`seal|${credential.id}|${Date.now()}`, 16);
    onRecordValidation(
      'Sello Jurídico-Digital',
      hash,
      `Sello jurídico-digital emitido para ${credential.name}.`
    );
    setFeedbackModal({
      title: 'Sello Jurídico-Digital emitido',
      subtitle: `Registro N° ${credential.badgeNumber}`,
      codeLabel: 'Código de sello',
      codeValue: `RZ-SEAL-${hash.slice(0, 8)}`,
      detail: 'Documento criptográfico anexado al historial de trazabilidad de la credencial.',
    });
    window.setTimeout(() => setStamped(false), 2500);
  };

  return (
    <div className="flex flex-col items-center">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Front / Back segmented toggle */}
      <div className="mb-3 flex w-full max-w-[400px] items-center justify-between gap-2 print:hidden">
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setFace('front')}
            className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              face === 'front'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Frente DNI
          </button>
          <button
            type="button"
            onClick={() => setFace('back')}
            className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              face === 'back'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Dorso clínico
          </button>
        </div>

        <button
          type="button"
          onClick={() => setFace((prev) => (prev === 'front' ? 'back' : 'front'))}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-slate-900 px-3 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <FlipHorizontal2 size={13} />
          Voltear
        </button>
      </div>

      {/* Main DNI Card */}
      <motion.div
        key={`${credential.id}-${face}`}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="relative w-full max-w-[400px] overflow-hidden rounded-[24px] border border-white/10 bg-gradient-to-br from-slate-800 to-slate-900 shadow-[0_0_0_1px_rgba(59,130,246,0.15),0_25px_60px_-12px_rgba(0,0,0,0.7),0_8px_24px_-4px_rgba(59,130,246,0.1)]"
      >
        <ScanVisor />

        {/* Institutional header */}
        <div className="relative flex flex-col items-center gap-2 border-b border-white/[0.06] bg-slate-900/85 px-5 pb-4 pt-4">
          <EscudoArgentina size={42} />
          <h2 className="m-0 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            Registro Nacional de Identidad Canina
          </h2>
          <div className="absolute right-[18px] top-[18px] text-right leading-tight">
            <span className="block font-mono text-[8px] uppercase tracking-[0.15em] text-slate-500">
              DNI CANINO
            </span>
            <span className="block font-mono text-xs font-bold tracking-wider text-blue-400 tabular-nums">
              N° {credential.badgeNumber}
            </span>
          </div>
        </div>

        {face === 'front' ? (
          <>
            {/* Main identity block */}
            <div className="grid grid-cols-[120px_1fr] gap-[18px] px-[22px] pb-4 pt-[20px]">
              <div className="group relative h-[148px] w-[120px] shrink-0 overflow-hidden rounded-xl border-2 border-blue-500 bg-black shadow-[0_0_0_1px_rgba(59,130,246,0.3),0_4px_16px_rgba(0,0,0,0.4)]">
                {!imgFailed && credential.photoUrl ? (
                  <>
                    <img
                      src={credential.photoUrl}
                      alt={`${credential.name} — ${credential.breed}`}
                      onError={() => setImgFailed(true)}
                      className="block h-full w-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1.5 bg-slate-950/80 p-1.5 opacity-0 transition-opacity group-hover:opacity-100 print:hidden">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title="Subir foto"
                        aria-label="Subir foto"
                        className="rounded bg-slate-800 p-1.5 text-slate-200 hover:bg-blue-600"
                      >
                        <Upload size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCameraOpen(true)}
                        title="Capturar con cámara"
                        aria-label="Capturar con cámara"
                        className="rounded bg-slate-800 p-1.5 text-slate-200 hover:bg-blue-600"
                      >
                        <Camera size={12} />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-between bg-[#0b1220] p-2.5 text-center">
                    <div className="flex w-full items-center justify-between font-mono text-[8px] uppercase tracking-widest text-blue-400/80">
                      <span>BIO-CAN</span>
                      <span>{credential.badgeNumber}</span>
                    </div>
                    <svg
                      viewBox="0 0 120 110"
                      className="h-20 w-20 text-blue-400/85"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-hidden="true"
                    >
                      <path
                        d="M34 32L24 14L46 25C50 23 55 22 60 22C65 22 70 23 74 25L96 14L86 32C92 40 95 50 93 62C91 77 77 92 60 94C43 92 29 77 27 62C25 50 28 40 34 32Z"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        fill="rgba(59, 130, 246, 0.1)"
                      />
                      <circle cx="46" cy="52" r="3.5" fill="currentColor" />
                      <circle cx="74" cy="52" r="3.5" fill="currentColor" />
                      <path
                        d="M52 67C55 64 65 64 68 67L62 75C60.8 76.5 59.2 76.5 58 75L52 67Z"
                        fill="currentColor"
                      />
                      <path
                        d="M44 79C50 85 70 85 76 79"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 rounded bg-slate-800/90 px-2 py-1 font-mono text-[8px] uppercase tracking-wider text-slate-200 transition-colors hover:bg-blue-600 hover:text-white print:hidden"
                    >
                      <Upload size={10} />
                      Cargar foto
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-center gap-1">
                <Field label="Nombre" value={credential.name} />
                <Field label="ID Canino" value={credential.id} highlight />
                <div className="mt-0.5 flex items-center gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => setCameraOpen(true)}
                    className="inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-slate-400 transition-colors hover:text-blue-400"
                  >
                    <Camera size={10} />
                    Escanear foto
                  </button>
                </div>
              </div>
            </div>

            {/* Pedigree name */}
            <div className="px-[22px] pb-3">
              <Field label="Pedigree Name" value={credential.pedigreeName} small />
            </div>

            {/* Secondary 2-col grid */}
            <div className="grid grid-cols-2 gap-x-[18px] gap-y-3 px-[22px] pb-[18px]">
              <Field label="Raza" value={credential.breed} small />
              <Field label="Peso" value={credential.weight} small />
              <Field label="Ubicación" value={credential.location} small />
              <Field label="Edad" value={credential.age} small />
            </div>

            {/* Legal / owner section */}
            <div className="border-y border-white/[0.05] bg-white/[0.025] px-[22px] py-4">
              <p className="font-mono text-[9px] font-medium uppercase tracking-[0.2em] text-slate-400">
                Titular Registrado
              </p>
              <p className="mb-2.5 font-mono text-[15px] font-bold leading-snug text-slate-50">
                {credential.ownerName}
              </p>
              <p className="font-mono text-[9px] font-medium uppercase tracking-[0.2em] text-slate-400">
                DNI Dueño Vinculado
              </p>
              <p className="mt-0.5 font-mono text-[20px] font-extrabold tracking-wider text-blue-400 tabular-nums">
                {credential.ownerDni}
              </p>
            </div>

            {/* QR code */}
            <div className="flex flex-col items-center gap-2.5 px-[22px] py-5">
              <div className="qr-glow-box rounded-[14px] border-[1.5px] border-blue-500/40 bg-white p-3">
                <QRCodeSVG
                  value={qrUrl}
                  size={136}
                  level="H"
                  marginSize={1}
                  fgColor="#0f172a"
                  bgColor="#ffffff"
                />
              </div>
              <button
                type="button"
                onClick={handleCopyQr}
                className="inline-flex min-h-[32px] items-center gap-1.5 font-mono text-[9px] tracking-[0.06em] text-slate-400 transition-colors hover:text-slate-200"
              >
                {copiedQr ? <Check size={11} className="text-emerald-400" /> : <Copy size={11} />}
                {copiedQr
                  ? 'Enlace de validación copiado'
                  : `razaid.ar/validar · ${credential.id} · DNI ${credential.ownerDni}`}
              </button>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col gap-2.5 px-[22px] pb-[24px] print:hidden">
              <motion.button
                type="button"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.985 }}
                onClick={handleWallet}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[10px] border border-[#2d2d2d] bg-[#0d0d0d] px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white transition-all hover:brightness-110"
              >
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#FFC107"
                    d="M43.6 20.1H42V20H24v8h11.3C33.6 32.5 29.3 35 24 35c-6.1 0-11-4.9-11-11s4.9-11 11-11c2.8 0 5.3 1 7.2 2.7l5.7-5.7C33.5 7.1 29 5 24 5 13 5 4 14 4 25s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"
                  />
                  <path
                    fill="#FF3D00"
                    d="M6.3 14.7l6.6 4.8C14.5 15.1 18.9 12 24 12c2.8 0 5.3 1 7.2 2.7l5.7-5.7C33.5 7.1 29 5 24 5c-7.7 0-14.3 4.4-17.7 9.7z"
                  />
                  <path
                    fill="#4CAF50"
                    d="M24 45c4.9 0 9.3-1.9 12.7-4.9l-5.9-5c-1.8 1.3-4 2.1-6.8 2.1-5.2 0-9.6-3.5-11.2-8.2l-6.5 5c3.3 6.5 10 11 17.7 11z"
                  />
                  <path
                    fill="#1976D2"
                    d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.4l5.9 5c-.4.4 6.8-5 6.8-15.3 0-1.3-.1-2.6-.4-3.9z"
                  />
                </svg>
                Add to Google Wallet
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.985 }}
                onClick={handleArgentina}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[10px] bg-gradient-to-br from-[#5bb8f5] via-[#3a9bd5] to-[#1565c0] px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] text-white transition-all hover:brightness-110"
              >
                <SolMayo size={18} />
                Validar en Mi Argentina
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.985 }}
                onClick={handleSeal}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[10px] bg-slate-300 px-4 py-3 text-xs font-bold uppercase tracking-[0.08em] text-slate-900 transition-colors hover:bg-slate-200"
              >
                <ShieldCheck size={16} />
                {stamped ? '✓ Sello Emitido' : 'Sello Jurídico-Digital'}
              </motion.button>
            </div>
          </>
        ) : (
          /* Back side: Clinical, Microchip & Cryptographic Vector View */
          <div className="space-y-4 px-[22px] py-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-slate-400">
                  Ficha Clínica y Biométrica
                </p>
                <p className="mt-0.5 font-mono text-sm font-bold text-white">
                  {credential.name} · {credential.id}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                <CheckCircle2 size={14} />
                {credential.status === 'verified' ? 'Verificada' : 'Pendiente'}
              </span>
            </div>

            <div className="space-y-3 rounded-xl border border-white/10 bg-slate-950/60 p-4">
              <Field label="Microchip ISO-11784" value={credential.microchipIso} highlight small />
              <div className="flex items-center justify-between border-t border-white/5 pt-3 text-xs">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <Syringe size={13} className="text-blue-400" />
                  Vacuna antirrábica
                </span>
                <span className="font-mono text-slate-200 tabular-nums">
                  {credential.rabiesVaccineDate}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-white/5 pt-3 text-xs">
                <span className="text-slate-400">Profesional actuante</span>
                <span className="font-mono text-slate-200">{credential.veterinarian}</span>
              </div>
              <div className="flex items-center justify-between border-t border-white/5 pt-3 text-xs">
                <span className="text-slate-400">Precisión nasal/facial</span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  {credential.biometricScore.toFixed(2)}%
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-950/60 p-4">
              <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-slate-400">
                <FileCheck2 size={12} className="text-blue-400" />
                Huella criptográfica SHA-256
              </p>
              <p className="mt-1.5 break-all font-mono text-[11px] text-blue-300">{cardHash}</p>
            </div>

            <p className="text-center font-mono text-[10px] leading-relaxed text-slate-400">
              Documento privado de identificación canina verificable mediante lectura de código QR
              en el frente de esta credencial.
            </p>
          </div>
        )}
      </motion.div>

      {/* Action feedback modal */}
      <AnimatePresence>
        {feedbackModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
            onClick={() => setFeedbackModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-white/10 bg-slate-900 p-5 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-widest text-blue-400">
                    {feedbackModal.subtitle}
                  </p>
                  <h3 className="mt-0.5 text-sm font-bold text-slate-100">{feedbackModal.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFeedbackModal(null)}
                  aria-label="Cerrar"
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="mt-4 space-y-3 text-xs text-slate-300">
                <p>{feedbackModal.detail}</p>
                <div className="rounded-lg border border-white/10 bg-slate-950 p-3 font-mono text-[11px]">
                  <p className="text-slate-400">{feedbackModal.codeLabel}</p>
                  <p className="mt-1 text-blue-400">{feedbackModal.codeValue}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFeedbackModal(null)}
                className="mt-5 min-h-[42px] w-full rounded-lg bg-blue-600 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
              >
                Confirmar
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Camera capture modal */}
      <AnimatePresence>
        {cameraOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
            onClick={() => setCameraOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-white/10 bg-slate-900 p-5"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-sm font-bold text-slate-100">Capturar fotografía canina</h3>
                <button
                  type="button"
                  onClick={() => setCameraOpen(false)}
                  aria-label="Cerrar cámara"
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black">
                {cameraError ? (
                  <div className="flex h-56 flex-col items-center justify-center gap-3 p-4 text-center text-xs text-slate-300">
                    <p>{cameraError}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setCameraOpen(false);
                        fileInputRef.current?.click();
                      }}
                      className="min-h-[40px] rounded-lg bg-blue-600 px-4 font-medium text-white hover:bg-blue-500"
                    >
                      Elegir archivo
                    </button>
                  </div>
                ) : (
                  <video ref={videoRef} muted playsInline className="h-64 w-full object-cover" />
                )}
              </div>

              {!cameraError && (
                <button
                  type="button"
                  onClick={handleCaptureCamera}
                  className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  <Camera size={15} />
                  Capturar y guardar en credencial
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
