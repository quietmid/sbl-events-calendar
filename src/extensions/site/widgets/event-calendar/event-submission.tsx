import { httpClient } from '@wix/essentials';
import { DateTime } from 'luxon';
import { useId, useState, type FormEvent } from 'react';
import { MAX_FLYER_BYTES } from '../../../../lib/events';
import municipalities from '../../../../lib/finnish-municipalities-2026.json';
import styles from './event-calendar.module.css';

export function toSubmissionDate(value: string): string | null {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return null;
  const date = DateTime.fromFormat(value, 'dd/MM/yyyy');
  return date.isValid && date.toFormat('dd/MM/yyyy') === value ? date.toISODate() : null;
}

export function validateSubmissionDates(values: { startDate: string; endDate: string }) {
  const start = toSubmissionDate(values.startDate);
  const end = toSubmissionDate(values.endDate);
  const errors = {
    start: start ? '' : 'Anna kelvollinen päivämäärä muodossa dd/mm/yyyy.',
    end: end ? '' : 'Anna kelvollinen päivämäärä muodossa dd/mm/yyyy.',
  };
  if (!start || !end) return { start, end, errors };
  const firstDay = DateTime.fromISO(start, { zone: 'Europe/Helsinki' });
  const lastDay = DateTime.fromISO(end, { zone: 'Europe/Helsinki' });
  if (lastDay < firstDay || lastDay >= firstDay.plus({ days: 7 })) {
    errors.end = 'Päättymispäivä ei voi olla ennen alkamispäivää. Tapahtuma voi kestää enintään seitsemän päivää.';
  }
  return { start, end, errors };
}

export async function sendSubmission(url: string, body: FormData): Promise<Response> {
  const flyer = body.get('flyer');
  if (flyer instanceof File && flyer.size > MAX_FLYER_BYTES) {
    throw new Error('Julisteen on oltava enintään 5 MB.');
  }
  const multipart = new Response(body);
  const contentType = multipart.headers.get('Content-Type');
  if (!contentType) throw new Error('Lähetyksen muodostaminen ei onnistunut.');
  return httpClient.fetchWithAuth(url, {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body: await multipart.blob(),
  });
}

export default function EventSubmission({ baseApiUrl }: { baseApiUrl: string }) {
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [endDateEdited, setEndDateEdited] = useState(false);
  const [dateErrors, setDateErrors] = useState({ start: '', end: '' });
  const id = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setError('');
    setMessage('');
    const { start, end, errors } = validateSubmissionDates({ startDate, endDate });
    setDateErrors(errors);
    if (!start || !end || errors.start || errors.end) return;
    setSending(true);
    try {
      const body = new FormData();
      body.set('submission', JSON.stringify({
        name: values.get('name'), startDate: start, endDate: end,
        city: values.get('city'), link: values.get('link'), organizer: values.get('organizer'),
        contactEmail: values.get('contactEmail'), publicationConsent: values.has('publicationConsent'),
        description: values.get('description'),
      }));
      const flyer = values.get('flyer');
      if (flyer instanceof File && flyer.name) body.set('flyer', flyer);
      const response = await sendSubmission(`${baseApiUrl}/api/events`, body);
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
          ? result.error : 'Lähettäminen ei onnistunut.');
      }
      form.reset();
      setStartDate('');
      setEndDate('');
      setEndDateEdited(false);
      setMessage('Tapahtuma lähetettiin tarkistettavaksi.');
    } catch (failure) {
      console.error('Event submission failed', failure);
      setError(failure instanceof Error ? failure.message : 'Lähettäminen ei onnistunut.');
    } finally {
      setSending(false);
    }
  }

  return (
    <form className={styles.submission} onSubmit={submit}>
      <p>Tapahtuma tarkistetaan ennen julkaisua. Lähetetyt tiedot julkaistaan hyväksytyn tapahtuman yhteydessä. Päivämäärät ilmoitetaan Suomen ajassa.</p>
      <p>Kaikki kentät ovat pakollisia, ellei toisin mainita. Tapahtuma voi kestää enintään viikon.</p>
      <label>Tapahtuman nimi <input name="name" maxLength={150} required /></label>
      <label>Alkamispäivä (dd/mm/yyyy)
        <input name="startDate" type="text" placeholder="dd/mm/yyyy" maxLength={10} required
          value={startDate} aria-invalid={!!dateErrors.start} aria-describedby={dateErrors.start ? `${id}-start-error` : undefined}
          onChange={(event) => {
            setStartDate(event.target.value);
            if (!endDateEdited) setEndDate(event.target.value);
            setDateErrors({ start: '', end: '' });
          }} />
      </label>
      {dateErrors.start && <span id={`${id}-start-error`} className={styles.fieldError} role="alert">{dateErrors.start}</span>}
      <label>Päättymispäivä (dd/mm/yyyy)
        <input name="endDate" type="text" placeholder="dd/mm/yyyy" maxLength={10} required
          value={endDate} aria-invalid={!!dateErrors.end} aria-describedby={dateErrors.end ? `${id}-end-error` : undefined}
          onChange={(event) => {
            setEndDate(event.target.value);
            setEndDateEdited(true);
            setDateErrors({ start: '', end: '' });
          }} />
      </label>
      {dateErrors.end && <span id={`${id}-end-error`} className={styles.fieldError} role="alert">{dateErrors.end}</span>}
      <label>Kaupunki <input name="city" list={`${id}-cities`} maxLength={100} required placeholder="Esimerkiksi Helsinki" /></label>
      <datalist id={`${id}-cities`}>{municipalities.map((city) => <option key={city} value={city} />)}</datalist>
      <label>Tapahtuman verkkosivu <input name="link" type="text" inputMode="url" placeholder="Facebook, Instagram tai verkkosivu" maxLength={2048} required /></label>
      <label>Järjestäjä <input name="organizer" placeholder="Oma nimesi tai organisaatiosi nimi" maxLength={150} required /></label>
      <label>Järjestäjän julkinen yhteystieto (sähköpostiosoite, Instagram-käyttäjätunnus tai verkkosivun linkki) <input name="contactEmail" type="text" placeholder="Sähköposti, Instagram, Facebook tai https://verkkosivu" maxLength={254} required /></label>
      <label><input name="publicationConsent" type="checkbox" required /> Hyväksyn tapahtuman tietojen ja yhteystiedon julkaisemisen.</label>
      <label>Kuvaus (valinnainen) <textarea name="description" maxLength={5000} rows={5} /></label>
      <label>Juliste (valinnainen) <input name="flyer" type="file" accept="image/jpeg,image/png" /></label>
      <p>JPEG tai PNG, enintään 5 MB. Kuva ei näy kalenterissa ennen hyväksyntää, mutta sen suora linkki voi olla julkinen.</p>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <button className={styles.submitToggle} type="submit" disabled={sending}>Lähetä tarkistettavaksi</button>
    </form>
  );
}
