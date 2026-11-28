import { homedir } from 'node:os';
import { join } from 'node:path';

export const directory =
  process.env.OMNIVYX_DIRECTOR_DIR || join(homedir(), '.omnivyx');
export const socketPath = join(directory, 'director-v1.sock');
export const port = Number(process.env.OMNIVYX_DIRECTOR_PORT || 47361);
if (!Number.isInteger(port) || port < 1024 || port > 65535)
  throw Error('Invalid director port.');
