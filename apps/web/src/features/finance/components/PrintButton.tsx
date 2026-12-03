'use client';

import { Printer } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

/** Print the page, or choose "Save as PDF" in the print dialog. */
export function PrintButton() {
  const t = useTranslations('finance.invoice');
  return (
    <Button onClick={() => window.print()}>
      <Printer aria-hidden className="size-4" />
      {t('print')}
    </Button>
  );
}
