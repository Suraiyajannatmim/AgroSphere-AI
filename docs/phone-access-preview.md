# Button phone access (frontend preview)

Public routes: /en/phone-access and /bn/phone-access. Linked from sign-in, farmer dashboard and Settings and help navigation.

The interactive web mock-up illustrates SMS, IVR/voice and USSD channels with fixed bilingual examples. It sends no requests or messages and requires no phone number; browser interaction is not a real voice or SMS service. The buyer comparison uses the documented 100 kg illustrative case. Weather and crop examples ask for missing evidence and avoid presenting fake live readings.

## Next implementation steps

1. Validate demand with direct farmer interviews and consented trials.
2. Select a compliant telecom gateway, inbound number, SMS and IVR/USSD arrangements; obtain approvals and test actual delivery and per-message/call costs.
3. Authenticate and associate phone numbers with consented farm records. Apply rate limits, data minimization and opt-out.
4. Route messages from the gateway to server-side agricultural retrieval or deterministic tools. Test Bangla transcription and voice answers with farmers; use simple keypad fallback.
5. Keep image analysis and detailed mapping in the web/assisted experience; make uncertain results and source freshness clear.

No live telephony, short code, SMS sending, paid voice provider or commission handling is introduced by this change.
