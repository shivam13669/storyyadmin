# Authentication security configuration

The backend now issues signed bearer sessions after password or Google login.

## Required environment variable

Set `AUTH_TOKEN_SECRET` in the backend runtime (Render/Vercel/server environment):

- Use a cryptographically random value with at least 32 characters.
- Keep it server-side only; never prefix it with `VITE_`.
- Do not commit the value to Git.
- Existing sessions are invalidated when this secret changes.

Generate a value locally with:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Sessions expire after 12 hours. Admin endpoints verify the signed token and then read the user's current database role, so changing `role` from `user` to `admin` (or back) in Supabase takes effect on the next admin request.

Normal signup does not create admins. To grant admin access, create a regular account and manually update that user's `role` to `admin` in the database.

## Production CORS configuration

Set `FRONTEND_URL` to the exact deployed frontend origin, including the scheme
(for example, `https://your-frontend.example`). If the frontend is served from
more than one origin, set `CORS_ORIGINS` to a comma-separated list of exact
origins. Do not include URL paths or trailing slashes. Localhost origins are
allowed automatically only outside production.

Without these production variables, cross-origin browser requests are denied.
CORS is an additional browser policy, not a substitute for bearer-token
authentication.
