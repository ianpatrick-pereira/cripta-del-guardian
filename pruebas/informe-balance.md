# Informe de balance

Generado por `node pruebas/balance.js 2 clases`.

El bot juega peor que una persona (no recoge botín ni elige bien las mejoras): compara clases, pisos y armas entre sí, no mide la dificultad real.

## Límites (pruebas/balance-limites.jsonc)

**✓ Ningún límite roto** (8 pisos y 5 clases comprobados)

- ⚠ Piso 3: 3.9× más difícil que el piso 2 (aviso desde 1.8×)
- ⚠ Piso 4: 2.0× más difícil que el piso 3 (aviso desde 1.8×)
- ⚠ Piso 7: 2.2× más difícil que el piso 6 (aviso desde 1.8×)
- ⚠ Asesino necesita 2.3× las vidas de Caballero (aviso desde 2×)

## Dificultad por piso

El bot es inmortal: cada celda dice cuántas barras de vida llenas habría necesitado para terminar el piso (media de 2 partidas). 1 = justo una vida entera. Una persona con mejoras, reliquias y pociones necesita menos; lo útil es ver dónde sube de golpe.

| Piso | Caballero | Tirador | Asesino | Nigromante | Bestia | Salas | Subjefe | Jefe |
|---|---|---|---|---|---|---|---|---|
| 1 | 13.6 | 1.8 | 14.5 | 6.5 | 10.8 | 0.4 | 1.1 | 7.9 |
| 2 | 8.0 | 3.7 | 16.9 | 5.9 | 9.1 | 1.5 | 1.5 | 5.7 |
| 3 | 32.1 | 15.1 | 66.8 | 23.6 | 31.9 | 4.3 | 8.1 | 21.6 |
| 4 | 51.3 | 50.2 | 116.8 | 66.4 | 50.0 | 18.7 | 18.6 | 29.6 |
| 5 | 49.1 | 48.8 | 121.9 | 105.6 | 70.6 | 23.2 | 30.1 | 25.9 |
| 6 | 27.4 | 41.8 | 43.1 | 49.4 | 34.9 | 10.7 | 12.8 | 15.8 |
| 7 | 56.4 | 90.2 | 147.5 | 74.6 | 73.0 | 12.3 | 38.8 | 37.3 |
| 8 | 65.0 | 127.0 | 173.1 | 105.2 | 73.6 | 20.2 | 41.8 | 46.8 |

| Clase | Vidas por piso (media) | Minutos por piso | Salas que no pudo terminar |
|---|---|---|---|
| Caballero | 37.9 | 3.7 | 2 |
| Tirador | 47.3 | 6.2 | 29 |
| Asesino | 87.6 | 4.0 | 5 |
| Nigromante | 54.7 | 6.3 | 43 |
| Bestia | 44.2 | 4.0 | 6 |

### Quién hace más daño

- Elena, Corazón de la Cripta: 8 % del daño recibido
- El Gemelo de Aldric: 8 % del daño recibido
- Fantasma: 8 % del daño recibido
- Obispo de Ceniza: 7 % del daño recibido
- El Obispo Hueco: 7 % del daño recibido
- Embestidor: 6 % del daño recibido
- Excavador: 6 % del daño recibido
- El Señor del Osario: 6 % del daño recibido
- Escudero: 5 % del daño recibido
- La Forjadora: 5 % del daño recibido
- Herrero Fundido: 5 % del daño recibido
- El Devorador de Luz: 4 % del daño recibido

_80 partidas en 287 s._
