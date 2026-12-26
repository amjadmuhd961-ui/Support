import React, { useState } from 'react';
import { ExternalLink, MessageCircle } from 'lucide-react';
import type { EscalationPayload } from '../types/support';

interface EscalationCardProps {
  escalation: EscalationPayload;
}

export function EscalationCard({ escalation }: EscalationCardProps) {
  const [imgError, setImgError] = useState(false);

  const prefilledMessage = [
    'Hi Coach Amjad, saya datang dari AiDigita Support.',
    '',
    `• Isu: ${escalation.issueSummary}`,
    `• Platform/Produk: ${escalation.platformOrProduct}`,
    `• Langkah sudah dicuba: ${escalation.attemptedSteps}`,
    `• Masalah belum selesai: ${escalation.unresolvedProblem}`,
    `• Sebab perlukan bantuan lanjut: ${escalation.reasonRequired}`,
  ].join('\n');

  const fullWhatsAppUrl = `${escalation.whatsappLink}?text=${encodeURIComponent(prefilledMessage)}`;

  return (
    <div className="mt-4 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-4 sm:p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {!imgError ? (
            <img
              src="/src/assets/images/coach_amjad_avatar_1796800773369.jpg"
              alt="Coach Amjad, AiDigita Founder"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-12 h-12 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-zinc-900 dark:bg-blue-600 text-white flex items-center justify-center font-semibold text-sm shrink-0">
              CA
            </div>
          )}
          <div>
            <p className="text-sm font-semibold text-zinc-950 dark:text-white">
              {escalation.founderName} — {escalation.founderTitle}
            </p>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums mt-0.5">
              WhatsApp: {escalation.whatsappNumber}
            </p>
          </div>
        </div>

        <a
          href={fullWhatsAppUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          WhatsApp Coach Amjad
          <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
        </a>
      </div>

      <div className="mt-3.5 pt-3 border-t border-blue-200/70 dark:border-blue-900/50 space-y-1 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
        <p className="font-semibold text-zinc-800 dark:text-zinc-100">
          Ringkasan automatik yang akan disertakan ke WhatsApp:
        </p>
        <p>
          <span className="font-medium">Isu:</span> {escalation.issueSummary}
        </p>
        <p>
          <span className="font-medium">Platform:</span> {escalation.platformOrProduct}
        </p>
        <p>
          <span className="font-medium">Langkah dicuba:</span> {escalation.attemptedSteps}
        </p>
        <p>
          <span className="font-medium">Belum selesai:</span> {escalation.unresolvedProblem}
        </p>
      </div>
    </div>
  );
}
