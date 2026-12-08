export const EVENTS_COLLECTION_ID = '@suomenbreikkiliitt/event-calendar/events';
export const MAX_FLYER_BYTES = 5_000_000;

export type CityOption = {
  name: string;
  count: number;
};

export type PublicEvent = {
  id: string;
  name: string;
  startDate: string;
  endDate: string | null;
  allDay: boolean;
  city: string | null;
  organizer: string | null;
  location: string | null;
  contactEmail: string | null;
  description: string | null;
  link: string | null;
  picture: string | null;
};
