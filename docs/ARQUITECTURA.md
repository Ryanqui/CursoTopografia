# Arquitectura técnica

## Frontend
- HTML5 semántico.
- CSS responsive con panel lateral y barra superior de estado.
- JavaScript modular sin framework pesado.

## Persistencia
- SQLite ejecutado en navegador mediante WebAssembly.
- Base persistida en IndexedDB.
- Exportación directa del archivo `.sqlite` para respaldo externo.

## Tablas principales
- `proyecto`: datos generales.
- `brujula`: puntos de levantamiento por azimut y distancia horizontal.
- `nivelacion`: libreta de nivelación con VA, VI, VD, AI y cota.
- `cierres`: resultados de cierre planimétrico y altimétrico.

## Exportación CAD
- `.dxf`: entidades LINE y TEXT por capas POLIGONAL y ETIQUETAS.
- `.scr`: script AutoCAD/Civil 3D con PLINE, TEXT y ZOOM EXTENTS.
