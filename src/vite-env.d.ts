/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_REDMINE_PROJECT: string;
}

declare const __REDMINE_URL__: string;

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
