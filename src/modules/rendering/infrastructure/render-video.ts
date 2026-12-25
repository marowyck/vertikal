import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RenderError } from '../domain/errors.ts';
import type { RenderInstructions, RenderMessage } from './render-process.ts';

const RENDER_PROCESS = fileURLToPath(new URL('./render-process.ts', import.meta.url));

export interface RenderLimits {
  timeoutMs: number;
  onProgress?: (percent: number) => void;
}

export function renderVideo(instructions: RenderInstructions, { timeoutMs, onProgress }: RenderLimits): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = fork(RENDER_PROCESS, {
      // Own process group, so that killing it takes FFmpeg along.
      detached: true,
      env: { PATH: process.env.PATH, NODE_ENV: process.env.NODE_ENV },
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    });
    let outcome: Error | 'done' | undefined;
    const killGroup = () => {
      try {
        process.kill(-child.pid!, 'SIGKILL');
      } catch {
        child.kill('SIGKILL');
      }
    };
    const timer = setTimeout(() => {
      outcome = new RenderError('render_timeout', `Rendering took longer than ${Math.round(timeoutMs / 1000)} seconds`);
      killGroup();
    }, timeoutMs);
    // A detached child would outlive the worker if the worker exits halfway.
    process.once('exit', killGroup);

    child.on('message', (message: RenderMessage) => {
      if (message.type === 'progress') onProgress?.(message.percent);
      else if (message.type === 'done') outcome ??= 'done';
      else outcome ??= new RenderError('render_failed', message.message);
    });
    child.once('error', (error) => (outcome ??= error));
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      process.off('exit', killGroup);
      if (outcome === 'done') resolve();
      else reject(outcome ?? new RenderError('render_failed', `Render process ended with ${signal ?? code}`));
    });
    child.send(instructions);
  });
}
