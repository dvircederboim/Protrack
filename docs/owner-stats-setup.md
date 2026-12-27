# Owner numbers screen: setup

The row "נתונים" on the Me screen stays hidden until the setup below is done, and then only the owner's account sees it.
The check is in the worker (`worker/src/stats.js`), not in the app: every other account gets 404.

## The simple way: one paste in Google Cloud Shell

It makes a new read-only key, sends it straight to the worker (`/stats/setup`) and deletes older keys of the same account.
The key is not shown on the screen. The worker accepts only a key of `protrack-stats`, tries a full count, and then answers `CONNECTED`.
The command is in `docs/owner-stats-connect.sh`; put the owner's "User UID" in `OWNER`.

Test accounts: to leave accounts out, add a secret `STATS_TEST_UIDS` ("User UID"s separated by commas) in Cloudflare, account
`dvirphoto3` > protrack-push > Settings > Variables and Secrets. GitHub secrets do not reach the worker the app uses.
Never put the key in the code, in a pull request or in a chat.

Notes
- The key can only read. By role it could read every document, so keep it secret; the worker asks only for ids, dates and, when the owner opens the lists, display names (sent without ids or emails, never stored).
- Cost: one read per coach and per linked trainee, once a day. No Blaze plan needed.
- "Opened the app" uses the account's last sign-in or token refresh, so it is approximate.
- To turn it off: delete the keys of `protrack-stats` in Google Cloud.
