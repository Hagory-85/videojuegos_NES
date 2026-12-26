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

## Versiones españolas

Van como edición propia, con su código (`NES-SM-ESP`): 218 oficiales de NES y 211 de Game Boy y Game Boy Color. Para verlas solas: filtro
*Región → España*, que sale la primera. En el buscador también vale escribir `ESP`. Al agrupar, cada juego enseña la española si la hay (se cambia en *Vista*).

- **Carátula:** casi ninguna caja española está escaneada en la colección pública. Se enseña la de la edición más parecida
  (la europea, casi siempre) y se avisa debajo. Si pones tu foto, se usa la tuya, también al imprimir.
- **Lista de NES:** cruce de dos directorios de coleccionistas (nesdir y The Legend of NES). La mayoría está en los dos; unos 60 juegos, solo en
  uno. El año español se pone cuando el primero lo da.
- **Lista de Game Boy:** Game Boy Database, una sola fuente y sin años. Si un juego tuvo varias tiradas (ESP, ESP-1, ESP-2, NESP, NEAI), van juntas en el código.
- **Game Boy Color:** solo las 11 con cartucho español propio. No hay una lista fiable del resto.

## Imprimir carátulas

En la ficha de un juego, *Imprimir carátula*; o *⋯ → Imprimir carátulas* para varias. Crea un PDF A4: pulsa *Imprimir o guardar* y
elige *Imprimir*, a tamaño real (100 %). Hasta 150 carátulas cada vez.

## Actualizarla

Guarda antes tu colección en un archivo, por si acaso. Sube todos los archivos nuevos encima de los antiguos (*Add file →
Upload files*). Tus marcas no se borran. Si cambias tú algún archivo, cambia también el número de `VERSION` en `sw.js`. La app se actualiza a la segunda vez que la abras.
