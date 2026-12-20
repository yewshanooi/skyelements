<p align="center">
	<a href="https://skyelements.vercel.app/">
		<img src="public/logo/skyelements-green-1.png" height="100" width="100">
		<h1 align="center">SkyElements</h1>
		<p align="center">Home of everything elements</p>
	</a>
</p>

## Development

Use Node.js ^26.15.1 and Bun. Install with `bun install --frozen-lockfile`, configure
`.env.local` using `.env.example`, then run `bun run dev`.

Run `bun run test`, `bun run lint`, `bunx tsc --noEmit` and `bun run build` before shipping.
Use `bun run start` to check the production build locally.

## Code map

| Path | Responsibility |
| --- | --- |
| `app/` | Next.js routes and route-specific clients, including Notes and Skye |
| `components/` | Shared shell, auth, settings and the Notes/Skye sidebar |
| `components/editor/` | Lexical editor entry point, node registration, plugins and theme |
| `components/ui/` | Shared UI primitives |
| `hooks/` | Hooks used across features |
| `lib/` | AI models and actions, authentication, profiles, Supabase clients and utilities |
| `sales/` | Sales views, hooks, filters, modals, services and types |
| `public/` | Static assets and downloads |
| `supabase/migrations/` | Ordered database history |

See [the refactor tracker](REFACTOR.md) for verification results and remaining work.
