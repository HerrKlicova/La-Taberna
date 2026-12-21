# La Taberna

Rol en solitario en español con un director de juego (DJ) de IA. El DJ narra con Claude y las tiradas las hace el código,
con un sistema d20 propio (las campañas antiguas siguen con un Ironsworn reducido). Cada turno muestra los tokens usados y lo que ha costado.

## Arrancarlo en local

Necesitas Node 22 o más reciente.

```bash
npm install
cp .env.example .env      # rellena ANTHROPIC_API_KEY si quieres usar Claude de verdad
npm run dev
```

Abre http://localhost:5173.

- Sin `ANTHROPIC_API_KEY`, o con `DJ_SIMULADO=1`, se usa un DJ simulado que no gasta nada: sirve para probar la web.
- La base de datos local es el archivo `local.db` (`DATABASE_URL=file:local.db`).
- Si defines `APP_PASSWORD`, la web pide esa contraseña.

Otros comandos: `npm test` (tests), `npm run typecheck`, `npm run build` y `npm start` (versión de producción en el puerto 3000).

## Despliegue (Railway + Turso)

Railway compila y arranca la app con `railway.json`. Variables necesarias en Railway:

| Variable | Valor |
|---|---|
| `ANTHROPIC_API_KEY` | Tu clave de Anthropic |
| `DATABASE_URL` | URL `libsql://…` de la base de datos de Turso |
| `DATABASE_AUTH_TOKEN` | Token de Turso |
| `APP_PASSWORD` | Contraseña para entrar en la web |
| `SESSION_SECRET` | Texto aleatorio largo (32 caracteres o más) |
| `NODE_ENV` | `production` |
| `LIMITE_MENSUAL_USD` | Opcional. Gasto máximo al mes; 0 = sin límite |

## Documentación

- `docs/research/`: investigación (Fase 0).
- `docs/design.md`: diseño técnico (Fase 1).
- `docs/decisiones.md`: decisiones tomadas sin preguntar.
- `CREDITS.md`: licencias y atribuciones.
