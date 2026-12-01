/**
 * Guided setup (spec §6.1): company profile, invite staff, add customer,
 * create job, complete first job. Each step links to where it is done.
 * Job steps become checkable when jobs exist (F5).
 */
export const ONBOARDING_STEPS = [
  { key: 'companyProfile', href: '/app/settings/company' },
  { key: 'inviteStaff', href: '/app/settings/users' },
  { key: 'addCustomer', href: '/app/customers' },
  { key: 'createJob', href: '/app/jobs/new' },
  { key: 'completeJob', href: '/app/jobs' },
] as const;

export type OnboardingStepKey = (typeof ONBOARDING_STEPS)[number]['key'];
