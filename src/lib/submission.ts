import { DateTime } from 'luxon';
import sanitizeHtml from 'sanitize-html';
import { municipalityName } from './municipalities';

const ZONE = 'Europe/Helsinki';
const MAX_DESCRIPTION = 5000;

export class SubmissionError extends Error {}

function text(value: unknown, label: string, max: number, required = false): string | null {
  if (value == null || value === '') {
    if (required) throw new SubmissionError(`${label} puuttuu.`);
    return null;
  }
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > max) {
    throw new SubmissionError(`${label} ei ole kelvollinen.`);
  }
  return value.trim();
}

function dateTime(value: unknown, label: string): DateTime {
  const input = text(value, label, 16, true);
  if (!input || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(input)) throw new SubmissionError(`${label} ei ole kelvollinen.`);
  const parsed = DateTime.fromISO(input, { zone: ZONE });
  if (!parsed.isValid || parsed.toFormat("yyyy-MM-dd'T'HH:mm") !== input) throw new SubmissionError(`${label} ei ole kelvollinen.`);
  return parsed;
}

function dateOnly(value: unknown, label: string): DateTime {
  const input = text(value, label, 10, true);
  if (!input || !/^\d{4}-\d\d-\d\d$/.test(input)) throw new SubmissionError(`${label} ei ole kelvollinen.`);
  const parsed = DateTime.fromISO(input, { zone: ZONE });
  if (!parsed.isValid || parsed.toISODate() !== input) throw new SubmissionError(`${label} ei ole kelvollinen.`);
  return parsed;
}

function website(value: unknown, label = 'Tapahtuman verkkosivu', maxLength = 2048): string {
  const input = text(value, label, maxLength, true);
  if (!input) throw new SubmissionError(`${label} puuttuu.`);
  try {
    const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(input);
    const url = new URL(hasScheme ? input : `https://${input}`);
    if (url.protocol !== 'https:' || !url.hostname.includes('.') || url.username || url.password) throw new Error('Invalid URL');
    return url.href;
  } catch {
    throw new SubmissionError('Anna kelvollinen HTTPS-verkkosivu.');
  }
}

function publicContact(value: unknown): string {
  const contact = text(value, 'Yhteystieto', 254, true);
  if (!contact) throw new SubmissionError('Anna sähköpostiosoite, Instagram-käyttäjätunnus tai HTTPS-linkki.');
  if (!/^[a-z][a-z\d+.-]*:/i.test(contact) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) return contact;
  const profile = /^(?:https:\/\/)?(?:www\.)?instagram\.com\/([a-zA-Z0-9._]{1,30})\/?$/i.exec(contact);
  if (profile) return `@${profile[1]}`;
  if (contact.includes('/') || /^www\./i.test(contact) || /^[a-z][a-z\d+.-]*:/i.test(contact)) {
    return website(contact, 'Yhteystieto', 254);
  }
  const handle = contact.replace(/^@/, '');
  if (!/^[a-zA-Z0-9._]{1,30}$/.test(handle)) {
    throw new SubmissionError('Anna kelvollinen sähköpostiosoite, Instagram-käyttäjätunnus tai HTTPS-linkki.');
  }
  return `@${handle}`;
}

export function validateSubmission(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SubmissionError('Ilmoitus ei ole kelvollinen.');
  const data = Object.fromEntries(Object.entries(value));
  const name = text(data.name, 'Tapahtuman nimi', 150, true);
  const city = municipalityName(data.city);
  if (!city) throw new SubmissionError('Anna kelvollinen suomalainen kaupunki tai kunta.');
  const allDay = typeof data.startDate === 'string' && /^\d{4}-\d\d-\d\d$/.test(data.startDate);
  const start = allDay ? dateOnly(data.startDate, 'Alkamispäivä') : dateTime(data.startDate, 'Alkuaika');
  const end = allDay ? dateOnly(data.endDate, 'Päättymispäivä') : dateTime(data.endDate, 'Päättymisaika');
  if (allDay ? end < start || end >= start.plus({ days: 7 }) : end <= start || end > start.plus({ days: 7 })) {
    throw new SubmissionError(allDay
      ? 'Päättymispäivä ei voi olla ennen alkamispäivää. Tapahtuma voi kestää enintään seitsemän päivää.'
      : 'Päättymisajan on oltava alkuaikaa myöhemmin, enintään viikon päässä.');
  }
  const organizer = text(data.organizer, 'Järjestäjä', 150, true);
  const link = website(data.link);
  const location = text(data.location, 'Tapahtumapaikka', 250);
  const contact = publicContact(data.contactEmail);
  if (data.publicationConsent !== true) throw new SubmissionError('Hyväksy tapahtuman tietojen julkaiseminen.');
  const description = text(data.description, 'Kuvaus', MAX_DESCRIPTION);
  const untilText = text(data.repeatUntil, 'Toiston päättymispäivä', 10);
  let repeatUntil: Date | null = null;
  if (untilText) {
    const until = DateTime.fromISO(untilText, { zone: ZONE }).endOf('day');
    if (!/^\d{4}-\d\d-\d\d$/.test(untilText) || !until.isValid ||
        until < start || until > start.plus({ years: 1 }).endOf('day')) {
      throw new SubmissionError('Toiston päättymispäivän on oltava enintään vuoden päässä.');
    }
    repeatUntil = until.toJSDate();
  }
  return {
    name, city, startDate: start.toJSDate(), endDate: (allDay ? end.endOf('day') : end).toJSDate(), allDay, repeatUntil,
    link, location, organizer, contactEmail: contact,
    description: description ? sanitizeHtml(description, { allowedTags: [], allowedAttributes: {} }) : null,
    status: 'pending',
  };
}
