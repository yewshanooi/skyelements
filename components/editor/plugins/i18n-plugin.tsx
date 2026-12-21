import { english } from "@/components/editor/locales";

const language = { language: "en", dir: "ltr" } as const;
const translation = { ...language, t: english };

export function useLanguage() {
  return language;
}

export function useTranslation() {
  return translation;
}
