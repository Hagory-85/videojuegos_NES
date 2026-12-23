# Catálogo NES para iPad y iPhone

App web instalable. Usa el mismo archivo de colección (`coleccion.db`) que el programa del ordenador.

## Publicarla en GitHub (una vez)

1. En github.com crea un repositorio nuevo y **público**, por ejemplo `catalogo-nes`.
2. *Add file → Upload files*: sube **todos los archivos de esta carpeta** (sueltos, no la carpeta ni el zip) y pulsa *Commit changes*.
3. *Settings → Pages*: en *Branch* elige `main` y `/ (root)` y pulsa *Save*.
4. En uno o dos minutos la dirección será `https://TU-USUARIO.github.io/catalogo-nes/`.

El repositorio solo contiene la app y el catálogo. Tu colección no se sube: se queda en cada dispositivo.

## Instalarla

Abre la dirección en **Safari**, pulsa *Compartir → Añadir a pantalla de inicio* y ábrela siempre desde ese icono.
Las marcas que hagas en Safari y las del icono se guardan por separado.

## Pasar la colección entre el ordenador y el iPad o iPhone

- **Del ordenador al iPad:** en el programa, *Copia de seguridad* y guárdala en iCloud Drive. En la app, *⋯ → Cargar una colección*.
- **Del iPad al ordenador:** en la app, *Guardar cambios* → *Guardar en Archivos* → iCloud Drive. En el programa, *Archivo → Restaurar una copia*.

No se mezclan: lo que cargas **sustituye** a lo que había. Guarda en un sitio antes de seguir en el otro.
Las fotos propias no viajan en ese archivo. Los precios sí.

La lista de precios de PriceCharting (CSV) se importa en el programa del ordenador; al pasar la colección, los precios llegan
al iPad. A mano se pueden poner en cualquiera de los dos.

## Actualizarla

Guarda antes tu colección en un archivo, por si acaso. Sube todos los archivos nuevos encima de los antiguos (*Add file →
Upload files*). Tus marcas no se borran. Si cambias tú algún archivo, cambia también el número de `VERSION` en `sw.js`. La app se actualiza a la segunda vez que la abras.
