import base from './playwright.config.mjs';
import {fileURLToPath} from 'node:url';

const preload = fileURLToPath(new URL('./e2e/helpers/trace-pricing-rsc-server.cjs', import.meta.url));
const nodeOptions = [process.env.NODE_OPTIONS, `--require=${preload}`].filter(Boolean).join(' ');

export default {
  ...base,
  metadata: {...base.metadata, commitHash: process.env.PRODUCT_SHA, overlaySha: process.env.GITHUB_SHA},
  webServer: {
    ...base.webServer,
    stdout: 'pipe', stderr: 'pipe',
    env: {
      ...base.webServer.env,
      W6B_DIAGNOSTICS: '1',
      W6B_DIAGNOSTICS_PATH: process.env.W6B_DIAGNOSTICS_PATH,
      STATIC_KIT_BUILD_ID: process.env.STATIC_KIT_BUILD_ID,
      STATIC_KIT_BUILD_GIT_SHA: process.env.PRODUCT_SHA,
      NODE_OPTIONS: nodeOptions,
    },
  },
};
