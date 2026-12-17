// Tipos de los pilares que no publican declaraciones (o no para el subpath que se usa).
// Solo lo que usa el bot. Los objetos del enlace del aparato (link, cert, device) son
// del pilar y su forma no la fija este repo: van como `any` a propósito.

declare module '@dotrino/remote-agent/link' {
  export function dataDir(name?: string): string
  export function loadLink(dir?: string): any
  export function enroll(opts: { qr: string, label?: string, dir?: string, ns?: string | null, onChallenge?: (c: { deviceId: string, code: string }) => void, timeoutMs?: number }): Promise<any>
  export function ensureRecord(link: any, opts?: { dir?: string }): Promise<{ ok: boolean, seq?: number, reason?: string }>
  export function renewLink(link: any, opts?: { dir?: string, force?: boolean }): Promise<{ renewed: boolean, seq?: number | null, reason?: string }>
  export function clientLink(link: any, opts?: { dir?: string }): { id: { signData(data: unknown): Promise<{ signature: string }> }, cert: any, iss: string, proxy: string }
}

declare module '@dotrino/identity/capabilities' {
  export function pubkeyId(publicJwkStr: string): Promise<string>
}

declare module '@dotrino/vault/service' {
  export interface SecretsArgs { ns: string, proxyUrl: string, masterPubkey: string, device: any, cert: any, enc: any, acta?: any }
  export function fetchSecrets(args: SecretsArgs): Promise<Record<string, string>>
  export function waitForSecrets(args: SecretsArgs & { onRetry?: (e: Error, ms: number) => void }): Promise<Record<string, string>>
}

declare module '@dotrino/vault/device-info' {
  export function deviceInfo(link: any, extra?: Record<string, unknown>): Promise<Record<string, unknown>>
  export function formatDeviceInfo(info: Record<string, unknown>): string
}

declare module '@dotrino/update/deps' {
  export function printDependencyNotices(opts: { dir: string, match?: RegExp, how?: string }): Promise<void>
}

declare module '@dotrino/content-client' {
  export interface ContentRef { owner: string, cid: string }
  export class ContentClient {
    static connect(opts: { link: any, agentPubkey?: string, proxyUrl?: string, timeoutMs?: number }): Promise<ContentClient>
    put(data: Uint8Array, opts?: { encrypt?: boolean, acl?: string, mime?: string, ttlMs?: number, meta?: Record<string, unknown> }): Promise<ContentRef>
    pin(cid: string, pinned?: boolean): Promise<unknown>
    setThumbnail(cid: string, thumbnailCid: string): Promise<unknown>
    close(): Promise<void>
  }
  export function buildUrl(ref: ContentRef, appUrl?: string): string
}
