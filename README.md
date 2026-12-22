# Instrumentos de la fiesta

App web instalable con quince instrumentos en 3D para tocar en la fiesta: novenas, cumpleaños
y parrandas. El repositorio conserva su primer nombre, `novena-instrumentos`.

Instrumentos:
maracas, pandereta, tamborcito, guacharaca, caja vallenata, congas, flautica, quena,
trompeta, cascabeles, campanas, triángulo, cencerro, claves y tambora.

Se abre desde un enlace en cualquier celular (iPhone o Android), se puede agregar a la
pantalla de inicio y funciona sin conexión después de la primera visita.

## Cómo se toca

| Gesto | Instrumentos |
|---|---|
| Sacudir el celular | Maracas, pandereta, cascabeles, campanas |
| Golpear al aire con el celular | Tamborcito, caja, congas, tambora, cencerro |
| Tocar (varios dedos) | Todos los anteriores, triángulo y claves |
| Arrastrar el dedo | Guacharaca |
| Tapar un hueco | Flautica (do mayor, de do5 a do6) y quena (la, do, re, mi, sol, la) |
| Mantener una tecla | Trompeta (do mayor, de do4 a do5) |

En los tambores el centro y el borde suenan distinto. En el triángulo, sostener el
agarre rojo apaga el sonido; el punto de la varilla donde se golpea no cambia el sonido.

La flautica ocupa toda la pantalla, parada o acostada, y se agarra como una flauta: ocho
huecos en línea, una nota por hueco, y cuenta todo el ancho de la franja de cada hueco. Es
de una sola voz: suena el último hueco tapado y al soltarlo vuelve al anterior que siga
tapado. Deslizar el dedo al hueco vecino liga las notas. El botón «Instrumentos» abre el
carrusel. La quena y la trompeta se tocan igual. La quena tiene seis huecos con la escala
de cinco notas de la música andina. La trompeta tiene ocho teclas, una por nota, y sus tres
pistones se mueven con la digitación real de cada nota.

Las tres campanas están afinadas en mi, sol y do. El cencerro suena abierto cerca de la
boca y seco junto al asa. En los tambores y el cencerro, un golpe al aire suena en la frenada.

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
8. La flautica muestra sus ocho huecos dentro de la pantalla, parada y acostada, con al
   menos 80 px entre huecos en 375 × 812 y en 812 × 375. Cada hueco da su nota, varios dedos
   a la vez no producen acordes y un toque cancelado por el sistema no deja nada sonando.
9. Si el celular no dio el permiso de movimiento al entrar, las maracas, la pandereta y los
   cascabeles ofrecen un botón para volver a pedirlo.
10. La portada muestra el sello de la versión publicada.
11. En tamborcito, caja, congas, tambora y cencerro, un golpe al aire con el celular da un
    solo sonido, en la frenada. No suenan el arranque, el regreso de la mano, el celular
    quieto ni el sacudón de un toque en la pantalla. Golpeando hacia abajo, levantar la
    mano nunca suena, por fuerte que se levante, en iPhone y en Android. En las congas la
    ida suena la conga y la vuelta la tumba. Un golpe suave después de uno
    fuerte también suena. Si el dedo toca otra parte del instrumento justo después del
    sacudón, suena lo que tocó el dedo. Si el celular negó el permiso de movimiento, estos
    instrumentos ofrecen el mismo botón del criterio 9.
12. La quena da sus seis notas y la trompeta sus ocho, cada una afinada, con al menos 70 px
    entre notas en 375 × 812 y en 812 × 375. Se comportan como la flautica (criterio 8) y
    ni el instrumento ni sus notas quedan debajo del botón de volver.
13. Cada una de las tres campanas se alcanza con el dedo y las tres suenan al sacudir. El
    cencerro da su sonido abierto y su sonido seco.
14. La salida no pasa de 0 dBTP, ni con varios instrumentos sonando a la vez.

Estado de cada criterio: ver `CHANGELOG.md`.

## Estructura

- `src/main.js`: arranque, carrusel, toques y sensor de movimiento.
- `src/stage.js`: escena, luces, sombras, encuadre y miniaturas.
- `src/audio.js`: carga y reproducción de grabaciones, niveles por grupo y salida con tope.
- `src/socials.js`: redes del autor.
- `src/gestures.js`: sacudida, golpe al aire, raspado, dedos de la flauta y resortes (lógica pura, con pruebas).
- `src/materials.js`, `src/parts.js`: maderas, cueros, metales y piezas comunes.
- `src/instruments/`: los quince instrumentos. `wind.js` tiene lo que comparten flautica, quena y trompeta.
- `scripts/sounds.mjs`: descarga y preparación de sonidos.

Los sonidos vienen de VSCO-2 Community Edition y de VCSL, las dos en CC0. Ver `CREDITS.md`.
