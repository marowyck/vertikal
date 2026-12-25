import type { VideoFormat } from '../../catalog/index.ts';

export interface AudioTrack {
  file: string;
  /** Demuxer forced from the detected type, so FFmpeg never guesses (and never opens a playlist). */
  demuxer: 'mp3' | 'mov' | 'wav' | 'ogg';
}

const FADE_SECONDS = 2;

/**
 * Arguments are an array handed to spawn without a shell. Only numbers and paths created by the
 * renderer get in; nothing typed by a client is ever part of the command.
 */
export function ffmpegArguments(format: VideoFormat, totalFrames: number, output: string, audio?: AudioTrack): string[] {
  const seconds = totalFrames / format.fps;
  const input = [
    '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${format.width}x${format.height}`, '-r', String(format.fps), '-i', 'pipe:0',
  ];
  const music = audio
    ? ['-protocol_whitelist', 'file', '-stream_loop', '-1', '-f', audio.demuxer, '-i', audio.file]
    : [];
  const audioOutput = audio
    ? [
        '-map', '1:a:0', '-c:a', 'aac', '-b:a', '160k', '-ar', '44100', '-ac', '2',
        '-af', `afade=t=out:st=${(seconds - FADE_SECONDS).toFixed(3)}:d=${FADE_SECONDS}`,
      ]
    : [];
  return [
    ...input, ...music,
    '-map', '0:v:0', ...audioOutput,
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-profile:v', 'high', '-threads', '4',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact',
    '-t', seconds.toFixed(3), '-movflags', '+faststart', '-f', 'mp4', output,
  ];
}
