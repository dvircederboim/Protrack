# WhatsApp Business: owner setup

The feature is hidden in the app until all four secrets below exist.

## 1. Meta (once)
1. Create an app at https://developers.facebook.com/apps with the use case "Connect with customers through WhatsApp", inside your business portfolio.
2. Business settings > Security centre: verify the business.
3. App dashboard > WhatsApp > follow "Become a Tech Provider".
4. Facebook Login for Business > Settings: add `https://protrack-push.dvirphoto3.workers.dev` to Allowed domains for the JavaScript SDK and to Valid OAuth redirect URIs. Turn on Login with the JavaScript SDK.
5. Facebook Login for Business > Configurations > Create configuration (not the "60 Expiration Token" template). Login variation: WhatsApp Embedded Signup. Product: Cloud API. **Token expiration: Never.** With the 60 day template every coach is disconnected after 60 days.
6. WhatsApp > Configuration > Webhook: callback `https://protrack-push.dvirphoto3.workers.dev/wa/hook`, verify token = the value of META_VERIFY_TOKEN. Subscribe to: `messages`, `account_update`, `history`, `smb_app_state_sync`, `smb_message_echoes`.
7. App review: Advanced access to `whatsapp_business_messaging` and `whatsapp_business_management` (two short videos: sending a message, creating a template).

## 2. Cloudflare
Workers > protrack-push > Settings > Variables and Secrets, each as type Secret:

| Name | Where it comes from |
|---|---|
| `META_APP_ID` | App settings > Basic |
| `META_APP_SECRET` | App settings > Basic |
| `META_CONFIG_ID` | The configuration from step 5 |
| `META_VERIFY_TOKEN` | Any long random text you choose |
| `OPENAI_API_KEY` | For the plate photo, not for WhatsApp |

Never put these in the repository or in a chat. Changing META_APP_SECRET makes every coach connect again, because it also encrypts their tokens.

## How the connection stays alive
The coach's token does not expire (step 5). Once a day the worker renews the message subscription. A temporary Meta error never disconnects anyone. The coach gets a notification only when the permission is really gone: they removed ProTrack inside WhatsApp Business, changed or deleted the number, or Meta blocked the account. Reconnecting keeps the messages and the trainees' consents.
