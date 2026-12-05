# Third-Party Components & Licenses

All application code was authored cleanly in this repository; runtime libraries and their ecosystems:

- **Backend (`backend/requirements.txt`, `ecommerce-app/backend/requirements.txt`):**
  - FastAPI, Starlette, Pydantic, Uvicorn (MIT / BSD)
  - HTTPX (BSD-3-Clause), OpenAI Python SDK (Apache-2.0), python-dotenv (BSD-3-Clause), psutil (BSD-3-Clause)
  - Pytest (MIT, dev dependency only)
- **Frontends (`frontend/package.json`, `ecommerce-app/frontend/package.json`):**
  - React, ReactDOM, Vite, TypeScript, Tailwind CSS, Axios, Lucide React, Recharts (MIT)
- **Visual Assets (`ecommerce-app/frontend/public/`):**
  - Product & editorial images generated locally for Nuvé. or placeholder SVG fallback bundled cleanly offline.
