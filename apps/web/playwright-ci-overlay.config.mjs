import base from './playwright.config.mjs';

// CI overlay identity stays out of the product config and is serialized into raw Playwright JSON.
export default {
  ...base,
  metadata: {
    ...base.metadata,
    commitHash: process.env.PRODUCT_SHA,
    overlaySha: process.env.GITHUB_SHA,
  },
};
