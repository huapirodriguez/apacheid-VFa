import React, { useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Lock, ShieldCheck, Users } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

export const AuthGate: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setError('Cerraste la ventana de acceso antes de completar la autenticación.');
      } else if (code === 'auth/popup-blocked') {
        setError('El navegador bloqueó la ventana emergente. Permite popups para iniciar sesión.');
      } else {
        setError('No se pudo verificar tu cuenta de Google. Intenta nuevamente.');
      }
      setLoading(false);
    }
  };

  return (
    <div className="page-grid-bg flex min-h-screen flex-col justify-between px-4 py-10 text-slate-50 sm:px-6">
      {/* Top 3-zone header */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-8 border-b border-slate-800/80 pb-5">
        <span className="text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0">
          RazaID
        </span>
        <div className="hidden sm:flex items-center gap-6 text-xs text-slate-400">
          <span>Registro Nacional de Identidad Canina</span>
          <span aria-hidden="true">·</span>
          <span>Core Biométrico V1.0</span>
        </div>
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Lock size={13} />
          {loading ? 'Conectando...' : 'Acceder'}
        </button>
      </header>

      {/* Main Auth Grid */}
      <main className="mx-auto my-10 grid w-full max-w-5xl grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center gap-2 text-xs font-medium text-blue-400">
            <span>Autenticación Verificada</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">Control de Operadores</span>
          </div>

          <h1 className="text-4xl font-bold tracking-tight text-slate-50 [text-wrap:balance] sm:text-5xl">
            Acceso cifrado al Padrón y DNI Canino.
          </h1>

          <p className="max-w-lg text-sm leading-relaxed text-slate-400 sm:text-base">
            Inicia sesión con tu cuenta verificada de Google para emitir credenciales caninas,
            auditar validaciones en tiempo real y mantener el registro de operadores conectados.
          </p>

          <div className="space-y-3 border-t border-slate-800 pt-6 text-xs text-slate-300">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
              <span>Identidad de operador verificada mediante Firebase Authentication</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Users size={15} className="text-blue-400 shrink-0" />
              <span>Registro en tiempo real de usuarios conectados y actividad por módulo</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck size={15} className="text-blue-400 shrink-0" />
              <span>Sincronización protegida por reglas de seguridad en Cloud Firestore</span>
            </div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-6"
        >
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-7 shadow-2xl">
            <div className="border-b border-slate-800 pb-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-blue-400">
                RAZAID CORE · SESIÓN SEGURA
              </p>
              <h2 className="mt-1.5 text-lg font-bold text-slate-50">
                Verificación de Operador
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Tu sesión quedará registrada en el padrón de operadores conectados mientras
                permanezcas en línea.
              </p>
            </div>

            <div className="mt-6 space-y-4">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-white px-5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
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
                {loading ? 'Verificando credenciales...' : 'Continuar con Google'}
              </button>

              {error && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <p className="text-center text-[11px] leading-relaxed text-slate-500">
                Solo cuentas verificadas con correo válido tienen permiso de lectura y emisión en el
                registro.
              </p>
            </div>
          </div>
        </motion.div>
      </main>

      <footer className="mx-auto w-full max-w-6xl text-center">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-600">
          RAZAID CORE V1.0 · AUTENTICACIÓN CRIPTOGRÁFICA
        </p>
      </footer>
    </div>
  );
};
