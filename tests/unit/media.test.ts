import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, test } from 'vitest';
import { inspectAudio, inspectImage, isPublicAddress, UrlPolicy } from '../../src/modules/media/index.ts';
import { jpeg, wav } from '../support/images.ts';

test.each([
  '127.0.0.1', '127.9.9.9', '0.0.0.0', '10.0.0.1', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1',
  '192.0.2.1', '198.18.0.1', '224.0.0.1', '240.0.0.1', '255.255.255.255',
  '::', '::1', 'fe80::1', 'fc00::1', 'fd00:ec2::254', 'ff02::1', '::ffff:127.0.0.1', '::ffff:a00:1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1',
  '2001::1', '::127.0.0.1', 'not-an-ip',
])('%s is not public', (address) => expect(isPublicAddress(address)).toBe(false));

test.each(['8.8.8.8', '151.101.1.140', '172.32.0.1', '2606:4700:4700::1111'])('%s is public', (address) =>
  expect(isPublicAddress(address)).toBe(true));

describe('UrlPolicy', () => {
  const policy = new UrlPolicy();
  test.each([
    'http://localhost/a', 'http://LOCALHOST./a', 'http://app.localhost/', 'http://127.0.0.1/', 'http://2130706433/', 'http://0x7f.1/', 'http://0177.0.0.1/',
    'http://127.1/', 'http://[::1]/', 'http://[::ffff:10.0.0.1]/', 'http://169.254.169.254/latest/meta-data', 'http://metadata.google.internal/',
    'http://redis/', 'http://printer.local/', 'https://user:pass@example.com/', 'https://example.com:6379/', 'file:///etc/passwd', 'ftp://example.com/', 'gopher://example.com', 'nonsense',
  ])('refuses %s', (url) => expect(policy.violation(url)).toBeTypeOf('string'));

  test('accepts public addresses', () => {
    expect(policy.violation('https://example.com/a.jpg')).toBeUndefined();
    expect(policy.violation('http://8.8.8.8/a.jpg')).toBeUndefined();
    expect(policy.violation('http://example.com/hook', { httpsOnly: true })).toBe('Must use https');
  });
  test('internal hosts are matched exactly, port included', () => {
    const local = new UrlPolicy(['127.0.0.1:4000']);
    expect(local.violation('http://127.0.0.1:4000/')).toBeUndefined();
    expect(local.violation('http://127.0.0.1:4001/')).toBeTypeOf('string');
  });
});

test('reads image type and size from the bytes', async () => {
  const canvas = createCanvas(321, 123);
  canvas.getContext('2d').fillRect(0, 0, 10, 10);
  expect(inspectImage(jpeg(640, 480))).toEqual({ type: 'jpeg', width: 640, height: 480 });
  expect(inspectImage(canvas.toBuffer('image/png'))).toEqual({ type: 'png', width: 321, height: 123 });
  expect(inspectImage(await canvas.encode('webp', 80))).toEqual({ type: 'webp', width: 321, height: 123 });
});

test('refuses what is not an image or audio, whatever the name says', () => {
  for (const bytes of [Buffer.alloc(0), Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), Buffer.from('GIF89a'), Buffer.from([0xff, 0xd8]), Buffer.from('#EXTM3U\nhttp://127.0.0.1/')]) {
    expect(inspectImage(bytes)).toBeUndefined();
    expect(inspectAudio(bytes)).toBeUndefined();
  }
  expect(inspectAudio(wav())).toBe('wav');
  expect(inspectAudio(jpeg(50, 50))).toBeUndefined();
});
