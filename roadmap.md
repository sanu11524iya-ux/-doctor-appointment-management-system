# Roadmap

Done: database, sample data, doctor role, sign-in setup, layout and menus, server logic for every screen, app icons, install/offline setup.

Open (waiting on credits to continue):
- Build the real screens in place of the placeholders: dashboard, appointments, patients (list and details at /patients/$patientId), availability, reports (PDF/CSV export), notifications, doctor profile, settings.
- Build the patient booking form on /book (uses SlotPicker and submitBooking).
- Login page: show sign-in errors from the URL (error, error_description).
- Run a production build and confirm dist/client/sw.js is generated and lists no client/ URLs.
- Check in the browser: sign-in, each screen, a test booking (then delete the test row), owner email.
- Add tests for canTransition and buildReport; save memory and AGENTS.md rules.
