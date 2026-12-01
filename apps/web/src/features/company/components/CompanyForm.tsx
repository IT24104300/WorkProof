'use client';

import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState, type FormEvent } from 'react';
import { BUSINESS_CATEGORIES } from '@workproof/shared';
import { Alert } from '@/components/shared/Alert';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { api } from '@/lib/api-client';
import { countryOptions, currencyOptions, timeZoneOptions } from '@/features/auth/locale-options';
import { useApiForm } from '@/features/auth/use-api-form';
import type { Company } from '../types';

/** Settings → Company (spec F1): profile, time zone, currency, language, category. */
export function CompanyForm({ company, canEdit }: { company: Company; canEdit: boolean }) {
  const t = useTranslations('settingsCompany');
  const tReg = useTranslations('auth.register');
  const tCat = useTranslations('categories');
  const locale = useLocale();
  const router = useRouter();
  const { busy, formError, fieldErrors, run } = useApiForm();
  const [saved, setSaved] = useState(false);

  const countries = useMemo(() => countryOptions(locale), [locale]);
  const zones = useMemo(() => timeZoneOptions(), []);
  const currencies = useMemo(() => currencyOptions(locale), [locale]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next = {
      name: String(f.get('name') ?? ''),
      businessCategory: String(f.get('businessCategory') ?? ''),
      countryCode: String(f.get('countryCode') ?? ''),
      timezone: String(f.get('timezone') ?? ''),
      baseCurrency: String(f.get('baseCurrency') ?? ''),
      defaultLanguage: String(f.get('defaultLanguage') ?? ''),
    };
    // Send only what changed, so the activity log shows exactly what was edited.
    const changes = Object.fromEntries(
      Object.entries(next).filter(
        ([k, v]) => v !== (company as unknown as Record<string, unknown>)[k],
      ),
    );
    setSaved(false);
    if (Object.keys(changes).length === 0) {
      setSaved(true);
      return;
    }
    void run(async () => {
      await api.patch('/company', changes);
      setSaved(true);
      router.refresh();
    });
  }

  const err = fieldErrors;
  return (
    <form onSubmit={onSubmit} className="max-w-xl space-y-4" noValidate>
      {!canEdit && <Alert tone="info" title={t('readOnly')} />}
      {formError && <Alert tone="error" title={formError} />}
      {saved && <Alert tone="success" title={t('saved')} />}
      <fieldset disabled={!canEdit || busy} className="space-y-4">
        <Field label={tReg('companyName')} error={err.name}>
          {(a) => (
            <Input
              id={a.id}
              name="name"
              defaultValue={company.name}
              required
              aria-invalid={a.invalid}
              aria-describedby={a.describedBy}
            />
          )}
        </Field>
        <Field label={tReg('businessCategory')} error={err.businessCategory}>
          {(a) => (
            <Select
              id={a.id}
              name="businessCategory"
              defaultValue={company.businessCategory ?? 'other'}
            >
              {BUSINESS_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {tCat(c)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={tReg('country')} error={err.countryCode}>
            {(a) => (
              <Select id={a.id} name="countryCode" defaultValue={company.countryCode}>
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={tReg('currency')} hint={t('currencyHint')} error={err.baseCurrency}>
            {(a) => (
              <Select
                id={a.id}
                name="baseCurrency"
                defaultValue={company.baseCurrency}
                aria-describedby={a.describedBy}
              >
                {currencies.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} · {c.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={tReg('timezone')} error={err.timezone}>
            {(a) => (
              <Select id={a.id} name="timezone" defaultValue={company.timezone}>
                {zones.map((z) => (
                  <option key={z} value={z}>
                    {z.replace(/_/g, ' ')}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t('defaultLanguage')} error={err.defaultLanguage}>
            {(a) => (
              <Select id={a.id} name="defaultLanguage" defaultValue={company.defaultLanguage}>
                <option value="en">English</option>
                <option value="ta">தமிழ்</option>
              </Select>
            )}
          </Field>
        </div>
        {canEdit && (
          <Button type="submit" disabled={busy} aria-busy={busy}>
            {t('save')}
          </Button>
        )}
      </fieldset>
    </form>
  );
}
