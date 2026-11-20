# Speako Languages

Unified website and live 1-on-1 scheduling portal for Speako Languages (Thai & English lessons).

- **Main site (`/`):** `index.html`, `courses.html`, `thai.html`, `english.html`, `css/style.css`, `js/main.js`, `assets/images/`
- **Schedule & portal (`/schedule/`):** `schedule/index.html`, `schedule/student.html`, `schedule/teacher.html`, `schedule/admin.html`, `schedule/app.js`, `schedule/data.js`, `schedule/styles.css`, `schedule/lesson1.html`–`lesson8.html`, `schedule/lessons/`, `schedule/mascot/`
- **Cloudflare Worker + D1 API:** `src/worker.js` + `migrations/0001_init.sql` (binding `DB` = D1 database `speako-db`, binding `ASSETS` = Workers Static Assets)
