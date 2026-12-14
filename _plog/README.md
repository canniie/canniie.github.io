# Plog on Supabase

The `plog` function serves the existing GitHub Pages album from a dedicated Supabase project. It handles both albums, loads full-size images only on demand, and returns a viewer's own comments and hearts using the same browser identifier as the original service.

## Deployment

1. Select a dedicated Free project. Apply the migration under `supabase/migrations`. The tables live in the private `plog` schema. The browser receives neither database credentials nor storage credentials.
2. Provision the owner and guest rows in `plog.verifiers` using the existing server digests through the administration connection. Keep them out of this repository. For a password change the browser first produces a lowercase 32-byte key with PBKDF2-SHA256, 600000 iterations, and salt `canniie.github.io/plog/v1/` followed by the role. Store only the SHA-256 hex digest of the hexadecimal key string.
3. Deploy the function in `supabase/functions/plog` with the supplied configuration. The function checks the site origin on POSTs and enforces role passwords for comments, removals and uploads. Anonymous visitors can read public posts and set their own hearts. The private media bucket is created on the first authorized upload.
4. Import existing hearts with the same post IDs and visitor digests. Copy any previously uploaded media and its metadata before importing dependent comments or hearts. Preserve comment IDs and update the sequence if comments exist.
5. Verify `/functions/v1/plog/v1/health` and the album on the intended mobile network. Point the production URL in `js/plog.js` at the verified function base ending in `/functions/v1/plog/v1/`. Increment the script version in `index.html`. Keep the GitHub origin and browser storage keys unchanged so queued likes sync after the switch.

The upload cap is 20 MiB per post. The owner stack reserves up to 600 MiB and the guest stack up to 250 MiB, including thumbnails. The files bundled with the homepage stay on GitHub Pages.

## Upload recovery

The browser keeps a random 32-byte ticket for the currently selected file and album. The server derives a stable post ID and claims it transactionally before writing any objects. A retry returns the existing post. A text POST to `/v1/receipt` with the ticket and album checks for completion without resending the file. It returns only public post fields. Older clients can still omit the ticket. Deploy the backend before enabling retries in the browser.

## Local tests

Use Node 24, run `npm install --ignore-scripts` in this folder and run `npm test`. The tests use an in-memory PostgreSQL database, fake credentials and a storage fixture. They send no network requests.
