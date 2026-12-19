'use client';

import { AlertTriangle } from 'lucide-react';
import { isFirebaseConfigured } from '@/lib/firebase';

export function FirebaseSetupBanner() {
  if (isFirebaseConfigured()) return null;

  return (
    <div className="rounded-2xl border border-[#C9A24B]/55 bg-[#241B10]/90 p-4 text-xs leading-relaxed text-[#F4EFE6]">
      <div className="mb-1.5 flex items-center gap-2 font-extrabold text-[#E5C878]">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>تنبيه إعداد Firebase Firestore</span>
      </div>
      <p className="text-[#D8D3C8]">
        لتفعيل المزامنة السحابية والمكالمات، أضف بيانات مشروع Firebase في ملف{' '}
        <code className="rounded bg-[#0E1318] px-1.5 py-0.5 font-mono text-[11px] text-[#E5C878]" dir="ltr">
          .env.local
        </code>{' '}
        (انظر{' '}
        <code className="rounded bg-[#0E1318] px-1.5 py-0.5 font-mono text-[11px] text-[#E5C878]" dir="ltr">
          .env.example
        </code>
        ) ثم أعد تشغيل الخادم.
      </p>
    </div>
  );
}
