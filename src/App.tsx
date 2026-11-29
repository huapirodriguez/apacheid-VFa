import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged, signOut } from 'firebase/auth';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Download,
  FileText,
  History,
  IdCard,
  LogOut,
  Plus,
  Printer,
  QrCode,
  ScanLine,
  Users,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  AppTab,
  CanineCredential,
  UserPresenceRecord,
  ValidationChannel,
  ValidationLogEntry,
} from './types/canine';
import {
  INITIAL_CREDENTIALS,
  INITIAL_VALIDATION_LOGS,
  downloadJson,
} from './data/canineRegistry';
import { AuthGate } from './components/AuthGate';
import { CanineDniCard } from './components/CanineDniCard';
import { ConnectedUsersPanel } from './components/ConnectedUsersPanel';
import { RegistryView } from './components/RegistryView';
import { ValidatorView } from './components/ValidatorView';
import { NewCredentialModal } from './components/NewCredentialModal';

const ADMIN_EMAIL = 'ceo2@secondbit-id.com';

function getLocalPhotoKey(uid: string, credentialId: string) {
  return `razaid_photo_${uid}_${credentialId}`;
}

function formatTimestamp(ts: unknown): { label: string; dateKey: string; millis: number } {
  if (ts instanceof Timestamp) {
    const d = ts.toDate();
    return {
      label: `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 5)}`,
      dateKey: d.toISOString().slice(0, 10),
      millis: d.getTime(),
    };
  }
  const now = new Date();
  return {
    label: `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`,
    dateKey: now.toISOString().slice(0, 10),
    millis: now.getTime(),
  };
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('credential');
  const [credentials, setCredentials] = useState<CanineCredential[]>(INITIAL_CREDENTIALS);
  const [logs, setLogs] = useState<ValidationLogEntry[]>(INITIAL_VALIDATION_LOGS);
  const [presenceList, setPresenceList] = useState<UserPresenceRecord[]>([]);
  const [activeId, setActiveId] = useState<string>('RAZ-670-001');
  const [newModalOpen, setNewModalOpen] = useState(false);

  const seededForUidRef = useRef<string | null>(null);

  // ── Auth State Listener ─────────────────────────────────
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // ── Private User Profile & Presence Sync ────────────────
  useEffect(() => {
    if (!authReady || !user) {
      setPresenceList([]);
      return;
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || 'Operador').slice(0, 80);
    const email = (user.email || 'operador@razaid.ar').slice(0, 254);
    const photoURL = (user.photoURL || '').slice(0, 512);
    const profilePath = `users/${user.uid}/private/profile`;
    const presencePath = `presence/${user.uid}`;

    const syncUserAndPresence = async () => {
      try {
        const profileRef = doc(db, 'users', user.uid, 'private', 'profile');
        const profileSnap = await getDoc(profileRef);
        if (!profileSnap.exists()) {
          await setDoc(profileRef, {
            uid: user.uid,
            email,
            displayName,
            createdAt: serverTimestamp(),
            lastLoginAt: serverTimestamp(),
          });
        } else {
          await updateDoc(profileRef, {
            email,
            displayName,
            lastLoginAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, profilePath);
      }

      try {
        const presenceRef = doc(db, 'presence', user.uid);
        const presenceSnap = await getDoc(presenceRef);
        if (!presenceSnap.exists()) {
          await setDoc(presenceRef, {
            uid: user.uid,
            displayName,
            photoURL,
            online: true,
            activeSection: 'credential',
            connectedAt: serverTimestamp(),
            lastSeenAt: serverTimestamp(),
          });
        } else {
          await updateDoc(presenceRef, {
            displayName,
            photoURL,
            online: true,
            activeSection: 'credential',
            lastSeenAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, presencePath);
      }
    };

    syncUserAndPresence();

    const heartbeat = window.setInterval(async () => {
      try {
        await updateDoc(doc(db, 'presence', user.uid), {
          displayName,
          photoURL,
          online: true,
          activeSection: activeTab,
          lastSeenAt: serverTimestamp(),
        });
      } catch {
        // Silent heartbeat retry on next tick
      }
    }, 45000);

    const handleBeforeUnload = () => {
      updateDoc(doc(db, 'presence', user.uid), {
        displayName,
        photoURL,
        online: false,
        activeSection: activeTab,
        lastSeenAt: serverTimestamp(),
      }).catch(() => {});
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.clearInterval(heartbeat);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [authReady, user]);

  // Update active section in presence when switching tabs
  useEffect(() => {
    if (!authReady || !user) return;
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Operador').slice(0, 80);
    const photoURL = (user.photoURL || '').slice(0, 512);
    updateDoc(doc(db, 'presence', user.uid), {
      displayName,
      photoURL,
      online: true,
      activeSection: activeTab,
      lastSeenAt: serverTimestamp(),
    }).catch(() => {});
  }, [activeTab, authReady, user]);

  // ── Live Connected Users Listener ───────────────────────
  useEffect(() => {
    if (!authReady || !user) return;

    const isAdmin = user.email === ADMIN_EMAIL && user.emailVerified;
    const presenceRef = collection(db, 'presence');
    const q = isAdmin ? presenceRef : query(presenceRef, where('online', '==', true));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const mapped: UserPresenceRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          const ts = formatTimestamp(data.lastSeenAt);
          return {
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'Operador'),
            photoURL: String(data.photoURL || ''),
            online: Boolean(data.online),
            activeSection: (data.activeSection as AppTab) || 'credential',
            lastSeenLabel: ts.label.slice(11, 16),
            lastSeenMillis: ts.millis,
          };
        });
        mapped.sort((a, b) => {
          const onlineDiff = Number(b.online) - Number(a.online);
          return onlineDiff !== 0 ? onlineDiff : b.lastSeenMillis - a.lastSeenMillis;
        });
        setPresenceList(mapped);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'presence');
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

  // ── Canine Credentials & Validation Logs Listeners ──────
  useEffect(() => {
    if (!authReady || !user) return;

    const credsQuery = query(
      collection(db, 'canineCredentials'),
      where('ownerUid', '==', user.uid)
    );

    const unsubCreds = onSnapshot(
      credsQuery,
      async (snapshot) => {
        if (snapshot.empty && seededForUidRef.current !== user.uid) {
          seededForUidRef.current = user.uid;
          try {
            const credsBatch = writeBatch(db);
            INITIAL_CREDENTIALS.forEach((cred) => {
              const docId = `${user.uid}_${cred.id}`;
              credsBatch.set(doc(db, 'canineCredentials', docId), {
                id: cred.id,
                ownerUid: user.uid,
                badgeNumber: cred.badgeNumber,
                name: cred.name,
                pedigreeName: cred.pedigreeName,
                breed: cred.breed,
                weight: cred.weight,
                location: cred.location,
                age: cred.age,
                ownerName: cred.ownerName,
                ownerDni: cred.ownerDni,
                microchipIso: cred.microchipIso,
                rabiesVaccineDate: cred.rabiesVaccineDate,
                veterinarian: cred.veterinarian,
                biometricScore: cred.biometricScore,
                status: cred.status,
                photoUrl: cred.photoUrl,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            });
            await credsBatch.commit();

            const logsBatch = writeBatch(db);
            INITIAL_VALIDATION_LOGS.forEach((logItem) => {
              const logDocId = `${user.uid}_${logItem.id}`;
              logsBatch.set(doc(db, 'validationLogs', logDocId), {
                id: logItem.id,
                ownerUid: user.uid,
                credentialDocId: `${user.uid}_${logItem.credentialId}`,
                credentialId: logItem.credentialId,
                canineName: logItem.canineName,
                channel: logItem.channel,
                hash: logItem.hash,
                detail: logItem.detail,
                createdAt: serverTimestamp(),
              });
            });
            await logsBatch.commit();
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, 'canineCredentials');
          }
          return;
        }

        const list: CanineCredential[] = snapshot.docs.map((d) => {
          const data = d.data();
          const credId = String(data.id);
          let localPhoto = '';
          try {
            localPhoto = localStorage.getItem(getLocalPhotoKey(user.uid, credId)) || '';
          } catch {
            localPhoto = '';
          }
          return {
            docId: d.id,
            id: credId,
            badgeNumber: String(data.badgeNumber),
            name: String(data.name),
            pedigreeName: String(data.pedigreeName),
            breed: String(data.breed),
            weight: String(data.weight),
            location: String(data.location),
            age: String(data.age),
            ownerName: String(data.ownerName),
            ownerDni: String(data.ownerDni),
            microchipIso: String(data.microchipIso),
            rabiesVaccineDate: String(data.rabiesVaccineDate),
            veterinarian: String(data.veterinarian),
            biometricScore: Number(data.biometricScore),
            status: data.status === 'pending' ? 'pending' : 'verified',
            photoUrl: localPhoto || String(data.photoUrl || ''),
          };
        });

        list.sort((a, b) => a.badgeNumber.localeCompare(b.badgeNumber));
        if (list.length > 0) {
          setCredentials(list);
          setActiveId((prev) => (list.some((c) => c.id === prev) ? prev : list[0].id));
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'canineCredentials');
      }
    );

    const logsQuery = query(
      collection(db, 'validationLogs'),
      where('ownerUid', '==', user.uid)
    );

    const unsubLogs = onSnapshot(
      logsQuery,
      (snapshot) => {
        const parsed: Array<ValidationLogEntry & { sortMillis: number }> = snapshot.docs.map((d) => {
          const data = d.data();
          const ts = formatTimestamp(data.createdAt);
          return {
            id: String(data.id || d.id),
            credentialId: String(data.credentialId),
            credentialDocId: String(data.credentialDocId || ''),
            canineName: String(data.canineName),
            channel: data.channel as ValidationChannel,
            timestamp: ts.label,
            dateKey: ts.dateKey,
            hash: String(data.hash),
            detail: String(data.detail),
            sortMillis: ts.millis,
          };
        });
        parsed.sort((a, b) => b.sortMillis - a.sortMillis);
        setLogs(parsed);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'validationLogs');
      }
    );

    return () => {
      unsubCreds();
      unsubLogs();
    };
  }, [authReady, user]);

  const activeCredential = useMemo(
    () => credentials.find((c) => c.id === activeId) ?? credentials[0],
    [credentials, activeId]
  );

  const activeLogs = useMemo(
    () => logs.filter((entry) => entry.credentialId === activeCredential.id),
    [logs, activeCredential.id]
  );

  const onlineCount = useMemo(
    () => presenceList.filter((p) => p.online).length,
    [presenceList]
  );

  const handleUpdatePhoto = useCallback(
    async (id: string, photoDataUrl: string) => {
      if (!user) return;
      try {
        localStorage.setItem(getLocalPhotoKey(user.uid, id), photoDataUrl);
      } catch {
        // Ignore storage quota errors
      }
      setCredentials((prev) =>
        prev.map((item) => (item.id === id ? { ...item, photoUrl: photoDataUrl } : item))
      );
    },
    [user]
  );

  const handleToggleStatus = useCallback(
    async (id: string) => {
      if (!user) return;
      const target = credentials.find((c) => c.id === id);
      if (!target) return;
      const docId = target.docId || `${user.uid}_${target.id}`;
      const nextStatus = target.status === 'verified' ? 'pending' : 'verified';
      try {
        await updateDoc(doc(db, 'canineCredentials', docId), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `canineCredentials/${docId}`);
      }
    },
    [credentials, user]
  );

  const handleRecordValidation = useCallback(
    async (channel: ValidationChannel, hash: string, detail: string) => {
      if (!user || !activeCredential) return;
      const logId = `VAL-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;
      const logDocId = `${user.uid}_${logId}`;
      const credentialDocId = activeCredential.docId || `${user.uid}_${activeCredential.id}`;
      try {
        await setDoc(doc(db, 'validationLogs', logDocId), {
          id: logId,
          ownerUid: user.uid,
          credentialDocId,
          credentialId: activeCredential.id,
          canineName: activeCredential.name,
          channel,
          hash: hash.slice(0, 128),
          detail: detail.slice(0, 240),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `validationLogs/${logDocId}`);
      }
    },
    [user, activeCredential]
  );

  const handleCreateCredential = useCallback(
    async (newCred: CanineCredential) => {
      if (!user) return;
      const docId = `${user.uid}_${newCred.id}`;
      try {
        await setDoc(doc(db, 'canineCredentials', docId), {
          id: newCred.id,
          ownerUid: user.uid,
          badgeNumber: newCred.badgeNumber,
          name: newCred.name,
          pedigreeName: newCred.pedigreeName,
          breed: newCred.breed,
          weight: newCred.weight,
          location: newCred.location,
          age: newCred.age,
          ownerName: newCred.ownerName,
          ownerDni: newCred.ownerDni,
          microchipIso: newCred.microchipIso,
          rabiesVaccineDate: newCred.rabiesVaccineDate,
          veterinarian: newCred.veterinarian,
          biometricScore: newCred.biometricScore,
          status: newCred.status,
          photoUrl: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setActiveId(newCred.id);
        setNewModalOpen(false);
        setActiveTab('credential');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `canineCredentials/${docId}`);
      }
    },
    [user]
  );

  const handleSignOut = async () => {
    if (user) {
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Operador').slice(0, 80);
      const photoURL = (user.photoURL || '').slice(0, 512);
      try {
        await updateDoc(doc(db, 'presence', user.uid), {
          displayName,
          photoURL,
          online: false,
          activeSection: activeTab,
          lastSeenAt: serverTimestamp(),
        });
      } catch {
        // Proceed with signOut
      }
    }
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <div className="page-grid-bg flex min-h-screen items-center justify-center text-slate-400">
        <p className="font-mono text-xs tracking-widest">VERIFICANDO SESIÓN RAZAID...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  return (
    <div className="page-grid-bg min-h-screen pb-20 text-slate-50 sm:pb-12">
      {/* Top Bar Contract: 3 clean zones */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#020617]/90 backdrop-blur-md print:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('credential')}
            className="text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            RazaID
          </button>

          <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-slate-400">
            <button
              type="button"
              onClick={() => setActiveTab('credential')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'credential'
                  ? 'border-blue-500 text-slate-50'
                  : 'border-transparent hover:text-slate-200'
              }`}
            >
              Credencial
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('registry')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'registry'
                  ? 'border-blue-500 text-slate-50'
                  : 'border-transparent hover:text-slate-200'
              }`}
            >
              Padrón
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('validator')}
              className={`border-b-2 py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'validator'
                  ? 'border-blue-500 text-slate-50'
                  : 'border-transparent hover:text-slate-200'
              }`}
            >
              Escáner y QR
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setNewModalOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus size={14} />
              Nuevo DNI
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        {/* Operator Session & Live Connected Bar */}
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-slate-800/90 bg-slate-900/60 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Operador'}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full border border-slate-700 object-cover shrink-0"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-800 font-mono text-xs font-bold text-blue-400">
                {(user.displayName || user.email || 'OP').slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-100">
                {user.displayName || 'Operador Autenticado'}
              </p>
              <p className="truncate font-mono text-[11px] text-slate-400">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('registry')}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 px-3 text-xs text-slate-300 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0"
            >
              <Users size={13} className="text-emerald-400" />
              <span className="font-mono tabular-nums">{onlineCount}</span>
              <span>en línea</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut size={13} />
              Cerrar sesión
            </button>
          </div>
        </div>

        {activeTab === 'credential' && (
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            {/* Left: DNI Canino Card */}
            <div className="lg:col-span-5">
              <CanineDniCard
                credential={activeCredential}
                onUpdatePhoto={handleUpdatePhoto}
                onRecordValidation={handleRecordValidation}
              />
            </div>

            {/* Right: Legal Traceability, Connected Operators & Verification History */}
            <div className="space-y-6 lg:col-span-7 print:hidden">
              {/* Selector & Header */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>Vínculo Jurídico-Digital</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-blue-400">{activeCredential.id}</span>
                    </div>
                    <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-50 [text-wrap:balance]">
                      {activeCredential.name} — {activeCredential.breed}
                    </h1>
                    <p className="mt-1 text-xs text-slate-400">
                      Titular: {activeCredential.ownerName} · DNI {activeCredential.ownerDni}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      <Printer size={13} />
                      Imprimir
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadJson(`${activeCredential.id.toLowerCase()}.json`, activeCredential)
                      }
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
                    >
                      <Download size={13} />
                      JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('validator')}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-900 hover:bg-white whitespace-nowrap shrink-0"
                    >
                      <ScanLine size={13} />
                      Abrir Escáner
                    </button>
                  </div>
                </div>

                {credentials.length > 1 && (
                  <div className="mt-5 border-t border-slate-800 pt-4">
                    <p className="mb-2 text-xs text-slate-400">Credenciales disponibles</p>
                    <div className="flex flex-wrap gap-2">
                      {credentials.map((cred) => (
                        <button
                          key={cred.id}
                          type="button"
                          onClick={() => setActiveId(cred.id)}
                          className={`min-h-[34px] rounded-lg border px-3 font-mono text-xs transition-colors whitespace-nowrap shrink-0 ${
                            cred.id === activeCredential.id
                              ? 'border-blue-500 bg-blue-600/20 text-blue-300'
                              : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                          }`}
                        >
                          {cred.name} · {cred.id}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 3-Column Metrics Strip */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
                  <p className="text-xs text-slate-400">Precisión biométrica</p>
                  <p className="mt-2 font-mono text-xl font-bold text-slate-50 tabular-nums">
                    {activeCredential.biometricScore.toFixed(2)}%
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-emerald-400">
                    <CheckCircle2 size={13} />
                    {activeCredential.status === 'verified'
                      ? 'Identidad confirmada'
                      : 'Revisión pendiente'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
                  <p className="text-xs text-slate-400">Microchip ISO-11784</p>
                  <p className="mt-2 font-mono text-base font-bold text-blue-400 tabular-nums">
                    {activeCredential.microchipIso}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Lectura FDX-B activa</p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
                  <p className="text-xs text-slate-400">Validaciones emitidas</p>
                  <p className="mt-2 font-mono text-xl font-bold text-slate-50 tabular-nums">
                    {activeLogs.length}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">Sincronizadas en nube</p>
                </div>
              </div>

              {/* Validation & Seal History */}
              <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6">
                <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-2">
                    <History size={16} className="text-blue-400" />
                    <h2 className="text-sm font-bold text-slate-100">
                      Historial de Validaciones y Sellos
                    </h2>
                  </div>
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {activeLogs.length} registros
                  </span>
                </div>

                {activeLogs.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    Aún no hay eventos registrados para esta credencial.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/80">
                    {activeLogs.slice(0, 5).map((entry) => (
                      <div key={entry.id} className="py-3.5 first:pt-4 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-100">
                            <FileText size={13} className="text-blue-400" />
                            {entry.channel}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {entry.timestamp}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-400">{entry.detail}</p>
                        <p className="mt-1 font-mono text-[11px] text-blue-400">
                          SHA-256: {entry.hash}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Connected People Roster */}
              <ConnectedUsersPanel currentUserId={user.uid} presenceList={presenceList} />
            </div>
          </div>
        )}

        {activeTab === 'registry' && (
          <RegistryView
            credentials={credentials}
            logs={logs}
            activeId={activeCredential.id}
            currentUserId={user.uid}
            presenceList={presenceList}
            onSelectCredential={(id) => {
              setActiveId(id);
              setActiveTab('credential');
            }}
            onToggleStatus={handleToggleStatus}
            onOpenNewModal={() => setNewModalOpen(true)}
          />
        )}

        {activeTab === 'validator' && (
          <ValidatorView
            credentials={credentials}
            activeCredential={activeCredential}
            onRecordValidation={handleRecordValidation}
            onOpenCredential={(id) => {
              setActiveId(id);
              setActiveTab('credential');
            }}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="mx-auto mt-10 max-w-6xl px-4 text-center sm:px-6 print:hidden">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
          Documento Privado · RazaID Core V1.0 · © {new Date().getFullYear()}
        </p>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 grid h-14 grid-cols-3 border-t border-slate-800 bg-[#020617]/95 backdrop-blur-md sm:hidden print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('credential')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'credential' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <IdCard size={18} />
          <span>Credencial</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('registry')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'registry' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <Users size={18} />
          <span>Padrón</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('validator')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            activeTab === 'validator' ? 'text-blue-400' : 'text-slate-400'
          }`}
        >
          <QrCode size={18} />
          <span>Escáner</span>
        </button>
      </nav>

      {/* New DNI Modal */}
      {newModalOpen && (
        <NewCredentialModal
          nextNumber={credentials.length + 1}
          onClose={() => setNewModalOpen(false)}
          onCreate={handleCreateCredential}
        />
      )}
    </div>
  );
}
