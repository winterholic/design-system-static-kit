/** Shared scenario IDs already supported by Studio. No new Core material or request schema.
 * @param {string} purpose @param {'light'|'dark'} mode */
export function styleTrialState(purpose,mode){
 return {purpose,mode,step:/** @type {const} */('swap'),...(purpose==='work-dashboard'?{typeScenario:/** @type {const} */('erp')}:purpose==='editorial-docs'?{typeScenario:/** @type {const} */('editorial')}: {})};
}
