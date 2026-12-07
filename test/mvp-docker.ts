import assert from 'node:assert/strict';
import sharp from 'sharp';

const project = 'lonoup-acceptance-' + crypto.randomUUID().slice(0, 8);
const socket = Bun.serve({ hostname: '127.0.0.1', port: 0, fetch: () => new Response() });
const port = socket.port;
await socket.stop();
const base = 'http://127.0.0.1:' + port;

async function compose(args: string[]) {
  const child = Bun.spawn(['docker', 'compose', '-p', project, ...args], {
    env: { ...process.env, CAPTURE_PORT: String(port) },
    stdout: 'inherit',
    stderr: 'inherit',
  });
  assert.equal(await child.exited, 0, 'docker compose ' + args.join(' '));
}

type Capture = { id: string; mode: string; originalUrl: string; editor: { brandId: string } };

async function request(path: string, expected = 200, body?: object) {
  const response = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers:
      body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
    signal: AbortSignal.timeout(80000),
  });
  if (response.status !== expected) {
    assert.fail(path + ' returned ' + response.status + ' ' + (await response.text()));
  }
  return response;
}

async function capture(theme: 'dark' | 'light', brandId: string) {
  const record = (await (
    await request('/api/v1/captures', 201, {
      url: 'https://github.com/octocat/Spoon-Knife',
      theme,
    })
  ).json()) as Capture;
  assert.equal(record.mode, 'readme');
  assert.equal(record.editor.brandId, brandId);
  const original = await request(record.originalUrl);
  const pixels = Buffer.from(await original.arrayBuffer());
  const stats = await sharp(pixels).stats();
  return { id: record.id, intensity: stats.channels[0]!.mean };
}

try {
  await compose(['up', '-d', '--build', '--wait', '--wait-timeout', '120']);

  const overlay = Buffer.from([0, 0, 0, 0, 255, 20, 90, 255, 255, 20, 90, 255, 0, 0, 0, 0]);
  const logo = await sharp(overlay, { raw: { width: 2, height: 2, channels: 4 } })
    .png()
    .toBuffer();
  const form = new FormData();
  form.set('name', 'Docker acceptance brand');
  form.set('logo', new File([new Uint8Array(logo)], 'logo.png', { type: 'image/png' }));
  const brand = (await (await request('/api/v1/brands', 201, form)).json()) as {
    id: string;
    logoUrl: string;
  };
  const light = await capture('light', brand.id);

  for (const format of ['png', 'jpeg', 'webp']) {
    const result = await request('/api/v1/captures/' + light.id + '/export', 200, {
      brandId: brand.id,
      ratio: '1:1',
      format,
    });
    const info = await sharp(Buffer.from(await result.arrayBuffer())).metadata();
    assert.equal(info.format, format);
    assert.equal(info.width, info.height);
  }

  // Recreate the container to exercise the named volume independently of its filesystem.
  await compose(['up', '-d', '--force-recreate', '--wait', '--wait-timeout', '120']);
  const settings = (await (await request('/api/v1/settings')).json()) as { defaultBrandId: string };
  assert.equal(settings.defaultBrandId, brand.id);
  const saved = await request(brand.logoUrl);
  assert.ok(Buffer.from(await saved.arrayBuffer()).length > 0);
  const dark = await capture('dark', brand.id);
  assert.ok(light.intensity - dark.intensity > 100, 'GitHub light and dark pixels must differ');
  const history = (await (await request('/api/v1/captures')).json()) as Capture[];
  assert.ok(history.some((item) => item.id === light.id));
  assert.ok(history.some((item) => item.id === dark.id));
  console.log(
    'Compose acceptance passed: both README themes, all three encoders, and logo and history reuse after container recreation.'
  );
} catch (error) {
  await compose(['logs', '--tail', '50']).catch(() => undefined);
  throw error;
} finally {
  await compose(['down', '--volumes', '--remove-orphans']);
}
