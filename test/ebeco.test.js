import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, EbecoAuthError } from '../src/ebeco.js';

const json = (status, body) => ({ ok: status < 400, status, json: async () => body });

function fakeFetch(routes) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    return routes(url, init, calls.length);
  };
  fn.calls = calls;
  return fn;
}

test('the client logs in once, then calls the API with the bearer token', async () => {
  const fetchFn = fakeFetch((url) =>
    url.endsWith('/TokenAuth')
      ? json(200, { result: { accessToken: 'tok' } })
      : json(200, { result: [{ id: 1 }] }),
  );
  const client = createClient({ email: 'a@b.c', password: 'pw', fetchFn });
  assert.deepEqual(await client.listDevices(), [{ id: 1 }]);
  await client.listDevices();
  assert.equal(fetchFn.calls.filter((c) => c.url.endsWith('/TokenAuth')).length, 1);
  assert.equal(fetchFn.calls[1].init.headers.Authorization, 'Bearer tok');
  assert.equal(fetchFn.calls[0].init.headers['Abp.TenantId'], '1');
});

test('an expired token triggers one new login, then the replay', async () => {
  let rejected = false;
  const fetchFn = fakeFetch((url) => {
    if (url.endsWith('/TokenAuth')) return json(200, { result: { accessToken: 'tok' } });
    if (!rejected) {
      rejected = true;
      return json(401, {});
    }
    return json(200, { result: { id: 7 } });
  });
  const client = createClient({ email: 'a@b.c', password: 'pw', fetchFn });
  assert.deepEqual(await client.getDevice(7), { id: 7 });
  assert.equal(fetchFn.calls.filter((c) => c.url.endsWith('/TokenAuth')).length, 2);
});

test('a refused login throws an auth error, a 429 is not retried', async () => {
  const refused = createClient({
    email: 'a@b.c',
    password: 'bad',
    fetchFn: fakeFetch(() => json(401, {})),
  });
  await assert.rejects(() => refused.testLogin(), EbecoAuthError);

  const limited = fakeFetch((url) =>
    url.endsWith('/TokenAuth') ? json(200, { result: { accessToken: 't' } }) : json(429, {}),
  );
  const client = createClient({ email: 'a@b.c', password: 'pw', fetchFn: limited });
  await assert.rejects(() => client.listDevices(), /429/);
  assert.equal(limited.calls.length, 2);
});

test('updateDevice sends a PUT with the id and the changes', async () => {
  const fetchFn = fakeFetch((url) =>
    url.endsWith('/TokenAuth') ? json(200, { result: { accessToken: 't' } }) : json(200, {}),
  );
  const client = createClient({ email: 'a@b.c', password: 'pw', fetchFn });
  await client.updateDevice(5, { powerOn: false });
  const call = fetchFn.calls.at(-1);
  assert.equal(call.init.method, 'PUT');
  assert.deepEqual(JSON.parse(call.init.body), { id: 5, powerOn: false });
});

test('missing credentials fail before any request', async () => {
  const fetchFn = fakeFetch(() => json(200, {}));
  await assert.rejects(() => createClient({ email: '', password: '', fetchFn }).listDevices());
  assert.equal(fetchFn.calls.length, 0);
});
