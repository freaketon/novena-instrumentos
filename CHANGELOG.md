# Cambios

## 2026-12-21: más volumen, tambores al aire y cuatro instrumentos nuevos

Pedidos del dueño tras probar en el celular: los instrumentos suenan muy bajito, que los
tambores también suenen al mover el celular, y sumar campanas, cencerro, quena y trompeta.

Qué cambió:

- **Volumen.** Una página no puede subir el volumen del celular, así que la app usa todo el
  margen de su propia salida. La cadena final pasó de un compresor a un corte de graves en
  70 Hz y un recorte suave con tope fijo. Los tambores entran más fuertes al tope
  (`TRIM` en `src/audio.js`), porque su sonido es grave y el parlante de un celular casi no
  lo reproduce; al apretarlos salen armónicos que sí se oyen. Maracas, guacharaca y claves,
  que medían las más bajitas, también entran más fuertes.
- **Tambores al aire.** Tamborcito, caja, congas, tambora y cencerro suenan con un golpe al
  aire del celular. Tienen su propio detector (`StrokeDetector` en `src/gestures.js`), que
  lleva la cuenta de la velocidad de la mano: un golpe es un arranque y una frenada seca, y
  el instrumento suena solo en la frenada, que es donde la mano siente el golpe. Un tambor
  se golpea hacia un solo lado, y la frenada de la mano que regresa o se levanta para el
  golpe siguiente no debe sonar. Golpeando hacia abajo, que es lo que pide la indicación en
  pantalla, la gravedad las distingue: frenar una bajada es el golpe y frenar una subida es
  el levantón, que nunca suena. La gravedad sale de la diferencia entre las dos lecturas
  del sensor, con y sin gravedad; da lo mismo en iPhone y en Android, que entregan los
  ejes al revés. Golpeando de lado o hacia el
  frente no hay cómo distinguirlas: el lado lo fija el primer golpe y la frenada contraria
  solo suena si es bastante más fuerte que los golpes que se vienen dando. En las congas
  suenan los dos lados: la ida suena la conga y la vuelta la tumba. El
  sacudón de un toque en la pantalla no cuenta como otro golpe, llegue antes o después del
  toque; si llegó antes y el dedo cayó en otra parte del instrumento, se apaga lo que sonó
  y suena lo que tocó el dedo, y si el toque fue en un botón, se apaga y nada más. Si el
  celular negó el permiso de movimiento, el botón
  «Activar sacudida» aparece también en estos instrumentos.
- **Campanas.** Tres campanas doradas en una vara, afinadas en mi, sol y do. Se tocan una
  por una o sacudiendo el celular. Un dedo que cae al lado toca la campana más cercana.
- **Cencerro.** Suena abierto cerca de la boca y seco arriba. También con golpe al aire.
- **Quena.** Seis huecos con la escala de cinco notas de la música andina (la, do, re, mi,
  sol, la). Se toca como la flautica, a pantalla completa.
- **Trompeta.** Ocho teclas, una por nota, de do4 a do5. Los tres pistones se mueven con la
  digitación real de cada nota. No se simulan los labios ni los pistones como forma de
  tocar: en una pantalla eso no da una melodía.
- **Código.** Lo que comparten flautica, quena y trompeta salió a
  `src/instruments/wind.js`. Las campanas y el cencerro están en `bells.js`. El carrusel
  queda con quince instrumentos.

Sonidos nuevos (19 grabaciones, todas CC0): cencerro y trompeta de VSCO-2 CE; campana de
mano nepalí de VSCO-2 CE; cencerro apagado y flauta dulce tenor de VCSL. **La quena no es
una quena**: ninguna de las dos colecciones trae una, y se usó la flauta dulce tenor con
vibrato, que es lo más cercano que tienen. Las tres campanas salen de una sola campana
grabada, llevada a tres notas. De sus siete tomas quedaron las tres que suenan igual de
fuerte; con las otras una campana salía a veces a la mitad de volumen. La afinación de
cada grabación nueva se comprobó midiendo su frecuencia. Ver `CREDITS.md`.

Medición, grabando la salida real de la app en Edge antes y después (sonoridad momentánea
máxima, en LUFS; «celular» es la misma medida sin lo que hay bajo 350 Hz):

| Instrumento | Antes | Ahora | Celular antes | Celular ahora |
|---|---|---|---|---|
| Congas | -13.3 | -6.9 | -30.2 | -20.9 |
| Tambora | -10.4 | -4.6 | -23.6 | -15.7 |
| Caja | -9.9 | -4.0 | -23.0 | -15.8 |
| Tamborcito | -15.2 | -7.6 | -22.3 | -14.0 |
| Pandereta | -10.7 | -5.6 | -10.7 | -5.6 |
| Cascabeles | -12.8 | -7.0 | -12.8 | -7.0 |
| Triángulo | -13.2 | -8.6 | -13.2 | -8.6 |
| Flautica | -15.1 | -8.8 | -15.6 | -9.3 |
| Maracas | -19.0 | -11.9 | -19.0 | -11.9 |
| Claves | -19.9 | -12.8 | -19.9 | -12.8 |
| Guacharaca | -24.7 | -14.8 | -24.9 | -15.0 |
| Campanas (nuevo) | | -5.6 | | -5.6 |
| Cencerro (nuevo) | | -9.9 | | -10.8 |
| Quena (nuevo) | | -8.7 | | -10.1 |
| Trompeta (nuevo) | | -10.0 | | -10.2 |

Las medidas cambian cerca de 1 dB de una pasada a otra, porque cada golpe escoge una toma
distinta. Los instrumentos que ya estaban suben entre 4,5 y 10 dB, y los tambores entre 7 y
9,5 dB en la banda del celular. La guacharaca se midió con golpes; su raspado no está en
esta tabla. El pico verdadero más alto de esta medición fue -0,3 dBTP, con un redoble
denso de tambora, congas y pandereta incluido. El retardo de la cadena final bajó de 6 ms
a 2,7 ms. Una comparación con el oído automático (earshot) reconoce como el mismo sonido,
más fuerte, las congas (antes y después), y las campanas repicando y una nota larga de
trompeta (con y sin el recorte). En congas y campanas no prefiere ninguna de las dos; en
la trompeta, la versión sin recorte queda un poco más cerca de una grabación limpia. La
comparación de campanas y trompeta mezcla dos cosas, porque la versión sin recorte se
grabó 15 dB más bajita: no aísla el efecto del recorte.

El recorte ensucia el sonido cuando se le pide mucho. Estimado sobre la salida grabada de
esta versión, como nivel de la suciedad respecto al sonido: en una nota sostenida de quena
o flautica, menos de -65 dB (casi no actúa); en una campana sola, de -31 a -37 dB; en una
nota sostenida de trompeta, -26 dB; con las tres campanas repicando seguido, -21 dB; en
los tambores, el cencerro y las claves, unos -14 dB, que es el efecto buscado. Las
campanas se bajaron un poco por eso. Es un cálculo, no una escucha.

Validación, toda sobre la versión final: 41 pruebas automáticas, con trazas de golpes al
aire físicamente coherentes (suave, fuerte, cuatro seguidos con y sin regreso de la mano,
levantar la mano con brío antes de cada golpe, un golpe suave justo después de uno fuerte,
sensores a 30, 60 y 120 muestras por segundo, ida y vuelta en las congas, pausa del
sensor, la mano que tiembla al frenar, el celular quieto, girar la muñeca y un paso al
caminar). Los golpes hacia abajo se prueban en las tres formas en que un celular entrega
la gravedad: como Android, como iPhone y solo con la lectura que la incluye, y con una de
las dos lecturas llegando un cuadro tarde. Un barrido
aparte (`scripts/barrido-golpe.mjs`, 210 casos por forma: golpes de suaves a fuertes,
levantones de 0 a 20 m/s², tres ritmos, con y sin pausa de 3 s) da: hacia abajo, los 210
exactos como Android y como iPhone, también con una lectura un cuadro tarde, y 204 solo
con la lectura con gravedad (los 6 que faltan son el golpe más suave, que ahí no alcanza
el umbral); de lado, 90 exactos, 72 con
algún sonido de más y 48 en los que el tambor se queda sonando en el levantón. En el
navegador, con movimiento simulado: cada tambor y el
cencerro dan un sonido por golpe, las congas alternan, el toque y su sacudón suenan una
vez en cualquier orden, el dedo manda si cayó en otra parte, un toque en un botón retira
el sonido de su sacudón, un segundo dedo enseguida suena aparte sin apagar el primero, golpeando hacia abajo con levantones fuertes suenan solo los
golpes, las maracas siguen igual y los
tres vientos no responden al movimiento. En cinco tamaños de pantalla (390 × 844,
375 × 812, 320 × 568, 812 × 375 y 667 × 375): cada hueco y cada tecla da su nota, el ligado
y los dos dedos funcionan igual en los tres vientos, cambiar de instrumento apaga la nota
y nada del instrumento queda bajo el botón de volver. Las tres campanas se alcanzan con el
dedo y con la sacudida. Los quince instrumentos caben en cinco tamaños de pantalla. Abre
sin conexión con los 103 sonidos. Un celular con la versión publicada recibe esta, con
buena y con mala señal, y sigue abriendo sin conexión.

Sin comprobar: nadie ha escuchado el resultado. Qué tan fuerte suena de verdad, si el
recorte se nota como distorsión, si la flauta dulce pasa por quena y si el golpe al aire se
siente natural solo se sabe en un celular real. Todos los valores del golpe se eligieron
con movimientos simulados, sin datos de un sensor real, y pueden necesitar ajuste. Que
iPhone y Android entreguen la gravedad como se supone tampoco se ha visto en un celular.

Límites conocidos del golpe al aire:

- De lado o hacia el frente, si la mano se devuelve con casi tanta fuerza como el golpe,
  el tambor puede sonar en la vuelta y callar en el golpe, y quedarse así a cualquier
  ritmo y también después de una pausa. Se sale con un golpe al menos un 16 % más fuerte
  que la vuelta, o golpeando hacia abajo. Por eso la indicación en pantalla pide golpear
  hacia abajo. Lo mismo puede pasar a ratos con golpes muy inclinados, a unos 65 a 75
  grados de la vertical.
- Girar mucho la muñeca durante el golpe confunde la regla de la gravedad: en la
  simulación del revisor, con un giro de 30 grados falla 4 de 256 casos, con 60 grados 28
  y con 90 grados 90.
- Chrome en Android puede leer las dos lecturas de sensores distintos y entregarlas
  desfasadas. Con un cuadro (17 ms) de desfase, la simulación da de 0 a 8 fallos en 256
  casos; con desfase y giro de 60 grados a la vez, de 73 a 81. No se ha medido en un
  celular. Si en Android el tambor suena al levantar y calla al golpear, la causa
  probable es esta.
- Si un celular entregara una sola de las dos lecturas con los ejes al revés, la regla
  quedaría invertida. No se conoce un navegador que lo haga.
- Un golpe muy suave (frenada cerca de 12 m/s²) tocado muy rápido, cada 250 a 300 ms, se
  pierde a veces.
- Cuando el sacudón de un toque suena antes que el dedo y el dedo cae en la misma parte,
  queda el sonido del sacudón, que puede salir más suave que un toque firme.
- De lado, el primer levantón antes del primer golpe puede sonar, y al cambiar de lado
  sin pausa se pierde un golpe.
- Bajar el celular y frenarlo en seco suena como un golpe.
- En las congas suenan los dos extremos: tocando rápido hacia un solo lado, la vuelta
  enérgica de la mano suena la otra conga.
- Caminar con el celular en la mano puede sonar.
- Golpear al aire puede girar la pantalla si el celular no tiene bloqueado el giro.

Revisión independiente (otro modelo, solo lectura), tres pasadas. Las dos primeras vieron
versiones anteriores del detector de golpes; la tercera vio el definitivo.

Primera, sobre el volumen y el golpe: cuatro hallazgos, todos corregidos. Con un golpe
fuerte el tambor sonaba en el arranque, unos 100 ms antes de la frenada; el detector se
rehízo hasta medir la velocidad que trae la mano. El sacudón de un toque podía llegar
antes que el toque y sonar doble. El corte de graves tenía un resalte de 1,7 dB cerca de
80 Hz por la unidad del parámetro Q. Una prueba de fuerza no medía la fuerza.

Segunda, sobre todo el cambio. No encontró defectos en los cuatro instrumentos nuevos, en
la cadena de salida ni en la flautica, que se comporta igual que antes. Encontró esto, ya
corregido:

- Levantar la mano con brío antes de un golpe sonaba como un golpe de más. De ahí salió
  que un tambor suene hacia un solo lado.
- Un golpe suave justo después de uno fuerte se perdía, porque la frenada del fuerte
  dejaba una velocidad de sobra en la cuenta.
- Si el sacudón de un toque firme llegaba antes que el toque, sonaba el centro aunque el
  dedo hubiera caído en el aro o en la otra conga.
- Un toque en el carrusel o en un botón no protegía del sacudón.
- La velocidad que traía el celular antes de una pausa del sensor seguía contando al volver.
- El raspado de la guacharaca no recibía el nivel más alto que sí recibían sus golpes.
- Una nota de viento podía quedarse sonando sola si el audio se dormía con el dedo puesto.
- La prueba del sacudón de un toque no probaba lo que decía; se renombró y la protección
  se prueba en el navegador.

Después de la segunda pasada, un barrido propio mostró que el tambor de un solo lado podía
engancharse al levantón: si la mano se levanta con más fuerza que el golpe, sonaba cada
levantón y callaba cada golpe. De ahí salió la regla de la gravedad.

Tercera, sobre el detector definitivo y lo que cambió con él. Simuló golpes en tres
dimensiones, inclinados, con el celular girado, con ruido y con los ejes al revés. La
regla de la gravedad dio 0 fallos de 128 casos por ángulo a 0, 30, 45 y 60 grados de la
vertical, como Android, como iPhone y con una sola lectura invertida. Confirmó que las
pruebas nuevas fallan cuando se daña lo que dicen probar. Encontró esto:

- Corregido: tras el sacudón de un toque, un segundo dedo dentro de 90 ms apagaba el
  sonido del primero o se quedaba mudo. Ahora el sacudón se empareja con un solo dedo.
- Corregido: el sacudón de un toque, aunque no sonara, dejaba fijados el lado y la fuerza
  en el detector, y podía dejar mudo el golpe siguiente hacia el otro lado.
- Corregido: la gravedad promediada podía arrancar con una muestra tomada en pleno
  movimiento después de cambiar de instrumento o de una pausa.
- Corregido: una prueba prometía en su nombre más de lo que comprobaba, y el tope de la
  velocidad estimada no tenía prueba.
- Corregido en dos intentos, medidos por el mismo revisor: la primera forma de leer la
  gravedad usaba el tamaño de las dos lecturas en el mismo instante, y con una lectura
  un cuadro tarde fallaba de 66 a 78 casos de 256 (golpes suaves mudos, levantones que
  sonaban). Promediar la gravedad 300 ms lo llevó a 0, pero con un giro de muñeca de 60
  grados los fallos subieron de 28 a 81. La versión final le cree a la gravedad al
  instante cuando las dos lecturas cuadran y la promedia cuando no: giro de 60 grados 28,
  desfase de 0 a 8, ángulos de 0 a 60 grados sin fallos.
- Sin corregir, anotados arriba como límites: el enganche al levantón golpeando de lado,
  el giro fuerte de muñeca, los golpes muy suaves y rápidos, y el sonido más suave cuando
  el sacudón se adelanta al dedo.

Publicación: publicada en https://freaketon.github.io/novena-instrumentos/ el 2026-12-21,
con el visto bueno del dueño («SUBE CUANDO TERMINE»).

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
