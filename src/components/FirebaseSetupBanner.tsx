'use client';

import { AlertTriangle } from 'lucide-react';
import { isFirebaseConfigured } from '@/lib/firebase';

export function FirebaseSetupBanner() {
  if (isFirebaseConfigured()) return null;

  return (
    <div className="theme-alert-warning rounded-2xl border p-4 text-xs leading-relaxed">
      <div className="mb-1.5 flex items-center gap-2 font-extrabold">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>تنبيه إعداد Firebase Firestore</span>
      </div>
      <p className="opacity-90">
        لتفعيل المزامنة السحابية والمكالمات، أضف بيانات مشروع Firebase في ملف{' '}
        <code
          className="rounded border border-[var(--theme-border)] bg-[var(--theme-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--theme-text)]"
          dir="ltr"
        >
          .env.local
        </code>{' '}
        (انظر{' '}
        <code
          className="rounded border border-[var(--theme-border)] bg-[var(--theme-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--theme-text)]"
          dir="ltr"
        >
          .env.example
        </code>
        ) ثم أعد تشغيل الخادم.
      </p>
    </div>
  );
}
