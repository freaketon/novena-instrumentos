# Cambios

## 2026-12-21: más volumen y tambores que suenan al mover el celular

Pedido del dueño tras probar en el celular: los instrumentos suenan muy bajito, y que los
tambores también suenen al mover el celular.

Qué cambió:

- **Volumen.** Una página no puede subir el volumen del celular, así que la app usa todo el
  margen de su propia salida. La cadena final pasó de un compresor a un corte de graves en
  70 Hz y un recorte suave con tope fijo. Los tambores entran más fuertes al tope
  (`TRIM` en `src/audio.js`), porque su sonido es grave y el parlante de un celular casi no
  lo reproduce; al apretarlos salen armónicos que sí se oyen.
- **Tambores al aire.** Tamborcito, caja, congas y tambora suenan con un golpe al aire del
  celular. Tienen su propio detector (`StrokeDetector` en `src/gestures.js`): un golpe es un
  arranque y una frenada seca, y el tambor suena solo en la frenada, que es donde la mano
  siente el golpe. En las congas la ida suena la conga y la vuelta la tumba. El sacudón de
  un toque en la pantalla no cuenta como otro golpe, llegue antes o después del toque. Si el celular negó el permiso de movimiento, el botón «Activar sacudida»
  aparece también en los tambores.

Medición, grabando la salida real de la app en Edge antes y después (sonoridad momentánea
máxima, en LUFS; «celular» es la misma medida sin lo que hay bajo 350 Hz):

| Instrumento | Antes | Ahora | Celular antes | Celular ahora |
|---|---|---|---|---|
| Congas | -13.3 | -6.2 | -30.2 | -20.2 |
| Tambora | -10.4 | -4.3 | -23.6 | -16.0 |
| Caja | -9.9 | -3.5 | -23.0 | -15.2 |
| Tamborcito | -15.2 | -6.9 | -22.3 | -14.1 |
| Pandereta | -10.7 | -5.2 | -10.7 | -5.2 |
| Maracas | -19.0 | -13.3 | -19.0 | -13.3 |
| Flautica | -15.1 | -8.5 | -15.6 | -9.0 |

En todos sube entre 5 y 8 dB, y los tambores entre 8 y 10 dB en la banda del celular. El
pico verdadero no pasa de 0 dBTP ni en un redoble denso de tambora, congas y pandereta. El
retardo de la cadena final bajó de 6 ms a 2,7 ms. Una comparación con el oído automático
(earshot) reconoce congas, tambora y flauta como el mismo sonido, más fuerte.

Validación: 29 pruebas automáticas, con trazas de golpes al aire (suave, fuerte, cuatro
seguidos, ida y vuelta, sacudón de un toque). En el navegador, con movimiento simulado: cada tambor da un
sonido por golpe, las congas alternan, el toque seguido de su sacudón suena una vez, las
maracas siguen igual y la flauta no responde al movimiento. Las demás pruebas dan lo mismo
que antes.

Sin comprobar: nadie ha escuchado el resultado. Qué tan fuerte suena de verdad, si el
recorte se nota como distorsión y si el golpe al aire se siente natural solo se sabe en un
celular real. El umbral del golpe se eligió sin sensor real y puede necesitar ajuste.

Revisión independiente (otro modelo, solo lectura): cuatro hallazgos, todos corregidos.
Con un golpe fuerte el tambor sonaba en el arranque, unos 100 ms antes de la frenada; el
detector se rehízo para que suene solo en la frenada. El sacudón de un toque podía llegar
antes que el toque y sonar doble. El corte de graves tenía un resalte de 1,7 dB cerca de
80 Hz por la unidad del parámetro Q. Una prueba de fuerza no medía la fuerza.

Publicación: sin publicar. Está en la rama `volumen-y-golpe`.

## 2026-12-19: enlaces a las redes del autor

Pedido del dueño: enlaces a sus redes para que la gente lo siga.

Qué cambió:

- **Portada.** Bajo el botón «Tocar» y la línea de estado hay una fila «Sígueme» con un
  círculo por red.
- **Carrusel.** Al final hay un botón «Sígueme» que abre una hoja con las mismas redes y el
  nombre de cada cuenta. No hay enlaces sobre el escenario, donde cada toque es un golpe.
- **Enlaces.** Abren en otra pestaña para no cortar el sonido. La lista vive en
  `src/socials.js`; los trazos de los íconos son de Simple Icons (CC0).
- Hasta ahora el código público no llevaba el nombre del autor. Con este cambio sí lleva
  sus cuentas, por pedido suyo.

Validación, sobre la copia construida y en Edge con tamaño de celular: 20 pruebas
automáticas, la portada cabe en 320×568 y en 568×320, la hoja abre y cierra, y las pruebas
de la flauta, de los otros diez instrumentos y de apertura sin conexión dan lo mismo que
antes. También se probó la actualización de un celular que ya tenía guardada una versión
anterior: desde la primera versión y desde la actual, con conexión normal y con conexión
lenta.

Limitación conocida, que viene de la primera versión y no de este cambio: un celular que
tenga guardada la primera versión del 19 de diciembre, reciba la actualización con conexión
muy lenta y quede sin conexión enseguida abre en blanco. Se corrige solo al abrir una vez
con conexión. Desde la versión actual ya no ocurre.

Revisión independiente (otro modelo, solo lectura): sin defectos que bloqueen. Corregido a
partir de ella: la portada y la hoja se pueden desplazar si la pantalla acostada es muy
baja, en vez de cortarse; con la hoja abierta el teclado ya no cambia de instrumento y
Escape la cierra; en la flauta el carrusel no queda abierto detrás de la hoja; y el
carrusel no responde al teclado mientras la portada lo tapa.

Sin comprobar: los enlaces en un celular real, en especial desde la app instalada.

Publicación: el dueño confirmó Instagram, TikTok y YouTube de @arangoraw. Subido el
2026-12-19 al mismo enlace, https://freaketon.github.io/novena-instrumentos/.

## 2026-12-19: flauta para tocar con los dedos y nuevo diseño

Pedido del dueño tras abrir el enlace: tocar la flauta agarrando el celular como una flauta,
menos verde y más oscuro, otra tipografía, un aire místico, y que no sea solo de la novena
sino «mis instrumentos de la fiesta».

Qué cambió:

- **Flautica.** Ya no tiene botones de nota. La flauta 3D llena la pantalla a lo largo,
  parada o acostada, con ocho huecos en línea y el nombre de la nota junto a cada uno. Un
  dedo en cualquier punto de la franja de un hueco lo tapa. Es de una sola voz. Mientras se
  toca, el título y el carrusel se guardan detrás del botón «Instrumentos», para que un dedo
  del agarre no cambie de instrumento. Se descartó la digitación real por combinaciones:
  habría que aprenderla y el iPhone solo sigue cinco dedos.
- **Diseño.** Fondo casi negro con cielo violeta, estrellas y un círculo dorado detrás del
  instrumento. Tipografías Cinzel (títulos) y Outfit (textos) en lugar de Fraunces. Carrusel
  de medallones redondos. El contraluz verde de la escena pasó a violeta.
- **Nombre.** «Mis instrumentos de La Fiesta» en la portada, el título de la página y el
  manifiesto. La dirección y el repositorio no cambian.
- **Sacudida.** Botón «Activar sacudida» en maracas, pandereta y cascabeles cuando el celular
  no dio el permiso de movimiento al entrar.
- **Versión visible.** La portada muestra fecha y hora de la compilación (hora de Colombia).
- El manifiesto ya no fija la pantalla en vertical, para poder tocar la flauta acostada con
  la app instalada.

Validación (Edge por Playwright sobre la copia compilada, 2026-12-19):

- `npm test`: 20 de 20, con cinco pruebas nuevas de la lógica de la flauta.
- Flauta con toques reales de varios dedos (CDP): los ocho huecos dan su nota también lejos
  del tubo, el segundo dedo manda, deslizar cambia de nota, cuatro dedos a la vez no dan
  acorde, un toque cancelado deja silencio, la nota se sostiene más de 4 s y perder el foco
  la apaga. Levantar solo el segundo dedo se probó con eventos de puntero: CDP no lo emula.
- Separación entre huecos: 81 px en 375 × 812, 84 px en 390 × 844, 82 px en 812 × 375 y
  55 px en pantallas de 560 px de alto.
- Los otros diez instrumentos siguen cabiendo y sonando en los cinco tamaños. Recarga sin
  conexión: 84 sonidos. Sin errores de consola.
- Botón de sacudida: aparece con el permiso negado, no aparece en los tambores y se quita al
  concederlo (permiso simulado).

Revisión independiente (otro modelo, solo lectura, sobre `main..flauta-y-diseno`): sin
defectos graves y ninguna secuencia de toques que deje una nota o un temporizador sonando.
Corregido a partir de ella:

- Una página nueva que llegaba tarde se guardaba junto al código viejo y la siguiente
  apertura sin conexión quedaba en blanco. Ahora se guarda solo la página que se muestra.
  El fallo venía de antes; esta actualización era la primera que lo dejaba ver.
- Un hueco tapado mientras el audio estaba dormido quedaba mudo hasta levantar el dedo.
  Ahora suena en cuanto el audio vuelve.
- Un dedo que caía en la boquilla y bajaba al primer hueco no sonaba.
- El mensaje de permiso negado quedaba encima del instrumento.
- Con el celular acostado, el botón de volver se reduce a la flecha para no ocupar la franja
  de los huecos.
- El manifiesto se pide primero a la red, para que el nombre nuevo y el giro de pantalla
  lleguen a las copias ya instaladas.

Los cuatro primeros y el botón quedaron cubiertos por las pruebas de navegador. El caso de
la página tardía se corrigió por lectura del código: no hay prueba automática que lo repita.

También se rehicieron los íconos con el fondo oscuro.

Sin comprobar: todo lo que exige un celular real. La comodidad de los dedos sobre los huecos,
los gestos de varios dedos del sistema en Android y el reintento del permiso en iPhone.

Publicación: aprobada por el dueño y subida el 2026-12-19 al mismo enlace,
https://freaketon.github.io/novena-instrumentos/.

## 2026-12-19: primer prototipo

Qué: app web instalable con once instrumentos en 3D, sonidos reales (VSCO-2 CE, CC0),
carrusel con miniaturas, portada, ícono, manifiesto y caché sin conexión.

Por qué: tener instrumentos para las novenas (16 al 24 de diciembre) que abran en
cualquier celular desde un enlace.

Validación hecha en computador:

- 15 pruebas automáticas de sacudida, raspado, resortes e inventario de sonidos: pasan.
- Los 84 sonidos cargan y decodifican. Los 84 se clasifican como grabación real (earshot).
- Cada instrumento suena al tocarlo. Centro y borde de los tambores dan sonidos distintos.
- Sacudida simulada a 3 Hz: 6 golpes por segundo en maracas, pandereta y cascabeles.
- Guacharaca: un raspado nuevo por cada cambio de dirección.
- Flautica: 8 notas, afinación medida (523, 660, 881 y 1048 Hz en las grabaciones base).
- Vistas revisadas en capturas: 375 × 812, 320 × 568, 812 × 375 (acostado) y 1280 × 800.
- Copia final (`dist`) en Edge sin interfaz, vista de celular: carga, guarda 91 archivos
  (los 84 sonidos) y vuelve a abrir sin conexión con los 84 sonidos, sin errores de consola.
  Probado en la raíz y bajo la subcarpeta `/novena-instrumentos/`.

Corregido durante la revisión:

- Sin conexión la app quedaba en blanco: el caché no encontraba el código por la cabecera
  `Vary`. Además la primera visita no guardaba nada; ahora la página entrega la lista completa.
- No había diseño para el celular acostado: el carrusel pasa al costado derecho.
- La pantalla se habría apagado al sacudir sin tocar: se pide mantenerla encendida.
- El caché ya no borra cachés de otras páginas del mismo dominio.

Revisión independiente del código (otro modelo, solo lectura), 2026-12-19. Corregido:

- Un sonido que fallaba al cargar no se podía volver a pedir sin recargar la página.
- Tras una llamada, alarma o bloqueo el audio no volvía con los toques. Ahora cualquier
  toque lo despierta y los golpes dados en pausa no se acumulan.
- El primer raspado de la guacharaca podía quedar mudo. Dos dedos a la vez la rompían.
- Si el sistema se tragaba el final de un toque, podían quedar notas o el raspado sonando.
- Una nota sostenida de la flautica se cortaba a los 3,2 s. Ahora se sostiene.
- Caché: ya no crece con cada versión, la página guardada abre a los 3 s con mala señal,
  y la app instalada abre sin conexión aunque la primera visita haya sido por otra ruta.
- Los sonidos se cargan de a seis y no los 84 a la vez.
- El encuadre se mide contra el título y el carrusel reales en vez de porcentajes fijos.
- El filtro de gravedad de la sacudida ya no depende del ritmo del sensor.

Validación de estas correcciones, copia final en Edge sin interfaz: cinco tamaños
(375 × 812, 320 × 568, 360 × 560, 390 × 844 y 812 × 375) con los once instrumentos dentro
del área libre; guacharaca, flautica, pausa de audio y uso sin conexión; sin errores de consola.

Hallazgos de la revisión que quedan abiertos:

- iPhone anterior a iOS 16.4: con el botón de silencio puesto no sonará.
- Sacudida: un golpe seco aislado (dejar el celular en la mesa) puede sonar una vez, y
  caminar con el celular en la mano puede disparar golpes. La fuerza de la sacudida cambia
  poco el volumen. Se ajusta con un celular real.
- Guacharaca: el raspado largo repite un tramo corto de grabación; puede oírse la unión.
- Arranque y batería en Android de gama baja: once miniaturas en 3D al abrir, y la escena
  se dibuja a toda velocidad aunque nadie toque. Sin plan B si el celular no tiene WebGL.
- En iPhone la app instalada no comparte el caché de Safari: para usarla sin conexión hay
  que abrirla instalada una vez con internet y esperar a que cargue.

Pendiente, solo se puede comprobar en celulares reales:

- Sensación de la sacudida con el sensor de verdad (exige HTTPS).
- Audio en iPhone, incluido el botón de silencio. Safari no se ha probado en absoluto.
- Retraso entre toque y sonido en Android de gama media.
- Instalación en pantalla de inicio.
- Nadie ha escuchado todavía la mezcla: los niveles se ajustaron por medición.

Publicación: publicado el 2026-12-19 en https://freaketon.github.io/novena-instrumentos/,
con autorización del dueño para hacer público el repositorio y activar GitHub Pages. El
despliegue sale del commit `9e53616`. Comprobado sobre el enlace público con Edge: carga,
84 sonidos, once instrumentos, cinco tamaños de pantalla, recarga sin conexión y ningún
error. Sigue pendiente la prueba en un celular real (lista de arriba).
