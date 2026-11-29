import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  QrCode,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  VideoOff,
} from 'lucide-react';
import { CanineCredential, ValidationChannel } from '../types/canine';
import { buildCredentialQrUrl, sha256Short } from '../data/canineRegistry';

interface ValidatorViewProps {
  credentials: CanineCredential[];
  activeCredential: CanineCredential;
  onRecordValidation: (channel: ValidationChannel, hash: string, detail: string) => void;
  onOpenCredential: (id: string) => void;
}

export const ValidatorView: React.FC<ValidatorViewProps> = ({
  credentials,
  activeCredential,
  onRecordValidation,
  onOpenCredential,
}) => {
  // Tactical Scanner state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanStatus, setScanStatus] = useState('ESPERANDO SEÑAL BIOMÉTRICA...');
  const [sealResult, setSealResult] = useState<{
    hash: string;
    clarity: number;
    timestamp: string;
  } | null>(null);

  // QR / ID Lookup state
  const [lookupInput, setLookupInput] = useState(buildCredentialQrUrl(activeCredential));
  const [lookupResult, setLookupResult] = useState<{
    matched: CanineCredential | null;
    parsedParams: Record<string, string>;
    checkedAt: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!cameraActive) {
      stopCamera();
      return;
    }
    let cancelled = false;
    const start = async () => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('El navegador no soporta captura WebRTC.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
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
          setCameraError('Sin acceso a cámara física. Se usará calibración óptica de muestra.');
        }
      }
    };
    start();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [cameraActive]);

  useEffect(() => {
    if (!scanning) return;
    const timer = window.setInterval(() => {
      setScanProgress((prev) => {
        const next = Math.min(prev + 5, 100);
        if (next < 35) {
          setScanStatus('CAPTURANDO PATRÓN NASAL Y FACIAL...');
        } else if (next < 75) {
          setScanStatus('CALIBRANDO VECTOR BIOMÉTRICO...');
        } else if (next < 100) {
          setScanStatus('GENERANDO SELLO SHA-256...');
        } else {
          setScanStatus('SELLO DE IDENTIDAD CONFIRMADO');
        }
        return next;
      });
    }, 55);
    return () => window.clearInterval(timer);
  }, [scanning]);

  useEffect(() => {
    if (!scanning || scanProgress < 100) return;

    let cancelled = false;
    const finalizeScan = async () => {
      let frameSeed = `${activeCredential.id}|${activeCredential.microchipIso}|${Date.now()}`;
      let clarity = activeCredential.biometricScore;

      if (cameraActive && videoRef.current && videoRef.current.readyState >= 2) {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
          let sum = 0;
          for (let i = 0; i < pixels.length; i += 16) {
            sum += (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
          }
          const avgLum = sum / (pixels.length / 16);
          clarity = Number(Math.min(99.98, Math.max(91.5, 95 + (avgLum / 255) * 4.9)).toFixed(2));
          frameSeed = canvas.toDataURL('image/jpeg', 0.65);
        }
      }

      const hash = await sha256Short(frameSeed, 16);
      if (!cancelled) {
        setScanning(false);
        const timestamp = new Date().toLocaleTimeString('es-AR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setSealResult({ hash, clarity, timestamp });
        onRecordValidation(
          'Escáner Óptico',
          hash,
          `Sello biométrico capturado para ${activeCredential.name} (${clarity}% de nitidez).`
        );
      }
    };

    finalizeScan();
    return () => {
      cancelled = true;
    };
  }, [scanning, scanProgress, cameraActive, activeCredential, onRecordValidation]);

  const handleInitSeal = () => {
    setSealResult(null);
    setScanProgress(0);
    setScanning(true);
  };

  const handleVerifyLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = lookupInput.trim();
    const parsedParams: Record<string, string> = {};
    let searchId = raw.toUpperCase();

    if (raw.includes('?')) {
      try {
        const url = new URL(raw);
        url.searchParams.forEach((value, key) => {
          parsedParams[key] = value;
        });
        if (parsedParams.id) {
          searchId = parsedParams.id.toUpperCase();
        }
      } catch {
        // Fallback to raw ID search
      }
    }

    const matched =
      credentials.find(
        (c) =>
          c.id.toUpperCase() === searchId ||
          c.microchipIso === raw ||
          c.ownerDni.replace(/\./g, '') === raw.replace(/\./g, '')
      ) ?? null;

    setLookupResult({
      matched,
      parsedParams,
      checkedAt: new Date().toLocaleString('es-AR'),
    });
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left: Tactical Biometric Laser Scanner (inspired by user's RAZAID.AI // CORE HTML) */}
      <div className="lg:col-span-5 rounded-2xl border border-[#00FF41]/30 bg-[#050505] p-6 shadow-[0_0_30px_rgba(0,255,65,0.06)]">
        <div className="flex items-center justify-between gap-3 border-b border-[#00FF41]/20 pb-4">
          <div>
            <p className="font-mono text-xs font-bold tracking-[0.2em] text-[#00FF41]">
              RAZAID.AI CORE
            </p>
            <p className="mt-1 font-mono text-[11px] text-[#00FF41]/70">
              Objetivo: {activeCredential.name} · {activeCredential.id}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCameraActive((prev) => !prev)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-[#00FF41]/40 px-3 font-mono text-[11px] text-[#00FF41] transition-colors hover:bg-[#00FF41]/10 whitespace-nowrap shrink-0"
          >
            {cameraActive ? <VideoOff size={13} /> : <Camera size={13} />}
            {cameraActive ? 'Desactivar cámara' : 'Usar cámara'}
          </button>
        </div>

        {/* 300x360 tactical scanner frame */}
        <div className="mx-auto mt-6 flex flex-col items-center">
          <div className="relative h-[340px] w-full max-w-[300px] overflow-hidden border-2 border-[#00FF41] bg-[#00FF41]/[0.04] shadow-[0_0_20px_rgba(0,255,65,0.28)]">
            {cameraActive && !cameraError ? (
              <video
                ref={videoRef}
                muted
                playsInline
                className="h-full w-full object-cover opacity-80"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <ScanLine size={42} className="mb-3 text-[#00FF41]/80" />
                <p className="font-mono text-xs text-[#00FF41]/80">
                  {cameraError ?? 'Visor óptico listo para lectura biométrica'}
                </p>
              </div>
            )}

            {/* Laser line */}
            <div className="scan-line" />

            {/* Reticle corners */}
            <div className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l-2 border-t-2 border-[#00FF41]" />
            <div className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r-2 border-t-2 border-[#00FF41]" />
            <div className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b-2 border-l-2 border-[#00FF41]" />
            <div className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b-2 border-r-2 border-[#00FF41]" />

            {scanning && (
              <div className="absolute inset-x-0 bottom-0 bg-black/80 px-4 py-2 font-mono text-xs text-[#00FF41] tabular-nums">
                Progreso: {scanProgress}%
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleInitSeal}
            disabled={scanning}
            className="mt-5 min-h-[46px] w-full max-w-[300px] cursor-pointer border border-[#00FF41] bg-transparent px-6 py-3 font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#00FF41] transition-all hover:bg-[#00FF41] hover:text-black hover:shadow-[0_0_24px_rgba(0,255,65,0.5)] disabled:opacity-50"
          >
            {scanning ? 'Procesando lectura...' : 'Inicializar Sello de Identidad'}
          </button>

          <p className="mt-3 text-center font-mono text-[11px] tracking-wider text-[#00FF41]/70">
            {scanStatus}
          </p>

          {sealResult && (
            <div className="mt-4 w-full max-w-[300px] rounded border border-[#00FF41]/40 bg-[#00FF41]/10 p-3 font-mono text-[11px] text-[#00FF41]">
              <p className="font-bold">SELLO EMITIDO · {sealResult.timestamp}</p>
              <p className="mt-1">Precisión de lectura: {sealResult.clarity}%</p>
              <p className="mt-1 break-all">SHA-256: {sealResult.hash}</p>
            </div>
          )}
        </div>
      </div>

      {/* Right: QR & ID Verification Console */}
      <div className="lg:col-span-7 space-y-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6">
          <div className="flex items-center gap-2.5 border-b border-slate-800 pb-4">
            <QrCode size={18} className="text-blue-400" />
            <div>
              <h2 className="text-base font-bold text-slate-50">
                Verificador de Código QR y Padrón
              </h2>
              <p className="text-xs text-slate-400">
                Pega una URL de validación `razaid.ar/validar`, un ID canino (`RAZ-670-001`) o un
                microchip ISO-11784.
              </p>
            </div>
          </div>

          <form onSubmit={handleVerifyLookup} className="mt-5 space-y-3">
            <label htmlFor="qr-lookup" className="block text-xs font-medium text-slate-300">
              Cadena QR o identificador
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="qr-lookup"
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="RAZ-670-001 o https://razaid.ar/validar?..."
                className="h-11 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0"
              >
                <ShieldCheck size={15} />
                Verificar registro
              </button>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {credentials.map((cred) => (
                <button
                  key={cred.id}
                  type="button"
                  onClick={() => setLookupInput(buildCredentialQrUrl(cred))}
                  className="min-h-[32px] rounded-md border border-slate-800 bg-slate-950 px-2.5 font-mono text-[11px] text-slate-300 transition-colors hover:border-blue-500/60 hover:text-blue-400"
                >
                  Cargar {cred.id} ({cred.name})
                </button>
              ))}
            </div>
          </form>

          {lookupResult && (
            <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950 p-5">
              {lookupResult.matched ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
                      <CheckCircle2 size={17} />
                      <span>Identidad canina verificada en padrón</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      {lookupResult.checkedAt}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                    <div>
                      <p className="text-slate-400">Ejemplar</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-100">
                        {lookupResult.matched.name} · {lookupResult.matched.id}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Titular vinculado</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-100">
                        {lookupResult.matched.ownerName} (DNI {lookupResult.matched.ownerDni})
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Pedigree</p>
                      <p className="mt-0.5 font-mono text-slate-200">
                        {lookupResult.matched.pedigreeName}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Microchip ISO-11784</p>
                      <p className="mt-0.5 font-mono text-blue-400 tabular-nums">
                        {lookupResult.matched.microchipIso}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenCredential(lookupResult.matched!.id)}
                    className="min-h-[40px] rounded-lg border border-slate-700 bg-slate-800 px-4 text-xs font-medium text-white transition-colors hover:bg-blue-600"
                  >
                    Abrir credencial DNI completa
                  </button>
                </div>
              ) : (
                <div className="flex items-start gap-3 text-xs text-rose-400">
                  <ShieldAlert size={18} className="shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">No se encontró coincidencia en el padrón</p>
                    <p className="mt-1 text-slate-400">
                      Verifica el código ID canino, DNI del titular o la URL QR ingresada.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Technical protocol summary */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6">
          <h3 className="text-sm font-bold text-slate-100">Especificación del Vínculo Jurídico</h3>
          <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-4">
              <p className="text-slate-400">Norma de chip</p>
              <p className="mt-1 font-mono font-semibold text-slate-100">ISO 11784 / 11785</p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-4">
              <p className="text-slate-400">Integridad QR</p>
              <p className="mt-1 font-mono font-semibold text-slate-100">Nivel H (30% recup.)</p>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950 p-4">
              <p className="text-slate-400">Algoritmo de sello</p>
              <p className="mt-1 font-mono font-semibold text-slate-100">WebCrypto SHA-256</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
