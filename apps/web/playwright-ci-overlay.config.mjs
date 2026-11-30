import base from './playwright.config.mjs';
import {fileURLToPath} from 'node:url';

const serverTracePreload = fileURLToPath(new URL('./e2e/helpers/trace-pricing-rsc-server.cjs', import.meta.url));
const serverNodeOptions = [process.env.NODE_OPTIONS, `--require=${serverTracePreload}`].filter(Boolean).join(' ');

// CI overlay identity stays out of the product config and is serialized into raw Playwright JSON.
export default {
  ...base,
  metadata: {
    ...base.metadata,
    commitHash: process.env.PRODUCT_SHA,
    overlaySha: process.env.GITHUB_SHA,
  },
  webServer: {
    ...base.webServer,
    stdout: 'pipe',
    stderr: 'pipe',
    env: {...base.webServer.env, W6B_DIAGNOSTICS: '1', NODE_OPTIONS: serverNodeOptions},
  },
};
