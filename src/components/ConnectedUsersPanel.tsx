import React, { useEffect, useState } from 'react';
import { Activity, Clock, ShieldCheck, Users } from 'lucide-react';
import { AppTab, UserPresenceRecord } from '../types/canine';

interface ConnectedUsersPanelProps {
  currentUserId: string;
  presenceList: UserPresenceRecord[];
}

const SECTION_LABELS: Record<AppTab, string> = {
  credential: 'Credencial DNI',
  registry: 'Padrón y Analítica',
  validator: 'Escáner y QR',
};

const ACTIVE_WINDOW_MS = 5 * 60 * 1000; // 5 minutos de ventana de actividad continua

interface ActivityMetrics {
  percent: number;
  levelLabel: string;
  relativeTime: string;
  barColorClass: string;
  textColorClass: string;
}

function getActivityMetrics(lastSeenMillis: number, online: boolean, nowMs: number): ActivityMetrics {
  const elapsedMs = Math.max(0, nowMs - lastSeenMillis);
  const elapsedSec = Math.floor(elapsedMs / 1000);

  let relativeTime = 'Ahora';
  if (elapsedSec >= 3600) {
    const hours = Math.floor(elapsedSec / 3600);
    relativeTime = `hace ${hours} h`;
  } else if (elapsedSec >= 60) {
    const mins = Math.floor(elapsedSec / 60);
    relativeTime = `hace ${mins} min`;
  } else if (elapsedSec >= 10) {
    relativeTime = `hace ${elapsedSec} s`;
  }

  if (!online) {
    const offPercent = Math.max(6, Math.round(28 - (Math.min(elapsedMs, 1800000) / 1800000) * 22));
    return {
      percent: offPercent,
      levelLabel: 'Inactivo',
      relativeTime,
      barColorClass: 'bg-slate-600',
      textColorClass: 'text-slate-400',
    };
  }

  const ratio = Math.min(elapsedMs, ACTIVE_WINDOW_MS) / ACTIVE_WINDOW_MS;
  const percent = Math.max(12, Math.round(100 - ratio * 88));

  if (elapsedMs <= 60_000) {
    return {
      percent,
      levelLabel: 'Alta',
      relativeTime,
      barColorClass: 'bg-emerald-400',
      textColorClass: 'text-emerald-400',
    };
  }

  if (elapsedMs <= 180_000) {
    return {
      percent,
      levelLabel: 'Media',
      relativeTime,
      barColorClass: 'bg-blue-400',
      textColorClass: 'text-blue-400',
    };
  }

  return {
    percent,
    levelLabel: 'Baja',
    relativeTime,
    barColorClass: 'bg-amber-400',
    textColorClass: 'text-amber-400',
  };
}

export const ConnectedUsersPanel: React.FC<ConnectedUsersPanelProps> = ({
  currentUserId,
  presenceList,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  const onlineUsers = presenceList.filter((u) => u.online);
  const recentUsers = presenceList.filter((u) => !u.online);

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
      <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2">
          <Users size={16} className="text-blue-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-100">Gente Conectada</h3>
            <p className="text-xs text-slate-400">
              Registro en tiempo real e intensidad según última actividad.
            </p>
          </div>
        </div>

        <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
          {onlineUsers.length} en línea
        </span>
      </div>

      {onlineUsers.length === 0 ? (
        <p className="py-6 text-center text-xs text-slate-400">
          Sincronizando presencia de operadores...
        </p>
      ) : (
        <div className="divide-y divide-slate-800/80">
          {onlineUsers.map((person) => {
            const isSelf = person.uid === currentUserId;
            const metrics = getActivityMetrics(person.lastSeenMillis, person.online, nowMs);

            return (
              <div key={person.uid} className="py-3.5 first:pt-4 last:pb-0">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {person.photoURL ? (
                      <img
                        src={person.photoURL}
                        alt={person.displayName}
                        referrerPolicy="no-referrer"
                        className="h-9 w-9 rounded-full border border-slate-700 object-cover shrink-0"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-800 font-mono text-xs font-bold text-blue-400">
                        {person.displayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-slate-100">
                          {person.displayName}
                        </span>
                        {isSelf && (
                          <span className="font-mono text-[10px] text-blue-400">(Tú)</span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                        <span className="truncate">
                          {SECTION_LABELS[person.activeSection] ?? 'Consola'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{person.lastSeenLabel}</span>
                      </div>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-emerald-400 shrink-0">
                    <ShieldCheck size={13} />
                    Activo
                  </span>
                </div>

                {/* Activity Intensity Progress Indicator based on lastSeenAt */}
                <div className="mt-2.5 pl-12">
                  <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Activity size={11} className={metrics.textColorClass} />
                      <span>Actividad {metrics.relativeTime}</span>
                    </span>
                    <span className={`font-mono font-medium tabular-nums ${metrics.textColorClass}`}>
                      {metrics.levelLabel} · {metrics.percent}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`Intensidad de actividad de ${person.displayName}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={metrics.percent}
                    className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${metrics.barColorClass}`}
                      style={{ width: `${metrics.percent}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {recentUsers.length > 0 && (
        <div className="mt-4 border-t border-slate-800 pt-4">
          <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <Clock size={12} />
            Sesiones recientes desconectadas
          </p>
          <div className="space-y-2.5">
            {recentUsers.slice(0, 4).map((person) => {
              const metrics = getActivityMetrics(person.lastSeenMillis, false, nowMs);
              return (
                <div key={person.uid} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span className="truncate">{person.displayName}</span>
                    <span className="font-mono text-[11px] tabular-nums shrink-0">
                      {metrics.relativeTime} · {person.lastSeenLabel}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`Última actividad de ${person.displayName}`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={metrics.percent}
                    className="h-1 w-full overflow-hidden rounded-full bg-slate-800/80"
                  >
                    <div
                      className={`h-full rounded-full ${metrics.barColorClass}`}
                      style={{ width: `${metrics.percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
