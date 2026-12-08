# Interactive timeline for the channel

Static site: `index.html`, `style.css`, `app.js`, `map.js`. The master list is **`events.json`**; the page reads `data.json` / `data.es.json`, generated from it.

## Cómo agregar o actualizar un video

Editá `events.json` y **después regenerá los datos de la web** (si no, la web sigue mostrando lo anterior):

```powershell
node tools/build-data.mjs
```

No edites `data.json` ni `data.es.json` a mano. La idea clave, las etiquetas y las fechas de fin van en `extras.json`. Los filtros por tema se calculan en `tools/categories.mjs` a partir de las etiquetas en inglés (las playlists `jud`, `fil` y `per` se toman tal cual; `rom` se reparte en temas). La región y el país de cada hecho se calcula sola desde el lugar en el mapa; para corregirla o poner más de una, está la lista `OVERRIDES` en `tools/regions.mjs`. El botón "Leer más" sale de `links.json` (id del hecho → artículo de Britannica, p. ej. `topic/Olmec`); si un hecho no está, no muestra link. Cada evento de `events.json` tiene:

| Campo | Qué es |
|---|---|
| `id` | Nombre corto sin espacios. Es el link: `...#bar-kokhba` |
| `year` | Año (negativo = a. C.) |
| `approx` | `true` si la fecha es aproximada ("c.") |
| `playlist` | `jud`, `fil`, `per` o `rom` (se definen arriba en `playlists`) |
| `status` | `published`, `scheduled`, `idea` o `context` |
| `title` | `{ "en": "...", "es": "..." }` |
| `videoTitle` | Título del video en YouTube |
| `youtube` | Link del video (la miniatura sale sola) |
| `publishDate` | `"2026-12-10"`. En un programado se muestra como "Coming soon" |
| `description` | `{ "en": "...", "es": "..." }` |
| `place` | Lugar del hecho para el mapa mundi. Es un id de la lista `places` (arriba en el archivo), con nombre EN/ES y `lat`/`lon`. Si el lugar no existe, agregalo ahí |
| `kind`, `episode` | Solo serie judía: `episode` (con número en `episode`) o `special` (sin número) |
| `folder` | Carpeta de producción dentro de `canal-youtube-3` (las nuevas: `produccion/<id>`). Se muestra solo con `?admin` |
| `connections` | Lista de `id` relacionados. Los links van en ambos sentidos |

- La línea de tiempo es horizontal (en celulares angostos, lista vertical). Hay pestañas **Timeline / World map**. El mapa (Leaflet + OpenStreetMap, se carga solo al abrirlo) agrupa los hechos por lugar; también se abre con `?view=map`.
- `idea` **no se ve** en la web pública. Para verlas, agregá `?admin` a la URL: `.../index.html?admin`.
  Ojo: es un modo para planificar, no una clave. `events.json` es público y cualquiera que lo abra puede leer las ideas.
- Idioma: botón EN/ES arriba a la derecha. También `?lang=es`.
- Si el JSON queda con una coma de más, la web no carga. Revisalo en https://jsonlint.com antes de subirlo.

## Probarlo en tu compu

No abras `index.html` con doble clic: el navegador bloquea la lectura de `events.json`. Desde esta carpeta:

```powershell
python -m http.server 8850
```

y abrí http://localhost:8850/ (con ?admin para ver las ideas).

## Publicar gratis con GitHub Pages (paso a paso)

1. **Cuenta.** Entrá a https://github.com/signup y creá una cuenta gratis (si ya tenés, salteá esto). Elegí un nombre de usuario con cuidado: va a formar parte del link de la web.
2. **Repositorio nuevo.** Con la sesión iniciada, tocá el **+** arriba a la derecha → **New repository**.
   - *Repository name*: por ejemplo `timeline`.
   - Marcá **Public** (para Pages gratis tiene que ser público).
   - **No** marques "Add a README", ni .gitignore, ni licencia.
   - Tocá **Create repository**.
3. **Subir los archivos.** En la página que aparece, copiá la dirección que termina en `.git` (algo como `https://github.com/TU-USUARIO/timeline.git`). Después, en PowerShell, desde esta carpeta:

   ```powershell
   git remote add origin https://github.com/TU-USUARIO/timeline.git
   ```

   ```powershell
   git branch -M main
   ```

   ```powershell
   git push -u origin main
   ```

   La primera vez se abre una ventana del navegador para iniciar sesión en GitHub. Aceptá.
4. **Activar Pages.** En el repositorio: **Settings** (pestaña de arriba) → **Pages** (menú de la izquierda).
   - *Source*: **Deploy from a branch**.
   - *Branch*: **main**, carpeta **/ (root)** → **Save**.
5. **Esperar 1–2 minutos** y refrescar esa misma página de Pages. Arriba aparece: *"Your site is live at https://TU-USUARIO.github.io/timeline/"*.
6. **Linkear desde cada video.** En la descripción de cada video, poné el link con el `id` de ese hecho. Por ejemplo:
   `https://TU-USUARIO.github.io/timeline/#bar-kokhba`

### Para actualizar después

Editás `events.json`, guardás, corrés `node tools/build-data.mjs`, y en PowerShell desde esta carpeta:

```powershell
git add -A
```

```powershell
git commit -m "Add new video"
```

```powershell
git push
```

En 1–2 minutos la web ya muestra el cambio.

## Imagen de intro para los videos (1920×1080)

```powershell
node tools/make-intro.mjs bar-kokhba
```

Crea `intros/bar-kokhba.png`: la línea del tiempo con ese hecho marcado, en piedra oscura y letras doradas. Agregá `--lang es` para la versión en español. Para ver los ids disponibles, ejecutalo sin id. Necesita Node y tener Edge o Chrome instalado; no instala nada más.
La imagen solo muestra hechos públicos (nunca ideas). Por eso, mientras haya pocos videos, las filas se ven vacías; se llena sola al crecer `events.json`.

## Imperios y migraciones en el mapa

Están en `layers.json` (separado de `events.json`):
- `shapes`: contornos simplificados `[lat, lon]` de regiones (Arabia, Egipto, Iberia…).
- `empires`: cada imperio tiene `stages` (año, texto EN/ES, qué `shapes` suma) y `until` (año en que esa parte se pierde). Así el mapa se "pinta" a medida que avanza el tiempo.
- `migrations`: rutas `[lat, lon]` con `start` y `end`; la línea crece entre esos años.
Son aproximaciones, no fronteras exactas. En el mapa: botones Imperios/Migraciones, hitos ◀ ▶ y Play.

## Buscador

La caja de arriba filtra por título, descripción, lugar, playlist o año; ignora tildes y mayúsculas. Atajo: tecla `/`.

## Quién edita qué (acordado el 7/12/2026)

- `events.json` es la **lista maestra** de episodios del canal; reemplaza al plan en `.md`.
- La sesión "Tercer canal YouTube" actualiza solo los campos de producción de cada hecho: `status`, `videoTitle`, `publishDate`, `youtube`, `folder`.
- La sesión de la web se ocupa del código, `layers.json` y `tools/`.
- Nunca editar `events.json` las dos a la vez: avisar antes y subir los cambios (`git push`) al terminar.
