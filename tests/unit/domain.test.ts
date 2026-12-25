import { expect, test } from 'vitest';
import { usagePeriod } from '../../src/modules/access/index.ts';
import { sign, verify } from '../../src/modules/notifications/index.ts';
import { ffmpegArguments } from '../../src/modules/rendering/infrastructure/ffmpeg.ts';
import { MAX_ATTEMPTS, Video } from '../../src/modules/videos/index.ts';
import { loadConfig } from '../../src/shared/config.ts';
import { SecretBox } from '../../src/shared/crypto.ts';

const now = new Date('2026-12-31T23:59:59Z');
const video = () => Video.create({
  id: '1', clientId: 'c', apiKeyId: 'k', templateId: 't', data: {}, ratio: '9:16', watermark: false, webhookUrl: null, usagePeriod: '2026-12-01', createdAt: now,
});

test('a video follows queued, rendering, ready and then never changes', () => {
  expect(video().state.status).toBe('queued');
  expect(() => video().complete('key', now)).toThrow();
  const ready = video().startRendering(now).complete('key', now);
  expect(ready.state).toMatchObject({ status: 'ready', progress: 100, outputKey: 'key', attempts: 1 });
  expect(() => ready.fail({ code: 'x', message: 'x' }, now)).toThrow();
  expect(() => ready.startRendering(now)).toThrow();
});

test('a video can be erased once finished, and deleted unless it is rendering', () => {
  const rendering = video().startRendering(now);
  expect(() => video().erase(now)).toThrow();
  expect(() => rendering.delete(now)).toThrow();
  const later = new Date('2027-01-30T00:00:00Z');
  const ready = rendering.complete('key', now, 'poster');
  expect(ready.erase(later).state).toMatchObject({ status: 'ready', data: {}, webhookUrl: null, outputKey: 'key', erasedAt: later, deletedAt: null });
  expect(ready.erase(now).delete(later).state).toMatchObject({ erasedAt: now, deletedAt: later });
  expect(video().delete(now).isFinished).toBe(true);
  expect(() => video().delete(now).startRendering(now)).toThrow();
});

test('attempts are limited', () => {
  let current = video();
  for (let i = 0; i < MAX_ATTEMPTS; i++) current = current.startRendering(now);
  expect(current.canRetry).toBe(false);
});

test('the month is counted in UTC', () => {
  expect(usagePeriod(now)).toBe('2026-12-01');
  expect(usagePeriod(new Date('2027-01-01T00:00:00Z'))).toBe('2027-01-01');
});

test('webhook signatures cover body, secret and age', () => {
  const header = sign('{"a":1}', 'secret', 1000);
  expect(verify('{"a":1}', header, 'secret', 1100)).toBe(true);
  expect(verify('{"a":2}', header, 'secret', 1100)).toBe(false);
  expect(verify('{"a":1}', header, 'other', 1100)).toBe(false);
  expect(verify('{"a":1}', header, 'secret', 1301)).toBe(false);
});

test('sealed secrets open only when intact', () => {
  const box = new SecretBox(Buffer.alloc(32, 1).toString('base64'));
  const sealed = box.seal('whsec_x');
  expect(sealed).not.toContain('whsec');
  expect(box.open(sealed)).toBe('whsec_x');
  const bytes = Buffer.from(sealed, 'base64');
  bytes[bytes.length - 1]! ^= 1;
  expect(() => box.open(bytes.toString('base64'))).toThrow();
});

test('production refuses internal hosts', () => {
  const env = {
    DATABASE_URL: 'x', REDIS_URL: 'x', ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'), S3_ENDPOINT: 'http://s3', S3_BUCKET: 'abc',
    S3_ACCESS_KEY_ID: 'x', S3_SECRET_ACCESS_KEY: 'x', ALLOW_INTERNAL_HOSTS: 'localhost:80',
  };
  expect(() => loadConfig(env)).toThrow(/ALLOW_INTERNAL_HOSTS/);
  expect(loadConfig({ ...env, NODE_ENV: 'development' }).ALLOW_INTERNAL_HOSTS).toEqual(['localhost:80']);
});

test('FFmpeg reads audio only from files, with a fixed demuxer', () => {
  const args = ffmpegArguments({ width: 10, height: 10, fps: 10 }, 100, '/tmp/out.mp4', { file: '/tmp/audio', demuxer: 'mp3' });
  expect(args.join(' ')).toContain('-protocol_whitelist file -stream_loop -1 -f mp3 -i /tmp/audio');
});
