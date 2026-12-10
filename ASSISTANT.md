# Campus Assistant

The current in-app Campus guide is a privacy-safe, rule-based navigation assistant.

## Current behavior

- Opens dashboard sections requested by the user
- Answers basic questions about where app information is located
- Scrolls to notices
- Directs account and records questions to the school office
- Does not read or infer private student records
- Never accepts or stores passwords or verification codes

## Future generative AI

Generative answers should use an authenticated server-side endpoint rather than a browser API key. Add Lovable or model gateway configuration only to the server environment, send the smallest necessary context, and enforce rate limits and audit logging.
