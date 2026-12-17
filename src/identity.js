// La identidad del bot: un aparato del acta de Dotrino, enrolado por el camino
// estándar de los agentes headless (`@dotrino/remote-agent/link`). Lo que puede hacer
// lo dice la invitación con la que se emparejó —`dotrino-vault pair --service eco
// --scope sign`—: firma como aparato del acta (`vault:sign`: publica en las apps y
// abre sesión con el node de contenido por el plano de control) y lee SOLO su cajón
// de secretos (`vault:secrets:eco`). Ni el perfil ni otros cajones: si el bot se
// equivoca, se equivoca solo.
//
// De aquí salen las tres cosas que el resto necesita: `signData` (la llave del
// aparato, como cualquier aparato de la app), `owner` (la huella de la maestra que lo
// certificó: el `ownerId` del enlace compartible, que rutea al node de Dotrino) y
// `link` (lo que espera `ContentClient.connect`).

import { loadLink, clientLink, dataDir, renewLink, ensureRecord } from '@dotrino/remote-agent/link'
import { pubkeyId } from '@dotrino/identity/capabilities'
import { waitForSecrets } from '@dotrino/vault/service'

export const NS = 'eco'
export const LABEL = 'social-bot'

/** @returns {string} */
export function identityDir () { return process.env.SOCIAL_BOT_DIR || dataDir('dotrino-social-bot') }

/**
 * @typedef {object} BotIdentity
 * @property {string} publickey
 * @property {string} owner
 * @property {string} iss
 * @property {any} raw   el enlace tal cual lo guarda remote-agent
 * @property {any} link  lo que espera `ContentClient.connect`
 * @property {(d: unknown) => Promise<string>} signData
 * @property {import('@dotrino/vault/service').SecretsArgs} secretsArgs
 */

/**
 * @returns {Promise<BotIdentity>}
 */
export async function loadBotIdentity () {
  const dir = identityDir()
  const raw = loadLink(dir)
  if (!raw?.device?.privateJwk) {
    throw Object.assign(new Error(`not enrolled: run \`dotrino-social-bot enroll <invite>\` (dir ${dir})`), { code: 'not-enrolled' })
  }
  // Solo los papeles del MODELO VIEJO vencen; los nuevos no llevan `exp` y esta guarda los
  // deja pasar sola.
  if (raw.cert?.exp && raw.cert.exp <= Date.now()) {
    throw Object.assign(new Error('device cert expired: enroll again'), { code: 'expired' })
  }
  if (!raw.enc?.privateJwk) {
    throw Object.assign(new Error('this link has no encryption key (enrolled with an old remote-agent): enroll again'), { code: 'no-enc' })
  }
  // Una corrida no tiene el tic de renovación de un agente de larga duración: se renueva
  // aquí si vence pronto (y se persiste), o el bot moriría a los 30 días.
  // EL ACTA, ANTES QUE NADA: sin ella no se sabe a qué bóveda sellar, y desde el corte del
  // 2026-12-15 lo que va sin sellar se rechaza. Un enlace anterior a remote-agent 0.57.0 no la
  // tenía: `ensureRecord` la saca de la caché del proxio (o de la bóveda) y la guarda.
  const rec = await ensureRecord(raw, { dir })
  if (!rec.ok) throw Object.assign(new Error(`no trusted acta for this device: ${rec.reason}`), { code: 'no-acta' })
  const r = await renewLink(raw, { dir })
  // OJO: esto imprimía `new Date(r.exp)`, y `renewLink` ya no devuelve `exp` —el papel no
  // vence, se ata al acta—. `new Date(undefined).toISOString()` LANZA `RangeError`, así que
  // la corrida se caía JUSTO DESPUÉS de renovar bien: el papel quedaba guardado y el bot no
  // publicaba ese día. Una vez por cada cambio de permisos, y en silencio.
  if (r.renewed) console.log(`[identity] cert renewed · acta #${r.seq}`)
  else if (r.reason && r.reason !== 'not due') console.warn(`[identity] cert not renewed: ${r.reason}`)
  const link = clientLink(raw, { dir })
  return {
    publickey: raw.device.publickey,
    iss: raw.iss,
    owner: await pubkeyId(raw.iss),
    raw,
    link,
    async signData (data) { return (await link.id.signData(data)).signature },
    /** Lo que piden `fetchSecrets`/`waitForSecrets` cuando la identidad no vive en `service-identity.json`. */
    secretsArgs: { ns: NS, proxyUrl: link.proxy, masterPubkey: raw.iss, device: raw.device, cert: raw.cert, enc: raw.enc, acta: raw.acta }
  }
}

/**
 * Los secretos del cajón `eco`. Espera a la bóveda (sin ella no se opera) y lanza si
 * falta alguno de `required`.
 * @param {BotIdentity} identity
 * @param {string[]} required
 * @param {{ log?: (m: string) => void }} [opts]
 * @returns {Promise<Record<string, string>>}
 */
export async function loadSecrets (identity, required, { log = console.log } = {}) {
  const secrets = await waitForSecrets({ ...identity.secretsArgs, onRetry: (e, ms) => log(`[vault] ${e.message}; retry in ${Math.round(ms / 1000)}s`) })
  const missing = required.filter((k) => !(k in secrets))
  if (missing.length) throw new Error(`missing secrets in ns "${NS}": ${missing.join(', ')} (dotrino-vault secret set ${NS} KEY=value)`)
  return secrets
}
