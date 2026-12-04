# HonorOfKing

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Estructura de datos editable

Los datos fuente están separados por dominio; los textos y nombres traducidos están separados también por idioma:

- `src/app/data/catalog-rules.json`: atributos y sus unidades, categorías/filtros, niveles de equipo y cantidad de espacios.
- `src/app/data/calculation-profiles.json`: perfiles nombrados y reglas matemáticas seleccionables.
- `src/app/data/heroes.json`: IDs, iconos y atributos base de los héroes.
- `src/app/data/arcanas.json`: efectos compartidos e IDs de categoría para las arcanas.
- `src/app/data/items/*.json`: objetos con categoría, nivel, coste, icono, efectos y receta. Los niveles predeterminados son `basic` y `advanced`; `intermediate.json` y `enchanted.json` conservan grupos históricos, cuyos objetos ahora pertenecen a `advanced`.
- `src/app/data/languages/{locale}/ui.json`: textos de interfaz y etiquetas traducibles.
- `src/app/data/languages/{locale}/heroes.json`: nombres, roles y descripciones de héroes.
- `src/app/data/languages/{locale}/arcanas.json`: nombres y descripciones de arcanas, vinculados por ID.
- `src/app/data/languages/{locale}/items/{tier}.json`: textos de objetos separados por nivel.
- Los idiomas incluidos son `es`, `en` y `zh-CN` (chino simplificado), cada uno con sus propios archivos en `src/app/data/languages/{locale}/`.

Las recetas enlazan objetos usando IDs estables, nunca nombres traducidos. El navegador reúne los documentos fuente en un espacio de trabajo para validar referencias, importar/exportar y persistir las ediciones localmente. **Exportar respaldo en idioma actual** genera un JSON autocontenido con reglas, héroes, objetos, arcanas, perfiles de cálculo, build y solo la traducción actualmente seleccionada (`locale`), sin mezclar varios idiomas. Al importar este formato, esa traducción se agrega o reemplaza y los demás idiomas locales se conservan. También se aceptan respaldos anteriores con `locales[]`; los archivos fuente del proyecto siguen separados para editarlos con facilidad.

Los datos actuales son referencias comunitarias y transcripciones de capturas, no valores oficiales garantizados. Los valores desconocidos pueden permanecer vacíos; la app no los suma.

Los iconos de objetos disponibles están guardados localmente en `public/assets/items/` (79 PNG de HoKStats y 19 WebP derivados de imágenes de Honor of Kings Wiki/Fandom). Los objetos sin imagen usan el fallback de iniciales. Para mostrar una imagen no hace falta guardar ni proporcionar una URL de origen; las imágenes siguen sujetas a los derechos y condiciones de sus fuentes.

### Portada xianxia y retrato portable

La portada está en `#/` y el constructor en `#/builder`, compatible con hosting estático mediante navegación hash. Tras el emblema, el usuario puede elegir la experiencia ligera o completa. En la completa comienza una cinemática WebGL de unos 20 segundos con dos luchadores xianxia originales modelados proceduralmente con geometría de Three.js: uno de armadura dorada y cabello claro, y otra guerrera de tonos rojos, cabello rosado y rasgos de espíritu zorro. La cámara coreografía acercamientos y órbitas alrededor de sus avances, cruces, bloqueos y choques de energía; partículas, destellos y bloom acompañan una composición musical sintetizada localmente con Web Audio. Las imágenes de Devara y Arli se usaron como referencia visual, pero no se cargan ni se muestran en la cinemática. Esta escena está separada de la escena ambiental Three.js del landing posterior al sello; sus módulos se cargan bajo demanda y no llama a servicios externos ni reutiliza escenas de Dota 2. Al terminar aparece la pantalla del sello y, al pulsarlo, la portada de entrada a la Forja. Si WebGL no está disponible, aparece un fondo ilustrado alternativo y el flujo continúa; también se puede omitir el prólogo.

Las ilustraciones de referencia originales no son recursos de renderizado de la cinemática; los personajes se construyen y animan con geometría 3D procedural, sin texturas tomadas de esas imágenes. Puedes añadir un retrato PNG, JPEG o WebP de hasta 1 MB para el landing; se conserva como ilustración 2D en primer plano, integrada con profundidad y movimiento de cámara. El retrato no se envía a ningún servicio ni se transforma con IA. **Exportar intro JSON** descarga un paquete portable (`format: "honor-of-kings-intro"`) que incluye la imagen embebida. **Import intro JSON** la restaura en otro navegador. El respaldo completo del constructor también incorpora `intro: { mode, portraitDataUrl }`, por lo que un retrato personalizado viaja con el resto de datos del espacio de trabajo; los respaldos anteriores que no tengan esa propiedad se siguen importando sin borrar la portada local.

### Usar el editor visual de objetos

En el constructor, selecciona un objeto y pulsa **Editar objeto** en el panel de impacto para abrir su ficha; también puedes entrar desde la navegación lateral a **Objetos** y seleccionar una ficha, o pulsar **Nuevo objeto**. En **Administrar secciones** puedes añadir secciones con nombre en cada idioma y definir si sus objetos admiten recetas o pueden ser componentes. Luego asigna la sección desde el campo **Tipo de objeto** en la ficha. Solo se pueden eliminar secciones personalizadas que no tengan objetos asignados. **Guardar objeto** persiste los cambios en este navegador. El botón **Exportar respaldo** incluye el catálogo editado y sus idiomas para que puedas compartirlo o importarlo en otro navegador.

- La imagen puede ser PNG, JPEG, WebP o SVG, hasta 512 KB; se incrusta en el respaldo como `data:image/...;base64,...`.
- El ID se genera del nombre en el idioma activo si lo dejas vacío; cada idioma instalado debe tener un nombre antes de guardar.
- En efectos, ingresa cantidades fijas en **Valor plano** y porcentajes como números porcentuales: `5` representa `5%` (se guarda como `0.05`).
- Las opciones de categoría y sección vienen de `catalog-rules.json`. Cada sección define `allowsRecipe` y `recipeComponent` para indicar si admite receta y si puede usarse como ingrediente; ambos valores son booleanos. Las secciones añadidas desde la interfaz se guardan en el catálogo local y en el respaldo.
- Al borrar un objeto, se solicita confirmación y sus referencias se quitan de las recetas y builds guardadas.

### Configurar arcanas

En **Arcanas** puedes crear y editar cada arcana, añadir su imagen, traducciones por idioma, categoría, fuente y efectos planos o porcentuales. En el constructor se asignan copias de una arcana con `+`/`−`; las copias cuentan para el límite de espacios del color. El resumen muestra los cambios totales aplicados al héroe y esos cambios también se tienen en cuenta al calcular las etapas de los objetos. El respaldo incluye catálogo de arcanas, idioma seleccionado, reglas de color y las selecciones de la build.

Las categorías y sus límites se configuran en `src/app/data/catalog-rules.json`; su `id` se usa en cada arcana y `color` debe ser un hexadecimal `#RRGGBB`:

```json
"arcanaCategories": [
  { "id": "red", "label": "Red", "order": 1, "slots": 10, "color": "#d84b4b" },
  { "id": "green", "label": "Green", "order": 2, "slots": 10, "color": "#48a878" },
  { "id": "blue", "label": "Blue", "order": 3, "slots": 10, "color": "#4e8bd6" }
]
```

Un registro de `src/app/data/arcanas.json` guarda datos comunes; los textos se declaran de forma independiente para cada idioma:

```json
{
  "id": "example-red-mark",
  "category": "red",
  "icon": "assets/arcanas/example-red-mark.png",
  "effects": { "physicalAttack": { "flat": 3.2 }, "movementSpeed": { "percent": 0.01 } },
  "provenance": { "status": "unverified", "note": "Verificar en el cliente" }
}
```

`src/app/data/languages/es/arcanas.json`:

```json
{ "example-red-mark": { "name": "Marca roja de ejemplo", "description": "Descripción opcional" } }
```

Los efectos usan las claves definidas en `catalog-rules.json`; los porcentajes se guardan como decimales (`1%` = `0.01`). El constructor aplica actualmente el mismo cálculo genérico de suma plana y porcentajes para objetos y arcanas. El catálogo inicial contiene 30 arcanas comunitarias de nivel 5 de [HOK Global Scrim Lab](https://hok-scrim-lab.com/arcana), contrastadas con [Honor of Kings Wiki](https://honor-of-kings.fandom.com/wiki/Arcana) y [Zilliongamer](https://zilliongamer.com/honor-of-kings/c/wiki/honor-of-king-arcana), con nombres en español, inglés y chino simplificado; cada registro está marcado `unverified` y debe contrastarse con el cliente/parche vigente. Las fuentes comunitarias no coinciden en la cantidad de arcanas (por ejemplo, HoKStats lista 27), por lo que este conjunto es una base editable, no una lista oficial. Para iconos fuente, guarda archivos en `public/assets/arcanas/` y usa rutas como `assets/arcanas/example-red-mark.png`; los registros iniciales usan iniciales como marcador y el editor permite importar/subir iconos.

### Perfiles de cálculo

En el menú **Fórmulas** puedes ver y editar las estrategias. El selector **Comportamiento del cálculo** del constructor elige qué perfil aplica a los objetos y arcanas seleccionadas. La pantalla permite guardar múltiples perfiles con nombre, crear una hipótesis nueva copiando la actual, ajustar reglas por atributo, activar una estrategia, borrar perfiles no deseados y exportar solo los perfiles.

Para cada atributo se configuran `percentBasis` (`base` o `base-plus-flat`), `percentAggregation` (`additive` o `multiplicative`), `rounding` (`none`, `nearest`, `floor` o `ceil`) y límites opcionales `minimum`/`maximum`. La vista previa muestra la expresión equivalente. Por ejemplo, `base-plus-flat` con acumulación aditiva equivale a `(base + bonos planos) × (1 + suma de porcentajes)`; `base` calcula `base × factor porcentual + bonos planos`. Los bonos planos se suman en todos los perfiles.

El perfil inicial `current-estimate` conserva el comportamiento previo y está rotulado **sin verificar**; no significa que se haya confirmado la fórmula del juego. Las fórmulas reales aún no están establecidas: anota las pruebas observadas y crea perfiles alternativos para comparar hipótesis, en vez de tratar el resultado por defecto como una verdad oficial. El motor solo admite estas opciones matemáticas enumeradas; JSON no ejecuta expresiones arbitrarias ni código.

**Guardar perfil** persiste los cambios en el navegador; el respaldo completo también los contiene. **Exportar perfiles** descarga un documento independiente en el formato `{ "activeProfileId": "...", "profiles": [...] }`. Puedes importarlo con **Import JSON**; sustituye la lista de perfiles sin reemplazar héroes, objetos, arcanas o el resto del catálogo. `src/app/data/calculation-profiles.json` define los perfiles iniciales que se incluyen en el proyecto; las ediciones hechas desde la app se guardan en los datos locales del navegador. Los resultados siguen siendo estimaciones hasta que se contrasten con pruebas en el juego.

### Añadir un objeto

Añádelo al archivo correspondiente al nivel, por ejemplo `src/app/data/items/basic.json`, o a `catalog.items` en un respaldo exportado:

```json
{
  "id": "example-boots",
  "category": "movement",
  "tier": "basic",
  "cost": 300,
  "icon": "assets/items/example-boots.webp",
  "effects": {
    "movementSpeed": { "flat": 30 },
    "attackSpeed": { "percent": 0.05 }
  },
  "recipe": []
}
```

- `id`: identificador único estable en todos los JSON. No lo traduzcas ni lo cambies cuando edites nombres.
- `category`: ID definido en `catalog-rules.json`; sus etiquetas/filtros se pueden ampliar allí.
- `tier`: ID de sección definido en `catalog-rules.json`. Cada sección tiene `allowsRecipe` y `recipeComponent` para controlar las recetas sin depender del nombre.
- `cost`: precio numérico en oro.
- `icon`: ruta del icono (preferida para los datos del proyecto), URL HTTPS o imagen PNG/JPEG/WebP/SVG codificada como `data:image/...;base64,...`.
- `effects`: atributo con `flat` para cantidades fijas o `percent` como decimal (`5%` = `0.05`). Si no se conoce, usa `{}`; no inventes datos.
- `recipe`: arreglo de IDs de los componentes, por ejemplo `["ironbrand", "bloodsoul"]`; no uses nombres, así cada idioma puede ordenarlos sin romper las recetas.
- Los metadatos de procedencia de catálogos anteriores son opcionales y no se muestran en la ficha del objeto. Para añadir una imagen basta con indicar su ruta en `icon`.

Los componentes pueden tener sus propias recetas, así que las relaciones forman un árbol de IDs. No crees ciclos ni referencias a objetos inexistentes. Para un icono local, copia el archivo a `public/assets/items/` y escribe su ruta, por ejemplo `assets/items/example-boots.webp`; no hace falta añadir un enlace de origen. Para que el icono viaje dentro del respaldo, usa un `data:image/...;base64,...` en `icon` o comparte también el archivo.

### Añadir o corregir una traducción

Cada idioma tiene un archivo de metadatos y archivos JSON separados. Usa el ID estable como clave en los documentos de héroes y objetos; las etiquetas de categoría y atributo se traducen en `ui.json`:

`languages/pt-BR/locale.json`:

```json
{ "schemaVersion": 1, "locale": "pt-BR", "languageName": "Português", "direction": "ltr" }
```

`languages/pt-BR/ui.json`:

```json
{ "Equipment": "Equipamento", "Physical": "Físico" }
```

`languages/pt-BR/heroes.json`:

```json
{ "devara": { "name": "Devara", "role": "Lutador" } }
```

`languages/pt-BR/items/basic.json`:

```json
{ "example-boots": { "name": "Botas de ejemplo", "description": "Descripción", "bonuses": "+30 Velocidad de movimiento", "passives": [] } }
```

Desde el botón `+` junto al selector puedes descargar e importar un paquete completo de idioma. En los archivos fuente, cada lengua se organiza bajo `languages/{locale}/` con `locale.json`, `ui.json`, `heroes.json`, `arcanas.json` y `items/{tier}.json`. La locale china inicial traduce las etiquetas principales y los nombres del catálogo; los textos todavía no traducidos usan inglés como fallback. Los nombres chinos son una primera versión editable, no una localización oficial verificada. Al importar un respaldo anterior que no incluya un idioma integrado, se conserva su contenido y se añade el idioma predeterminado que falte. Para compartir traducciones y catálogo juntos, exporta el respaldo completo.

### Héroes y respaldos

Cada héroe vive en `heroes.json` con `id`, `baseStats` y un `icon` opcional; sus nombres y roles van en el documento de héroes de cada idioma. Puedes editar en `catalog-rules.json` las definiciones, categorías, niveles y espacios sin cambiar el código de presentación. El motor calcula los modificadores genéricos `flat` y `percent`; añadir un tipo nuevo de operación matemática sí requeriría programar esa operación. El navegador valida IDs y referencias de recetas y migra los catálogos guardados de versiones anteriores.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
