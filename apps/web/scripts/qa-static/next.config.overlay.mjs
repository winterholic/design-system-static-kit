import config from '../../next.config.qa-base.mjs';

const origin = process.env.QA_STATIC_ORIGIN;
if (!origin) throw new Error('QA_STATIC_ORIGIN is required for this verification overlay');

const baseRewrites = await config.rewrites();
const beforeFiles = Array.isArray(baseRewrites) ? baseRewrites : baseRewrites.beforeFiles ?? [];
const external = [
  {source: '/test-lab/:path*', destination: `${origin}/test-lab/:path*`},
  {source: '/src/:path*', destination: `${origin}/src/:path*`},
  {source: '/combos/render.html', destination: `${origin}/combos/render.html`},
  {source: '/combos/render.html/', destination: `${origin}/combos/render.html/`},
  {source: '/combos/src/:path*', destination: `${origin}/combos/src/:path*`},
];

export default {...config, async rewrites() {
  return {...(Array.isArray(baseRewrites) ? {beforeFiles: baseRewrites} : baseRewrites), beforeFiles: [...external, ...beforeFiles]};
}};
