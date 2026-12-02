'use client';

import { useTranslations } from 'next-intl';
import { CONTACT_CHANNELS, CUSTOMER_TYPES } from '@workproof/shared';
import { Field, Input, Select } from '@/components/ui/field';
import type { Customer } from '../types';

/** The customer profile fields, shared by the create and edit forms. */
export function CustomerFields({
  customer,
  errors,
}: {
  customer?: Partial<Customer>;
  errors: Record<string, string>;
}) {
  const t = useTranslations('customers.form');
  const tType = useTranslations('customers.type');
  const tCh = useTranslations('customers.channel');

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={t('type')} error={errors.customerType}>
        {(a) => (
          <Select id={a.id} name="customerType" defaultValue={customer?.customerType ?? 'BUSINESS'}>
            {CUSTOMER_TYPES.map((x) => (
              <option key={x} value={x}>
                {tType(x)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label={t('name')} error={errors.name}>
        {(a) => (
          <Input
            id={a.id}
            name="name"
            defaultValue={customer?.name ?? ''}
            required
            aria-invalid={a.invalid}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <Field label={t('email')} error={errors.email}>
        {(a) => (
          <Input
            id={a.id}
            name="email"
            type="email"
            defaultValue={customer?.email ?? ''}
            aria-invalid={a.invalid}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <Field label={t('phone')} error={errors.phone}>
        {(a) => (
          <Input
            id={a.id}
            name="phone"
            type="tel"
            defaultValue={customer?.phone ?? ''}
            aria-invalid={a.invalid}
            aria-describedby={a.describedBy}
          />
        )}
      </Field>
      <Field label={t('billingAddress')} error={errors.billingAddress}>
        {(a) => (
          <Input id={a.id} name="billingAddress" defaultValue={customer?.billingAddress ?? ''} />
        )}
      </Field>
      <Field label={t('preferredChannel')} error={errors.preferredChannel}>
        {(a) => (
          <Select id={a.id} name="preferredChannel" defaultValue={customer?.preferredChannel ?? ''}>
            <option value="">{t('noPreference')}</option>
            {CONTACT_CHANNELS.map((c) => (
              <option key={c} value={c}>
                {tCh(c)}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </div>
  );
}

/** Reads the profile fields from a form, as the API expects them (empty = null). */
export function readCustomerFields(f: FormData) {
  const text = (k: string) => {
    const v = String(f.get(k) ?? '').trim();
    return v === '' ? null : v;
  };
  return {
    customerType: String(f.get('customerType')),
    name: String(f.get('name') ?? '').trim(),
    email: text('email'),
    phone: text('phone'),
    billingAddress: text('billingAddress'),
    preferredChannel: text('preferredChannel'),
  };
}
