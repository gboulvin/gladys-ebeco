// -----------------------------------------------------------------------------
// Client of the Ebeco Connect cloud API (https://ebecoconnect.com/api).
//
// The thermostats have no local API: everything goes through the cloud, with
// the e-mail and password of the Ebeco Connect app. The API is rate limited
// (10 requests per 10 s, 30 per minute, per IP), so this client never retries
// a 429: the next poll will do. Credentials and tokens are never logged.
// -----------------------------------------------------------------------------

export const API_URL = 'https://ebecoconnect.com/api';
const TIMEOUT_MS = 10_000;

export class EbecoApiError extends Error {}
export class EbecoAuthError extends EbecoApiError {}

/**
 * @param {{ email: string, password: string, fetchFn?: typeof fetch }} options
 */
export function createClient({ email, password, fetchFn = globalThis.fetch }) {
  let token = null;

  async function login() {
    if (!email || !password) {
      throw new EbecoAuthError('E-mail and password are required');
    }
    const response = await fetchFn(`${API_URL}/TokenAuth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Abp.TenantId': '1' },
      body: JSON.stringify({ userNameOrEmailAddress: email, password }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new EbecoAuthError(`Login failed with HTTP ${response.status}`);
    }
    const body = await response.json().catch(() => null);
    token = body?.result?.accessToken;
    if (!token) {
      throw new EbecoAuthError('The login response holds no token');
    }
  }

  // One authenticated request. An expired token (401/403) triggers ONE new
  // login, then the request is replayed.
  async function request(path, { method = 'GET', body } = {}, retried = false) {
    if (!token) {
      await login();
    }
    const response = await fetchFn(`${API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if ((response.status === 401 || response.status === 403) && !retried) {
      token = null;
      return request(path, { method, body }, true);
    }
    if (!response.ok) {
      throw new EbecoApiError(`HTTP ${response.status} from ${path}`);
    }
    return response.json().catch(() => null);
  }

  function resultOf(body, what) {
    if (!body || body.result === undefined || body.result === null) {
      throw new EbecoApiError(`Empty response from the Ebeco API (${what})`);
    }
    return body.result;
  }

  return {
    /** Check the credentials: resolves, or throws EbecoAuthError. */
    async testLogin() {
      token = null;
      await login();
    },
    /** The thermostats of the account. */
    async listDevices() {
      const result = resultOf(
        await request('/services/app/Devices/GetUserDevices/'),
        'GetUserDevices',
      );
      return Array.isArray(result) ? result : (result.items ?? []);
    },
    /** The full state of one thermostat. */
    async getDevice(id) {
      return resultOf(
        await request(`/services/app/Devices/GetUserDeviceById/?id=${encodeURIComponent(id)}`),
        'GetUserDeviceById',
      );
    },
    /** Change one or several of powerOn, temperatureSet, selectedProgram. */
    async updateDevice(id, changes) {
      await request('/services/app/Devices/UpdateUserDevice', {
        method: 'PUT',
        body: { id, ...changes },
      });
    },
  };
}
