// O app nativo não manda Origin; a prévia web do app (só em desenvolvimento, APP_WEB_ORIGIN) manda,
// e o better-auth recusa origem que não está na lista.
export function centralTrustedOrigins(appWebOrigin: string | undefined): string[] {
  return appWebOrigin ? [appWebOrigin] : [];
}
