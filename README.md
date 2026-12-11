# ¿La quesadilla lleva queso? · Guerra en vivo

El debate eterno de la CDMX como jalón de cuerda en tiempo real. Hecho en el Supabase Builder Day CDMX (10-dic-2026).

- En línea: https://victorgalloo.github.io/lleva-queso/
- Supabase Database: tabla `equipos` con RLS (solo lectura para `anon`) y función `jalar(p_lado, p_n)` `security definer` (limita a 1..30).
- Supabase Realtime: cambios de la tabla (marcador), Presence (personas jalando) y Broadcast (emojis que flotan).
- Sitio estático sin build: `index.html`, `app.js`, `styles.css`, supabase-js por esm.sh.
- `supabase/schema.sql` es el esquema; `setup.sh` crea el proyecto, aplica el SQL y escribe `config.js` con la URL y la llave pública.
- Sin `config.js` lleno, la app corre en modo local (pestañas del mismo navegador).
