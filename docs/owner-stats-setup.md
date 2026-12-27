# Owner numbers screen: setup

The row "נתונים" on the Me screen stays hidden until the secrets below exist, and then only the owner's account sees it.
The check is in the worker (`worker/src/stats.js`), not in the app: every other account gets 404.

## The simple way: one paste in Google Cloud Shell

It makes a new read-only key, sends it straight to the worker (`/stats/setup`) and deletes older keys of the same account.
The key is not shown on the screen. The worker accepts only a key of `protrack-stats`, tries a full count, and then answers `CONNECTED`.
The command is in `docs/owner-stats-connect.sh`; put the owner's "User UID" in `OWNER`.

## The other way: GitHub secrets

GitHub > Settings > Secrets and variables > Actions > New repository secret:

| Secret | What goes in it |
|---|---|
| `STATS_OWNER_UID` | The owner's "User UID" from Firebase > Authentication > Users |
| `STATS_SERVICE_ACCOUNT` | The whole JSON key of a new service account with **only** these roles: Firebase Authentication Viewer, Cloud Datastore Viewer |
| `STATS_TEST_UIDS` (optional) | "User UID" of test accounts to leave out, separated by commas |

Then run the action "Deploy push timer (Cloudflare)" once (it also runs on every change in `worker/`).
Never put these values in the code, in a pull request or in a chat.

Notes
- The key can only read. By role it could read every document, so keep it secret; the worker asks only for ids and dates.
- Cost: one read per coach and per linked trainee, once a day. No Blaze plan needed.
- "Opened the app" uses the account's last sign-in or token refresh, so it is approximate.
- To turn it off: remove `STATS_OWNER_UID` in Cloudflare (protrack-push > Settings > Variables and Secrets) and in GitHub, and delete the key in Google Cloud.
