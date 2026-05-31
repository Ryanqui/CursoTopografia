# Suite Topográfica Web

Aplicación web académica para procesamiento básico de datos topográficos: levantamiento con brújula, nivelación, gráficos técnicos, importación/exportación y generación de archivos compatibles con Excel, PDF, SQLite y AutoCAD.

> **Aviso importante:** este repositorio es un proyecto académico/demostrativo. No representa una aplicación oficial de ninguna institución. Si se usa un logo institucional, debe contarse con autorización o reemplazarse por un logotipo propio antes de publicar el repositorio como público.

## Características principales

- Levantamiento con brújula por azimut y distancia horizontal.
- Cálculo de coordenadas Norte/Este, incrementos ΔN y ΔE.
- Nivelación simple y compuesta, abierta y cerrada.
- Cálculo de altura de instrumento, cotas y cierre altimétrico.
- Selección, edición, modificación, inserción debajo de fila seleccionada y eliminación de registros.
- Gráficos de poligonal y perfil longitudinal.
- Láminas profesionales para impresión, incluyendo cuadro de coordenadas y perfil tipo guitarra.
- Base de datos SQLite en navegador mediante WebAssembly.
- Respaldo local en IndexedDB/localStorage.
- Exportación/importación JSON, SQLite, Excel/CSV, PDF tabular, DXF y SCR para AutoCAD.
- Interfaz responsive para escritorio, tablet y celular.

## Estructura del repositorio

```text
suite-topografica-web/
├── index.html                 # Aplicación lista para GitHub Pages
├── css/                       # Estilos de producción
├── js/                        # Lógica de la aplicación
├── assets/                    # Imágenes y recursos
├── docs/                      # Manuales, arquitectura y reporte de compilación
├── scripts/                   # Lanzadores auxiliares
├── server.mjs                 # Servidor local Node.js
├── iniciar_topografia.sh      # Ejecución Linux/macOS/Git Bash
├── iniciar_topografia.bat     # Ejecución Windows
├── iniciar_topografia.ps1     # Ejecución PowerShell
├── package.json               # Comandos del proyecto
├── .gitignore                 # Exclusiones recomendadas
├── .gitattributes             # Normalización de texto
├── LICENSE                    # Licencia MIT
└── .github/workflows/pages.yml # Despliegue opcional en GitHub Pages
```

## Requisitos

Para abrir directamente en navegador no necesitas instalar dependencias, porque la app carga librerías desde CDN.

Para ejecutarla con servidor local se recomienda instalar:

- Node.js 18 o superior, o
- Python 3 si prefieres `python -m http.server`.

## Ejecutar localmente

### Opción 1: con Node.js

```bash
npm start
```

Luego abre el enlace mostrado por consola, normalmente:

```text
http://127.0.0.1:8080/
```

### Opción 2: con Python

```bash
python -m http.server 8080
```

Luego abre:

```text
http://127.0.0.1:8080/
```

### Opción 3: con scripts incluidos

Linux, macOS o Git Bash:

```bash
chmod +x iniciar_topografia.sh
./iniciar_topografia.sh
```

Windows:

```bat
iniciar_topografia.bat
```

PowerShell:

```powershell
./iniciar_topografia.ps1
```

## Subir a GitHub

Desde la carpeta del proyecto:

```bash
git init
git add .
git commit -m "Versión inicial de la Suite Topográfica Web"
git branch -M main
git remote add origin https://github.com/USUARIO/NOMBRE-DEL-REPOSITORIO.git
git push -u origin main
```

## Publicar en GitHub Pages

### Método simple desde configuración

1. Entra al repositorio en GitHub.
2. Ve a **Settings**.
3. Entra a **Pages**.
4. En **Build and deployment**, selecciona **Deploy from a branch**.
5. Elige la rama `main` y la carpeta `/root`.
6. Guarda los cambios.

### Método automático con GitHub Actions

Este paquete incluye `.github/workflows/pages.yml`. Puedes activar Pages usando GitHub Actions desde **Settings → Pages** y seleccionando **GitHub Actions** como fuente.

## Datos y privacidad

La aplicación almacena información localmente en el navegador. No envía datos a un servidor propio. Aun así, antes de publicar el repositorio, revisa que no existan archivos con datos reales de proyectos, nombres completos, coordenadas sensibles o bases `.sqlite`.

## Archivos que no deben subirse con datos reales

El `.gitignore` ya excluye archivos frecuentes de respaldo y bases locales, como:

```text
*.sqlite
*.db
*.bak
*.tmp
proyecto_movil.json
Topografia_UCSM.sqlite
```

## Licencia

Este proyecto se distribuye bajo licencia MIT. Las marcas, logotipos o nombres institucionales pertenecen a sus respectivos titulares y no quedan cubiertos por esta licencia.
