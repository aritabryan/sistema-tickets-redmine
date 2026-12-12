# Sistema de tickets con Redmine

Mesa de ayuda que lista los tickets de un proyecto de Redmine y tiene un cuadro para **reportar problemas**. Al enviar, toma una captura de la pantalla y crea un ticket en Redmine con el asunto, el detalle y la captura adjunta, usando la API REST de Redmine.

Proyecto de la clase de Gobernabilidad de Tecnologías de Información, UNITEC.

## Requisitos

- Node.js 20 o superior
- Un Redmine con el servicio web REST activado y una clave de la API

## Inicio rápido

```bash
git clone https://github.com/aritabryan/sistema-tickets-redmine.git
cd sistema-tickets-redmine
npm install
cp .env.example .env
```

Llena el archivo `.env`:

| Variable | Qué va |
|---|---|
| `REDMINE_URL` | La dirección del Redmine, por ejemplo `http://192.168.1.50:3000` |
| `REDMINE_API_KEY` | La clave de la API, en Redmine > Mi cuenta > Clave de acceso de la API |
| `VITE_REDMINE_PROJECT` | El identificador del proyecto en Redmine |

Luego:

```bash
npm run dev
```

Abre `http://localhost:5173`, escribe el asunto y presiona **Enviar reporte**. La lista de la izquierda muestra los tickets del proyecto y marca el que se acaba de crear.

## Cómo funciona

1. `html2canvas-pro` toma la captura de la página, sin el cuadro de reporte.
2. La imagen se sube con `POST /uploads.json` y Redmine devuelve un token.
3. El ticket se crea con `POST /issues.json`, con el asunto, el detalle y ese token como adjunto.

El navegador no habla directo con Redmine: le pide todo a `/redmine` y el proxy de `vite.config.js` lo reenvía con la clave de la API. Así la clave queda solo en `.env`, que no se sube a GitHub, y Redmine no necesita permitir CORS.

## Archivos

| Archivo | Para qué |
|---|---|
| `index.html` | La lista de tickets y el cuadro de reporte |
| `src/style.css` | El diseño |
| `src/main.ts` | La lista de tickets, la captura y el envío a Redmine |
| `vite.config.js` | El proxy hacia Redmine |
