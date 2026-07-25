import * as path from 'node:path'
import * as os from 'node:os'

export const GLOBAL_CONF_PATH = path.join(os.homedir(), '.chabok.json')

export let BASE_API_URL = 'https://apihub.chabokan.net/fa/api/v1/'
if (process.env.CHABOK_API_URL) {
  BASE_API_URL = process.env.CHABOK_API_URL
}

// Timeout for regular API calls. Deploy uploads use their own (much longer)
// budget, so this only bounds the short control-plane requests.
export const REQUEST_TIMEOUT = 30_000

// Deploy uploads can legitimately take minutes on a slow connection.
export const UPLOAD_TIMEOUT = 30 * 60 * 1000
