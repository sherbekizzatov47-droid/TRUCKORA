# Copilot, search and translation

Authenticated users can open AI Copilot at `/#/yordamchi`. The local assistant calls named tools against the application's SQLite database. It searches authorized cargo, trucks, offers, shipments and ledger entries, explains matches, compares opportunities, and calculates fuel, commission, net profit and break-even price using explicit inputs. The market report uses current open listings and shows a simple three-month personal earnings forecast only when all three complete months contain earnings. Generated figures are estimates.

Each question and reply belongs to the signed-in account. Up to 40 recent turns are displayed per conversation. Recommendation links are recalculated with current permissions when a conversation is reopened. Private drafts require a separate confirmation. Confirming the same request twice returns the original result. Cargo drafts can be edited in the marketplace. Confirmed offer drafts stay in the assistant's notebook. Sending an offer is a separate marketplace action.

Use Ctrl+K or Command+K, type a phrase, use the arrow keys, and press Enter to open a result. Search history is private. Speech input requests permission when a user starts it in a supported secure browser. Recognition and speech synthesis depend on the browser, its speech service and installed languages. Typed questions work offline with a locally running server.

## Optional language providers

The translation notebook saves the original text with a manually entered or machine-generated translation. Server-only variables enable individual adapters. A user must select the provider and confirm each transmission. The service sends only the text that the user entered for translation. The local assistant continues to use SQLite regardless of which providers are configured.

| Adapter | Required server settings |
| --- | --- |
| OpenAI | OPENAI_API_KEY and TRUCKORA_OPENAI_MODEL |
| Anthropic | ANTHROPIC_API_KEY and TRUCKORA_ANTHROPIC_MODEL |
| Gemini | GEMINI_API_KEY and TRUCKORA_GEMINI_MODEL |
| OpenAI-compatible local service | TRUCKORA_LOCAL_MODEL and TRUCKORA_LOCAL_COMPLETIONS_URL (full trusted chat-completions endpoint) |

Select a model available to the configured account. Outbound calls have a 20-second timeout and a bounded response. A provider error leaves the user's input in the form. No external credentials are included.
