import { maracas, pandereta, cascabeles } from './shakers.js';
import { tamborcito, caja, congas, tambora } from './drums.js';
import { guacharaca, triangulo, claves } from './others.js';
import { flautica, quena, trompeta } from './wind.js';
import { campanas, cencerro } from './bells.js';

/** Orden del carrusel. */
export const FACTORIES = [
  maracas, pandereta, tamborcito, guacharaca, caja, congas, flautica, quena, trompeta,
  cascabeles, campanas, triangulo, cencerro, claves, tambora,
];
