/// <reference types="vite/client" />
declare const __CLOUD__: boolean;
declare const __SINGLE__: boolean;
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
