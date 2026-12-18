/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FEEDBACK_API_URL?: string;
  readonly VITE_CLOUDFLARE_WEB_ANALYTICS_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
