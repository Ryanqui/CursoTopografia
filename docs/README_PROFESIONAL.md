# Suite Topográfica Web UCSM Pro v1.0

Aplicación web modular para trabajos académicos y técnicos de Topografía I.

## Ejecución rápida

### Linux / macOS / Git Bash
```bash
chmod +x iniciar_topografia.sh
./iniciar_topografia.sh
```

### Windows
Ejecutar `iniciar_topografia.bat` o, con PowerShell:
```powershell
.\iniciar_topografia.ps1
```

### Node.js
```bash
npm start
```

## Estructura profesional

- `dist/`: versión compilada/lista para entregar.
- `src/`: código fuente editable.
- `server.mjs`: servidor local profesional sin dependencias externas.
- `package.json`: comandos de ejecución y verificación.
- `docs/`: documentación técnica y manual de usuario.

## Módulos funcionales

1. Panel superior con estado situacional.
2. Datos del proyecto.
3. Levantamiento con brújula: azimut, DH, ΔN, ΔE, Norte y Este.
4. Nivelación simple/compuesta, abierta/cerrada: VA, VI, VD, AI y cota.
5. Gráficos de poligonal y perfil longitudinal.
6. Exportación a Excel, PDF, DXF, SCR, SQLite y JSON.
7. Importación desde Excel/CSV, SQLite, JSON y PDF tabular básico.

## Nota de despliegue

Esta versión usa librerías web por CDN para SQLite WASM, gráficos, Excel y PDF. Para un instalador 100% offline en Windows, el siguiente paso recomendado es empaquetar con Electron y copiar las librerías a una carpeta `vendor/`.


## Versión 1.4 - Edición por filas

Ahora las tablas permiten seleccionar una fila, cargarla al formulario, modificarla, borrarla o insertar un nuevo registro inmediatamente debajo. Si no hay fila seleccionada, el sistema añade el registro al final.
