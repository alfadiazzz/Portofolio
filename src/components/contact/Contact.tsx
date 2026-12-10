import { useEffect, useId, useState, type FormEvent } from 'react';
import { validateContact, type ContactErrors, type ContactField } from '../../lib/contact';
import { t, type Locale } from '../../lib/i18n';

const ENDPOINT = 'https://api.web3forms.com/submit';
type Status = 'idle' | 'sending' | 'success' | 'failure';

export default function Contact({ locale, accessKey }: { locale: Locale; accessKey: string }) {
  const uid = useId();
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<Status>('idle');
  const [hydrated, setHydrated] = useState(false);
  // Native validation/POST works until hydration; afterwards custom inline errors take over.
  useEffect(() => setHydrated(true), []);

  const fields: { name: ContactField; type: string }[] = [
    { name: 'name', type: 'text' },
    { name: 'email', type: 'email' },
    { name: 'message', type: 'textarea' },
  ];

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const values = {
      name: String(fd.get('name') ?? ''),
      email: String(fd.get('email') ?? ''),
      message: String(fd.get('message') ?? ''),
    };
    const found = validateContact(values);
    setErrors(found);
    if (Object.keys(found).length) {
      setStatus('idle');
      const first = fields.find((f) => found[f.name]);
      if (first) (e.currentTarget.elements.namedItem(first.name) as HTMLElement | null)?.focus();
      return;
    }
    // Honeypot filled: pretend success, send nothing.
    if (fd.get('botcheck')) {
      setStatus('success');
      return;
    }
    setStatus('sending');
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ access_key: accessKey, ...values, botcheck: '' }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success !== false) {
        setStatus('success');
        setErrors({});
        (e.currentTarget as HTMLFormElement | null)?.reset();
      } else setStatus('failure');
    } catch {
      setStatus('failure');
    }
  }

  const msg = (k: 'required' | 'email') => t(locale, k === 'required' ? 'form.errRequired' : 'form.errEmail');

  return (
    <form
      className="contact-form"
      method="post"
      action={ENDPOINT}
      noValidate={hydrated}
      data-hydrated={hydrated ? 'true' : 'false'}
      onSubmit={onSubmit}
    >
      <input type="hidden" name="access_key" value={accessKey} />
      <input type="checkbox" name="botcheck" className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {fields.map(({ name, type }) => {
        const id = `${uid}-${name}`;
        const err = errors[name];
        const common = {
          id,
          name,
          required: true,
          'aria-invalid': err ? true : undefined,
          'aria-describedby': err ? `${id}-err` : undefined,
          autoComplete: name === 'message' ? undefined : name,
        } as const;
        return (
          <div className="field" key={name}>
            <label htmlFor={id}>{t(locale, `form.${name}` as const)}</label>
            {type === 'textarea' ? <textarea rows={5} {...common} /> : <input type={type} {...common} />}
            {err && (
              <p className="field-error" id={`${id}-err`} data-error>
                {msg(err)}
              </p>
            )}
          </div>
        );
      })}
      <button type="submit" className="btn-primary" disabled={status === 'sending'}>
        {t(locale, status === 'sending' ? 'form.sending' : 'form.send')}
      </button>
      <p role="status" className="form-status" data-state={status}>
        {status === 'success' ? t(locale, 'form.success') : status === 'failure' ? t(locale, 'form.failure') : ''}
      </p>
    </form>
  );
}
