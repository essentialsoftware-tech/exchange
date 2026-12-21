# exchange

Alternative to [abeto.app](https://abeto.app) for creating digital Christmas trees, sharing them and leaving encrypted gifts.

## Pages

- `index.html`: landing page with links to create a tree or leave a gift.
- `create.html`: tree editor, secure saving, owner access and gift viewer.
- `gift.html`: gift form for a shared tree.

The static demo still works without a backend. If D1 is not configured, the creator explicitly falls back to local sharing. A secure gift link with a tree ID never falls back to plaintext local storage.

## End-to-end encryption model

The browser, not the Worker, creates and uses the private keys:

- Each tree has an AES-GCM 256 content key. The encrypted tree payload contains the owner name, design settings and public authentication keys, so a server cannot silently substitute the owner's keys.
- The tree key is included in the shared URL fragment (`#key=...`) so intended viewers can decrypt the tree locally. URL fragments are not sent to the Worker in HTTP requests.
- Each owner has an ECDH P-256 key pair for gift encryption and an ECDSA P-256 key pair for owner authentication.
- The access code is a random 120-bit value. It is never sent to the API. PBKDF2-SHA-256 with 210,000 iterations derives a wrapping key, and AES-GCM encrypts the private keys and tree key into `wrapped_owner_keys`.
- The access code is shown once after creation and is not persisted by this app. Losing it means losing owner recovery, as in Abeto.
- Each gift uses an ephemeral ECDH key pair to derive an AES-GCM key for the owner's public key. The sender name and message are encrypted inside the gift payload.
- Tree creation includes an ECDSA proof. Returning owners use a challenge-response signature before receiving a session token. D1 stores only a SHA-256 hash of each session token.

D1 stores ciphertext, public keys, wrapped keys, public tree IDs and timestamps. It does not store plaintext tree settings, access codes, private keys, gift messages or sender names. Public IDs, timing and other metadata remain visible; production deployment should include rate limiting, monitoring and a security review.

## Cloudflare D1 + Workers setup

No remote database or deployment is created by this change. To configure it yourself:

1. Create a D1 database with Wrangler:

   ```bash
   npx wrangler d1 create abeto-exchange
   ```

2. Copy `wrangler.toml.example` to `wrangler.toml` and replace `REPLACE_WITH_D1_DATABASE_ID` with the ID returned by Cloudflare.
3. Apply `worker/schema.sql` to that database, for example:

   ```bash
   npx wrangler d1 execute abeto-exchange --file=worker/schema.sql --remote
   ```

4. Deploy the Worker only after reviewing and approving the deployment, then set the `abeto-api` meta tag in `create.html` and `gift.html` to the Worker URL, for example `https://your-worker.your-account.workers.dev`.
5. Test tree creation, owner recovery and encrypted gift submission before making the links public.

The Worker uses the D1 binding as `env.DB`; no API secret is committed to the repository.

## Local development

Open `index.html` through a local HTTP server:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Tests

With Node.js 22 or newer:

```bash
node --test tests/*.test.mjs
node --check js/app.js
node --check js/gift.js
node --check js/crypto.js
node --check js/api.js
node --check worker/index.mjs
```

The tests cover ciphertext generation, owner-key wrapping, gift decryption, signatures, the secure creator/gift browser flow and the D1 API using an in-memory SQLite database.

## Research notes on Abeto

Read-only research was performed with Handlus and Brave:

- The editor asks for a name, tree style, topper, lights, ornaments and ground.
- The public tree code is the final part of `abeto.app/a/...` and is intended to be shared.
- The access code is secret and is stored in the browser where the tree was created.
- The [access-code recovery page](https://abeto.app/codigo) says that a lost code cannot be recovered because anyone possessing it can open the gifts.

## Tech stack

- HTML5, CSS3 and vanilla JavaScript
- Inline SVG tree rendering
- Web Crypto API in the browser and Cloudflare Workers
- Cloudflare D1 with prepared statements
- Google Fonts: Cormorant Garamond and Inter

## License

See [LICENSE](LICENSE) for details.
