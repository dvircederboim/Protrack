# app.protrackil.co.il

The app stays on GitHub Pages for everyone who already installed it. The same code is also served on our own address, from Cloudflare Pages (free), which rebuilds by itself on every change to `main`.

1. **Cloudflare** (the account that already runs `protrack-push`): Workers & Pages → Create → Pages → connect to Git → `dvircederboim/Protrack`.
   - Production branch `main`, build command `npm run build`, output folder `dist`.
   - Variables: `NODE_VERSION` = `22`, `SITE_URL` = `https://app.protrackil.co.il/`.
2. In the new project: Custom domains → add `app.protrackil.co.il`. Do this before the DNS record, otherwise the address answers with error 522.
3. **Domain provider** (name servers are `ns1/ns2.mynames.co.il`): one record.
   - Type `CNAME`, name `app`, value: the `….pages.dev` address Cloudflare shows. Do not touch the existing records.
4. **Firebase** → Authentication → Settings → Authorized domains → add `app.protrackil.co.il`. Needed only for "המשך עם Google".

The invite page in the app switches to the new address by itself once it answers. Until then links use the current address.
An installed app belongs to the address it was installed from; people on the old address are not moved.
