# Integration adapters

Add one adapter per external provider. Each adapter should declare a stable
provider ID, user-facing label, supported capabilities, configuration check,
and provider-specific OAuth/API implementation. Keep credentials server-side.
All write/send/delete operations must pass through the approval gate and require
an explicit user confirmation. Never expose access or refresh tokens to the
browser.

Current adapter:
- `google`: Gmail, Calendar, and Drive.
