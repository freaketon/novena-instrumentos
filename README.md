# Novena · Instrumentos

App web instalable con once instrumentos en 3D para cantar la novena de aguinaldos:
maracas, pandereta, tamborcito, guacharaca, caja vallenata, congas, flautica,
cascabeles, triángulo, claves y tambora.

Se abre desde un enlace en cualquier celular (iPhone o Android), se puede agregar a la
pantalla de inicio y funciona sin conexión después de la primera visita.

## Cómo se toca

| Gesto | Instrumentos |
|---|---|
| Sacudir el celular | Maracas, pandereta, cascabeles |
| Tocar (varios dedos) | Tamborcito, caja, congas, tambora, triángulo, claves |
| Arrastrar el dedo | Guacharaca |
| Mantener una nota | Flautica (do mayor, de do5 a do6) |

En los tambores el centro y el borde suenan distinto. En el triángulo, sostener el
agarre rojo apaga el sonido.

## Desarrollo

```
npm install
npm run dev      # http://127.0.0.1:5183
npm test         # pruebas de gestos y de inventario de sonidos
npm run build    # sale en dist/, con rutas relativas (sirve bajo una subcarpeta)
npm run sounds   # vuelve a descargar y preparar las grabaciones
```

Tecnología: Vite, Three.js y Web Audio. Sin servidor ni cuentas.

## Especificación y criterios de aceptación

1. Abre en Safari de iPhone y Chrome de Android sin instalar nada.
2. Todo sonido es una grabación real, con varias tomas por golpe para que no se repita.
3. El golpe suena en el mismo toque: el audio se dispara en `pointerdown`.
4. Sacudir da un golpe por cada ida y cada vuelta; el celular quieto no suena.
5. La guacharaca suena mientras el dedo se mueve y calla cuando se detiene.
6. El instrumento cabe entero entre el título y el carrusel en una pantalla de 375 × 812,
   y también con el celular acostado (812 × 375).
7. Funciona sin conexión después de la primera carga completa (en iPhone, la primera
   carga de la app ya instalada: no comparte el caché de Safari).

Estado de cada criterio: ver `CHANGELOG.md`.

## Estructura

- `src/main.js`: arranque, carrusel, toques y sensor de movimiento.
- `src/stage.js`: escena, luces, sombras, encuadre y miniaturas.
- `src/audio.js`: carga y reproducción de grabaciones.
- `src/gestures.js`: sacudida, raspado y resortes (lógica pura, con pruebas).
- `src/materials.js`, `src/parts.js`: maderas, cueros, metales y piezas comunes.
- `src/instruments/`: los once instrumentos.
- `scripts/sounds.mjs`: descarga y preparación de sonidos.

Los sonidos vienen de VSCO-2 Community Edition (CC0). Ver `CREDITS.md`.
