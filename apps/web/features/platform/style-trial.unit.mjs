import test from 'node:test';
import assert from 'node:assert/strict';
import {styleTrialState} from './style-trial.mjs';
test('style comparison pins the same supported Studio scenario and mode',()=>{
 assert.deepEqual(styleTrialState('work-dashboard','dark'),{purpose:'work-dashboard',mode:'dark',step:'swap',typeScenario:'erp'});
 assert.deepEqual(styleTrialState('editorial-docs','light'),{purpose:'editorial-docs',mode:'light',step:'swap',typeScenario:'editorial'});
 assert.deepEqual(styleTrialState('commerce','dark'),{purpose:'commerce',mode:'dark',step:'swap'});
});
