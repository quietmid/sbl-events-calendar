# Breikkiliitto Event Calendar Wix App

The goal of this project is to create an accessible, user-friendly calendar on our website where people can find all breaking events in one place.

Currently, breakdance events are mostly posted on Instagram and occasionally Facebook. While active members of the scene know where to look, newcomers and outsiders struggle to find this information. This project focuses on events in Finland.

## MVP checklist

Implemented:

- [x] Display approved Finnish events one month at a time, with city filters.
- [x] Display CMS flyer thumbnails and an event-details popup in Finnish.
- [x] Add an organizer field and support formatted descriptions from the Wix CMS.
- [x] Add anonymous submissions with server-side validation, pending status, and manual CMS moderation.
- [x] Use `dd/mm/yyyy` for submission dates, including validation and tests.
- [x] Add optional JPEG/PNG flyer uploads, maximum 5 MB, with server-side file-type and size checks.
- [x] Enable the required Wix Media Manager permissions and verify submissions with and without a flyer on the `event_calendar` development site.
- [x] Implement a shared limit of 5 submissions per contact per hour.
- [x] Add automated tests for submissions, the limiter, approved-only reads, filtering, and the calendar.
- [x] Release app version 2.0.0 with the current collection schemas.
- [x] Update the site app to version 2.0.0 (confirmed by the site owner).
- [x] Release version 3.0.0 with the latest date and flyer-upload changes and update the unpublished `event_calendar` development site.

Before launch:

- [ ] Update any other intended site to version 3.0.0 after approval and verify its installed app.
- [ ] Complete the Wix submission and moderation check below, including moderator access and test cleanup. Submissions and pending/approved/rejected visibility were verified in the `event_calendar` development preview.
- [x] Verify an uploaded flyer thumbnail in CMS and the approved calendar display in the `event_calendar` development preview.
- [ ] Verify CMS access is restricted to trusted moderators.
- [ ] Automatically delete rejected submissions 30 days after rejection.
- [ ] Define a privacy notice, legal basis, access/deletion process, and retention for other records.

Submissions are reviewed in Wix CMS. A per-contact limit is implemented but has not been verified
in Wix. It can be bypassed by changing the contact, so it is not a
replacement for IP-based rate limiting. Restrict CMS access to trusted moderators.

### Wix submission and moderation check

Use a test site if available; otherwise use a clearly labelled test event and avoid publishing it
to visitors. Install the version being tested and allow up to five minutes for schema changes.

1. Submit test events with and without a harmless flyer, using a valid future date, city, HTTPS
   link, organizer, and public test contact. Confirm both appear in CMS with `status` set to
   `pending`, the flyer appears in the `Kuva` field, and neither event is in the public calendar.
2. On a test site, change the status to `approved` and confirm the event appears in the calendar.
   Change it to `rejected` and confirm it disappears. The public feed may be cached for up to
   60 seconds. Check the date shown matches the date submitted.
3. Check that only trusted moderators can edit the collection, then remove the test events and
   their uploaded media.
   Do not mark the checklist complete if any step could not be verified.

## Submission, security, and privacy requirements

The public API currently returns only records whose status is lowercase `approved`, matching
the existing collection. Do not change the stored status spelling without migrating existing
records. The collection is privileged; submissions are created as `pending` on
the server, never with a status supplied by the visitor.
The API no longer accepts `category` or `country` filters; obsolete filter requests receive
HTTP 400 rather than an unfiltered result. City options come from approved Finnish events
across all dates. Counts show approved Finnish events overlapping the selected month,
regardless of the active city filter, including events without a city in the overall total.
Events are listed once in start-date order for each month they overlap. The list shows at most 500 matching
events and displays a notice if more exist; country counts still include all matching events.
Calendar months and displayed event times use Finnish local time, regardless of the visitor's time zone.
An event's optional CMS `picture` field appears in a 64 by 64 pixel flyer area next to its title;
opening the title shows it in a square area up to 300 by 300 pixels (smaller on narrow screens)
above the event name in the details dialog. Images fit without cropping or distortion; unused
space may surround non-square images.
Displaying it smaller does not reduce the original image's file size. Missing organizer names
are supported for existing events.

The `organizer` field is declared in the app's Events collection. Collection schema changes
require a major app release and an update of the app on the site; allow up to five minutes
for propagation. Existing collection data is preserved. In CMS, open an event's Description
field to use Wix's rich-text formatting toolbar. The popup supports basic text formatting,
headings, lists, blockquotes, and links; other styling and embedded content are removed.

Enter the official Finnish municipality name in the new `city` field. The API normalizes
capitalization and whitespace and checks it against Statistics Finland's 2026 municipality
classification. An invalid city is logged and shown as `Kaupunki puuttuu`; the CMS text
field itself does not prevent invalid values from being saved. The submission form validates
the municipality on the server before saving it.

Existing events explicitly marked as Finnish stay visible even without a city; add their
cities in CMS. Existing events marked with another country stay hidden, even if they have a
city. Events without a country need a valid Finnish municipality to be shown. The old
`country` field remains in the collection solely to protect this migration and must not be
removed until the existing records have been reviewed. Existing initial data is not reloaded
on a schema update.

Municipality data: [Statistics Finland, municipalities 2026](https://stat.fi/fi/luokitukset/corrmaps/kunta_1_20260101%23maakunta_1_20260101),
licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The bundled list is
a 2026 snapshot and must be updated when the official classification changes.

For the submission MVP, require the event name, start and end dates, Finnish municipality,
event link, organizer, and a public email address, Instagram profile, or website link. The description is
optional, as is a JPEG or PNG flyer. The existing
`contactEmail` field stores the public contact for approved events and is displayed in the popup; only enter
a contact intended for publication. Events without a contact or description
remain visible, and the popup omits the corresponding sections. Collect a separate private contact email only if
needed to follow up, and never expose it in the public API. The form requires consent to
publication of the event information and public contact.
This is a minimization recommendation, not a guarantee of GDPR compliance; define the legal
basis, privacy notice, access/deletion process, and retention periods for other records.

The submission form allows typing a Finnish municipality, with suggestions, and checks its
value, dates, field lengths, and HTTPS links on the server. Website addresses without a
scheme are treated as HTTPS. Submitted descriptions are plain text. A public email or
Instagram username/profile or HTTPS link and consent to publication are required for new
submissions. Include `https://` in a bare website address so it is not mistaken for an
Instagram username.
Dates are typed as `dd/mm/yyyy`; the end date initially follows the start date until edited.
Submissions represent whole calendar days in Helsinki time and may last at most seven days.
The `allDay` collection field distinguishes these from existing events with specific times.
Adding this field requires a major app release and a site app update before submissions can
be verified; wait up to five minutes for the schema to propagate.

The submission form does not offer recurring events. Existing weekly events continue to use
Finnish local time. In CMS, add cancelled occurrence dates to `cancelledDates` as comma-separated
`YYYY-MM-DD` dates. `location`, `repeatUntil` and `cancelledDates` are new collection fields: release a
major version and update the app on the site before testing. Review new records in CMS and
change `status` from `pending` to `approved` to publish them; use `rejected` to hide them.
Check CMS access permissions, since anyone allowed to edit the collection can change status.

The limiter stores a SHA-256 hash of the normalized contact and recent submission timestamps in
the privileged `submission-limits` collection. It reserves a slot before saving, so a failed
save can still count toward the limit. The limit expires after one hour, but stored records
are not automatically deleted: arrange periodic deletion of records whose last update is more
than one hour old while submissions are paused. Hashes of contacts may still be personal data. A new collection requires
an app release and site update; check CMS permissions before enabling submissions.
Flyer uploads accept JPEG and PNG images up to 5 MB (5,000,000 bytes). The server detects
file type from bytes instead of trusting the filename or browser MIME type; Wix must also
finish processing the image before the submission succeeds. These restrictions do not apply
to the CMS image picker.

Uploads are stored as **public** Wix Media files in the `event-calendar-flyers` folder.
Only approved events appear in the calendar, but anyone with a flyer's direct URL may access
it before approval. The upload form tells submitters about this. The app does not return the
URL to the submitter. Delete inappropriate or rejected flyers from Wix Media Manager as well
as handling the event in CMS; changing an event's status does not delete its media file.
If saving an event fails after upload, check the server logs and Media Manager for an orphaned
file. The per-contact limit is bypassable and does not prevent all upload abuse.

Add `SCOPE.DC-MEDIA.MANAGE-MEDIAMANAGER` and `SCOPE.DC-MEDIA.READ-MEDIAMANAGER`
to the app's Wix Dev Center permissions. An installed app must be updated and its permissions
reapproved before uploads can work. Both permissions were added and submissions with and without
a flyer succeeded in the `event_calendar` development-site preview, including a 3 MB JPEG.
The uploaded flyer appeared in the CMS image field and in the approved calendar list and details
dialog. A separate submission was hidden while pending, appeared after approval on its submitted
date, and disappeared after rejection; that moderation test record was removed. The earlier
`COPILOT TEST - NO FLYER` and `COPILOT TEST - FLYER` records are approved and visible in the
development preview; remove them and the test flyer when they are no longer needed.
Wix reported the development-site app update successful and lists the installed version as
`^3.0.0`. The submission and moderation checks above were performed in the preview before the
release, not against the installed release.
The API sanitizes rich-text descriptions with an allowlist before the dialog renders the HTML;
never render unsanitized descriptions. Wix Data query-builder values are passed as values rather than
concatenated into SQL; any future SQL must use parameterized queries. Never trust a browser
to authorize moderation or to choose the approval status.

An IP-based rate limiter remains deferred. Automatic deletion of rejected submissions is
not implemented.
