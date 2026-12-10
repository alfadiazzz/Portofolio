export type ContactMode = 'form' | 'mailto' | 'links';

/** key set -> form; no key but email -> mailto button; neither -> links only (never a dead form). */
export function getContactMode(key: string | undefined, email: string | undefined): ContactMode {
  if (key?.trim()) return 'form';
  if (email?.trim()) return 'mailto';
  return 'links';
}

export type ContactField = 'name' | 'email' | 'message';
export type ContactErrors = Partial<Record<ContactField, 'required' | 'email'>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateContact(v: Record<ContactField, string>): ContactErrors {
  const errors: ContactErrors = {};
  if (!v.name.trim()) errors.name = 'required';
  if (!v.email.trim()) errors.email = 'required';
  else if (!EMAIL_RE.test(v.email.trim())) errors.email = 'email';
  if (!v.message.trim()) errors.message = 'required';
  return errors;
}
